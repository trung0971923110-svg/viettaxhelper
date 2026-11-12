import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import {
  syncSinglePayrollToSql,
  isSqlServerConfigured,
  EnterprisePayrollSyncPayload,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { CalculatedEmployeePayroll } from "@/types/bang-luong-hang-loat";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

/**
 * GET /api/bang-luong/luu-bang-luong?month=2026-10
 * Lấy danh sách bảng lương đã chốt/lưu trong SQL Server
 */
export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");

    if (!month) {
      return NextResponse.json(
        { success: false, message: "Vui lòng cung cấp kỳ lương (month=YYYY-MM)" },
        { status: 400 }
      );
    }

    const roleUpper = String(user?.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    const pool = await getSqlPool();
    const req = pool.request();
    req.input("month", month);

    let query = `
      SELECT 
        id, user_id, employee_code, employee_name, department, position, role, month,
        calculation_direction, gross_salary, net_salary, insurance_amount,
        insurance_employee, insurance_employer, tax_amount, taxable_income,
        dependents, region, period, standard_work_days, actual_work_days, paid_leave_days,
        base_salary, actual_base_salary, taxable_allowances, non_taxable_allowances,
        total_allowances, ot_normal_hours, ot_weekend_hours, ot_holiday_hours,
        total_ot_hours, total_ot_amount, ot_exempt_amount, ot_taxable_amount,
        advance_amount, final_take_home, status, note, created_at, updated_at
      FROM bang_luong
      WHERE month = @month
    `;

    // Nhân viên thường chỉ được xem bảng lương của chính mình
    if (!isAdmin && !isAccountant) {
      req.input("empCode", user.employee_code || user.username || "");
      req.input("userId", user.id || "");
      query += ` AND (employee_code = @empCode OR user_id = @userId)`;
    }

    query += ` ORDER BY employee_code ASC`;

    const res = await req.query(query);
    const records = res.recordset || [];

    const isLocked = records.length > 0 && records.some((r: Record<string, unknown>) => r.status === "LOCKED");

    return NextResponse.json({
      success: true,
      month,
      isLocked,
      count: records.length,
      payrolls: records,
    });
  } catch (error: unknown) {
    console.error("[GET /api/bang-luong/luu-bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Lỗi đọc bảng lương từ CSDL" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/bang-luong/luu-bang-luong
 * Chốt, lưu hoặc mở khóa bảng lương hàng loạt xuống SQL Server
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = String(user?.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    if (!isAdmin && !isAccountant) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên hoặc Kế toán trưởng mới có quyền lưu/chốt bảng lương." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { action = "lock", month, period = "H1_2026", payrolls = [], reason } = body;

    if (!month) {
      return NextResponse.json(
        { success: false, message: "Vui lòng chọn kỳ lương tháng (month=YYYY-MM)" },
        { status: 400 }
      );
    }

    const pool = await getSqlPool();

    // 1. Trường hợp MỞ KHÓA (UNLOCK)
    if (action === "unlock") {
      const req = pool.request();
      req.input("month", sql.NVarChar(50), String(month));
      await req.query("UPDATE bang_luong SET status = 'DRAFT', updated_at = GETDATE() WHERE month = @month");

      return NextResponse.json({
        success: true,
        message: `Đã mở khóa kỳ lương Tháng ${month} thành công. Dữ liệu đã chuyển sang trạng thái Dự thảo (DRAFT).`,
        month,
        status: "DRAFT",
      });
    }

    // 2. Trường hợp LƯU hoặc CHỐT (SAVE / LOCK)
    const statusVal = action === "lock" ? "LOCKED" : "DRAFT";
    let savedCount = 0;
    let failedCount = 0;

    for (const p of payrolls as CalculatedEmployeePayroll[]) {
      const code = p.employeeCode || "NV";
      const recordId = `payroll-${code}-${month}`;

      const payload: EnterprisePayrollSyncPayload = {
        id: recordId,
        user_id: p.employeeCode,
        employee_code: p.employeeCode,
        employee_name: p.fullName,
        department: p.department,
        position: p.position,
        role: p.role,
        month,
        period,
        region: p.region || "Vùng I",
        standard_work_days: p.standardWorkDays ?? 26,
        actual_work_days: p.actualWorkDays ?? 0,
        paid_leave_days: p.paidLeaveDays ?? 0,
        base_salary: p.baseSalary ?? 0,
        actual_base_salary: p.actualBaseSalary ?? p.baseSalary ?? 0,
        taxable_allowances: p.taxableAllowances ?? 0,
        non_taxable_allowances: p.nonTaxableAllowances ?? 0,
        total_allowances: p.totalAllowances ?? 0,
        ot_normal_hours: p.otNormalHours ?? 0,
        ot_weekend_hours: p.otWeekendHours ?? 0,
        ot_holiday_hours: p.otHolidayHours ?? 0,
        total_ot_hours: p.totalOTHours ?? 0,
        total_ot_amount: p.totalOTAmount ?? 0,
        ot_exempt_amount: p.otExemptAmount ?? 0,
        ot_taxable_amount: p.otTaxableAmount ?? 0,
        gross_salary: p.grossSalary ?? 0,
        insurance_employee: p.totalInsuranceEmployee ?? 0,
        insurance_employer: p.totalInsuranceEmployer ?? 0,
        tax_amount: p.pitAmount ?? 0,
        taxable_income: p.taxableIncome ?? 0,
        dependents: p.dependentsCount ?? 0,
        advance_amount: p.advanceAmount ?? 0,
        net_salary: p.netSalary ?? 0,
        final_take_home: p.finalTakeHome ?? p.netSalary ?? 0,
        status: statusVal,
        note: p.note || (action === "lock" ? `Đã chốt sổ kỳ lương Tháng ${month}` : `Dự thảo bảng lương Tháng ${month}`),
      };

      const ok = await syncSinglePayrollToSql(payload);
      if (ok) {
        savedCount++;
      } else {
        failedCount++;
      }
    }

    if (failedCount > 0 && isSqlServerConfigured()) {
      return NextResponse.json(
        {
          success: false,
          message: `Lưu SQL Server không trọn vẹn: ${savedCount}/${payrolls.length} thành công, ${failedCount} bản ghi thất bại.`,
          month,
          savedCount,
          failedCount,
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        action === "lock"
          ? `Đã CHỐT & KHÓA thành công kỳ lương Tháng ${month} cho ${savedCount} nhân sự vào CSDL SQL Server 2019 Local!`
          : `Đã lưu thành công ${savedCount} bản ghi bảng lương Tháng ${month} vào CSDL SQL Server 2019 Local!`,
      month,
      savedCount,
      status: statusVal,
    });
  } catch (error: unknown) {
    console.error("[POST /api/bang-luong/luu-bang-luong] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Lỗi lưu bảng lương vào CSDL" },
      { status: 500 }
    );
  }
}
