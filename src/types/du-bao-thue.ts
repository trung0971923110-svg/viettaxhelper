export interface MonthlyIncome {
  month: number; // 1-12
  baseSalary: number;
  bonus: number;
  otExempt: number;  // OT exempt from tax
  otTaxable: number; // OT subject to tax (only for pre-2026 rules)
  otherIncome: number;
  note?: string;
}

export interface AnnualForecastResult {
  totalGrossIncome: number;
  totalInsurance: number;
  totalDeductions: number;
  totalTaxableIncome: number;
  annualTaxOwed: number;
  totalMonthlyTaxPaid: number; // sum of monthly provisional tax
  taxDifference: number; // positive = owe more, negative = refund
  monthlyBreakdown: MonthlyForecastDetail[];
  cumulativeData: CumulativePoint[];
}

export interface MonthlyForecastDetail {
  month: number;
  gross: number;
  insurance: number;
  taxableIncome: number;
  provisionalTax: number; // tax paid that month
  net: number;
}

export interface CumulativePoint {
  month: number;
  cumulativeGross: number;
  cumulativeTax: number;
  cumulativeNet: number;
}
