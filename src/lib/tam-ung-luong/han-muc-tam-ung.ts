import { EWAInput, EWAResult } from '../../types/tam-ung-luong';

export function calculateAdvanceLimit(input: EWAInput): EWAResult {
  const maxAdvancePercent = input.maxAdvancePercent ?? 0.7;
  
  const earnedWage = (input.monthlySalary / input.totalWorkdaysInPeriod) * input.workdaysWorked;
  const maxAdvanceLimit = Math.round(earnedWage * maxAdvancePercent);
  const availableAdvance = Math.max(0, maxAdvanceLimit - input.previousAdvances);
  const remainingAfterAdvance = Math.max(0, earnedWage - input.previousAdvances - availableAdvance);
  
  const percentEarned = (input.workdaysWorked / input.totalWorkdaysInPeriod) * 100;
  const safetyScore = maxAdvanceLimit > 0 ? (availableAdvance / maxAdvanceLimit) * 100 : 0;
  
  const warning = safetyScore < 20 ? 'Low available advance margin.' : undefined;

  // Simplified mock reconciliation for EWA context
  const insuranceDeduction = input.monthlySalary * 0.105; // ~10.5%
  const taxDeduction = 0; // Simplified
  const totalAdvances = input.previousAdvances + availableAdvance;
  const netAfterDeductions = input.monthlySalary - insuranceDeduction - taxDeduction - totalAdvances;

  return {
    earnedWage: Math.round(earnedWage),
    maxAdvanceLimit,
    availableAdvance,
    remainingAfterAdvance: Math.round(remainingAfterAdvance),
    percentEarned,
    safetyScore,
    warning,
    reconciliation: {
      grossSalary: input.monthlySalary,
      insuranceDeduction: Math.round(insuranceDeduction),
      taxDeduction,
      totalAdvances,
      netAfterDeductions: Math.round(netAfterDeductions)
    }
  };
}
