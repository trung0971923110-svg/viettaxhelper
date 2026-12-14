import { NextResponse } from "next/server";
import Decimal from "decimal.js";
import { z } from "zod";
import { extractUserFromRequest, AuthenticatedUser } from "@/lib/xac-thuc/phan-quyen";
import { getEmployees, getSalaryAdvances, getDependentsList } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { getCompanyHolidaysFromSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { isDefaultVnHoliday } from "@/lib/tien-ich/thoi-gian-vn";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import {
  CURRENT_TAX_POLICY_2026,
  CURRENT_TAX_POLICY_H2_2026,
  PayrollInputItem,
  processPayrollBatch,
} from "@/lib/tinh-thue/dong-co-quy-tac-thue";
import {
  isManagerOrAbove,
  detectContractType,
  calculateAttendanceAllowanceAfterDeduction,
} from "@/lib/tinh-thue/tinh-phu-cap";
import { RawEmployeeRow, CalculatedEmployeePayroll, PayrollBatchSummary } from "@/types/bang-luong-hang-loat";
import { Period } from "@/types/tien-luong";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const GeneratePayrollSchema = z.object({
  month: z.string().regex(MONTH_REGEX, "Định dạng kỳ lương month phải là YYYY-MM").optional(),
  period: z.enum(["H1_2026", "H2_2026"]).optional(),
});

function getVnCurrentMonthKey(): string {
  const vnDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
  return vnDate.slice(0, 7);
}

function getNextMonthKey(monthStr: string): string {
  if (!MONTH_REGEX.test(monthStr)) return "";
  const [yStr, mStr] = monthStr.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (m === 12) return `${y + 1}-01`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
}

function isVietnamHolidayDate(
  dateStr?: string | null,
  leaveType?: string | null,
  note?: string | null,
  holidayDateSet?: Set<string>
): boolean {
  if (leaveType === "L") return true;
  if (note && /nghỉ lễ|tết|300%/i.test(note)) return true;
  if (!dateStr || dateStr.length < 10) return false;
  if (holidayDateSet?.has(dateStr)) return true;
  return isDefaultVnHoliday(dateStr);
}

async function generatePayroll(
  options: { month?: string; period?: Period },
  user: AuthenticatedUser
) {
  try {
    const month = options.month || getVnCurrentMonthKey();
    const period: Period = options.period || (Number(month.slice(5, 7)) >= 7 ? "H2_2026" : "H1_2026");
    // Áp dụng chuẩn luật Thuế TNCN hiện hành (NQ 954/2020: 11tr bản thân, 4.4tr người phụ thuộc) cho cả H1 và H2
    const policy = period === "H2_2026" ? CURRENT_TAX_POLICY_H2_2026 : CURRENT_TAX_POLICY_2026;

    // 1. Đọc song song nhân sự, bảng công tháng (chỉ đọc/tính RAM, không MERGE ngược), tạm ứng, NPT & ngày lễ trong 1 lượt Promise.all
    const [allEmployees, attendanceSummary, allAdvances, allDependents, companyHolidays] = await Promise.all([
      getEmployees(),
      calculateMonthlyAttendance(month, undefined, { syncSql: false }),
      getSalaryAdvances(),
      getDependentsList(),
      getCompanyHolidaysFromSql(),
    ]);
    const holidayDateSet = new Set(companyHolidays.map((h) => h.date));

    const activeEmployees = allEmployees.filter((emp) => {
      const roleUpper = String(emp.role || "").toUpperCase();
      return (
        roleUpper !== "SUPER_ADMIN" &&
        emp.username !== "admin" &&
        emp.employee_code !== "ADMIN01" &&
        emp.status !== "inactive"
      );
    });

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    const isAccountant = roleUpper === "ACCOUNTANT";

    // Phân quyền bảo mật (chống IDOR): Chỉ lọc theo mã định danh duy nhất (id, employee_code, username), KHÔNG lọc theo full_name
    let targetEmployees = activeEmployees;
    if (!isAdmin && !isAccountant) {
      const matchSelf = (emp: { id?: string; employee_code?: string | null; username?: string | null }) =>
        (user.id && emp.id === user.id) ||
        (user.employee_code && emp.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
        (user.username &&
          (emp.username?.toLowerCase() === user.username.toLowerCase() ||
            emp.employee_code?.toLowerCase() === user.username.toLowerCase()));

      targetEmployees = activeEmployees.filter(matchSelf);
      if (targetEmployees.length === 0) {
        targetEmployees = allEmployees.filter((emp) => emp.status !== "inactive" && matchSelf(emp));
      }
    }

    // Nhóm quẹt công CHỈ theo employee_id / employee_code (tuyệt đối không gộp theo full_name)
    interface EmpAttendanceItem {
      totalWorkDays: Decimal;
      paidLeaveDays: Decimal;
      unpaidLeaveDays: Decimal;
      absentDays: number;
      lateCount: number;
      otNormalHours: Decimal;
      otWeekendHours: Decimal;
      otHolidayHours: Decimal;
      nightHours: Decimal;
      otNightNormalHours: Decimal;
      otNightWeekendHours: Decimal;
      otNightHolidayHours: Decimal;
      hasAttendanceData: boolean;
    }

    const attendanceMap = new Map<string, EmpAttendanceItem>();

    for (const record of attendanceSummary.records || []) {
      const idKey = record.employee_id?.trim();
      const codeKey = record.employee_code?.trim();

      let item =
        (idKey && attendanceMap.get(idKey)) ||
        (codeKey && attendanceMap.get(codeKey)) ||
        (codeKey && attendanceMap.get(codeKey.toLowerCase())) ||
        (codeKey && attendanceMap.get(codeKey.toUpperCase()));

      if (!item) {
        item = {
          totalWorkDays: new Decimal(0),
          paidLeaveDays: new Decimal(0),
          unpaidLeaveDays: new Decimal(0),
          absentDays: 0,
          lateCount: 0,
          otNormalHours: new Decimal(0),
          otWeekendHours: new Decimal(0),
          otHolidayHours: new Decimal(0),
          nightHours: new Decimal(0),
          otNightNormalHours: new Decimal(0),
          otNightWeekendHours: new Decimal(0),
          otNightHolidayHours: new Decimal(0),
          hasAttendanceData: true,
        };
      }

      // Tách rõ ngày đi làm thực tế vs ngày nghỉ phép hưởng lương (hỗ trợ cả trường hợp làm nửa buổi + nghỉ phép nửa buổi)
      const hasPunch = Boolean(record.time_in || record.time_out);
      const totalDayWork = new Decimal(record.work_day ?? 0);

      if (record.leave_type) {
        if (record.is_paid_leave) {
          if (hasPunch && totalDayWork.greaterThan(0)) {
            // Trường hợp vừa đi làm nửa buổi vừa hưởng phép nửa buổi
            const actualWork = Decimal.min(totalDayWork, new Decimal(0.5));
            const paidLeave = totalDayWork.minus(actualWork);
            item.totalWorkDays = item.totalWorkDays.plus(actualWork);
            item.paidLeaveDays = item.paidLeaveDays.plus(paidLeave.greaterThan(0) ? paidLeave : new Decimal(0.5));
          } else {
            // Nghỉ trọn ngày hoặc không quẹt thẻ
            item.paidLeaveDays = item.paidLeaveDays.plus(totalDayWork.greaterThan(0) ? totalDayWork : new Decimal(1));
          }
        } else {
          // Nghỉ không hưởng lương
          if (hasPunch && totalDayWork.greaterThan(0)) {
            // Có đi làm nửa buổi
            item.totalWorkDays = item.totalWorkDays.plus(totalDayWork);
            const unpaidPortion = new Decimal(1).minus(totalDayWork);
            if (unpaidPortion.greaterThan(0)) {
              item.unpaidLeaveDays = item.unpaidLeaveDays.plus(unpaidPortion);
            }
          } else {
            // Nghỉ không lương cả ngày hoặc nửa ngày
            const recUnknown = record as unknown as Record<string, unknown>;
            const isHalfDay =
              record.note?.includes("Nửa ngày") ||
              record.note?.includes("0.5") ||
              recUnknown.khong_cc?.toString().includes("0.5") ||
              recUnknown.session?.toString().includes("Buổi");
            item.unpaidLeaveDays = item.unpaidLeaveDays.plus(isHalfDay ? 0.5 : 1.0);
          }
        }
      } else {
        item.totalWorkDays = item.totalWorkDays.plus(totalDayWork);
      }

      if ((record.status === "absent" || (record.note && record.note.includes("Vắng không phép"))) && !hasPunch) {
        item.absentDays += 1;
      }

      const isLateRecord =
        Number(record.late_minutes || 0) > 0 ||
        record.status === "late" ||
        Boolean(record.note && record.note.includes("Đi muộn"));
      if (isLateRecord) {
        item.lateCount += 1;
      }

      const nightH = new Decimal(record.night_hours || 0);
      if (nightH.greaterThan(0)) {
        item.nightHours = item.nightHours.plus(nightH);
      }

      const otH = new Decimal(record.ovt_hours || 0);
      if (otH.greaterThan(0)) {
        const rawNightOtH = new Decimal(record.night_ot_hours || 0);
        const nightOtH = Decimal.min(otH, rawNightOtH.greaterThan(0) ? rawNightOtH : new Decimal(0));
        const dayOtH = Decimal.max(0, otH.minus(nightOtH));

        if (isVietnamHolidayDate(record.date, record.leave_type, record.note, holidayDateSet)) {
          if (dayOtH.greaterThan(0)) item.otHolidayHours = item.otHolidayHours.plus(dayOtH);
          if (nightOtH.greaterThan(0)) item.otNightHolidayHours = item.otNightHolidayHours.plus(nightOtH);
        } else if (record.day_of_week === "CN" || record.day_of_week === "Chủ Nhật") {
          if (dayOtH.greaterThan(0)) item.otWeekendHours = item.otWeekendHours.plus(dayOtH);
          if (nightOtH.greaterThan(0)) item.otNightWeekendHours = item.otNightWeekendHours.plus(nightOtH);
        } else {
          if (dayOtH.greaterThan(0)) item.otNormalHours = item.otNormalHours.plus(dayOtH);
          if (nightOtH.greaterThan(0)) item.otNightNormalHours = item.otNightNormalHours.plus(nightOtH);
        }
      }

      if (idKey) attendanceMap.set(idKey, item);
      if (codeKey) {
        attendanceMap.set(codeKey, item);
        attendanceMap.set(codeKey.toLowerCase(), item);
        attendanceMap.set(codeKey.toUpperCase(), item);
      }
    }

    // 3. Tổng hợp tạm ứng lương (EWA / Advance) bằng Decimal.js (hỗ trợ trừ kỳ 1 & kỳ 2 cho two_months)
    const advancesById = new Map<string, Decimal>();
    const advancesByCode = new Map<string, Decimal>();
    const bankByEmpKey = new Map<string, { bankAccountNumber?: string; bankName?: string }>();

    for (const adv of allAdvances) {
      if (adv.bank_account_number) {
        const bInfo = { bankAccountNumber: adv.bank_account_number, bankName: adv.bank_name };
        if (adv.employee_id) bankByEmpKey.set(adv.employee_id, bInfo);
        if (adv.employee_code) bankByEmpKey.set(adv.employee_code.trim().toUpperCase(), bInfo);
      }

      const isApproved = adv.status === "approved" || adv.status === "disbursed";
      if (!isApproved || !adv.month) continue;

      const isTwoMonths = adv.recovery_period === "two_months";
      const matchesRecoveryMonth = isTwoMonths
        ? adv.month === month || getNextMonthKey(adv.month) === month
        : adv.month === month;

      if (!matchesRecoveryMonth) continue;

      const rawAmt =
        adv.approved_amount !== undefined && adv.approved_amount !== null
          ? Number(adv.approved_amount)
          : Number(adv.advance_amount || 0);
      const amtD = new Decimal(Math.max(0, rawAmt));
      let installAmtD = amtD;
      if (isTwoMonths) {
        const firstHalfD = amtD.dividedBy(2).round();
        installAmtD = adv.month === month ? firstHalfD : amtD.minus(firstHalfD);
      }

      if (adv.employee_id) {
        advancesById.set(adv.employee_id, (advancesById.get(adv.employee_id) || new Decimal(0)).plus(installAmtD));
      }
      if (adv.employee_code) {
        const codeUpper = adv.employee_code.trim().toUpperCase();
        advancesByCode.set(codeUpper, (advancesByCode.get(codeUpper) || new Decimal(0)).plus(installAmtD));
      }
    }

    // Lọc người phụ thuộc đang hiệu lực trong kỳ (startDate <= month)
    const activeDependentsMap = new Map<string, number>();
    for (const dep of allDependents) {
      if (dep.status === "ACTIVE" && dep.employeeCode) {
        const startMonth = dep.startDate ? dep.startDate.slice(0, 7) : "";
        if (startMonth && startMonth > month) continue;
        const depCode = dep.employeeCode.trim().toUpperCase();
        activeDependentsMap.set(depCode, (activeDependentsMap.get(depCode) || 0) + 1);
      }
    }

    // 4. Lắp ghép dữ liệu đầu vào cho Rule Engine
    const payrollInputs: PayrollInputItem[] = targetEmployees.map((emp) => {
      const code = emp.employee_code?.trim();
      const empId = emp.id?.trim();
      const att =
        (empId ? attendanceMap.get(empId) : undefined) ||
        (code ? attendanceMap.get(code) : undefined) ||
        (code ? attendanceMap.get(code.toLowerCase()) : undefined) ||
        (code ? attendanceMap.get(code.toUpperCase()) : undefined);

      const advanceD =
        (empId ? advancesById.get(empId) : undefined) ||
        (code ? advancesByCode.get(code.toUpperCase()) : undefined) ||
        new Decimal(0);

      // Dùng ?? thay cho || để bảo toàn lương 0đ thực tế
      const contractSalary = Number(emp.base_salary ?? emp.salary ?? 0);
      const standardWorkDays = 26;

      // Không fallback mù thành 26 công nếu không có dữ liệu chấm công
      const actualWorkDays = att ? att.totalWorkDays.toDecimalPlaces(2).toNumber() : 0;
      const paidLeaveDays = att ? att.paidLeaveDays.toDecimalPlaces(2).toNumber() : 0;
      const otNormalHours = att ? att.otNormalHours.toDecimalPlaces(1).toNumber() : 0;
      const otWeekendHours = att ? att.otWeekendHours.toDecimalPlaces(1).toNumber() : 0;
      const otHolidayHours = att ? att.otHolidayHours.toDecimalPlaces(1).toNumber() : 0;
      const nightHours = att ? att.nightHours.toDecimalPlaces(1).toNumber() : 0;
      const otNightNormalHours = att ? att.otNightNormalHours.toDecimalPlaces(1).toNumber() : 0;
      const otNightWeekendHours = att ? att.otNightWeekendHours.toDecimalPlaces(1).toNumber() : 0;
      const otNightHolidayHours = att ? att.otNightHolidayHours.toDecimalPlaces(1).toNumber() : 0;

      const totalPaidDaysD = Decimal.min(
        new Decimal(standardWorkDays),
        new Decimal(actualWorkDays).plus(paidLeaveDays)
      );
      const lateCount = att?.lateCount || 0;
      const unexcusedAbsenceDays = att?.absentDays || 0;
      let attendanceDeductionAmount = 0;
      const allowanceItems: { code: string; amount: number; note?: string }[] = [];

      if (totalPaidDaysD.greaterThan(0)) {
        const mealAmount = new Decimal(730000)
          .dividedBy(standardWorkDays)
          .times(Decimal.min(standardWorkDays, actualWorkDays))
          .round()
          .toNumber();
        if (mealAmount > 0) {
          allowanceItems.push({ code: "MEAL", amount: mealAmount });
        }

        const posLower = String(emp.position || "").toLowerCase();
        const roleUpperEmp = String(emp.role || "").toUpperCase();
        const managerFlag = isManagerOrAbove({
          employeeCode: emp.employee_code ?? undefined,
          fullName: emp.full_name,
          department: emp.department ?? undefined,
          position: emp.position ?? undefined,
          role: emp.role ?? undefined,
        });

        const attendanceEval = calculateAttendanceAllowanceAfterDeduction({
          baseAmount: 500000,
          lateCount,
          unexcusedAbsenceDays,
        });

        if (managerFlag) {
          const respAmount = totalPaidDaysD.greaterThanOrEqualTo(14)
            ? 2000000
            : new Decimal(2000000).dividedBy(standardWorkDays).times(totalPaidDaysD).round().toNumber();
          if (respAmount > 0) {
            allowanceItems.push({ code: "RESPONSIBILITY", amount: respAmount });
          }
          allowanceItems.push({ code: "PHONE", amount: 500000 });
        } else if (
          roleUpperEmp === "ACCOUNTANT" ||
          posLower.includes("kế toán") ||
          posLower.includes("kỹ sư") ||
          posLower.includes("kỹ thuật") ||
          posLower.includes("dev")
        ) {
          attendanceDeductionAmount = attendanceEval.deductionAmount;
          if (attendanceEval.finalAmount > 0) {
            allowanceItems.push({
              code: "ATTENDANCE",
              amount: attendanceEval.finalAmount,
              note: attendanceEval.deductionNote,
            });
          }
          allowanceItems.push({ code: "PHONE", amount: 300000 });
        } else {
          attendanceDeductionAmount = attendanceEval.deductionAmount;
          if (attendanceEval.finalAmount > 0) {
            allowanceItems.push({
              code: "ATTENDANCE",
              amount: attendanceEval.finalAmount,
              note: attendanceEval.deductionNote,
            });
          }
          allowanceItems.push({ code: "TRANSPORT", amount: 300000 });
        }
      }

      const detectedContractType = detectContractType({
        contractType: emp.contract_type,
        position: emp.position,
        role: emp.role,
      });

      const noteParts: string[] = [];
      if (unexcusedAbsenceDays > 0) noteParts.push(`Vắng không phép ${unexcusedAbsenceDays} ngày`);
      if (lateCount > 0) noteParts.push(`Đi muộn ${lateCount} lần`);
      if (attendanceDeductionAmount > 0) {
        noteParts.push(`Trừ chuyên cần ${attendanceDeductionAmount.toLocaleString("vi-VN")} đ`);
      }
      let note = `Tổng hợp tự động tháng ${month}`;
      if (noteParts.length > 0) {
        note = `${noteParts.join(" • ")} (Công thực tế: ${actualWorkDays}/${standardWorkDays})`;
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
        nightHours,
        otNightNormalHours,
        otNightWeekendHours,
        otNightHolidayHours,
        dependents: activeDependentsMap.get((emp.employee_code || "").trim().toUpperCase()) ?? 0,
        advanceAmount: advanceD.round().toNumber(),
        contractType: detectedContractType,
        position: emp.position || undefined,
        role: emp.role || undefined,
        allowNegativeTakeHome: true,
        lateCount,
        unexcusedAbsenceDays,
        attendanceDeductionAmount,
        note,
      };
    });

    // 5. Xử lý qua Tax Rule Engine (Decimal.js 100%, chuẩn FLAT_10 & Clawback)
    const batchResult = await processPayrollBatch(payrollInputs, policy);

    const rawEmployees: RawEmployeeRow[] = payrollInputs.map((item, idx) => {
      const sourceEmp = targetEmployees.find(
        (e) => (e.id && e.id === item.id) || (e.employee_code && e.employee_code === item.employeeCode)
      );
      const bankFallback =
        (item.id ? bankByEmpKey.get(item.id) : undefined) ||
        (item.employeeCode ? bankByEmpKey.get(item.employeeCode.trim().toUpperCase()) : undefined);
      return {
        rowNumber: idx + 1,
        employeeCode: item.employeeCode,
        fullName: item.fullName,
        department: item.department || "Chung",
        position: sourceEmp?.position || undefined,
        role: sourceEmp?.role || undefined,
        contractType: item.contractType,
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
        nightHours: item.nightHours || 0,
        otNightNormalHours: item.otNightNormalHours || 0,
        otNightWeekendHours: item.otNightWeekendHours || 0,
        otNightHolidayHours: item.otNightHolidayHours || 0,
        dependents: item.dependents || 0,
        advanceAmount: item.advanceAmount || 0,
        lateCount: item.lateCount || 0,
        unexcusedAbsenceDays: item.unexcusedAbsenceDays || 0,
        attendanceDeductionAmount: item.attendanceDeductionAmount || 0,
        bankAccountNumber: sourceEmp?.bank_account_number || sourceEmp?.bankAccountNumber || bankFallback?.bankAccountNumber || undefined,
        bankName: sourceEmp?.bank_name || sourceEmp?.bankName || bankFallback?.bankName || undefined,
        note: item.note,
      };
    });

    const calculatedList: CalculatedEmployeePayroll[] = batchResult.results.map((res, idx) => {
      const sourceEmp = targetEmployees.find(
        (e) =>
          (e.employee_code && e.employee_code.toLowerCase() === res.employeeCode?.toLowerCase()) ||
          (e.id && e.id === res.employeeCode)
      );
      const bankFallback =
        (sourceEmp?.id ? bankByEmpKey.get(sourceEmp.id) : undefined) ||
        bankByEmpKey.get((res.employeeCode || "").trim().toUpperCase());
      const standardWorkDays = res.standardWorkDays || 26;
      const actualWorkDays = res.actualWorkDays ?? 0;
      const standardWorkHours = standardWorkDays * 8;
      const actualWorkHours = new Decimal(actualWorkDays).times(8).toDecimalPlaces(1).toNumber();
      const otNormalHours = res.otNormalHours || 0;
      const otWeekendHours = res.otWeekendHours || 0;
      const otHolidayHours = res.otHolidayHours || 0;
      const nightHours = res.nightHours || 0;
      const otNightNormalHours = res.otNightNormalHours || 0;
      const otNightWeekendHours = res.otNightWeekendHours || 0;
      const otNightHolidayHours = res.otNightHolidayHours || 0;
      const totalOTHours =
        res.totalOTHours ??
        new Decimal(otNormalHours)
          .plus(otWeekendHours)
          .plus(otHolidayHours)
          .plus(otNightNormalHours)
          .plus(otNightWeekendHours)
          .plus(otNightHolidayHours)
          .toDecimalPlaces(1)
          .toNumber();
      const totalWorkHours = new Decimal(actualWorkHours).plus(totalOTHours).toDecimalPlaces(1).toNumber();

      return {
        rowNumber: idx + 1,
        employeeCode: res.employeeCode,
        fullName: res.fullName,
        department: res.department,
        position: sourceEmp?.position || undefined,
        role: sourceEmp?.role || undefined,
        region: res.region,
        contractType: res.contractType,
        standardWorkDays,
        actualWorkDays,
        paidLeaveDays: res.paidLeaveDays,
        unpaidLeaveDays: res.unpaidLeaveDays,
        standardWorkHours,
        actualWorkHours,
        totalWorkHours,
        baseSalary: res.contractSalary,
        actualBaseSalary: res.actualBaseSalary,
        taxableAllowances: res.taxableAllowances,
        nonTaxableAllowances: res.nonTaxableAllowances,
        totalAllowances: res.totalAllowances,
        bonusAmount: res.bonusAmount,
        allowanceBreakdown: res.allowanceBreakdown,
        hourlyRate: res.hourlyRate,
        otNormalHours,
        otWeekendHours,
        otHolidayHours,
        nightHours,
        otNightNormalHours,
        otNightWeekendHours,
        otNightHolidayHours,
        totalOTHours,
        otNormalAmount: res.otNormalAmount,
        otWeekendAmount: res.otWeekendAmount,
        otHolidayAmount: res.otHolidayAmount,
        nightAllowanceAmount: res.nightAllowanceAmount,
        otNightNormalAmount: res.otNightNormalAmount,
        otNightWeekendAmount: res.otNightWeekendAmount,
        otNightHolidayAmount: res.otNightHolidayAmount,
        totalOTAmount: res.totalOTAmount,
        otExemptAmount: res.otExemptAmount,
        otTaxableAmount: res.otTaxableAmount,
        grossSalary: res.grossSalary,
        bhxhEmployee: res.bhxhEmployee,
        bhytEmployee: res.bhytEmployee,
        bhtnEmployee: res.bhtnEmployee,
        totalInsuranceEmployee: res.totalInsuranceEmployee,
        isInsuranceExemptDueToUnpaidLeave: res.isInsuranceExemptDueToUnpaidLeave,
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
        taxCalculationMethod: res.taxCalculationMethod,
        taxableIncome: res.taxableIncome,
        assessableIncome: res.assessableIncome,
        pitAmount: res.pitAmount,
        advanceAmount: res.advanceAmount,
        otherDeductions: res.otherDeductions,
        netSalary: res.netSalary,
        finalTakeHome: res.finalTakeHome,
        isNegativeTakeHome: res.isNegativeTakeHome,
        clawbackAmount: res.clawbackAmount,
        lateCount: res.lateCount || 0,
        unexcusedAbsenceDays: res.unexcusedAbsenceDays || 0,
        attendanceDeductionAmount: res.attendanceDeductionAmount || 0,
        bankAccountNumber:
          sourceEmp?.bank_account_number ||
          sourceEmp?.bankAccountNumber ||
          bankFallback?.bankAccountNumber ||
          undefined,
        bankName:
          sourceEmp?.bank_name ||
          sourceEmp?.bankName ||
          bankFallback?.bankName ||
          undefined,
        note: res.note,
      };
    });

    const totalContractBaseD = calculatedList.reduce((acc, r) => acc.plus(r.baseSalary), new Decimal(0));
    const totalBonusD = calculatedList.reduce((acc, r) => acc.plus(r.bonusAmount || 0), new Decimal(0));
    const totalOtherDedD = calculatedList.reduce((acc, r) => acc.plus(r.otherDeductions || 0), new Decimal(0));
    const totalClawbackD = calculatedList.reduce(
      (acc, r) => acc.plus(r.isNegativeTakeHome && r.clawbackAmount ? r.clawbackAmount : 0),
      new Decimal(0)
    );
    const totalBankPayoutD = calculatedList.reduce(
      (acc, r) => (r.finalTakeHome > 0 ? acc.plus(r.finalTakeHome) : acc),
      new Decimal(0)
    );

    const summary: PayrollBatchSummary = {
      period,
      totalEmployees: batchResult.summary.totalEmployees,
      totalGross: batchResult.summary.totalGross,
      totalBaseSalary: totalContractBaseD.round().toNumber(),
      totalActualBaseSalary: batchResult.summary.totalBaseSalary,
      totalBonus: totalBonusD.round().toNumber(),
      totalOtherDeductions: totalOtherDedD.round().toNumber(),
      totalNegativeClawback: totalClawbackD.round().toNumber(),
      totalAllowances: batchResult.summary.totalAllowances,
      totalTaxExemptAllowances: batchResult.summary.totalTaxExemptAllowances,
      totalTaxableAllowances: batchResult.summary.totalTaxableAllowances,
      totalOTAmount: batchResult.summary.totalOTAmount,
      totalOTExempt: batchResult.summary.totalOTExempt,
      totalNightAllowance: batchResult.summary.totalNightAllowance,
      totalEmployeeInsurance: batchResult.summary.totalEmployeeInsurance,
      totalEmployerInsurance: batchResult.summary.totalEmployerInsurance,
      totalEmployerCost: batchResult.summary.totalEmployerCost,
      totalPIT: batchResult.summary.totalPIT,
      totalAdvance: batchResult.summary.totalAdvance,
      totalNet: batchResult.summary.totalNet,
      totalFinalTakeHome: batchResult.summary.totalFinalTakeHome,
      totalBankPayout: totalBankPayoutD.round().toNumber(),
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
      { success: false, message: "Lỗi máy chủ khi trích xuất bảng lương từ chấm công" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const parsed = GeneratePayrollSchema.safeParse({
    month: searchParams.get("month") || undefined,
    period: searchParams.get("period") || undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Tham số kỳ lương không hợp lệ" },
      { status: 400 }
    );
  }
  return generatePayroll(parsed.data, user);
}

export async function POST(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  const rawBody = await request.json().catch(() => ({}));
  const parsed = GeneratePayrollSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: parsed.error.issues[0]?.message || "Tham số kỳ lương không hợp lệ" },
      { status: 400 }
    );
  }
  return generatePayroll(parsed.data, user);
}
