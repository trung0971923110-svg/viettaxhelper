import Decimal from 'decimal.js';
import { RawEmployeeRow, CalculatedEmployeePayroll, PayrollBatchSummary } from '@/types/bang-luong-hang-loat';
import { Period } from '@/types/tien-luong';
import { getConfig, getCurrentPeriod } from './hang-so-thue';
import { calculateAllowances } from './tinh-phu-cap';
import { AllowanceCalculationDetail } from '@/types/phu-cap';

/**
 * Tính bảng lương chi tiết cho 1 nhân viên bằng Decimal.js
 */
export function calculateEmployeePayroll(
  raw: RawEmployeeRow,
  period: Period = getCurrentPeriod()
): CalculatedEmployeePayroll {
  const config = getConfig(period);
  const baseSalaryD = new Decimal(Math.max(0, raw.baseSalary || 0));
  let taxableAllowancesD = new Decimal(Math.max(0, raw.taxableAllowances || 0));
  let nonTaxableAllowancesD = new Decimal(Math.max(0, raw.nonTaxableAllowances || 0));
  let insuranceAllowanceD = new Decimal(0);
  let allowanceBreakdown: AllowanceCalculationDetail[] | undefined = undefined;

  if (raw.allowanceItems && raw.allowanceItems.length > 0) {
    const alwRes = calculateAllowances(raw.allowanceItems, baseSalaryD.toNumber());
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

  const advanceAmountD = new Decimal(Math.max(0, raw.advanceAmount || 0));
  const bonusAmountD = new Decimal(Math.max(0, raw.bonusAmount || 0));
  const otherDeductionsD = new Decimal(Math.max(0, raw.otherDeductions || 0));

  // 1. Tính toán ngày công và giờ làm việc
  const standardWorkDays = raw.standardWorkDays && raw.standardWorkDays > 0 ? raw.standardWorkDays : 26;
  const actualWorkDays = raw.actualWorkDays !== undefined ? raw.actualWorkDays : standardWorkDays;
  const paidLeaveDays = raw.paidLeaveDays || 0;
  const standardWorkHours = standardWorkDays * 8;
  const actualWorkHours = Math.round(actualWorkDays * 8 * 10) / 10;

  // Lương cơ bản theo ngày công thực tế (Prorated Base Salary)
  // Tổng ngày công hưởng lương = Ngày công thực tế + Ngày nghỉ hưởng nguyên lương (phép năm, lễ tết...)
  const totalPaidDaysD = Decimal.min(new Decimal(standardWorkDays), new Decimal(actualWorkDays).plus(paidLeaveDays));
  const actualBaseSalaryD = standardWorkDays > 0
    ? baseSalaryD.dividedBy(standardWorkDays).times(totalPaidDaysD).round()
    : baseSalaryD;

  // Nếu người lao động không đi làm ngày nào trong tháng (0 công và 0 ngày nghỉ hưởng lương):
  // Cắt toàn bộ phụ cấp gắn với việc đi làm thực tế
  if (totalPaidDaysD.equals(0)) {
    taxableAllowancesD = new Decimal(0);
    nonTaxableAllowancesD = new Decimal(0);
    insuranceAllowanceD = new Decimal(0);
    allowanceBreakdown = [];
  }

  // Đơn giá lương giờ (chuẩn standardWorkDays ngày công x 8h = standardWorkHours giờ)
  const hourlyRateD = baseSalaryD.greaterThan(0)
    ? baseSalaryD.dividedBy(standardWorkHours)
    : new Decimal(0);

  // 2. Tính Overtime (OT)
  const otNormalHours = new Decimal(Math.max(0, raw.otNormalHours || 0));
  const otWeekendHours = new Decimal(Math.max(0, raw.otWeekendHours || 0));
  const otHolidayHours = new Decimal(Math.max(0, raw.otHolidayHours || 0));
  const totalOTHoursD = otNormalHours.plus(otWeekendHours).plus(otHolidayHours);
  const totalWorkHoursD = new Decimal(actualWorkHours).plus(totalOTHoursD);

  // Ngày thường 150%: 100% chịu thuế, 50% miễn thuế
  const otNormalAmountD = otNormalHours.times(hourlyRateD).times(1.5);
  const otNormalTaxableD = otNormalHours.times(hourlyRateD).times(1.0);
  const otNormalExemptD = otNormalHours.times(hourlyRateD).times(0.5);

  // Cuối tuần 200%: 100% chịu thuế, 100% miễn thuế
  const otWeekendAmountD = otWeekendHours.times(hourlyRateD).times(2.0);
  const otWeekendTaxableD = otWeekendHours.times(hourlyRateD).times(1.0);
  const otWeekendExemptD = otWeekendHours.times(hourlyRateD).times(1.0);

  // Ngày lễ 300%: 100% chịu thuế, 200% miễn thuế
  const otHolidayAmountD = otHolidayHours.times(hourlyRateD).times(3.0);
  const otHolidayTaxableD = otHolidayHours.times(hourlyRateD).times(1.0);
  const otHolidayExemptD = otHolidayHours.times(hourlyRateD).times(2.0);

  const totalOTAmountD = otNormalAmountD.plus(otWeekendAmountD).plus(otHolidayAmountD);
  const otExemptAmountD = otNormalExemptD.plus(otWeekendExemptD).plus(otHolidayExemptD);
  const otTaxableAmountD = otNormalTaxableD.plus(otWeekendTaxableD).plus(otHolidayTaxableD);

  // 3. Tổng thu nhập Gross = Lương CB thực tế + Phụ cấp chịu thuế + Phụ cấp miễn thuế + Tiền OT + Tiền Thưởng/KPI
  const grossSalaryD = actualBaseSalaryD
    .plus(taxableAllowancesD)
    .plus(nonTaxableAllowancesD)
    .plus(totalOTAmountD)
    .plus(bonusAmountD);

  // 4. Nhận diện loại Hợp đồng & Đối tượng Thử việc / Vãng lai / Thời vụ (Điều 25 TT 111/2013)
  const posLower = String(raw.position || '').toLowerCase();
  const roleLower = String(raw.role || '').toLowerCase();
  const noteLower = String(raw.note || '').toLowerCase();

  const isProbationOrCollaborator =
    raw.contractType === 'PROBATION' ||
    raw.contractType === 'COLLABORATOR' ||
    raw.contractType === 'SEASONAL' ||
    posLower.includes('thử việc') ||
    posLower.includes('thực tập') ||
    posLower.includes('cộng tác') ||
    posLower.includes('học việc') ||
    posLower.includes('thời vụ') ||
    roleLower.includes('probation') ||
    roleLower.includes('collaborator') ||
    roleLower.includes('intern') ||
    noteLower.includes('thử việc') ||
    noteLower.includes('vãng lai') ||
    noteLower.includes('cộng tác viên');

  const contractType = raw.contractType || (
    isProbationOrCollaborator
      ? (/thực tập|intern/i.test(posLower + roleLower) ? 'COLLABORATOR' : 'PROBATION')
      : 'OFFICIAL'
  );

  // Kiểm tra quy định nghỉ không hưởng lương từ 14 ngày làm việc trở lên trong tháng (Khoản 3 Điều 85 Luật BHXH & QĐ 595/QĐ-BHXH)
  const unpaidLeaveDays = Math.max(0, standardWorkDays - (actualWorkDays + paidLeaveDays));
  const isInsuranceExemptDueToUnpaidLeave = !isProbationOrCollaborator && unpaidLeaveDays >= 14;

  // 5. Bảo hiểm bắt buộc
  let bhxhEmployeeD = new Decimal(0);
  let bhytEmployeeD = new Decimal(0);
  let bhtnEmployeeD = new Decimal(0);
  let totalInsuranceEmployeeD = new Decimal(0);

  let bhxhEmployerD = new Decimal(0);
  let bhytEmployerD = new Decimal(0);
  let bhtnEmployerD = new Decimal(0);
  let bhtnldEmployerD = new Decimal(0);
  let totalInsuranceEmployerD = new Decimal(0);

  // Người thử việc/vãng lai HOẶC nghỉ không lương >= 14 ngày thì KHÔNG trích nộp BHXH trong tháng
  if (!isProbationOrCollaborator && !isInsuranceExemptDueToUnpaidLeave && baseSalaryD.greaterThan(0)) {
    // Mức trần đóng BHXH, BHYT (20 lần lương cơ sở)
    const bhxhCapD = new Decimal(config.insuranceConfig.insuranceCap);
    // Mức trần đóng BHTN (20 lần lương tối thiểu vùng)
    const bhtnCapValue = config.insuranceConfig.bhtnCap[raw.region] || config.insuranceConfig.bhtnCap['I'];
    const bhtnCapD = new Decimal(bhtnCapValue);

    // Lương làm căn cứ đóng BH (lương cơ bản theo HĐLĐ + các khoản phụ cấp đóng BH theo luật)
    const insuranceBaseD = baseSalaryD.plus(insuranceAllowanceD);
    const baseForBhxhBhytD = Decimal.min(insuranceBaseD, bhxhCapD);
    const baseForBhtnD = Decimal.min(insuranceBaseD, bhtnCapD);

    // Tỷ lệ đóng Người lao động (8% BHXH, 1.5% BHYT, 1% BHTN)
    bhxhEmployeeD = baseForBhxhBhytD.times(0.08);
    bhytEmployeeD = baseForBhxhBhytD.times(0.015);
    bhtnEmployeeD = baseForBhtnD.times(0.01);
    totalInsuranceEmployeeD = bhxhEmployeeD.plus(bhytEmployeeD).plus(bhtnEmployeeD);

    // Tỷ lệ đóng Người sử dụng lao động (17.5% BHXH, 3% BHYT, 1% BHTN, 0.5% BHTNLĐ-BNN = 22%)
    bhxhEmployerD = baseForBhxhBhytD.times(0.175);
    bhytEmployerD = baseForBhxhBhytD.times(0.03);
    bhtnEmployerD = baseForBhtnD.times(0.01);
    bhtnldEmployerD = baseForBhxhBhytD.times(0.005);
    totalInsuranceEmployerD = bhxhEmployerD
      .plus(bhytEmployerD)
      .plus(bhtnEmployerD)
      .plus(bhtnldEmployerD);
  }

  // Tổng chi phí của doanh nghiệp cho nhân viên này = Gross + BH DN đóng
  const totalEmployerCostD = grossSalaryD.plus(totalInsuranceEmployerD);

  // 6. Giảm trừ gia cảnh & Thuế TNCN
  // Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
  const totalExemptIncomeD = nonTaxableAllowancesD.plus(otExemptAmountD);
  const taxableIncomeD = Decimal.max(0, grossSalaryD.minus(totalExemptIncomeD));

  let personalDeductionD = new Decimal(0);
  let dependentDeductionD = new Decimal(0);
  let totalDeductionsD = new Decimal(0);
  let assessableIncomeD = new Decimal(0);
  let pitAmountD = new Decimal(0);
  let taxCalculationMethod: 'PROGRESSIVE' | 'FLAT_10' = 'PROGRESSIVE';
  const dependentsCount = Math.max(0, Math.floor(raw.dependents || 0));

  if (isProbationOrCollaborator) {
    // KHẤU TRỪ 10% TẠI NGUỒN THEO ĐIỀU 25 THÔNG TƯ 111/2013/TT-BTC
    // Đối với cá nhân không ký HĐLĐ hoặc ký HĐLĐ dưới 3 tháng (thử việc, vãng lai, cộng tác viên):
    // - Không tính giảm trừ bản thân (11tr) và không tính giảm trừ người phụ thuộc.
    // - Mức chi trả từ 2.000.000 đồng/lần trở lên phải khấu trừ thuế TNCN 10%.
    taxCalculationMethod = 'FLAT_10';
    personalDeductionD = new Decimal(0);
    dependentDeductionD = new Decimal(0);
    totalDeductionsD = new Decimal(0);
    assessableIncomeD = taxableIncomeD;

    if (taxableIncomeD.greaterThanOrEqualTo(2000000)) {
      pitAmountD = taxableIncomeD.times(0.10).round();
    } else {
      pitAmountD = new Decimal(0);
    }
  } else {
    // BIỂU THUẾ LŨY TIẾN TỪNG PHẦN 7 BẬC (HỢP ĐỒNG LAO ĐỘNG TỪ 3 THÁNG TRỞ LÊN)
    taxCalculationMethod = 'PROGRESSIVE';
    personalDeductionD = new Decimal(config.taxConfig.personalDeduction);
    dependentDeductionD = new Decimal(config.taxConfig.dependentDeduction).times(dependentsCount);
    totalDeductionsD = personalDeductionD.plus(dependentDeductionD);

    // Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm NLĐ - Giảm trừ gia cảnh
    assessableIncomeD = Decimal.max(
      0,
      taxableIncomeD.minus(totalInsuranceEmployeeD).minus(totalDeductionsD)
    );

    const assessableVal = assessableIncomeD.toNumber();
    if (assessableVal > 0) {
      for (const bracket of config.taxConfig.brackets) {
        if (assessableVal > bracket.min) {
          const taxableInBracket = Math.min(assessableVal, bracket.max) - bracket.min;
          pitAmountD = pitAmountD.plus(new Decimal(taxableInBracket).times(bracket.rate));
        }
      }
    }
    pitAmountD = pitAmountD.round();
  }

  // 7. Lương Net và Thực lĩnh (Xử lý âm / Nợ lương kỳ sau - Clawback)
  // Lương Net trước tạm ứng = Gross - Bảo hiểm NLĐ - Thuế TNCN
  const netSalaryD = grossSalaryD.minus(totalInsuranceEmployeeD).minus(pitAmountD);

  // Thực lĩnh = Net - Tạm ứng - Khấu trừ khác (Cho phép giá trị âm để kế toán xử lý thu hồi lương nợ)
  const finalTakeHomeD = netSalaryD.minus(advanceAmountD).minus(otherDeductionsD);
  const isNegativeTakeHome = finalTakeHomeD.lessThan(0);
  const clawbackAmount = isNegativeTakeHome ? finalTakeHomeD.abs().toNumber() : 0;

  return {
    rowNumber: raw.rowNumber,
    employeeCode: raw.employeeCode || `NV${String(raw.rowNumber).padStart(3, '0')}`,
    fullName: raw.fullName || 'Chưa đặt tên',
    department: raw.department || 'Chung',
    position: raw.position,
    region: raw.region || 'I',
    contractType,

    // Ngày công & Giờ làm việc
    standardWorkDays,
    actualWorkDays,
    paidLeaveDays,
    unpaidLeaveDays,
    standardWorkHours,
    actualWorkHours,
    totalWorkHours: Math.round(totalWorkHoursD.toNumber() * 10) / 10,

    baseSalary: Math.round(baseSalaryD.toNumber()),
    actualBaseSalary: Math.round(actualBaseSalaryD.toNumber()),
    taxableAllowances: Math.round(taxableAllowancesD.toNumber()),
    nonTaxableAllowances: Math.round(nonTaxableAllowancesD.toNumber()),
    totalAllowances: Math.round(taxableAllowancesD.plus(nonTaxableAllowancesD).toNumber()),
    bonusAmount: Math.round(bonusAmountD.toNumber()),
    allowanceBreakdown,

    hourlyRate: Math.round(hourlyRateD.toNumber()),
    otNormalHours: Math.round(otNormalHours.toNumber() * 10) / 10,
    otWeekendHours: Math.round(otWeekendHours.toNumber() * 10) / 10,
    otHolidayHours: Math.round(otHolidayHours.toNumber() * 10) / 10,
    totalOTHours: Math.round(totalOTHoursD.toNumber() * 10) / 10,
    otNormalAmount: Math.round(otNormalAmountD.toNumber()),
    otWeekendAmount: Math.round(otWeekendAmountD.toNumber()),
    otHolidayAmount: Math.round(otHolidayAmountD.toNumber()),
    totalOTAmount: Math.round(totalOTAmountD.toNumber()),
    otExemptAmount: Math.round(otExemptAmountD.toNumber()),
    otTaxableAmount: Math.round(otTaxableAmountD.toNumber()),

    grossSalary: Math.round(grossSalaryD.toNumber()),

    bhxhEmployee: Math.round(bhxhEmployeeD.toNumber()),
    bhytEmployee: Math.round(bhytEmployeeD.toNumber()),
    bhtnEmployee: Math.round(bhtnEmployeeD.toNumber()),
    totalInsuranceEmployee: Math.round(totalInsuranceEmployeeD.toNumber()),
    isInsuranceExemptDueToUnpaidLeave,

    bhxhEmployer: Math.round(bhxhEmployerD.toNumber()),
    bhytEmployer: Math.round(bhytEmployerD.toNumber()),
    bhtnEmployer: Math.round(bhtnEmployerD.toNumber()),
    bhtnldEmployer: Math.round(bhtnldEmployerD.toNumber()),
    totalInsuranceEmployer: Math.round(totalInsuranceEmployerD.toNumber()),
    totalEmployerCost: Math.round(totalEmployerCostD.toNumber()),

    personalDeduction: Math.round(personalDeductionD.toNumber()),
    dependentsCount,
    dependentDeduction: Math.round(dependentDeductionD.toNumber()),
    totalDeductions: Math.round(totalDeductionsD.toNumber()),

    taxCalculationMethod,
    taxableIncome: Math.round(taxableIncomeD.toNumber()),
    assessableIncome: Math.round(assessableIncomeD.toNumber()),
    pitAmount: Math.round(pitAmountD.toNumber()),

    advanceAmount: Math.round(advanceAmountD.toNumber()),
    otherDeductions: Math.round(otherDeductionsD.toNumber()),
    netSalary: Math.round(netSalaryD.toNumber()),
    finalTakeHome: Math.round(finalTakeHomeD.toNumber()),
    isNegativeTakeHome,
    clawbackAmount: Math.round(clawbackAmount),

    bankAccountNumber: raw.bankAccountNumber,
    bankName: raw.bankName,
    note: raw.note,
  };
}

/**
 * Xử lý tính toán danh sách theo batch (không block UI)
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
  const chunkSize = 25; // Mỗi lần xử lý 25 nhân viên để nhường luồng UI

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

    // Nhường luồng cho browser render animation progress
    await new Promise((resolve) => setTimeout(resolve, 0));
  }

  // Tính tổng kết toàn công ty
  const summary: PayrollBatchSummary = {
    period,
    totalEmployees: calculatedList.length,
    totalGross: 0,
    totalBaseSalary: 0,
    totalActualBaseSalary: 0,
    totalBonus: 0,
    totalOtherDeductions: 0,
    totalNegativeClawback: 0,
    totalAllowances: 0,
    totalTaxExemptAllowances: 0,
    totalTaxableAllowances: 0,
    totalOTAmount: 0,
    totalOTExempt: 0,
    totalEmployeeInsurance: 0,
    totalEmployerInsurance: 0,
    totalEmployerCost: 0,
    totalPIT: 0,
    totalAdvance: 0,
    totalNet: 0,
    totalFinalTakeHome: 0,
    departments: {},
  };

  for (const emp of calculatedList) {
    summary.totalGross += emp.grossSalary;
    summary.totalBaseSalary += emp.baseSalary;
    summary.totalActualBaseSalary = (summary.totalActualBaseSalary || 0) + emp.actualBaseSalary;
    summary.totalBonus += emp.bonusAmount || 0;
    summary.totalOtherDeductions += emp.otherDeductions || 0;
    if (emp.isNegativeTakeHome && emp.clawbackAmount) {
      summary.totalNegativeClawback += emp.clawbackAmount;
    }
    summary.totalAllowances += emp.totalAllowances;
    summary.totalTaxExemptAllowances += emp.nonTaxableAllowances;
    summary.totalTaxableAllowances += emp.taxableAllowances;
    summary.totalOTAmount += emp.totalOTAmount;
    summary.totalOTExempt += emp.otExemptAmount;
    summary.totalEmployeeInsurance += emp.totalInsuranceEmployee;
    summary.totalEmployerInsurance += emp.totalInsuranceEmployer;
    summary.totalEmployerCost += emp.totalEmployerCost;
    summary.totalPIT += emp.pitAmount;
    summary.totalAdvance += emp.advanceAmount;
    summary.totalNet += emp.netSalary;
    summary.totalFinalTakeHome += emp.finalTakeHome;

    const dept = emp.department || 'Chung';
    summary.departments[dept] = (summary.departments[dept] || 0) + 1;
  }

  return { calculatedList, summary };
}
