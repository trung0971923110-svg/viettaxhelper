export interface EWAInput {
  monthlySalary: number;
  payPeriodStart: string; // ISO date
  payPeriodEnd: string;
  currentDate: string;
  workdaysWorked: number;
  totalWorkdaysInPeriod: number;
  previousAdvances: number; // already taken this period
  maxAdvancePercent?: number; // default 70%
}

export interface EWAResult {
  earnedWage: number;        // salary earned so far
  maxAdvanceLimit: number;   // safe advance limit
  availableAdvance: number;  // limit - previous advances
  remainingAfterAdvance: number;
  percentEarned: number;     // % of month completed
  safetyScore: number;       // 0-100 gauge
  advanceRatio?: number;     // % advance vs earned wage
  riskLevel?: "SAFE" | "WARNING" | "CRITICAL_OVERLIMIT"; // enterprise liquidity risk
  warning?: string;
  reconciliation: EWAReconciliation;
}

export interface EWAReconciliation {
  grossSalary: number;
  insuranceDeduction: number;
  taxDeduction: number;
  totalAdvances: number;
  netAfterDeductions: number;
}
