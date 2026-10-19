export function calculateCharitySavings(donationAmount: number, marginalTaxRate: number) {
  // Qualified charities are fully deductible up to taxable income
  const savings = donationAmount * marginalTaxRate;
  
  return {
    donationAmount,
    savings
  };
}
