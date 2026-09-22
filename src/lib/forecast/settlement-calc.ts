export function calculateSettlement(
  totalAnnualIncome: number,
  totalInsurancePaid: number,
  totalTaxPaid: number,
  dependents: number,
  monthsWorked: number = 12
) {
  const { calculateDeductions } = require('../tax/deductions');
  const { calculateProgressiveTax } = require('../tax/tax-brackets');

  const deductions = calculateDeductions(dependents).totalDeduction * monthsWorked;
  const annualTaxableIncome = Math.max(0, totalAnnualIncome - totalInsurancePaid - deductions);
  
  const monthlyAverageTaxable = annualTaxableIncome / monthsWorked;
  const trueAnnualTax = calculateProgressiveTax(monthlyAverageTaxable).totalTax * monthsWorked;
  
  const difference = trueAnnualTax - totalTaxPaid;
  
  // Rough penalty estimate for late payment: 0.03% per day
  const estimatedDaysLate = 30; 
  const penalty = difference > 0 ? difference * 0.0003 * estimatedDaysLate : 0;

  return {
    trueAnnualTax,
    taxPaid: totalTaxPaid,
    difference,
    estimatedPenalty: penalty,
    totalOwedOrRefund: difference + penalty
  };
}
