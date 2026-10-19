import { NextResponse } from "next/server";
import { getEmployees, getSalaryAdvances } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import {
  CURRENT_TAX_POLICY_2026,
  PROPOSED_TAX_POLICY_2026,
  PayrollInputItem,
  processPayrollBatch,
  PayrollDetailResult,
} from "@/lib/tinh-thue/dong-co-quy-tac-thue";
import { RawEmployeeRow, CalculatedEmployeePayroll, PayrollBatchSummary } from "@/types/bang-luong-hang-loat";
import { Period } from "@/types/tien-luong";

async function generatePayroll(options: { month?: string; period?: Period }, user?: { id?: string; employee_code?: string; username?: string; full_name?: string; role?: string } | null) {
  try {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = options.month || currentMonthStr;
    const period: Period = options.period || "H1_2026";
    const policy = period === "H2_2026" ? PROPOSED_TAX_POLICY_2026 : CURRENT_TAX_POLICY_2026;

    // 1. Lấy danh sách nhân viên đang hoạt động (không bao gồm Super Admin kỹ thuật)
    const allEmployees = await getEmployees();
    const activeEmployees = allEmployees.filter((emp) => {
      const roleUpper = String(emp.role || "").toUpperCase();
      return (
        roleUpper !== "SUPER_ADMIN" &&
        emp.username !== "admin" &&
        emp.employee_code !== "ADMIN01" &&
        emp.status !== "inactive"
      );
    });

    const roleUpper = String(user?.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    // Phân quyền bảo mật: Nếu là nhân viên thường, CHỈ tính toán và trả về bảng lương của chính mình
    let targetEmployees = activeEmployees;
    if (!isAdmin && !isAccountant && user) {
      targetEmployees = activeEmployees.filter(
        (emp) =>
          (user.employee_code && emp.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
          (user.username && (emp.username?.toLowerCase() === user.username.toLowerCase() || emp.employee_code?.toLowerCase() === user.username.toLowerCase())) ||
          (user.id && emp.id === user.id) ||
          (user.full_name && emp.full_name?.toLowerCase() === user.full_name.toLowerCase())
      );

      if (targetEmployees.length === 0) {
        // Fallback: Tìm trong toàn bộ danh sách nhân sự
        targetEmployees = allEmployees.filter(
          (emp) =>
            (user.employee_code && emp.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
            (user.username && emp.username?.toLowerCase() === user.username.toLowerCase())
        );
      }
    }

    // 2. Tính toán bảng tổng hợp chấm công tháng này
    let attendanceSummary;
    try {
      attendanceSummary = await calculateMonthlyAttendance(month);
    } catch (err) {
      console.warn("Không thể tính chấm công tự động:", err);
      attendanceSummary = { records: [] };
    }

    // Nhóm quẹt công theo employee_id / employee_code
    const attendanceMap = new Map<string, {
      totalWorkDays: number;
      paidLeaveDays: number;
      otNormalHours: number;
      otWeekendHours: number;
      otHolidayHours: number;
    }>();

    for (const record of attendanceSummary.records || []) {
      const key = record.employee_id || record.employee_code;
      if (!key) continue;

      if (!attendanceMap.has(key)) {
        attendanceMap.set(key, {
          totalWorkDays: 0,
          paidLeaveDays: 0,
          otNormalHours: 0,
          otWeekendHours: 0,
          otHolidayHours: 0,
        });
      }

      const item = attendanceMap.get(key)!;
      // Ngày công đi làm
      item.totalWorkDays += record.work_day || 0;

      // Ngày nghỉ hưởng lương (phép năm, công tác...)
      if (record.is_paid_leave) {
        item.paidLeaveDays += record.work_day || 1;
      }

      // Phân tách OT theo thứ trong tuần:
      const otH = record.ovt_hours || 0;
      if (otH > 0) {
        if (record.day_of_week === "CN" || record.day_of_week === "Chủ Nhật") {
          item.otWeekendHours += otH;
        } else {
          item.otNormalHours += otH;
        }
      }
    }

    // 3. Lấy danh sách phiếu tạm ứng lương (EWA / Advance) đã được duyệt hoặc đã giải ngân trong tháng
    const allAdvances = await getSalaryAdvances();
    const advancesMap = new Map<string, number>();

    for (const adv of allAdvances) {
      const matchMonth = adv.month === month || (adv.created_at && adv.created_at.startsWith(month));
      const isApproved = adv.status === "approved" || adv.status === "disbursed";
      if (matchMonth && isApproved) {
        const amt =
          adv.approved_amount !== undefined && adv.approved_amount !== null
            ? Number(adv.approved_amount)
            : Number(adv.advance_amount || 0);
        // Nếu chọn trừ trong 2 kỳ, mỗi tháng trừ 50%
        const finalAmt = adv.recovery_period === "two_months" ? Math.round(amt / 2) : amt;

        if (adv.employee_id) {
          advancesMap.set(adv.employee_id, (advancesMap.get(adv.employee_id) || 0) + finalAmt);
        }
        if (adv.employee_code) {
          const code = adv.employee_code.trim();
          advancesMap.set(code, (advancesMap.get(code) || 0) + finalAmt);
          advancesMap.set(code.toLowerCase(), (advancesMap.get(code.toLowerCase()) || 0) + finalAmt);
          advancesMap.set(code.toUpperCase(), (advancesMap.get(code.toUpperCase()) || 0) + finalAmt);
        }
      }
    }

    // 4. Lắp ghép dữ liệu đầu vào cho Rule Engine
    const payrollInputs: PayrollInputItem[] = targetEmployees.map((emp) => {
      const att =
        attendanceMap.get(emp.id) ||
        (emp.employee_code ? attendanceMap.get(emp.employee_code) : undefined) || {
          totalWorkDays: 26,
          paidLeaveDays: 0,
          otNormalHours: 0,
          otWeekendHours: 0,
          otHolidayHours: 0,
        };

      const advance =
        advancesMap.get(emp.id) ||
        (emp.employee_code ? advancesMap.get(emp.employee_code) : undefined) ||
        (emp.employee_code ? advancesMap.get(emp.employee_code.toLowerCase()) : undefined) ||
        (emp.employee_code ? advancesMap.get(emp.employee_code.toUpperCase()) : undefined) ||
        (emp.username ? advancesMap.get(emp.username.toLowerCase()) : undefined) ||
        0;
      const contractSalary = Number(emp.base_salary || emp.salary || 10000000);

      // Xây dựng danh mục phụ cấp 3 nhóm theo vị trí / chức danh thực tế
      const allowanceItems: { code: string; amount: number }[] = [
        { code: "MEAL", amount: 730000 },
      ];
      const posLower = String(emp.position || "").toLowerCase();
      const roleUpper = String(emp.role || "").toUpperCase();

      const isManagerOrAbove =
        roleUpper === "DEPARTMENT_HEAD" ||
        roleUpper === "MANAGER" ||
        roleUpper === "SUPER_ADMIN" ||
        posLower.includes("trưởng") ||
        posLower.includes("giám đốc") ||
        posLower.includes("lead");

      if (isManagerOrAbove) {
        allowanceItems.push({ code: "RESPONSIBILITY", amount: 2000000 });
        allowanceItems.push({ code: "PHONE", amount: 500000 });
      } else if (roleUpper === "ACCOUNTANT" || posLower.includes("kế toán")) {
        allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
        allowanceItems.push({ code: "PHONE", amount: 300000 });
      } else if (posLower.includes("kỹ sư") || posLower.includes("kỹ thuật") || posLower.includes("dev")) {
        allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
        allowanceItems.push({ code: "PHONE", amount: 300000 });
      } else {
        allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
        allowanceItems.push({ code: "TRANSPORT", amount: 300000 });
      }

      return {
        id: emp.id,
        employeeCode: emp.employee_code || "NV001",
        fullName: emp.full_name || "Nhân viên",
        department: emp.department || "Phòng Kỹ Thuật",
        region: "I",
        contractSalary,
        standardWorkDays: 26,
        actualWorkDays: att.totalWorkDays > 0 ? Number(att.totalWorkDays.toFixed(2)) : 26,
        paidLeaveDays: att.paidLeaveDays,
        allowanceItems,
        otNormalHours: Number(att.otNormalHours.toFixed(1)),
        otWeekendHours: Number(att.otWeekendHours.toFixed(1)),
        otHolidayHours: Number(att.otHolidayHours.toFixed(1)),
        dependents: 0,
        advanceAmount: advance,
        note: `Tổng hợp tự động tháng ${month}`,
      };
    });

    // 5. Xử lý qua Tax Rule Engine (Decimal.js 100%, không sai số dấu phẩy động)
    const batchResult = await processPayrollBatch(payrollInputs, policy);

    // 6. Chuẩn hóa sang định dạng hiển thị và xuất Excel tương thích giao diện batch
    const rawEmployees: RawEmployeeRow[] = payrollInputs.map((item, idx) => {
      const sourceEmp = targetEmployees.find(
        (e) => (e.id && e.id === item.id) || (e.employee_code && e.employee_code === item.employeeCode)
      );
      return {
        rowNumber: idx + 1,
        employeeCode: item.employeeCode,
        fullName: item.fullName,
        department: item.department || "Chung",
        position: sourceEmp?.position || undefined,
        role: sourceEmp?.role || undefined,
        region: item.region || "I",
        baseSalary: item.contractSalary,
        taxableAllowances: item.taxableAllowances || 0,
        nonTaxableAllowances: item.nonTaxableAllowances || 0,
        allowanceItems: item.allowanceItems,
        standardWorkDays: item.standardWorkDays || 26,
        actualWorkDays: item.actualWorkDays,
        paidLeaveDays: item.paidLeaveDays,
        otNormalHours: item.otNormalHours || 0,
        otWeekendHours: item.otWeekendHours || 0,
        otHolidayHours: item.otHolidayHours || 0,
        dependents: item.dependents || 0,
        advanceAmount: item.advanceAmount || 0,
        note: item.note,
      };
    });

    const calculatedList: CalculatedEmployeePayroll[] = batchResult.results.map((res, idx) => {
      const standardWorkDays = res.standardWorkDays || 26;
      const actualWorkDays = res.actualWorkDays !== undefined ? res.actualWorkDays : 26;
      const standardWorkHours = standardWorkDays * 8;
      const actualWorkHours = Math.round(actualWorkDays * 8 * 10) / 10;
      const otNormalHours = res.otNormalHours || 0;
      const otWeekendHours = res.otWeekendHours || 0;
      const otHolidayHours = res.otHolidayHours || 0;
      const totalOTHours = res.totalOTHours || (otNormalHours + otWeekendHours + otHolidayHours);
      const totalWorkHours = Math.round((actualWorkHours + totalOTHours) * 10) / 10;

      return {
        rowNumber: idx + 1,
        employeeCode: res.employeeCode,
        fullName: res.fullName,
        department: res.department,
        region: res.region,
        standardWorkDays,
        actualWorkDays,
        paidLeaveDays: res.paidLeaveDays,
        standardWorkHours,
        actualWorkHours,
        totalWorkHours,
        baseSalary: res.actualBaseSalary || res.contractSalary,
        taxableAllowances: res.taxableAllowances,
        nonTaxableAllowances: res.nonTaxableAllowances,
        totalAllowances: res.totalAllowances,
        allowanceBreakdown: res.allowanceBreakdown,
        hourlyRate: res.hourlyRate,
        otNormalHours,
        otWeekendHours,
        otHolidayHours,
        totalOTHours,
        otNormalAmount: res.otNormalAmount,
        otWeekendAmount: res.otWeekendAmount,
        otHolidayAmount: res.otHolidayAmount,
        totalOTAmount: res.totalOTAmount,
        otExemptAmount: res.otExemptAmount,
        otTaxableAmount: res.otTaxableAmount,
        grossSalary: res.grossSalary,
      bhxhEmployee: res.bhxhEmployee,
      bhytEmployee: res.bhytEmployee,
      bhtnEmployee: res.bhtnEmployee,
      totalInsuranceEmployee: res.totalInsuranceEmployee,
      bhxhEmployer: res.bhxhEmployer,
      bhytEmployer: res.bhytEmployer,
      bhtnEmployer: res.bhtnEmployer,
      bhtnldEmployer: res.bhtnldEmployer,
      totalInsuranceEmployer: res.totalInsuranceEmployer,
      totalEmployerCost: res.totalEmployerCost,
      personalDeduction: res.personalDeduction,
      dependentsCount: res.dependentsCount,
      dependentDeduction: res.dependentDeduction,
      totalDeductions: res.totalDeductions,
      taxableIncome: res.taxableIncome,
      assessableIncome: res.assessableIncome,
      pitAmount: res.pitAmount,
      advanceAmount: res.advanceAmount,
      netSalary: res.netSalary,
      finalTakeHome: res.finalTakeHome,
      note: res.note,
    };
  });

    const summary: PayrollBatchSummary = {
      period,
      totalEmployees: batchResult.summary.totalEmployees,
      totalGross: batchResult.summary.totalGross,
      totalBaseSalary: batchResult.summary.totalBaseSalary,
      totalAllowances: batchResult.summary.totalAllowances,
      totalTaxExemptAllowances: batchResult.summary.totalTaxExemptAllowances,
      totalTaxableAllowances: batchResult.summary.totalTaxableAllowances,
      totalOTAmount: batchResult.summary.totalOTAmount,
      totalOTExempt: batchResult.summary.totalOTExempt,
      totalEmployeeInsurance: batchResult.summary.totalEmployeeInsurance,
      totalEmployerInsurance: batchResult.summary.totalEmployerInsurance,
      totalEmployerCost: batchResult.summary.totalEmployerCost,
      totalPIT: batchResult.summary.totalPIT,
      totalAdvance: batchResult.summary.totalAdvance,
      totalNet: batchResult.summary.totalNet,
      totalFinalTakeHome: batchResult.summary.totalFinalTakeHome,
      departments: Object.fromEntries(
        Object.entries(batchResult.summary.byDepartment).map(([dept, val]) => [dept, val.count])
      ),
    };

    return NextResponse.json({
      success: true,
      month,
      period,
      policyName: policy.versionName,
      rawEmployees,
      calculatedList,
      summary,
      detailResults: batchResult.results,
      elapsedMs: batchResult.elapsedMs,
    });
  } catch (error: unknown) {
    console.error("Lỗi khi tổng hợp bảng lương từ chấm công & tạm ứng:", error);
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : undefined) || "Lỗi máy chủ khi trích xuất bảng lương" },
      { status: 500 }
    );
  }
}

import { cookies } from "next/headers";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const month = searchParams.get("month") || undefined;
  const period = (searchParams.get("period") as Period) || undefined;
  return generatePayroll({ month, period }, user);
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  return generatePayroll(body, user);
}
