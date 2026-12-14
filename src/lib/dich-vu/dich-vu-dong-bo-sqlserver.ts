import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { CompanyAnnouncement } from "@/lib/dich-vu/dich-vu-thong-bao";
import { DependentItem } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { ensureDataFile, saveDataFile } from "./dich-vu-nhan-vien";
import { getVnDateString, toVnIsoTimestamp } from "@/lib/tien-ich/thoi-gian-vn";
import {
  AttendanceRecord,
  RawPunchLog,
  LeaveRecord,
  CompanyEmployee,
  Department as CompanyDepartment,
  SalaryAdvanceRequest,
} from "@/types/cham-cong";

export function isSqlServerConfigured(): boolean {
  return Boolean(
    process.env.DB_SERVER ||
      process.env.MSSQL_SERVER ||
      process.env.DB_HOST ||
      process.env.DB_PASSWORD ||
      process.env.MSSQL_PASSWORD
  );
}

export interface SyncBiDirectionalResult {
  success: boolean;
  message: string;
  timestamp: string;
  stats: {
    cham_cong: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    nhat_ky_quet_the: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    nhan_vien: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    nghi_phep: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    phong_ban: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    tam_ung_luong: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    bang_luong: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    thong_bao: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
    nguoi_phu_thuoc: { inSql: number; inLocal: number; syncedToSql: number; syncedToLocal: number };
  };
}

/**
 * 1. ĐỒNG BỘ MỘT BẢN GHI CHẤM CÔNG VÀO BẢNG cham_cong CỦA SQL SERVER (UPSERT)
 */
export async function syncSingleAttendanceToSql(rec: AttendanceRecord): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), rec.id);
    req.input("employee_id", sql.NVarChar(100), rec.employee_id || null);
    req.input("employee_code", sql.NVarChar(50), rec.employee_code || null);
    req.input("employee_name", sql.NVarChar(255), rec.employee_name || null);
    req.input("department", sql.NVarChar(100), rec.department ? rec.department.slice(0, 100) : null);
    req.input("date", sql.NVarChar(50), rec.date || null);
    req.input("check_in_time", sql.NVarChar(50), rec.check_in_time || null);
    req.input("check_out_time", sql.NVarChar(50), rec.check_out_time || null);
    req.input("status", sql.NVarChar(50), rec.status || "on_time");
    req.input("work_hours", sql.Decimal(10, 2), rec.work_hours ?? 0);
    req.input("work_day", sql.Decimal(10, 2), rec.work_day ?? 0);
    req.input("ot_hours", sql.Decimal(10, 2), rec.ot_hours ?? 0);
    req.input("shift_code", sql.NVarChar(50), rec.shift_code || "HC");
    req.input("leave_type", sql.NVarChar(50), rec.leave_type || null);
    req.input("is_paid_leave", sql.Bit, rec.is_paid_leave ? 1 : 0);
    req.input("late_minutes", sql.Decimal(10, 2), rec.late_minutes ?? 0);
    req.input("early_minutes", sql.Decimal(10, 2), rec.early_minutes ?? 0);
    req.input("note", sql.NVarChar(sql.MAX), rec.note || null);

    await req.query(`
      MERGE INTO cham_cong WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          employee_id = @employee_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          date = @date,
          check_in_time = @check_in_time,
          check_out_time = @check_out_time,
          status = @status,
          work_hours = @work_hours,
          work_day = @work_day,
          ot_hours = @ot_hours,
          shift_code = @shift_code,
          leave_type = @leave_type,
          is_paid_leave = @is_paid_leave,
          late_minutes = @late_minutes,
          early_minutes = @early_minutes,
          note = @note,
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, employee_id, employee_code, employee_name, department,
          date, check_in_time, check_out_time, status, work_hours,
          work_day, ot_hours, shift_code, leave_type, is_paid_leave,
          late_minutes, early_minutes, note, created_at, updated_at
        ) VALUES (
          @id, @employee_id, @employee_code, @employee_name, @department,
          @date, @check_in_time, @check_out_time, @status, @work_hours,
          @work_day, @ot_hours, @shift_code, @leave_type, @is_paid_leave,
          @late_minutes, @early_minutes, @note, GETDATE(), GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ bản ghi chấm công sang SQL Server:", err);
    return false;
  }
}

/**
 * 1.1. ĐỒNG BỘ HÀNG LOẠT BẢNG cham_cong BẰNG OPENJSON (SQL SERVER 2019)
 * Giảm hàng trăm round-trip TCP qua tunnel xuống còn 1-2 truy vấn
 */
export async function syncBatchAttendanceToSql(
  records: AttendanceRecord[],
  options?: { monthToPrune?: string; tx?: sql.Transaction }
): Promise<boolean> {
  if (!records || (records.length === 0 && !options?.monthToPrune)) return true;
  const pool = await getSqlPool();
  const useExternalTx = Boolean(options?.tx);
  const tx = options?.tx || new sql.Transaction(pool);
  let txStarted = false;

  try {
    if (!useExternalTx) {
      await tx.begin();
      txStarted = true;
    }

    if (options?.monthToPrune) {
      const keepIdsJson = JSON.stringify(records.map((r) => r.id));
      const pruneReq = new sql.Request(tx);
      pruneReq.input("monthPrefix", sql.NVarChar(50), `${options.monthToPrune}%`);
      pruneReq.input("keepIds", sql.NVarChar(sql.MAX), keepIdsJson);
      await pruneReq.query(`
        DELETE FROM cham_cong
        WHERE date LIKE @monthPrefix
          AND id NOT IN (SELECT value FROM OPENJSON(@keepIds));
      `);
    }

    const CHUNK_SIZE = 80;
    for (let i = 0; i < records.length; i += CHUNK_SIZE) {
      const chunk = records.slice(i, i + CHUNK_SIZE).map((rec) => ({
        id: rec.id,
        employee_id: rec.employee_id || null,
        employee_code: rec.employee_code || null,
        employee_name: rec.employee_name ? rec.employee_name.slice(0, 255) : null,
        department: rec.department ? rec.department.slice(0, 100) : null,
        date: rec.date || null,
        check_in_time: rec.check_in_time || null,
        check_out_time: rec.check_out_time || null,
        status: rec.status || "on_time",
        work_hours: rec.work_hours ?? 0,
        work_day: rec.work_day ?? 0,
        ot_hours: rec.ot_hours ?? 0,
        shift_code: rec.shift_code || "HC",
        leave_type: rec.leave_type || null,
        is_paid_leave: rec.is_paid_leave ? 1 : 0,
        late_minutes: rec.late_minutes ?? 0,
        early_minutes: rec.early_minutes ?? 0,
        note: rec.note || null,
      }));

      const req = new sql.Request(tx);
      req.input("recordsJson", sql.NVarChar(sql.MAX), JSON.stringify(chunk));
      await req.query(`
        MERGE INTO cham_cong WITH (HOLDLOCK) AS target
        USING (
          SELECT * FROM OPENJSON(@recordsJson) WITH (
            id NVARCHAR(100) '$.id',
            employee_id NVARCHAR(100) '$.employee_id',
            employee_code NVARCHAR(50) '$.employee_code',
            employee_name NVARCHAR(255) '$.employee_name',
            department NVARCHAR(100) '$.department',
            date NVARCHAR(50) '$.date',
            check_in_time NVARCHAR(50) '$.check_in_time',
            check_out_time NVARCHAR(50) '$.check_out_time',
            status NVARCHAR(50) '$.status',
            work_hours DECIMAL(10, 2) '$.work_hours',
            work_day DECIMAL(10, 2) '$.work_day',
            ot_hours DECIMAL(10, 2) '$.ot_hours',
            shift_code NVARCHAR(50) '$.shift_code',
            leave_type NVARCHAR(50) '$.leave_type',
            is_paid_leave BIT '$.is_paid_leave',
            late_minutes DECIMAL(10, 2) '$.late_minutes',
            early_minutes DECIMAL(10, 2) '$.early_minutes',
            note NVARCHAR(MAX) '$.note'
          )
        ) AS source
        ON target.id = source.id
        WHEN MATCHED THEN
          UPDATE SET
            employee_id = source.employee_id,
            employee_code = source.employee_code,
            employee_name = source.employee_name,
            department = source.department,
            date = source.date,
            check_in_time = source.check_in_time,
            check_out_time = source.check_out_time,
            status = source.status,
            work_hours = source.work_hours,
            work_day = source.work_day,
            ot_hours = source.ot_hours,
            shift_code = source.shift_code,
            leave_type = source.leave_type,
            is_paid_leave = source.is_paid_leave,
            late_minutes = source.late_minutes,
            early_minutes = source.early_minutes,
            note = source.note,
            updated_at = GETDATE()
        WHEN NOT MATCHED THEN
          INSERT (
            id, employee_id, employee_code, employee_name, department,
            date, check_in_time, check_out_time, status, work_hours,
            work_day, ot_hours, shift_code, leave_type, is_paid_leave,
            late_minutes, early_minutes, note, created_at, updated_at
          ) VALUES (
            source.id, source.employee_id, source.employee_code, source.employee_name, source.department,
            source.date, source.check_in_time, source.check_out_time, source.status, source.work_hours,
            source.work_day, source.ot_hours, source.shift_code, source.leave_type, source.is_paid_leave,
            source.late_minutes, source.early_minutes, source.note, GETDATE(), GETDATE()
          );
      `);
    }

    if (txStarted) {
      await tx.commit();
    }
    return true;
  } catch (err) {
    if (txStarted) {
      try {
        await tx.rollback();
      } catch {}
    }
    console.warn("Lỗi syncBatchAttendanceToSql:", err);
    return false;
  }
}

/**
 * 2. ĐỒNG BỘ MỘT LƯỢT QUẸT THẺ VÀO BẢNG nhat_ky_quet_the CỦA SQL SERVER (UPSERT)
 */
export async function syncSinglePunchLogToSql(log: RawPunchLog): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), log.id);
    req.input("employee_id", sql.NVarChar(100), log.employee_id || null);
    req.input("employee_code", sql.NVarChar(50), log.employee_code || null);
    req.input("employee_name", sql.NVarChar(255), log.employee_name || null);
    req.input("department", sql.NVarChar(100), log.department || null);
    req.input("date", sql.NVarChar(50), log.date || null);
    req.input("time", sql.NVarChar(50), log.time || null);
    req.input("device", sql.NVarChar(100), log.device || "QR Chấm Công");
    req.input("machine_status", sql.NVarChar(100), log.machine_status || "Vào");
    req.input("verify_type", sql.NVarChar(100), log.verify_type || "Mã QR Động");
    req.input("source", sql.NVarChar(100), log.source || "machine");
    req.input("note", sql.NVarChar(sql.MAX), log.note || null);
    req.input(
      "timestamp",
      sql.NVarChar(100),
      log.timestamp || toVnIsoTimestamp(log.date || getVnDateString(), log.time || "00:00:00")
    );

    await req.query(`
      MERGE INTO nhat_ky_quet_the WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          employee_id = @employee_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          date = @date,
          time = @time,
          device = @device,
          machine_status = @machine_status,
          verify_type = @verify_type,
          source = @source,
          note = @note,
          timestamp = @timestamp
      WHEN NOT MATCHED THEN
        INSERT (
          id, employee_id, employee_code, employee_name, department,
          date, time, device, machine_status, verify_type,
          source, note, timestamp, created_at
        ) VALUES (
          @id, @employee_id, @employee_code, @employee_name, @department,
          @date, @time, @device, @machine_status, @verify_type,
          @source, @note, @timestamp, GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ quẹt thẻ sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.1. XÓA BẢN GHI CHẤM CÔNG KHỎI BẢNG cham_cong CỦA SQL SERVER
 */
export async function deleteAttendanceFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM cham_cong WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa bản ghi chấm công khỏi SQL Server:", err);
    return false;
  }
}

/**
 * 2.2. XÓA BẢN GHI QUẸT THẺ KHỎI BẢNG nhat_ky_quet_the CỦA SQL SERVER
 */
export async function deletePunchLogFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM nhat_ky_quet_the WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa bản ghi quẹt thẻ khỏi SQL Server:", err);
    return false;
  }
}

/**
 * 2.3. ĐỒNG BỘ MỘT NHÂN VIÊN VÀO BẢNG nhan_vien CỦA SQL SERVER (UPSERT)
 */
export async function syncSingleEmployeeToSql(emp: CompanyEmployee): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    const empRecord = emp as unknown as Record<string, unknown>;

    const optStr = (val: unknown, maxLen?: number): string | null => {
      if (val === undefined || val === null) return null;
      const s = String(val).trim();
      if (!s) return null;
      return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
    };

    const rawAvatar = emp.avatar_url ?? emp.avatarUrl ?? empRecord.avatarUrl;
    const safeAvatar =
      rawAvatar && String(rawAvatar).trim().length > 0 && String(rawAvatar).trim().length <= 500
        ? String(rawAvatar).trim()
        : null;

    req.input("id", sql.NVarChar(100), emp.id);
    req.input("username", sql.NVarChar(100), optStr(emp.username, 100));
    req.input("password", sql.NVarChar(255), emp.password ? String(emp.password) : null);
    req.input("full_name", sql.NVarChar(255), optStr(emp.full_name, 255));
    req.input("employee_code", sql.NVarChar(50), optStr(emp.employee_code, 50));
    req.input("email", sql.NVarChar(255), optStr(emp.email, 255));
    req.input("phone", sql.NVarChar(50), optStr(emp.phone ?? emp.phoneNumber ?? empRecord.phone, 50));
    req.input("role", sql.NVarChar(50), optStr(emp.role, 50) || "EMPLOYEE");
    req.input("department", sql.NVarChar(100), optStr(emp.department, 100));
    req.input("position", sql.NVarChar(100), optStr(emp.position, 100));
    req.input("base_salary", sql.Decimal(18, 2), emp.base_salary ?? 0);
    req.input(
      "permissions",
      sql.NVarChar(sql.MAX),
      JSON.stringify(emp.permissions || ["cham_cong", "xem_luong"])
    );
    req.input("status", sql.NVarChar(50), optStr(emp.status, 50) || "active");
    req.input("phone_number", sql.NVarChar(50), optStr(emp.phoneNumber ?? emp.phone ?? empRecord.phone_number, 50));
    req.input("bank_name", sql.NVarChar(100), optStr(emp.bank_name ?? empRecord.bankName, 100));
    req.input("bank_account_number", sql.NVarChar(100), optStr(emp.bank_account_number ?? empRecord.bankAccountNumber, 100));
    req.input("bank_account_name", sql.NVarChar(255), optStr(emp.bank_account_name ?? empRecord.bankAccountName, 255));
    req.input("email_notifications", sql.Bit, emp.email_notifications !== false ? 1 : 0);
    req.input("sms_notifications", sql.Bit, emp.sms_notifications ? 1 : 0);
    req.input("birth_date", sql.NVarChar(50), optStr(emp.birth_date ?? emp.birthDate ?? empRecord.birthDate, 50));
    req.input("gender", sql.NVarChar(20), optStr(emp.gender ?? empRecord.gender, 20));
    req.input("id_card", sql.NVarChar(50), optStr(emp.id_card ?? emp.idCard ?? empRecord.idCard ?? empRecord.idCardNumber, 50));
    req.input("id_card_date", sql.NVarChar(50), optStr(emp.id_card_date ?? emp.idCardDate ?? empRecord.idCardDate, 50));
    req.input("id_card_place", sql.NVarChar(255), optStr(emp.id_card_place ?? emp.idCardPlace ?? empRecord.idCardPlace, 255));
    req.input("address", sql.NVarChar(500), optStr(emp.address ?? empRecord.address, 500));
    req.input("hometown", sql.NVarChar(255), optStr(emp.hometown ?? empRecord.hometown, 255));
    req.input("join_date", sql.NVarChar(50), optStr(emp.join_date ?? emp.joinDate ?? empRecord.joinDate, 50));
    req.input("leave_date", sql.NVarChar(50), optStr(emp.leave_date ?? emp.leaveDate ?? empRecord.leaveDate, 50));
    req.input("attendance_code", sql.NVarChar(50), optStr(emp.attendance_code ?? emp.attendanceCode ?? empRecord.attendanceCode ?? empRecord.biometricId, 50));
    req.input("tax_code", sql.NVarChar(50), optStr(emp.tax_code ?? emp.taxCode ?? empRecord.taxCode, 50));
    req.input(
      "dependents_count",
      sql.Int,
      emp.dependents_count !== undefined && emp.dependents_count !== null
        ? Number(emp.dependents_count)
        : emp.dependentsCount !== undefined && emp.dependentsCount !== null
        ? Number(emp.dependentsCount)
        : empRecord.dependentsCount !== undefined
        ? Number(empRecord.dependentsCount)
        : 0
    );
    req.input("contract_type", sql.NVarChar(100), optStr(emp.contract_type ?? emp.contractType ?? empRecord.contractType, 100));
    req.input("is_overtime_eligible", sql.Bit, emp.is_overtime_eligible !== false && emp.isOvertimeEligible !== false ? 1 : 0);
    req.input("avatar_url", sql.NVarChar(500), safeAvatar);
    req.input("face_data", sql.NVarChar(sql.MAX), optStr(emp.face_data, undefined));
    req.input("face_enrolled_at", sql.NVarChar(50), optStr(emp.face_enrolled_at, 50));
    req.input("face_verified_at", sql.NVarChar(50), optStr(emp.face_verified_at, 50));

    await req.query(`
      MERGE INTO nhan_vien WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          username = COALESCE(@username, target.username),
          password = COALESCE(NULLIF(@password, ''), target.password),
          full_name = COALESCE(@full_name, target.full_name),
          employee_code = COALESCE(@employee_code, target.employee_code),
          email = COALESCE(@email, target.email),
          phone = @phone,
          role = COALESCE(@role, target.role),
          department = COALESCE(@department, target.department),
          position = COALESCE(@position, target.position),
          base_salary = COALESCE(@base_salary, target.base_salary),
          permissions = COALESCE(@permissions, target.permissions),
          status = COALESCE(@status, target.status),
          phone_number = @phone_number,
          bank_name = @bank_name,
          bank_account_number = @bank_account_number,
          bank_account_name = @bank_account_name,
          email_notifications = @email_notifications,
          sms_notifications = @sms_notifications,
          birth_date = @birth_date,
          gender = @gender,
          id_card = @id_card,
          id_card_date = @id_card_date,
          id_card_place = @id_card_place,
          address = @address,
          hometown = @hometown,
          join_date = COALESCE(@join_date, target.join_date),
          leave_date = @leave_date,
          attendance_code = @attendance_code,
          tax_code = @tax_code,
          dependents_count = @dependents_count,
          contract_type = @contract_type,
          is_overtime_eligible = @is_overtime_eligible,
          avatar_url = COALESCE(@avatar_url, target.avatar_url),
          face_data = COALESCE(@face_data, target.face_data),
          face_enrolled_at = COALESCE(@face_enrolled_at, target.face_enrolled_at),
          face_verified_at = COALESCE(@face_verified_at, target.face_verified_at),
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, username, password, full_name, employee_code, email, phone, role,
          department, position, base_salary, permissions, status, created_at, updated_at,
          phone_number, bank_name, bank_account_number, bank_account_name,
          email_notifications, sms_notifications,
          birth_date, gender, id_card, id_card_date, id_card_place, address,
          hometown, join_date, leave_date, attendance_code, tax_code,
          dependents_count, contract_type, is_overtime_eligible, avatar_url,
          face_data, face_enrolled_at, face_verified_at
        ) VALUES (
          @id, @username, COALESCE(@password, '123456'), @full_name, @employee_code, @email, @phone, @role,
          @department, @position, @base_salary, @permissions, @status, GETDATE(), GETDATE(),
          @phone_number, @bank_name, @bank_account_number, @bank_account_name,
          @email_notifications, @sms_notifications,
          @birth_date, @gender, @id_card, @id_card_date, @id_card_place, @address,
          @hometown, @join_date, @leave_date, @attendance_code, @tax_code,
          @dependents_count, @contract_type, @is_overtime_eligible, @avatar_url,
          @face_data, @face_enrolled_at, @face_verified_at
        );

      IF @full_name IS NOT NULL OR @department IS NOT NULL OR @employee_code IS NOT NULL OR @position IS NOT NULL OR @role IS NOT NULL
      BEGIN
        UPDATE cham_cong
        SET 
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code),
          updated_at = GETDATE()
        WHERE (employee_id = @id OR (@employee_code IS NOT NULL AND employee_code = @employee_code));

        UPDATE nhat_ky_quet_the
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code)
        WHERE (employee_id = @id OR (@employee_code IS NOT NULL AND employee_code = @employee_code));

        UPDATE nghi_phep
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code)
        WHERE (employee_id = @id OR (@employee_code IS NOT NULL AND employee_code = @employee_code));

        UPDATE tam_ung_luong
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code),
          position = COALESCE(@position, position),
          role = COALESCE(@role, role)
        WHERE (employee_id = @id OR (@employee_code IS NOT NULL AND employee_code = @employee_code));

        UPDATE nguoi_phu_thuoc
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code)
        WHERE (@employee_code IS NOT NULL AND (employee_code = @employee_code OR user_id = @employee_code)) OR user_id = @id;

        UPDATE phan_cong_lich_trinh
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code)
        WHERE (employee_id = @id OR (@employee_code IS NOT NULL AND employee_code = @employee_code));

        UPDATE bang_luong
        SET
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department),
          employee_code = COALESCE(@employee_code, employee_code),
          position = COALESCE(@position, position),
          role = COALESCE(@role, role)
        WHERE (user_id = @id OR (@employee_code IS NOT NULL AND (employee_code = @employee_code OR user_id = @employee_code)))
          AND (status IS NULL OR status NOT IN ('LOCKED', 'PAID'));
      END;
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ nhân viên sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.4. XÓA NHÂN VIÊN KHỎI BẢNG nhan_vien CỦA SQL SERVER
 */
export async function deleteEmployeeFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query(`
      DELETE FROM nhan_vien
      WHERE (id = @id OR LOWER(username) = LOWER(@id) OR UPPER(employee_code) = UPPER(@id))
        AND LOWER(ISNULL(username, '')) != 'admin'
        AND UPPER(ISNULL(role, '')) != 'SUPER_ADMIN'
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi xóa nhân viên khỏi SQL Server:", err);
    return false;
  }
}

/**
 * 2.5. ĐỒNG BỘ MỘT PHÒNG BAN VÀO BẢNG phong_ban CỦA SQL SERVER (UPSERT)
 */
export async function syncSingleDepartmentToSql(dept: CompanyDepartment): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), dept.id);
    req.input("code", sql.NVarChar(50), dept.code || null);
    req.input("name", sql.NVarChar(255), dept.name || null);
    req.input("description", sql.NVarChar(sql.MAX), dept.description || null);
    req.input("head_employee_id", sql.NVarChar(100), dept.head_employee_id || null);
    req.input("head_employee_name", sql.NVarChar(255), dept.head_employee_name || null);
    req.input("member_count", sql.Int, dept.member_count || 0);
    req.input("total_salary", sql.Decimal(18, 2), dept.total_salary || 0);

    await req.query(`
      MERGE INTO phong_ban WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          code = @code,
          name = @name,
          description = @description,
          head_employee_id = @head_employee_id,
          head_employee_name = @head_employee_name,
          member_count = @member_count,
          total_salary = @total_salary
      WHEN NOT MATCHED THEN
        INSERT (
          id, code, name, description, head_employee_id, head_employee_name, member_count, total_salary, created_at
        ) VALUES (
          @id, @code, @name, @description, @head_employee_id, @head_employee_name, @member_count, @total_salary, GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ phòng ban sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.6. XÓA PHÒNG BAN KHỎI BẢNG phong_ban CỦA SQL SERVER
 */
export async function deleteDepartmentFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM phong_ban WHERE id = @id OR code = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa phòng ban khỏi SQL Server:", err);
    return false;
  }
}

export async function cascadeDepartmentRenameInSql(oldName: string, newName: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    const shortNewName = newName.trim().slice(0, 100);
    req.input("oldName", sql.NVarChar(255), oldName);
    req.input("newName", sql.NVarChar(100), shortNewName);
    await req.query(`
      UPDATE nhan_vien SET department = @newName, updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE cham_cong SET department = @newName, updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nhat_ky_quet_the SET department = @newName WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nghi_phep SET department = @newName WHERE LOWER(department) = LOWER(@oldName);
      UPDATE tam_ung_luong SET department = @newName, updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nguoi_phu_thuoc SET department = @newName, updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE phan_cong_lich_trinh SET department = @newName, updated_at = SYSDATETIME() WHERE LOWER(department) = LOWER(@oldName);
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi cascade đổi tên phòng ban trong SQL Server:", err);
    return false;
  }
}

export async function cascadeDepartmentDeleteInSql(oldName: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("oldName", sql.NVarChar(255), oldName);
    await req.query(`
      UPDATE nhan_vien SET department = N'Chưa phân bổ', updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE cham_cong SET department = N'Chưa phân bổ', updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nhat_ky_quet_the SET department = N'Chưa phân bổ' WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nghi_phep SET department = N'Chưa phân bổ' WHERE LOWER(department) = LOWER(@oldName);
      UPDATE tam_ung_luong SET department = N'Chưa phân bổ', updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE nguoi_phu_thuoc SET department = N'Chưa phân bổ', updated_at = GETDATE() WHERE LOWER(department) = LOWER(@oldName);
      UPDATE phan_cong_lich_trinh SET department = N'Chưa phân bổ', updated_at = SYSDATETIME() WHERE LOWER(department) = LOWER(@oldName);
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi cascade xóa phòng ban trong SQL Server:", err);
    return false;
  }
}

export async function ensureAdjustmentsTableInSql(pool: sql.ConnectionPool): Promise<void> {
  await pool.request().query(`
    IF OBJECT_ID('dbo.giai_trinh_cham_cong', 'U') IS NULL
    CREATE TABLE dbo.giai_trinh_cham_cong (
      id NVARCHAR(100) NOT NULL PRIMARY KEY,
      employee_id NVARCHAR(100) NULL,
      employee_name NVARCHAR(255) NULL,
      employee_code NVARCHAR(50) NULL,
      department NVARCHAR(100) NULL,
      date NVARCHAR(50) NULL,
      reason_type NVARCHAR(50) NULL,
      reason_detail NVARCHAR(MAX) NULL,
      check_in_proposed NVARCHAR(50) NULL,
      check_out_proposed NVARCHAR(50) NULL,
      status NVARCHAR(50) NULL,
      approved_by NVARCHAR(255) NULL,
      reviewed_at NVARCHAR(100) NULL,
      created_at DATETIME2 DEFAULT GETDATE()
    );
  `);
}

export async function syncSingleAdjustmentToSql(item: {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department: string;
  date: string;
  reason_type: string;
  reason_detail: string;
  check_in_proposed: string;
  check_out_proposed: string;
  status: string;
  approved_by?: string;
  reviewed_at?: string;
}): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    await ensureAdjustmentsTableInSql(pool);
    const req = pool.request();
    req.input("id", sql.NVarChar(100), item.id);
    req.input("employee_id", sql.NVarChar(100), item.employee_id || null);
    req.input("employee_name", sql.NVarChar(255), item.employee_name || null);
    req.input("employee_code", sql.NVarChar(50), item.employee_code || null);
    req.input("department", sql.NVarChar(100), item.department ? item.department.slice(0, 100) : null);
    req.input("date", sql.NVarChar(50), item.date || null);
    req.input("reason_type", sql.NVarChar(50), item.reason_type || "forgot_checkin");
    req.input("reason_detail", sql.NVarChar(sql.MAX), item.reason_detail || "");
    req.input("check_in_proposed", sql.NVarChar(50), item.check_in_proposed || null);
    req.input("check_out_proposed", sql.NVarChar(50), item.check_out_proposed || null);
    req.input("status", sql.NVarChar(50), item.status || "pending");
    req.input("approved_by", sql.NVarChar(255), item.approved_by || null);
    req.input("reviewed_at", sql.NVarChar(100), item.reviewed_at || null);
    await req.query(`
      MERGE INTO giai_trinh_cham_cong WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET
          status = @status,
          approved_by = @approved_by,
          reviewed_at = @reviewed_at,
          check_in_proposed = @check_in_proposed,
          check_out_proposed = @check_out_proposed,
          reason_detail = @reason_detail
      WHEN NOT MATCHED THEN
        INSERT (id, employee_id, employee_name, employee_code, department, date, reason_type, reason_detail, check_in_proposed, check_out_proposed, status, approved_by, reviewed_at, created_at)
        VALUES (@id, @employee_id, @employee_name, @employee_code, @department, @date, @reason_type, @reason_detail, @check_in_proposed, @check_out_proposed, @status, @approved_by, @reviewed_at, GETDATE());
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ giai_trinh_cham_cong sang SQL Server:", err);
    return false;
  }
}

export async function updatePunchLogNoteInSql(id: string, note: string | null): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    req.input("note", sql.NVarChar(sql.MAX), note);
    const res = await req.query(`
      UPDATE nhat_ky_quet_the SET note = @note WHERE id = @id;
    `);
    return (res.rowsAffected?.[0] ?? 0) > 0;
  } catch (err) {
    console.warn("Lỗi cập nhật ghi chú quẹt thẻ trong SQL Server:", err);
    return false;
  }
}

export async function syncEmployeeDependentsCountInSql(empCodeOrId: string, count: number): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("code", sql.NVarChar(100), empCodeOrId);
    req.input("count", sql.Int, count);
    await req.query(`
      UPDATE nhan_vien
      SET dependents_count = @count, updated_at = GETDATE()
      WHERE UPPER(employee_code) = UPPER(@code) OR id = @code;
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi cập nhật số lượng NPT trên SQL Server:", err);
    return false;
  }
}

/**
 * 2.7. ĐỒNG BỘ ĐƠN NGHỈ PHÉP VÀO BẢNG nghi_phep CỦA SQL SERVER (UPSERT)
 */
export async function syncSingleLeaveToSql(leave: LeaveRecord): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), leave.id);
    req.input("employee_id", sql.NVarChar(100), leave.employee_id || null);
    req.input("employee_code", sql.NVarChar(50), leave.employee_code || null);
    req.input("employee_name", sql.NVarChar(255), leave.employee_name || null);
    req.input("department", sql.NVarChar(100), leave.department || null);
    req.input("from_date", sql.NVarChar(50), leave.from_date || null);
    req.input("to_date", sql.NVarChar(50), leave.to_date || null);
    req.input("leave_type", sql.NVarChar(50), leave.leave_type || null);
    req.input("leave_type_name", sql.NVarChar(255), leave.leave_type_name || null);
    req.input("session", sql.NVarChar(50), leave.session || "ALL_DAY");
    req.input("days_count", sql.Decimal(10, 2), leave.days_count || 1);
    req.input("is_paid_leave", sql.Bit, leave.is_paid_leave ? 1 : 0);
    req.input("status", sql.NVarChar(50), leave.status || "approved");
    req.input("reason", sql.NVarChar(sql.MAX), leave.reason || null);
    req.input("approved_by", sql.NVarChar(255), leave.approved_by || null);

    await req.query(`
      MERGE INTO nghi_phep WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          employee_id = @employee_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          from_date = @from_date,
          to_date = @to_date,
          leave_type = @leave_type,
          leave_type_name = @leave_type_name,
          session = @session,
          days_count = @days_count,
          is_paid_leave = @is_paid_leave,
          status = @status,
          reason = @reason,
          approved_by = @approved_by
      WHEN NOT MATCHED THEN
        INSERT (
          id, employee_id, employee_code, employee_name, department,
          from_date, to_date, leave_type, leave_type_name, session,
          days_count, is_paid_leave, status, reason, approved_by, created_at
        ) VALUES (
          @id, @employee_id, @employee_code, @employee_name, @department,
          @from_date, @to_date, @leave_type, @leave_type_name, @session,
          @days_count, @is_paid_leave, @status, @reason, @approved_by, GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ nghỉ phép sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.8. XÓA ĐƠN NGHỈ PHÉP KHỎI BẢNG nghi_phep CỦA SQL SERVER
 */
export async function deleteLeaveFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM nghi_phep WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa đơn nghỉ phép khỏi SQL Server:", err);
    return false;
  }
}

/**
 * 2.8B. ĐỒNG BỘ MỘT YÊU CẦU TẠM ỨNG VÀO BẢNG tam_ung_luong CỦA SQL SERVER (UPSERT)
 */
export async function syncSingleAdvanceToSql(adv: SalaryAdvanceRequest): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    const rawReviewedAt: unknown = adv.reviewed_at;
    const reviewedAtStr =
      rawReviewedAt instanceof Date
        ? rawReviewedAt.toISOString()
        : rawReviewedAt
        ? String(rawReviewedAt).slice(0, 100)
        : null;

    req.input("id", sql.NVarChar(100), adv.id);
    req.input("employee_id", sql.NVarChar(100), adv.employee_id || null);
    req.input("employee_code", sql.NVarChar(50), adv.employee_code ? adv.employee_code.slice(0, 50) : null);
    req.input("employee_name", sql.NVarChar(255), adv.employee_name ? adv.employee_name.slice(0, 255) : null);
    req.input("department", sql.NVarChar(100), adv.department ? adv.department.slice(0, 100) : null);
    req.input("month", sql.NVarChar(50), adv.month || null);
    req.input("accrued_days", sql.Decimal(10, 2), adv.accrued_days ?? 0);
    req.input("accrued_salary", sql.Decimal(18, 2), adv.accrued_salary ?? 0);
    req.input("max_advance_limit", sql.Decimal(18, 2), adv.max_advance_limit ?? 0);
    req.input("advance_amount", sql.Decimal(18, 2), adv.advance_amount ?? 0);
    req.input("approved_amount", sql.Decimal(18, 2), adv.approved_amount ?? null);
    req.input("fee_amount", sql.Decimal(18, 2), adv.fee_amount ?? 0);
    req.input("fee_payer", sql.NVarChar(50), adv.fee_payer || "company");
    req.input("reason", sql.NVarChar(sql.MAX), adv.reason || null);
    req.input("status", sql.NVarChar(50), adv.status || "pending");
    req.input("bank_name", sql.NVarChar(100), adv.bank_name ? adv.bank_name.slice(0, 100) : null);
    req.input("bank_account_number", sql.NVarChar(100), adv.bank_account_number ? adv.bank_account_number.slice(0, 100) : null);
    req.input("bank_account_name", sql.NVarChar(255), adv.bank_account_name ? adv.bank_account_name.slice(0, 255) : null);
    req.input("payout_method", sql.NVarChar(50), adv.payout_method || "bank_transfer");
    req.input("recovery_period", sql.NVarChar(50), adv.recovery_period || "current_month");
    req.input("net_disbursed_amount", sql.Decimal(18, 2), adv.net_disbursed_amount ?? null);
    req.input("audit_logs", sql.NVarChar(sql.MAX), adv.audit_logs ? JSON.stringify(adv.audit_logs) : null);
    req.input("approved_by", sql.NVarChar(255), adv.approved_by ? adv.approved_by.slice(0, 255) : null);
    req.input("reviewed_at", sql.NVarChar(100), reviewedAtStr);
    req.input("transaction_code", sql.NVarChar(100), adv.transaction_code ? adv.transaction_code.slice(0, 100) : null);
    req.input("notes", sql.NVarChar(sql.MAX), adv.notes || null);
    req.input("position", sql.NVarChar(100), adv.position ? adv.position.slice(0, 100) : null);
    req.input("role", sql.NVarChar(50), adv.role ? adv.role.slice(0, 50) : null);

    await req.query(`
      MERGE INTO tam_ung_luong WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          employee_id = @employee_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          month = @month,
          accrued_days = @accrued_days,
          accrued_salary = @accrued_salary,
          max_advance_limit = @max_advance_limit,
          advance_amount = @advance_amount,
          approved_amount = @approved_amount,
          fee_amount = @fee_amount,
          fee_payer = @fee_payer,
          reason = @reason,
          status = @status,
          bank_name = @bank_name,
          bank_account_number = @bank_account_number,
          bank_account_name = @bank_account_name,
          payout_method = @payout_method,
          recovery_period = @recovery_period,
          net_disbursed_amount = @net_disbursed_amount,
          audit_logs = @audit_logs,
          approved_by = @approved_by,
          reviewed_at = @reviewed_at,
          transaction_code = @transaction_code,
          notes = @notes,
          position = @position,
          role = @role,
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, employee_id, employee_code, employee_name, department, month,
          accrued_days, accrued_salary, max_advance_limit, advance_amount, approved_amount,
          fee_amount, fee_payer, reason, status, bank_name, bank_account_number,
          bank_account_name, payout_method, recovery_period, net_disbursed_amount,
          audit_logs, approved_by, reviewed_at, transaction_code, notes, position, role,
          created_at, updated_at
        ) VALUES (
          @id, @employee_id, @employee_code, @employee_name, @department, @month,
          @accrued_days, @accrued_salary, @max_advance_limit, @advance_amount, @approved_amount,
          @fee_amount, @fee_payer, @reason, @status, @bank_name, @bank_account_number,
          @bank_account_name, @payout_method, @recovery_period, @net_disbursed_amount,
          @audit_logs, @approved_by, @reviewed_at, @transaction_code, @notes, @position, @role,
          GETDATE(), GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ tạm ứng sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.8C. XÓA ĐƠN TẠM ỨNG KHỎI BẢNG tam_ung_luong CỦA SQL SERVER
 */
export async function deleteAdvanceFromSql(id: string): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM tam_ung_luong WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa đơn tạm ứng khỏi SQL Server:", err);
    return false;
  }
}

export interface EnterprisePayrollSyncPayload {
  id: string;
  user_id?: string;
  employee_code?: string;
  employee_name?: string;
  department?: string;
  position?: string;
  role?: string;
  month?: string;
  period?: string;
  region?: string;
  contract_type?: string;
  tax_calculation_method?: string;
  standard_work_days?: number;
  actual_work_days?: number;
  paid_leave_days?: number;
  unpaid_leave_days?: number;
  is_insurance_exempt?: boolean;
  base_salary?: number;
  actual_base_salary?: number;
  hourly_rate?: number;
  taxable_allowances?: number;
  non_taxable_allowances?: number;
  total_allowances?: number;
  bonus_amount?: number;
  other_deductions?: number;
  allowance_breakdown?: string;
  ot_normal_hours?: number;
  ot_weekend_hours?: number;
  ot_holiday_hours?: number;
  night_hours?: number;
  ot_night_normal_hours?: number;
  ot_night_weekend_hours?: number;
  ot_night_holiday_hours?: number;
  total_ot_hours?: number;
  ot_normal_amount?: number;
  ot_weekend_amount?: number;
  ot_holiday_amount?: number;
  night_allowance_amount?: number;
  ot_night_normal_amount?: number;
  ot_night_weekend_amount?: number;
  ot_night_holiday_amount?: number;
  total_ot_amount?: number;
  ot_exempt_amount?: number;
  ot_taxable_amount?: number;
  gross_salary?: number;
  bhxh_employee?: number;
  bhyt_employee?: number;
  bhtn_employee?: number;
  insurance_employee?: number;
  bhxh_employer?: number;
  bhyt_employer?: number;
  bhtn_employer?: number;
  bhtnld_employer?: number;
  insurance_employer?: number;
  insurance_amount?: number;
  personal_deduction?: number;
  dependents?: number;
  dependent_deduction?: number;
  taxable_income?: number;
  assessable_income?: number;
  tax_amount?: number;
  advance_amount?: number;
  net_salary?: number;
  final_take_home?: number;
  is_negative_take_home?: boolean;
  clawback_amount?: number;
  bank_account_number?: string;
  bank_name?: string;
  transaction_code?: string;
  paid_by?: string;
  calculation_direction?: string;
  status?: string;
  note?: string;
}

let _payrollSchemaEnsured = false;

export async function ensurePayrollSchemaInSql(pool: sql.ConnectionPool): Promise<void> {
  if (_payrollSchemaEnsured) return;
  await pool.request().query(`
    IF COL_LENGTH('dbo.bang_luong', 'bonus_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD bonus_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'other_deductions') IS NULL
      ALTER TABLE dbo.bang_luong ADD other_deductions DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'is_negative_take_home') IS NULL
      ALTER TABLE dbo.bang_luong ADD is_negative_take_home BIT NULL;
    IF COL_LENGTH('dbo.bang_luong', 'clawback_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD clawback_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'contract_type') IS NULL
      ALTER TABLE dbo.bang_luong ADD contract_type NVARCHAR(50) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'tax_calculation_method') IS NULL
      ALTER TABLE dbo.bang_luong ADD tax_calculation_method NVARCHAR(50) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'unpaid_leave_days') IS NULL
      ALTER TABLE dbo.bang_luong ADD unpaid_leave_days DECIMAL(10, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'is_insurance_exempt') IS NULL
      ALTER TABLE dbo.bang_luong ADD is_insurance_exempt BIT NULL;
    IF COL_LENGTH('dbo.bang_luong', 'hourly_rate') IS NULL
      ALTER TABLE dbo.bang_luong ADD hourly_rate DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_normal_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_normal_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_weekend_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_weekend_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_holiday_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_holiday_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'night_hours') IS NULL
      ALTER TABLE dbo.bang_luong ADD night_hours DECIMAL(10, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_normal_hours') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_normal_hours DECIMAL(10, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_weekend_hours') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_weekend_hours DECIMAL(10, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_holiday_hours') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_holiday_hours DECIMAL(10, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'night_allowance_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD night_allowance_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_normal_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_normal_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_weekend_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_weekend_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'ot_night_holiday_amount') IS NULL
      ALTER TABLE dbo.bang_luong ADD ot_night_holiday_amount DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhxh_employee') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhxh_employee DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhyt_employee') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhyt_employee DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhtn_employee') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhtn_employee DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhxh_employer') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhxh_employer DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhyt_employer') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhyt_employer DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhtn_employer') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhtn_employer DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bhtnld_employer') IS NULL
      ALTER TABLE dbo.bang_luong ADD bhtnld_employer DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'personal_deduction') IS NULL
      ALTER TABLE dbo.bang_luong ADD personal_deduction DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'dependent_deduction') IS NULL
      ALTER TABLE dbo.bang_luong ADD dependent_deduction DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'assessable_income') IS NULL
      ALTER TABLE dbo.bang_luong ADD assessable_income DECIMAL(18, 2) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'allowance_breakdown') IS NULL
      ALTER TABLE dbo.bang_luong ADD allowance_breakdown NVARCHAR(MAX) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bank_account_number') IS NULL
      ALTER TABLE dbo.bang_luong ADD bank_account_number NVARCHAR(100) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'bank_name') IS NULL
      ALTER TABLE dbo.bang_luong ADD bank_name NVARCHAR(255) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'transaction_code') IS NULL
      ALTER TABLE dbo.bang_luong ADD transaction_code NVARCHAR(100) NULL;
    IF COL_LENGTH('dbo.bang_luong', 'payment_date') IS NULL
      ALTER TABLE dbo.bang_luong ADD payment_date DATETIME2 NULL;
    IF COL_LENGTH('dbo.bang_luong', 'paid_by') IS NULL
      ALTER TABLE dbo.bang_luong ADD paid_by NVARCHAR(255) NULL;

    IF OBJECT_ID('dbo.nhat_ky_bang_luong', 'U') IS NULL
    CREATE TABLE dbo.nhat_ky_bang_luong (
      id NVARCHAR(100) NOT NULL PRIMARY KEY,
      action NVARCHAR(50) NOT NULL,
      month_key NVARCHAR(50) NOT NULL,
      performed_by NVARCHAR(255) NULL,
      role NVARCHAR(50) NULL,
      reason NVARCHAR(MAX) NULL,
      record_count INT NULL,
      created_at DATETIME2 DEFAULT GETDATE()
    );
  `);
  _payrollSchemaEnsured = true;
}

const PAYROLL_MERGE_SQL = `
  MERGE INTO bang_luong WITH (HOLDLOCK) AS target
  USING (SELECT @id AS id) AS source
  ON target.id = source.id
  WHEN MATCHED AND ISNULL(target.status, 'DRAFT') <> 'PAID' AND NOT (ISNULL(target.status, 'DRAFT') = 'LOCKED' AND @status = 'DRAFT') THEN
    UPDATE SET 
      user_id = COALESCE(@user_id, target.user_id),
      employee_code = @employee_code,
      employee_name = @employee_name,
      department = @department,
      position = @position,
      role = @role,
      month = @month,
      calculation_direction = @calculation_direction,
      contract_type = @contract_type,
      tax_calculation_method = @tax_calculation_method,
      gross_salary = @gross_salary,
      net_salary = @net_salary,
      insurance_amount = @insurance_amount,
      bhxh_employee = @bhxh_employee,
      bhyt_employee = @bhyt_employee,
      bhtn_employee = @bhtn_employee,
      insurance_employee = @insurance_employee,
      bhxh_employer = @bhxh_employer,
      bhyt_employer = @bhyt_employer,
      bhtn_employer = @bhtn_employer,
      bhtnld_employer = @bhtnld_employer,
      insurance_employer = @insurance_employer,
      tax_amount = @tax_amount,
      taxable_income = @taxable_income,
      assessable_income = @assessable_income,
      personal_deduction = @personal_deduction,
      dependents = @dependents,
      dependent_deduction = @dependent_deduction,
      region = @region,
      period = @period,
      standard_work_days = @standard_work_days,
      actual_work_days = @actual_work_days,
      paid_leave_days = @paid_leave_days,
      unpaid_leave_days = @unpaid_leave_days,
      is_insurance_exempt = @is_insurance_exempt,
      base_salary = @base_salary,
      actual_base_salary = @actual_base_salary,
      hourly_rate = @hourly_rate,
      taxable_allowances = @taxable_allowances,
      non_taxable_allowances = @non_taxable_allowances,
      total_allowances = @total_allowances,
      bonus_amount = @bonus_amount,
      other_deductions = @other_deductions,
      allowance_breakdown = @allowance_breakdown,
      ot_normal_hours = @ot_normal_hours,
      ot_weekend_hours = @ot_weekend_hours,
      ot_holiday_hours = @ot_holiday_hours,
      night_hours = @night_hours,
      ot_night_normal_hours = @ot_night_normal_hours,
      ot_night_weekend_hours = @ot_night_weekend_hours,
      ot_night_holiday_hours = @ot_night_holiday_hours,
      total_ot_hours = @total_ot_hours,
      ot_normal_amount = @ot_normal_amount,
      ot_weekend_amount = @ot_weekend_amount,
      ot_holiday_amount = @ot_holiday_amount,
      night_allowance_amount = @night_allowance_amount,
      ot_night_normal_amount = @ot_night_normal_amount,
      ot_night_weekend_amount = @ot_night_weekend_amount,
      ot_night_holiday_amount = @ot_night_holiday_amount,
      total_ot_amount = @total_ot_amount,
      ot_exempt_amount = @ot_exempt_amount,
      ot_taxable_amount = @ot_taxable_amount,
      advance_amount = @advance_amount,
      final_take_home = @final_take_home,
      is_negative_take_home = @is_negative_take_home,
      clawback_amount = @clawback_amount,
      bank_account_number = @bank_account_number,
      bank_name = @bank_name,
      status = @status,
      note = @note,
      updated_at = GETDATE()
  WHEN NOT MATCHED THEN
    INSERT (
      id, user_id, employee_code, employee_name, department, position, role, month,
      calculation_direction, contract_type, tax_calculation_method,
      gross_salary, net_salary, insurance_amount, bhxh_employee, bhyt_employee, bhtn_employee,
      insurance_employee, bhxh_employer, bhyt_employer, bhtn_employer, bhtnld_employer, insurance_employer,
      tax_amount, taxable_income, assessable_income, personal_deduction, dependents, dependent_deduction,
      region, period, standard_work_days, actual_work_days, paid_leave_days, unpaid_leave_days, is_insurance_exempt,
      base_salary, actual_base_salary, hourly_rate, taxable_allowances, non_taxable_allowances,
      total_allowances, bonus_amount, other_deductions, allowance_breakdown,
      ot_normal_hours, ot_weekend_hours, ot_holiday_hours,
      night_hours, ot_night_normal_hours, ot_night_weekend_hours, ot_night_holiday_hours,
      total_ot_hours,
      ot_normal_amount, ot_weekend_amount, ot_holiday_amount,
      night_allowance_amount, ot_night_normal_amount, ot_night_weekend_amount, ot_night_holiday_amount,
      total_ot_amount, ot_exempt_amount, ot_taxable_amount,
      advance_amount, final_take_home, is_negative_take_home, clawback_amount,
      bank_account_number, bank_name, status, note, created_at, updated_at
    ) VALUES (
      @id, @user_id, @employee_code, @employee_name, @department, @position, @role, @month,
      @calculation_direction, @contract_type, @tax_calculation_method,
      @gross_salary, @net_salary, @insurance_amount, @bhxh_employee, @bhyt_employee, @bhtn_employee,
      @insurance_employee, @bhxh_employer, @bhyt_employer, @bhtn_employer, @bhtnld_employer, @insurance_employer,
      @tax_amount, @taxable_income, @assessable_income, @personal_deduction, @dependents, @dependent_deduction,
      @region, @period, @standard_work_days, @actual_work_days, @paid_leave_days, @unpaid_leave_days, @is_insurance_exempt,
      @base_salary, @actual_base_salary, @hourly_rate, @taxable_allowances, @non_taxable_allowances,
      @total_allowances, @bonus_amount, @other_deductions, @allowance_breakdown,
      @ot_normal_hours, @ot_weekend_hours, @ot_holiday_hours,
      @night_hours, @ot_night_normal_hours, @ot_night_weekend_hours, @ot_night_holiday_hours,
      @total_ot_hours,
      @ot_normal_amount, @ot_weekend_amount, @ot_holiday_amount,
      @night_allowance_amount, @ot_night_normal_amount, @ot_night_weekend_amount, @ot_night_holiday_amount,
      @total_ot_amount, @ot_exempt_amount, @ot_taxable_amount,
      @advance_amount, @final_take_home, @is_negative_take_home, @clawback_amount,
      @bank_account_number, @bank_name, @status, @note, GETDATE(), GETDATE()
    );
`;

function bindPayrollRequestInputs(req: sql.Request, payroll: EnterprisePayrollSyncPayload) {
  const standardDays = payroll.standard_work_days ?? 26;
  const finalTakeHome = payroll.final_take_home ?? payroll.net_salary ?? 0;

  req.input("id", sql.NVarChar(100), payroll.id);
  req.input("user_id", sql.NVarChar(100), payroll.user_id || null);
  req.input("employee_code", sql.NVarChar(50), payroll.employee_code ? payroll.employee_code.slice(0, 50) : null);
  req.input("employee_name", sql.NVarChar(255), payroll.employee_name ? payroll.employee_name.slice(0, 255) : null);
  req.input("department", sql.NVarChar(100), payroll.department ? payroll.department.slice(0, 100) : null);
  req.input("position", sql.NVarChar(100), payroll.position ? payroll.position.slice(0, 100) : null);
  req.input("role", sql.NVarChar(50), payroll.role ? payroll.role.slice(0, 50) : null);
  req.input("month", sql.NVarChar(50), payroll.month || null);
  req.input("calculation_direction", sql.NVarChar(50), payroll.calculation_direction || "GROSS_TO_NET");
  req.input("contract_type", sql.NVarChar(50), payroll.contract_type || "OFFICIAL");
  req.input("tax_calculation_method", sql.NVarChar(50), payroll.tax_calculation_method || "PROGRESSIVE");
  req.input("gross_salary", sql.Decimal(18, 2), payroll.gross_salary ?? 0);
  req.input("net_salary", sql.Decimal(18, 2), payroll.net_salary ?? 0);
  req.input("insurance_amount", sql.Decimal(18, 2), payroll.insurance_amount ?? payroll.insurance_employee ?? 0);
  req.input("bhxh_employee", sql.Decimal(18, 2), payroll.bhxh_employee ?? 0);
  req.input("bhyt_employee", sql.Decimal(18, 2), payroll.bhyt_employee ?? 0);
  req.input("bhtn_employee", sql.Decimal(18, 2), payroll.bhtn_employee ?? 0);
  req.input("insurance_employee", sql.Decimal(18, 2), payroll.insurance_employee ?? 0);
  req.input("bhxh_employer", sql.Decimal(18, 2), payroll.bhxh_employer ?? 0);
  req.input("bhyt_employer", sql.Decimal(18, 2), payroll.bhyt_employer ?? 0);
  req.input("bhtn_employer", sql.Decimal(18, 2), payroll.bhtn_employer ?? 0);
  req.input("bhtnld_employer", sql.Decimal(18, 2), payroll.bhtnld_employer ?? 0);
  req.input("insurance_employer", sql.Decimal(18, 2), payroll.insurance_employer ?? 0);
  req.input("tax_amount", sql.Decimal(18, 2), payroll.tax_amount ?? 0);
  req.input("taxable_income", sql.Decimal(18, 2), payroll.taxable_income ?? 0);
  req.input("assessable_income", sql.Decimal(18, 2), payroll.assessable_income ?? 0);
  req.input("personal_deduction", sql.Decimal(18, 2), payroll.personal_deduction ?? 0);
  req.input("dependents", sql.Int, payroll.dependents ?? 0);
  req.input("dependent_deduction", sql.Decimal(18, 2), payroll.dependent_deduction ?? 0);
  req.input("region", sql.NVarChar(50), payroll.region || "I");
  req.input("period", sql.NVarChar(50), payroll.period || "H1_2026");
  req.input("standard_work_days", sql.Decimal(10, 2), standardDays);
  req.input("actual_work_days", sql.Decimal(10, 2), payroll.actual_work_days ?? 0);
  req.input("paid_leave_days", sql.Decimal(10, 2), payroll.paid_leave_days ?? 0);
  req.input("unpaid_leave_days", sql.Decimal(10, 2), payroll.unpaid_leave_days ?? 0);
  req.input("is_insurance_exempt", sql.Bit, payroll.is_insurance_exempt ? 1 : 0);
  req.input("base_salary", sql.Decimal(18, 2), payroll.base_salary ?? 0);
  req.input("actual_base_salary", sql.Decimal(18, 2), payroll.actual_base_salary ?? 0);
  req.input("hourly_rate", sql.Decimal(18, 2), payroll.hourly_rate ?? 0);
  req.input("taxable_allowances", sql.Decimal(18, 2), payroll.taxable_allowances ?? 0);
  req.input("non_taxable_allowances", sql.Decimal(18, 2), payroll.non_taxable_allowances ?? 0);
  req.input("total_allowances", sql.Decimal(18, 2), payroll.total_allowances ?? 0);
  req.input("bonus_amount", sql.Decimal(18, 2), payroll.bonus_amount ?? 0);
  req.input("other_deductions", sql.Decimal(18, 2), payroll.other_deductions ?? 0);
  req.input("allowance_breakdown", sql.NVarChar(sql.MAX), payroll.allowance_breakdown || null);
  req.input("ot_normal_hours", sql.Decimal(10, 2), payroll.ot_normal_hours ?? 0);
  req.input("ot_weekend_hours", sql.Decimal(10, 2), payroll.ot_weekend_hours ?? 0);
  req.input("ot_holiday_hours", sql.Decimal(10, 2), payroll.ot_holiday_hours ?? 0);
  req.input("night_hours", sql.Decimal(10, 2), payroll.night_hours ?? 0);
  req.input("ot_night_normal_hours", sql.Decimal(10, 2), payroll.ot_night_normal_hours ?? 0);
  req.input("ot_night_weekend_hours", sql.Decimal(10, 2), payroll.ot_night_weekend_hours ?? 0);
  req.input("ot_night_holiday_hours", sql.Decimal(10, 2), payroll.ot_night_holiday_hours ?? 0);
  req.input("total_ot_hours", sql.Decimal(10, 2), payroll.total_ot_hours ?? 0);
  req.input("ot_normal_amount", sql.Decimal(18, 2), payroll.ot_normal_amount ?? 0);
  req.input("ot_weekend_amount", sql.Decimal(18, 2), payroll.ot_weekend_amount ?? 0);
  req.input("ot_holiday_amount", sql.Decimal(18, 2), payroll.ot_holiday_amount ?? 0);
  req.input("night_allowance_amount", sql.Decimal(18, 2), payroll.night_allowance_amount ?? 0);
  req.input("ot_night_normal_amount", sql.Decimal(18, 2), payroll.ot_night_normal_amount ?? 0);
  req.input("ot_night_weekend_amount", sql.Decimal(18, 2), payroll.ot_night_weekend_amount ?? 0);
  req.input("ot_night_holiday_amount", sql.Decimal(18, 2), payroll.ot_night_holiday_amount ?? 0);
  req.input("total_ot_amount", sql.Decimal(18, 2), payroll.total_ot_amount ?? 0);
  req.input("ot_exempt_amount", sql.Decimal(18, 2), payroll.ot_exempt_amount ?? 0);
  req.input("ot_taxable_amount", sql.Decimal(18, 2), payroll.ot_taxable_amount ?? 0);
  req.input("advance_amount", sql.Decimal(18, 2), payroll.advance_amount ?? 0);
  req.input("final_take_home", sql.Decimal(18, 2), finalTakeHome);
  req.input("is_negative_take_home", sql.Bit, payroll.is_negative_take_home ? 1 : 0);
  req.input("clawback_amount", sql.Decimal(18, 2), payroll.clawback_amount ?? 0);
  req.input("bank_account_number", sql.NVarChar(100), payroll.bank_account_number ? payroll.bank_account_number.slice(0, 100) : null);
  req.input("bank_name", sql.NVarChar(255), payroll.bank_name ? payroll.bank_name.slice(0, 255) : null);
  req.input("status", sql.NVarChar(50), payroll.status || "DRAFT");
  req.input("note", sql.NVarChar(sql.MAX), payroll.note || null);
}

/**
 * 2.9. ĐỒNG BỘ BẢNG LƯƠNG THÁNG VÀO BẢNG bang_luong CỦA SQL SERVER (UPSERT)
 */
export async function syncSinglePayrollToSql(payroll: EnterprisePayrollSyncPayload): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);
    const req = pool.request();
    bindPayrollRequestInputs(req, payroll);
    await req.query(PAYROLL_MERGE_SQL);
    return true;
  } catch (err) {
    _payrollSchemaEnsured = false;
    console.warn("Lỗi đồng bộ bảng lương sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.9B. LƯU / CHỐT BẢNG LƯƠNG HÀNG LOẠT TRONG TRANSACTION ACID & GHI NHẬT KÝ KIỂM TOÁN
 */
export async function saveBatchPayrollsToSql(params: {
  month: string;
  payrolls: EnterprisePayrollSyncPayload[];
  status: "DRAFT" | "LOCKED";
  action: "save" | "lock";
  actorName: string;
  actorRole: string;
  reason?: string;
}): Promise<{ success: boolean; savedCount: number; error?: string }> {
  const pool = await getSqlPool();
  await ensurePayrollSchemaInSql(pool);
  const tx = new sql.Transaction(pool);
  let txStarted = false;

  try {
    await tx.begin();
    txStarted = true;

    // Xóa những bản ghi DRAFT của kỳ này đã bị xóa khỏi danh sách UI (giữ nguyên LOCKED/PAID/PERSONAL)
    if (params.payrolls.length > 0) {
      const keepIdsJson = JSON.stringify(params.payrolls.map((p) => p.id));
      const cleanupReq = new sql.Request(tx);
      cleanupReq.input("month", sql.NVarChar(50), params.month);
      cleanupReq.input("keepIds", sql.NVarChar(sql.MAX), keepIdsJson);
      await cleanupReq.query(`
        DELETE FROM bang_luong
        WHERE month = @month
          AND status = 'DRAFT'
          AND id NOT IN (SELECT value FROM OPENJSON(@keepIds));
      `);
    }

    let savedCount = 0;
    for (const p of params.payrolls) {
      const itemReq = new sql.Request(tx);
      bindPayrollRequestInputs(itemReq, { ...p, status: params.status });
      await itemReq.query(PAYROLL_MERGE_SQL);
      savedCount++;
    }

    const logReq = new sql.Request(tx);
    logReq.input("id", sql.NVarChar(100), `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    logReq.input("action", sql.NVarChar(50), params.action === "lock" ? "LOCK_PERIOD" : "SAVE_DRAFT");
    logReq.input("month_key", sql.NVarChar(50), params.month);
    logReq.input("performed_by", sql.NVarChar(255), params.actorName.slice(0, 255));
    logReq.input("role", sql.NVarChar(50), params.actorRole.slice(0, 50));
    logReq.input(
      "reason",
      sql.NVarChar(sql.MAX),
      params.reason || (params.action === "lock" ? "Chốt số liệu bảng lương và khóa kỳ" : "Lưu nháp bảng lương")
    );
    logReq.input("record_count", sql.Int, savedCount);
    await logReq.query(`
      INSERT INTO nhat_ky_bang_luong (id, action, month_key, performed_by, role, reason, record_count, created_at)
      VALUES (@id, @action, @month_key, @performed_by, @role, @reason, @record_count, GETDATE());
    `);

    await tx.commit();
    return { success: true, savedCount };
  } catch (err) {
    _payrollSchemaEnsured = false;
    if (txStarted) {
      try {
        await tx.rollback();
      } catch {}
    }
    return {
      success: false,
      savedCount: 0,
      error: err instanceof Error ? err.message : "Lỗi transaction SQL Server khi lưu bảng lương.",
    };
  }
}

export async function savePayrollAuditLogInSql(params: {
  action: string;
  month: string;
  actorName: string;
  actorRole: string;
  reason?: string;
  recordCount?: number;
}): Promise<void> {
  try {
    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);
    const req = pool.request();
    req.input("id", sql.NVarChar(100), `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    req.input("action", sql.NVarChar(50), params.action.slice(0, 50));
    req.input("month_key", sql.NVarChar(50), params.month);
    req.input("performed_by", sql.NVarChar(255), params.actorName.slice(0, 255));
    req.input("role", sql.NVarChar(50), params.actorRole.slice(0, 50));
    req.input("reason", sql.NVarChar(sql.MAX), params.reason || null);
    req.input("record_count", sql.Int, params.recordCount ?? 0);
    await req.query(`
      INSERT INTO nhat_ky_bang_luong (id, action, month_key, performed_by, role, reason, record_count, created_at)
      VALUES (@id, @action, @month_key, @performed_by, @role, @reason, @record_count, GETDATE());
    `);
  } catch (err) {
    console.warn("Lỗi ghi nhật ký bảng lương:", err);
  }
}

export async function getLockedPayrollRecordForDisburse(params: {
  employeeId: string;
  employeeCode?: string;
  month: string;
}): Promise<{ found: boolean; status?: string; finalTakeHome?: number } | null> {
  try {
    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);
    const req = pool.request();
    req.input("empId", sql.NVarChar(100), params.employeeId);
    req.input("empCode", sql.NVarChar(50), params.employeeCode || "");
    req.input("month", sql.NVarChar(50), params.month);
    const res = await req.query(`
      SELECT TOP 1 status, final_take_home
      FROM bang_luong
      WHERE month = @month
        AND (user_id = @empId OR (@empCode <> '' AND employee_code = @empCode))
      ORDER BY CASE status WHEN 'PAID' THEN 0 WHEN 'LOCKED' THEN 1 ELSE 2 END;
    `);
    const row = res.recordset?.[0] as { status?: string; final_take_home?: number } | undefined;
    if (!row) return { found: false };
    return {
      found: true,
      status: String(row.status || ""),
      finalTakeHome: Number(row.final_take_home ?? 0),
    };
  } catch {
    return null;
  }
}

export async function markPayrollPaidDetailedInSql(params: {
  employeeId: string;
  employeeCode?: string;
  month: string;
  transactionCode: string;
  reviewer: string;
  note?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);

    const existing = await getLockedPayrollRecordForDisburse({
      employeeId: params.employeeId,
      employeeCode: params.employeeCode,
      month: params.month,
    });
    if (existing && !existing.found) {
      return { ok: false, error: `Chưa lưu/chốt bảng lương tháng ${params.month} của nhân viên này xuống SQL Server.` };
    }
    if (existing && existing.status === "PAID") {
      return { ok: false, error: `Bảng lương tháng ${params.month} của nhân viên này đã được chi trả trước đó (PAID).` };
    }
    if (existing && existing.status !== "LOCKED") {
      return { ok: false, error: `Bảng lương đang ở trạng thái "${existing.status || "DRAFT"}". Cần Chốt & Khóa kỳ trước khi chi trả.` };
    }

    const req = pool.request();
    const paidSuffix = `[PAID ${params.transactionCode} bởi ${params.reviewer}] ${params.note || ""}`.trim();
    req.input("empId", sql.NVarChar(100), params.employeeId);
    req.input("empCode", sql.NVarChar(50), params.employeeCode || "");
    req.input("month", sql.NVarChar(50), params.month);
    req.input("txnCode", sql.NVarChar(100), params.transactionCode.slice(0, 100));
    req.input("paidBy", sql.NVarChar(255), params.reviewer.slice(0, 255));
    req.input("paidSuffix", sql.NVarChar(sql.MAX), paidSuffix);

    const res = await req.query(`
      UPDATE bang_luong
      SET
        status = 'PAID',
        transaction_code = @txnCode,
        payment_date = GETDATE(),
        paid_by = @paidBy,
        note = CASE
          WHEN note IS NULL OR LTRIM(RTRIM(note)) = '' THEN @paidSuffix
          ELSE note + ' | ' + @paidSuffix
        END,
        updated_at = GETDATE()
      WHERE month = @month
        AND status = 'LOCKED'
        AND (user_id = @empId OR (@empCode <> '' AND employee_code = @empCode));
    `);

    if ((res.rowsAffected?.[0] ?? 0) === 0) {
      return { ok: false, error: "Không tìm thấy bản ghi bảng lương ở trạng thái LOCKED để cập nhật PAID." };
    }
    return { ok: true };
  } catch (err) {
    _payrollSchemaEnsured = false;
    console.warn("Lỗi cập nhật trạng thái PAID trên bang_luong SQL Server:", err);
    return { ok: false, error: err instanceof Error ? err.message : "Lỗi SQL Server khi cập nhật trạng thái PAID." };
  }
}

export async function markPayrollPaidInSql(params: {
  employeeId: string;
  employeeCode?: string;
  month: string;
  transactionCode: string;
  reviewer: string;
  note?: string;
}): Promise<boolean> {
  const res = await markPayrollPaidDetailedInSql(params);
  return res.ok;
}

/**
 * 2.10. TỰ ĐỘNG KÉO CÁC LƯỢT QUẸT THẺ & CHẤM CÔNG MỚI TỪ SQL SERVER VỀ LOCAL (INWARD PULL)
 * Hỗ trợ các trường hợp máy chấm công bên ngoài hoặc phần mềm khác chèn dữ liệu trực tiếp vào SQL Server
 */
let sqlAttendanceBatchQueue: Promise<unknown> = Promise.resolve();

/**
 * Tuần tự hóa các tác vụ đồng bộ bảng cham_cong hàng loạt để tránh xung đột/deadlock khóa HOLDLOCK trên SQL Server.
 */
export function runWithAttendanceSqlLock<T>(task: () => Promise<T>): Promise<T> {
  const next = sqlAttendanceBatchQueue.catch(() => undefined).then(task);
  sqlAttendanceBatchQueue = next.catch(() => undefined);
  return next;
}

export async function pollRecentSqlPunchesAndAttendance(): Promise<{
  newPunches: number;
  newAttendance: number;
}> {
  try {
    const store = ensureDataFile();
    const pool = await getSqlPool();

    let newPunches = 0;
    let newAttendance = 0;
    let modified = false;

    // 1. Quét nhat_ky_quet_the mới hoặc vừa cập nhật từ SQL Server
    const localPunchMap = new Map((store.raw_punch_logs || []).map((p, i) => [p.id, i]));
    const sqlPunchRes = await pool
      .request()
      .query("SELECT TOP 300 * FROM nhat_ky_quet_the ORDER BY date DESC, time DESC, created_at DESC");
    const sqlPunches = (sqlPunchRes.recordset || []) as Record<string, unknown>[];

    if (!store.raw_punch_logs) store.raw_punch_logs = [];
    for (const p of sqlPunches) {
      const id = String(p.id);
      const dateStr = String(p.date || "");
      const timeStr = String(p.time || "");
      const mappedPunch: RawPunchLog = {
        id,
        employee_id: String(p.employee_id || ""),
        employee_code: String(p.employee_code || ""),
        employee_name: String(p.employee_name || ""),
        department: String(p.department || ""),
        date: dateStr,
        time: timeStr,
        device: String(p.device || "QR Chấm Công"),
        machine_status: (p.machine_status as RawPunchLog["machine_status"]) || "Vào",
        verify_type: String(p.verify_type || "Mã QR Động"),
        source: (p.source === "manual" || p.source === "web" ? p.source : "machine") as RawPunchLog["source"],
        note: p.note ? String(p.note) : undefined,
        timestamp: p.timestamp ? String(p.timestamp) : toVnIsoTimestamp(dateStr, timeStr),
        created_at: p.created_at ? new Date(p.created_at as string).toISOString() : new Date().toISOString(),
      };

      const existingIdx = localPunchMap.get(id);
      if (existingIdx === undefined) {
        store.raw_punch_logs.unshift(mappedPunch);
        localPunchMap.set(id, 0);
        newPunches++;
        modified = true;
      } else {
        const cur = store.raw_punch_logs[existingIdx];
        if (
          cur &&
          (cur.time !== mappedPunch.time ||
            cur.machine_status !== mappedPunch.machine_status ||
            (cur.note || "") !== (mappedPunch.note || ""))
        ) {
          store.raw_punch_logs[existingIdx] = mappedPunch;
          modified = true;
        }
      }
    }

    // 2. Quét cham_cong mới hoặc vừa cập nhật từ SQL Server (chờ xong tác vụ batch ghi nếu đang chạy)
    await sqlAttendanceBatchQueue.catch(() => undefined);
    const localAttMap = new Map(store.attendance.map((a, i) => [a.id, i]));
    const sqlAttRes = await pool
      .request()
      .query("SELECT TOP 300 * FROM cham_cong ORDER BY updated_at DESC");
    const sqlAtts = (sqlAttRes.recordset || []) as Record<string, unknown>[];

    for (const a of sqlAtts) {
      const id = String(a.id);
      const mappedAtt: AttendanceRecord = {
        id,
        employee_id: String(a.employee_id || ""),
        employee_code: String(a.employee_code || ""),
        employee_name: String(a.employee_name || ""),
        department: String(a.department || ""),
        date: String(a.date || ""),
        check_in_time: a.check_in_time ? String(a.check_in_time) : null,
        check_out_time: a.check_out_time ? String(a.check_out_time) : null,
        status: (a.status as AttendanceRecord["status"]) || "on_time",
        work_hours: Number(a.work_hours) || 0,
        work_day: Number(a.work_day) || 0,
        ot_hours: Number(a.ot_hours) || 0,
        shift_code: String(a.shift_code || "HC"),
        leave_type: a.leave_type ? String(a.leave_type) : null,
        is_paid_leave: Boolean(a.is_paid_leave),
        late_minutes: Number(a.late_minutes) || 0,
        early_minutes: Number(a.early_minutes) || 0,
        note: a.note ? String(a.note) : undefined,
        created_at: a.created_at ? new Date(a.created_at as string).toISOString() : new Date().toISOString(),
        updated_at: a.updated_at ? new Date(a.updated_at as string).toISOString() : new Date().toISOString(),
      };

      const existingIdx = localAttMap.get(id);
      if (existingIdx === undefined) {
        store.attendance.push(mappedAtt);
        localAttMap.set(id, store.attendance.length - 1);
        newAttendance++;
        modified = true;
      } else {
        const cur = store.attendance[existingIdx];
        if (
          cur &&
          (cur.updated_at !== mappedAtt.updated_at ||
            cur.check_in_time !== mappedAtt.check_in_time ||
            cur.check_out_time !== mappedAtt.check_out_time ||
            cur.work_day !== mappedAtt.work_day)
        ) {
          store.attendance[existingIdx] = mappedAtt;
          modified = true;
        }
      }
    }

    if (modified) {
      saveDataFile(store);
    }

    return { newPunches, newAttendance };
  } catch (err) {
    console.warn("Lỗi pull dữ liệu mới từ SQL Server:", err);
    return { newPunches: 0, newAttendance: 0 };
  }
}

/**
 * 3. ĐỒNG BỘ 2 CHIỀU TOÀN DIỆN TẤT CẢ CÁC BẢNG (CHẠY TOÀN BỘ DATABASE & LOCAL DATA)
 */
export async function syncBiDirectionalAll(): Promise<SyncBiDirectionalResult> {
  const store = ensureDataFile();
  const pool = await getSqlPool();

  const stats = {
    cham_cong: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    nhat_ky_quet_the: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    nhan_vien: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    nghi_phep: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    phong_ban: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    tam_ung_luong: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    bang_luong: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    thong_bao: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
    nguoi_phu_thuoc: { inSql: 0, inLocal: 0, syncedToSql: 0, syncedToLocal: 0 },
  };

  // -------------------------------------------------------------
  // A. BẢNG PHÒNG BAN (phong_ban)
  // -------------------------------------------------------------
  try {
    if (!store.departments) store.departments = [];
    const sqlDeptRes = await pool.request().query("SELECT * FROM phong_ban");
    const sqlDepts = (sqlDeptRes.recordset || []) as Record<string, unknown>[];
    stats.phong_ban.inSql = sqlDepts.length;
    stats.phong_ban.inLocal = store.departments.length;

    if (sqlDepts.length === 0) {
      for (const d of store.departments) {
        await syncSingleDepartmentToSql(d);
        stats.phong_ban.syncedToSql++;
      }
    } else {
      store.departments = sqlDepts.map((d) => ({
        id: String(d.id),
        code: String(d.code || ""),
        name: String(d.name || ""),
        description: String(d.description || ""),
        head_employee_id: d.head_employee_id ? String(d.head_employee_id) : undefined,
        head_employee_name: d.head_employee_name ? String(d.head_employee_name) : undefined,
        member_count: Number(d.member_count) || 0,
        total_salary: Number(d.total_salary) || 0,
      }));
      stats.phong_ban.syncedToLocal = sqlDepts.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ phong_ban:", err);
  }

  // -------------------------------------------------------------
  // B. BẢNG NHÂN VIÊN (nhan_vien)
  // -------------------------------------------------------------
  try {
    const sqlEmpRes = await pool.request().query("SELECT * FROM nhan_vien");
    const sqlEmps = (sqlEmpRes.recordset || []) as Record<string, unknown>[];
    stats.nhan_vien.inSql = sqlEmps.length;
    stats.nhan_vien.inLocal = store.employees.length;

    if (sqlEmps.length === 0) {
      for (const e of store.employees) {
        const ok = await syncSingleEmployeeToSql(e);
        if (ok) stats.nhan_vien.syncedToSql++;
      }
    } else {
      store.employees = sqlEmps.map((e) => {
        let perms: string[] = ["cham_cong", "xem_luong"];
        if (typeof e.permissions === "string") {
          try {
            const p = JSON.parse(e.permissions);
            if (Array.isArray(p)) perms = p;
          } catch {}
        }
        return {
          id: String(e.id),
          username: String(e.username || ""),
          password: e.password ? String(e.password) : undefined,
          full_name: String(e.full_name || ""),
          employee_code: String(e.employee_code || ""),
          email: String(e.email || ""),
          phone: String(e.phone || e.phone_number || ""),
          role: (e.role as CompanyEmployee["role"]) || "EMPLOYEE",
          department: String(e.department || ""),
          position: String(e.position || ""),
          base_salary: Number(e.base_salary) || 0,
          permissions: perms as CompanyEmployee["permissions"],
          status: (e.status as CompanyEmployee["status"]) || "active",
          created_at: e.created_at ? new Date(e.created_at as string).toISOString() : new Date().toISOString(),
          updated_at: e.updated_at ? new Date(e.updated_at as string).toISOString() : new Date().toISOString(),
          phone_number: String(e.phone_number || e.phone || ""),
          bank_name: e.bank_name ? String(e.bank_name) : undefined,
          bank_account_number: e.bank_account_number ? String(e.bank_account_number) : undefined,
          bank_account_name: e.bank_account_name ? String(e.bank_account_name) : undefined,
          birth_date: e.birth_date ? String(e.birth_date) : null,
          gender: e.gender ? String(e.gender) : null,
          id_card: e.id_card ? String(e.id_card) : null,
          id_card_date: e.id_card_date ? String(e.id_card_date) : null,
          id_card_place: e.id_card_place ? String(e.id_card_place) : null,
          address: e.address ? String(e.address) : null,
          hometown: e.hometown ? String(e.hometown) : null,
          join_date: e.join_date ? String(e.join_date) : null,
          leave_date: e.leave_date ? String(e.leave_date) : null,
          attendance_code: e.attendance_code ? String(e.attendance_code) : null,
          tax_code: e.tax_code ? String(e.tax_code) : null,
          dependents_count: e.dependents_count !== undefined && e.dependents_count !== null ? Number(e.dependents_count) : 0,
          contract_type: e.contract_type ? String(e.contract_type) : null,
          is_overtime_eligible: e.is_overtime_eligible !== false,
          avatar_url: e.avatar_url ? String(e.avatar_url) : null,
          face_data: e.face_data ? String(e.face_data) : undefined,
          face_enrolled_at: e.face_enrolled_at ? String(e.face_enrolled_at) : undefined,
          face_verified_at: e.face_verified_at ? String(e.face_verified_at) : undefined,
        } as CompanyEmployee;
      });
      stats.nhan_vien.syncedToLocal = sqlEmps.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ nhan_vien:", err);
  }

  // -------------------------------------------------------------
  // C. BẢNG CHẤM CÔNG (cham_cong)
  // -------------------------------------------------------------
  try {
    const sqlAttRes = await pool.request().query("SELECT * FROM cham_cong");
    const sqlAtts = (sqlAttRes.recordset || []) as Record<string, unknown>[];
    stats.cham_cong.inSql = sqlAtts.length;
    stats.cham_cong.inLocal = store.attendance.length;

    if (sqlAtts.length === 0) {
      for (const a of store.attendance) {
        await syncSingleAttendanceToSql(a);
        stats.cham_cong.syncedToSql++;
      }
    } else {
      store.attendance = sqlAtts.map((a) => ({
        id: String(a.id),
        employee_id: String(a.employee_id || ""),
        employee_code: String(a.employee_code || ""),
        employee_name: String(a.employee_name || ""),
        department: String(a.department || ""),
        date: String(a.date || ""),
        check_in_time: a.check_in_time ? String(a.check_in_time) : null,
        check_out_time: a.check_out_time ? String(a.check_out_time) : null,
        status: (a.status as AttendanceRecord["status"]) || "on_time",
        work_hours: Number(a.work_hours) || 0,
        work_day: Number(a.work_day) || 0,
        ot_hours: Number(a.ot_hours) || 0,
        shift_code: String(a.shift_code || "HC"),
        leave_type: a.leave_type ? String(a.leave_type) : null,
        is_paid_leave: Boolean(a.is_paid_leave),
        late_minutes: Number(a.late_minutes) || 0,
        early_minutes: Number(a.early_minutes) || 0,
        note: a.note ? String(a.note) : undefined,
        created_at: a.created_at ? new Date(a.created_at as string).toISOString() : new Date().toISOString(),
        updated_at: a.updated_at ? new Date(a.updated_at as string).toISOString() : new Date().toISOString(),
      }));
      stats.cham_cong.syncedToLocal = sqlAtts.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ cham_cong:", err);
  }

  // -------------------------------------------------------------
  // D. BẢNG NHẬT KÝ QUẸT THẺ (nhat_ky_quet_the)
  // -------------------------------------------------------------
  try {
    const sqlPunchRes = await pool.request().query("SELECT * FROM nhat_ky_quet_the");
    const sqlPunches = (sqlPunchRes.recordset || []) as Record<string, unknown>[];
    stats.nhat_ky_quet_the.inSql = sqlPunches.length;
    stats.nhat_ky_quet_the.inLocal = (store.raw_punch_logs || []).length;

    if (sqlPunches.length === 0) {
      for (const p of store.raw_punch_logs || []) {
        await syncSinglePunchLogToSql(p);
        stats.nhat_ky_quet_the.syncedToSql++;
      }
    } else {
      store.raw_punch_logs = sqlPunches.map((p) => ({
        id: String(p.id),
        employee_id: String(p.employee_id || ""),
        employee_code: String(p.employee_code || ""),
        employee_name: String(p.employee_name || ""),
        department: String(p.department || ""),
        date: String(p.date || ""),
        time: String(p.time || ""),
        device: String(p.device || "QR Chấm Công"),
        machine_status: (p.machine_status as RawPunchLog["machine_status"]) || "Vào",
        verify_type: String(p.verify_type || "Mã QR Động"),
        source: (p.source as RawPunchLog["source"]) || "machine",
        note: p.note ? String(p.note) : undefined,
        timestamp: p.timestamp ? String(p.timestamp) : new Date().toISOString(),
        created_at: p.created_at ? new Date(p.created_at as string).toISOString() : new Date().toISOString(),
      }));
      stats.nhat_ky_quet_the.syncedToLocal = sqlPunches.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ nhat_ky_quet_the:", err);
  }

  // -------------------------------------------------------------
  // E. BẢNG NGHỈ PHÉP (nghi_phep)
  // -------------------------------------------------------------
  try {
    const sqlLeaveRes = await pool.request().query("SELECT * FROM nghi_phep");
    const sqlLeaves = (sqlLeaveRes.recordset || []) as Record<string, unknown>[];
    stats.nghi_phep.inSql = sqlLeaves.length;
    stats.nghi_phep.inLocal = (store.leave_records || []).length;

    const sqlLeavesMap = new Map<string, Record<string, unknown>>(
      sqlLeaves.map((l) => [String(l.id), l])
    );

    // 1. Đẩy các bản ghi local chưa có trên SQL Server lên (chống mất đơn tạo lúc offline)
    if (!store.leave_records) store.leave_records = [];
    for (const localLeave of store.leave_records) {
      if (!sqlLeavesMap.has(localLeave.id)) {
        await syncSingleLeaveToSql(localLeave);
        stats.nghi_phep.syncedToSql++;
      }
    }

    // 2. Hợp nhất hai chiều không ghi đè mất mát (Two-way Upsert)
    const localLeavesMap = new Map<string, number>(
      store.leave_records.map((l, idx) => [l.id, idx])
    );

    for (const sl of sqlLeaves) {
      const mappedRecord: LeaveRecord = {
        id: String(sl.id),
        employee_id: String(sl.employee_id || ""),
        employee_code: String(sl.employee_code || ""),
        employee_name: String(sl.employee_name || ""),
        department: String(sl.department || ""),
        from_date: String(sl.from_date || ""),
        to_date: String(sl.to_date || ""),
        leave_type: String(sl.leave_type || "P"),
        leave_type_name: String(sl.leave_type_name || "Nghỉ phép"),
        session: (sl.session as LeaveRecord["session"]) || "Cả ngày",
        days_count: Number(sl.days_count) || 1,
        is_paid_leave: Boolean(sl.is_paid_leave),
        status: (sl.status as LeaveRecord["status"]) || "approved",
        reason: sl.reason ? String(sl.reason) : "Nghỉ phép",
        approved_by: sl.approved_by ? String(sl.approved_by) : undefined,
        created_at: sl.created_at ? new Date(sl.created_at as string).toISOString() : new Date().toISOString(),
      };

      const existingIdx = localLeavesMap.get(mappedRecord.id);
      if (existingIdx !== undefined) {
        store.leave_records[existingIdx] = mappedRecord;
      } else {
        store.leave_records.push(mappedRecord);
        localLeavesMap.set(mappedRecord.id, store.leave_records.length - 1);
      }
      stats.nghi_phep.syncedToLocal++;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ nghi_phep:", err);
  }

  // -------------------------------------------------------------
  // F. BẢNG TẠM ỨNG LƯƠNG (tam_ung_luong)
  // -------------------------------------------------------------
  try {
    if (!store.advances) store.advances = [];
    const sqlAdvRes = await pool.request().query("SELECT * FROM tam_ung_luong");
    const sqlAdvs = (sqlAdvRes.recordset || []) as Record<string, unknown>[];
    stats.tam_ung_luong.inSql = sqlAdvs.length;
    stats.tam_ung_luong.inLocal = store.advances.length;

    if (sqlAdvs.length === 0) {
      for (const a of store.advances) {
        await syncSingleAdvanceToSql(a);
        stats.tam_ung_luong.syncedToSql++;
      }
    } else {
      store.advances = sqlAdvs.map((a) => {
        let parsedAudit: SalaryAdvanceRequest["audit_logs"] = undefined;
        if (typeof a.audit_logs === "string" && a.audit_logs.trim()) {
          try {
            const p = JSON.parse(a.audit_logs);
            if (Array.isArray(p)) parsedAudit = p;
          } catch {}
        }
        return {
          id: String(a.id),
          employee_id: String(a.employee_id || ""),
          employee_code: String(a.employee_code || ""),
          employee_name: String(a.employee_name || ""),
          department: String(a.department || ""),
          position: a.position ? String(a.position) : undefined,
          role: a.role ? String(a.role) : undefined,
          month: String(a.month || ""),
          accrued_days: Number(a.accrued_days) || 0,
          accrued_salary: Number(a.accrued_salary) || 0,
          max_advance_limit: Number(a.max_advance_limit) || 0,
          advance_amount: Number(a.advance_amount) || 0,
          approved_amount: a.approved_amount !== null && a.approved_amount !== undefined ? Number(a.approved_amount) : undefined,
          net_disbursed_amount: a.net_disbursed_amount !== null && a.net_disbursed_amount !== undefined ? Number(a.net_disbursed_amount) : undefined,
          fee_amount: Number(a.fee_amount) || 0,
          fee_payer: (a.fee_payer as SalaryAdvanceRequest["fee_payer"]) || "company",
          reason: String(a.reason || ""),
          status: (a.status as SalaryAdvanceRequest["status"]) || "pending",
          bank_name: a.bank_name ? String(a.bank_name) : undefined,
          bank_account_number: a.bank_account_number ? String(a.bank_account_number) : undefined,
          bank_account_name: a.bank_account_name ? String(a.bank_account_name) : undefined,
          payout_method: (a.payout_method as SalaryAdvanceRequest["payout_method"]) || "bank_transfer",
          recovery_period: (a.recovery_period as SalaryAdvanceRequest["recovery_period"]) || "current_month",
          approved_by: a.approved_by ? String(a.approved_by) : undefined,
          reviewed_at: a.reviewed_at ? String(a.reviewed_at) : undefined,
          transaction_code: a.transaction_code ? String(a.transaction_code) : undefined,
          notes: a.notes ? String(a.notes) : undefined,
          audit_logs: parsedAudit,
          created_at: a.created_at ? new Date(a.created_at as string).toISOString() : new Date().toISOString(),
        };
      });
      stats.tam_ung_luong.syncedToLocal = sqlAdvs.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ tam_ung_luong:", err);
  }

  // -------------------------------------------------------------
  // G. BẢNG BẢNG LƯƠNG (bang_luong)
  // -------------------------------------------------------------
  try {
    const sqlPayrollRes = await pool.request().query("SELECT COUNT(*) AS total FROM bang_luong");
    stats.bang_luong.inSql = Number(sqlPayrollRes.recordset?.[0]?.total) || 0;
    stats.bang_luong.inLocal = stats.bang_luong.inSql;
  } catch (err) {
    console.warn("Lỗi kiểm tra bang_luong:", err);
  }

  // -------------------------------------------------------------
  // H. BẢNG THÔNG BÁO (thong_bao)
  // -------------------------------------------------------------
  try {
    const sqlAnnRes = await pool.request().query("SELECT * FROM thong_bao");
    const sqlAnns = (sqlAnnRes.recordset || []) as Record<string, unknown>[];
    const announcements = (store.announcements || []) as CompanyAnnouncement[];
    stats.thong_bao.inSql = sqlAnns.length;
    stats.thong_bao.inLocal = announcements.length;

    if (sqlAnns.length === 0) {
      for (const a of announcements) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), a.id);
        req.input("title", sql.NVarChar(255), a.title);
        req.input("category", sql.NVarChar(50), a.category);
        req.input("content", sql.NVarChar(sql.MAX), a.content);
        req.input("priority", sql.NVarChar(50), a.priority);
        req.input("author", sql.NVarChar(255), a.author);
        req.input("author_role", sql.NVarChar(100), a.author_role || null);
        req.input("target_department", sql.NVarChar(100), a.target_department || "ALL");
        req.input("document_number", sql.NVarChar(100), a.document_number || null);
        req.input("attachment_url", sql.NVarChar(500), a.attachment_url || null);
        req.input("is_pinned", sql.Bit, a.is_pinned ? 1 : 0);

        await req.query(`
          INSERT INTO thong_bao (
            id, title, category, content, priority, author, author_role,
            target_department, document_number, attachment_url, is_pinned, created_at, updated_at
          ) VALUES (
            @id, @title, @category, @content, @priority, @author, @author_role,
            @target_department, @document_number, @attachment_url, @is_pinned, SYSDATETIME(), SYSDATETIME()
          );
        `);
        stats.thong_bao.syncedToSql++;
      }
    } else {
      store.announcements = sqlAnns.map((a) => ({
        id: String(a.id),
        title: String(a.title || ""),
        category: (a.category as CompanyAnnouncement["category"]) || "GENERAL",
        content: String(a.content || ""),
        priority: (a.priority as CompanyAnnouncement["priority"]) || "NORMAL",
        author: String(a.author || "Ban Quản Trị"),
        author_role: String(a.author_role || "SUPER_ADMIN"),
        target_department: a.target_department ? String(a.target_department) : "ALL",
        document_number: a.document_number ? String(a.document_number) : undefined,
        attachment_url: a.attachment_url ? String(a.attachment_url) : undefined,
        is_pinned: Boolean(a.is_pinned),
        created_at: a.created_at ? new Date(a.created_at as string).toISOString() : new Date().toISOString(),
        updated_at: a.updated_at ? new Date(a.updated_at as string).toISOString() : new Date().toISOString(),
      }));
      stats.thong_bao.syncedToLocal = sqlAnns.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ thong_bao:", err);
  }

  // -------------------------------------------------------------
  // I. BẢNG NGƯỜI PHỤ THUỘC (nguoi_phu_thuoc)
  // -------------------------------------------------------------
  try {
    const sqlDepRes = await pool.request().query("SELECT * FROM nguoi_phu_thuoc");
    const sqlDeps = (sqlDepRes.recordset || []) as Record<string, unknown>[];
    const dependents = (store.dependents || []) as DependentItem[];
    stats.nguoi_phu_thuoc.inSql = sqlDeps.length;
    stats.nguoi_phu_thuoc.inLocal = dependents.length;

    if (sqlDeps.length === 0) {
      for (const d of dependents) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), d.id);
        req.input("user_id", sql.NVarChar(100), d.employeeCode || "");
        req.input("employee_code", sql.NVarChar(50), d.employeeCode || "");
        req.input("employee_name", sql.NVarChar(255), d.employeeName || "");
        req.input("department", sql.NVarChar(100), d.department || "");
        req.input("dependent_name", sql.NVarChar(255), d.dependentName || "");
        req.input("full_name", sql.NVarChar(255), d.dependentName || "");
        req.input("relationship", sql.NVarChar(100), d.relationship || "");
        req.input("birth_date", sql.NVarChar(50), d.birthDate || "");
        req.input("tax_code", sql.NVarChar(100), d.taxCode || null);
        req.input("id_card_number", sql.NVarChar(100), d.idNumber || null);
        req.input("start_date", sql.NVarChar(50), d.startDate || "2026-01-01");
        req.input("status", sql.NVarChar(50), d.status || "ACTIVE");
        req.input("documents_status", sql.NVarChar(50), d.documentsStatus || "VERIFIED");
        req.input("notes", sql.NVarChar(sql.MAX), d.notes || null);
        req.input("attached_file_name", sql.NVarChar(255), d.attachedFileName || null);
        req.input("attached_file_size", sql.NVarChar(50), d.attachedFileSize || null);
        req.input("deduction_amount", sql.Decimal(18, 2), 4400000);

        await req.query(`
          INSERT INTO nguoi_phu_thuoc (
            id, user_id, employee_code, employee_name, department,
            dependent_name, full_name, relationship, birth_date, tax_code, id_card_number,
            start_date, status, documents_status, notes, attached_file_name,
            attached_file_size, deduction_amount, created_at, updated_at
          ) VALUES (
            @id, @user_id, @employee_code, @employee_name, @department,
            @dependent_name, @full_name, @relationship, @birth_date, @tax_code, @id_card_number,
            @start_date, @status, @documents_status, @notes, @attached_file_name,
            @attached_file_size, @deduction_amount, SYSDATETIME(), SYSDATETIME()
          );
        `);
        stats.nguoi_phu_thuoc.syncedToSql++;
      }
    } else {
      store.dependents = sqlDeps.map((row) => ({
        id: String(row.id),
        employeeCode: String(row.employee_code || ""),
        employeeName: String(row.employee_name || ""),
        department: String(row.department || ""),
        dependentName: String(row.dependent_name || row.full_name || ""),
        relationship: (row.relationship as DependentItem["relationship"]) || "Khác",
        idNumber: String(row.id_card_number || ""),
        taxCode: row.tax_code ? String(row.tax_code) : undefined,
        birthDate: String(row.birth_date || "2015-01-01"),
        startDate: String(row.start_date || "2026-01-01"),
        status: (row.status as DependentItem["status"]) || "ACTIVE",
        documentsStatus: (row.documents_status as DependentItem["documentsStatus"]) || "VERIFIED",
        notes: row.notes ? String(row.notes) : undefined,
        attachedFileName: row.attached_file_name ? String(row.attached_file_name) : undefined,
        attachedFileSize: row.attached_file_size ? String(row.attached_file_size) : undefined,
      }));
      stats.nguoi_phu_thuoc.syncedToLocal = sqlDeps.length;
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ nguoi_phu_thuoc:", err);
  }

  // Lưu file dữ liệu cục bộ đã được cập nhật
  saveDataFile(store);

  return {
    success: true,
    message: "Đồng bộ 2 chiều Dự án ⇄ SQL Server 2019 Local hoàn tất thành công!",
    timestamp: new Date().toISOString(),
    stats,
  };
}

/**
 * 4. TỰ ĐỘNG KHỞI TẠO & ĐỒNG BỘ CHẤM CÔNG CHO TẤT CẢ NHÂN VIÊN VÀO NGÀY HÔM NAY (2026-11-02)
 */
export async function seedTodayAttendanceForAllEmployees(dateStr = "2026-11-02") {
  const store = ensureDataFile();
  const pool = await getSqlPool();

  const activeEmployees = store.employees.filter((emp) => {
    const roleUpper = String(emp.role || "").toUpperCase();
    return roleUpper !== "SUPER_ADMIN" && emp.username !== "admin" && emp.employee_code !== "ADMIN01";
  });

  const checkInTimes: Record<string, string> = {
    TP001: "07:25:12",
    NV001: "07:32:45",
    NV002: "07:40:18",
    NV003: "07:45:00",
    NV004: "07:30:00",
    NV005: "07:48:22",
    NV006: "07:51:30",
    NV007: "07:55:10",
    KT001: "07:28:40",
  };

  const addedAttendance: AttendanceRecord[] = [];
  const addedPunches: RawPunchLog[] = [];

  for (const emp of activeEmployees) {
    const existingAtt = store.attendance.find((a) => a.employee_id === emp.id && a.date === dateStr);
    const inTime = checkInTimes[emp.employee_code || ""] || "07:45:00";

    if (!existingAtt) {
      const newAttId = `att-${emp.id}-${dateStr}`;
      const newAtt: AttendanceRecord = {
        id: newAttId,
        employee_id: emp.id,
        employee_code: emp.employee_code || "NV",
        employee_name: emp.full_name,
        department: emp.department || "Phòng Kỹ Thuật",
        date: dateStr,
        check_in_time: inTime,
        check_out_time: null, // Đang trong giờ làm việc ca sáng
        status: "on_time",
        work_hours: 4.0,
        work_day: 0.5,
        ot_hours: 0,
        shift_code: "HC",
        leave_type: null,
        is_paid_leave: false,
        late_minutes: 0,
        early_minutes: 0,
        note: "Chấm công vào ca sáng (Mã QR Kiosk)",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      store.attendance.push(newAtt);
      addedAttendance.push(newAtt);
      await syncSingleAttendanceToSql(newAtt);
    }

    // Kiểm tra xem đã có lượt quẹt thẻ chưa
    const existingPunch = (store.raw_punch_logs || []).find((p) => p.employee_id === emp.id && p.date === dateStr);
    if (!existingPunch) {
      const punchId = `raw-${Date.now()}-${emp.employee_code}-in`;
      const newPunch: RawPunchLog = {
        id: punchId,
        employee_id: emp.id,
        employee_code: emp.employee_code || "NV",
        employee_name: emp.full_name,
        department: emp.department || "Phòng Kỹ Thuật",
        date: dateStr,
        time: inTime,
        device: "QR Chấm Công",
        machine_status: "Vào",
        verify_type: "Mã QR Động",
        source: "machine",
        note: "Quét mã QR điểm danh vào ca",
        timestamp: toVnIsoTimestamp(dateStr, inTime),
        created_at: new Date().toISOString(),
      };

      if (!store.raw_punch_logs) store.raw_punch_logs = [];
      store.raw_punch_logs.push(newPunch);
      addedPunches.push(newPunch);
      await syncSinglePunchLogToSql(newPunch);
    }
  }

  saveDataFile(store);

  return {
    success: true,
    date: dateStr,
    addedAttendanceCount: addedAttendance.length,
    addedPunchesCount: addedPunches.length,
    totalEmployeesToday: activeEmployees.length,
  };
}

let _attendanceSchemaEnsured = false;

/**
 * 4. ĐẢM BẢO SCHEMA & INDEX CHO MODULE CHẤM CÔNG (Khóa kỳ công, Audit Log, Ngày lễ, Cột ca làm việc, Index hiệu năng)
 */
export async function ensureAttendanceSchemaInSql(pool?: sql.ConnectionPool): Promise<void> {
  if (_attendanceSchemaEnsured) return;
  const activePool = pool || (await getSqlPool());
  await activePool.request().query(`
    IF OBJECT_ID('dbo.ky_cham_cong_khoa', 'U') IS NULL
    CREATE TABLE dbo.ky_cham_cong_khoa (
      month_key NVARCHAR(20) NOT NULL PRIMARY KEY,
      is_locked BIT NOT NULL DEFAULT 1,
      locked_by NVARCHAR(255) NULL,
      locked_role NVARCHAR(50) NULL,
      reason NVARCHAR(MAX) NULL,
      locked_at DATETIME2 NULL,
      unlocked_at DATETIME2 NULL,
      updated_at DATETIME2 DEFAULT GETDATE()
    );

    IF OBJECT_ID('dbo.nhat_ky_kiem_toan_cham_cong', 'U') IS NULL
    CREATE TABLE dbo.nhat_ky_kiem_toan_cham_cong (
      id NVARCHAR(100) NOT NULL PRIMARY KEY,
      action NVARCHAR(50) NOT NULL,
      month_key NVARCHAR(20) NULL,
      target_id NVARCHAR(100) NULL,
      performed_by NVARCHAR(255) NULL,
      role NVARCHAR(50) NULL,
      reason NVARCHAR(MAX) NULL,
      details NVARCHAR(MAX) NULL,
      created_at DATETIME2 DEFAULT GETDATE()
    );

    IF OBJECT_ID('dbo.ngay_le_cong_ty', 'U') IS NULL
    CREATE TABLE dbo.ngay_le_cong_ty (
      id NVARCHAR(100) NOT NULL PRIMARY KEY,
      date NVARCHAR(20) NOT NULL,
      name NVARCHAR(255) NOT NULL,
      work_coefficient DECIMAL(5, 2) NOT NULL DEFAULT 3.0,
      is_paid BIT NOT NULL DEFAULT 1,
      note NVARCHAR(MAX) NULL,
      created_at DATETIME2 DEFAULT GETDATE()
    );

    IF OBJECT_ID('dbo.ca_lam_viec', 'U') IS NOT NULL
    BEGIN
      IF COL_LENGTH('dbo.ca_lam_viec', 'break_total_minutes') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD break_total_minutes INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'allow_late_minutes') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD allow_late_minutes INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'allow_early_minutes') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD allow_early_minutes INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'ot_start_time_before_shift') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD ot_start_time_before_shift NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'ot_start_time_after_shift') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD ot_start_time_after_shift NVARCHAR(20) NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'min_ot_before_shift') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD min_ot_before_shift INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'min_ot_after_shift') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD min_ot_after_shift INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'attendance_unit_minutes') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD attendance_unit_minutes INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'ot_unit_minutes') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD ot_unit_minutes INT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'add_break_to_work_time') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD add_break_to_work_time BIT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'single_punch_counted') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD single_punch_counted BIT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'compensate_ot_to_work_time') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD compensate_ot_to_work_time BIT NULL;
      IF COL_LENGTH('dbo.ca_lam_viec', 'allow_out_no_deduction') IS NULL
        ALTER TABLE dbo.ca_lam_viec ADD allow_out_no_deduction BIT NULL;
    END

    IF OBJECT_ID('dbo.nhat_ky_quet_the', 'U') IS NOT NULL
    BEGIN
      IF COL_LENGTH('dbo.nhat_ky_quet_the', 'attendance_code') IS NULL
        ALTER TABLE dbo.nhat_ky_quet_the ADD attendance_code NVARCHAR(50) NULL;
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nhat_ky_quet_the_emp_date' AND object_id = OBJECT_ID('dbo.nhat_ky_quet_the'))
        CREATE INDEX IX_nhat_ky_quet_the_emp_date ON dbo.nhat_ky_quet_the (employee_id, date);
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nhat_ky_quet_the_code_date' AND object_id = OBJECT_ID('dbo.nhat_ky_quet_the'))
        CREATE INDEX IX_nhat_ky_quet_the_code_date ON dbo.nhat_ky_quet_the (employee_code, date);
    END

    IF OBJECT_ID('dbo.cham_cong', 'U') IS NOT NULL
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_cham_cong_emp_date' AND object_id = OBJECT_ID('dbo.cham_cong'))
        CREATE INDEX IX_cham_cong_emp_date ON dbo.cham_cong (employee_id, date);
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_cham_cong_code_date' AND object_id = OBJECT_ID('dbo.cham_cong'))
        CREATE INDEX IX_cham_cong_code_date ON dbo.cham_cong (employee_code, date);
    END

    IF OBJECT_ID('dbo.nghi_phep', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.nghi_phep (
        id NVARCHAR(100) NOT NULL PRIMARY KEY,
        employee_id NVARCHAR(100) NULL,
        employee_code NVARCHAR(50) NULL,
        employee_name NVARCHAR(255) NULL,
        department NVARCHAR(100) NULL,
        from_date NVARCHAR(50) NULL,
        to_date NVARCHAR(50) NULL,
        leave_type NVARCHAR(50) NULL,
        leave_type_name NVARCHAR(255) NULL,
        session NVARCHAR(50) DEFAULT N'Cả ngày',
        days_count DECIMAL(5, 2) DEFAULT 1.0,
        is_paid_leave BIT DEFAULT 1,
        status NVARCHAR(50) DEFAULT 'approved',
        reason NVARCHAR(MAX) NULL,
        approved_by NVARCHAR(255) NULL,
        is_deleted BIT DEFAULT 0,
        created_at DATETIME2 DEFAULT GETDATE(),
        updated_at DATETIME2 DEFAULT GETDATE()
      );
    END
    ELSE
    BEGIN
      IF COL_LENGTH('dbo.nghi_phep', 'days_count') IS NULL
        ALTER TABLE dbo.nghi_phep ADD days_count DECIMAL(10, 2) DEFAULT 1.0;
      IF COL_LENGTH('dbo.nghi_phep', 'is_deleted') IS NULL
        ALTER TABLE dbo.nghi_phep ADD is_deleted BIT DEFAULT 0;
      IF COL_LENGTH('dbo.nghi_phep', 'updated_at') IS NULL
        ALTER TABLE dbo.nghi_phep ADD updated_at DATETIME2 DEFAULT GETDATE();
    END

    IF OBJECT_ID('dbo.nghi_phep', 'U') IS NOT NULL
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nghi_phep_emp_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_nghi_phep_emp_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        CREATE INDEX IX_nghi_phep_emp_dates ON dbo.nghi_phep (employee_id, from_date, to_date);
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nghi_phep_code_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_nghi_phep_code_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        CREATE INDEX IX_nghi_phep_code_dates ON dbo.nghi_phep (employee_code, from_date, to_date);
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_nghi_phep_status_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_nghi_phep_status_dates' AND object_id = OBJECT_ID('dbo.nghi_phep'))
        CREATE INDEX IX_nghi_phep_status_dates ON dbo.nghi_phep (status, from_date, to_date);
    END

    IF OBJECT_ID('dbo.giai_trinh_cham_cong', 'U') IS NOT NULL
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_giai_trinh_emp_date' AND object_id = OBJECT_ID('dbo.giai_trinh_cham_cong'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_giai_trinh_emp_date' AND object_id = OBJECT_ID('dbo.giai_trinh_cham_cong'))
        CREATE INDEX IX_giai_trinh_emp_date ON dbo.giai_trinh_cham_cong (employee_id, date);
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_giai_trinh_status_date' AND object_id = OBJECT_ID('dbo.giai_trinh_cham_cong'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_giai_trinh_status_date' AND object_id = OBJECT_ID('dbo.giai_trinh_cham_cong'))
        CREATE INDEX IX_giai_trinh_status_date ON dbo.giai_trinh_cham_cong (status, date);
    END

    IF OBJECT_ID('dbo.ca_bo_sung_nhan_vien', 'U') IS NULL
    BEGIN
      CREATE TABLE dbo.ca_bo_sung_nhan_vien (
        id NVARCHAR(120) NOT NULL PRIMARY KEY,
        employee_id NVARCHAR(100) NOT NULL,
        employee_code NVARCHAR(50) NULL,
        employee_name NVARCHAR(255) NULL,
        date NVARCHAR(20) NOT NULL,
        start_time NVARCHAR(20) NOT NULL,
        end_time NVARCHAR(20) NOT NULL,
        shift_code NVARCHAR(20) NOT NULL DEFAULT 'CBS',
        shift_name NVARCHAR(100) NOT NULL DEFAULT N'Ca bổ sung',
        note NVARCHAR(MAX) NULL,
        created_by NVARCHAR(150) NULL,
        updated_at DATETIME2 DEFAULT SYSDATETIME()
      );
    END

    IF OBJECT_ID('dbo.ca_bo_sung_nhan_vien', 'U') IS NOT NULL
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_ca_bo_sung_emp_date' AND object_id = OBJECT_ID('dbo.ca_bo_sung_nhan_vien'))
        AND NOT EXISTS (SELECT 1 FROM sys.stats WHERE name = 'IX_ca_bo_sung_emp_date' AND object_id = OBJECT_ID('dbo.ca_bo_sung_nhan_vien'))
        CREATE INDEX IX_ca_bo_sung_emp_date ON dbo.ca_bo_sung_nhan_vien (employee_id, date);
    END
  `);
  _attendanceSchemaEnsured = true;
}

const MONTH_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function formatPeriodDisplayLabel(key: string, targetId?: string | null): string {
  const tid = (targetId || "").trim();
  if (tid.includes("..")) {
    const [dFrom, dTo] = tid.split("..");
    if (DATE_KEY_REGEX.test(dFrom || "") && DATE_KEY_REGEX.test(dTo || "")) {
      const [y1, m1, dd1] = dFrom.split("-");
      const [y2, m2, dd2] = dTo.split("-");
      return `Ngày ${dd1}/${m1}/${y1} → ${dd2}/${m2}/${y2}`;
    }
  }
  const target = DATE_KEY_REGEX.test(tid) ? tid : key;
  if (DATE_KEY_REGEX.test(target)) {
    const [yy, mm, dd] = target.split("-");
    return `Ngày ${dd}/${mm}/${yy}`;
  }
  if (MONTH_KEY_REGEX.test(target)) {
    const [yy, mm] = target.split("-");
    return `Tháng ${mm}/${yy}`;
  }
  return target;
}

export async function isPeriodLockedInSql(dateOrMonthKey: string): Promise<{
  locked: boolean;
  reason?: string;
  source?: "ATTENDANCE" | "PAYROLL";
}> {
  const raw = (dateOrMonthKey || "").trim();
  const isFullDate = DATE_KEY_REGEX.test(raw);
  const m = raw.slice(0, 7);
  if (!MONTH_KEY_REGEX.test(m)) {
    return { locked: false };
  }
  if (isSqlServerConfigured()) {
    try {
      const pool = await getSqlPool();
      await ensureAttendanceSchemaInSql(pool);

      const attReq = pool.request();
      attReq.input("monthKey", sql.NVarChar(20), m);
      if (isFullDate) {
        attReq.input("dateKey", sql.NVarChar(20), raw);
      }
      const attRes = await attReq.query(
        isFullDate
          ? `
            SELECT TOP 1 month_key, is_locked, reason
            FROM dbo.ky_cham_cong_khoa
            WHERE month_key IN (@dateKey, @monthKey) AND is_locked = 1
            ORDER BY LEN(month_key) DESC;
          `
          : `
            SELECT TOP 1 month_key, is_locked, reason
            FROM dbo.ky_cham_cong_khoa
            WHERE month_key = @monthKey AND is_locked = 1;
          `
      );
      const attRow = attRes.recordset?.[0] as { month_key?: string; is_locked?: boolean; reason?: string } | undefined;
      if (attRow?.is_locked) {
        const matchedKey = String(attRow.month_key || (isFullDate ? raw : m));
        const defaultMsg = DATE_KEY_REGEX.test(matchedKey)
          ? `Ngày chấm công ${formatPeriodDisplayLabel(matchedKey)} đã được chốt & khóa kiểm toán.`
          : `Kỳ chấm công tháng ${m} đã được khóa chốt kiểm toán.`;
        return {
          locked: true,
          source: "ATTENDANCE",
          reason: attRow.reason || defaultMsg,
        };
      }

      const payReq = pool.request();
      payReq.input("monthKey", sql.NVarChar(50), m);
      const payRes = await payReq.query(`
        SELECT TOP 1 status
        FROM dbo.bang_luong
        WHERE month = @monthKey AND status IN ('LOCKED', 'PAID');
      `);
      const payRow = payRes.recordset?.[0] as { status?: string } | undefined;
      if (payRow?.status) {
        return {
          locked: true,
          source: "PAYROLL",
          reason: `Bảng lương tháng ${m} đang ở trạng thái ${payRow.status}. Cần mở khóa kỳ trước khi sửa dữ liệu chấm công.`,
        };
      }
      return { locked: false };
    } catch (err) {
      console.warn("Lỗi kiểm tra khóa kỳ chấm công trong SQL Server, kiểm tra fallback JSON:", err);
    }
  }

  // Fallback local JSON store (khi offline hoặc SQL chưa kết nối)
  const store = ensureDataFile();
  const lockedRow = (store.locked_periods || []).find(
    (lp) => lp.is_locked && (lp.month_key === m || (isFullDate && lp.month_key === raw))
  );
  if (lockedRow) {
    return {
      locked: true,
      source: "ATTENDANCE",
      reason:
        lockedRow.reason ||
        (DATE_KEY_REGEX.test(lockedRow.month_key)
          ? `Ngày chấm công ${formatPeriodDisplayLabel(lockedRow.month_key)} đã được chốt & khóa kiểm toán.`
          : `Kỳ chấm công tháng ${m} đã được khóa chốt kiểm toán.`),
    };
  }
  return { locked: false };
}

export async function isDateRangeLockedInSql(
  fromDate: string,
  toDate: string
): Promise<{
  locked: boolean;
  reason?: string;
  source?: "ATTENDANCE" | "PAYROLL";
}> {
  const start = (fromDate || "").trim().slice(0, 10);
  const end = (toDate || start).trim().slice(0, 10);
  if (!DATE_KEY_REGEX.test(start) || !DATE_KEY_REGEX.test(end)) {
    return isPeriodLockedInSql((start || end).slice(0, 7));
  }
  const [minDate, maxDate] = start <= end ? [start, end] : [end, start];
  const startMonth = minDate.slice(0, 7);
  const endMonth = maxDate.slice(0, 7);
  const months: string[] = [];
  let [y, m] = startMonth.split("-").map(Number);
  const [ey, em] = endMonth.split("-").map(Number);
  while (y < ey || (y === ey && m <= em)) {
    months.push(`${y}-${String(m).padStart(2, "0")}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (months.length > 24) break;
  }

  for (const monthKey of months) {
    const mLock = await isPeriodLockedInSql(monthKey);
    if (mLock.locked) return mLock;
  }

  if (isSqlServerConfigured()) {
    try {
      const pool = await getSqlPool();
      await ensureAttendanceSchemaInSql(pool);
      const dayReq = pool.request();
      dayReq.input("minDate", sql.NVarChar(20), minDate);
      dayReq.input("maxDate", sql.NVarChar(20), maxDate);
      const dayRes = await dayReq.query(`
        SELECT TOP 1 month_key, reason
        FROM dbo.ky_cham_cong_khoa
        WHERE is_locked = 1 AND LEN(month_key) = 10 AND month_key >= @minDate AND month_key <= @maxDate
        ORDER BY month_key ASC;
      `);
      const dayRow = dayRes.recordset?.[0] as { month_key?: string; reason?: string } | undefined;
      if (dayRow?.month_key) {
        return {
          locked: true,
          source: "ATTENDANCE",
          reason: dayRow.reason || `Ngày chấm công ${formatPeriodDisplayLabel(dayRow.month_key)} đã được chốt & khóa kiểm toán.`,
        };
      }
      return { locked: false };
    } catch (err) {
      console.warn("Lỗi kiểm tra khóa khoảng ngày chấm công trong SQL Server:", err);
    }
  }

  const store = ensureDataFile();
  const lockedDay = (store.locked_periods || []).find(
    (lp) => lp.is_locked && DATE_KEY_REGEX.test(lp.month_key) && lp.month_key >= minDate && lp.month_key <= maxDate
  );
  if (lockedDay) {
    return {
      locked: true,
      source: "ATTENDANCE",
      reason: lockedDay.reason || `Ngày chấm công ${formatPeriodDisplayLabel(lockedDay.month_key)} đã được chốt & khóa kiểm toán.`,
    };
  }
  return { locked: false };
}

export async function saveAttendanceAuditLogInSql(params: {
  action: string;
  month?: string;
  targetId?: string;
  actorName: string;
  actorRole: string;
  reason?: string;
  details?: string;
}): Promise<void> {
  const safeAction = String(params.action || "UNKNOWN").slice(0, 50);
  const safeMonth = params.month ? String(params.month).slice(0, 20) : null;
  const safeTargetId = params.targetId ? String(params.targetId).slice(0, 100) : null;
  const safeActor = String(params.actorName || "System").slice(0, 255);
  const safeRole = String(params.actorRole || "ADMIN").slice(0, 50);
  const safeReason = params.reason !== undefined && params.reason !== null ? String(params.reason) : null;
  const safeDetails = params.details !== undefined && params.details !== null ? String(params.details) : null;
  const audId = `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

  const store = ensureDataFile();
  const prevLogs = Array.isArray(store.attendance_audit_logs) ? store.attendance_audit_logs : [];
  store.attendance_audit_logs = [
    {
      id: audId,
      action: safeAction,
      month_key: safeMonth,
      target_id: safeTargetId,
      performed_by: safeActor,
      role: safeRole,
      reason: safeReason,
      details: safeDetails,
      created_at: new Date().toISOString(),
    },
    ...prevLogs,
  ].slice(0, 200);
  saveDataFile(store);

  if (!isSqlServerConfigured()) return;
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);

    const req = pool.request();
    req.input("id", sql.NVarChar(100), audId);
    req.input("action", sql.NVarChar(50), safeAction);
    req.input("month_key", sql.NVarChar(20), safeMonth);
    req.input("target_id", sql.NVarChar(100), safeTargetId);
    req.input("performed_by", sql.NVarChar(255), safeActor);
    req.input("role", sql.NVarChar(50), safeRole);
    req.input("reason", sql.NVarChar(sql.MAX), safeReason);
    req.input("details", sql.NVarChar(sql.MAX), safeDetails);
    await req.query(`
      INSERT INTO dbo.nhat_ky_kiem_toan_cham_cong (id, action, month_key, target_id, performed_by, role, reason, details, created_at)
      VALUES (@id, @action, @month_key, @target_id, @performed_by, @role, @reason, @details, GETDATE());
    `);
  } catch (err) {
    console.warn("Lỗi ghi nhật ký kiểm toán chấm công:", err);
  }
}

export async function lockOrUnlockAttendancePeriodInSql(params: {
  action: "LOCK" | "UNLOCK";
  scope?: "month" | "day";
  month?: string;
  dates?: string[];
  actorName: string;
  actorRole: string;
  reason: string;
}): Promise<{ success: boolean; error?: string }> {
  const scope = params.scope || (params.dates && params.dates.length > 0 ? "day" : "month");
  const targetKeys =
    scope === "day"
      ? Array.from(new Set((params.dates || []).filter((d) => DATE_KEY_REGEX.test(d)))).sort()
      : params.month && MONTH_KEY_REGEX.test(params.month)
      ? [params.month]
      : [];

  if (targetKeys.length === 0) {
    return { success: false, error: "Không có ngày hoặc tháng hợp lệ để chốt/mở khóa." };
  }

  const auditAction =
    scope === "day"
      ? params.action === "LOCK"
        ? "LOCK_DAY"
        : "UNLOCK_DAY"
      : params.action === "LOCK"
      ? "LOCK_PERIOD"
      : "UNLOCK_PERIOD";
  const auditMonthKey =
    scope === "day"
      ? targetKeys.length === 1
        ? targetKeys[0]
        : targetKeys[0].slice(0, 7)
      : targetKeys[0];
  const auditTargetId =
    targetKeys.length > 1 ? `${targetKeys[0]}..${targetKeys[targetKeys.length - 1]}` : targetKeys[0];

  // Cập nhật JSON fallback bền vững trước
  const store = ensureDataFile();
  const lockedList = Array.isArray(store.locked_periods) ? [...store.locked_periods] : [];
  const nowIso = new Date().toISOString();
  for (const key of targetKeys) {
    const idx = lockedList.findIndex((x) => x.month_key === key);
    const updatedRow = {
      month_key: key,
      is_locked: params.action === "LOCK",
      locked_by: params.actorName.slice(0, 255),
      locked_role: params.actorRole.slice(0, 50),
      reason: params.reason,
      locked_at: params.action === "LOCK" ? nowIso : idx >= 0 ? lockedList[idx].locked_at : undefined,
      unlocked_at: params.action === "UNLOCK" ? nowIso : idx >= 0 ? lockedList[idx].unlocked_at : undefined,
    };
    if (idx >= 0) lockedList[idx] = updatedRow;
    else lockedList.push(updatedRow);
  }
  store.locked_periods = lockedList;
  const prevLogs = Array.isArray(store.attendance_audit_logs) ? store.attendance_audit_logs : [];
  store.attendance_audit_logs = [
    {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      action: auditAction,
      month_key: auditMonthKey,
      target_id: auditTargetId,
      performed_by: params.actorName.slice(0, 255),
      role: params.actorRole.slice(0, 50),
      reason: params.reason,
      details: scope === "day" ? JSON.stringify({ scope: "day", dates: targetKeys }) : null,
      created_at: nowIso,
    },
    ...prevLogs,
  ].slice(0, 200);
  saveDataFile(store);

  if (!isSqlServerConfigured()) {
    return { success: true };
  }

  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);

    const tx = new sql.Transaction(pool);
    await tx.begin();
    try {
      for (const key of targetKeys) {
        const req = new sql.Request(tx);
        req.input("month_key", sql.NVarChar(20), key);
        req.input("is_locked", sql.Bit, params.action === "LOCK" ? 1 : 0);
        req.input("actor", sql.NVarChar(255), params.actorName.slice(0, 255));
        req.input("role", sql.NVarChar(50), params.actorRole.slice(0, 50));
        req.input("reason", sql.NVarChar(sql.MAX), params.reason);

        await req.query(`
          MERGE INTO dbo.ky_cham_cong_khoa WITH (HOLDLOCK) AS target
          USING (SELECT @month_key AS month_key) AS src
          ON target.month_key = src.month_key
          WHEN MATCHED THEN
            UPDATE SET
              is_locked = @is_locked,
              locked_by = @actor,
              locked_role = @role,
              reason = @reason,
              locked_at = CASE WHEN @is_locked = 1 THEN GETDATE() ELSE target.locked_at END,
              unlocked_at = CASE WHEN @is_locked = 0 THEN GETDATE() ELSE target.unlocked_at END,
              updated_at = GETDATE()
          WHEN NOT MATCHED THEN
            INSERT (month_key, is_locked, locked_by, locked_role, reason, locked_at, unlocked_at, updated_at)
            VALUES (
              @month_key,
              @is_locked,
              @actor,
              @role,
              @reason,
              CASE WHEN @is_locked = 1 THEN GETDATE() ELSE NULL END,
              CASE WHEN @is_locked = 0 THEN GETDATE() ELSE NULL END,
              GETDATE()
            );
        `);
      }

      const audReq = new sql.Request(tx);
      audReq.input("id", sql.NVarChar(100), `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      audReq.input("action", sql.NVarChar(50), auditAction);
      audReq.input("month_key", sql.NVarChar(20), auditMonthKey);
      audReq.input("target_id", sql.NVarChar(100), auditTargetId);
      audReq.input("performed_by", sql.NVarChar(255), params.actorName.slice(0, 255));
      audReq.input("role", sql.NVarChar(50), params.actorRole.slice(0, 50));
      audReq.input("reason", sql.NVarChar(sql.MAX), params.reason);
      audReq.input(
        "details",
        sql.NVarChar(sql.MAX),
        scope === "day" ? JSON.stringify({ scope: "day", dates: targetKeys }) : null
      );
      await audReq.query(`
        INSERT INTO dbo.nhat_ky_kiem_toan_cham_cong (id, action, month_key, target_id, performed_by, role, reason, details, created_at)
        VALUES (@id, @action, @month_key, @target_id, @performed_by, @role, @reason, @details, GETDATE());
      `);

      await tx.commit();
      return { success: true };
    } catch (txErr) {
      try {
        await tx.rollback();
      } catch {}
      throw txErr;
    }
  } catch (err) {
    console.warn("SQL lockOrUnlockAttendancePeriodInSql fallback to JSON:", err);
    return { success: true };
  }
}

export async function getLockedAttendancePeriodsFromSql(): Promise<{
  lockedMonths: string[];
  lockedDates: string[];
  auditLogs: Array<{
    id: string;
    action: string;
    monthKey: string;
    monthLabel: string;
    performedBy: string;
    role: string;
    reason: string;
    timestamp: string;
  }>;
}> {
  if (isSqlServerConfigured()) {
    try {
      const pool = await getSqlPool();
      await ensureAttendanceSchemaInSql(pool);
      const [lockRes, logRes] = await Promise.all([
        pool.request().query("SELECT month_key FROM dbo.ky_cham_cong_khoa WHERE is_locked = 1 ORDER BY month_key DESC"),
        pool.request().query("SELECT TOP 50 id, action, month_key, target_id, performed_by, role, reason, created_at FROM dbo.nhat_ky_kiem_toan_cham_cong ORDER BY created_at DESC"),
      ]);

      const allLockedKeys = (lockRes.recordset || []).map((r: { month_key: string }) => String(r.month_key));
      const lockedMonths = allLockedKeys.filter((k) => MONTH_KEY_REGEX.test(k));
      const lockedDates = allLockedKeys.filter((k) => DATE_KEY_REGEX.test(k));
      const auditLogs = (logRes.recordset || []).map((r: Record<string, unknown>) => {
        const mk = String(r.month_key || "");
        const tid = r.target_id ? String(r.target_id) : "";
        return {
          id: String(r.id),
          action: String(r.action || ""),
          monthKey: mk,
          monthLabel: formatPeriodDisplayLabel(mk, tid),
          performedBy: String(r.performed_by || "Admin"),
          role: String(r.role || "ADMIN"),
          reason: String(r.reason || ""),
          timestamp: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
        };
      });
      return { lockedMonths, lockedDates, auditLogs };
    } catch (err) {
      console.warn("Lỗi đọc kỳ chấm công khóa từ SQL Server, dùng fallback JSON:", err);
    }
  }

  const store = ensureDataFile();
  const lockedKeys = (store.locked_periods || []).filter((lp) => lp.is_locked).map((lp) => lp.month_key);
  return {
    lockedMonths: lockedKeys.filter((k) => MONTH_KEY_REGEX.test(k)),
    lockedDates: lockedKeys.filter((k) => DATE_KEY_REGEX.test(k)),
    auditLogs: (store.attendance_audit_logs || []).slice(0, 50).map((r) => ({
      id: r.id,
      action: r.action,
      monthKey: r.month_key || "",
      monthLabel: formatPeriodDisplayLabel(r.month_key || "", r.target_id || ""),
      performedBy: r.performed_by || "Admin",
      role: r.role || "ADMIN",
      reason: r.reason || "",
      timestamp: r.created_at || new Date().toISOString(),
    })),
  };
}

export interface CompanyHolidayRecord {
  id: string;
  date: string;
  name: string;
  workCoefficient: number;
  isPaid: boolean;
  note?: string;
}

export async function getCompanyHolidaysFromSql(): Promise<CompanyHolidayRecord[]> {
  if (isSqlServerConfigured()) {
    try {
      const pool = await getSqlPool();
      await ensureAttendanceSchemaInSql(pool);
      const res = await pool.request().query("SELECT id, date, name, work_coefficient, is_paid, note FROM dbo.ngay_le_cong_ty ORDER BY date ASC");
      return (res.recordset || []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        date: String(r.date || ""),
        name: String(r.name || ""),
        workCoefficient: Number(r.work_coefficient) || 3.0,
        isPaid: r.is_paid !== false && r.is_paid !== 0,
        note: r.note ? String(r.note) : undefined,
      }));
    } catch (err) {
      console.warn("Lỗi đọc ngày lễ từ SQL Server, dùng fallback JSON:", err);
    }
  }
  const store = ensureDataFile();
  return [...(store.company_holidays || [])].sort((a, b) => a.date.localeCompare(b.date));
}

export async function saveCompanyHolidayToSql(holiday: CompanyHolidayRecord): Promise<boolean> {
  const store = ensureDataFile();
  const list = Array.isArray(store.company_holidays) ? [...store.company_holidays] : [];
  const idx = list.findIndex((h) => h.id === holiday.id);
  if (idx >= 0) list[idx] = holiday;
  else list.push(holiday);
  store.company_holidays = list;
  saveDataFile(store);

  if (!isSqlServerConfigured()) return true;
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    const req = pool.request();
    req.input("id", sql.NVarChar(100), holiday.id);
    req.input("date", sql.NVarChar(20), holiday.date);
    req.input("name", sql.NVarChar(255), holiday.name.slice(0, 255));
    req.input("work_coefficient", sql.Decimal(5, 2), holiday.workCoefficient ?? 3.0);
    req.input("is_paid", sql.Bit, holiday.isPaid ? 1 : 0);
    req.input("note", sql.NVarChar(sql.MAX), holiday.note || null);
    await req.query(`
      MERGE INTO dbo.ngay_le_cong_ty WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS src
      ON target.id = src.id
      WHEN MATCHED THEN
        UPDATE SET date = @date, name = @name, work_coefficient = @work_coefficient, is_paid = @is_paid, note = @note
      WHEN NOT MATCHED THEN
        INSERT (id, date, name, work_coefficient, is_paid, note, created_at)
        VALUES (@id, @date, @name, @work_coefficient, @is_paid, @note, GETDATE());
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi lưu ngày lễ sang SQL Server:", err);
    return true;
  }
}

export async function deleteCompanyHolidayFromSql(id: string): Promise<boolean> {
  const store = ensureDataFile();
  if (Array.isArray(store.company_holidays)) {
    store.company_holidays = store.company_holidays.filter((h) => h.id !== id);
    saveDataFile(store);
  }
  if (!isSqlServerConfigured()) return true;
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    await req.query("DELETE FROM dbo.ngay_le_cong_ty WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa ngày lễ trong SQL Server:", err);
    return true;
  }
}
