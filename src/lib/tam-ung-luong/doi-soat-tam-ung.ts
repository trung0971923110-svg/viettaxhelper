export function calculateEWAReconciliation(
  grossSalary: number,
  insurance: number,
  tax: number,
  totalAdvances: number,
  otherDeductions: number = 0
) {
  const totalDeducted = insurance + tax + totalAdvances + otherDeductions;
  const finalPaycheck = grossSalary - totalDeducted;
  
  return {
    grossSalary,
    totalDeducted,
    finalPaycheck,
    isDeficit: finalPaycheck < 0
  };
}
