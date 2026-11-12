import {
  ensureDataFile,
  saveDataFile,
  getEmployees,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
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
import { resolveEmployeeShift, parseTimeToMinutes } from "./dich-vu-phan-ca-lam-viec";
import {
  isSqlServerConfigured,
  syncSinglePunchLogToSql,
  syncSingleAttendanceToSql,
  syncBatchAttendanceToSql,
  deletePunchLogFromSql,
  updatePunchLogNoteInSql,
  syncSingleLeaveToSql,
} from "./dich-vu-dong-bo-sqlserver";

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
        e.department AS e_department
      FROM nhat_ky_quet_the p
      LEFT JOIN nhan_vien e ON (p.employee_id = e.id OR p.employee_code = e.employee_code)
      WHERE 1=1
    `;
    const req = pool.request();
    if (filter?.employeeId) {
      req.input("sqlEmpId", sql.NVarChar(100), filter.employeeId);
      query += " AND (p.employee_id = @sqlEmpId OR p.employee_code = @sqlEmpId)";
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
        timestamp: r.timestamp ? String(r.timestamp) : undefined,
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
          query = query.or(`employee_id.eq.${filter.employeeId},employee_code.eq.${filter.employeeId}`);
        }
        if (filter?.fromDate) query = query.gte("date", filter.fromDate);
        if (filter?.toDate) query = query.lte("date", filter.toDate);
        if (filter?.month) query = query.gte("date", `${filter.month}-01`).lte("date", `${filter.month}-31`);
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
      logs = logs.filter(
        (l) => l.employee_id === filter.employeeId || l.employee_code === filter.employeeId
      );
    }
    if (filter?.fromDate) logs = logs.filter((l) => l.date >= filter.fromDate!);
    if (filter?.toDate) logs = logs.filter((l) => l.date <= filter.toDate!);
    if (filter?.month) logs = logs.filter((l) => l.date.startsWith(filter.month!));
    if (filter?.department) logs = logs.filter((l) => l.department === filter.department);
  }

  // TỐI ƯU UX & DATA INTEGRITY: Khử trùng lặp theo quy chuẩn "Vào đầu - Ra cuối"
  const cleanLogs = deduplicateFirstInLastOut(logs);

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
  options?: { knownEmpDayLogs?: RawPunchLog[] }
): Promise<RawPunchLog> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) store.raw_punch_logs = [];

  const isSameEmp = (l: RawPunchLog) =>
    l.employee_id === punch.employee_id ||
    (l.employee_code && punch.employee_code && l.employee_code.toLowerCase() === punch.employee_code.toLowerCase());

  // 1. NẾU CÓ TRUYỀN ID CỤ THỂ (Cập nhật in-place đè lên bản ghi Ra hiện có)
  if (punch.id) {
    const existingIdx = store.raw_punch_logs.findIndex((l) => l.id === punch.id);
    const baseRecord = existingIdx !== -1 ? store.raw_punch_logs[existingIdx] : undefined;
    const updatedLog: RawPunchLog = {
      ...(baseRecord || {}),
      ...punch,
      id: punch.id,
      timestamp: punch.timestamp || `${punch.date}T${punch.time}.000Z`,
      created_at: baseRecord?.created_at || punch.created_at || new Date().toISOString(),
    };

    if (existingIdx !== -1) {
      store.raw_punch_logs[existingIdx] = updatedLog;
    } else {
      store.raw_punch_logs.unshift(updatedLog);
    }

    store.raw_punch_logs = store.raw_punch_logs.filter((l) => {
      if (l.id === punch.id) return true;
      if (isSameEmp(l) && l.date === punch.date && l.machine_status === "Ra") {
        return false;
      }
      return true;
    });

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

  // 2. TỰ ĐỘNG CHỐNG TRÙNG LẶP & ÁP DỤNG QUY TẮC "VÀO ĐẦU - RA CUỐI":
  let empDayLogs = options?.knownEmpDayLogs
    ? options.knownEmpDayLogs
    : store.raw_punch_logs.filter((l) => isSameEmp(l) && l.date === punch.date);
  if (!options?.knownEmpDayLogs) {
    try {
      const sqlLogsForDay = await getRawPunchLogs({
        employeeId: punch.employee_id || punch.employee_code,
        fromDate: punch.date,
        toDate: punch.date,
      });
      if (sqlLogsForDay.length > 0) {
        empDayLogs = sqlLogsForDay;
      }
    } catch {}
  }

  // Nếu là lượt quét VÀO:
  if (punch.machine_status === "Vào") {
    const existingIn = empDayLogs.find((l) => l.machine_status === "Vào");
    if (existingIn) {
      console.log(`[Anti-dup] Giữ lượt Vào đầu tiên ${existingIn.time} cho ${punch.employee_code}`);
      return existingIn;
    }
  }

  // Nếu là lượt quét RA:
  if (punch.machine_status === "Ra") {
    const existingIn = empDayLogs.find((l) => l.machine_status === "Vào");
    if (existingIn) {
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
      existingOut.timestamp = punch.timestamp || `${punch.date}T${punch.time}.000Z`;
      if (punch.note) existingOut.note = punch.note;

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

  // 3. TẠO BẢN GHI MỚI HỢP LỆ
  const id = `raw-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const newLog: RawPunchLog = {
    ...punch,
    id,
    timestamp: punch.timestamp || `${punch.date}T${punch.time}.000Z`,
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

// Xóa lượt quẹt thẻ thô - Xóa trực tiếp trên SQL Server + local cache (Có ghi nhận Audit Trail)
export async function deleteRawPunchLog(id: string, reason?: string, deletedBy?: string): Promise<boolean> {
  const store = ensureDataFile();
  let localDeleted = false;
  let sqlDeleted = false;
  let targetLog: RawPunchLog | undefined;

  if (store.raw_punch_logs) {
    const initialLen = store.raw_punch_logs.length;
    targetLog = store.raw_punch_logs.find((l) => l.id === id);
    store.raw_punch_logs = store.raw_punch_logs.filter((l) => l.id !== id);
    if (store.raw_punch_logs.length !== initialLen) {
      saveDataFile(store);
      localDeleted = true;
    }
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

  const deleted = sqlDeleted || localDeleted;
  if (deleted) {
    console.log(
      `[Audit Trail] Đã xóa lượt quẹt thẻ ID=${id} (${targetLog?.employee_name || "NV"} - ${targetLog?.date || ""} ${targetLog?.time || ""}) bởi ${deletedBy || "Admin"}. Lý do: ${reason || "Không nêu lý do"}`
    );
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
  note?: string;
  operator?: string;
}

// Điều chỉnh hoặc bổ sung giờ quẹt Vào / Ra cho nhân viên (Admin xử lý trường hợp quên quẹt ra/vào)
export async function adjustDayPunches(
  params: AdjustDayPunchesParams
): Promise<{ inLog?: RawPunchLog; outLog?: RawPunchLog }> {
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

  let inLog: RawPunchLog | undefined = dayLogs.find((l) => l.machine_status === "Vào");
  let outLog: RawPunchLog | undefined = dayLogs.find((l) => l.machine_status === "Ra");
  let deletedInId: string | undefined;
  let deletedOutId: string | undefined;

  // 1. Xử lý giờ VÀO
  if (params.in_time) {
    const formattedIn = params.in_time.length === 5 ? `${params.in_time}:00` : params.in_time;
    if (inLog) {
      inLog.time = formattedIn;
      inLog.timestamp = `${params.date}T${formattedIn}.000Z`;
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
        timestamp: `${params.date}T${formattedIn}.000Z`,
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
      outLog.timestamp = `${params.date}T${formattedOut}.000Z`;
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
        timestamp: `${params.date}T${formattedOut}.000Z`,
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

  saveDataFile(store);

  // Đồng bộ bất biến lên Microsoft SQL Server 2019 (Bảng nhat_ky_quet_the)
  let sqlOk = true;
  if (deletedInId) sqlOk = (await deletePunchLogFromSql(deletedInId)) && sqlOk;
  if (deletedOutId) sqlOk = (await deletePunchLogFromSql(deletedOutId)) && sqlOk;
  if (inLog) sqlOk = (await syncSinglePunchLogToSql(inLog)) && sqlOk;
  if (outLog) sqlOk = (await syncSinglePunchLogToSql(outLog)) && sqlOk;
  if (!sqlOk && isSqlServerConfigured()) {
    throw new Error("Không thể lưu điều chỉnh giờ chấm công vào SQL Server.");
  }

  // Đồng bộ lên Supabase nếu có cấu hình
  if (isSupabaseConfigured) {
    if (inLog) {
      Promise.resolve(supabase.from("raw_punch_logs").upsert(inLog)).catch(() => {});
    }
    if (outLog) {
      Promise.resolve(supabase.from("raw_punch_logs").upsert(outLog)).catch(() => {});
    }
  }

  // Tự động tính lại bảng tổng hợp công của tháng
  const month = params.date.slice(0, 7);
  try {
    await calculateMonthlyAttendance(month);
  } catch (calcErr) {
    console.warn("Lỗi tự động tính lại công sau điều chỉnh giờ:", calcErr);
  }

  console.log(
    `[Audit Trail] Đã điều chỉnh giờ công cho [${empCode}] ${empName} ngày ${params.date}: Vào=${params.in_time || "-"}, Ra=${params.out_time || "-"} bởi ${params.operator || "Admin"}`
  );

  return { inLog, outLog };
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
      req.input("monthLike", sql.NVarChar(50), `${filter.month}%`);
      query += " AND (from_date LIKE @monthLike OR to_date LIKE @monthLike)";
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
      leaves = leaves.filter(
        (l) => l.from_date.startsWith(filter.month!) || l.to_date.startsWith(filter.month!)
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

  return enrichedLeaves.sort((a, b) => b.from_date.localeCompare(a.from_date));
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

  // Đọc song song toàn bộ 6 bảng chỉ trong 1 lượt Promise.all thay vì đợi nối tiếp
  const [
    allEmployees,
    dynamicShifts,
    dynamicSchedules,
    dynamicAssignments,
    rawLogs,
    allLeaves,
  ] = await Promise.all([
    getEmployees(),
    getCompanyShifts(),
    getCompanySchedules(),
    getCompanyAssignments(),
    getRawPunchLogs({ month }),
    getLeaveRecords({ month }),
  ]);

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

  // Sinh danh sách tất cả các ngày trong tháng (1 đến 28/30/31)
  const [yearStr, monthStr] = month.split("-");
  const year = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10);
  const daysInMonth = new Date(year, m, 0).getDate();

  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = String(d).padStart(2, "0");
    dates.push(`${year}-${String(m).padStart(2, "0")}-${dStr}`);
  }

  const dayNames = ["CN", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy"];
  const todayStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const processedRows: ProcessedAttendanceDay[] = [];
  let totalWorkDays = 0;
  let totalOtHours = 0;

  // Cấu hình ca hành chính chuẩn
  const SHIFT_START_MINS = 8 * 60; // 08:00
  const SHIFT_END_MINS = 17 * 60; // 17:00
  const ALLOW_LATE_MINS = 5;
  const ALLOW_EARLY_MINS = 5;
  const LUNCH_BREAK_MINS = 60; // 12:00 - 13:00

  employees.forEach((emp) => {
    dates.forEach((dateStr) => {
      const parts = dateStr.split("-").map(Number);
      const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
      const dayIdx = dateObj.getDay();
      const dayOfWeek = dayNames[dayIdx];
      const dateDisplay = `${String(parts[2]).padStart(2, "0")}/${String(parts[1]).padStart(2, "0")}/${parts[0]}`;

      // 1. Tìm các lần quẹt thẻ thô của nhân viên trong ngày dateStr
      const empPunches = rawLogs
        .filter(
          (p) =>
            p.date === dateStr &&
            (p.employee_id === emp.id ||
              (emp.employee_code && p.employee_code && (
                emp.employee_code.toLowerCase() === p.employee_code.toLowerCase()
              )) ||
              (emp.full_name && p.employee_name && (
                emp.full_name.toLowerCase().includes(p.employee_name.toLowerCase()) ||
                p.employee_name.toLowerCase().includes(emp.full_name.toLowerCase())
              )))
        )
        .sort((a, b) => a.time.localeCompare(b.time));

      // 2. Tìm đơn chấm công vắng được duyệt bao gồm ngày dateStr
      const approvedLeave = leaveRecords.find(
        (l) =>
          l.from_date <= dateStr &&
          l.to_date >= dateStr &&
          (l.employee_id === emp.id ||
            (emp.employee_code && l.employee_code && (
              emp.employee_code.toLowerCase() === l.employee_code.toLowerCase()
            )) ||
            (emp.full_name && l.employee_name && (
              emp.full_name.toLowerCase().includes(l.employee_name.toLowerCase()) ||
              l.employee_name.toLowerCase().includes(emp.full_name.toLowerCase())
            )))
      );

      let timeIn: string | null = null;
      let timeOut: string | null = null;
      let workMinutes = 0;
      let workHours = 0;
      let workDay = 0;
      let ovtHours = 0;
      let lateMinutes = 0;
      let earlyMinutes = 0;
      let isPaidLeave = false;
      let leaveType: string | undefined = undefined;
      let note = "";
      let khongCc = "";
      let status: ProcessedAttendanceDay["status"] = "on_time";

      // 1. Phân tích giờ quẹt thẻ (nếu có)
      if (empPunches.length === 1) {
        const firstPunch = empPunches[0];
        const punchMins = timeStringToMinutes(firstPunch.time) ?? 480;
        const isExplicitIn = firstPunch.machine_status === "Vào";
        const isExplicitOut = firstPunch.machine_status === "Ra";
        const isPunchIn = isExplicitIn || (!isExplicitOut && punchMins < 12 * 60 + 30);

        if (isPunchIn) {
          timeIn = firstPunch.time.slice(0, 5);
          timeOut = null;
        } else {
          timeIn = null;
          timeOut = firstPunch.time.slice(0, 5);
        }
      } else if (empPunches.length > 1) {
        timeIn = empPunches[0].time.slice(0, 5);
        timeOut = empPunches[empPunches.length - 1].time.slice(0, 5);
      }

      // 2. Nhận diện ca làm việc thông minh (hoặc dùng ca đã được xếp trước đó)
      const { shiftCode: resolvedShiftCode, shiftObj, isDayOff: resolvedIsDayOff } = resolveEmployeeShift({
        empId: emp.id,
        dateObj,
        timeIn,
        timeOut,
        shifts: dynamicShifts,
        schedules: dynamicSchedules,
        assignments: dynamicAssignments,
      });

      let shiftCode = resolvedShiftCode;
      const shiftStartMins = parseTimeToMinutes(shiftObj.firstHalfStart) ?? 480;
      let shiftEndMins = parseTimeToMinutes(shiftObj.secondHalfEnd) ?? 1020;
      if (shiftEndMins < shiftStartMins) shiftEndMins += 24 * 60;
      const allowLateMins = shiftObj.allowLateMinutes ?? 5;
      const allowEarlyMins = shiftObj.allowEarlyMinutes ?? 5;
      const breakMins = shiftObj.breakTotalMinutes ?? 0;
      const targetHours = shiftObj.workHours || 8.0;

      // TRƯỜNG HỢP 1: CÓ QUẸT THẺ (Màn hình 1 - Raw logs)
      if (empPunches.length > 0) {
        if (empPunches.length === 1) {
          if (timeIn) {
            khongCc = dateStr === todayStr ? "Chưa quẹt ra" : "Không quẹt ra";
            note = dateStr === todayStr ? "Đã quẹt vào" : "Quên quẹt ra";

            const inM = timeStringToMinutes(timeIn) ?? shiftStartMins;
            if (inM > shiftStartMins + allowLateMins) {
              lateMinutes = inM - shiftStartMins;
              note = `Đi muộn ${lateMinutes}p (${shiftObj.name})`;
              status = "late";
            } else {
              status = "on_time";
            }
            if (shiftObj.singlePunchCounted) {
              workDay = 0.5;
              workHours = Math.round((targetHours / 2) * 10) / 10;
              workMinutes = Math.round(workHours * 60);
            } else {
              workDay = 0;
              workHours = 0;
            }
          } else {
            khongCc = "Không quẹt vào";
            note = "Quên quẹt vào";
            if (shiftObj.singlePunchCounted) {
              workDay = 0.5;
              workHours = Math.round((targetHours / 2) * 10) / 10;
              workMinutes = Math.round(workHours * 60);
            } else {
              workDay = 0;
              workHours = 0;
            }
            status = "absent";
          }
        } else {
          // Vào đầu - Ra cuối
          khongCc = "";
          const inM = timeStringToMinutes(timeIn!) ?? shiftStartMins;
          let outM = timeStringToMinutes(timeOut!) ?? shiftEndMins;
          if (shiftEndMins > 24 * 60 && outM < inM) outM += 24 * 60;

          // Đi muộn
          if (inM > shiftStartMins + allowLateMins) {
            lateMinutes = inM - shiftStartMins;
          }

          // Về sớm
          if (outM < shiftEndMins - allowEarlyMins) {
            earlyMinutes = shiftEndMins - outM;
          }

          // Thời gian làm việc
          const elapsed = Math.max(0, outM - inM - breakMins);
          workMinutes = elapsed;
          workHours = Math.round((elapsed / 60) * 10) / 10;

          // Quy đổi ra công
          if (elapsed >= (targetHours * 60) * 0.85) {
            workDay = 1.0 * (shiftObj.workCoefficient || 1.0);
          } else if (elapsed >= (targetHours * 60) * 0.4) {
            workDay = 0.5 * (shiftObj.workCoefficient || 1.0);
          } else {
            workDay = 0;
          }

          // Giờ OT tăng ca
          const otStartM = parseTimeToMinutes(shiftObj.otStartTimeAfterShift || shiftObj.secondHalfEnd) ?? shiftEndMins;
          if (outM > otStartM + (shiftObj.minOtAfterShift || 30)) {
            ovtHours = Math.round(((outM - otStartM) / 60) * 10) / 10;
          }

          // Trạng thái và ghi chú
          if (lateMinutes > 0 && earlyMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p, Về sớm ${earlyMinutes}p (${shiftObj.name})`;
            status = "late";
          } else if (lateMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p (${shiftObj.name})`;
            status = "late";
          } else if (earlyMinutes > 0) {
            note = `Về sớm ${earlyMinutes}p (${shiftObj.name})`;
            status = "early_leave";
          } else {
            note = `Đúng giờ (${shiftObj.name})`;
            status = "on_time";
          }
        }
      }
      // TRƯỜNG HỢP 2: KHÔNG QUẸT THẺ NHƯNG LÀ NGÀY NGHỈ CHỦ NHẬT / NGÀY NGHỈ
      else if (resolvedIsDayOff || dayIdx === 0) {
        shiftCode = "OFF";
        note = "Nghỉ CN";
        khongCc = "";
        workDay = 0;
        workHours = 0;
        status = "holiday";
      }
      // TRƯỜNG HỢP 3: KHÔNG QUẸT THẺ -> KIỂM TRA ĐƠN VẮNG (Màn hình 2 - Chấm công vắng)
      else if (approvedLeave) {
        leaveType = approvedLeave.leave_type;
        isPaidLeave = approvedLeave.is_paid_leave !== false;

        if (isPaidLeave) {
          // Hưởng lương (isPaidLeave = true): ghi nhận 1 công (hoặc 0.5 nếu nghỉ nửa ngày), ghi chú loại nghỉ (P/CT)
          workDay = approvedLeave.session === "Cả ngày" ? 1.0 : 0.5;
          workHours = workDay * 8.0;
          workMinutes = Math.round(workHours * 60);
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type})`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        } else {
          // Không lương (isPaidLeave = false): ghi nhận 0 công, ghi chú R0
          workDay = 0;
          workHours = 0;
          workMinutes = 0;
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type} - R0)`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        }
      }
      // TRƯỜNG HỢP 4: KHÔNG QUẸT THẺ VÀ KHÔNG CÓ ĐƠN VẮNG NÀO
      else {
        if (dateStr <= todayStr) {
          // Đã qua hoặc hôm nay: Đánh dấu là Vắng không phép (0 công)
          note = "Vắng không phép";
          khongCc = "Không CC cả ngày";
          workDay = 0;
          workHours = 0;
          status = "absent";
        } else {
          // Tương lai: Chưa đến ngày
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

  // Đồng bộ hàng loạt sang Microsoft SQL Server 2019 (OPENJSON 1-2 truy vấn thay vì vòng lặp trăm câu)
  const shouldSyncSql = options?.syncSql ?? true;
  if (shouldSyncSql && newAttendanceRecords.length > 0) {
    try {
      await syncBatchAttendanceToSql(newAttendanceRecords);
    } catch (sqlErr) {
      console.warn("Lỗi sync batch attendance sang SQL Server:", sqlErr);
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

  // 3. Tính toán và đồng bộ Báo cáo công cho tháng hiện tại và tháng trước
  let attCount = 0;
  try {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevMonth = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, "0")}`;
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
