import { decodeSessionCookie, SessionUserData } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { getEmployees, getSalaryAdvances, getDependentsList } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import {
  CURRENT_TAX_POLICY_2026,
  CURRENT_TAX_POLICY_H2_2026,
  PROPOSED_TAX_POLICY_2026,
  PayrollInputItem,
  processPayrollBatch,
  PayrollDetailResult,
} from "@/lib/tinh-thue/dong-co-quy-tac-thue";
import { RawEmployeeRow, CalculatedEmployeePayroll, PayrollBatchSummary } from "@/types/bang-luong-hang-loat";
import { Period } from "@/types/tien-luong";

async function generatePayroll(options: { month?: string; period?: Period }, user?: SessionUserData | null) {
  try {
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = options.month || currentMonthStr;
    const period: Period = options.period || "H1_2026";
    // Áp dụng chuẩn luật Thuế TNCN hiện hành (NQ 954/2020: 11tr bản thân, 4.4tr người phụ thuộc) cho cả H1 và H2
    const policy = period === "H2_2026" ? CURRENT_TAX_POLICY_H2_2026 : CURRENT_TAX_POLICY_2026;

    // 1. Đọc song song nhân sự, bảng công tháng (chỉ đọc/tính RAM, không MERGE ngược), tạm ứng & NPT trong 1 lượt Promise.all
    const [allEmployees, attendanceSummary, allAdvances, allDependents] = await Promise.all([
      getEmployees(),
      calculateMonthlyAttendance(month, undefined, { syncSql: false }).catch((err) => {
        console.warn("Không thể tính chấm công tự động:", err);
        return { records: [] };
      }),
      getSalaryAdvances(),
      getDependentsList(),
    ]);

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

    // Nhóm quẹt công theo employee_id / employee_code / full_name
    interface EmpAttendanceItem {
      totalWorkDays: number;
      paidLeaveDays: number;
      unpaidLeaveDays: number;
      absentDays: number;
      otNormalHours: number;
      otWeekendHours: number;
      otHolidayHours: number;
      hasAttendanceData: boolean;
    }

    const attendanceMap = new Map<string, EmpAttendanceItem>();

    for (const record of attendanceSummary.records || []) {
      const idKey = record.employee_id?.trim();
      const codeKey = record.employee_code?.trim();
      const nameKey = record.employee_name?.trim().toLowerCase();

      // Đảm bảo cùng 1 bản ghi tổng hợp công dùng chung cho mọi khóa định danh
      let item =
        (idKey && attendanceMap.get(idKey)) ||
        (codeKey && attendanceMap.get(codeKey)) ||
        (codeKey && attendanceMap.get(codeKey.toLowerCase())) ||
        (codeKey && attendanceMap.get(codeKey.toUpperCase())) ||
        (nameKey && attendanceMap.get(nameKey));

      if (!item) {
        item = {
          totalWorkDays: 0,
          paidLeaveDays: 0,
          unpaidLeaveDays: 0,
          absentDays: 0,
          otNormalHours: 0,
          otWeekendHours: 0,
          otHolidayHours: 0,
          hasAttendanceData: true,
        };
      }

      // Ngày công đi làm thực tế
      item.totalWorkDays += record.work_day || 0;

      // Ngày nghỉ hưởng lương (phép năm, công tác...)
      if (record.is_paid_leave) {
        item.paidLeaveDays += record.work_day || 1;
      }

      // Vắng không phép
      if (record.status === "absent" || (record.note && record.note.includes("Vắng"))) {
        item.absentDays += 1;
      }

      // Nghỉ không hưởng lương
      if (record.leave_type && !record.is_paid_leave) {
        item.unpaidLeaveDays += 1;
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

      // Ánh xạ tất cả các biến thể định danh trỏ về cùng 1 item
      if (idKey) attendanceMap.set(idKey, item);
      if (codeKey) {
        attendanceMap.set(codeKey, item);
        attendanceMap.set(codeKey.toLowerCase(), item);
        attendanceMap.set(codeKey.toUpperCase(), item);
      }
      if (nameKey) attendanceMap.set(nameKey, item);
    }

    // 3. Tổng hợp tạm ứng lương (EWA / Advance) và số NPT (từ dữ liệu đã tải song song ở bước 1)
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
        const finalAmt =
          adv.recovery_period === "two_months"
            ? new Decimal(amt).dividedBy(2).round().toNumber()
            : amt;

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

    const activeDependentsMap = new Map<string, number>();
    for (const dep of allDependents) {
      if (dep.status === "ACTIVE" && dep.employeeCode) {
        const depCode = dep.employeeCode.trim().toUpperCase();
        activeDependentsMap.set(depCode, (activeDependentsMap.get(depCode) || 0) + 1);
      }
    }

    // 4. Lắp ghép dữ liệu đầu vào cho Rule Engine (Liên kết NPT trực tiếp từ dữ liệu đã nạp)
    const payrollInputs: PayrollInputItem[] = targetEmployees.map((emp) => {
      const code = emp.employee_code?.trim();
      const name = emp.full_name?.trim().toLowerCase();
      const empId = emp.id?.trim();
      const att =
        (empId ? attendanceMap.get(empId) : undefined) ||
        (code ? attendanceMap.get(code) : undefined) ||
        (code ? attendanceMap.get(code.toLowerCase()) : undefined) ||
        (code ? attendanceMap.get(code.toUpperCase()) : undefined) ||
        (name ? attendanceMap.get(name) : undefined);

      const advance =
        (empId ? advancesMap.get(empId) : undefined) ||
        (code ? advancesMap.get(code) : undefined) ||
        (code ? advancesMap.get(code.toLowerCase()) : undefined) ||
        (code ? advancesMap.get(code.toUpperCase()) : undefined) ||
        (emp.username ? advancesMap.get(emp.username.toLowerCase()) : undefined) ||
        0;
      const contractSalary = Number(emp.base_salary || emp.salary || 10000000);
      const standardWorkDays = 26;

      // Đồng bộ chuẩn xác 100% từ Module Chấm công:
      // Nếu nhân viên có dữ liệu chấm công: lấy CHÍNH XÁC công thực tế (kể cả 0 công do vắng/nghỉ nhiều).
      // TUYỆT ĐỐI không fallback về 26 công nếu nhân viên có dữ liệu quẹt thẻ/vắng công!
      const actualWorkDays = att
        ? Number(att.totalWorkDays.toFixed(2))
        : standardWorkDays;
      const paidLeaveDays = att ? Number(att.paidLeaveDays.toFixed(2)) : 0;
      const otNormalHours = att ? Number(att.otNormalHours.toFixed(1)) : 0;
      const otWeekendHours = att ? Number(att.otWeekendHours.toFixed(1)) : 0;
      const otHolidayHours = att ? Number(att.otHolidayHours.toFixed(1)) : 0;

      const totalPaidDays = actualWorkDays + paidLeaveDays;
      const allowanceItems: { code: string; amount: number }[] = [];

      // Phụ cấp theo ngày làm việc thực tế:
      // Nếu nhân viên vắng trọn tháng (totalPaidDays = 0): Cắt 100% phụ cấp đi làm!
      if (totalPaidDays > 0) {
        // Tiền ăn trưa: tính theo số ngày đi làm thực tế (tối đa 730k/tháng theo TT 26/2015)
        const mealAmount =
          actualWorkDays >= standardWorkDays
            ? 730000
            : new Decimal(730000).dividedBy(standardWorkDays).times(actualWorkDays).round().toNumber();
        if (mealAmount > 0) {
          allowanceItems.push({ code: "MEAL", amount: mealAmount });
        }

        const posLower = String(emp.position || "").toLowerCase();
        const roleUpper = String(emp.role || "").toUpperCase();

        const isManagerOrAbove =
          roleUpper === "DEPARTMENT_HEAD" ||
          roleUpper === "MANAGER" ||
          roleUpper === "SUPER_ADMIN" ||
          posLower.includes("trưởng") ||
          posLower.includes("giám đốc") ||
          posLower.includes("lead");

        const hasUnexcusedAbsence = (att?.absentDays || 0) > 0;

        if (isManagerOrAbove) {
          const respAmount =
            totalPaidDays >= 14
              ? 2000000
              : new Decimal(2000000).dividedBy(standardWorkDays).times(totalPaidDays).round().toNumber();
          if (respAmount > 0) {
            allowanceItems.push({ code: "RESPONSIBILITY", amount: respAmount });
          }
          allowanceItems.push({ code: "PHONE", amount: 500000 });
        } else if (roleUpper === "ACCOUNTANT" || posLower.includes("kế toán")) {
          // Phụ cấp chuyên cần: Chỉ chi nếu không có ngày vắng không phép và đi làm đủ từ 20 công
          if (!hasUnexcusedAbsence && actualWorkDays >= 20) {
            allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
          }
          allowanceItems.push({ code: "PHONE", amount: 300000 });
        } else if (posLower.includes("kỹ sư") || posLower.includes("kỹ thuật") || posLower.includes("dev")) {
          if (!hasUnexcusedAbsence && actualWorkDays >= 20) {
            allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
          }
          allowanceItems.push({ code: "PHONE", amount: 300000 });
        } else {
          if (!hasUnexcusedAbsence && actualWorkDays >= 20) {
            allowanceItems.push({ code: "ATTENDANCE", amount: 500000 });
          }
          allowanceItems.push({ code: "TRANSPORT", amount: 300000 });
        }
      }

      let note = `Tổng hợp tự động tháng ${month}`;
      if (att && att.absentDays > 0) {
        note = `Vắng ${att.absentDays} ngày (Công thực tế: ${actualWorkDays}/${standardWorkDays})`;
      } else if (actualWorkDays < standardWorkDays) {
        note = `Công thực tế: ${actualWorkDays}/${standardWorkDays}`;
      }

      return {
        id: emp.id,
        employeeCode: emp.employee_code || "NV001",
        fullName: emp.full_name || "Nhân viên",
        department: emp.department || "Phòng Kỹ Thuật",
        region: "I",
        contractSalary,
        standardWorkDays,
        actualWorkDays,
        paidLeaveDays,
        allowanceItems,
        otNormalHours,
        otWeekendHours,
        otHolidayHours,
        dependents: activeDependentsMap.get((emp.employee_code || "").trim().toUpperCase()) ?? 0,
        advanceAmount: advance,
        note,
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
      const sourceEmp = targetEmployees.find(
        (e) =>
          (e.employee_code && e.employee_code.toLowerCase() === res.employeeCode?.toLowerCase()) ||
          (e.id && e.id === res.employeeCode) ||
          (e.full_name && e.full_name.toLowerCase() === res.fullName?.toLowerCase())
      );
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
        position: sourceEmp?.position || undefined,
        role: sourceEmp?.role || undefined,
        region: res.region,
        standardWorkDays,
        actualWorkDays,
        paidLeaveDays: res.paidLeaveDays,
        standardWorkHours,
        actualWorkHours,
        totalWorkHours,
        baseSalary: res.contractSalary,
        actualBaseSalary: res.actualBaseSalary !== undefined ? res.actualBaseSalary : res.contractSalary,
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
      totalActualBaseSalary: batchResult.summary.totalBaseSalary,
      totalBonus: 0,
      totalOtherDeductions: 0,
      totalNegativeClawback: 0,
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
  return decodeSessionCookie(sessionCookie?.value);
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
