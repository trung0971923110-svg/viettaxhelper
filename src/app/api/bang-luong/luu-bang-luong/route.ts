import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import {
  ensurePayrollSchemaInSql,
  saveBatchPayrollsToSql,
  savePayrollAuditLogInSql,
  isSqlServerConfigured,
  EnterprisePayrollSyncPayload,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { getEmployees } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { CalculatedEmployeePayroll } from "@/types/bang-luong-hang-loat";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const SavePayrollBodySchema = z.object({
  action: z.enum(["save", "lock", "unlock"]).default("lock"),
  month: z.string().regex(MONTH_REGEX, "Định dạng kỳ lương month phải là YYYY-MM"),
  period: z.enum(["H1_2026", "H2_2026"]).optional(),
  payrolls: z.array(z.record(z.string(), z.unknown())).optional(),
  reason: z.string().max(1000).optional(),
});

/**
 * GET /api/bang-luong/luu-bang-luong?month=2026-10
 * Lấy danh sách bảng lương đã chốt/lưu trong SQL Server (bao gồm đầy đủ cột mở rộng và audit log)
 */
export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");

    if (!month || !MONTH_REGEX.test(month)) {
      return NextResponse.json(
        { success: false, message: "Vui lòng cung cấp kỳ lương hợp lệ (month=YYYY-MM)" },
        { status: 400 }
      );
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);
    const req = pool.request();
    req.input("month", sql.NVarChar(50), month);

    let query = `
      SELECT 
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
        bank_account_number, bank_name, transaction_code, payment_date, paid_by,
        status, note, created_at, updated_at
      FROM bang_luong
      WHERE month = @month
        AND ISNULL(status, 'DRAFT') <> 'PERSONAL'
    `;

    // Nhân viên thường chỉ được xem bảng lương của chính mình
    if (!isAdmin && !isAccountant) {
      const empCode = user.employee_code || user.username || "__none__";
      const userId = user.id || "__none__";
      req.input("empCode", sql.NVarChar(50), empCode);
      req.input("userId", sql.NVarChar(100), userId);
      query += ` AND ((@empCode <> '__none__' AND employee_code = @empCode) OR (@userId <> '__none__' AND user_id = @userId))`;
    }

    query += ` ORDER BY employee_code ASC`;

    const res = await req.query(query);
    const records = (res.recordset || []) as Record<string, unknown>[];

    // Đồng bộ STK & Tên ngân hàng mới nhất từ hồ sơ nhân viên nếu bản lưu nháp còn thiếu STK
    if (records.length > 0) {
      const liveEmployees = await getEmployees({ includeSuperAdmin: true }).catch(() => []);
      const empByKey = new Map<string, (typeof liveEmployees)[number]>();
      for (const e of liveEmployees) {
        if (e.id) empByKey.set(e.id.toLowerCase(), e);
        if (e.employee_code) empByKey.set(e.employee_code.trim().toUpperCase(), e);
      }
      for (const rec of records) {
        const emp =
          (rec.user_id ? empByKey.get(String(rec.user_id).toLowerCase()) : undefined) ||
          (rec.employee_code ? empByKey.get(String(rec.employee_code).trim().toUpperCase()) : undefined);
        if (emp) {
          const stk = emp.bank_account_number || emp.bankAccountNumber;
          const bName = emp.bank_name || emp.bankName;
          if (!rec.bank_account_number && stk) rec.bank_account_number = stk;
          if (!rec.bank_name && bName) rec.bank_name = bName;
        }
      }
    }

    let auditLogs: Record<string, unknown>[] = [];
    if (isAdmin || isAccountant) {
      const logReq = pool.request();
      logReq.input("monthKey", sql.NVarChar(50), month);
      const logRes = await logReq.query(`
        SELECT TOP 30 id, action, month_key, performed_by, role, reason, record_count, created_at
        FROM nhat_ky_bang_luong
        WHERE month_key = @monthKey
        ORDER BY created_at DESC;
      `);
      auditLogs = (logRes.recordset || []) as Record<string, unknown>[];
    }

    const isLocked =
      records.length > 0 && records.some((r) => r.status === "LOCKED" || r.status === "PAID");
    const isPaid =
      records.length > 0 && records.every((r) => r.status === "PAID");

    return NextResponse.json({
      success: true,
      month,
      isLocked,
      isPaid,
      count: records.length,
      records,
      payrolls: records,
      auditLogs,
    });
  } catch (error: unknown) {
    console.error("[GET /api/bang-luong/luu-bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi đọc dữ liệu bảng lương từ SQL Server" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/bang-luong/luu-bang-luong
 * Chốt, lưu nháp hoặc mở khóa bảng lương hàng loạt xuống SQL Server (ACID Transaction)
 */
export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    if (!isAdmin && !isAccountant) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên hoặc Kế toán trưởng mới có quyền lưu/chốt bảng lương." },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = SavePayrollBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Dữ liệu lưu/chốt bảng lương không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const { action, month, period = "H1_2026", payrolls = [], reason } = parsed.data;
    const actorName = user.full_name || user.username || "Kế toán trưởng";
    const pool = await getSqlPool();
    await ensurePayrollSchemaInSql(pool);

    // 1. Trường hợp MỞ KHÓA (UNLOCK) — Không mở khóa các bản ghi đã chi trả PAID
    if (action === "unlock") {
      if (!reason || !reason.trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập lý do mở khóa kỳ bảng lương để ghi nhận kiểm toán." },
          { status: 400 }
        );
      }

      const checkReq = pool.request();
      checkReq.input("month", sql.NVarChar(50), month);
      const checkRes = await checkReq.query(`
        SELECT
          SUM(CASE WHEN status = 'LOCKED' THEN 1 ELSE 0 END) AS locked_count,
          SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END) AS paid_count
        FROM bang_luong
        WHERE month = @month;
      `);
      const counts = (checkRes.recordset?.[0] || {}) as { locked_count?: number; paid_count?: number };
      const lockedCount = Number(counts.locked_count || 0);
      const paidCount = Number(counts.paid_count || 0);

      if (lockedCount === 0 && paidCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message: `Kỳ lương Tháng ${month} đã hoàn tất chi trả (${paidCount} phiếu PAID), không thể mở khóa về Dự thảo.`,
          },
          { status: 409 }
        );
      }

      const req = pool.request();
      req.input("month", sql.NVarChar(50), month);
      const updRes = await req.query(`
        UPDATE bang_luong
        SET status = 'DRAFT', updated_at = GETDATE()
        WHERE month = @month AND status = 'LOCKED';
      `);
      const affected = updRes.rowsAffected?.[0] ?? 0;

      await savePayrollAuditLogInSql({
        action: "UNLOCK_PERIOD",
        month,
        actorName,
        actorRole: roleUpper || "ADMIN",
        reason: reason.trim(),
        recordCount: affected,
      });

      return NextResponse.json({
        success: true,
        message:
          paidCount > 0
            ? `Đã mở khóa ${affected} phiếu LOCKED về Dự thảo (${paidCount} phiếu đã chi trả PAID được giữ nguyên).`
            : `Đã mở khóa kỳ lương Tháng ${month} thành công. Dữ liệu đã chuyển sang trạng thái Dự thảo (DRAFT).`,
        month,
        status: "DRAFT",
        unlockedCount: affected,
        keptPaidCount: paidCount,
      });
    }

    // 2. Trường hợp LƯU hoặc CHỐT (SAVE / LOCK)
    if (payrolls.length === 0) {
      return NextResponse.json(
        { success: false, message: "Danh sách bảng lương trống, không có dữ liệu để lưu/chốt." },
        { status: 400 }
      );
    }

    const statusVal: "LOCKED" | "DRAFT" = action === "lock" ? "LOCKED" : "DRAFT";
    const employees = await getEmployees().catch(() => []);
    const empIdByCode = new Map<string, string>();
    for (const emp of employees) {
      if (emp.employee_code && emp.id) {
        empIdByCode.set(emp.employee_code.trim().toUpperCase(), emp.id);
      }
    }

    const typedPayrolls = payrolls as unknown as CalculatedEmployeePayroll[];
    const payloads: EnterprisePayrollSyncPayload[] = typedPayrolls.map((p) => {
      const code = (p.employeeCode || "NV").trim();
      const recordId = `payroll-${code}-${month}`;
      const matchedEmpId = empIdByCode.get(code.toUpperCase());

      return {
        id: recordId,
        user_id: matchedEmpId || code,
        employee_code: code,
        employee_name: p.fullName,
        department: p.department,
        position: p.position,
        role: p.role,
        month,
        period,
        region: p.region || "I",
        contract_type: p.contractType || "OFFICIAL",
        tax_calculation_method: p.taxCalculationMethod || "PROGRESSIVE",
        standard_work_days: p.standardWorkDays ?? 26,
        actual_work_days: p.actualWorkDays ?? 0,
        paid_leave_days: p.paidLeaveDays ?? 0,
        unpaid_leave_days: p.unpaidLeaveDays ?? 0,
        is_insurance_exempt: Boolean(p.isInsuranceExemptDueToUnpaidLeave),
        base_salary: p.baseSalary ?? 0,
        actual_base_salary: p.actualBaseSalary ?? p.baseSalary ?? 0,
        hourly_rate: p.hourlyRate ?? 0,
        taxable_allowances: p.taxableAllowances ?? 0,
        non_taxable_allowances: p.nonTaxableAllowances ?? 0,
        total_allowances: p.totalAllowances ?? 0,
        bonus_amount: p.bonusAmount ?? 0,
        other_deductions: p.otherDeductions ?? 0,
        allowance_breakdown: p.allowanceBreakdown ? JSON.stringify(p.allowanceBreakdown) : undefined,
        ot_normal_hours: p.otNormalHours ?? 0,
        ot_weekend_hours: p.otWeekendHours ?? 0,
        ot_holiday_hours: p.otHolidayHours ?? 0,
        night_hours: p.nightHours ?? 0,
        ot_night_normal_hours: p.otNightNormalHours ?? 0,
        ot_night_weekend_hours: p.otNightWeekendHours ?? 0,
        ot_night_holiday_hours: p.otNightHolidayHours ?? 0,
        total_ot_hours: p.totalOTHours ?? 0,
        ot_normal_amount: p.otNormalAmount ?? 0,
        ot_weekend_amount: p.otWeekendAmount ?? 0,
        ot_holiday_amount: p.otHolidayAmount ?? 0,
        night_allowance_amount: p.nightAllowanceAmount ?? 0,
        ot_night_normal_amount: p.otNightNormalAmount ?? 0,
        ot_night_weekend_amount: p.otNightWeekendAmount ?? 0,
        ot_night_holiday_amount: p.otNightHolidayAmount ?? 0,
        total_ot_amount: p.totalOTAmount ?? 0,
        ot_exempt_amount: p.otExemptAmount ?? 0,
        ot_taxable_amount: p.otTaxableAmount ?? 0,
        gross_salary: p.grossSalary ?? 0,
        bhxh_employee: p.bhxhEmployee ?? 0,
        bhyt_employee: p.bhytEmployee ?? 0,
        bhtn_employee: p.bhtnEmployee ?? 0,
        insurance_employee: p.totalInsuranceEmployee ?? 0,
        bhxh_employer: p.bhxhEmployer ?? 0,
        bhyt_employer: p.bhytEmployer ?? 0,
        bhtn_employer: p.bhtnEmployer ?? 0,
        bhtnld_employer: p.bhtnldEmployer ?? 0,
        insurance_employer: p.totalInsuranceEmployer ?? 0,
        personal_deduction: p.personalDeduction ?? 0,
        dependents: p.dependentsCount ?? 0,
        dependent_deduction: p.dependentDeduction ?? 0,
        taxable_income: p.taxableIncome ?? 0,
        assessable_income: p.assessableIncome ?? 0,
        tax_amount: p.pitAmount ?? 0,
        advance_amount: p.advanceAmount ?? 0,
        net_salary: p.netSalary ?? 0,
        final_take_home: p.finalTakeHome ?? p.netSalary ?? 0,
        is_negative_take_home: Boolean(p.isNegativeTakeHome),
        clawback_amount: p.clawbackAmount ?? 0,
        bank_account_number: p.bankAccountNumber,
        bank_name: p.bankName,
        status: statusVal,
        note: p.note || (action === "lock" ? `Đã chốt sổ kỳ lương Tháng ${month}` : `Dự thảo bảng lương Tháng ${month}`),
      };
    });

    const batchRes = await saveBatchPayrollsToSql({
      month,
      payrolls: payloads,
      status: statusVal,
      action,
      actorName,
      actorRole: roleUpper || "ADMIN",
      reason: reason?.trim(),
    });

    if (!batchRes.success && isSqlServerConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message: batchRes.error || "Lưu bảng lương hàng loạt xuống SQL Server thất bại.",
          month,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "lock"
          ? `Đã CHỐT & KHÓA thành công kỳ lương Tháng ${month} cho ${batchRes.savedCount} nhân sự vào CSDL SQL Server!`
          : `Đã lưu nháp thành công ${batchRes.savedCount} bản ghi bảng lương Tháng ${month} vào CSDL SQL Server!`,
      month,
      savedCount: batchRes.savedCount,
      status: statusVal,
    });
  } catch (error: unknown) {
    console.error("[POST /api/bang-luong/luu-bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: "Lỗi máy chủ khi lưu bảng lương vào CSDL" },
      { status: 500 }
    );
  }
}
