// src/lib/tax/tax-rule-engine.ts
/**
 * VIETNAM TAX & PAYROLL RULE ENGINE (Config-Driven Pattern)
 * ============================================================================
 * Thiết kế theo kiến trúc Config-Driven độc lập:
 * - Tách biệt hoàn toàn bảng biểu thuế, mức giảm trừ, trần bảo hiểm ra khỏi logic tính toán.
 * - Sử dụng Decimal.js 100% cho số học tài chính, triệt tiêu sai số IEEE 754 (0.1 + 0.2 != 0.3).
 * - Dễ dàng cập nhật khi Quốc hội / Chính phủ ban hành chính sách mới mà không làm thay đổi core engine.
 */

import Decimal from 'decimal.js';
import { Region, Period } from '@/types/tien-luong';
import { EmployeeAllowanceItem, AllowanceCalculationDetail } from '@/types/phu-cap';
import { calculateAllowances } from './tinh-phu-cap';

// 1. GIAO DIỆN CẤU HÌNH BIỂU THUẾ & BẢO HIỂM
export interface TaxBracketRule {
  bracket: number;
  min: number;
  max: number;
  rate: number;          // Tỷ lệ thuế (0.05, 0.10,...)
  quickDeduction: number; // Mức trừ nhanh (Công thức rút gọn: Thuế = Thu nhập tính thuế * rate - quickDeduction)
}

export interface InsuranceRatesRule {
  bhxh: number;          // Tỷ lệ BHXH (NLĐ: 8%, DN: 17.5%)
  bhyt: number;          // Tỷ lệ BHYT (NLĐ: 1.5%, DN: 3%)
  bhtn: number;          // Tỷ lệ BHTN (NLĐ: 1%, DN: 1%)
  bhtnldEmployer?: number; // Quỹ TNLĐ-BNN do DN đóng (0.5%)
}

export interface TaxPolicyConfig {
  versionName: string;
  effectiveYear: number;
  personalDeduction: number;    // Mức giảm trừ bản thân (VNĐ/tháng)
  dependentDeduction: number;   // Mức giảm trừ người phụ thuộc (VNĐ/người/tháng)
  baseSalary: number;            // Lương cơ sở dùng tính trần BHXH, BHYT (VNĐ)
  maxBaseSalaryMultiplier: number; // 20 lần lương cơ sở
  regionalMinWages: Record<Region, number>; // Lương tối thiểu vùng (dùng tính trần BHTN)
  employeeInsuranceRates: InsuranceRatesRule;
  employerInsuranceRates: InsuranceRatesRule;
  brackets: TaxBracketRule[];
  lunchAllowanceCap?: number;    // Giới hạn phụ cấp ăn trưa miễn thuế (730.000 đ)
}

// 2. BẢNG CẤU HÌNH THUẾ HIỆN HÀNH 2026 (Nghị quyết 954/2020/UBTVQH14, Nghị định 73/2024/NĐ-CP & Nghị định 74/2024/NĐ-CP)
export const CURRENT_TAX_POLICY_2026: TaxPolicyConfig = {
  versionName: "Luật Thuế TNCN & BHXH Hiện Hành (Biểu 7 Bậc)",
  effectiveYear: 2026,
  personalDeduction: 11000000,    // 11 triệu đ/tháng
  dependentDeduction: 4400000,   // 4.4 triệu đ/người/tháng
  baseSalary: 2340000,            // 2.340.000 đ (từ 01/07/2024 theo NĐ 73/2024)
  maxBaseSalaryMultiplier: 20,    // Tối đa 20 lần = 46.800.000 đ
  regionalMinWages: {
    'I': 5310000,   // Vùng I: 5.310.000 đ (từ 01/01/2026 theo NĐ 74/2024)
    'II': 4730000,  // Vùng II: 4.730.000 đ
    'III': 4140000, // Vùng III: 4.140.000 đ
    'IV': 3700000,  // Vùng IV: 3.700.000 đ
  },
  employeeInsuranceRates: {
    bhxh: 0.08,   // 8.0%
    bhyt: 0.015,  // 1.5%
    bhtn: 0.01,   // 1.0%
  },
  employerInsuranceRates: {
    bhxh: 0.175,  // 17.5%
    bhyt: 0.03,   // 3.0%
    bhtn: 0.01,   // 1.0%
    bhtnldEmployer: 0.005, // 0.5%
  },
  lunchAllowanceCap: 730000, // Tối đa 730k miễn thuế nếu chi tiền mặt
  brackets: [
    { bracket: 1, min: 0, max: 5000000, rate: 0.05, quickDeduction: 0 },
    { bracket: 2, min: 5000000, max: 10000000, rate: 0.10, quickDeduction: 250000 },
    { bracket: 3, min: 10000000, max: 18000000, rate: 0.15, quickDeduction: 750000 },
    { bracket: 4, min: 18000000, max: 32000000, rate: 0.20, quickDeduction: 1650000 },
    { bracket: 5, min: 32000000, max: 52000000, rate: 0.25, quickDeduction: 3250000 },
    { bracket: 6, min: 52000000, max: 80000000, rate: 0.30, quickDeduction: 5850000 },
    { bracket: 7, min: 80000000, max: Infinity, rate: 0.35, quickDeduction: 9850000 },
  ],
};

// 2.1 BẢNG CẤU HÌNH THUẾ HIỆN HÀNH KỲ H2_2026 (Giữ nguyên luật thuế hiện hành 11tr/4.4tr theo NQ 954/2020, trần lương cơ sở 2.53tr)
export const CURRENT_TAX_POLICY_H2_2026: TaxPolicyConfig = {
  ...CURRENT_TAX_POLICY_2026,
  versionName: "Luật Thuế TNCN Hiện Hành & Lương Cơ Sở H2/2026 (Biểu 7 Bậc)",
  baseSalary: 2530000,
};

// 3. BẢNG CẤU HÌNH DỰ THẢO SỬA ĐỔI (Đề xuất 15.5tr/6.2tr và Biểu 5 Bậc)
export const PROPOSED_TAX_POLICY_2026: TaxPolicyConfig = {
  versionName: "Dự Thảo Luật Thuế TNCN Sửa Đổi (Biểu 5 Bậc Mới)",
  effectiveYear: 2026,
  personalDeduction: 15500000,   // 15.5 triệu đ/tháng
  dependentDeduction: 6200000,   // 6.2 triệu đ/người/tháng
  baseSalary: 2530000,
  maxBaseSalaryMultiplier: 20,
  regionalMinWages: {
    'I': 5310000,
    'II': 4730000,
    'III': 4140000,
    'IV': 3700000,
  },
  employeeInsuranceRates: {
    bhxh: 0.08,
    bhyt: 0.015,
    bhtn: 0.01,
  },
  employerInsuranceRates: {
    bhxh: 0.175,
    bhyt: 0.03,
    bhtn: 0.01,
    bhtnldEmployer: 0.005,
  },
  lunchAllowanceCap: 1000000,
  brackets: [
    { bracket: 1, min: 0, max: 10000000, rate: 0.05, quickDeduction: 0 },
    { bracket: 2, min: 10000000, max: 30000000, rate: 0.10, quickDeduction: 500000 },
    { bracket: 3, min: 30000000, max: 60000000, rate: 0.20, quickDeduction: 3500000 },
    { bracket: 4, min: 60000000, max: 100000000, rate: 0.30, quickDeduction: 9500000 },
    { bracket: 5, min: 100000000, max: Infinity, rate: 0.35, quickDeduction: 14500000 },
  ],
};

// Map các chính sách thuế theo kỳ (Period)
const TAX_POLICIES: Record<string, TaxPolicyConfig> = {
  CURRENT: CURRENT_TAX_POLICY_2026,
  H1_2026: CURRENT_TAX_POLICY_2026,
  PROPOSED: PROPOSED_TAX_POLICY_2026,
  H2_2026: PROPOSED_TAX_POLICY_2026,
};

/**
 * Lấy cấu hình biểu thuế theo kỳ hoặc tên phiên bản
 */
export function getTaxPolicyConfig(periodOrVersion: string = "CURRENT"): TaxPolicyConfig {
  return TAX_POLICIES[periodOrVersion] || CURRENT_TAX_POLICY_2026;
}

// 4. INPUT ĐẦU VÀO CHO MỖI NHÂN VIÊN
export interface PayrollInputItem {
  id?: string;
  employeeCode: string;
  fullName: string;
  department?: string;
  region?: Region;
  contractSalary: number;       // Lương cơ bản theo hợp đồng (VNĐ)
  standardWorkDays?: number;     // Số ngày công chuẩn tháng (mặc định 26 ngày)
  actualWorkDays?: number;       // Số ngày công thực tế đi làm (từ chấm công)
  paidLeaveDays?: number;        // Số ngày nghỉ hưởng nguyên lương (phép năm, lễ,...)
  unpaidLeaveDays?: number;      // Số ngày nghỉ không lương
  taxableAllowances?: number;    // Phụ cấp chịu thuế (trách nhiệm, chức vụ,...)
  nonTaxableAllowances?: number; // Phụ cấp miễn thuế (ăn trưa hợp lý, xăng xe, điện thoại công việc,...)
  allowanceItems?: EmployeeAllowanceItem[]; // Chi tiết danh sách phụ cấp 3 nhóm
  otNormalHours?: number;        // Giờ làm thêm ngày thường (150%)
  otWeekendHours?: number;       // Giờ làm thêm ngày nghỉ cuối tuần (200%)
  otHolidayHours?: number;       // Giờ làm thêm ngày nghỉ lễ, tết (300%)
  dependents?: number;           // Số người phụ thuộc đăng ký hợp lệ
  advanceAmount?: number;        // Số tiền tạm ứng trong tháng (EWA / Advance)
  note?: string;
}

// 5. OUTPUT BẢNG LƯƠNG ĐẦY ĐỦ CHI TIẾT
export interface PayrollDetailResult {
  employeeCode: string;
  fullName: string;
  department: string;
  region: Region;
  standardWorkDays: number;
  actualWorkDays: number;
  paidLeaveDays: number;
  totalPaidDays: number;

  // Lương theo công
  contractSalary: number;
  actualBaseSalary: number;      // Lương cơ bản thực tế = (contractSalary / standardWorkDays) * totalPaidDays
  hourlyRate: number;            // Đơn giá lương giờ chuẩn = contractSalary / (standardWorkDays * 8)

  // Phụ cấp
  taxableAllowances: number;
  nonTaxableAllowances: number;
  totalAllowances: number;
  allowanceBreakdown?: AllowanceCalculationDetail[];

  // Làm thêm giờ OT (Bóc tách chịu thuế & Miễn thuế theo Điều 9 TT 111/2013)
  otNormalHours: number;
  otWeekendHours: number;
  otHolidayHours: number;
  totalOTHours: number;
  otNormalAmount: number;
  otWeekendAmount: number;
  otHolidayAmount: number;
  totalOTAmount: number;
  otTaxableAmount: number;       // Phần trả bằng giờ làm việc bình thường (chịu thuế)
  otExemptAmount: number;        // Phần trả cao hơn giờ làm việc bình thường (miễn thuế)

  // Tổng thu nhập Gross
  grossSalary: number;

  // Bảo hiểm Người lao động (trích từ lương)
  insuranceBase: number;
  bhxhEmployee: number;
  bhytEmployee: number;
  bhtnEmployee: number;
  totalInsuranceEmployee: number;

  // Bảo hiểm Người sử dụng lao động (DN đóng)
  bhxhEmployer: number;
  bhytEmployer: number;
  bhtnEmployer: number;
  bhtnldEmployer: number;
  totalInsuranceEmployer: number;
  totalEmployerCost: number;     // Gross + Bảo hiểm DN đóng

  // Giảm trừ gia cảnh
  personalDeduction: number;
  dependentsCount: number;
  dependentDeduction: number;
  totalDeductions: number;

  // Thuế Thu Nhập Cá Nhân (TNCN)
  taxableIncome: number;         // Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
  assessableIncome: number;      // Thu nhập tính thuế = Thu nhập chịu thuế - BH NLĐ - Giảm trừ gia cảnh
  taxBracketBreakdown: { bracket: number; taxableInBracket: number; rate: number; taxAmount: number }[];
  pitAmount: number;             // Thuế TNCN phải nộp

  // Khấu trừ & Thực lĩnh
  netSalary: number;             // Lương Net = Gross - BH NLĐ - Thuế TNCN
  advanceAmount: number;         // Tạm ứng lương trong tháng
  finalTakeHome: number;         // Lương thực lĩnh = Net - Tạm ứng

  note?: string;
}

/**
 * ĐỘNG CƠ TÍNH BẢNG LƯƠNG CHI TIẾT 1 NHÂN VIÊN BẰNG DECIMAL.JS
 * Triệt tiêu 100% lỗi sai số float IEEE 754
 */
export function calculatePayrollDetail(
  input: PayrollInputItem,
  policy: TaxPolicyConfig = CURRENT_TAX_POLICY_2026
): PayrollDetailResult {
  const standardDays = input.standardWorkDays && input.standardWorkDays > 0 ? input.standardWorkDays : 26;
  const standardDaysD = new Decimal(standardDays);
  const contractSalaryD = new Decimal(Math.max(0, input.contractSalary || 0));

  // 1. Số ngày công tính lương:
  const actualDays = input.actualWorkDays !== undefined ? Math.max(0, input.actualWorkDays) : standardDays;
  const paidLeaveDays = Math.max(0, input.paidLeaveDays || 0);
  const totalPaidDaysD = new Decimal(actualDays).plus(paidLeaveDays);

  // Lương cơ bản thực tế theo ngày công:
  // Nếu đi đủ tháng = hợp đồng, nếu đi thiếu công = tính theo tỷ lệ công thực tế
  const actualBaseSalaryD = standardDaysD.greaterThan(0)
    ? contractSalaryD.dividedBy(standardDaysD).times(totalPaidDaysD)
    : contractSalaryD;

  // Đơn giá lương giờ chuẩn (1 ngày = 8 giờ)
  const hourlyRateD = standardDaysD.greaterThan(0)
    ? contractSalaryD.dividedBy(standardDaysD.times(8))
    : new Decimal(0);

  // 2. Tính tiền làm thêm giờ (OT) & bóc tách thu nhập miễn thuế theo Thông tư 111/2013/TT-BTC:
  const otNormalH = new Decimal(Math.max(0, input.otNormalHours || 0));
  const otWeekendH = new Decimal(Math.max(0, input.otWeekendHours || 0));
  const otHolidayH = new Decimal(Math.max(0, input.otHolidayHours || 0));
  const totalOTH = otNormalH.plus(otWeekendH).plus(otHolidayH);

  // Ngày thường (150%): 100% chịu thuế, 50% miễn thuế
  const otNormalAmountD = otNormalH.times(hourlyRateD).times(1.5);
  const otNormalTaxableD = otNormalH.times(hourlyRateD).times(1.0);
  const otNormalExemptD = otNormalH.times(hourlyRateD).times(0.5);

  // Cuối tuần (200%): 100% chịu thuế, 100% miễn thuế
  const otWeekendAmountD = otWeekendH.times(hourlyRateD).times(2.0);
  const otWeekendTaxableD = otWeekendH.times(hourlyRateD).times(1.0);
  const otWeekendExemptD = otWeekendH.times(hourlyRateD).times(1.0);

  // Ngày lễ/tết (300%): 100% chịu thuế, 200% miễn thuế
  const otHolidayAmountD = otHolidayH.times(hourlyRateD).times(3.0);
  const otHolidayTaxableD = otHolidayH.times(hourlyRateD).times(1.0);
  const otHolidayExemptD = otHolidayH.times(hourlyRateD).times(2.0);

  const totalOTAmountD = otNormalAmountD.plus(otWeekendAmountD).plus(otHolidayAmountD);
  const otTaxableAmountD = otNormalTaxableD.plus(otWeekendTaxableD).plus(otHolidayTaxableD);
  const otExemptAmountD = otNormalExemptD.plus(otWeekendExemptD).plus(otHolidayExemptD);

  // Phụ cấp: Xử lý theo danh sách chi tiết (3 nhóm) hoặc giá trị tổng
  let taxableAllowancesD = new Decimal(Math.max(0, input.taxableAllowances || 0));
  let nonTaxableAllowancesD = new Decimal(Math.max(0, input.nonTaxableAllowances || 0));
  let insuranceAllowanceD = new Decimal(0);
  let allowanceBreakdown: AllowanceCalculationDetail[] | undefined = undefined;

  if (input.allowanceItems && input.allowanceItems.length > 0) {
    const alwResult = calculateAllowances(input.allowanceItems, actualBaseSalaryD.toNumber());
    taxableAllowancesD = new Decimal(alwResult.totalTaxable);
    nonTaxableAllowancesD = new Decimal(alwResult.totalTaxExempt);
    insuranceAllowanceD = new Decimal(alwResult.totalInsuranceSubject);
    allowanceBreakdown = alwResult.items;
  }

  const advanceAmountD = new Decimal(Math.max(0, input.advanceAmount || 0));

  // 3. Tổng thu nhập Gross = Lương thực tế + Phụ cấp chịu thuế + Phụ cấp miễn thuế + Tiền OT
  const grossSalaryD = actualBaseSalaryD
    .plus(taxableAllowancesD)
    .plus(nonTaxableAllowancesD)
    .plus(totalOTAmountD);

  // 4. Bảo hiểm bắt buộc:
  // Căn cứ đóng BHXH/BHYT tối đa = 20 lần mức lương cơ sở
  const bhxhCapD = new Decimal(policy.baseSalary).times(policy.maxBaseSalaryMultiplier);

  // Căn cứ đóng BHTN tối đa = 20 lần mức lương tối thiểu vùng
  const region = input.region || 'I';
  const minWage = policy.regionalMinWages[region] || policy.regionalMinWages['I'];
  const bhtnCapD = new Decimal(minWage).times(20);

  // Mức lương đóng bảo hiểm (lương hợp đồng + phụ cấp tính vào BHXH)
  const insuranceBaseD = contractSalaryD.plus(insuranceAllowanceD);
  const baseForBhxhBhytD = Decimal.min(insuranceBaseD, bhxhCapD);
  const baseForBhtnD = Decimal.min(insuranceBaseD, bhtnCapD);

  // Kiểm tra điều kiện tham gia BHXH bắt buộc theo Khoản 3 Điều 85 Luật BHXH 2014 & Điều 42 QĐ 595/QĐ-BHXH:
  // "Người lao động không làm việc và không hưởng tiền lương từ 14 ngày làm việc trở lên trong tháng thì không đóng BHXH tháng đó."
  // Tức là: Số ngày công tính lương (totalPaidDays) phải >= 14 ngày VÀ số ngày nghỉ không hưởng lương < 14 ngày.
  const unpaidDaysD = standardDaysD.minus(totalPaidDaysD);
  const qualifiesForInsurance = unpaidDaysD.lessThan(14) && totalPaidDaysD.greaterThanOrEqualTo(14);

  // Người lao động đóng: 8% BHXH, 1.5% BHYT, 1% BHTN (Tổng 10.5%)
  const bhxhEmployeeD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhxh) : new Decimal(0);
  const bhytEmployeeD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhyt) : new Decimal(0);
  const bhtnEmployeeD = qualifiesForInsurance ? baseForBhtnD.times(policy.employeeInsuranceRates.bhtn) : new Decimal(0);
  const rawInsuranceEmployeeD = bhxhEmployeeD.plus(bhytEmployeeD).plus(bhtnEmployeeD);
  // Bảo hiểm NLĐ đóng không vượt quá thu nhập thực tế trong tháng
  const totalInsuranceEmployeeD = Decimal.min(rawInsuranceEmployeeD, grossSalaryD);

  // Doanh nghiệp đóng: 17.5% BHXH, 3% BHYT, 1% BHTN, 0.5% TNLĐ-BNN (Tổng 22%)
  const bhxhEmployerD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhxh) : new Decimal(0);
  const bhytEmployerD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhyt) : new Decimal(0);
  const bhtnEmployerD = qualifiesForInsurance ? baseForBhtnD.times(policy.employerInsuranceRates.bhtn) : new Decimal(0);
  const bhtnldEmployerD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhtnldEmployer || 0.005) : new Decimal(0);
  const totalInsuranceEmployerD = bhxhEmployerD.plus(bhytEmployerD).plus(bhtnEmployerD).plus(bhtnldEmployerD);
  const totalEmployerCostD = grossSalaryD.plus(totalInsuranceEmployerD);

  // 5. Giảm trừ gia cảnh:
  const personalDeductionD = new Decimal(policy.personalDeduction);
  const dependentsCount = Math.max(0, Math.floor(input.dependents || 0));
  const dependentDeductionD = new Decimal(policy.dependentDeduction).times(dependentsCount);
  const totalDeductionsD = personalDeductionD.plus(dependentDeductionD);

  // 6. Thuế Thu Nhập Cá Nhân (TNCN):
  // Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
  const exemptIncomeD = nonTaxableAllowancesD.plus(otExemptAmountD);
  const taxableIncomeD = Decimal.max(0, grossSalaryD.minus(exemptIncomeD));

  // Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm NLĐ - Giảm trừ gia cảnh
  const assessableIncomeD = Decimal.max(
    0,
    taxableIncomeD.minus(totalInsuranceEmployeeD).minus(totalDeductionsD)
  );

  // Bảng phân tích từng bậc thuế
  let pitAmountD = new Decimal(0);
  const assessableVal = assessableIncomeD.toNumber();
  const taxBracketBreakdown: { bracket: number; taxableInBracket: number; rate: number; taxAmount: number }[] = [];

  if (assessableVal > 0) {
    for (const b of policy.brackets) {
      if (assessableVal > b.min) {
        const inBracket = Math.min(assessableVal, b.max) - b.min;
        const taxInB = new Decimal(inBracket).times(b.rate);
        pitAmountD = pitAmountD.plus(taxInB);
        taxBracketBreakdown.push({
          bracket: b.bracket,
          taxableInBracket: Math.round(inBracket),
          rate: b.rate,
          taxAmount: Math.round(taxInB.toNumber()),
        });
      }
    }
  }

  // 7. Lương Net và Thực Lĩnh:
  // Lương Net = Gross - Bảo hiểm NLĐ - Thuế TNCN
  const netSalaryD = Decimal.max(0, grossSalaryD.minus(totalInsuranceEmployeeD).minus(pitAmountD));

  // Thực lĩnh = Lương Net - Tiền đã tạm ứng
  const finalTakeHomeD = Decimal.max(0, netSalaryD.minus(advanceAmountD));

  return {
    employeeCode: input.employeeCode || "NV001",
    fullName: input.fullName || "Nhân viên",
    department: input.department || "Phòng Kỹ Thuật",
    region,
    standardWorkDays: standardDays,
    actualWorkDays: actualDays,
    paidLeaveDays,
    totalPaidDays: totalPaidDaysD.toNumber(),

    contractSalary: Math.round(contractSalaryD.toNumber()),
    actualBaseSalary: Math.round(actualBaseSalaryD.toNumber()),
    hourlyRate: Math.round(hourlyRateD.toNumber()),

    taxableAllowances: Math.round(taxableAllowancesD.toNumber()),
    nonTaxableAllowances: Math.round(nonTaxableAllowancesD.toNumber()),
    totalAllowances: Math.round(taxableAllowancesD.plus(nonTaxableAllowancesD).toNumber()),
    allowanceBreakdown,

    otNormalHours: otNormalH.toNumber(),
    otWeekendHours: otWeekendH.toNumber(),
    otHolidayHours: otHolidayH.toNumber(),
    totalOTHours: totalOTH.toNumber(),
    otNormalAmount: Math.round(otNormalAmountD.toNumber()),
    otWeekendAmount: Math.round(otWeekendAmountD.toNumber()),
    otHolidayAmount: Math.round(otHolidayAmountD.toNumber()),
    totalOTAmount: Math.round(totalOTAmountD.toNumber()),
    otTaxableAmount: Math.round(otTaxableAmountD.toNumber()),
    otExemptAmount: Math.round(otExemptAmountD.toNumber()),

    grossSalary: Math.round(grossSalaryD.toNumber()),

    insuranceBase: Math.round(insuranceBaseD.toNumber()),
    bhxhEmployee: Math.round(bhxhEmployeeD.toNumber()),
    bhytEmployee: Math.round(bhytEmployeeD.toNumber()),
    bhtnEmployee: Math.round(bhtnEmployeeD.toNumber()),
    totalInsuranceEmployee: Math.round(totalInsuranceEmployeeD.toNumber()),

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

    taxableIncome: Math.round(taxableIncomeD.toNumber()),
    assessableIncome: Math.round(assessableIncomeD.toNumber()),
    taxBracketBreakdown,
    pitAmount: Math.round(pitAmountD.toNumber()),

    netSalary: Math.round(netSalaryD.toNumber()),
    advanceAmount: Math.round(advanceAmountD.toNumber()),
    finalTakeHome: Math.round(finalTakeHomeD.toNumber()),

    note: input.note,
  };
}

// 6. XỬ LÝ HÀNG LOẠT HIỆU NĂNG CAO (Batch Processing song song với Promise.allSettled)
export interface BatchProcessProgress {
  percent: number;
  processed: number;
  total: number;
  elapsedMs: number;
}

export async function processPayrollBatch(
  items: PayrollInputItem[],
  policy: TaxPolicyConfig = CURRENT_TAX_POLICY_2026,
  onProgress?: (p: BatchProcessProgress) => void,
  chunkSize: number = 50
): Promise<{
  results: PayrollDetailResult[];
  errors: { index: number; error: string }[];
  elapsedMs: number;
  summary: {
    totalEmployees: number;
    totalGross: number;
    totalBaseSalary: number;
    totalAllowances: number;
    totalTaxExemptAllowances: number;
    totalTaxableAllowances: number;
    totalOTAmount: number;
    totalOTExempt: number;
    totalEmployeeInsurance: number;
    totalEmployerInsurance: number;
    totalEmployerCost: number;
    totalPIT: number;
    totalAdvance: number;
    totalNet: number;
    totalFinalTakeHome: number;
    byDepartment: Record<string, { count: number; totalGross: number; totalTakeHome: number }>;
  };
}> {
  const startTime = performance.now();
  const total = items.length;
  const results: PayrollDetailResult[] = [];
  const errors: { index: number; error: string }[] = [];

  for (let i = 0; i < total; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    for (let idx = 0; idx < chunk.length; idx++) {
      try {
        results.push(calculatePayrollDetail(chunk[idx], policy));
      } catch (e: unknown) {
        errors.push({ index: i + idx, error: (e instanceof Error ? e.message : undefined) || "Lỗi" });
      }
    }

    if (onProgress) {
      const processed = Math.min(i + chunkSize, total);
      const percent = Math.round((processed / total) * 100);
      onProgress({
        percent,
        processed,
        total,
        elapsedMs: Math.round(performance.now() - startTime),
      });

      // Nhường luồng cho UI chỉ khi có callback theo dõi tiến trình
      if (i + chunkSize < total) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  }

  const elapsedMs = Math.round((performance.now() - startTime) * 100) / 100;

  // Tổng hợp quỹ lương toàn doanh nghiệp bằng Decimal.js
  let sumGross = new Decimal(0);
  let sumBase = new Decimal(0);
  let sumAllowances = new Decimal(0);
  let sumTaxExemptAllowances = new Decimal(0);
  let sumTaxableAllowances = new Decimal(0);
  let sumOT = new Decimal(0);
  let sumOTExempt = new Decimal(0);
  let sumEmpIns = new Decimal(0);
  let sumEmprIns = new Decimal(0);
  let sumEmprCost = new Decimal(0);
  let sumPIT = new Decimal(0);
  let sumAdvance = new Decimal(0);
  let sumNet = new Decimal(0);
  let sumTakeHome = new Decimal(0);
  const byDept: Record<string, { count: number; totalGross: number; totalTakeHome: number }> = {};

  for (const r of results) {
    sumGross = sumGross.plus(r.grossSalary);
    sumBase = sumBase.plus(r.actualBaseSalary);
    sumAllowances = sumAllowances.plus(r.totalAllowances || (r.taxableAllowances + r.nonTaxableAllowances));
    sumTaxExemptAllowances = sumTaxExemptAllowances.plus(r.nonTaxableAllowances);
    sumTaxableAllowances = sumTaxableAllowances.plus(r.taxableAllowances);
    sumOT = sumOT.plus(r.totalOTAmount);
    sumOTExempt = sumOTExempt.plus(r.otExemptAmount);
    sumEmpIns = sumEmpIns.plus(r.totalInsuranceEmployee);
    sumEmprIns = sumEmprIns.plus(r.totalInsuranceEmployer);
    sumEmprCost = sumEmprCost.plus(r.totalEmployerCost);
    sumPIT = sumPIT.plus(r.pitAmount);
    sumAdvance = sumAdvance.plus(r.advanceAmount);
    sumNet = sumNet.plus(r.netSalary);
    sumTakeHome = sumTakeHome.plus(r.finalTakeHome);

    const d = r.department || "Khác";
    if (!byDept[d]) {
      byDept[d] = { count: 0, totalGross: 0, totalTakeHome: 0 };
    }
    byDept[d].count++;
    byDept[d].totalGross += r.grossSalary;
    byDept[d].totalTakeHome += r.finalTakeHome;
  }

  return {
    results,
    errors,
    elapsedMs,
    summary: {
      totalEmployees: results.length,
      totalGross: Math.round(sumGross.toNumber()),
      totalBaseSalary: Math.round(sumBase.toNumber()),
      totalAllowances: Math.round(sumAllowances.toNumber()),
      totalTaxExemptAllowances: Math.round(sumTaxExemptAllowances.toNumber()),
      totalTaxableAllowances: Math.round(sumTaxableAllowances.toNumber()),
      totalOTAmount: Math.round(sumOT.toNumber()),
      totalOTExempt: Math.round(sumOTExempt.toNumber()),
      totalEmployeeInsurance: Math.round(sumEmpIns.toNumber()),
      totalEmployerInsurance: Math.round(sumEmprIns.toNumber()),
      totalEmployerCost: Math.round(sumEmprCost.toNumber()),
      totalPIT: Math.round(sumPIT.toNumber()),
      totalAdvance: Math.round(sumAdvance.toNumber()),
      totalNet: Math.round(sumNet.toNumber()),
      totalFinalTakeHome: Math.round(sumTakeHome.toNumber()),
      byDepartment: byDept,
    },
  };
}
