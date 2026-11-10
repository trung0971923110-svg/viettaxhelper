import Decimal from 'decimal.js';
import { MonthlyIncome, AnnualForecastResult, MonthlyForecastDetail, CumulativePoint } from '../../types/du-bao-thue';
import { Region, Period } from '../../types/tien-luong';
import { getTaxPolicyConfig, TaxPolicyConfig } from '../tinh-thue/dong-co-quy-tac-thue';

/**
 * Tính thuế TNCN theo biểu thuế lũy tiến từng phần của chính sách
 */
function computeTaxFromBrackets(assessableIncomeD: Decimal, policy: TaxPolicyConfig): Decimal {
  const val = assessableIncomeD.toNumber();
  if (val <= 0) return new Decimal(0);

  let taxD = new Decimal(0);
  for (const b of policy.brackets) {
    if (val > b.min) {
      const inBracket = Math.min(val, b.max) - b.min;
      taxD = taxD.plus(new Decimal(inBracket).times(b.rate));
    }
  }
  return taxD.round();
}

/**
 * ĐỘNG CƠ DỰ BÁO & QUYẾT TOÁN THUẾ TNCN CẢ NĂM (ANNUAL TAX FINALIZATION SIMULATOR)
 * ============================================================================
 * Tuân thủ nghiêm ngặt Luật Thuế TNCN (Thông tư 111/2013/TT-BTC & TT 80/2021/TT-BTC)
 * và Luật BHXH Việt Nam (Quyết định 595/QĐ-BHXH, NĐ 73/2024/NĐ-CP & NĐ 74/2024/NĐ-CP):
 * - 100% số học tài chính dùng Decimal.js để triệt tiêu sai số làm tròn.
 * - Bảo hiểm bắt buộc 10.5% (BHXH 8%, BHYT 1.5%, BHTN 1%) CHỈ TÍNH TRÊN LƯƠNG CƠ BẢN.
 *   Tuyệt đối KHÔNG trích bảo hiểm trên tiền thưởng Tết/Lễ (bonus) và làm thêm giờ (OT).
 * - Tổng Gross cả năm bao gồm đầy đủ toàn bộ thu nhập thực nhận (kể cả OT Miễn thuế).
 * - Quyết toán năm quy đổi thu nhập tính thuế bình quân 12 tháng theo đúng quy định quyết toán thuế.
 */
export function calculateAnnualForecast(
  monthlyIncomes: MonthlyIncome[],
  region: Region = 'I',
  dependents: number = 0,
  period: Period = 'H1_2026'
): AnnualForecastResult {
  const policy = getTaxPolicyConfig(period);

  // Mức trần đóng BHXH/BHYT tối đa = 20 lần lương cơ sở (2.340.000 * 20 = 46.800.000 đ)
  const bhxhCapD = new Decimal(policy.baseSalary).times(policy.maxBaseSalaryMultiplier);

  // Mức trần đóng BHTN tối đa = 20 lần mức lương tối thiểu vùng (Vùng I: 5.310.000 * 20 = 106.200.000 đ)
  const minWage = policy.regionalMinWages[region] || policy.regionalMinWages['I'];
  const bhtnCapD = new Decimal(minWage).times(20);

  // Giảm trừ gia cảnh định mức tháng
  const personalDeductionD = new Decimal(policy.personalDeduction);
  const dependentCount = Math.max(0, Math.floor(dependents || 0));
  const dependentDeductionD = new Decimal(policy.dependentDeduction).times(dependentCount);
  const monthlyDeductionsD = personalDeductionD.plus(dependentDeductionD);

  let totalGrossD = new Decimal(0);
  let totalInsuranceD = new Decimal(0);
  let totalMonthlyTaxPaidD = new Decimal(0);

  const monthlyBreakdown: MonthlyForecastDetail[] = [];
  const cumulativeData: CumulativePoint[] = [];

  let cumGrossD = new Decimal(0);
  let cumTaxD = new Decimal(0);
  let cumNetD = new Decimal(0);

  for (const income of monthlyIncomes) {
    const baseSalaryD = new Decimal(Math.max(0, income.baseSalary || 0));
    const bonusD = new Decimal(Math.max(0, income.bonus || 0));
    const otExemptD = new Decimal(Math.max(0, income.otExempt || 0));
    const otTaxableD = new Decimal(Math.max(0, income.otTaxable || 0));
    const otherIncomeD = new Decimal(Math.max(0, income.otherIncome || 0));

    // 1. Tổng Gross thực tế = Lương + Thưởng + Toàn bộ OT (miễn + chịu) + Thu nhập khác
    const grossTotalD = baseSalaryD
      .plus(bonusD)
      .plus(otExemptD)
      .plus(otTaxableD)
      .plus(otherIncomeD);

    // 2. Bảo hiểm bắt buộc phần người lao động (10.5%):
    // ĐÚNG LUẬT: Chỉ tính trên lương cơ bản (baseSalary), TUYỆT ĐỐI không tính trên Tiền thưởng và OT!
    let monthInsuranceD = new Decimal(0);
    if (baseSalaryD.greaterThan(0)) {
      const baseForBhxhBhytD = Decimal.min(baseSalaryD, bhxhCapD);
      const baseForBhtnD = Decimal.min(baseSalaryD, bhtnCapD);

      const bhxhD = baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhxh); // 8%
      const bhytD = baseForBhxhBhytD.times(policy.employeeInsuranceRates.bhyt); // 1.5%
      const bhtnD = baseForBhtnD.times(policy.employeeInsuranceRates.bhtn);     // 1%
      monthInsuranceD = Decimal.min(bhxhD.plus(bhytD).plus(bhtnD), grossTotalD);
    }

    // 3. Thu nhập chịu thuế (TNCT) = Tổng Gross - Thu nhập miễn thuế
    // Bao gồm: OT miễn thuế (Điều 9 TT 111/2013) & Phụ cấp tiền ăn trưa miễn thuế tối đa 730k/tháng (TT 26/2016/TT-BLĐTBXH)
    const lunchCapD = new Decimal(policy.lunchAllowanceCap || 730_000);
    const lunchExemptD = Decimal.min(otherIncomeD, lunchCapD);
    const monthExemptD = otExemptD.plus(lunchExemptD);
    const taxableIncomeD = Decimal.max(0, grossTotalD.minus(monthExemptD));

    // 4. Thu nhập tính thuế (TNTT) tạm tính tháng = TNCT - Bảo hiểm NLĐ - Giảm trừ gia cảnh
    const assessableIncomeD = Decimal.max(
      0,
      taxableIncomeD.minus(monthInsuranceD).minus(monthlyDeductionsD)
    );

    // 5. Thuế TNCN tạm tính trong tháng (theo biểu thuế lũy tiến từng phần)
    const provisionalTaxD = computeTaxFromBrackets(assessableIncomeD, policy);

    // 6. Lương Net thực nhận trong tháng = Gross - Bảo hiểm - Thuế
    const netSalaryD = Decimal.max(0, grossTotalD.minus(monthInsuranceD).minus(provisionalTaxD));

    totalGrossD = totalGrossD.plus(grossTotalD);
    totalInsuranceD = totalInsuranceD.plus(monthInsuranceD);
    totalMonthlyTaxPaidD = totalMonthlyTaxPaidD.plus(provisionalTaxD);

    monthlyBreakdown.push({
      month: income.month,
      gross: grossTotalD.round().toNumber(),
      insurance: monthInsuranceD.round().toNumber(),
      taxableIncome: assessableIncomeD.round().toNumber(),
      provisionalTax: provisionalTaxD.round().toNumber(),
      net: netSalaryD.round().toNumber(),
    });

    cumGrossD = cumGrossD.plus(grossTotalD);
    cumTaxD = cumTaxD.plus(provisionalTaxD);
    cumNetD = cumNetD.plus(netSalaryD);

    cumulativeData.push({
      month: income.month,
      cumulativeGross: cumGrossD.round().toNumber(),
      cumulativeTax: cumTaxD.round().toNumber(),
      cumulativeNet: cumNetD.round().toNumber(),
    });
  }

  // 7. QUYẾT TOÁN THUẾ NĂM (Annual Finalization theo Thông tư 111/2013/TT-BTC & TT 80/2021/TT-BTC):
  // Tổng giảm trừ gia cảnh cả năm (12 tháng)
  const annualTotalDeductionsD = monthlyDeductionsD.times(12);

  // Tổng thu nhập chịu thuế cả năm (Tổng Gross cả năm - Tổng thu nhập miễn thuế cả năm gồm OT miễn & Ăn trưa)
  const totalExemptAllYearD = monthlyIncomes.reduce((sum, m) => {
    const otEx = new Decimal(Math.max(0, m.otExempt || 0));
    const oth = new Decimal(Math.max(0, m.otherIncome || 0));
    const lunchEx = Decimal.min(oth, new Decimal(policy.lunchAllowanceCap || 730_000));
    return sum.plus(otEx).plus(lunchEx);
  }, new Decimal(0));
  const annualTaxableGrossD = Decimal.max(0, totalGrossD.minus(totalExemptAllYearD));

  // Tổng thu nhập tính thuế cả năm (Annual Assessable Income)
  const annualAssessableIncomeD = Decimal.max(
    0,
    annualTaxableGrossD.minus(totalInsuranceD).minus(annualTotalDeductionsD)
  );

  // Tính thuế thực tế cả năm theo phương pháp bình quân tháng * 12:
  const monthlyAverageAssessableD = annualAssessableIncomeD.dividedBy(12);
  const monthlyAverageTaxD = computeTaxFromBrackets(monthlyAverageAssessableD, policy);
  const annualTaxOwedD = monthlyAverageTaxD.times(12).round();

  // Chênh lệch thuế: Số thuế thực tế cả năm - Số thuế đã tạm nộp 12 tháng
  // taxDifference > 0: Nộp thêm (do phát sinh nghĩa vụ cao hơn số tạm nộp)
  // taxDifference < 0: Hoàn thuế (do số đã tạm nộp cao hơn nghĩa vụ cả năm)
  const taxDifferenceD = annualTaxOwedD.minus(totalMonthlyTaxPaidD);

  return {
    totalGrossIncome: totalGrossD.round().toNumber(),
    totalInsurance: totalInsuranceD.round().toNumber(),
    totalDeductions: annualTotalDeductionsD.round().toNumber(),
    totalTaxableIncome: annualAssessableIncomeD.round().toNumber(),
    annualTaxOwed: annualTaxOwedD.toNumber(),
    totalMonthlyTaxPaid: totalMonthlyTaxPaidD.round().toNumber(),
    taxDifference: taxDifferenceD.round().toNumber(),
    monthlyBreakdown,
    cumulativeData,
  };
}
