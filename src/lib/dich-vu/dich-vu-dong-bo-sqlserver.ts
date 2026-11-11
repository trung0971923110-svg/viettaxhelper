import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { CompanyAnnouncement } from "@/lib/dich-vu/dich-vu-thong-bao";
import { DependentItem } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { ensureDataFile, saveDataFile } from "./dich-vu-nhan-vien";
import {
  AttendanceRecord,
  RawPunchLog,
  LeaveRecord,
  CompanyEmployee,
  Department as CompanyDepartment,
  SalaryAdvanceRequest,
} from "@/types/cham-cong";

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
    req.input("department", sql.NVarChar(100), rec.department || null);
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
    req.input("source", sql.NVarChar(100), log.source || "qr_kiosk");
    req.input("note", sql.NVarChar(sql.MAX), log.note || null);
    req.input("timestamp", sql.NVarChar(100), log.timestamp || new Date().toISOString());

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

    req.input("id", sql.NVarChar(100), emp.id);
    req.input("username", sql.NVarChar(100), emp.username || null);
    req.input("password", sql.NVarChar(255), emp.password || "123456");
    req.input("full_name", sql.NVarChar(255), emp.full_name || null);
    req.input("employee_code", sql.NVarChar(50), emp.employee_code || null);
    req.input("email", sql.NVarChar(255), emp.email || null);
    req.input("phone", sql.NVarChar(50), emp.phone || emp.phoneNumber || (empRecord.phone as string) || null);
    req.input("role", sql.NVarChar(50), emp.role || "EMPLOYEE");
    req.input("department", sql.NVarChar(100), emp.department || null);
    req.input("position", sql.NVarChar(100), emp.position || null);
    req.input("base_salary", sql.Decimal(18, 2), emp.base_salary || 0);
    req.input(
      "permissions",
      sql.NVarChar(sql.MAX),
      JSON.stringify(emp.permissions || ["cham_cong", "xem_luong"])
    );
    req.input("status", sql.NVarChar(50), emp.status || "active");
    req.input("phone_number", sql.NVarChar(50), emp.phoneNumber || emp.phone || (empRecord.phone_number as string) || null);
    req.input("bank_name", sql.NVarChar(100), emp.bank_name || (empRecord.bankName as string) || null);
    req.input("bank_account_number", sql.NVarChar(100), emp.bank_account_number || (empRecord.bankAccountNumber as string) || null);
    req.input("bank_account_name", sql.NVarChar(255), emp.bank_account_name || (empRecord.bankAccountName as string) || null);
    req.input("email_notifications", sql.Bit, emp.email_notifications !== false ? 1 : 0);
    req.input("sms_notifications", sql.Bit, emp.sms_notifications ? 1 : 0);
    req.input("birth_date", sql.NVarChar(50), emp.birth_date || emp.birthDate || (empRecord.birthDate as string) || null);
    req.input("gender", sql.NVarChar(20), emp.gender || (empRecord.gender as string) || null);
    req.input("id_card", sql.NVarChar(50), emp.id_card || emp.idCard || (empRecord.idCard as string) || (empRecord.idCardNumber as string) || null);
    req.input("id_card_date", sql.NVarChar(50), emp.id_card_date || emp.idCardDate || (empRecord.idCardDate as string) || null);
    req.input("id_card_place", sql.NVarChar(255), emp.id_card_place || emp.idCardPlace || (empRecord.idCardPlace as string) || null);
    req.input("address", sql.NVarChar(500), emp.address || (empRecord.address as string) || null);
    req.input("hometown", sql.NVarChar(255), emp.hometown || (empRecord.hometown as string) || null);
    req.input("join_date", sql.NVarChar(50), emp.join_date || emp.joinDate || (empRecord.joinDate as string) || null);
    req.input("leave_date", sql.NVarChar(50), emp.leave_date || emp.leaveDate || (empRecord.leaveDate as string) || null);
    req.input("attendance_code", sql.NVarChar(50), emp.attendance_code || emp.attendanceCode || (empRecord.attendanceCode as string) || (empRecord.biometricId as string) || null);
    req.input("tax_code", sql.NVarChar(50), emp.tax_code || emp.taxCode || (empRecord.taxCode as string) || null);
    req.input("dependents_count", sql.Int, emp.dependents_count !== undefined && emp.dependents_count !== null ? Number(emp.dependents_count) : (emp.dependentsCount !== undefined && emp.dependentsCount !== null ? Number(emp.dependentsCount) : (empRecord.dependentsCount !== undefined ? Number(empRecord.dependentsCount) : 0)));
    req.input("contract_type", sql.NVarChar(100), emp.contract_type || emp.contractType || (empRecord.contractType as string) || null);
    req.input("is_overtime_eligible", sql.Bit, emp.is_overtime_eligible !== false && emp.isOvertimeEligible !== false ? 1 : 0);
    req.input("avatar_url", sql.NVarChar(500), emp.avatar_url || emp.avatarUrl || (empRecord.avatarUrl as string) || null);

    await req.query(`
      MERGE INTO nhan_vien WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id, @username AS username, @employee_code AS employee_code) AS source
      ON target.id = source.id 
         OR (source.username IS NOT NULL AND target.username = source.username)
         OR (source.employee_code IS NOT NULL AND target.employee_code = source.employee_code)
      WHEN MATCHED THEN
        UPDATE SET 
          username = COALESCE(@username, target.username),
          password = COALESCE(@password, target.password),
          full_name = COALESCE(@full_name, target.full_name),
          employee_code = COALESCE(@employee_code, target.employee_code),
          email = COALESCE(@email, target.email),
          phone = COALESCE(@phone, target.phone),
          role = COALESCE(@role, target.role),
          department = COALESCE(@department, target.department),
          position = COALESCE(@position, target.position),
          base_salary = COALESCE(@base_salary, target.base_salary),
          permissions = COALESCE(@permissions, target.permissions),
          status = COALESCE(@status, target.status),
          phone_number = COALESCE(@phone_number, target.phone_number),
          bank_name = COALESCE(@bank_name, target.bank_name),
          bank_account_number = COALESCE(@bank_account_number, target.bank_account_number),
          bank_account_name = COALESCE(@bank_account_name, target.bank_account_name),
          email_notifications = COALESCE(@email_notifications, target.email_notifications),
          sms_notifications = COALESCE(@sms_notifications, target.sms_notifications),
          birth_date = COALESCE(@birth_date, target.birth_date),
          gender = COALESCE(@gender, target.gender),
          id_card = COALESCE(@id_card, target.id_card),
          id_card_date = COALESCE(@id_card_date, target.id_card_date),
          id_card_place = COALESCE(@id_card_place, target.id_card_place),
          address = COALESCE(@address, target.address),
          hometown = COALESCE(@hometown, target.hometown),
          join_date = COALESCE(@join_date, target.join_date),
          leave_date = COALESCE(@leave_date, target.leave_date),
          attendance_code = COALESCE(@attendance_code, target.attendance_code),
          tax_code = COALESCE(@tax_code, target.tax_code),
          dependents_count = COALESCE(@dependents_count, target.dependents_count),
          contract_type = COALESCE(@contract_type, target.contract_type),
          is_overtime_eligible = COALESCE(@is_overtime_eligible, target.is_overtime_eligible),
          avatar_url = COALESCE(@avatar_url, target.avatar_url),
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, username, password, full_name, employee_code, email, phone, role,
          department, position, base_salary, permissions, status, created_at, updated_at,
          phone_number, bank_name, bank_account_number, bank_account_name,
          email_notifications, sms_notifications,
          birth_date, gender, id_card, id_card_date, id_card_place, address,
          hometown, join_date, leave_date, attendance_code, tax_code,
          dependents_count, contract_type, is_overtime_eligible, avatar_url
        ) VALUES (
          @id, @username, @password, @full_name, @employee_code, @email, @phone, @role,
          @department, @position, @base_salary, @permissions, @status, GETDATE(), GETDATE(),
          @phone_number, @bank_name, @bank_account_number, @bank_account_name,
          @email_notifications, @sms_notifications,
          @birth_date, @gender, @id_card, @id_card_date, @id_card_place, @address,
          @hometown, @join_date, @leave_date, @attendance_code, @tax_code,
          @dependents_count, @contract_type, @is_overtime_eligible, @avatar_url
        );

      -- Đồng bộ cascade sang bảng cham_cong trong SQL Server (Single Source of Truth)
      IF @full_name IS NOT NULL OR @department IS NOT NULL
      BEGIN
        UPDATE cham_cong
        SET 
          employee_name = COALESCE(@full_name, employee_name),
          department = COALESCE(@department, department)
        WHERE (employee_id = @id OR employee_code = @employee_code);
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
    await req.query("DELETE FROM nhan_vien WHERE id = @id");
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
    await req.query("DELETE FROM phong_ban WHERE id = @id");
    return true;
  } catch (err) {
    console.warn("Lỗi xóa phòng ban khỏi SQL Server:", err);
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
    req.input("id", adv.id);
    req.input("employee_id", adv.employee_id || null);
    req.input("employee_code", adv.employee_code || null);
    req.input("employee_name", adv.employee_name || null);
    req.input("department", adv.department || null);
    req.input("month", adv.month || null);
    req.input("accrued_days", adv.accrued_days ?? 0);
    req.input("accrued_salary", adv.accrued_salary ?? 0);
    req.input("max_advance_limit", adv.max_advance_limit ?? 0);
    req.input("advance_amount", adv.advance_amount ?? 0);
    req.input("approved_amount", adv.approved_amount !== undefined ? adv.approved_amount : null);
    req.input("fee_amount", adv.fee_amount ?? 0);
    req.input("fee_payer", adv.fee_payer || "company");
    req.input("reason", adv.reason || null);
    req.input("status", adv.status || "pending");
    req.input("bank_name", adv.bank_name || null);
    req.input("bank_account_number", adv.bank_account_number || null);
    req.input("bank_account_name", adv.bank_account_name || null);
    req.input("payout_method", adv.payout_method || "bank_transfer");
    req.input("recovery_period", adv.recovery_period || "current_month");
    req.input("net_disbursed_amount", adv.net_disbursed_amount !== undefined ? adv.net_disbursed_amount : null);
    req.input("audit_logs", adv.audit_logs ? JSON.stringify(adv.audit_logs) : null);
    req.input("approved_by", adv.approved_by || null);
    req.input("reviewed_at", adv.reviewed_at || null);
    req.input("transaction_code", adv.transaction_code || null);
    req.input("notes", adv.notes || null);
    req.input("position", adv.position || null);
    req.input("role", adv.role || null);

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
  standard_work_days?: number;
  actual_work_days?: number;
  paid_leave_days?: number;
  base_salary?: number;
  actual_base_salary?: number;
  taxable_allowances?: number;
  non_taxable_allowances?: number;
  total_allowances?: number;
  ot_normal_hours?: number;
  ot_weekend_hours?: number;
  ot_holiday_hours?: number;
  total_ot_hours?: number;
  total_ot_amount?: number;
  ot_exempt_amount?: number;
  ot_taxable_amount?: number;
  gross_salary?: number;
  insurance_employee?: number;
  insurance_employer?: number;
  insurance_amount?: number;
  dependents?: number;
  taxable_income?: number;
  tax_amount?: number;
  advance_amount?: number;
  net_salary?: number;
  final_take_home?: number;
  calculation_direction?: string;
  status?: string;
  note?: string;
}

/**
 * 2.9. ĐỒNG BỘ BẢNG LƯƠNG THÁNG VÀO BẢNG bang_luong CỦA SQL SERVER (UPSERT)
 */
export async function syncSinglePayrollToSql(payroll: EnterprisePayrollSyncPayload): Promise<boolean> {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", payroll.id);
    req.input("user_id", payroll.user_id || null);
    req.input("employee_code", payroll.employee_code || null);
    req.input("employee_name", payroll.employee_name || null);
    req.input("department", payroll.department || null);
    req.input("position", payroll.position || null);
    req.input("role", payroll.role || null);
    req.input("month", payroll.month || null);
    req.input("calculation_direction", payroll.calculation_direction || "GROSS_TO_NET");
    req.input("gross_salary", payroll.gross_salary || 0);
    req.input("net_salary", payroll.net_salary || 0);
    req.input("insurance_amount", payroll.insurance_amount || payroll.insurance_employee || 0);
    req.input("insurance_employee", payroll.insurance_employee || 0);
    req.input("insurance_employer", payroll.insurance_employer || 0);
    req.input("tax_amount", payroll.tax_amount || 0);
    req.input("taxable_income", payroll.taxable_income || 0);
    req.input("dependents", payroll.dependents || 0);
    req.input("region", payroll.region || "Vùng I");
    req.input("period", payroll.period || "H1_2026");
    req.input("standard_work_days", payroll.standard_work_days || 26);
    req.input("actual_work_days", payroll.actual_work_days || 0);
    req.input("paid_leave_days", payroll.paid_leave_days || 0);
    req.input("base_salary", payroll.base_salary || 0);
    req.input("actual_base_salary", payroll.actual_base_salary || 0);
    req.input("taxable_allowances", payroll.taxable_allowances || 0);
    req.input("non_taxable_allowances", payroll.non_taxable_allowances || 0);
    req.input("total_allowances", payroll.total_allowances || 0);
    req.input("ot_normal_hours", payroll.ot_normal_hours || 0);
    req.input("ot_weekend_hours", payroll.ot_weekend_hours || 0);
    req.input("ot_holiday_hours", payroll.ot_holiday_hours || 0);
    req.input("total_ot_hours", payroll.total_ot_hours || 0);
    req.input("total_ot_amount", payroll.total_ot_amount || 0);
    req.input("ot_exempt_amount", payroll.ot_exempt_amount || 0);
    req.input("ot_taxable_amount", payroll.ot_taxable_amount || 0);
    req.input("advance_amount", payroll.advance_amount || 0);
    req.input("final_take_home", payroll.final_take_home || payroll.net_salary || 0);
    req.input("status", payroll.status || "DRAFT");
    req.input("note", payroll.note || null);

    await req.query(`
      MERGE INTO bang_luong WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET 
          user_id = @user_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          position = @position,
          role = @role,
          month = @month,
          calculation_direction = @calculation_direction,
          gross_salary = @gross_salary,
          net_salary = @net_salary,
          insurance_amount = @insurance_amount,
          insurance_employee = @insurance_employee,
          insurance_employer = @insurance_employer,
          tax_amount = @tax_amount,
          taxable_income = @taxable_income,
          dependents = @dependents,
          region = @region,
          period = @period,
          standard_work_days = @standard_work_days,
          actual_work_days = @actual_work_days,
          paid_leave_days = @paid_leave_days,
          base_salary = @base_salary,
          actual_base_salary = @actual_base_salary,
          taxable_allowances = @taxable_allowances,
          non_taxable_allowances = @non_taxable_allowances,
          total_allowances = @total_allowances,
          ot_normal_hours = @ot_normal_hours,
          ot_weekend_hours = @ot_weekend_hours,
          ot_holiday_hours = @ot_holiday_hours,
          total_ot_hours = @total_ot_hours,
          total_ot_amount = @total_ot_amount,
          ot_exempt_amount = @ot_exempt_amount,
          ot_taxable_amount = @ot_taxable_amount,
          advance_amount = @advance_amount,
          final_take_home = @final_take_home,
          status = @status,
          note = @note,
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, user_id, employee_code, employee_name, department, position, role, month,
          calculation_direction, gross_salary, net_salary, insurance_amount,
          insurance_employee, insurance_employer, tax_amount, taxable_income,
          dependents, region, period, standard_work_days, actual_work_days, paid_leave_days,
          base_salary, actual_base_salary, taxable_allowances, non_taxable_allowances,
          total_allowances, ot_normal_hours, ot_weekend_hours, ot_holiday_hours,
          total_ot_hours, total_ot_amount, ot_exempt_amount, ot_taxable_amount,
          advance_amount, final_take_home, status, note, created_at, updated_at
        ) VALUES (
          @id, @user_id, @employee_code, @employee_name, @department, @position, @role, @month,
          @calculation_direction, @gross_salary, @net_salary, @insurance_amount,
          @insurance_employee, @insurance_employer, @tax_amount, @taxable_income,
          @dependents, @region, @period, @standard_work_days, @actual_work_days, @paid_leave_days,
          @base_salary, @actual_base_salary, @taxable_allowances, @non_taxable_allowances,
          @total_allowances, @ot_normal_hours, @ot_weekend_hours, @ot_holiday_hours,
          @total_ot_hours, @total_ot_amount, @ot_exempt_amount, @ot_taxable_amount,
          @advance_amount, @final_take_home, @status, @note, GETDATE(), GETDATE()
        );
    `);
    return true;
  } catch (err) {
    console.warn("Lỗi đồng bộ bảng lương sang SQL Server:", err);
    return false;
  }
}

/**
 * 2.10. TỰ ĐỘNG KÉO CÁC LƯỢT QUẸT THẺ & CHẤM CÔNG MỚI TỪ SQL SERVER VỀ LOCAL (INWARD PULL)
 * Hỗ trợ các trường hợp máy chấm công bên ngoài hoặc phần mềm khác chèn dữ liệu trực tiếp vào SQL Server
 */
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

    // 1. Quét nhat_ky_quet_the mới từ SQL Server
    const localPunchSet = new Set((store.raw_punch_logs || []).map((p) => p.id));
    const sqlPunchRes = await pool
      .request()
      .query("SELECT TOP 100 * FROM nhat_ky_quet_the ORDER BY created_at DESC");
    const sqlPunches = (sqlPunchRes.recordset || []) as Record<string, unknown>[];

    if (!store.raw_punch_logs) store.raw_punch_logs = [];
    for (const p of sqlPunches) {
      const id = String(p.id);
      if (!localPunchSet.has(id)) {
        store.raw_punch_logs.unshift({
          id,
          employee_id: String(p.employee_id || ""),
          employee_code: String(p.employee_code || ""),
          employee_name: String(p.employee_name || ""),
          department: String(p.department || ""),
          date: String(p.date || ""),
          time: String(p.time || ""),
          device: String(p.device || "Máy chấm công ngoài"),
          machine_status: (p.machine_status as RawPunchLog["machine_status"]) || "Vào",
          verify_type: String(p.verify_type || "Vân tay/Thẻ từ"),
          source: (p.source as RawPunchLog["source"]) || "machine",
          note: p.note ? String(p.note) : undefined,
          timestamp: p.timestamp ? String(p.timestamp) : new Date().toISOString(),
          created_at: p.created_at ? new Date(p.created_at as string).toISOString() : new Date().toISOString(),
        });
        localPunchSet.add(id);
        newPunches++;
        modified = true;
      }
    }

    // 2. Quét cham_cong mới từ SQL Server
    const localAttSet = new Set(store.attendance.map((a) => a.id));
    const sqlAttRes = await pool
      .request()
      .query("SELECT TOP 100 * FROM cham_cong ORDER BY updated_at DESC");
    const sqlAtts = (sqlAttRes.recordset || []) as Record<string, unknown>[];

    for (const a of sqlAtts) {
      const id = String(a.id);
      if (!localAttSet.has(id)) {
        store.attendance.push({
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
        });
        localAttSet.add(id);
        newAttendance++;
        modified = true;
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

    const sqlDeptMap = new Map(sqlDepts.map((d) => [String(d.id), d]));
    const localDeptMap = new Map(store.departments.map((d) => [d.id, d]));

    // Local -> SQL
    for (const d of store.departments) {
      if (!sqlDeptMap.has(d.id)) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), d.id);
        req.input("code", sql.NVarChar(50), d.code || null);
        req.input("name", sql.NVarChar(255), d.name || null);
        req.input("description", sql.NVarChar(sql.MAX), d.description || null);
        req.input("head_employee_id", sql.NVarChar(100), d.head_employee_id || null);
        req.input("head_employee_name", sql.NVarChar(255), d.head_employee_name || null);
        req.input("member_count", sql.Int, d.member_count || 0);
        req.input("total_salary", sql.Decimal(18, 2), d.total_salary || 0);
        await req.query(`
          INSERT INTO phong_ban (id, code, name, description, head_employee_id, head_employee_name, member_count, total_salary, created_at)
          VALUES (@id, @code, @name, @description, @head_employee_id, @head_employee_name, @member_count, @total_salary, GETDATE());
        `);
        stats.phong_ban.syncedToSql++;
      }
    }

    // SQL -> Local
    for (const d of sqlDepts) {
      const id = String(d.id);
      if (!localDeptMap.has(id)) {
        store.departments.push({
          id,
          code: String(d.code || ""),
          name: String(d.name || ""),
          description: String(d.description || ""),
          head_employee_id: d.head_employee_id ? String(d.head_employee_id) : undefined,
          head_employee_name: d.head_employee_name ? String(d.head_employee_name) : undefined,
          member_count: Number(d.member_count) || 0,
          total_salary: Number(d.total_salary) || 0,
        });
        stats.phong_ban.syncedToLocal++;
      }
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

    const sqlEmpMap = new Map(sqlEmps.map((e) => [String(e.id), e]));
    const localEmpMap = new Map(store.employees.map((e) => [e.id, e]));

    // Local -> SQL
    for (const e of store.employees) {
      if (!sqlEmpMap.has(e.id)) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), e.id);
        req.input("username", sql.NVarChar(100), e.username || null);
        req.input("password", sql.NVarChar(255), e.password || "123456");
        req.input("full_name", sql.NVarChar(255), e.full_name || null);
        req.input("employee_code", sql.NVarChar(50), e.employee_code || null);
        req.input("email", sql.NVarChar(255), e.email || null);
        req.input("phone", sql.NVarChar(50), e.phone || e.phone_number || null);
        req.input("role", sql.NVarChar(50), e.role || "EMPLOYEE");
        req.input("department", sql.NVarChar(100), e.department || null);
        req.input("position", sql.NVarChar(100), e.position || null);
        req.input("base_salary", sql.Decimal(18, 2), e.base_salary || 0);
        req.input("permissions", sql.NVarChar(sql.MAX), JSON.stringify(e.permissions || ["cham_cong", "xem_luong"]));
        req.input("status", sql.NVarChar(50), e.status || "active");
        req.input("phone_number", sql.NVarChar(50), e.phone_number || e.phone || null);
        req.input("bank_name", sql.NVarChar(100), e.bank_name || null);
        req.input("bank_account_number", sql.NVarChar(100), e.bank_account_number || null);
        req.input("bank_account_name", sql.NVarChar(255), e.bank_account_name || null);
        req.input("email_notifications", sql.Bit, e.email_notifications !== false ? 1 : 0);
        req.input("sms_notifications", sql.Bit, e.sms_notifications ? 1 : 0);

        await req.query(`
          INSERT INTO nhan_vien (
            id, username, password, full_name, employee_code, email, phone, role,
            department, position, base_salary, permissions, status, created_at, updated_at,
            phone_number, bank_name, bank_account_number, bank_account_name,
            email_notifications, sms_notifications
          ) VALUES (
            @id, @username, @password, @full_name, @employee_code, @email, @phone, @role,
            @department, @position, @base_salary, @permissions, @status, GETDATE(), GETDATE(),
            @phone_number, @bank_name, @bank_account_number, @bank_account_name,
            @email_notifications, @sms_notifications
          );
        `);
        stats.nhan_vien.syncedToSql++;
      }
    }

    // SQL -> Local
    for (const e of sqlEmps) {
      const id = String(e.id);
      if (!localEmpMap.has(id)) {
        let perms: string[] = ["cham_cong", "xem_luong"];
        if (typeof e.permissions === "string") {
          try {
            const p = JSON.parse(e.permissions);
            if (Array.isArray(p)) perms = p;
          } catch {}
        }
        store.employees.push({
          id,
          username: String(e.username || ""),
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
        });
        stats.nhan_vien.syncedToLocal++;
      }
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

    const sqlAttMap = new Map(sqlAtts.map((a) => [String(a.id), a]));
    const localAttMap = new Map(store.attendance.map((a) => [a.id, a]));

    // Local -> SQL (Đồng bộ các bản ghi chưa có vào SQL Server, đặc biệt từ 20/10 đến 02/11)
    for (const a of store.attendance) {
      if (!sqlAttMap.has(a.id)) {
        await syncSingleAttendanceToSql(a);
        stats.cham_cong.syncedToSql++;
      }
    }

    // SQL -> Local
    for (const a of sqlAtts) {
      const id = String(a.id);
      if (!localAttMap.has(id)) {
        store.attendance.push({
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
        });
        stats.cham_cong.syncedToLocal++;
      }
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

    const sqlPunchMap = new Map(sqlPunches.map((p) => [String(p.id), p]));
    const localPunchMap = new Map((store.raw_punch_logs || []).map((p) => [p.id, p]));

    // Local -> SQL
    for (const p of store.raw_punch_logs || []) {
      if (!sqlPunchMap.has(p.id)) {
        await syncSinglePunchLogToSql(p);
        stats.nhat_ky_quet_the.syncedToSql++;
      }
    }

    // SQL -> Local
    if (!store.raw_punch_logs) store.raw_punch_logs = [];
    for (const p of sqlPunches) {
      const id = String(p.id);
      if (!localPunchMap.has(id)) {
        store.raw_punch_logs.push({
          id,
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
        });
        stats.nhat_ky_quet_the.syncedToLocal++;
      }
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

    const sqlLeaveMap = new Map(sqlLeaves.map((l) => [String(l.id), l]));
    const localLeaveMap = new Map((store.leave_records || []).map((l) => [l.id, l]));

    // Local -> SQL
    for (const l of store.leave_records || []) {
      if (!sqlLeaveMap.has(l.id)) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), l.id);
        req.input("employee_id", sql.NVarChar(100), l.employee_id || null);
        req.input("employee_code", sql.NVarChar(50), l.employee_code || null);
        req.input("employee_name", sql.NVarChar(255), l.employee_name || null);
        req.input("department", sql.NVarChar(100), l.department || null);
        req.input("from_date", sql.NVarChar(50), l.from_date || null);
        req.input("to_date", sql.NVarChar(50), l.to_date || null);
        req.input("leave_type", sql.NVarChar(50), l.leave_type || null);
        req.input("leave_type_name", sql.NVarChar(255), l.leave_type_name || null);
        req.input("session", sql.NVarChar(50), l.session || "ALL_DAY");
        req.input("days_count", sql.Decimal(10, 2), l.days_count || 1);
        req.input("is_paid_leave", sql.Bit, l.is_paid_leave ? 1 : 0);
        req.input("status", sql.NVarChar(50), l.status || "approved");
        req.input("reason", sql.NVarChar(sql.MAX), l.reason || null);
        req.input("approved_by", sql.NVarChar(255), l.approved_by || null);

        await req.query(`
          INSERT INTO nghi_phep (
            id, employee_id, employee_code, employee_name, department,
            from_date, to_date, leave_type, leave_type_name, session,
            days_count, is_paid_leave, status, reason, approved_by, created_at
          ) VALUES (
            @id, @employee_id, @employee_code, @employee_name, @department,
            @from_date, @to_date, @leave_type, @leave_type_name, @session,
            @days_count, @is_paid_leave, @status, @reason, @approved_by, GETDATE()
          );
        `);
        stats.nghi_phep.syncedToSql++;
      }
    }

    // SQL -> Local
    if (!store.leave_records) store.leave_records = [];
    for (const l of sqlLeaves) {
      const id = String(l.id);
      if (!localLeaveMap.has(id)) {
        store.leave_records.push({
          id,
          employee_id: String(l.employee_id || ""),
          employee_code: String(l.employee_code || ""),
          employee_name: String(l.employee_name || ""),
          department: String(l.department || ""),
          from_date: String(l.from_date || ""),
          to_date: String(l.to_date || ""),
          leave_type: String(l.leave_type || "ANNUAL_LEAVE"),
          leave_type_name: String(l.leave_type_name || "Nghỉ phép năm"),
          session: (l.session as LeaveRecord["session"]) || "Cả ngày",
          days_count: Number(l.days_count) || 1,
          is_paid_leave: Boolean(l.is_paid_leave),
          status: (l.status as LeaveRecord["status"]) || "approved",
          reason: l.reason ? String(l.reason) : "Nghỉ phép",
          approved_by: l.approved_by ? String(l.approved_by) : undefined,
          created_at: l.created_at ? new Date(l.created_at as string).toISOString() : new Date().toISOString(),
        });
        stats.nghi_phep.syncedToLocal++;
      }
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

    const sqlAdvMap = new Map(sqlAdvs.map((a) => [String(a.id), a]));
    const localAdvMap = new Map(store.advances.map((a) => [a.id, a]));

    // Local -> SQL
    for (const a of store.advances) {
      if (!sqlAdvMap.has(a.id)) {
        await syncSingleAdvanceToSql(a);
        stats.tam_ung_luong.syncedToSql++;
      }
    }

    // SQL -> Local
    for (const a of sqlAdvs) {
      const id = String(a.id);
      if (!localAdvMap.has(id)) {
        store.advances.push({
          id,
          employee_id: String(a.employee_id || ""),
          employee_code: String(a.employee_code || ""),
          employee_name: String(a.employee_name || ""),
          department: String(a.department || ""),
          month: String(a.month || ""),
          accrued_days: Number(a.accrued_days) || 0,
          accrued_salary: Number(a.accrued_salary) || 0,
          max_advance_limit: Number(a.max_advance_limit) || 0,
          advance_amount: Number(a.advance_amount) || 0,
          approved_amount: a.approved_amount !== null && a.approved_amount !== undefined ? Number(a.approved_amount) : undefined,
          fee_amount: Number(a.fee_amount) || 0,
          fee_payer: (a.fee_payer as SalaryAdvanceRequest["fee_payer"]) || "company",
          reason: String(a.reason || ""),
          status: (a.status as SalaryAdvanceRequest["status"]) || "pending",
          bank_name: a.bank_name ? String(a.bank_name) : undefined,
          bank_account_number: a.bank_account_number ? String(a.bank_account_number) : undefined,
          bank_account_name: a.bank_account_name ? String(a.bank_account_name) : undefined,
          payout_method: (a.payout_method as SalaryAdvanceRequest["payout_method"]) || "bank_transfer",
          recovery_period: (a.recovery_period as SalaryAdvanceRequest["recovery_period"]) || "current_month",
          created_at: a.created_at ? new Date(a.created_at as string).toISOString() : new Date().toISOString(),
        });
        stats.tam_ung_luong.syncedToLocal++;
      }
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

    const sqlAnnMap = new Map(sqlAnns.map((a) => [String(a.id), a]));

    for (const a of announcements) {
      if (!sqlAnnMap.has(a.id)) {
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

    const sqlDepMap = new Map(sqlDeps.map((d) => [String(d.id), d]));

    for (const d of dependents) {
      if (!sqlDepMap.has(d.id)) {
        const req = pool.request();
        req.input("id", sql.NVarChar(100), d.id);
        req.input("employee_id", sql.NVarChar(100), d.employeeCode || "");
        req.input("employee_code", sql.NVarChar(50), d.employeeCode || "");
        req.input("employee_name", sql.NVarChar(255), d.employeeName || "");
        req.input("department", sql.NVarChar(255), d.department || "");
        req.input("dependent_name", sql.NVarChar(255), d.dependentName || "");
        req.input("relationship", sql.NVarChar(100), d.relationship || "");
        req.input("date_of_birth", sql.NVarChar(50), d.birthDate || "");
        req.input("tax_id", sql.NVarChar(50), d.taxCode || null);
        req.input("id_card_number", sql.NVarChar(50), d.idNumber || null);
        req.input("start_date", sql.NVarChar(50), d.startDate || "2026-01-01");
        req.input("status", sql.NVarChar(50), d.status || "ACTIVE");
        req.input("documents_status", sql.NVarChar(50), d.documentsStatus || "VERIFIED");
        req.input("notes", sql.NVarChar(sql.MAX), d.notes || null);
        req.input("attached_file_name", sql.NVarChar(255), d.attachedFileName || null);
        req.input("attached_file_size", sql.NVarChar(50), d.attachedFileSize || null);

        await req.query(`
          INSERT INTO nguoi_phu_thuoc (
            id, employee_id, employee_code, employee_name, department,
            dependent_name, relationship, date_of_birth, tax_id, id_card_number,
            start_date, status, documents_status, notes, attached_file_name,
            attached_file_size, created_at, updated_at
          ) VALUES (
            @id, @employee_id, @employee_code, @employee_name, @department,
            @dependent_name, @relationship, @date_of_birth, @tax_id, @id_card_number,
            @start_date, @status, @documents_status, @notes, @attached_file_name,
            @attached_file_size, SYSDATETIME(), SYSDATETIME()
          );
        `);
        stats.nguoi_phu_thuoc.syncedToSql++;
      }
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
        timestamp: `${dateStr}T${inTime}.000Z`,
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
