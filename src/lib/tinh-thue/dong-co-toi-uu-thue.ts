import { Region, Period } from '@/types/tien-luong';
import { calculateSalary } from './dong-co-tinh-thue';
import { calculateProgressiveTax } from './bac-thue';
import { getConfig, getCurrentPeriod } from './hang-so-thue';
import Decimal from 'decimal.js';

// ============================================================================
// 1. MODULE TÁI CƠ CẤU THU NHẬP & PHÚC LỢI MIỄN THUẾ (INCOME RESTRUCTURING)
// ============================================================================
export interface IncomeRestructureInput {
  baseSalary: number; // Lương cơ bản theo HĐLĐ (dùng đóng BH)
  region: Region;
  dependents: number;
  period: Period;

  // Phụ cấp & Phúc lợi
  lunchAllowance: number; // Tiền ăn trưa/giữa ca
  isCompanyMeal: boolean; // Công ty tự nấu ăn/cung cấp suất ăn (miễn 100%)
  uniformAllowance: number; // Tiền trang phục (tối đa 5tr/năm = 416.667đ/tháng miễn thuế nếu chi tiền mặt)
  isCompanyUniform?: boolean; // Trang phục cấp bằng hiện vật (miễn 100% không khống chế trần 5tr theo TT 111)
  telephoneTravelAllowance: number; // Tiền điện thoại, xăng xe công tác phí theo quy chế nội bộ (miễn 100%)
  childCareAllowance?: number; // Phụ cấp nuôi con nhỏ / giữ trẻ cho NLĐ theo Khoản 10 Điều 2 TT 111/2013/TT-BTC (miễn 100%)

  // Làm thêm giờ (OT)
  otNormalHours: number; // 150% (50% miễn thuế)
  otWeekendHours: number; // 200% (100% miễn thuế)
  otHolidayHours: number; // 300% (200% miễn thuế)

  // Các khoản giảm trừ bổ sung
  voluntaryPension: number; // Quỹ hưu trí tự nguyện (tối đa 1.000.000đ/tháng)
  charityDonation: number; // Đóng góp từ thiện, nhân đạo
  studyAndResearchFund: number; // Quỹ khuyến học, tài trợ nghiên cứu khoa học, đào tạo công nghệ
}

export interface IncomeRestructureResult {
  totalGrossIncome: number;
  taxableIncomeBefore: number;
  taxAmountBefore: number;
  netIncomeBefore: number;

  exemptLunch: number;
  exemptUniform: number;
  exemptTelephoneTravel: number;
  exemptChildCare?: number;
  exemptOT: number;
  totalExemptIncome: number;

  totalExtraDeductions: number; // Hưu trí + Từ thiện + Nghiên cứu khoa học
  taxableIncomeAfter: number;
  taxAmountAfter: number;
  netIncomeAfter: number;

  monthlySavings: number;
  annualSavings: number;
  effectiveTaxRateBefore: number;
  effectiveTaxRateAfter: number;
}

export function calculateIncomeRestructure(input: IncomeRestructureInput): IncomeRestructureResult {
  const period = input.period || getCurrentPeriod();
  const config = getConfig(period);

  const baseSalary = Math.max(0, input.baseSalary);
  const hourlyRate = baseSalary > 0 ? baseSalary / 208 : 0;

  // 1. Tính toán OT
  const otNormalTotal = input.otNormalHours * hourlyRate * 1.5;
  const otNormalExempt = input.otNormalHours * hourlyRate * 0.5;

  const otWeekendTotal = input.otWeekendHours * hourlyRate * 2.0;
  const otWeekendExempt = input.otWeekendHours * hourlyRate * 1.0;

  const otHolidayTotal = input.otHolidayHours * hourlyRate * 3.0;
  const otHolidayExempt = input.otHolidayHours * hourlyRate * 2.0;

  const totalOTAmount = otNormalTotal + otWeekendTotal + otHolidayTotal;
  const exemptOT = otNormalExempt + otWeekendExempt + otHolidayExempt;

  // 2. Tiền ăn trưa miễn thuế (TT 26/2015/TT-BLĐTBXH: tối đa 730k/tháng nếu chi tiền mặt, miễn toàn bộ nếu nấu/suất ăn)
  const exemptLunch = input.isCompanyMeal
    ? input.lunchAllowance
    : Math.min(input.lunchAllowance, 730000);

  // 3. Tiền trang phục miễn thuế (TT 111/2013/TT-BTC: tối đa 5tr/năm = 416.667đ/tháng nếu chi tiền mặt, miễn toàn bộ nếu cấp bằng hiện vật)
  const exemptUniform = input.isCompanyUniform
    ? input.uniformAllowance
    : Math.min(input.uniformAllowance, Math.round(5000000 / 12));

  // 4. Điện thoại & xăng xe công tác phí theo quy chế nội bộ (Miễn thuế toàn bộ nếu có hóa đơn/chứng từ hợp lệ)
  const exemptTelephoneTravel = Math.max(0, input.telephoneTravelAllowance);

  // 5. Phụ cấp nuôi con nhỏ / giữ trẻ (Khoản 10 Điều 2 TT 111/2013/TT-BTC: miễn toàn bộ theo quy chế nội bộ)
  const exemptChildCare = Math.max(0, input.childCareAllowance || 0);

  // Tổng phụ cấp & phúc lợi
  const totalAllowances =
    input.lunchAllowance + input.uniformAllowance + input.telephoneTravelAllowance + exemptChildCare;

  // Tổng thu nhập Gross thực tế của nhân viên
  const totalGrossIncome = baseSalary + totalAllowances + totalOTAmount;

  // 5. Kịch bản CHƯA TỐI ƯU (Coi toàn bộ thu nhập là chịu thuế, không bóc tách phụ cấp)
  const defaultCalc = calculateSalary({
    amount: totalGrossIncome,
    direction: 'gross-to-net',
    region: input.region,
    dependents: input.dependents,
    period,
  });

  const taxAmountBefore = defaultCalc.taxAmount;
  const netIncomeBefore = defaultCalc.netSalary;
  const taxableIncomeBefore = defaultCalc.taxableIncome;

  // 6. Kịch bản ĐÃ TỐI ƯU HÓA (Bóc tách miễn thuế + Các khoản giảm trừ bổ sung)
  const totalExemptIncome =
    exemptLunch + exemptUniform + exemptTelephoneTravel + exemptChildCare + exemptOT;

  // Giảm trừ bổ sung (Hưu trí tối đa 1tr, từ thiện, quỹ khuyến học/nghiên cứu khoa học)
  const voluntaryPensionDeductible = Math.min(input.voluntaryPension, 1000000);
  const charityDeductible = Math.max(0, input.charityDonation);
  const studyFundDeductible = Math.max(0, input.studyAndResearchFund);
  const totalExtraDeductions =
    voluntaryPensionDeductible + charityDeductible + studyFundDeductible;

  // Bảo hiểm NLĐ đóng (tính trên lương cơ bản có kẹp trần)
  const insuranceBase = Math.min(baseSalary, config.insuranceConfig.insuranceCap);
  const bhtnBase = Math.min(
    baseSalary,
    config.insuranceConfig.bhtnCap[input.region] || config.insuranceConfig.bhtnCap['I']
  );
  const insuranceTotal =
    insuranceBase * 0.08 + insuranceBase * 0.015 + bhtnBase * 0.01;

  // Giảm trừ gia cảnh
  const personalDeduction = config.taxConfig.personalDeduction;
  const dependentDeduction = config.taxConfig.dependentDeduction * Math.max(0, input.dependents);
  const totalFamilyDeduction = personalDeduction + dependentDeduction;

  // Thu nhập chịu thuế sau khi trừ các khoản miễn thuế
  const assessableAfterExempt = Math.max(0, totalGrossIncome - totalExemptIncome);

  // Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm - Giảm trừ gia cảnh - Giảm trừ bổ sung
  const taxableIncomeAfter = Math.max(
    0,
    assessableAfterExempt - insuranceTotal - totalFamilyDeduction - totalExtraDeductions
  );

  const { totalTax: taxAmountAfter } = calculateProgressiveTax(taxableIncomeAfter);

  // Thu nhập thực nhận sau tối ưu
  const netIncomeAfter = totalGrossIncome - insuranceTotal - taxAmountAfter;

  const monthlySavings = Math.max(0, taxAmountBefore - taxAmountAfter);
  const annualSavings = monthlySavings * 12;

  const effectiveTaxRateBefore =
    totalGrossIncome > 0 ? (taxAmountBefore / totalGrossIncome) * 100 : 0;
  const effectiveTaxRateAfter =
    totalGrossIncome > 0 ? (taxAmountAfter / totalGrossIncome) * 100 : 0;

  return {
    totalGrossIncome: Math.round(totalGrossIncome),
    taxableIncomeBefore: Math.round(taxableIncomeBefore),
    taxAmountBefore: Math.round(taxAmountBefore),
    netIncomeBefore: Math.round(netIncomeBefore),

    exemptLunch: Math.round(exemptLunch),
    exemptUniform: Math.round(exemptUniform),
    exemptTelephoneTravel: Math.round(exemptTelephoneTravel),
    exemptChildCare: Math.round(exemptChildCare),
    exemptOT: Math.round(exemptOT),
    totalExemptIncome: Math.round(totalExemptIncome),

    totalExtraDeductions: Math.round(totalExtraDeductions),
    taxableIncomeAfter: Math.round(taxableIncomeAfter),
    taxAmountAfter: Math.round(taxAmountAfter),
    netIncomeAfter: Math.round(netIncomeAfter),

    monthlySavings: Math.round(monthlySavings),
    annualSavings: Math.round(annualSavings),
    effectiveTaxRateBefore: Number(effectiveTaxRateBefore.toFixed(2)),
    effectiveTaxRateAfter: Number(effectiveTaxRateAfter.toFixed(2)),
  };
}

// ============================================================================
// 2. THUẬT TOÁN TỐI ƯU PHÂN BỔ NGƯỜI PHỤ THUỘC CHO GIA ĐÌNH (FAMILY TAX OPTIMIZER)
// ============================================================================
export interface FamilyOptimizerInput {
  husbandGross: number;
  husbandRegion: Region;
  wifeGross: number;
  wifeRegion: Region;
  totalDependents: number;
  period: Period;
}

export interface FamilyScenario {
  husbandDependents: number;
  wifeDependents: number;
  husbandTax: number;
  wifeTax: number;
  totalFamilyTax: number;
  husbandNet: number;
  wifeNet: number;
  totalFamilyNet: number;
  description: string;
}

export interface FamilyOptimizerResult {
  optimalScenario: FamilyScenario;
  worstScenario: FamilyScenario;
  husbandOnlyScenario: FamilyScenario;
  wifeOnlyScenario: FamilyScenario;
  equalSplitScenario: FamilyScenario;
  allScenarios: FamilyScenario[];
  maxAnnualSavings: number; // So sánh phương án tốt nhất vs phương án kém nhất
  recommendationNote: string;
}

export function optimizeFamilyTax(input: FamilyOptimizerInput): FamilyOptimizerResult {
  const period = input.period || getCurrentPeriod();
  const totalNPT = Math.max(0, input.totalDependents);

  const calculatePerson = (gross: number, region: Region, deps: number) => {
    if (gross <= 0) {
      return { tax: 0, net: 0 };
    }
    const res = calculateSalary({
      amount: gross,
      direction: 'gross-to-net',
      region,
      dependents: deps,
      period,
    });
    return { tax: res.taxAmount, net: res.netSalary };
  };

  const scenarios: FamilyScenario[] = [];

  for (let k = totalNPT; k >= 0; k--) {
    const husbandDeps = k;
    const wifeDeps = totalNPT - k;

    const husbandRes = calculatePerson(input.husbandGross, input.husbandRegion, husbandDeps);
    const wifeRes = calculatePerson(input.wifeGross, input.wifeRegion, wifeDeps);

    const totalFamilyTax = husbandRes.tax + wifeRes.tax;
    const totalFamilyNet = husbandRes.net + wifeRes.net;

    scenarios.push({
      husbandDependents: husbandDeps,
      wifeDependents: wifeDeps,
      husbandTax: husbandRes.tax,
      wifeTax: wifeRes.tax,
      totalFamilyTax,
      husbandNet: husbandRes.net,
      wifeNet: wifeRes.net,
      totalFamilyNet,
      description: `Chồng ${husbandDeps} NPT, Vợ ${wifeDeps} NPT`,
    });
  }

  // Sắp xếp tìm kịch bản tối ưu (thuế gia đình nhỏ nhất)
  const sorted = [...scenarios].sort((a, b) => a.totalFamilyTax - b.totalFamilyTax);
  const optimalScenario = sorted[0];
  const worstScenario = sorted[sorted.length - 1];

  const husbandOnlyScenario =
    scenarios.find((s) => s.husbandDependents === totalNPT) || scenarios[0];
  const wifeOnlyScenario =
    scenarios.find((s) => s.wifeDependents === totalNPT) || scenarios[0];

  const halfNPT = Math.floor(totalNPT / 2);
  const equalSplitScenario =
    scenarios.find((s) => s.husbandDependents === halfNPT) || scenarios[0];

  const maxAnnualSavings = Math.max(
    0,
    (worstScenario.totalFamilyTax - optimalScenario.totalFamilyTax) * 12
  );

  let recommendationNote = '';
  if (optimalScenario.husbandDependents === totalNPT) {
    recommendationNote =
      'Thu nhập của Chồng ở bậc thuế cao hơn đáng kể. Đăng ký toàn bộ người phụ thuộc cho Chồng để giảm trừ ở bậc thuế suất cao nhất, giúp giữ lại tối đa tiền cho gia đình.';
  } else if (optimalScenario.wifeDependents === totalNPT) {
    recommendationNote =
      'Thu nhập của Vợ ở bậc thuế cao hơn đáng kể. Đăng ký toàn bộ người phụ thuộc cho Vợ để tối đa hóa số thuế được khấu trừ hàng tháng.';
  } else {
    recommendationNote = `Thu nhập hai vợ chồng tương đương hoặc tiệm cận bậc thuế. Phương án chia Chồng ${optimalScenario.husbandDependents} NPT và Vợ ${optimalScenario.wifeDependents} NPT giúp kéo cả hai người cùng xuống bậc thuế thấp nhất, tránh bị dồn bậc lũy tiến.`;
  }

  return {
    optimalScenario,
    worstScenario,
    husbandOnlyScenario,
    wifeOnlyScenario,
    equalSplitScenario,
    allScenarios: scenarios,
    maxAnnualSavings: Math.round(maxAnnualSavings),
    recommendationNote,
  };
}

// ============================================================================
// 3. PHƯƠNG PHÁP DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (ANNUAL TAX EQUALIZER)
// ============================================================================
export interface AnnualEqualizerInput {
  baseMonthlySalary: number; // Lương đều đặn hàng tháng
  region: Region;
  dependents: number;
  period: Period;
  thirteenthMonthBonus: number; // Thưởng tháng 13 (thường chi vào tháng 12 hoặc Tết)
  performanceBonus: number; // Thưởng KPI / Dự án đột biến trong năm
  bonusMonth: number; // Tháng nhận thưởng lớn (1-12)
  secondaryIncome?: number; // Thu nhập từ nguồn thứ hai / nghề tay trái / vãng lai trong năm
  secondaryTaxWithheld?: number; // Thuế đã tạm khấu trừ tại nguồn thứ 2 (mặc định 10% theo TT 111/2013)
}

export interface AnnualEqualizerResult {
  monthlyIncomes: number[];
  monthlyTaxesPaid: number[];
  monthlyDetails?: {
    month: number;
    gross: number;
    insurance: number;
    familyDeduction: number;
    taxableIncome: number;
    tax: number;
    isBonus: boolean;
  }[];
  totalAnnualGross: number;
  totalAnnualTaxPaidMonthly: number; // Tổng số thuế đã bị trừ tạm tính 12 tháng
  annualOfficialTaxOwed: number; // Số thuế thực tế phải nộp khi quyết toán cả năm
  taxRefundOrDue: number; // Nếu isRefund = true là ĐƯỢC HOÀN THUẾ, nếu false là PHẢI NỘP THÊM
  isRefund: boolean;
  advice: string;
  secondaryIncome?: number;
  secondaryTaxWithheld?: number;
}

export function calculateAnnualEqualizer(input: AnnualEqualizerInput): AnnualEqualizerResult {
  const period = input.period || getCurrentPeriod();
  const config = getConfig(period);

  const monthlyIncomes: number[] = [];
  const monthlyTaxesPaid: number[] = [];
  const monthlyDetails: {
    month: number;
    gross: number;
    insurance: number;
    familyDeduction: number;
    taxableIncome: number;
    tax: number;
    isBonus: boolean;
  }[] = [];

  let totalAnnualGross = 0;
  let totalAnnualTaxPaidMonthly = 0;

  // Tính tạm khấu trừ từng tháng
  // Theo Điều 89 Luật BHXH & Thông tư 59/2015/TT-BLĐTBXH:
  // Tiền thưởng (T13, KPI, sáng kiến...) KHÔNG thuộc cơ sở đóng BHXH bắt buộc.
  // → BHXH luôn tính trên baseMonthlySalary, dù tháng đó có thưởng thêm.
  for (let m = 1; m <= 12; m++) {
    const bonusAmount =
      m === input.bonusMonth
        ? (input.thirteenthMonthBonus || 0) + (input.performanceBonus || 0)
        : 0;
    const monthIncome = input.baseMonthlySalary + bonusAmount;
    const isBonus = bonusAmount > 0;

    monthlyIncomes.push(monthIncome);
    totalAnnualGross += monthIncome;

    // BHXH/BHYT/BHTN luôn tính trên lương cơ bản theo HĐLĐ, không cộng thưởng
    const baseResult = calculateSalary({
      amount: input.baseMonthlySalary,
      direction: 'gross-to-net',
      region: input.region,
      dependents: input.dependents,
      period,
    });

    let monthTax: number;
    const monthInsurance = baseResult.insurance.total;
    const monthFamilyDeduction = baseResult.personalDeduction + baseResult.dependentDeduction;

    if (isBonus) {
      // Tháng thưởng: thuế TNCN tạm nộp = (lương + thưởng - BHXH gốc - giảm trừ) × biểu lũy tiến
      const monthTaxableIncome = Math.max(0, monthIncome - monthInsurance - monthFamilyDeduction);
      const { totalTax } = calculateProgressiveTax(monthTaxableIncome);
      monthTax = Math.round(totalTax);
      monthlyDetails.push({
        month: m,
        gross: monthIncome,
        insurance: monthInsurance,
        familyDeduction: monthFamilyDeduction,
        taxableIncome: monthTaxableIncome,
        tax: monthTax,
        isBonus: true,
      });
    } else {
      monthTax = baseResult.taxAmount;
      monthlyDetails.push({
        month: m,
        gross: monthIncome,
        insurance: monthInsurance,
        familyDeduction: monthFamilyDeduction,
        taxableIncome: baseResult.taxableIncome,
        tax: monthTax,
        isBonus: false,
      });
    }

    monthlyTaxesPaid.push(monthTax);
    totalAnnualTaxPaidMonthly += monthTax;
  }

  // Thu nhập từ nguồn thứ hai / việc ngoài vãng lai (nếu có)
  const secondaryIncome = Math.max(0, input.secondaryIncome || 0);
  const secondaryTaxWithheld =
    input.secondaryTaxWithheld !== undefined
      ? Math.max(0, input.secondaryTaxWithheld)
      : Math.round(secondaryIncome * 0.1); // Thông tư 111/2013: tạm khấu trừ 10% tại nguồn

  totalAnnualGross += secondaryIncome;
  totalAnnualTaxPaidMonthly += secondaryTaxWithheld;

  // TÍNH QUYẾT TOÁN CẢ NĂM (Lũy kế 12 tháng)
  // Tổng bảo hiểm nộp trong 12 tháng (tính theo mức lương đóng bảo hiểm thực tế từng tháng)
  let totalAnnualInsurance = 0;
  for (let m = 1; m <= 12; m++) {
    // Tiền thưởng không phải đóng bảo hiểm bắt buộc theo luật BHXH
    const insuranceBase = Math.min(input.baseMonthlySalary, config.insuranceConfig.insuranceCap);
    const bhtnBase = Math.min(
      input.baseMonthlySalary,
      config.insuranceConfig.bhtnCap[input.region] || config.insuranceConfig.bhtnCap['I']
    );
    totalAnnualInsurance +=
      insuranceBase * 0.08 + insuranceBase * 0.015 + bhtnBase * 0.01;
  }

  // Tổng giảm trừ gia cảnh 12 tháng
  const annualPersonalDeduction = config.taxConfig.personalDeduction * 12;
  const annualDependentDeduction =
    config.taxConfig.dependentDeduction * Math.max(0, input.dependents) * 12;
  const totalAnnualDeductions =
    totalAnnualInsurance + annualPersonalDeduction + annualDependentDeduction;

  // Thu nhập tính thuế cả năm
  const annualTaxableIncome = Math.max(0, totalAnnualGross - totalAnnualDeductions);

  // Thuế quyết toán năm = Tính theo thu nhập tính thuế bình quân tháng x 12
  const monthlyAverageTaxable = annualTaxableIncome / 12;
  const { totalTax: monthlyAverageTax } = calculateProgressiveTax(monthlyAverageTaxable);
  const annualOfficialTaxOwed = Math.round(monthlyAverageTax * 12);

  // Chênh lệch giữa tạm nộp hàng tháng và quyết toán năm
  const diff = totalAnnualTaxPaidMonthly - annualOfficialTaxOwed;
  const isRefund = diff > 0;

  let advice = '';
  if (diff > 100000) {
    advice = `Do tháng ${input.bonusMonth} có tiền thưởng đột biến bị khấu trừ ở bậc thuế cao (lũy tiến nhảy vọt), khi tính bình quân quyết toán cả năm bạn được san phẳng thu nhập. Bạn có quyền làm thủ tục HOÀN THUẾ hoặc bù trừ vào kỳ tính thuế năm sau!`;
  } else if (diff < -100000) {
    if (secondaryIncome > 0) {
      advice = `Do có thêm nguồn thu nhập thứ hai (${secondaryIncome.toLocaleString('vi-VN')} ₫ chỉ bị tạm khấu trừ 10% tại nguồn), khi quyết toán tổng thu nhập bị đẩy lên bậc thuế lũy tiến cao hơn. Bạn cần chuẩn bị nộp bổ sung trước hạn quyết toán 31/03.`;
    } else {
      advice =
        'Do biến động thu nhập hoặc số thuế tạm khấu trừ trong năm chưa đủ so với biểu lũy tiến cả năm, bạn dự kiến phải nộp thêm vào ngân sách nhà nước.';
    }
  } else {
    advice =
      'Số thuế tạm nộp hàng tháng khớp chuẩn xác với nghĩa vụ thuế quyết toán năm. Không phát sinh số thuế thừa thiếu đáng kể.';
  }

  return {
    monthlyIncomes,
    monthlyTaxesPaid,
    monthlyDetails,
    totalAnnualGross: Math.round(totalAnnualGross),
    totalAnnualTaxPaidMonthly: Math.round(totalAnnualTaxPaidMonthly),
    annualOfficialTaxOwed: Math.round(annualOfficialTaxOwed),
    taxRefundOrDue: Math.abs(Math.round(diff)),
    isRefund,
    advice,
    secondaryIncome,
    secondaryTaxWithheld,
  };
}

// ============================================================================
// 4. BIỂU MẪU & CHECKLIST HỒ SƠ CHUẨN CỦA TỔNG CỤC THUẾ
// ============================================================================
export interface TaxTemplateItem {
  id: string;
  code: string;
  title: string;
  category: string;
  description: string;
  downloadFileName: string;
  rawText: string;
}

export const OFFICIAL_TAX_TEMPLATES: TaxTemplateItem[] = [
  {
    id: 'mau-02-dk-npt',
    code: 'Mẫu 02/ĐK-NPT-TNCN',
    title: 'Tờ khai đăng ký người phụ thuộc giảm trừ gia cảnh',
    category: 'Người phụ thuộc',
    description:
      'Biểu mẫu chuẩn ban hành kèm theo Thông tư 105/2020/TT-BTC dùng để đăng ký cấp mã số thuế và giảm trừ gia cảnh cho con cái, cha mẹ.',
    downloadFileName: 'Mau_02_DK_NPT_TNCN_To_Khai_Dang_Ky_NPT.doc',
    rawText: `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
-----------------

TỜ KHAI ĐĂNG KÝ NGƯỜI PHỤ THUỘC GIẢM TRỪ GIA CẢNH
(Dành cho cá nhân có thu nhập từ tiền lương, tiền công)
[Mẫu số: 02/ĐK-NPT-TNCN ban hành kèm theo Thông tư 105/2020/TT-BTC]

Kính gửi: .............................................................. (Cơ quan chi trả thu nhập/Cơ quan thuế)

1. Tên người nộp thuế: ..........................................................................
2. Mã số thuế: ....................................................................................
3. Địa chỉ cư trú: .............................................................................
4. Đơn vị công tác / Chi trả thu nhập: ..........................................................

DANH SÁCH NGƯỜI PHỤ THUỘC ĐĂNG KÝ GIẢM TRỪ GIA CẢNH:
--------------------------------------------------------------------------------------------------
STT | Họ và tên NPT | Ngày sinh | Mã số thuế / CCCD | Quan hệ với NNT | Thời điểm tính giảm trừ
--------------------------------------------------------------------------------------------------
01  | ............. | ../../.... | ................. | Con đẻ / Bố mẹ  | Từ tháng .../2026
02  | ............. | ../../.... | ................. | ............... | Từ tháng .../2026
--------------------------------------------------------------------------------------------------

Tôi cam đoan những thông tin khai trên là đúng sự thật và hoàn toàn chịu trách nhiệm trước pháp luật.

                                                    ......, ngày .... tháng .... năm 2026
                                                            NGƯỜI NỘP THUẾ
                                                             (Ký và ghi rõ họ tên)`,
  },
  {
    id: 'mau-08-ck-tncn',
    code: 'Mẫu 08/CK-TNCN',
    title: 'Bản cam kết về mức thu nhập của người phụ thuộc',
    category: 'Xác nhận thu nhập NPT',
    description:
      'Dành cho trường hợp đăng ký người phụ thuộc là cha mẹ hoặc người thân trong độ tuổi hoặc ngoài độ tuổi lao động có thu nhập bình quân không quá 1.000.000 VNĐ/tháng.',
    downloadFileName: 'Mau_08_CK_TNCN_Cam_Ket_Thu_Nhap_NPT.doc',
    rawText: `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
-----------------

BẢN CAM KẾT VỀ MỨC THU NHẬP CỦA NGƯỜI PHỤ THUỘC
[Mẫu số: 08/CK-TNCN ban hành kèm theo Thông tư 80/2021/TT-BTC]

Kính gửi: Cơ quan thuế / Đơn vị chi trả thu nhập: ................................................

1. Người làm cam kết (Người nộp thuế): ...........................................................
   - Mã số thuế: ................................................................................
   - Số CCCD: ........................ Ngày cấp: .../.../..... Nơi cấp: .........................

2. Cam kết về người phụ thuộc sau đây:
   - Họ và tên người phụ thuộc: .................................................................
   - Ngày tháng năm sinh: ..../..../......... Quan hệ với người nộp thuế: .......................
   - Địa chỉ thường trú: ........................................................................
   - Số CCCD/Định danh: .........................................................................

NỘI DUNG CAM KẾT:
Tôi xin cam kết trong suốt năm 2026, người phụ thuộc nêu trên không có thu nhập hoặc có mức thu nhập bình quân tháng trong năm từ tất cả các nguồn thu nhập không vượt quá 1.000.000 VNĐ (Một triệu đồng chẵn) theo đúng quy định tại Thông tư 111/2013/TT-BTC.

Nếu có bất kỳ sai phạm nào, tôi xin chịu hoàn toàn trách nhiệm trước pháp luật và chịu truy thu toàn bộ số tiền thuế theo quy định.

                                                    ......, ngày .... tháng .... năm 2026
                                                            NGƯỜI CAM KẾT
                                                             (Ký và ghi rõ họ tên)`,
  },
  {
    id: 'mau-08-uq-qtt',
    code: 'Mẫu 08/UQ-QTT-TNCN',
    title: 'Giấy ủy quyền quyết toán thuế TNCN cho Doanh nghiệp',
    category: 'Quyết toán thuế',
    description:
      'Ban hành kèm Thông tư 80/2021/TT-BTC dành cho cá nhân chỉ có thu nhập tại 1 doanh nghiệp (hoặc có thu nhập vãng lai ≤ 10Tr/tháng đã khấu trừ 10%) ủy quyền cho công ty quyết toán thay.',
    downloadFileName: 'Mau_08_UQ_QTT_TNCN_Giay_Uy_Quyen.doc',
    rawText: `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
-----------------

GIẤY ỦY QUYỀN QUYẾT TOÁN THUẾ THU NHẬP CÁ NHÂN
[Mẫu số: 08/UQ-QTT-TNCN ban hành kèm theo Thông tư 80/2021/TT-BTC]

Kính gửi: .............................................................. (Tên doanh nghiệp chi trả thu nhập)

Tên tôi là: ....................................................................................
Mã số thuế: ....................................................................................
Số CCCD: ........................... Ngày cấp: .../.../...... Nơi cấp: ..........................

NĂM ỦY QUYỀN QUYẾT TOÁN: NĂM 2026

Tôi xin cam kết thuộc diện được ủy quyền quyết toán thuế theo quy định của pháp luật:
[x] Trong năm, tôi chỉ có thu nhập từ tiền lương, tiền công tại Công ty (ký HĐLĐ từ 03 tháng trở lên) và thực tế đang làm việc tại Công ty vào thời điểm quyết toán.
[x] Trường hợp có thu nhập vãng lai các nơi khác bình quân tháng trong năm không quá 10 triệu đồng đã được khấu trừ thuế 10% và không có yêu cầu quyết toán thuế đối với phần thu nhập này.

Đề nghị Công ty thay mặt tôi thực hiện quyết toán thuế TNCN năm 2026 với cơ quan thuế.

                                                    ......, ngày .... tháng .... năm 2026
                                                            NGƯỜI ỦY QUYỀN
                                                             (Ký và ghi rõ họ tên)`,
  },
];

