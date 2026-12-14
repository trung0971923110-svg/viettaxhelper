import {
  ensureDataFile,
  saveDataFile,
  getEmployees,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
  getSupplementalShifts,
} from "./dich-vu-nhan-vien";
import {
  RawPunchLog,
  LeaveRecord,
  ProcessedAttendanceDay,
  MonthlyAttendanceSummaryResult,
  AttendanceRecord,
} from "@/types/cham-cong";
import { supabase, isSupabaseConfigured } from "@/lib/ket-noi-supabase";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import {
  resolveEmployeeShift,
  parseTimeToMinutes,
  isTimeWithinSupplementalWindow,
  formatLeaveSessionForShift,
} from "./dich-vu-phan-ca-lam-viec";
import {
  isSqlServerConfigured,
  syncSinglePunchLogToSql,
  syncSingleAttendanceToSql,
  syncBatchAttendanceToSql,
  runWithAttendanceSqlLock,
  deletePunchLogFromSql,
  updatePunchLogNoteInSql,
  syncSingleLeaveToSql,
  saveAttendanceAuditLogInSql,
  getCompanyHolidaysFromSql,
} from "./dich-vu-dong-bo-sqlserver";
import {
  getVnDateParts,
  getVnDateString,
  getVnDayOfWeek,
  getMonthRangeVn,
  isDefaultVnHoliday,
  toVnIsoTimestamp,
} from "@/lib/tien-ich/thoi-gian-vn";
import {
  doesEmployeeMatchPunch,
  groupEmployeePunchesByDayWithOvernight,
  calculateUnifiedDayAttendance,
  classifySinglePunchHalfOnSplitShift,
  filterRapidDuplicatePunches,
  parseTimeStrToMinutes,
  type ShiftRuleConfig,
} from "@/lib/cham-cong/quy-tac-tinh-cong";

// Helper chuyển đổi HH:mm:ss sang phút
export function timeStringToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(":").map(Number);
  if (isNaN(parts[0])) return null;
  return parts[0] * 60 + (parts[1] || 0);
}

// Helper chuyển đổi HH:mm:ss sang giây
export function timeStringToSeconds(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const [h = 0, m = 0, s = 0] = timeStr.trim().split(":").map(Number);
  if (isNaN(h)) return null;
  return h * 3600 + m * 60 + s;
}

// Helper định dạng phút sang HH:mm
export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Dữ liệu quẹt thẻ thô mặc định ban đầu
export const DEFAULT_RAW_PUNCH_LOGS_BACKEND: RawPunchLog[] = [];

// Dữ liệu chấm công vắng mẫu
export const DEFAULT_LEAVE_RECORDS_BACKEND: LeaveRecord[] = [];

// Lấy danh sách quẹt thẻ thô (Raw Punch Logs) - SQL-SERVER-FIRST: Đọc SQL Server làm nguồn chuẩn, fallback local/Supabase khi offline
export async function getRawPunchLogs(filter?: {
  employeeId?: string;
  fromDate?: string;
  toDate?: string;
  month?: string;
  department?: string;
  preserveAllPunches?: boolean;
}): Promise<RawPunchLog[]> {
  let logs: RawPunchLog[] = [];
  let loadedFromSql = false;

  // 1. ĐỌC TRỰC TIẾP TỪ SQL SERVER 2019 (bảng nhat_ky_quet_the)
  try {
    const pool = await getSqlPool();
    let query = `
      SELECT 
        p.*,
        e.full_name AS e_full_name,
        e.employee_code AS e_code,
        e.attendance_code AS e_attendance_code,
        e.department AS e_department
      FROM nhat_ky_quet_the p
      LEFT JOIN nhan_vien e ON (
        p.employee_id = e.id
        OR UPPER(p.employee_code) = UPPER(e.employee_code)
        OR (e.attendance_code IS NOT NULL AND e.attendance_code <> '' AND UPPER(p.employee_code) = UPPER(e.attendance_code))
      )
      WHERE 1=1
    `;
    const req = pool.request();
    if (filter?.employeeId) {
      req.input("sqlEmpId", sql.NVarChar(100), filter.employeeId);
      query += " AND (p.employee_id = @sqlEmpId OR UPPER(p.employee_code) = UPPER(@sqlEmpId) OR UPPER(e.attendance_code) = UPPER(@sqlEmpId))";
    }
    if (filter?.fromDate) {
      req.input("sqlFromDate", sql.NVarChar(50), filter.fromDate);
      query += " AND p.date >= @sqlFromDate";
    }
    if (filter?.toDate) {
      req.input("sqlToDate", sql.NVarChar(50), filter.toDate);
      query += " AND p.date <= @sqlToDate";
    }
    if (filter?.month) {
      req.input("sqlMonth", sql.NVarChar(50), `${filter.month}%`);
      query += " AND p.date LIKE @sqlMonth";
    }
    if (filter?.department) {
      req.input("sqlDept", sql.NVarChar(100), filter.department);
      query += " AND (p.department = @sqlDept OR e.department = @sqlDept)";
    }
    query += " ORDER BY p.date DESC, p.time DESC";
    const res = await req.query(query);
    if (res.recordset) {
      loadedFromSql = true;
      logs = res.recordset.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        employee_id: String(r.employee_id || ""),
        employee_code: String(r.e_code || r.employee_code || "NV"),
        employee_name: String(r.e_full_name || r.employee_name || "Nhân viên"),
        department: String(r.e_department || r.department || "Văn phòng"),
        date: String(r.date),
        time: String(r.time),
        device: (r.device && r.device !== "Kiosk QR Lễ Tân" && r.device !== "Camera Quét QR") ? String(r.device) : "QR Chấm Công",
        machine_status: (r.machine_status as RawPunchLog["machine_status"]) || "Vào",
        verify_type: String(r.verify_type || "Mã QR Động"),
        source: (r.source === "manual" || r.source === "web" ? r.source : "machine") as "machine" | "manual" | "web",
        note: r.note ? String(r.note) : undefined,
        timestamp: r.timestamp ? String(r.timestamp) : toVnIsoTimestamp(String(r.date), String(r.time)),
        created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
      }));
    }
  } catch (err) {
    console.warn("Lỗi đọc nhat_ky_quet_the từ SQL Server, dùng dữ liệu dự phòng:", err);
  }

  // 2. Fallback từ local cache / Supabase nếu SQL Server không khả dụng
  const store = ensureDataFile();
  if (!loadedFromSql) {
    if (!store.raw_punch_logs) {
      store.raw_punch_logs = [];
      saveDataFile(store);
    }

    if (isSupabaseConfigured) {
      try {
        let query = supabase
          .from("raw_punch_logs")
          .select("*")
          .order("date", { ascending: false })
          .order("time", { ascending: false });

        if (filter?.employeeId) {
          const safeEmpId = filter.employeeId.replace(/[,()\\"'%]/g, "").trim();
          if (safeEmpId) {
            query = query.or(`employee_id.eq.${safeEmpId},employee_code.eq.${safeEmpId}`);
          }
        }
        if (filter?.fromDate) query = query.gte("date", filter.fromDate);
        if (filter?.toDate) query = query.lte("date", filter.toDate);
        if (filter?.month) {
          const range = getMonthRangeVn(filter.month);
          query = query.gte("date", range.fromDate).lte("date", range.toDate);
        }
        if (filter?.department) query = query.eq("department", filter.department);

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          const localIds = new Set((store.raw_punch_logs || []).map((l) => l.id));
          let hasNew = false;
          for (const sbLog of (data as unknown as RawPunchLog[])) {
            if (!localIds.has(sbLog.id)) {
              store.raw_punch_logs.push(sbLog);
              hasNew = true;
            }
          }
          if (hasNew) saveDataFile(store);
        }
      } catch (err) {
        console.warn("Lỗi đồng bộ nền raw_punch_logs từ Supabase:", err);
      }
    }

    logs = store.raw_punch_logs || [];
    if (filter?.employeeId) {
      const targetLower = filter.employeeId.toLowerCase();
      logs = logs.filter(
        (l) => l.employee_id === filter.employeeId || (l.employee_code || "").toLowerCase() === targetLower
      );
    }
    if (filter?.fromDate) logs = logs.filter((l) => l.date >= filter.fromDate!);
    if (filter?.toDate) logs = logs.filter((l) => l.date <= filter.toDate!);
    if (filter?.month) logs = logs.filter((l) => l.date.startsWith(filter.month!));
    if (filter?.department) logs = logs.filter((l) => l.department === filter.department);
  }

  // Hỗ trợ cả chế độ giữ nguyên multi-punch cho "Theo từng cặp vào ra" hoặc tính toán chuẩn
  const cleanLogs = filter?.preserveAllPunches
    ? filterRapidDuplicatePunches([...logs].sort((a, b) => `${a.date}_${a.time}`.localeCompare(`${b.date}_${b.time}`)), 60)
    : deduplicateFirstInLastOut(logs);

  const allEmployees = await getEmployees({ includeSuperAdmin: true });
  const empMap = new Map(allEmployees.map((e) => [e.id, e]));
  const empCodeMap = new Map(
    allEmployees
      .filter((e) => e.employee_code)
      .map((e) => [e.employee_code!.toLowerCase(), e])
  );

  const enrichedLogs = cleanLogs.map((l) => {
    const emp = empMap.get(l.employee_id) || (l.employee_code ? empCodeMap.get(l.employee_code.toLowerCase()) : undefined);
    // Làm sạch note: Cột Ghi chú chỉ dùng cho các trường hợp đặc biệt (Admin sửa tay, Quẹt ngoài vùng GPS, Lỗi thiết bị...)
    const isAutoMachineNote = l.note && (
      l.note.includes("qua QR Chấm Công") ||
      l.note.includes("Cập nhật giờ Ra mới nhất") ||
      l.note.startsWith("Chấm công Vào") ||
      l.note.startsWith("Chấm công Ra")
    );
    const sanitizedNote = isAutoMachineNote ? undefined : l.note;

    if (emp) {
      return {
        ...l,
        note: sanitizedNote,
        employee_name: emp.full_name || l.employee_name,
        department: emp.department || l.department,
      };
    }
    return {
      ...l,
      note: sanitizedNote,
    };
  });

  return enrichedLogs.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    if (cmp !== 0) return cmp;
    return b.time.localeCompare(a.time);
  });
}

/**
 * Hàm khử trùng lặp an toàn theo nguyên tắc:
 * - Lần quét đầu tiên trong ngày là lần VÀO (First-In)
 * - Lần quét cuối cùng trong ngày là lần RA (Last-Out)
 * - Không ghi nhận các lần quét trùng cùng 1 thời điểm (dưới 15 phút)
 */
function deduplicateFirstInLastOut(inputLogs: RawPunchLog[]): RawPunchLog[] {
  const groups = new Map<string, RawPunchLog[]>();

  for (const log of inputLogs) {
    const empKey = (log.employee_id || log.employee_code || "").trim().toLowerCase();
    const groupKey = `${empKey}_${log.date}`;
    const list = groups.get(groupKey) || [];
    list.push(log);
    groups.set(groupKey, list);
  }

  const result: RawPunchLog[] = [];

  for (const group of groups.values()) {
    if (group.length <= 1) {
      result.push(...group);
      continue;
    }

    // Sắp xếp thời gian tăng dần trong ngày
    const sorted = [...group].sort((a, b) => a.time.localeCompare(b.time));

    // Lần Vào đầu tiên: ưu tiên log máy Vào có thời gian sớm nhất, hoặc log sớm nhất
    const inLogs = sorted.filter((l) => l.machine_status === "Vào");
    const firstIn = inLogs.length > 0 ? inLogs[0] : sorted[0];

    // Lần Ra cuối cùng: ưu tiên log máy Ra có thời gian muộn nhất, hoặc log muộn nhất
    const outLogs = sorted.filter((l) => l.machine_status === "Ra");
    let lastOut = outLogs.length > 0 ? outLogs[outLogs.length - 1] : undefined;

    if (!lastOut && sorted.length > 1) {
      const candidate = sorted[sorted.length - 1];
      if (candidate.id !== firstIn.id) {
        lastOut = candidate;
      }
    }

    if (!lastOut || lastOut.id === firstIn.id) {
      result.push(firstIn);
      continue;
    }

    // Kiểm tra khoảng cách: nếu lần Ra chỉ cách lần Vào dưới 15 phút (900 giây)
    // Coi là quét trùng cùng 1 thời điểm lúc vào ca -> bỏ qua log Ra giả này
    const sIn = timeStringToSeconds(firstIn.time) ?? ((timeStringToMinutes(firstIn.time) ?? 0) * 60);
    const sOut = timeStringToSeconds(lastOut.time) ?? ((timeStringToMinutes(lastOut.time) ?? 0) * 60);
    if (Math.abs(sOut - sIn) < 900) {
      result.push(firstIn);
      continue;
    }

    result.push(firstIn);
    result.push(lastOut);
  }

  return result;
}

// Lưu thêm lượt quẹt thẻ thô - SQL-SERVER-FIRST
export async function saveRawPunchLog(
  punch: Omit<RawPunchLog, "id" | "created_at"> & { id?: string; created_at?: string },
  options?: { knownEmpDayLogs?: RawPunchLog[]; allowMultiPunch?: boolean }
): Promise<RawPunchLog> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) store.raw_punch_logs = [];

  const isSameEmp = (l: RawPunchLog) =>
    l.employee_id === punch.employee_id ||
    (l.employee_code && punch.employee_code && l.employee_code.toLowerCase() === punch.employee_code.toLowerCase());

  // 1. NẾU CÓ TRUYỀN ID CỤ THỂ (Cập nhật in-place)
  if (punch.id) {
    const existingIdx = store.raw_punch_logs.findIndex((l) => l.id === punch.id);
    const baseRecord = existingIdx !== -1 ? store.raw_punch_logs[existingIdx] : undefined;
    const updatedLog: RawPunchLog = {
      ...(baseRecord || {}),
      ...punch,
      id: punch.id,
      timestamp: punch.timestamp || toVnIsoTimestamp(punch.date, punch.time),
      created_at: baseRecord?.created_at || punch.created_at || new Date().toISOString(),
    };

    if (existingIdx !== -1) {
      store.raw_punch_logs[existingIdx] = updatedLog;
    } else {
      store.raw_punch_logs.unshift(updatedLog);
    }

    if (!options?.allowMultiPunch) {
      store.raw_punch_logs = store.raw_punch_logs.filter((l) => {
        if (l.id === punch.id) return true;
        if (isSameEmp(l) && l.date === punch.date && l.machine_status === "Ra") {
          return false;
        }
        return true;
      });
    }

    saveDataFile(store);

    const synced = await syncSinglePunchLogToSql(updatedLog);
    if (!synced && isSqlServerConfigured()) {
      throw new Error("Không thể cập nhật lượt quẹt thẻ vào SQL Server.");
    }

    if (isSupabaseConfigured) {
      Promise.resolve(supabase.from("raw_punch_logs").upsert(updatedLog)).catch(() => {});
    }
    return updatedLog;
  }

  // 2. TỰ ĐỘNG CHỐNG TRÙNG LẶP & ÁP DỤNG QUY TẮC "VÀO ĐẦU - RA CUỐI" (trừ khi allowMultiPunch = true)
  let empDayLogs = options?.knownEmpDayLogs
    ? options.knownEmpDayLogs
    : store.raw_punch_logs.filter((l) => isSameEmp(l) && l.date === punch.date);
  if (!options?.knownEmpDayLogs) {
    try {
      const sqlLogsForDay = await getRawPunchLogs({
        employeeId: punch.employee_id || punch.employee_code,
        fromDate: punch.date,
        toDate: punch.date,
        preserveAllPunches: Boolean(options?.allowMultiPunch),
      });
      if (sqlLogsForDay.length > 0) {
        empDayLogs = sqlLogsForDay;
      }
    } catch {}
  }

  if (!options?.allowMultiPunch) {
    // Nếu là lượt quét VÀO (và không phải chỉnh sửa thủ công):
    if (punch.machine_status === "Vào" && punch.source !== "manual") {
      const existingIn = empDayLogs.find((l) => l.machine_status === "Vào");
      if (existingIn) {
        console.log(`[Anti-dup] Giữ lượt Vào đầu tiên ${existingIn.time} cho ${punch.employee_code}`);
        return existingIn;
      }
    }

    // Nếu là lượt quét RA:
    if (punch.machine_status === "Ra") {
      const existingIn = empDayLogs.find((l) => l.machine_status === "Vào");
      if (existingIn && punch.source !== "manual") {
        const sIn = timeStringToSeconds(existingIn.time) ?? ((timeStringToMinutes(existingIn.time) ?? 0) * 60);
        const sPunch = timeStringToSeconds(punch.time) ?? ((timeStringToMinutes(punch.time) ?? 0) * 60);
        if (Math.abs(sPunch - sIn) < 900) {
          console.log(`[Anti-dup] Bỏ qua quét Ra trùng thời điểm với lượt Vào (${punch.time} cách ${existingIn.time} < 15p)`);
          return existingIn;
        }
      }

      const existingOut = empDayLogs.find((l) => l.machine_status === "Ra");
      if (existingOut) {
        existingOut.time = punch.time;
        existingOut.timestamp = punch.timestamp || toVnIsoTimestamp(punch.date, punch.time);
        if (punch.note) existingOut.note = punch.note;
        if (punch.source === "manual") {
          existingOut.source = "manual";
          existingOut.device = punch.device || existingOut.device;
          existingOut.verify_type = punch.verify_type || existingOut.verify_type;
        }

        const localOutIdx = store.raw_punch_logs.findIndex((l) => l.id === existingOut.id);
        if (localOutIdx >= 0) store.raw_punch_logs[localOutIdx] = existingOut;
        else store.raw_punch_logs.unshift(existingOut);
        saveDataFile(store);

        const synced = await syncSinglePunchLogToSql(existingOut);
        if (!synced && isSqlServerConfigured()) {
          throw new Error("Không thể cập nhật lượt quẹt Ra vào SQL Server.");
        }

        if (isSupabaseConfigured) {
          Promise.resolve(supabase.from("raw_punch_logs").upsert(existingOut)).catch(() => {});
        }
        return existingOut;
      }
    }
  }

  // 3. TẠO BẢN GHI MỚI HỢP LỆ
  const id = `raw-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const newLog: RawPunchLog = {
    ...punch,
    id,
    timestamp: punch.timestamp || toVnIsoTimestamp(punch.date, punch.time),
    created_at: punch.created_at || now,
  };

  store.raw_punch_logs.unshift(newLog);
  saveDataFile(store);

  const synced = await syncSinglePunchLogToSql(newLog);
  if (!synced && isSqlServerConfigured()) {
    throw new Error("Không thể lưu lượt quẹt thẻ mới vào SQL Server.");
  }

  if (isSupabaseConfigured) {
    Promise.resolve(
      supabase.from("raw_punch_logs").upsert(newLog)
    ).then(({ error: sbErr }) => {
      if (sbErr) console.warn("Lỗi đồng bộ raw_punch_logs lên Supabase:", sbErr.message);
      else console.log(`✓ Đã đồng bộ quẹt thẻ ${newLog.id} lên Supabase`);
    }).catch((err: unknown) => {
      console.warn("Ngoại lệ khi đồng bộ raw_punch_logs lên Supabase:", err);
    });
  }

  return newLog;
}

// Tra cứu 1 bản ghi quẹt thẻ theo ID từ SQL Server / local cache
export async function getRawPunchLogById(id: string): Promise<RawPunchLog | null> {
  if (!id) return null;
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    const res = await req.query("SELECT TOP 1 * FROM nhat_ky_quet_the WHERE id = @id");
    const r = res.recordset?.[0] as Record<string, unknown> | undefined;
    if (r) {
      return {
        id: String(r.id),
        employee_id: String(r.employee_id || ""),
        employee_code: String(r.employee_code || "NV"),
        employee_name: String(r.employee_name || "Nhân viên"),
        department: String(r.department || "Văn phòng"),
        date: String(r.date || ""),
        time: String(r.time || ""),
        device: String(r.device || "QR Chấm Công"),
        machine_status: (r.machine_status as RawPunchLog["machine_status"]) || "Vào",
        verify_type: String(r.verify_type || "Mã QR Động"),
        source: (r.source === "manual" || r.source === "web" ? r.source : "machine") as RawPunchLog["source"],
        note: r.note ? String(r.note) : undefined,
        timestamp: r.timestamp ? String(r.timestamp) : undefined,
        created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn("Lỗi đọc getRawPunchLogById:", err);
  }
  const store = ensureDataFile();
  return (store.raw_punch_logs || []).find((l) => l.id === id) || null;
}

// Xóa lượt quẹt thẻ thô - Xóa trực tiếp trên SQL Server + local cache + Ghi nhận Audit Trail SQL
export async function deleteRawPunchLog(
  id: string,
  reason?: string,
  deletedBy?: string,
  actorRole?: string
): Promise<boolean> {
  const store = ensureDataFile();
  let localDeleted = false;
  let sqlDeleted = false;
  let targetLog: RawPunchLog | undefined = (store.raw_punch_logs || []).find((l) => l.id === id);

  if (!targetLog) {
    targetLog = (await getRawPunchLogById(id)) || undefined;
  }

  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    const res = await req.query("DELETE FROM nhat_ky_quet_the WHERE id = @id");
    sqlDeleted = (res.rowsAffected?.[0] ?? 0) > 0;
  } catch (err) {
    console.warn("Lỗi sync xóa quẹt thẻ khỏi SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể xóa lượt quẹt thẻ khỏi SQL Server.");
    }
  }

  if (store.raw_punch_logs) {
    const initialLen = store.raw_punch_logs.length;
    store.raw_punch_logs = store.raw_punch_logs.filter((l) => l.id !== id);
    if (store.raw_punch_logs.length !== initialLen) {
      saveDataFile(store);
      localDeleted = true;
    }
  }

  const deleted = sqlDeleted || localDeleted;
  if (deleted) {
    await saveAttendanceAuditLogInSql({
      action: "DELETE_RAW_PUNCH",
      month: targetLog?.date ? targetLog.date.slice(0, 7) : undefined,
      targetId: id,
      actorName: deletedBy || "Admin",
      actorRole: actorRole || "ADMIN",
      reason: reason || "Admin xóa lượt quẹt thẻ",
      details: JSON.stringify({
        employee_code: targetLog?.employee_code,
        employee_name: targetLog?.employee_name,
        date: targetLog?.date,
        time: targetLog?.time,
        machine_status: targetLog?.machine_status,
      }),
    });
  }

  if (isSupabaseConfigured && deleted) {
    Promise.resolve(
      supabase.from("raw_punch_logs").delete().eq("id", id)
    ).catch((err: unknown) => {
      console.warn("Ngoại lệ khi đồng bộ xóa raw_punch_logs trên Supabase:", err);
    });
  }

  return deleted;
}

// Cập nhật ghi chú cho lượt quẹt thẻ thô (Admin ghi chú lý do công tác, sửa tay, xác nhận...)
export async function updateRawPunchLogNote(id: string, note: string): Promise<RawPunchLog | null> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) store.raw_punch_logs = [];

  let log = store.raw_punch_logs.find((l) => l.id === id);
  if (!log) {
    try {
      const pool = await getSqlPool();
      const findReq = pool.request();
      findReq.input("id", sql.NVarChar(100), id);
      const findRes = await findReq.query("SELECT TOP 1 * FROM nhat_ky_quet_the WHERE id = @id");
      const r = findRes.recordset?.[0] as Record<string, unknown> | undefined;
      if (r) {
        log = {
          id: String(r.id),
          employee_id: String(r.employee_id || ""),
          employee_code: String(r.employee_code || "NV"),
          employee_name: String(r.employee_name || "Nhân viên"),
          department: String(r.department || "Văn phòng"),
          date: String(r.date),
          time: String(r.time),
          device: String(r.device || "QR Chấm Công"),
          machine_status: (r.machine_status as RawPunchLog["machine_status"]) || "Vào",
          verify_type: String(r.verify_type || "Mã QR Động"),
          source: (r.source === "manual" || r.source === "web" ? r.source : "machine") as "machine" | "manual" | "web",
          note: r.note ? String(r.note) : undefined,
          timestamp: r.timestamp ? String(r.timestamp) : undefined,
          created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
        };
        store.raw_punch_logs.unshift(log);
      }
    } catch (err) {
      console.warn("Lỗi tra cứu nhat_ky_quet_the từ SQL Server:", err);
    }
  }

  if (!log) return null;

  const trimmedNote = note.trim();
  log.note = trimmedNote.length > 0 ? trimmedNote : undefined;
  saveDataFile(store);

  const sqlUpdated = await updatePunchLogNoteInSql(id, trimmedNote.length > 0 ? trimmedNote : null);
  if (!sqlUpdated && isSqlServerConfigured()) {
    throw new Error("Không thể cập nhật ghi chú lượt quẹt thẻ trong SQL Server.");
  }

  if (isSupabaseConfigured) {
    Promise.resolve(
      supabase.from("raw_punch_logs").update({ note: log.note }).eq("id", id)
    ).catch((err: unknown) => {
      console.warn("Ngoại lệ khi đồng bộ ghi chú trên Supabase:", err);
    });
  }

  return log;
}

export interface AdjustDayPunchesParams {
  employee_id: string;
  employee_code?: string;
  employee_name?: string;
  department?: string;
  date: string;
  in_time?: string | null;
  out_time?: string | null;
  pairs?: Array<{ inTime?: string | null; outTime?: string | null }>;
  note?: string;
  operator?: string;
}

// Điều chỉnh hoặc bổ sung giờ quẹt Vào / Ra cho nhân viên (hỗ trợ cả 1 cặp và nhiều cặp Vào/Ra trong ngày)
export async function adjustDayPunches(
  params: AdjustDayPunchesParams
): Promise<{ inLog?: RawPunchLog; outLog?: RawPunchLog; savedLogs: RawPunchLog[] }> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) store.raw_punch_logs = [];

  const isSameEmp = (l: RawPunchLog) =>
    l.employee_id === params.employee_id ||
    (l.employee_code && params.employee_code && l.employee_code.toLowerCase() === params.employee_code.toLowerCase());

  const empCode = params.employee_code || "NV";
  const empName = params.employee_name || "Nhân viên";
  const dept = params.department || "Phòng Kỹ Thuật";
  const now = new Date().toISOString();

  let dayLogs = store.raw_punch_logs.filter((l) => isSameEmp(l) && l.date === params.date);
  try {
    const pool = await getSqlPool();
    const qReq = pool.request();
    qReq.input("date", sql.NVarChar(50), params.date);
    qReq.input("empId", sql.NVarChar(100), params.employee_id || "");
    qReq.input("empCode", sql.NVarChar(50), params.employee_code || params.employee_id || "");
    const qRes = await qReq.query(`
      SELECT * FROM nhat_ky_quet_the
      WHERE date = @date AND (employee_id = @empId OR UPPER(employee_code) = UPPER(@empCode))
    `);
    if (qRes.recordset && qRes.recordset.length > 0) {
      dayLogs = qRes.recordset.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        employee_id: String(r.employee_id || ""),
        employee_code: String(r.employee_code || empCode),
        employee_name: String(r.employee_name || empName),
        department: String(r.department || dept),
        date: String(r.date),
        time: String(r.time),
        device: String(r.device || "QR Chấm Công"),
        machine_status: (r.machine_status as RawPunchLog["machine_status"]) || "Vào",
        verify_type: String(r.verify_type || "Mã QR Động"),
        source: (r.source === "manual" || r.source === "web" ? r.source : "machine") as "machine" | "manual" | "web",
        note: r.note ? String(r.note) : undefined,
        timestamp: r.timestamp ? String(r.timestamp) : undefined,
        created_at: r.created_at ? new Date(r.created_at as string).toISOString() : now,
      }));
    }
  } catch (sqlReadErr) {
    console.warn("Lỗi đọc nhat_ky_quet_the trước khi điều chỉnh giờ:", sqlReadErr);
  }

  let inLog: RawPunchLog | undefined;
  let outLog: RawPunchLog | undefined;
  let deletedInId: string | undefined;
  let deletedOutId: string | undefined;
  let multiSavedLogs: RawPunchLog[] | null = null;
  let multiDeletedIds: string[] = [];

  if (Array.isArray(params.pairs) && (params.pairs.length > 0 || (params.in_time === null && params.out_time === null))) {
    const padTime = (t: string) => (t.length === 5 ? `${t}:00` : t);
    const desiredSpecs: Array<{ status: "Vào" | "Ra"; time: string; note: string }> = [];
    params.pairs.forEach((pair, pIdx) => {
      const pairNum = pIdx + 1;
      const rawIn = pair.inTime ? pair.inTime.trim() : "";
      const rawOut = pair.outTime ? pair.outTime.trim() : "";
      if (rawIn) {
        desiredSpecs.push({
          status: "Vào",
          time: padTime(rawIn),
          note: params.note || `Admin điều chỉnh lượt ${pairNum} (Vào)`,
        });
      }
      if (rawOut) {
        desiredSpecs.push({
          status: "Ra",
          time: padTime(rawOut),
          note: params.note || `Admin điều chỉnh lượt ${pairNum} (Ra)`,
        });
      }
    });

    const sortedExisting = [...dayLogs].sort((a, b) => a.time.localeCompare(b.time));
    const existingIdsSet = new Set(sortedExisting.map((l) => l.id));
    store.raw_punch_logs = store.raw_punch_logs.filter((l) => !existingIdsSet.has(l.id));

    multiDeletedIds = sortedExisting.slice(desiredSpecs.length).map((l) => l.id);
    multiSavedLogs = desiredSpecs.map((spec, idx) => {
      const reused = sortedExisting[idx];
      return {
        id: reused ? reused.id : `raw-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        employee_id: params.employee_id,
        employee_code: empCode,
        employee_name: empName,
        department: dept,
        date: params.date,
        time: spec.time,
        device: reused?.device || "Điều chỉnh thủ công (Admin)",
        machine_status: spec.status,
        verify_type: "Admin hiệu chỉnh",
        source: "manual",
        note: spec.note,
        timestamp: toVnIsoTimestamp(params.date, spec.time),
        created_at: reused?.created_at || now,
      };
    });

    for (let i = multiSavedLogs.length - 1; i >= 0; i--) {
      store.raw_punch_logs.unshift(multiSavedLogs[i]);
    }
    inLog = multiSavedLogs.find((l) => l.machine_status === "Vào");
    outLog = [...multiSavedLogs].reverse().find((l) => l.machine_status === "Ra");
  } else if (params.in_time === null && params.out_time === null) {
    // Xóa toàn bộ lượt chấm công trong ngày (bao gồm Vào, Ra và Tự động) khi Admin để trống cả 2 ô
    const existingIdsSet = new Set(dayLogs.map((l) => l.id));
    store.raw_punch_logs = store.raw_punch_logs.filter((l) => !existingIdsSet.has(l.id));
    multiDeletedIds = Array.from(existingIdsSet);
    inLog = undefined;
    outLog = undefined;
  } else {
    inLog = dayLogs.find((l) => l.machine_status === "Vào");
    outLog = dayLogs.find((l) => l.machine_status === "Ra");

    // 1. Xử lý giờ VÀO
    if (params.in_time) {
      const formattedIn = params.in_time.length === 5 ? `${params.in_time}:00` : params.in_time;
      if (inLog) {
        inLog.time = formattedIn;
        inLog.timestamp = toVnIsoTimestamp(params.date, formattedIn);
        if (params.note) inLog.note = params.note;
        inLog.source = "manual";
      } else {
        const newInLog: RawPunchLog = {
          id: `raw-${Date.now()}-in-${Math.random().toString(36).substring(2, 6)}`,
          employee_id: params.employee_id,
          employee_code: empCode,
          employee_name: empName,
          department: dept,
          date: params.date,
          time: formattedIn,
          device: "Điều chỉnh thủ công (Admin)",
          machine_status: "Vào",
          verify_type: "Admin hiệu chỉnh",
          source: "manual",
          note: params.note || "Admin điều chỉnh giờ vào",
          timestamp: toVnIsoTimestamp(params.date, formattedIn),
          created_at: now,
        };
        store.raw_punch_logs.unshift(newInLog);
        inLog = newInLog;
      }
    } else if (params.in_time === null && inLog) {
      deletedInId = inLog.id;
      store.raw_punch_logs = store.raw_punch_logs.filter((l) => l.id !== deletedInId);
      inLog = undefined;
    }

    // 2. Xử lý giờ RA
    if (params.out_time) {
      const formattedOut = params.out_time.length === 5 ? `${params.out_time}:00` : params.out_time;
      if (outLog) {
        outLog.time = formattedOut;
        outLog.timestamp = toVnIsoTimestamp(params.date, formattedOut);
        if (params.note) outLog.note = params.note;
        outLog.source = "manual";
      } else {
        const newOutLog: RawPunchLog = {
          id: `raw-${Date.now()}-out-${Math.random().toString(36).substring(2, 6)}`,
          employee_id: params.employee_id,
          employee_code: empCode,
          employee_name: empName,
          department: dept,
          date: params.date,
          time: formattedOut,
          device: "Điều chỉnh thủ công (Admin)",
          machine_status: "Ra",
          verify_type: "Admin hiệu chỉnh",
          source: "manual",
          note: params.note || "Admin điều chỉnh giờ ra",
          timestamp: toVnIsoTimestamp(params.date, formattedOut),
          created_at: now,
        };
        store.raw_punch_logs.unshift(newOutLog);
        outLog = newOutLog;
      }
    } else if (params.out_time === null && outLog) {
      deletedOutId = outLog.id;
      store.raw_punch_logs = store.raw_punch_logs.filter((l) => l.id !== deletedOutId);
      outLog = undefined;
    }
  }

  const finalSavedLogs: RawPunchLog[] = multiSavedLogs
    ? multiSavedLogs
    : ([inLog, outLog].filter(Boolean) as RawPunchLog[]);

  saveDataFile(store);

  // Đồng bộ vào SQL Server trong transaction ACID nếu có kết nối
  if (isSqlServerConfigured()) {
    const pool = await getSqlPool();
    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      const upsertPunchInTx = async (log: RawPunchLog) => {
        const req = new sql.Request(tx);
        req.input("id", sql.NVarChar(100), log.id);
        req.input("employee_id", sql.NVarChar(100), log.employee_id || null);
        req.input("employee_code", sql.NVarChar(50), log.employee_code || null);
        req.input("employee_name", sql.NVarChar(255), log.employee_name || null);
        req.input("department", sql.NVarChar(100), log.department || null);
        req.input("date", sql.NVarChar(50), log.date || null);
        req.input("time", sql.NVarChar(50), log.time || null);
        req.input("device", sql.NVarChar(100), log.device || "Điều chỉnh thủ công (Admin)");
        req.input("machine_status", sql.NVarChar(100), log.machine_status || "Vào");
        req.input("verify_type", sql.NVarChar(100), log.verify_type || "Admin hiệu chỉnh");
        req.input("source", sql.NVarChar(100), log.source || "manual");
        req.input("note", sql.NVarChar(sql.MAX), log.note || null);
        req.input("timestamp", sql.NVarChar(100), log.timestamp || toVnIsoTimestamp(log.date, log.time));
        await req.query(`
          MERGE INTO nhat_ky_quet_the WITH (HOLDLOCK) AS target
          USING (SELECT @id AS id) AS src
          ON target.id = src.id
          WHEN MATCHED THEN
            UPDATE SET
              time = @time, device = @device, machine_status = @machine_status,
              verify_type = @verify_type, source = @source, note = @note, timestamp = @timestamp
          WHEN NOT MATCHED THEN
            INSERT (id, employee_id, employee_code, employee_name, department, date, time, device, machine_status, verify_type, source, note, timestamp, created_at)
            VALUES (@id, @employee_id, @employee_code, @employee_name, @department, @date, @time, @device, @machine_status, @verify_type, @source, @note, @timestamp, GETDATE());
        `);
      };

      const extraDeletedIds =
        multiSavedLogs || (params.in_time === null && params.out_time === null)
          ? multiDeletedIds
          : dayLogs
              .filter((l) => (params.in_time === null && l.machine_status === "Vào") || (params.out_time === null && l.machine_status === "Ra"))
              .map((l) => l.id);
      const allDeleteIds = Array.from(new Set([...(deletedInId ? [deletedInId] : []), ...(deletedOutId ? [deletedOutId] : []), ...extraDeletedIds]));

      for (const delId of allDeleteIds) {
        const dReq = new sql.Request(tx);
        dReq.input("delId", sql.NVarChar(100), delId);
        await dReq.query("DELETE FROM nhat_ky_quet_the WHERE id = @delId");
      }
      for (const sLog of finalSavedLogs) {
        await upsertPunchInTx(sLog);
      }
      await tx.commit();
    } catch (txErr) {
      try {
        await tx.rollback();
      } catch {}
      throw new Error(
        txErr instanceof Error ? `Không thể lưu điều chỉnh giờ vào SQL Server: ${txErr.message}` : "Không thể lưu điều chỉnh giờ vào SQL Server."
      );
    }
  } else {
    for (const delId of [...(deletedInId ? [deletedInId] : []), ...(deletedOutId ? [deletedOutId] : []), ...multiDeletedIds]) {
      await deletePunchLogFromSql(delId);
    }
    for (const sLog of finalSavedLogs) {
      await syncSinglePunchLogToSql(sLog);
    }
  }

  // Đồng bộ lên Supabase nếu có cấu hình
  if (isSupabaseConfigured) {
    for (const sLog of finalSavedLogs) {
      Promise.resolve(supabase.from("raw_punch_logs").upsert(sLog)).catch(() => {});
    }
  }

  // Tự động tính lại bảng tổng hợp công của tháng và ghi nhận kiểm toán
  const month = params.date.slice(0, 7);
  await calculateMonthlyAttendance(month);
  await saveAttendanceAuditLogInSql({
    action: "ADJUST_PUNCH",
    month,
    targetId: inLog?.id || outLog?.id || `${params.employee_id}_${params.date}`,
    actorName: params.operator || "Admin",
    actorRole: "ADMIN",
    reason: params.note || `Điều chỉnh giờ ngày ${params.date}`,
    details: JSON.stringify({
      employee_code: empCode,
      employee_name: empName,
      date: params.date,
      in_time: params.in_time,
      out_time: params.out_time,
      pairs: params.pairs,
    }),
  });

  return { inLog, outLog, savedLogs: finalSavedLogs };
}

// Lấy danh sách đơn nghỉ / chấm công vắng - SQL-SERVER-FIRST
export async function getLeaveRecords(filter?: {
  employeeId?: string;
  month?: string;
  status?: string;
  department?: string;
}): Promise<LeaveRecord[]> {
  let leaves: LeaveRecord[] = [];
  let loadedFromSql = false;

  try {
    const pool = await getSqlPool();
    let query = "SELECT * FROM nghi_phep WHERE 1=1";
    const req = pool.request();
    if (filter?.employeeId) {
      req.input("empId", sql.NVarChar(100), filter.employeeId);
      query += " AND (employee_id = @empId OR UPPER(employee_code) = UPPER(@empId))";
    }
    if (filter?.status) {
      req.input("status", sql.NVarChar(50), filter.status);
      query += " AND status = @status";
    }
    if (filter?.department) {
      req.input("dept", sql.NVarChar(100), filter.department);
      query += " AND department = @dept";
    }
    if (filter?.month) {
      const monthStart = `${filter.month}-01`;
      const monthEnd = `${filter.month}-31`;
      req.input("monthStart", sql.NVarChar(50), monthStart);
      req.input("monthEnd", sql.NVarChar(50), monthEnd);
      query += " AND (from_date <= @monthEnd AND to_date >= @monthStart)";
    }
    query += " ORDER BY from_date DESC";
    const res = await req.query(query);
    if (res.recordset) {
      loadedFromSql = true;
      leaves = res.recordset.map((l: Record<string, unknown>) => ({
        id: String(l.id),
        employee_id: String(l.employee_id || ""),
        employee_code: String(l.employee_code || ""),
        employee_name: String(l.employee_name || ""),
        department: String(l.department || ""),
        from_date: String(l.from_date || ""),
        to_date: String(l.to_date || ""),
        leave_type: String(l.leave_type || "P"),
        leave_type_name: String(l.leave_type_name || "Nghỉ phép"),
        session: (l.session as LeaveRecord["session"]) || "Cả ngày",
        days_count: Number(l.days_count) || 1,
        is_paid_leave: Boolean(l.is_paid_leave),
        status: (l.status as LeaveRecord["status"]) || "approved",
        reason: l.reason ? String(l.reason) : "",
        approved_by: l.approved_by ? String(l.approved_by) : undefined,
        created_at: l.created_at ? new Date(l.created_at as string).toISOString() : new Date().toISOString(),
      }));
    }
  } catch (err) {
    console.warn("Lỗi đọc nghi_phep từ SQL Server, chuyển sang dữ liệu dự phòng:", err);
  }

  const store = ensureDataFile();
  if (!loadedFromSql) {
    if (!store.leave_records) {
      store.leave_records = [];
      saveDataFile(store);
    }

    if (isSupabaseConfigured) {
      try {
        let query = supabase
          .from("leave_records")
          .select("*")
          .order("from_date", { ascending: false });

        if (filter?.employeeId) {
          query = query.or(`employee_id.eq.${filter.employeeId},employee_code.eq.${filter.employeeId}`);
        }
        if (filter?.status) query = query.eq("status", filter.status);
        if (filter?.department) query = query.eq("department", filter.department);
        if (filter?.month) {
          query = query.or(`from_date.gte.${filter.month}-01,to_date.gte.${filter.month}-01`);
        }

        const { data, error } = await query;
        if (!error && data && data.length > 0) {
          const localMap = new Map((store.leave_records || []).map((l, idx) => [l.id, idx]));
          let hasChanges = false;
          for (const sbLeave of (data as unknown as LeaveRecord[])) {
            if (!localMap.has(sbLeave.id)) {
              store.leave_records.push(sbLeave);
              localMap.set(sbLeave.id, store.leave_records.length - 1);
              hasChanges = true;
            } else {
              const idx = localMap.get(sbLeave.id)!;
              const current = store.leave_records[idx];
              if (current.status !== sbLeave.status || current.approved_by !== sbLeave.approved_by) {
                store.leave_records[idx] = { ...current, ...sbLeave };
                hasChanges = true;
              }
            }
          }
          if (hasChanges) saveDataFile(store);
        }
      } catch (err) {
        console.warn("Lỗi đồng bộ nền leave_records từ Supabase:", err);
      }
    }

    leaves = store.leave_records || [];
    if (filter?.employeeId) {
      leaves = leaves.filter(
        (l) => l.employee_id === filter.employeeId || l.employee_code === filter.employeeId
      );
    }
    if (filter?.month) {
      const monthStart = `${filter.month}-01`;
      const monthEnd = `${filter.month}-31`;
      leaves = leaves.filter(
        (l) => l.from_date <= monthEnd && l.to_date >= monthStart
      );
    }
    if (filter?.status) leaves = leaves.filter((l) => l.status === filter.status);
    if (filter?.department) leaves = leaves.filter((l) => l.department === filter.department);
  }

  const allEmployees = await getEmployees({ includeSuperAdmin: true });
  const empMap = new Map(allEmployees.map((e) => [e.id, e]));
  const empCodeMap = new Map(
    allEmployees
      .filter((e) => e.employee_code)
      .map((e) => [e.employee_code!.toLowerCase(), e])
  );

  const enrichedLeaves = leaves.map((l) => {
    const emp = empMap.get(l.employee_id) || (l.employee_code ? empCodeMap.get(l.employee_code.toLowerCase()) : undefined);
    if (emp) {
      return {
        ...l,
        employee_name: emp.full_name || l.employee_name,
        department: emp.department || l.department,
      };
    }
    return l;
  });

  // Khử trùng lặp các đơn đang hiệu lực trùng nhân viên + ngày + buổi (giữ bản mới nhất)
  const sortedNewest = [...enrichedLeaves].sort((a, b) => {
    const dateCmp = b.from_date.localeCompare(a.from_date);
    if (dateCmp !== 0) return dateCmp;
    return (b.created_at || "").localeCompare(a.created_at || "");
  });

  const seenActiveKeys = new Set<string>();
  const deduplicatedLeaves: LeaveRecord[] = [];
  for (const item of sortedNewest) {
    const st = (item.status || "").toLowerCase();
    if (st === "rejected" || st === "từ chối") {
      deduplicatedLeaves.push(item);
      continue;
    }
    const empKey = (item.employee_code || item.employee_id || "").trim().toUpperCase();
    const sessKey = (item.session || "Cả ngày").trim();
    const toDateKey = item.to_date || item.from_date;
    const dedupKey = `${empKey}|${item.from_date}|${toDateKey}|${sessKey}`;
    if (seenActiveKeys.has(dedupKey)) {
      continue;
    }
    seenActiveKeys.add(dedupKey);
    deduplicatedLeaves.push(item);
  }

  return deduplicatedLeaves;
}

// Lưu đơn chấm công vắng mới - SQL-SERVER-FIRST
export async function saveLeaveRecord(
  leave: Omit<LeaveRecord, "id" | "created_at"> & { id?: string; created_at?: string }
): Promise<LeaveRecord> {
  const store = ensureDataFile();
  if (!store.leave_records) store.leave_records = [...DEFAULT_LEAVE_RECORDS_BACKEND];

  const id = leave.id || `leave-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const newLeave: LeaveRecord = {
    ...leave,
    id,
    created_at: leave.created_at || now,
  };

  const existingIdx = store.leave_records.findIndex((l) => l.id === id);
  if (existingIdx !== -1) {
    store.leave_records[existingIdx] = newLeave;
  } else {
    store.leave_records.unshift(newLeave);
  }
  saveDataFile(store);

  const synced = await syncSingleLeaveToSql(newLeave);
  if (!synced && isSqlServerConfigured()) {
    throw new Error("Không thể lưu đơn nghỉ phép vào SQL Server.");
  }

  if (isSupabaseConfigured) {
    Promise.resolve(
      supabase.from("leave_records").upsert(newLeave)
    ).catch((err: unknown) => {
      console.warn("Ngoại lệ khi đồng bộ leave_records lên Supabase:", err);
    });
  }

  return newLeave;
}

// Cập nhật trạng thái duyệt đơn chấm công vắng - SQL-SERVER-FIRST
export async function updateLeaveRecordStatus(
  id: string,
  status: "approved" | "pending" | "rejected",
  approvedBy?: string
): Promise<LeaveRecord | null> {
  const store = ensureDataFile();
  if (!store.leave_records) store.leave_records = [];

  let idx = store.leave_records.findIndex((l) => l.id === id);

  if (idx === -1) {
    const tsMatch = id.match(/\d{12,14}/);
    if (tsMatch) {
      const ts = tsMatch[0];
      idx = store.leave_records.findIndex((l) => l.id.includes(ts));
    }
  }

  // Tra cứu trên SQL Server nếu chưa có trong local cache
  if (idx === -1) {
    try {
      const pool = await getSqlPool();
      const findReq = pool.request();
      findReq.input("id", sql.NVarChar(100), id);
      const tsMatch = id.match(/\d{12,14}/);
      findReq.input("tsLike", sql.NVarChar(100), tsMatch ? `%${tsMatch[0]}%` : id);
      const findRes = await findReq.query(
        "SELECT TOP 1 * FROM nghi_phep WHERE id = @id OR id LIKE @tsLike"
      );
      const row = findRes.recordset?.[0] as Record<string, unknown> | undefined;
      if (row) {
        store.leave_records.unshift({
          id: String(row.id),
          employee_id: String(row.employee_id || ""),
          employee_code: String(row.employee_code || ""),
          employee_name: String(row.employee_name || ""),
          department: String(row.department || ""),
          from_date: String(row.from_date || ""),
          to_date: String(row.to_date || ""),
          leave_type: String(row.leave_type || "P"),
          leave_type_name: String(row.leave_type_name || "Nghỉ phép"),
          session: (row.session as LeaveRecord["session"]) || "Cả ngày",
          days_count: Number(row.days_count) || 1,
          is_paid_leave: Boolean(row.is_paid_leave),
          status: (row.status as LeaveRecord["status"]) || "pending",
          reason: row.reason ? String(row.reason) : "",
          approved_by: row.approved_by ? String(row.approved_by) : undefined,
          created_at: row.created_at ? new Date(row.created_at as string).toISOString() : new Date().toISOString(),
        });
        idx = 0;
      }
    } catch (sqlErr) {
      console.warn("Lỗi tra cứu nghi_phep từ SQL Server:", sqlErr);
    }
  }

  if (idx === -1 && isSupabaseConfigured) {
    try {
      const { data } = await supabase.from("leave_records").select("*").eq("id", id).maybeSingle();
      if (data) {
        store.leave_records.unshift(data as unknown as LeaveRecord);
        idx = 0;
      }
    } catch (e) {
      console.warn("Lỗi tra cứu leave_records từ Supabase:", e);
    }
  }

  if (idx === -1 || !store.leave_records[idx]) return null;

  const updatedLeave = store.leave_records[idx];
  updatedLeave.status = status;
  if (approvedBy) {
    updatedLeave.approved_by = approvedBy;
  }
  saveDataFile(store);

  const synced = await syncSingleLeaveToSql(updatedLeave);
  if (!synced && isSqlServerConfigured()) {
    throw new Error("Không thể cập nhật trạng thái đơn nghỉ phép trên SQL Server.");
  }

  if (isSupabaseConfigured) {
    const targetId = store.leave_records[idx].id;
    const updatePayload: Record<string, unknown> = { status };
    if (approvedBy) updatePayload.approved_by = approvedBy;
    try {
      await supabase.from("leave_records").update(updatePayload).eq("id", targetId);
    } catch {}
  }

  return store.leave_records[idx];
}

// Xóa đơn chấm công vắng - SQL-SERVER-FIRST
export async function deleteLeaveRecord(id: string): Promise<boolean> {
  const store = ensureDataFile();
  let localDeleted = false;
  let sqlDeleted = false;
  let targetId = id;

  if (store.leave_records) {
    let idx = store.leave_records.findIndex((l) => l.id === id);
    if (idx === -1) {
      const tsMatch = id.match(/\d{12,14}/);
      if (tsMatch) {
        idx = store.leave_records.findIndex((l) => l.id.includes(tsMatch[0]));
      }
    }
    if (idx !== -1) {
      targetId = store.leave_records[idx].id;
      store.leave_records.splice(idx, 1);
      saveDataFile(store);
      localDeleted = true;
    }
  }

  try {
    const pool = await getSqlPool();
    const delReq = pool.request();
    delReq.input("id", sql.NVarChar(100), id);
    delReq.input("targetId", sql.NVarChar(100), targetId);
    const res = await delReq.query("DELETE FROM nghi_phep WHERE id = @targetId OR id = @id");
    sqlDeleted = (res.rowsAffected?.[0] ?? 0) > 0;
  } catch (err) {
    console.warn("Lỗi sync xóa nghỉ phép khỏi SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể xóa đơn nghỉ phép khỏi SQL Server.");
    }
  }

  let deleted = sqlDeleted || localDeleted;
  if (isSupabaseConfigured) {
    try {
      const { error } = await supabase.from("leave_records").delete().eq("id", targetId);
      if (!error) deleted = true;
    } catch {}
  }

  return deleted;
}

// ============================================================================
// HÀM TÍNH TOÁN BÁO CÁO CÔNG THÁNG CHUẨN XÁC LIÊN KẾT 3 MÀN HÌNH
// (Raw logs + Leave records -> Monthly attendance summary)
// ============================================================================
export async function calculateMonthlyAttendance(
  month: string, // YYYY-MM (e.g. "2026-10" or "2026-09")
  departmentId?: string,
  options?: { syncSql?: boolean }
): Promise<MonthlyAttendanceSummaryResult> {
  const store = ensureDataFile();

  // Đảm bảo dữ liệu thô và đơn vắng đã được khởi tạo
  if (!store.raw_punch_logs) store.raw_punch_logs = [];
  if (!store.leave_records) store.leave_records = [];

  // Đọc song song các bảng nguồn trong 1 lượt Promise.all
  const [
    allEmployees,
    dynamicShifts,
    dynamicSchedules,
    dynamicAssignments,
    rawLogs,
    allLeaves,
    companyHolidays,
    supplementalShifts,
  ] = await Promise.all([
    getEmployees(),
    getCompanyShifts(),
    getCompanySchedules(),
    getCompanyAssignments(),
    getRawPunchLogs({ month, preserveAllPunches: true }),
    getLeaveRecords({ month }),
    getCompanyHolidaysFromSql(),
    getSupplementalShifts(),
  ]);

  const holidayDateSet = new Set(companyHolidays.map((h) => h.date));

  // Lọc chỉ những nhân viên chính thức (bỏ Super Admin)
  let employees = allEmployees.filter((e) => {
    const roleUpper = String(e.role || "").toUpperCase();
    return roleUpper !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
  });

  if (departmentId) {
    employees = employees.filter(
      (e) => e.departmentId === departmentId || e.department === departmentId
    );
  }

  const leaveRecords = allLeaves.filter(
    (l) => l.status === "approved" && (l.from_date.startsWith(month) || l.to_date.startsWith(month))
  );

  // Sinh danh sách tất cả các ngày trong tháng theo lịch VN
  const monthRange = getMonthRangeVn(month);
  const year = monthRange.year;
  const m = monthRange.month;
  const daysInMonth = monthRange.daysInMonth;

  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = String(d).padStart(2, "0");
    dates.push(`${year}-${String(m).padStart(2, "0")}-${dStr}`);
  }

  const dayNames = ["CN", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy"];
  const todayStr = getVnDateString();
  const pairingMode = dynamicSchedules?.[0]?.inOutMode || "Vào đầu - Ra cuối";

  const processedRows: ProcessedAttendanceDay[] = [];
  let totalWorkDays = 0;
  let totalOtHours = 0;

  employees.forEach((emp) => {
    const empAllMonthLogs = rawLogs.filter((p) => doesEmployeeMatchPunch(emp, p));
    const shiftByDate = new Map<string, ShiftRuleConfig>();
    const nightShiftDates = new Set<string>();
    const approvedLeaveSessionByDate = new Map<string, string | null>();
    const empUniqueDates = Array.from(new Set(empAllMonthLogs.map((p) => p.date)));

    for (const ds of empUniqueDates) {
      const pParts = ds.split("-").map(Number);
      const dObj = new Date(Date.UTC(pParts[0], pParts[1] - 1, pParts[2], 12, 0, 0));
      const baseShift = resolveEmployeeShift({
        empId: emp.id,
        employeeCode: emp.employee_code,
        dateObj: dObj,
        dateStr: ds,
        timeIn: null,
        timeOut: null,
        shifts: dynamicShifts,
        schedules: dynamicSchedules,
        assignments: dynamicAssignments,
        supplementalShifts,
      });
      const sObj = baseShift.scheduledShiftObj || baseShift.shiftObj;
      if (sObj) {
        shiftByDate.set(ds, sObj);
        const sm = parseTimeStrToMinutes(sObj.firstHalfStart);
        const em = parseTimeStrToMinutes(sObj.secondHalfEnd);
        if (sm !== null && em !== null && em <= sm) {
          nightShiftDates.add(ds);
        }
      }
      const empLeave = leaveRecords.find(
        (l) =>
          l.from_date <= ds &&
          l.to_date >= ds &&
          doesEmployeeMatchPunch(emp, {
            employee_id: l.employee_id,
            employee_code: l.employee_code,
          })
      );
      if (empLeave?.session) {
        approvedLeaveSessionByDate.set(ds, empLeave.session);
      }
    }

    const pairedMap = groupEmployeePunchesByDayWithOvernight(empAllMonthLogs, {
      pairingMode,
      nightShiftDates,
      shiftByDate,
      approvedLeaveSessionByDate,
    });

    dates.forEach((dateStr) => {
      const parts = dateStr.split("-").map(Number);
      const dayIdx = getVnDayOfWeek(dateStr);
      const dateObj = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
      const dayOfWeek = dayNames[dayIdx];
      const dateDisplay = `${String(parts[2]).padStart(2, "0")}/${String(parts[1]).padStart(2, "0")}/${parts[0]}`;
      const isHoliday = holidayDateSet.has(dateStr) || isDefaultVnHoliday(dateStr);

      const pairedGroup = pairedMap.get(dateStr);
      const empPairs = pairedGroup?.pairs || [];
      const effectiveIn = pairedGroup?.effectiveIn;
      const effectiveOut = pairedGroup?.effectiveOut;
      const missedMorningOutLog = pairedGroup?.missedMorningOutLog;
      const missedAfternoonOutLog = pairedGroup?.missedAfternoonOutLog;
      const missedMiddayOut = Boolean(pairedGroup?.missedMiddayOut);
      const hasAnyPunch = Boolean(pairedGroup && (empPairs.length > 0 || effectiveIn || effectiveOut || missedMorningOutLog || missedAfternoonOutLog));

      // 2. Tìm đơn chấm công vắng ĐÃ DUYỆT bao gồm ngày dateStr (khớp bằng ID/code)
      const approvedLeave = leaveRecords.find(
        (l) =>
          l.from_date <= dateStr &&
          l.to_date >= dateStr &&
          doesEmployeeMatchPunch(emp, {
            employee_id: l.employee_id,
            employee_code: l.employee_code,
          })
      );

      const timeIn: string | null = effectiveIn ? effectiveIn.time.slice(0, 5) : null;
      const timeOut: string | null = effectiveOut ? effectiveOut.time.slice(0, 5) : null;
      let workMinutes = 0;
      let workHours = 0;
      let workDay = 0;
      let ovtHours = 0;
      let nightHours = 0;
      let nightOtHours = 0;
      let lateMinutes = 0;
      let earlyMinutes = 0;
      let isPaidLeave = false;
      let leaveType: string | undefined = undefined;
      let note = "";
      let khongCc = "";
      let status: ProcessedAttendanceDay["status"] = "on_time";

      const missedMorningOutTime = missedMorningOutLog ? missedMorningOutLog.time.slice(0, 5) : null;
      const missedAfternoonOutTime = missedAfternoonOutLog ? missedAfternoonOutLog.time.slice(0, 5) : null;
      const hasOpenExtraPair = Boolean(
        empPairs.length > 1 &&
          empPairs[empPairs.length - 1].inLog?.time &&
          !empPairs[empPairs.length - 1].outLog
      );
      const openExtraInTime = hasOpenExtraPair
        ? (empPairs[empPairs.length - 1].inLog.time.slice(0, 5) || null)
        : null;

      // 3. Nhận diện ca làm việc (hoặc dùng ca đã xếp / Ca bổ sung / đối chiếu đơn vắng nửa buổi / lượt ra trưa)
      const { shiftCode: resolvedShiftCode, shiftObj, isDayOff: resolvedIsDayOff, mismatchError } = resolveEmployeeShift({
        empId: emp.id,
        employeeCode: emp.employee_code,
        dateObj,
        dateStr,
        timeIn,
        timeOut,
        shifts: dynamicShifts,
        schedules: dynamicSchedules,
        assignments: dynamicAssignments,
        supplementalShifts,
        missedMorningOutTime,
        openExtraInTime,
        approvedLeave: approvedLeave
          ? {
              session: approvedLeave.session,
              isPaidLeave: approvedLeave.is_paid_leave !== false,
              workWeight: approvedLeave.session === "Buổi sáng" || approvedLeave.session === "Buổi chiều" ? 0.5 : 1.0,
            }
          : null,
      });

      let shiftCode = resolvedShiftCode;
      const isPaidLeaveApproved = Boolean(approvedLeave && approvedLeave.is_paid_leave !== false);
      const leaveWeight = approvedLeave ? (approvedLeave.session === "Cả ngày" ? 1.0 : 0.5) : 0;

      // TRƯỜNG HỢP 1: CÓ QUẸT THẺ
      if (hasAnyPunch) {
        const metrics = calculateUnifiedDayAttendance({
          inTime: timeIn,
          outTime: timeOut,
          pairs: empPairs.map((pr) => ({
            inTime: pr.inLog.time.slice(0, 5),
            outTime: pr.outLog ? pr.outLog.time.slice(0, 5) : null,
          })),
          shift: shiftObj,
          isDayOff: resolvedIsDayOff || dayIdx === 0,
          isHoliday,
          enableUnscheduledOt: true,
          missedMorningOutTime,
          missedAfternoonOutTime,
          missedMiddayOut,
          approvedLeave: approvedLeave
            ? { workWeight: leaveWeight, isPaidLeave: isPaidLeaveApproved, session: approvedLeave.session }
            : null,
        });

        workMinutes = metrics.standardMinutes;
        workHours = metrics.workHours;
        workDay = metrics.workDay;
        ovtHours = metrics.otHours;
        nightHours = metrics.nightHours;
        nightOtHours = metrics.nightOtHours;
        lateMinutes = metrics.lateMinutes;
        earlyMinutes = metrics.earlyMinutes;

        if (approvedLeave) {
          leaveType = approvedLeave.leave_type;
          isPaidLeave = isPaidLeaveApproved;
        }

        const isHalfDayPaidLeave = Boolean(isPaidLeaveApproved && leaveWeight === 0.5);
        const isAfternoonPaidLeave = Boolean(isHalfDayPaidLeave && approvedLeave?.session?.toLowerCase().includes("chiều"));
        const isMorningPaidLeave = Boolean(isHalfDayPaidLeave && approvedLeave?.session?.toLowerCase().includes("sáng"));

        const syncStartHHmm = (shiftObj.firstHalfStart || "07:30").slice(0, 5);
        const syncMiddayOutHHmm = (
          shiftObj.firstHalfEnd && shiftObj.firstHalfEnd !== "00:00:00"
            ? shiftObj.firstHalfEnd
            : shiftObj.secondHalfEnd || "11:30"
        ).slice(0, 5);
        const syncAfternoonInHHmm = (
          shiftObj.secondHalfStart && shiftObj.secondHalfStart !== "00:00:00"
            ? shiftObj.secondHalfStart
            : shiftObj.firstHalfStart || "13:00"
        ).slice(0, 5);
        const syncEndHHmm = (shiftObj.secondHalfEnd || "17:00").slice(0, 5);

        if (missedMorningOutTime && timeIn && timeOut) {
          khongCc = `Quên vào lúc ${syncStartHHmm}`;
          note = `Quên vào lúc ${syncStartHHmm} (Ra trưa: ${missedMorningOutTime}) • Chiều: ${timeIn} → ${timeOut}`;
          status = "early_leave";
        } else if (missedAfternoonOutTime && timeIn && timeOut) {
          const morningOutStr = empPairs[0]?.outLog?.time?.slice(0, 5) || "";
          khongCc = `Quên vào lúc ${syncAfternoonInHHmm}`;
          note = `Quên vào lúc ${syncAfternoonInHHmm} (Sáng: ${timeIn} → ${morningOutStr || "--:--"} • Ra về: ${missedAfternoonOutTime})`;
          status = shiftObj.singlePunchCounted ? "early_leave" : "absent";
        } else if (missedMiddayOut && timeIn && timeOut) {
          const afternoonInStr = empPairs[1]?.inLog?.time?.slice(0, 5) || "";
          khongCc = `Quên ra lúc ${syncMiddayOutHHmm}`;
          note = `Quên ra lúc ${syncMiddayOutHHmm} (Sáng vào: ${timeIn} • Chiều: ${afternoonInStr || "--:--"} → ${timeOut})`;
          status = shiftObj.singlePunchCounted ? "early_leave" : "absent";
        } else if (hasOpenExtraPair && openExtraInTime && timeIn && timeOut) {
          const openInM = parseTimeToMinutes(openExtraInTime);
          const syncEndM = parseTimeToMinutes(syncEndHHmm);
          const isValidFutureSyncEnd = Boolean(
            openInM !== null &&
              syncEndM !== null &&
              (syncEndM > openInM || Boolean(pairedGroup?.isNightShiftCrossDay))
          );
          const missingOutSyncText = isValidFutureSyncEnd
            ? `Quên ra lúc ${syncEndHHmm}`
            : `Quên ra lượt ${empPairs.length}`;
          khongCc = dateStr === todayStr ? "Chưa quẹt ra" : missingOutSyncText;
          note = `${dateStr === todayStr ? `Vào lượt ${empPairs.length}: ${openExtraInTime}` : missingOutSyncText} (Sáng: ${timeIn} → ${timeOut} • Vào lượt ${empPairs.length}: ${openExtraInTime})`;
          status = shiftObj.singlePunchCounted ? "early_leave" : "absent";
        } else if (!timeIn && timeOut) {
          const splitHalf = classifySinglePunchHalfOnSplitShift({
            inTime: null,
            outTime: timeOut,
            shift: shiftObj,
            approvedLeaveSession: approvedLeave?.session,
          });
          if (isMorningPaidLeave && workDay >= 1) {
            khongCc = "";
            const morningLeaveLabel = formatLeaveSessionForShift(approvedLeave?.session || "Buổi sáng", shiftObj).label;
            note = `${earlyMinutes > 0 ? `Về sớm ${earlyMinutes}p` : `Làm chiều (chốt ${syncAfternoonInHHmm})`} + Nghỉ ${approvedLeave?.leave_type || "P"} (${morningLeaveLabel})`;
            status = earlyMinutes > 0 ? "early_leave" : "on_time";
          } else if (splitHalf?.kind === "morning_out") {
            khongCc = `Quên vào lúc ${syncStartHHmm}`;
            note = `${earlyMinutes > 0 ? `Về sớm ${earlyMinutes}p • ` : ""}Quên vào lúc ${syncStartHHmm} (Ra ${timeOut}) • Chiều nghỉ không lương`;
            status = earlyMinutes > 0 ? "early_leave" : shiftObj.singlePunchCounted ? "on_time" : "absent";
          } else if (mismatchError?.type === "wrong_shift") {
            khongCc = mismatchError.title || "Ngoài giờ ca";
            note = mismatchError.message || `Quẹt ra (${timeOut}) ngoài khung giờ ca (${shiftObj.name})`;
            status = "absent";
          } else {
            khongCc = `Quên vào lúc ${syncStartHHmm}`;
            note = `Quên vào lúc ${syncStartHHmm}`;
            status = shiftObj.singlePunchCounted ? "early_leave" : "absent";
          }
        } else if (timeIn && !timeOut) {
          const splitHalf = classifySinglePunchHalfOnSplitShift({
            inTime: timeIn,
            outTime: null,
            shift: shiftObj,
            approvedLeaveSession: approvedLeave?.session,
          });
          if (isAfternoonPaidLeave && workDay >= 1) {
            khongCc = "";
            const afternoonLeaveLabel = formatLeaveSessionForShift(approvedLeave?.session || "Buổi chiều", shiftObj).label;
            note = `${lateMinutes > 0 ? `Đi muộn ${lateMinutes}p` : `Làm sáng (chốt ${syncMiddayOutHHmm})`} + Nghỉ ${approvedLeave?.leave_type || "P"} (${afternoonLeaveLabel})`;
            status = lateMinutes > 0 ? "late" : "on_time";
          } else if (splitHalf?.kind === "afternoon_in") {
            khongCc = dateStr === todayStr ? "Chưa quẹt ra" : `Quên ra lúc ${syncEndHHmm}`;
            note = `${lateMinutes > 0 ? `Đi muộn ${lateMinutes}p • ` : ""}Vào lượt 2 (${dateStr === todayStr ? "Đang làm chiều" : `Quên ra lúc ${syncEndHHmm}`}) • Sáng nghỉ không lương`;
            status = lateMinutes > 0 ? "late" : "on_time";
          } else if (mismatchError?.type === "wrong_shift") {
            khongCc = mismatchError.title || "Ngoài giờ ca";
            note = mismatchError.message || `Quẹt vào (${timeIn}) ngoài khung giờ ca (${shiftObj.name})`;
            status = "absent";
          } else {
            khongCc = dateStr === todayStr ? "Chưa quẹt ra" : `Quên ra lúc ${syncEndHHmm}`;
            note = lateMinutes > 0
              ? `Đi muộn ${lateMinutes}p (${shiftObj.name})`
              : dateStr === todayStr
              ? "Đã quẹt vào"
              : `Quên ra lúc ${syncEndHHmm}`;
            status = lateMinutes > 0 ? "late" : "on_time";
          }
        } else {
          khongCc = "";
          if (metrics.isUnscheduledOt) {
            note = `Tăng ca ngoài giờ (${shiftObj.name})`;
            status = "on_time";
          } else if (lateMinutes > 0 && earlyMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p, Về sớm ${earlyMinutes}p (${shiftObj.name})`;
            status = "late";
          } else if (lateMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p (${shiftObj.name})`;
            status = "late";
          } else if (earlyMinutes > 0) {
            note = `Về sớm ${earlyMinutes}p (${shiftObj.name})`;
            status = "early_leave";
          } else if (
            shiftCode === "CBS" &&
            isTimeWithinSupplementalWindow(timeIn, shiftObj.firstHalfStart, shiftObj.secondHalfEnd) &&
            isTimeWithinSupplementalWindow(timeOut, shiftObj.firstHalfStart, shiftObj.secondHalfEnd)
          ) {
            note = `Hợp lệ • Ca bổ sung (${shiftObj.firstHalfStart.slice(0, 5)} - ${shiftObj.secondHalfEnd.slice(0, 5)})`;
            status = "on_time";
          } else {
            note = isHoliday ? `Làm việc ngày lễ (${shiftObj.name})` : `Đúng giờ (${shiftObj.name})`;
            status = "on_time";
          }
          if (approvedLeave) {
            const leaveSessionLabel = approvedLeave.session
              ? formatLeaveSessionForShift(approvedLeave.session, shiftObj).label
              : "Nửa ngày";
            note += ` + Nghỉ ${approvedLeave.leave_type} (${leaveSessionLabel})`;
          }
        }
      }
      // TRƯỜNG HỢP 2: KHÔNG QUẸT THẺ NHƯNG LÀ NGÀY NGHỈ LỄ HƯỞNG NGUYÊN LƯƠNG (ngày thường)
      else if (isHoliday && !(resolvedIsDayOff || dayIdx === 0)) {
        const metrics = calculateUnifiedDayAttendance({
          shift: shiftObj,
          isDayOff: false,
          isHoliday: true,
        });
        shiftCode = "LE";
        isPaidLeave = true;
        workDay = metrics.workDay;
        workHours = metrics.workHours;
        workMinutes = metrics.standardMinutes;
        note = "Nghỉ Lễ / Tết hưởng nguyên lương";
        khongCc = "";
        status = "holiday";
      }
      // TRƯỜNG HỢP 3: KHÔNG QUẸT THẺ NHƯNG LÀ NGÀY NGHỈ CHỦ NHẬT / NGÀY NGHỈ TUẦN
      else if (resolvedIsDayOff || dayIdx === 0) {
        shiftCode = "OFF";
        note = "Nghỉ CN";
        khongCc = "";
        workDay = 0;
        workHours = 0;
        status = "holiday";
      }
      // TRƯỜNG HỢP 4: KHÔNG QUẸT THẺ -> KIỂM TRA ĐƠN VẮNG
      else if (approvedLeave) {
        leaveType = approvedLeave.leave_type;
        isPaidLeave = isPaidLeaveApproved;

        if (isPaidLeave) {
          workDay = leaveWeight;
          workHours = workDay * (shiftObj.workHours || 8.0);
          workMinutes = Math.round(workHours * 60);
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type})`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        } else {
          workDay = 0;
          workHours = 0;
          workMinutes = 0;
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type} - R0)`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        }
      }
      // TRƯỜNG HỢP 5: KHÔNG QUẸT THẺ VÀ KHÔNG CÓ ĐƠN VẮNG NÀO
      else {
        if (dateStr <= todayStr) {
          note = "Vắng không phép";
          khongCc = "Không CC cả ngày";
          workDay = 0;
          workHours = 0;
          status = "absent";
        } else {
          note = "";
          khongCc = "";
          workDay = 0;
          workHours = 0;
          status = "on_time";
        }
      }

      totalWorkDays += workDay;
      totalOtHours += ovtHours;

      processedRows.push({
        id: `${emp.id}_${dateStr}`,
        employee_id: emp.id,
        employee_code: emp.employee_code || "NV",
        employee_name: emp.full_name,
        department: emp.department || "Phòng Kỹ Thuật",
        date: dateStr,
        date_display: dateDisplay,
        day_of_week: dayOfWeek,
        shift_code: shiftCode,
        time_in: timeIn,
        time_out: timeOut,
        work_minutes: workMinutes,
        work_hours: workHours,
        work_day: workDay,
        ovt_hours: ovtHours,
        night_hours: nightHours,
        night_ot_hours: nightOtHours,
        late_minutes: lateMinutes,
        early_minutes: earlyMinutes,
        is_paid_leave: isPaidLeave,
        leave_type: leaveType,
        note,
        khong_cc: khongCc,
        status,
      });
    });
  });

  // Đồng bộ kết quả tính toán vào store.attendance và Supabase attendance_records
  const nowIso = new Date().toISOString();
  const newAttendanceRecords: AttendanceRecord[] = processedRows
    .filter((r) => r.time_in || r.time_out || r.work_day > 0 || r.note === "Vắng không phép")
    .map((r) => ({
      id: `att-${r.employee_id}-${r.date}`,
      employee_id: r.employee_id,
      employee_code: r.employee_code,
      employee_name: r.employee_name,
      department: r.department,
      date: r.date,
      check_in_time: r.time_in ? (r.time_in.length === 5 ? `${r.time_in}:00` : r.time_in) : null,
      check_out_time: r.time_out ? (r.time_out.length === 5 ? `${r.time_out}:00` : r.time_out) : null,
      status: r.status,
      work_hours: r.work_hours,
      work_day: r.work_day,
      ot_hours: r.ovt_hours,
      night_hours: r.night_hours || 0,
      night_ot_hours: r.night_ot_hours || 0,
      shift_code: r.shift_code,
      leave_type: r.leave_type || null,
      is_paid_leave: r.is_paid_leave,
      late_minutes: r.late_minutes || 0,
      early_minutes: r.early_minutes || 0,
      note: r.note,
      created_at: nowIso,
      updated_at: nowIso,
    }));

  // Ghi đè hoặc cập nhật các bản ghi của tháng này vào local cache
  const otherMonthAttendance = (store.attendance || []).filter(
    (a) => !a.date.startsWith(month)
  );
  store.attendance = [...newAttendanceRecords, ...otherMonthAttendance];
  saveDataFile(store);

  // Đồng bộ hàng loạt sang Microsoft SQL Server 2019 (ACID Transaction + dọn bản ghi stale của tháng)
  const shouldSyncSql = options?.syncSql ?? true;
  if (shouldSyncSql && isSqlServerConfigured()) {
    const okSql = await runWithAttendanceSqlLock(() =>
      syncBatchAttendanceToSql(newAttendanceRecords, { monthToPrune: month })
    );
    if (!okSql) {
      throw new Error(`Không thể đồng bộ bảng tổng hợp công tháng ${month} sang SQL Server.`);
    }
  }

  // Đồng bộ Supabase nếu đã kết nối
  if (isSupabaseConfigured && newAttendanceRecords.length > 0) {
    try {
      const { error: sbErr } = await supabase.from("attendance_records").upsert(newAttendanceRecords, {
        onConflict: "employee_id,date",
      });
      if (sbErr) {
        console.warn("Lỗi lưu attendance_records lên Supabase:", sbErr.message);
      }
    } catch (sbEx: unknown) {
      console.warn("Ngoại lệ khi upsert attendance_records lên Supabase:", (sbEx instanceof Error ? sbEx.message : undefined));
    }
  }

  return {
    month,
    department_id: departmentId,
    total_employees: employees.length,
    total_records: processedRows.length,
    total_work_days: Math.round(totalWorkDays * 10) / 10,
    total_ot_hours: Math.round(totalOtHours * 10) / 10,
    records: processedRows,
  };
}

/**
 * Đồng bộ toàn bộ dữ liệu 3 mục (Raw logs, Leave records, Attendance summary) lên Supabase
 */
export async function syncAllAttendanceToSupabase(): Promise<{
  rawLogsCount: number;
  leaveRecordsCount: number;
  attendanceCount: number;
  message: string;
}> {
  if (!isSupabaseConfigured) {
    return {
      rawLogsCount: 0,
      leaveRecordsCount: 0,
      attendanceCount: 0,
      message: "Chưa cấu hình Supabase (thiếu URL hoặc ANON KEY)",
    };
  }

  const store = ensureDataFile();
  const rawLogs = store.raw_punch_logs || DEFAULT_RAW_PUNCH_LOGS_BACKEND;
  const leaveRecords = store.leave_records || DEFAULT_LEAVE_RECORDS_BACKEND;

  // 1. Đồng bộ Raw Punch Logs lên Supabase
  let rawCount = 0;
  try {
    const { data, error } = await supabase.from("raw_punch_logs").upsert(rawLogs);
    if (!error) rawCount = rawLogs.length;
  } catch (e) {
    console.warn("Lỗi sync raw_punch_logs:", e);
  }

  // 2. Đồng bộ Leave Records lên Supabase
  let leaveCount = 0;
  try {
    const { data, error } = await supabase.from("leave_records").upsert(leaveRecords);
    if (!error) leaveCount = leaveRecords.length;
  } catch (e) {
    console.warn("Lỗi sync leave_records:", e);
  }

  // 3. Tính toán và đồng bộ Báo cáo công cho tháng hiện tại và tháng trước (giờ VN)
  let attCount = 0;
  try {
    const vnNow = getVnDateParts();
    const currentMonth = vnNow.monthStr;
    const prevY = vnNow.month === 1 ? vnNow.year - 1 : vnNow.year;
    const prevM = vnNow.month === 1 ? 12 : vnNow.month - 1;
    const prevMonth = `${prevY}-${String(prevM).padStart(2, "0")}`;
    const resCurrent = await calculateMonthlyAttendance(currentMonth);
    const resPrev = await calculateMonthlyAttendance(prevMonth);
    attCount = (resCurrent.records.length || 0) + (resPrev.records.length || 0);
  } catch (e) {
    console.warn("Lỗi sync attendance_records:", e);
  }

  return {
    rawLogsCount: rawCount,
    leaveRecordsCount: leaveCount,
    attendanceCount: attCount,
    message: `Đã đồng bộ thành công sang Supabase: ${rawCount} lượt vào/ra, ${leaveCount} đơn vắng, và toàn bộ bảng tổng hợp công!`,
  };
}
