import Decimal from 'decimal.js';
import { RawEmployeeRow, CalculatedEmployeePayroll, PayrollBatchSummary } from '@/types/bang-luong-hang-loat';
import { Period } from '@/types/tien-luong';
import { getConfig, getCurrentPeriod } from './hang-so-thue';
import { calculateAllowancesForPayroll, detectContractType } from './tinh-phu-cap';
import { AllowanceCalculationDetail } from '@/types/phu-cap';

/**
 * Tính bảng lương chi tiết cho 1 nhân viên bằng Decimal.js
 */
export function calculateEmployeePayroll(
  raw: RawEmployeeRow,
  period: Period = getCurrentPeriod()
): CalculatedEmployeePayroll {
  const config = getConfig(period);
  const baseSalaryD = new Decimal(Math.max(0, raw.baseSalary || 0)).round();
  let taxableAllowancesD = new Decimal(Math.max(0, raw.taxableAllowances || 0)).round();
  let nonTaxableAllowancesD = new Decimal(Math.max(0, raw.nonTaxableAllowances || 0)).round();
  let insuranceAllowanceD = new Decimal(0);
  let allowanceBreakdown: AllowanceCalculationDetail[] | undefined = undefined;

  const advanceAmountD = new Decimal(Math.max(0, raw.advanceAmount || 0)).round();
  const bonusAmountD = new Decimal(Math.max(0, raw.bonusAmount || 0)).round();
  const otherDeductionsD = new Decimal(Math.max(0, raw.otherDeductions || 0)).round();

  // 1. Tính toán ngày công và giờ làm việc
  const standardWorkDays = raw.standardWorkDays && raw.standardWorkDays > 0 ? raw.standardWorkDays : 26;
  const actualWorkDays = raw.actualWorkDays !== undefined ? Math.max(0, raw.actualWorkDays) : standardWorkDays;
  const paidLeaveDays = Math.max(0, raw.paidLeaveDays || 0);
  const standardWorkHours = standardWorkDays * 8;
  const actualWorkHours = new Decimal(actualWorkDays).times(8).toDecimalPlaces(1).toNumber();

  // Lương cơ bản theo ngày công thực tế (Prorated Base Salary)
  // Tổng ngày công hưởng lương = min(standardWorkDays, Ngày công thực tế + Ngày nghỉ hưởng nguyên lương)
  const totalPaidDaysD = Decimal.min(new Decimal(standardWorkDays), new Decimal(actualWorkDays).plus(paidLeaveDays));
  const actualBaseSalaryD = standardWorkDays > 0
    ? baseSalaryD.dividedBy(standardWorkDays).times(totalPaidDaysD).round()
    : baseSalaryD;

  // Đơn giá lương giờ (chuẩn standardWorkDays ngày công x 8h = standardWorkHours giờ)
  const hourlyRateD = baseSalaryD.greaterThan(0)
    ? baseSalaryD.dividedBy(standardWorkHours)
    : new Decimal(0);

  // 2. Tính Overtime (OT) & Làm việc ban đêm (+30%, 210%, 270%, 390%) bằng Decimal.js
  const otNormalHours = new Decimal(Math.max(0, raw.otNormalHours || 0));
  const otWeekendHours = new Decimal(Math.max(0, raw.otWeekendHours || 0));
  const otHolidayHours = new Decimal(Math.max(0, raw.otHolidayHours || 0));
  const nightHours = new Decimal(Math.max(0, raw.nightHours || 0));
  const otNightNormalHours = new Decimal(Math.max(0, raw.otNightNormalHours || 0));
  const otNightWeekendHours = new Decimal(Math.max(0, raw.otNightWeekendHours || 0));
  const otNightHolidayHours = new Decimal(Math.max(0, raw.otNightHolidayHours || 0));
  const totalOTHoursD = otNormalHours
    .plus(otWeekendHours)
    .plus(otHolidayHours)
    .plus(otNightNormalHours)
    .plus(otNightWeekendHours)
    .plus(otNightHolidayHours);
  const totalWorkHoursD = new Decimal(actualWorkHours).plus(totalOTHoursD);

  // Làm đêm chuẩn 22h-06h (+30% theo Điều 98 BLLĐ 2019 - Phần chênh +30% được miễn thuế TNCN theo TT 111/2013)
  const nightAllowanceAmountD = nightHours.times(hourlyRateD).times(0.3).round();

  // Ngày thường 150%: 100% chịu thuế, 50% miễn thuế
  const otNormalTaxableD = otNormalHours.times(hourlyRateD).times(1.0).round();
  const otNormalExemptD = otNormalHours.times(hourlyRateD).times(0.5).round();
  const otNormalAmountD = otNormalTaxableD.plus(otNormalExemptD);

  // Cuối tuần 200%: 100% chịu thuế, 100% miễn thuế
  const otWeekendTaxableD = otWeekendHours.times(hourlyRateD).times(1.0).round();
  const otWeekendExemptD = otWeekendHours.times(hourlyRateD).times(1.0).round();
  const otWeekendAmountD = otWeekendTaxableD.plus(otWeekendExemptD);

  // Ngày lễ 300%: 100% chịu thuế, 200% miễn thuế
  const otHolidayTaxableD = otHolidayHours.times(hourlyRateD).times(1.0).round();
  const otHolidayExemptD = otHolidayHours.times(hourlyRateD).times(2.0).round();
  const otHolidayAmountD = otHolidayTaxableD.plus(otHolidayExemptD);

  // OT Đêm ngày thường 210%: 100% chịu thuế, 110% miễn thuế
  const otNightNormalTaxableD = otNightNormalHours.times(hourlyRateD).times(1.0).round();
  const otNightNormalExemptD = otNightNormalHours.times(hourlyRateD).times(1.1).round();
  const otNightNormalAmountD = otNightNormalTaxableD.plus(otNightNormalExemptD);

  // OT Đêm cuối tuần 270%: 100% chịu thuế, 170% miễn thuế
  const otNightWeekendTaxableD = otNightWeekendHours.times(hourlyRateD).times(1.0).round();
  const otNightWeekendExemptD = otNightWeekendHours.times(hourlyRateD).times(1.7).round();
  const otNightWeekendAmountD = otNightWeekendTaxableD.plus(otNightWeekendExemptD);

  // OT Đêm ngày lễ 390%: 100% chịu thuế, 290% miễn thuế
  const otNightHolidayTaxableD = otNightHolidayHours.times(hourlyRateD).times(1.0).round();
  const otNightHolidayExemptD = otNightHolidayHours.times(hourlyRateD).times(2.9).round();
  const otNightHolidayAmountD = otNightHolidayTaxableD.plus(otNightHolidayExemptD);

  const totalOTAmountD = otNormalAmountD
    .plus(otWeekendAmountD)
    .plus(otHolidayAmountD)
    .plus(otNightNormalAmountD)
    .plus(otNightWeekendAmountD)
    .plus(otNightHolidayAmountD);
  const otExemptAmountD = otNormalExemptD
    .plus(otWeekendExemptD)
    .plus(otHolidayExemptD)
    .plus(otNightNormalExemptD)
    .plus(otNightWeekendExemptD)
    .plus(otNightHolidayExemptD);
  const otTaxableAmountD = otNormalTaxableD
    .plus(otWeekendTaxableD)
    .plus(otHolidayTaxableD)
    .plus(otNightNormalTaxableD)
    .plus(otNightWeekendTaxableD)
    .plus(otNightHolidayTaxableD);

  // Tính phụ cấp theo tổng thu nhập chịu thuế khác đầy đủ (Lương CB thực tế + OT chịu thuế + Thưởng)
  if (totalPaidDaysD.equals(0)) {
    taxableAllowancesD = new Decimal(0);
    nonTaxableAllowancesD = new Decimal(0);
    insuranceAllowanceD = new Decimal(0);
    allowanceBreakdown = [];
  } else if (raw.allowanceItems && raw.allowanceItems.length > 0) {
    const baseOtherTaxableD = actualBaseSalaryD.plus(otTaxableAmountD).plus(bonusAmountD);
    const alwRes = calculateAllowancesForPayroll(raw.allowanceItems, baseOtherTaxableD.toNumber());
    taxableAllowancesD = new Decimal(alwRes.totalTaxable);
    nonTaxableAllowancesD = new Decimal(alwRes.totalTaxExempt);
    insuranceAllowanceD = new Decimal(alwRes.totalInsuranceSubject);
    allowanceBreakdown = alwRes.items;
  } else {
    const defaultItems: AllowanceCalculationDetail[] = [];
    if (nonTaxableAllowancesD.greaterThan(0)) {
      defaultItems.push({
        code: "MEAL",
        name: "Phụ cấp miễn thuế (Ăn trưa, xăng xe, điện thoại...)",
        category: "tax_exempt",
        totalAmount: nonTaxableAllowancesD.toNumber(),
        taxExemptAmount: nonTaxableAllowancesD.toNumber(),
        taxableAmount: 0,
        excessTaxableAmount: 0,
        insuranceSubjectAmount: 0,
        isInsuranceSubject: false,
        note: "Các khoản phụ cấp được miễn thuế TNCN theo luật",
      });
    }
    if (taxableAllowancesD.greaterThan(0)) {
      defaultItems.push({
        code: "RESPONSIBILITY",
        name: "Phụ cấp chịu thuế (Trách nhiệm, chuyên cần, chức vụ...)",
        category: "taxable",
        totalAmount: taxableAllowancesD.toNumber(),
        taxExemptAmount: 0,
        taxableAmount: taxableAllowancesD.toNumber(),
        excessTaxableAmount: 0,
        insuranceSubjectAmount: 0,
        isInsuranceSubject: false,
        note: "Các khoản phụ cấp tính vào thu nhập chịu thuế TNCN",
      });
    }
    allowanceBreakdown = defaultItems;
  }

  // 3. Tổng thu nhập Gross = Lương CB thực tế + Phụ cấp chịu thuế + Phụ cấp miễn thuế + Tiền OT + Phụ cấp làm đêm 30% + Tiền Thưởng/KPI
  const grossSalaryD = actualBaseSalaryD
    .plus(taxableAllowancesD)
    .plus(nonTaxableAllowancesD)
    .plus(totalOTAmountD)
    .plus(nightAllowanceAmountD)
    .plus(bonusAmountD);

  // 4. Nhận diện loại Hợp đồng & Đối tượng Thử việc / Vãng lai / Thời vụ (Điều 25 TT 111/2013)
  const contractType = detectContractType({
    contractType: raw.contractType,
    position: raw.position,
    role: raw.role,
    note: raw.note,
  });
  const isProbationOrCollaborator =
    contractType === 'PROBATION' || contractType === 'COLLABORATOR' || contractType === 'SEASONAL';

  // Kiểm tra quy định nghỉ không hưởng lương từ 14 ngày làm việc trở lên trong tháng (Khoản 3 Điều 85 Luật BHXH & QĐ 595/QĐ-BHXH)
  const unpaidLeaveDays = Decimal.max(0, new Decimal(standardWorkDays).minus(totalPaidDaysD)).toNumber();
  const isInsuranceExemptDueToUnpaidLeave =
    !isProbationOrCollaborator && (unpaidLeaveDays >= 14 || totalPaidDaysD.lessThan(14));

  // 5. Bảo hiểm bắt buộc (dùng config.insuranceConfig: 10.5% NLĐ, 21.5% DN)
  let bhxhEmployeeD = new Decimal(0);
  let bhytEmployeeD = new Decimal(0);
  let bhtnEmployeeD = new Decimal(0);
  let totalInsuranceEmployeeD = new Decimal(0);

  let bhxhEmployerD = new Decimal(0);
  let bhytEmployerD = new Decimal(0);
  let bhtnEmployerD = new Decimal(0);
  let bhtnldEmployerD = new Decimal(0);
  let totalInsuranceEmployerD = new Decimal(0);

  if (!isProbationOrCollaborator && !isInsuranceExemptDueToUnpaidLeave && baseSalaryD.greaterThan(0) && grossSalaryD.greaterThan(0)) {
    const bhxhCapD = new Decimal(config.insuranceConfig.insuranceCap);
    const bhtnCapValue = config.insuranceConfig.bhtnCap[raw.region] || config.insuranceConfig.bhtnCap['I'];
    const bhtnCapD = new Decimal(bhtnCapValue);

    const insuranceBaseD = baseSalaryD.plus(insuranceAllowanceD);
    const baseForBhxhBhytD = Decimal.min(insuranceBaseD, bhxhCapD);
    const baseForBhtnD = Decimal.min(insuranceBaseD, bhtnCapD);

    const empRates = config.insuranceConfig.employeeRates;
    const rawBhxhEmp = baseForBhxhBhytD.times(empRates.bhxh).round();
    const rawBhytEmp = baseForBhxhBhytD.times(empRates.bhyt).round();
    const rawBhtnEmp = baseForBhtnD.times(empRates.bhtn).round();
    const rawEmpTotal = rawBhxhEmp.plus(rawBhytEmp).plus(rawBhtnEmp);

    if (rawEmpTotal.greaterThan(grossSalaryD) && rawEmpTotal.greaterThan(0)) {
      const ratioD = grossSalaryD.dividedBy(rawEmpTotal);
      bhxhEmployeeD = rawBhxhEmp.times(ratioD).round();
      bhytEmployeeD = rawBhytEmp.times(ratioD).round();
      bhtnEmployeeD = Decimal.max(0, grossSalaryD.minus(bhxhEmployeeD).minus(bhytEmployeeD));
      totalInsuranceEmployeeD = bhxhEmployeeD.plus(bhytEmployeeD).plus(bhtnEmployeeD);
    } else {
      bhxhEmployeeD = rawBhxhEmp;
      bhytEmployeeD = rawBhytEmp;
      bhtnEmployeeD = rawBhtnEmp;
      totalInsuranceEmployeeD = rawEmpTotal;
    }

    const emprRates = config.insuranceConfig.employerRates;
    bhxhEmployerD = baseForBhxhBhytD.times(emprRates.bhxh).round();
    bhytEmployerD = baseForBhxhBhytD.times(emprRates.bhyt).round();
    bhtnEmployerD = baseForBhtnD.times(emprRates.bhtn).round();
    bhtnldEmployerD = baseForBhxhBhytD.times(emprRates.bhtnld ?? 0.005).round();
    totalInsuranceEmployerD = bhxhEmployerD
      .plus(bhytEmployerD)
      .plus(bhtnEmployerD)
      .plus(bhtnldEmployerD);
  }

  // Tổng chi phí của doanh nghiệp cho nhân viên này = Gross + BH DN đóng
  const totalEmployerCostD = grossSalaryD.plus(totalInsuranceEmployerD);

  // 6. Giảm trừ gia cảnh & Thuế TNCN (Miễn thuế phụ cấp làm đêm 30% & chênh lệch OT)
  const totalExemptIncomeD = nonTaxableAllowancesD.plus(otExemptAmountD).plus(nightAllowanceAmountD);
  const taxableIncomeD = Decimal.max(0, grossSalaryD.minus(totalExemptIncomeD));

  let personalDeductionD = new Decimal(0);
  let dependentDeductionD = new Decimal(0);
  let totalDeductionsD = new Decimal(0);
  let assessableIncomeD = new Decimal(0);
  let pitAmountD = new Decimal(0);
  let taxCalculationMethod: 'PROGRESSIVE' | 'FLAT_10' = 'PROGRESSIVE';
  const dependentsCount = Math.max(0, Math.floor(raw.dependents || 0));

  if (isProbationOrCollaborator) {
    taxCalculationMethod = 'FLAT_10';
    assessableIncomeD = taxableIncomeD;
    if (taxableIncomeD.greaterThanOrEqualTo(2000000)) {
      pitAmountD = taxableIncomeD.times(0.10).round();
    }
  } else {
    taxCalculationMethod = 'PROGRESSIVE';
    personalDeductionD = new Decimal(config.taxConfig.personalDeduction);
    dependentDeductionD = new Decimal(config.taxConfig.dependentDeduction).times(dependentsCount);
    totalDeductionsD = personalDeductionD.plus(dependentDeductionD);

    assessableIncomeD = Decimal.max(
      0,
      taxableIncomeD.minus(totalInsuranceEmployeeD).minus(totalDeductionsD)
    );

    if (assessableIncomeD.greaterThan(0)) {
      for (const bracket of config.taxConfig.brackets) {
        const bMinD = new Decimal(bracket.min);
        const bMaxD = new Decimal(bracket.max);
        if (assessableIncomeD.greaterThan(bMinD)) {
          const taxableInBracketD = Decimal.min(assessableIncomeD, bMaxD).minus(bMinD);
          pitAmountD = pitAmountD.plus(taxableInBracketD.times(bracket.rate));
        }
      }
    }
    pitAmountD = pitAmountD.round();
  }

  // 7. Lương Net và Thực lĩnh (Xử lý âm / Nợ lương kỳ sau - Clawback)
  const netSalaryD = Decimal.max(0, grossSalaryD.minus(totalInsuranceEmployeeD).minus(pitAmountD));
  const finalTakeHomeD = netSalaryD.minus(advanceAmountD).minus(otherDeductionsD).round();
  const isNegativeTakeHome = finalTakeHomeD.lessThan(0);
  const clawbackAmount = isNegativeTakeHome ? finalTakeHomeD.abs().toNumber() : 0;

  return {
    rowNumber: raw.rowNumber,
    employeeCode: raw.employeeCode || `NV${String(raw.rowNumber).padStart(3, '0')}`,
    fullName: raw.fullName || 'Chưa đặt tên',
    department: raw.department || 'Chung',
    position: raw.position,
    role: raw.role,
    region: raw.region || 'I',
    contractType,

    // Ngày công & Giờ làm việc
    standardWorkDays,
    actualWorkDays,
    paidLeaveDays,
    unpaidLeaveDays,
    standardWorkHours,
    actualWorkHours,
    totalWorkHours: totalWorkHoursD.toDecimalPlaces(1).toNumber(),

    baseSalary: baseSalaryD.toNumber(),
    actualBaseSalary: actualBaseSalaryD.toNumber(),
    taxableAllowances: taxableAllowancesD.toNumber(),
    nonTaxableAllowances: nonTaxableAllowancesD.toNumber(),
    totalAllowances: taxableAllowancesD.plus(nonTaxableAllowancesD).toNumber(),
    bonusAmount: bonusAmountD.toNumber(),
    allowanceBreakdown,

    hourlyRate: hourlyRateD.round().toNumber(),
    otNormalHours: otNormalHours.toDecimalPlaces(1).toNumber(),
    otWeekendHours: otWeekendHours.toDecimalPlaces(1).toNumber(),
    otHolidayHours: otHolidayHours.toDecimalPlaces(1).toNumber(),
    nightHours: nightHours.toDecimalPlaces(1).toNumber(),
    otNightNormalHours: otNightNormalHours.toDecimalPlaces(1).toNumber(),
    otNightWeekendHours: otNightWeekendHours.toDecimalPlaces(1).toNumber(),
    otNightHolidayHours: otNightHolidayHours.toDecimalPlaces(1).toNumber(),
    totalOTHours: totalOTHoursD.toDecimalPlaces(1).toNumber(),
    otNormalAmount: otNormalAmountD.toNumber(),
    otWeekendAmount: otWeekendAmountD.toNumber(),
    otHolidayAmount: otHolidayAmountD.toNumber(),
    nightAllowanceAmount: nightAllowanceAmountD.toNumber(),
    otNightNormalAmount: otNightNormalAmountD.toNumber(),
    otNightWeekendAmount: otNightWeekendAmountD.toNumber(),
    otNightHolidayAmount: otNightHolidayAmountD.toNumber(),
    totalOTAmount: totalOTAmountD.toNumber(),
    otExemptAmount: otExemptAmountD.toNumber(),
    otTaxableAmount: otTaxableAmountD.toNumber(),

    grossSalary: grossSalaryD.toNumber(),

    bhxhEmployee: bhxhEmployeeD.toNumber(),
    bhytEmployee: bhytEmployeeD.toNumber(),
    bhtnEmployee: bhtnEmployeeD.toNumber(),
    totalInsuranceEmployee: totalInsuranceEmployeeD.toNumber(),
    isInsuranceExemptDueToUnpaidLeave,

    bhxhEmployer: bhxhEmployerD.toNumber(),
    bhytEmployer: bhytEmployerD.toNumber(),
    bhtnEmployer: bhtnEmployerD.toNumber(),
    bhtnldEmployer: bhtnldEmployerD.toNumber(),
    totalInsuranceEmployer: totalInsuranceEmployerD.toNumber(),
    totalEmployerCost: totalEmployerCostD.toNumber(),

    personalDeduction: personalDeductionD.toNumber(),
    dependentsCount,
    dependentDeduction: dependentDeductionD.toNumber(),
    totalDeductions: totalDeductionsD.toNumber(),

    taxCalculationMethod,
    taxableIncome: taxableIncomeD.toNumber(),
    assessableIncome: assessableIncomeD.toNumber(),
    pitAmount: pitAmountD.toNumber(),

    advanceAmount: advanceAmountD.toNumber(),
    otherDeductions: otherDeductionsD.toNumber(),
    netSalary: netSalaryD.toNumber(),
    finalTakeHome: finalTakeHomeD.toNumber(),
    isNegativeTakeHome,
    clawbackAmount,

    lateCount: raw.lateCount,
    unexcusedAbsenceDays: raw.unexcusedAbsenceDays,
    attendanceDeductionAmount: raw.attendanceDeductionAmount,

    bankAccountNumber: raw.bankAccountNumber,
    bankName: raw.bankName,
    note: raw.note,
  };
}

/**
 * Xử lý tính toán danh sách theo batch (không block UI) — Dùng Decimal.js 100%
 */
export async function calculatePayrollBatchAsync(
  rawList: RawEmployeeRow[],
  period: Period = getCurrentPeriod(),
  onProgress?: (percent: number, current: number, total: number) => void
): Promise<{
  calculatedList: CalculatedEmployeePayroll[];
  summary: PayrollBatchSummary;
}> {
  const total = rawList.length;
  const calculatedList: CalculatedEmployeePayroll[] = [];
  const chunkSize = 25;

  for (let i = 0; i < total; i += chunkSize) {
    const chunk = rawList.slice(i, i + chunkSize);
    for (const raw of chunk) {
      calculatedList.push(calculateEmployeePayroll(raw, period));
    }

    if (onProgress) {
      const current = Math.min(i + chunkSize, total);
      const percent = Math.round((current / total) * 100);
      onProgress(percent, current, total);
    }

    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  let totalGrossD = new Decimal(0);
  let totalBaseSalaryD = new Decimal(0);
  let totalActualBaseSalaryD = new Decimal(0);
  let totalBonusD = new Decimal(0);
  let totalOtherDeductionsD = new Decimal(0);
  let totalNegativeClawbackD = new Decimal(0);
  let totalAllowancesD = new Decimal(0);
  let totalTaxExemptAllowancesD = new Decimal(0);
  let totalTaxableAllowancesD = new Decimal(0);
  let totalOTAmountD = new Decimal(0);
  let totalOTExemptD = new Decimal(0);
  let totalNightAllowanceD = new Decimal(0);
  let totalEmployeeInsuranceD = new Decimal(0);
  let totalEmployerInsuranceD = new Decimal(0);
  let totalEmployerCostD = new Decimal(0);
  let totalPITD = new Decimal(0);
  let totalAdvanceD = new Decimal(0);
  let totalNetD = new Decimal(0);
  let totalFinalTakeHomeD = new Decimal(0);
  let totalBankPayoutD = new Decimal(0);
  const departments: { [dept: string]: number } = {};

  for (const emp of calculatedList) {
    totalGrossD = totalGrossD.plus(emp.grossSalary);
    totalBaseSalaryD = totalBaseSalaryD.plus(emp.baseSalary);
    totalActualBaseSalaryD = totalActualBaseSalaryD.plus(emp.actualBaseSalary);
    totalBonusD = totalBonusD.plus(emp.bonusAmount || 0);
    totalOtherDeductionsD = totalOtherDeductionsD.plus(emp.otherDeductions || 0);
    if (emp.isNegativeTakeHome && emp.clawbackAmount) {
      totalNegativeClawbackD = totalNegativeClawbackD.plus(emp.clawbackAmount);
    }
    totalAllowancesD = totalAllowancesD.plus(emp.totalAllowances);
    totalTaxExemptAllowancesD = totalTaxExemptAllowancesD.plus(emp.nonTaxableAllowances);
    totalTaxableAllowancesD = totalTaxableAllowancesD.plus(emp.taxableAllowances);
    totalOTAmountD = totalOTAmountD.plus(emp.totalOTAmount);
    totalOTExemptD = totalOTExemptD.plus(emp.otExemptAmount);
    totalNightAllowanceD = totalNightAllowanceD.plus(emp.nightAllowanceAmount || 0);
    totalEmployeeInsuranceD = totalEmployeeInsuranceD.plus(emp.totalInsuranceEmployee);
    totalEmployerInsuranceD = totalEmployerInsuranceD.plus(emp.totalInsuranceEmployer);
    totalEmployerCostD = totalEmployerCostD.plus(emp.totalEmployerCost);
    totalPITD = totalPITD.plus(emp.pitAmount);
    totalAdvanceD = totalAdvanceD.plus(emp.advanceAmount);
    totalNetD = totalNetD.plus(emp.netSalary);
    totalFinalTakeHomeD = totalFinalTakeHomeD.plus(emp.finalTakeHome);
    if ((emp.finalTakeHome || 0) > 0) {
      totalBankPayoutD = totalBankPayoutD.plus(emp.finalTakeHome);
    }

    const dept = emp.department || 'Chung';
    departments[dept] = (departments[dept] || 0) + 1;
  }

  return {
    calculatedList,
    summary: {
      period,
      totalEmployees: calculatedList.length,
      totalGross: totalGrossD.toNumber(),
      totalBaseSalary: totalBaseSalaryD.toNumber(),
      totalActualBaseSalary: totalActualBaseSalaryD.toNumber(),
      totalBonus: totalBonusD.toNumber(),
      totalOtherDeductions: totalOtherDeductionsD.toNumber(),
      totalNegativeClawback: totalNegativeClawbackD.toNumber(),
      totalAllowances: totalAllowancesD.toNumber(),
      totalTaxExemptAllowances: totalTaxExemptAllowancesD.toNumber(),
      totalTaxableAllowances: totalTaxableAllowancesD.toNumber(),
      totalOTAmount: totalOTAmountD.toNumber(),
      totalOTExempt: totalOTExemptD.toNumber(),
      totalNightAllowance: totalNightAllowanceD.toNumber(),
      totalEmployeeInsurance: totalEmployeeInsuranceD.toNumber(),
      totalEmployerInsurance: totalEmployerInsuranceD.toNumber(),
      totalEmployerCost: totalEmployerCostD.toNumber(),
      totalPIT: totalPITD.toNumber(),
      totalAdvance: totalAdvanceD.toNumber(),
      totalNet: totalNetD.toNumber(),
      totalFinalTakeHome: totalFinalTakeHomeD.toNumber(),
      totalBankPayout: totalBankPayoutD.toNumber(),
      departments,
    },
  };
}
