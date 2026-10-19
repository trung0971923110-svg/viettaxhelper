import { MonthlyIncome, AnnualForecastResult, MonthlyForecastDetail, CumulativePoint } from '../../types/du-bao-thue';
import { Region, Period } from '../../types/tien-luong';
import { grossToNet } from '../tinh-thue/dong-co-tinh-thue';
import { calculateProgressiveTax } from '../tinh-thue/bac-thue';
import { calculateDeductions } from '../tinh-thue/khoan-giam-tru';

export function calculateAnnualForecast(
  monthlyIncomes: MonthlyIncome[],
  region: Region,
  dependents: number,
  period: Period
): AnnualForecastResult {
  let totalGrossIncome = 0;
  let totalInsurance = 0;
  let totalDeductions = 0;
  let totalTaxableIncome = 0;
  let totalMonthlyTaxPaid = 0;

  const monthlyBreakdown: MonthlyForecastDetail[] = [];
  const cumulativeData: CumulativePoint[] = [];

  let cumulativeGross = 0;
  let cumulativeTax = 0;
  let cumulativeNet = 0;

  for (const income of monthlyIncomes) {
    const grossTotal = income.baseSalary + income.bonus + income.otTaxable + income.otherIncome;
    
    const result = grossToNet({
      amount: grossTotal,
      direction: 'gross-to-net',
      region,
      dependents,
      period
    });

    totalGrossIncome += grossTotal;
    totalInsurance += result.insurance.total;
    totalDeductions += result.totalDeduction;
    totalMonthlyTaxPaid += result.taxAmount;

    monthlyBreakdown.push({
      month: income.month,
      gross: grossTotal,
      insurance: result.insurance.total,
      taxableIncome: result.taxableIncome,
      provisionalTax: result.taxAmount,
      net: result.netSalary
    });

    cumulativeGross += grossTotal;
    cumulativeTax += result.taxAmount;
    cumulativeNet += result.netSalary;

    cumulativeData.push({
      month: income.month,
      cumulativeGross,
      cumulativeTax,
      cumulativeNet
    });
  }

  // Annual settlement calculation
  const annualDeductions = calculateDeductions(dependents).totalDeduction * 12;
  const annualTaxableIncome = Math.max(0, totalGrossIncome - totalInsurance - annualDeductions);
  // Progressive tax operates on monthly brackets, so we average it or use annual brackets (annual = monthly * 12)
  // For simplicity, calculate monthly equivalent and multiply by 12
  const monthlyAverageTaxable = annualTaxableIncome / 12;
  const annualTaxOwed = calculateProgressiveTax(monthlyAverageTaxable).totalTax * 12;

  const taxDifference = annualTaxOwed - totalMonthlyTaxPaid;
  totalTaxableIncome = annualTaxableIncome;

  return {
    totalGrossIncome,
    totalInsurance,
    totalDeductions,
    totalTaxableIncome,
    annualTaxOwed,
    totalMonthlyTaxPaid,
    taxDifference,
    monthlyBreakdown,
    cumulativeData
  };
}
