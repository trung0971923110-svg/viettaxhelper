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
import { Region } from '@/types/tien-luong';
import type { ContractType } from '@/types/bang-luong-hang-loat';
import { EmployeeAllowanceItem, AllowanceCalculationDetail } from '@/types/phu-cap';
import { calculateAllowancesForPayroll, detectContractType } from './tinh-phu-cap';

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
    bhxh: 0.17,   // 17.0% (14% Hưu trí/Tử tuất + 3% Ốm đau/Thai sản)
    bhyt: 0.03,   // 3.0%
    bhtn: 0.01,   // 1.0%
    bhtnldEmployer: 0.005, // 0.5% TNLĐ-BNN (tổng = 21.5%)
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
    bhxh: 0.17,
    bhyt: 0.03,
    bhtn: 0.01,
    bhtnldEmployer: 0.005,
  },
  lunchAllowanceCap: 730000,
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
  H2_2026: CURRENT_TAX_POLICY_H2_2026,
  PROPOSED: PROPOSED_TAX_POLICY_2026,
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
  nightHours?: number;           // Giờ làm việc ban đêm 22h-06h (+30% phụ cấp đêm BLLĐ)
  otNightNormalHours?: number;   // Giờ làm thêm ban đêm ngày thường (210%)
  otNightWeekendHours?: number;  // Giờ làm thêm ban đêm ngày nghỉ (270%)
  otNightHolidayHours?: number;  // Giờ làm thêm ban đêm ngày lễ (390%)
  dependents?: number;           // Số người phụ thuộc đăng ký hợp lệ
  advanceAmount?: number;        // Số tiền tạm ứng trong tháng (EWA / Advance)
  bonusAmount?: number;          // Tiền thưởng hiệu quả / KPI
  otherDeductions?: number;      // Khấu trừ khác
  contractType?: ContractType;   // Loại hợp đồng (Chính thức, Thử việc, CTV, Thời vụ)
  position?: string;
  role?: string;
  allowNegativeTakeHome?: boolean; // Cho phép thực lĩnh âm (Clawback) cho bảng lương doanh nghiệp
  lateCount?: number;              // Số lần chấm công muộn trong kỳ
  unexcusedAbsenceDays?: number;   // Số ngày nghỉ không phép trong kỳ
  attendanceDeductionAmount?: number; // Số tiền chuyên cần bị trừ do đi muộn / nghỉ không phép
  note?: string;
}

// 5. OUTPUT BẢNG LƯƠNG ĐẦY ĐỦ CHI TIẾT
export interface PayrollDetailResult {
  employeeCode: string;
  fullName: string;
  department: string;
  region: Region;
  contractType: ContractType;
  taxCalculationMethod: 'PROGRESSIVE' | 'FLAT_10';
  standardWorkDays: number;
  actualWorkDays: number;
  paidLeaveDays: number;
  unpaidLeaveDays: number;
  totalPaidDays: number;

  // Lương theo công
  contractSalary: number;
  actualBaseSalary: number;      // Lương cơ bản thực tế = (contractSalary / standardWorkDays) * totalPaidDays
  hourlyRate: number;            // Đơn giá lương giờ chuẩn = contractSalary / (standardWorkDays * 8)

  // Phụ cấp & Thưởng
  taxableAllowances: number;
  nonTaxableAllowances: number;
  totalAllowances: number;
  bonusAmount: number;
  allowanceBreakdown?: AllowanceCalculationDetail[];

  // Làm thêm giờ OT & Làm đêm BLLĐ (Bóc tách chịu thuế & Miễn thuế theo Điều 9 TT 111/2013)
  otNormalHours: number;
  otWeekendHours: number;
  otHolidayHours: number;
  nightHours: number;
  otNightNormalHours: number;
  otNightWeekendHours: number;
  otNightHolidayHours: number;
  totalOTHours: number;
  otNormalAmount: number;
  otWeekendAmount: number;
  otHolidayAmount: number;
  nightAllowanceAmount: number;
  otNightNormalAmount: number;
  otNightWeekendAmount: number;
  otNightHolidayAmount: number;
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
  isInsuranceExemptDueToUnpaidLeave: boolean;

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
  otherDeductions: number;       // Khấu trừ khác
  finalTakeHome: number;         // Lương thực lĩnh = Net - Tạm ứng - Khấu trừ khác
  isNegativeTakeHome: boolean;
  clawbackAmount: number;

  lateCount?: number;
  unexcusedAbsenceDays?: number;
  attendanceDeductionAmount?: number;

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
  const contractSalaryD = new Decimal(Math.max(0, input.contractSalary || 0)).round();

  // 1. Số ngày công tính lương:
  const actualDays = input.actualWorkDays !== undefined ? Math.max(0, input.actualWorkDays) : standardDays;
  const paidLeaveDays = Math.max(0, input.paidLeaveDays || 0);
  const totalPaidDaysD = Decimal.min(standardDaysD, new Decimal(actualDays).plus(paidLeaveDays));
  const unpaidLeaveDays = Decimal.max(0, standardDaysD.minus(totalPaidDaysD)).toNumber();

  // Lương cơ bản thực tế theo ngày công (làm tròn VNĐ trước khi cộng Gross để khớp 0đ)
  const actualBaseSalaryD = standardDaysD.greaterThan(0)
    ? contractSalaryD.dividedBy(standardDaysD).times(totalPaidDaysD).round()
    : contractSalaryD;

  // Đơn giá lương giờ chuẩn (1 ngày = 8 giờ)
  const hourlyRateD = standardDaysD.greaterThan(0)
    ? contractSalaryD.dividedBy(standardDaysD.times(8))
    : new Decimal(0);

  // 2. Tính tiền làm thêm giờ (OT) & làm việc ban đêm (+30%, 210%, 270%, 390%) theo TT 111/2013 & NĐ 145/2020:
  const otNormalH = new Decimal(Math.max(0, input.otNormalHours || 0));
  const otWeekendH = new Decimal(Math.max(0, input.otWeekendHours || 0));
  const otHolidayH = new Decimal(Math.max(0, input.otHolidayHours || 0));
  const nightH = new Decimal(Math.max(0, input.nightHours || 0));
  const otNightNormalH = new Decimal(Math.max(0, input.otNightNormalHours || 0));
  const otNightWeekendH = new Decimal(Math.max(0, input.otNightWeekendHours || 0));
  const otNightHolidayH = new Decimal(Math.max(0, input.otNightHolidayHours || 0));
  const totalOTH = otNormalH
    .plus(otWeekendH)
    .plus(otHolidayH)
    .plus(otNightNormalH)
    .plus(otNightWeekendH)
    .plus(otNightHolidayH);

  // Làm việc ban đêm chuẩn 22h-06h (+30% Điều 98 BLLĐ 2019 - Phần tăng thêm miễn thuế TNCN)
  const nightAllowanceAmountD = nightH.times(hourlyRateD).times(0.3).round();

  // Ngày thường (150%): 100% chịu thuế, 50% miễn thuế
  const otNormalTaxableD = otNormalH.times(hourlyRateD).times(1.0).round();
  const otNormalExemptD = otNormalH.times(hourlyRateD).times(0.5).round();
  const otNormalAmountD = otNormalTaxableD.plus(otNormalExemptD);

  // Cuối tuần (200%): 100% chịu thuế, 100% miễn thuế
  const otWeekendTaxableD = otWeekendH.times(hourlyRateD).times(1.0).round();
  const otWeekendExemptD = otWeekendH.times(hourlyRateD).times(1.0).round();
  const otWeekendAmountD = otWeekendTaxableD.plus(otWeekendExemptD);

  // Ngày lễ/tết (300%): 100% chịu thuế, 200% miễn thuế
  const otHolidayTaxableD = otHolidayH.times(hourlyRateD).times(1.0).round();
  const otHolidayExemptD = otHolidayH.times(hourlyRateD).times(2.0).round();
  const otHolidayAmountD = otHolidayTaxableD.plus(otHolidayExemptD);

  // OT Đêm ngày thường (210%): 100% chịu thuế, 110% miễn thuế
  const otNightNormalTaxableD = otNightNormalH.times(hourlyRateD).times(1.0).round();
  const otNightNormalExemptD = otNightNormalH.times(hourlyRateD).times(1.1).round();
  const otNightNormalAmountD = otNightNormalTaxableD.plus(otNightNormalExemptD);

  // OT Đêm cuối tuần (270%): 100% chịu thuế, 170% miễn thuế
  const otNightWeekendTaxableD = otNightWeekendH.times(hourlyRateD).times(1.0).round();
  const otNightWeekendExemptD = otNightWeekendH.times(hourlyRateD).times(1.7).round();
  const otNightWeekendAmountD = otNightWeekendTaxableD.plus(otNightWeekendExemptD);

  // OT Đêm ngày lễ/tết (390%): 100% chịu thuế, 290% miễn thuế
  const otNightHolidayTaxableD = otNightHolidayH.times(hourlyRateD).times(1.0).round();
  const otNightHolidayExemptD = otNightHolidayH.times(hourlyRateD).times(2.9).round();
  const otNightHolidayAmountD = otNightHolidayTaxableD.plus(otNightHolidayExemptD);

  const totalOTAmountD = otNormalAmountD
    .plus(otWeekendAmountD)
    .plus(otHolidayAmountD)
    .plus(otNightNormalAmountD)
    .plus(otNightWeekendAmountD)
    .plus(otNightHolidayAmountD);
  const otTaxableAmountD = otNormalTaxableD
    .plus(otWeekendTaxableD)
    .plus(otHolidayTaxableD)
    .plus(otNightNormalTaxableD)
    .plus(otNightWeekendTaxableD)
    .plus(otNightHolidayTaxableD);
  const otExemptAmountD = otNormalExemptD
    .plus(otWeekendExemptD)
    .plus(otHolidayExemptD)
    .plus(otNightNormalExemptD)
    .plus(otNightWeekendExemptD)
    .plus(otNightHolidayExemptD);

  const advanceAmountD = new Decimal(Math.max(0, input.advanceAmount || 0)).round();
  const bonusAmountD = new Decimal(Math.max(0, input.bonusAmount || 0)).round();
  const otherDeductionsD = new Decimal(Math.max(0, input.otherDeductions || 0)).round();

  // Phụ cấp: Nếu 0 công & 0 phép hưởng lương -> cắt toàn bộ phụ cấp gắn với đi làm thực tế
  let taxableAllowancesD = new Decimal(Math.max(0, input.taxableAllowances || 0)).round();
  let nonTaxableAllowancesD = new Decimal(Math.max(0, input.nonTaxableAllowances || 0)).round();
  let insuranceAllowanceD = new Decimal(0);
  let allowanceBreakdown: AllowanceCalculationDetail[] | undefined = undefined;

  if (totalPaidDaysD.equals(0)) {
    taxableAllowancesD = new Decimal(0);
    nonTaxableAllowancesD = new Decimal(0);
    insuranceAllowanceD = new Decimal(0);
    allowanceBreakdown = [];
  } else if (input.allowanceItems && input.allowanceItems.length > 0) {
    const baseOtherTaxableD = actualBaseSalaryD.plus(otTaxableAmountD).plus(bonusAmountD);
    const alwResult = calculateAllowancesForPayroll(
      input.allowanceItems,
      baseOtherTaxableD.toNumber(),
      { lunchAllowanceCap: policy.lunchAllowanceCap }
    );
    taxableAllowancesD = new Decimal(alwResult.totalTaxable);
    nonTaxableAllowancesD = new Decimal(alwResult.totalTaxExempt);
    insuranceAllowanceD = new Decimal(alwResult.totalInsuranceSubject);
    allowanceBreakdown = alwResult.items;
  }

  // 3. Tổng thu nhập Gross = Lương thực tế + Phụ cấp chịu thuế + Phụ cấp miễn thuế + Tiền OT + Phụ cấp đêm 30% + Thưởng
  const grossSalaryD = actualBaseSalaryD
    .plus(taxableAllowancesD)
    .plus(nonTaxableAllowancesD)
    .plus(totalOTAmountD)
    .plus(nightAllowanceAmountD)
    .plus(bonusAmountD);

  // 4. Loại hợp đồng & Bảo hiểm bắt buộc:
  const contractType = detectContractType({
    contractType: input.contractType,
    position: input.position,
    role: input.role,
    note: input.note,
  });
  const isProbationOrCollaborator =
    contractType === 'PROBATION' || contractType === 'COLLABORATOR' || contractType === 'SEASONAL';

  const bhxhCapD = new Decimal(policy.baseSalary).times(policy.maxBaseSalaryMultiplier);
  const region = input.region || 'I';
  const minWage = policy.regionalMinWages[region] || policy.regionalMinWages['I'];
  const bhtnCapD = new Decimal(minWage).times(20);

  const insuranceBaseD = contractSalaryD.plus(insuranceAllowanceD);
  const baseForBhxhBhytD = Decimal.min(insuranceBaseD, bhxhCapD);
  const baseForBhtnD = Decimal.min(insuranceBaseD, bhtnCapD);

  // Miễn BHXH khi thử việc/CTV HOẶC nghỉ không lương >= 14 ngày (tổng công tính lương < 14)
  const isInsuranceExemptDueToUnpaidLeave =
    !isProbationOrCollaborator && (new Decimal(unpaidLeaveDays).greaterThanOrEqualTo(14) || totalPaidDaysD.lessThan(14));
  const qualifiesForInsurance =
    !isProbationOrCollaborator && !isInsuranceExemptDueToUnpaidLeave && contractSalaryD.greaterThan(0) && grossSalaryD.greaterThan(0);

  let bhxhEmployeeD = new Decimal(0);
  let bhytEmployeeD = new Decimal(0);
  let bhtnEmployeeD = new Decimal(0);
  let totalInsuranceEmployeeD = new Decimal(0);

  if (qualifiesForInsurance) {
    const rawBhxhEmp = baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhxh).round();
    const rawBhytEmp = baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhyt).round();
    const rawBhtnEmp = baseForBhtnD.times(policy.employeeInsuranceRates.bhtn).round();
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
  }

  // Doanh nghiệp đóng (chuẩn 21.5%: 17% BHXH + 3% BHYT + 1% BHTN + 0.5% TNLĐ-BNN)
  const bhxhEmployerD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhxh).round() : new Decimal(0);
  const bhytEmployerD = qualifiesForInsurance ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhyt).round() : new Decimal(0);
  const bhtnEmployerD = qualifiesForInsurance ? baseForBhtnD.times(policy.employerInsuranceRates.bhtn).round() : new Decimal(0);
  const bhtnldEmployerD = qualifiesForInsurance
    ? baseForBhxhBhytD.times(policy.employerInsuranceRates.bhtnldEmployer ?? 0.005).round()
    : new Decimal(0);
  const totalInsuranceEmployerD = bhxhEmployerD.plus(bhytEmployerD).plus(bhtnEmployerD).plus(bhtnldEmployerD);
  const totalEmployerCostD = grossSalaryD.plus(totalInsuranceEmployerD);

  // 5. Giảm trừ gia cảnh & Thuế TNCN:
  const exemptIncomeD = nonTaxableAllowancesD.plus(otExemptAmountD).plus(nightAllowanceAmountD);
  const taxableIncomeD = Decimal.max(0, grossSalaryD.minus(exemptIncomeD));

  let personalDeductionD = new Decimal(0);
  let dependentDeductionD = new Decimal(0);
  let totalDeductionsD = new Decimal(0);
  let assessableIncomeD = new Decimal(0);
  let pitAmountD = new Decimal(0);
  let taxCalculationMethod: 'PROGRESSIVE' | 'FLAT_10' = 'PROGRESSIVE';
  const dependentsCount = Math.max(0, Math.floor(input.dependents || 0));
  const taxBracketBreakdown: { bracket: number; taxableInBracket: number; rate: number; taxAmount: number }[] = [];

  if (isProbationOrCollaborator) {
    taxCalculationMethod = 'FLAT_10';
    assessableIncomeD = taxableIncomeD;
    if (taxableIncomeD.greaterThanOrEqualTo(2000000)) {
      pitAmountD = taxableIncomeD.times(0.10).round();
    }
  } else {
    taxCalculationMethod = 'PROGRESSIVE';
    personalDeductionD = new Decimal(policy.personalDeduction).round();
    dependentDeductionD = new Decimal(policy.dependentDeduction).times(dependentsCount).round();
    totalDeductionsD = personalDeductionD.plus(dependentDeductionD);

    assessableIncomeD = Decimal.max(
      0,
      taxableIncomeD.minus(totalInsuranceEmployeeD).minus(totalDeductionsD)
    );

    if (assessableIncomeD.greaterThan(0)) {
      for (const b of policy.brackets) {
        const bMinD = new Decimal(b.min);
        const bMaxD = new Decimal(b.max);
        if (assessableIncomeD.greaterThan(bMinD)) {
          const inBracketD = Decimal.min(assessableIncomeD, bMaxD).minus(bMinD);
          const taxInB = inBracketD.times(b.rate);
          pitAmountD = pitAmountD.plus(taxInB);
          taxBracketBreakdown.push({
            bracket: b.bracket,
            taxableInBracket: inBracketD.round().toNumber(),
            rate: b.rate,
            taxAmount: taxInB.round().toNumber(),
          });
        }
      }
      pitAmountD = pitAmountD.round();
    }
  }

  // 7. Lương Net và Thực Lĩnh:
  const netSalaryD = Decimal.max(0, grossSalaryD.minus(totalInsuranceEmployeeD).minus(pitAmountD));
  const rawFinalTakeHomeD = netSalaryD.minus(advanceAmountD).minus(otherDeductionsD).round();
  const finalTakeHomeD = input.allowNegativeTakeHome ? rawFinalTakeHomeD : Decimal.max(0, rawFinalTakeHomeD);
  const isNegativeTakeHome = finalTakeHomeD.lessThan(0);
  const clawbackAmount = isNegativeTakeHome ? finalTakeHomeD.abs().toNumber() : 0;

  return {
    employeeCode: input.employeeCode || "NV001",
    fullName: input.fullName || "Nhân viên",
    department: input.department || "Phòng Kỹ Thuật",
    region,
    contractType,
    taxCalculationMethod,
    standardWorkDays: standardDays,
    actualWorkDays: actualDays,
    paidLeaveDays,
    unpaidLeaveDays,
    totalPaidDays: totalPaidDaysD.toNumber(),

    contractSalary: contractSalaryD.toNumber(),
    actualBaseSalary: actualBaseSalaryD.toNumber(),
    hourlyRate: hourlyRateD.round().toNumber(),

    taxableAllowances: taxableAllowancesD.toNumber(),
    nonTaxableAllowances: nonTaxableAllowancesD.toNumber(),
    totalAllowances: taxableAllowancesD.plus(nonTaxableAllowancesD).toNumber(),
    bonusAmount: bonusAmountD.toNumber(),
    allowanceBreakdown,

    otNormalHours: otNormalH.toNumber(),
    otWeekendHours: otWeekendH.toNumber(),
    otHolidayHours: otHolidayH.toNumber(),
    nightHours: nightH.toNumber(),
    otNightNormalHours: otNightNormalH.toNumber(),
    otNightWeekendHours: otNightWeekendH.toNumber(),
    otNightHolidayHours: otNightHolidayH.toNumber(),
    totalOTHours: totalOTH.toNumber(),
    otNormalAmount: otNormalAmountD.toNumber(),
    otWeekendAmount: otWeekendAmountD.toNumber(),
    otHolidayAmount: otHolidayAmountD.toNumber(),
    nightAllowanceAmount: nightAllowanceAmountD.toNumber(),
    otNightNormalAmount: otNightNormalAmountD.toNumber(),
    otNightWeekendAmount: otNightWeekendAmountD.toNumber(),
    otNightHolidayAmount: otNightHolidayAmountD.toNumber(),
    totalOTAmount: totalOTAmountD.toNumber(),
    otTaxableAmount: otTaxableAmountD.toNumber(),
    otExemptAmount: otExemptAmountD.toNumber(),

    grossSalary: grossSalaryD.toNumber(),

    insuranceBase: insuranceBaseD.toNumber(),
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

    taxableIncome: taxableIncomeD.toNumber(),
    assessableIncome: assessableIncomeD.toNumber(),
    taxBracketBreakdown,
    pitAmount: pitAmountD.toNumber(),

    netSalary: netSalaryD.toNumber(),
    advanceAmount: advanceAmountD.toNumber(),
    otherDeductions: otherDeductionsD.toNumber(),
    finalTakeHome: finalTakeHomeD.toNumber(),
    isNegativeTakeHome,
    clawbackAmount,

    lateCount: input.lateCount,
    unexcusedAbsenceDays: input.unexcusedAbsenceDays,
    attendanceDeductionAmount: input.attendanceDeductionAmount,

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
    totalNightAllowance: number;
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
  let sumContractBase = new Decimal(0);
  let sumBase = new Decimal(0);
  let sumAllowances = new Decimal(0);
  let sumTaxExemptAllowances = new Decimal(0);
  let sumTaxableAllowances = new Decimal(0);
  let sumOT = new Decimal(0);
  let sumOTExempt = new Decimal(0);
  let sumNightAllowance = new Decimal(0);
  let sumEmpIns = new Decimal(0);
  let sumEmprIns = new Decimal(0);
  let sumEmprCost = new Decimal(0);
  let sumPIT = new Decimal(0);
  let sumAdvance = new Decimal(0);
  let sumNet = new Decimal(0);
  let sumTakeHome = new Decimal(0);
  const byDeptDecimal: Record<string, { count: number; gross: Decimal; takeHome: Decimal }> = {};

  for (const r of results) {
    sumGross = sumGross.plus(r.grossSalary);
    sumContractBase = sumContractBase.plus(r.contractSalary);
    sumBase = sumBase.plus(r.actualBaseSalary);
    sumAllowances = sumAllowances.plus(r.totalAllowances ?? new Decimal(r.taxableAllowances).plus(r.nonTaxableAllowances));
    sumTaxExemptAllowances = sumTaxExemptAllowances.plus(r.nonTaxableAllowances);
    sumTaxableAllowances = sumTaxableAllowances.plus(r.taxableAllowances);
    sumOT = sumOT.plus(r.totalOTAmount);
    sumOTExempt = sumOTExempt.plus(r.otExemptAmount);
    sumNightAllowance = sumNightAllowance.plus(r.nightAllowanceAmount || 0);
    sumEmpIns = sumEmpIns.plus(r.totalInsuranceEmployee);
    sumEmprIns = sumEmprIns.plus(r.totalInsuranceEmployer);
    sumEmprCost = sumEmprCost.plus(r.totalEmployerCost);
    sumPIT = sumPIT.plus(r.pitAmount);
    sumAdvance = sumAdvance.plus(r.advanceAmount);
    sumNet = sumNet.plus(r.netSalary);
    sumTakeHome = sumTakeHome.plus(r.finalTakeHome);

    const d = r.department || "Khác";
    if (!byDeptDecimal[d]) {
      byDeptDecimal[d] = { count: 0, gross: new Decimal(0), takeHome: new Decimal(0) };
    }
    byDeptDecimal[d].count++;
    byDeptDecimal[d].gross = byDeptDecimal[d].gross.plus(r.grossSalary);
    byDeptDecimal[d].takeHome = byDeptDecimal[d].takeHome.plus(r.finalTakeHome);
  }

  const byDept: Record<string, { count: number; totalGross: number; totalTakeHome: number }> = {};
  for (const [dept, val] of Object.entries(byDeptDecimal)) {
    byDept[dept] = {
      count: val.count,
      totalGross: val.gross.round().toNumber(),
      totalTakeHome: val.takeHome.round().toNumber(),
    };
  }

  return {
    results,
    errors,
    elapsedMs,
    summary: {
      totalEmployees: results.length,
      totalGross: sumGross.round().toNumber(),
      totalBaseSalary: sumBase.round().toNumber(),
      totalAllowances: sumAllowances.round().toNumber(),
      totalTaxExemptAllowances: sumTaxExemptAllowances.round().toNumber(),
      totalTaxableAllowances: sumTaxableAllowances.round().toNumber(),
      totalOTAmount: sumOT.round().toNumber(),
      totalOTExempt: sumOTExempt.round().toNumber(),
      totalNightAllowance: sumNightAllowance.round().toNumber(),
      totalEmployeeInsurance: sumEmpIns.round().toNumber(),
      totalEmployerInsurance: sumEmprIns.round().toNumber(),
      totalEmployerCost: sumEmprCost.round().toNumber(),
      totalPIT: sumPIT.round().toNumber(),
      totalAdvance: sumAdvance.round().toNumber(),
      totalNet: sumNet.round().toNumber(),
      totalFinalTakeHome: sumTakeHome.round().toNumber(),
      byDepartment: byDept,
    },
  };
}
