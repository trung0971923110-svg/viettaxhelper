import { PERSONAL_DEDUCTION, DEPENDENT_DEDUCTION } from './hang-so-thue';

export function calculateDeductions(dependents: number, voluntaryPension: number = 0, charityDonation: number = 0) {
  const dependentDeduction = DEPENDENT_DEDUCTION * dependents;
  const pensionDeduction = Math.min(voluntaryPension, 1000000);
  
  return {
    personalDeduction: PERSONAL_DEDUCTION,
    dependentDeduction,
    pensionDeduction,
    charityDeduction: charityDonation,
    totalDeduction: PERSONAL_DEDUCTION + dependentDeduction + pensionDeduction + charityDonation
  };
}
