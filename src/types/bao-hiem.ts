export interface InsuranceRates {
  bhxh: number;
  bhyt: number;
  bhtn: number;
  bhtnld?: number;
}

export interface InsuranceConfig {
  employeeRates: InsuranceRates;
  employerRates: InsuranceRates;
  baseSalary: number;
  insuranceCap: number; // 20 * base salary for BHXH/BHYT
  bhtnCap: Record<string, number>; // 20 * regional min wage for BHTN
}
