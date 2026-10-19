export function calculateVoluntaryPensionSavings(taxableIncome: number, marginalTaxRate: number) {
  // Max deduction is 1M VND/month
  const maxDeduction = 1000000;
  
  // Potential monthly savings = deduction * tax rate
  const maxSavings = maxDeduction * marginalTaxRate;
  
  return {
    maxDeduction,
    maxSavings,
    annualSavings: maxSavings * 12
  };
}
