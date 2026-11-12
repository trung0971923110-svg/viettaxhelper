import Decimal from "decimal.js";
import { SalaryInput, SalaryResult, InsuranceBreakdown, TaxBracketDetail } from "../../types/tien-luong";
import { getConfig, getCurrentPeriod } from "./hang-so-thue";

// Cấu hình độ chính xác Decimal cho tính toán tiền tệ
Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

/**
 * Động cơ tính thuế Gross ➔ Net với độ chính xác tài chính tuyệt đối bằng Decimal.js
 * Tránh hoàn toàn lỗi làm tròn số thực của JavaScript (IEEE 754 float)
 */
export function grossToNetDecimal(input: SalaryInput): SalaryResult {
  const period = input.period || getCurrentPeriod();
  const { taxConfig, insuranceConfig } = getConfig(period);

  const grossD = new Decimal(input.amount);

  // 1. Tính mức trần bảo hiểm
  const bhxhCapD = new Decimal(insuranceConfig.insuranceCap);
  const bhytCapD = new Decimal(insuranceConfig.insuranceCap);
  const bhtnCapD = new Decimal(insuranceConfig.bhtnCap[input.region] || insuranceConfig.bhtnCap["I"]);

  const bhxhBaseD = Decimal.min(grossD, bhxhCapD);
  const bhytBaseD = Decimal.min(grossD, bhytCapD);
  const bhtnBaseD = Decimal.min(grossD, bhtnCapD);

  // 2. Tính bảo hiểm phần NLĐ đóng (10.4%)
  const bhxhD = bhxhBaseD.times(insuranceConfig.employeeRates.bhxh).round();
  const bhytD = bhytBaseD.times(insuranceConfig.employeeRates.bhyt).round();
  const bhtnD = bhtnBaseD.times(insuranceConfig.employeeRates.bhtn).round();
  const employeeInsuranceTotalD = bhxhD.plus(bhytD).plus(bhtnD);

  // 3. Tính bảo hiểm phần Doanh nghiệp đóng (21.5%: BHXH 17% + TNLĐ 0.5% + BHYT 3% + BHTN 1%)
  const empBhxhD = bhxhBaseD.times(insuranceConfig.employerRates.bhxh).round();
  const empBhtnldD = bhxhBaseD.times(insuranceConfig.employerRates.bhtnld ?? 0.005).round();
  const empBhytD = bhytBaseD.times(insuranceConfig.employerRates.bhyt).round();
  const empBhtnD = bhtnBaseD.times(insuranceConfig.employerRates.bhtn).round();
  const employerInsuranceTotalD = empBhxhD.plus(empBhtnldD).plus(empBhytD).plus(empBhtnD);

  // 4. Thu nhập trước thuế
  const preTaxIncomeD = Decimal.max(0, grossD.minus(employeeInsuranceTotalD));

  // 5. Giảm trừ gia cảnh
  const personalDeductionD = new Decimal(taxConfig.personalDeduction);
  const dependentDeductionD = new Decimal(taxConfig.dependentDeduction).times(input.dependents || 0);
  const totalDeductionD = personalDeductionD.plus(dependentDeductionD);

  // 6. Thu nhập tính thuế (TNTT)
  const taxableIncomeD = Decimal.max(0, preTaxIncomeD.minus(totalDeductionD));

  // 7. Áp biểu thuế lũy tiến từng phần 5 bậc
  let remainingTaxableD = taxableIncomeD;
  let totalTaxD = new Decimal(0);
  const brackets: TaxBracketDetail[] = [];

  for (let i = 0; i < taxConfig.brackets.length; i++) {
    const b = taxConfig.brackets[i];
    const bMinD = new Decimal(b.min);
    const bMaxD = new Decimal(b.max);
    const rateD = new Decimal(b.rate);

    if (taxableIncomeD.greaterThan(bMinD)) {
      const taxableInBracketD = Decimal.min(taxableIncomeD, bMaxD).minus(bMinD);
      const taxAmountD = taxableInBracketD.times(rateD).round();

      brackets.push({
        bracket: i + 1,
        rate: b.rate,
        taxableInBracket: taxableInBracketD.toNumber(),
        taxAmount: taxAmountD.toNumber(),
      });

      totalTaxD = totalTaxD.plus(taxAmountD);
    }
  }

  // 8. Lương Net thực nhận
  const netSalaryD = grossD.minus(employeeInsuranceTotalD).minus(totalTaxD);

  const insurance: InsuranceBreakdown = {
    bhxh: bhxhD.toNumber(),
    bhyt: bhytD.toNumber(),
    bhtn: bhtnD.toNumber(),
    total: employeeInsuranceTotalD.toNumber(),
    baseSalaryForInsurance: bhxhBaseD.toNumber(),
  };

  const employerInsurance: InsuranceBreakdown = {
    bhxh: empBhxhD.plus(empBhtnldD).toNumber(),
    bhyt: empBhytD.toNumber(),
    bhtn: empBhtnD.toNumber(),
    total: employerInsuranceTotalD.toNumber(),
    baseSalaryForInsurance: bhxhBaseD.toNumber(),
  };

  const effectiveTaxRate = grossD.greaterThan(0)
    ? totalTaxD.dividedBy(grossD).times(100).toDecimalPlaces(2).toNumber()
    : 0;

  return {
    gross: grossD.toNumber(),
    netSalary: netSalaryD.toNumber(),
    insurance,
    employerInsurance,
    personalDeduction: personalDeductionD.toNumber(),
    dependentDeduction: dependentDeductionD.toNumber(),
    totalDeduction: totalDeductionD.toNumber(),
    taxableIncome: taxableIncomeD.toNumber(),
    preTaxIncome: preTaxIncomeD.toNumber(),
    taxAmount: totalTaxD.toNumber(),
    taxBrackets: brackets,
    effectiveTaxRate,
    otExemptAmount: 0,
    otTaxableAmount: 0,
  };
}

/**
 * Quy đổi ngược Net ➔ Gross sử dụng Binary Search chính xác tuyệt đối từng đồng
 */
export function netToGrossDecimal(input: SalaryInput): SalaryResult {
  let low = input.amount;
  let high = input.amount * 3;
  let mid = 0;
  let iterations = 0;
  const maxIterations = 100;

  while (iterations < maxIterations) {
    mid = Math.round((low + high) / 2);
    const testResult = grossToNetDecimal({ ...input, amount: mid });

    if (Math.abs(testResult.netSalary - input.amount) <= 1) {
      return testResult;
    }

    if (testResult.netSalary < input.amount) {
      low = mid;
    } else {
      high = mid;
    }
    iterations++;
  }

  return grossToNetDecimal({ ...input, amount: mid });
}

/**
 * Hàm điều phối chính xác Decimal
 */
export function calculateSalaryDecimal(input: SalaryInput): SalaryResult {
  if (input.direction === "gross-to-net") {
    return grossToNetDecimal(input);
  }
  return netToGrossDecimal(input);
}
