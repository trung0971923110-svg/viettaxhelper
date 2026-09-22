import { grossToNet } from '../tax/tax-engine';
import { Region, Period } from '../../types/salary';

export function calculateDependentOptimization(
  grossSalary: number, 
  currentDependents: number, 
  region: Region, 
  period: Period
) {
  const currentResult = grossToNet({
    amount: grossSalary,
    direction: 'gross-to-net',
    dependents: currentDependents,
    region,
    period
  });

  const nextResult = grossToNet({
    amount: grossSalary,
    direction: 'gross-to-net',
    dependents: currentDependents + 1,
    region,
    period
  });

  return {
    currentTax: currentResult.taxAmount,
    optimizedTax: nextResult.taxAmount,
    savings: currentResult.taxAmount - nextResult.taxAmount
  };
}
