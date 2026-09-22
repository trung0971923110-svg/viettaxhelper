export type Region = 'I' | 'II' | 'III' | 'IV';
export type CalculationDirection = 'gross-to-net' | 'net-to-gross';
export type Period = 'H1_2026' | 'H2_2026';

export interface SalaryInput {
  amount: number;
  direction: CalculationDirection;
  region: Region;
  dependents: number;
  includeOT?: boolean;
  otHours?: OvertimeHours;
  period?: Period;
}

export interface OvertimeHours {
  normalDay: number;    // hours OT on normal working days
  weekend: number;      // hours OT on weekends
  holiday: number;      // hours OT on public holidays
}

export interface InsuranceBreakdown {
  bhxh: number;
  bhyt: number;
  bhtn: number;
  total: number;
  baseSalaryForInsurance: number; // salary used after applying cap
}

export interface TaxBracketDetail {
  bracket: number;       // 1-5
  rate: number;          // 0.05, 0.10, etc.
  taxableInBracket: number;
  taxAmount: number;
}

export interface SalaryResult {
  gross: number;
  netSalary: number;
  insurance: InsuranceBreakdown;
  employerInsurance: InsuranceBreakdown; // employer's portion
  personalDeduction: number;
  dependentDeduction: number;
  totalDeduction: number;
  taxableIncome: number;   // thu nhap tinh thue
  preTaxIncome: number;    // thu nhap truoc thue = gross - insurance
  taxAmount: number;
  taxBrackets: TaxBracketDetail[];
  effectiveTaxRate: number; // % tax / gross
  otExemptAmount: number;  // OT exempt from tax
  otTaxableAmount: number; // OT subject to tax
}
