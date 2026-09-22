import { Region, Period } from '../../types/salary';
import { TaxConfig } from '../../types/tax';
import { InsuranceConfig } from '../../types/insurance';

export const BASE_SALARY_H1_2026 = 2340000;
export const BASE_SALARY_H2_2026 = 2530000;

export const REGIONAL_MIN_WAGES: Record<Region, number> = {
  'I': 5310000,
  'II': 4730000,
  'III': 4140000,
  'IV': 3700000,
};

export const EMPLOYEE_RATES = {
  bhxh: 0.08,
  bhyt: 0.015,
  bhtn: 0.009,
};

export const EMPLOYER_RATES = {
  bhxh: 0.175,
  bhyt: 0.03,
  bhtn: 0.009,
};

export const PERSONAL_DEDUCTION = 15500000;
export const DEPENDENT_DEDUCTION = 6200000;

export const TAX_BRACKETS = [
  { min: 0, max: 10000000, rate: 0.05, quickDeduction: 0 },
  { min: 10000000, max: 30000000, rate: 0.10, quickDeduction: 500000 },
  { min: 30000000, max: 60000000, rate: 0.20, quickDeduction: 3500000 },
  { min: 60000000, max: 100000000, rate: 0.30, quickDeduction: 9500000 },
  { min: 100000000, max: Infinity, rate: 0.35, quickDeduction: 14500000 },
];

export function getCurrentPeriod(): Period {
  const currentMonth = new Date().getMonth() + 1;
  return currentMonth <= 6 ? 'H1_2026' : 'H2_2026';
}

export function getConfig(period: Period = getCurrentPeriod()) {
  const baseSalary = period === 'H1_2026' ? BASE_SALARY_H1_2026 : BASE_SALARY_H2_2026;
  
  const bhtnCap: Record<string, number> = {
    'I': REGIONAL_MIN_WAGES['I'] * 20,
    'II': REGIONAL_MIN_WAGES['II'] * 20,
    'III': REGIONAL_MIN_WAGES['III'] * 20,
    'IV': REGIONAL_MIN_WAGES['IV'] * 20,
  };
  
  const taxConfig: TaxConfig = {
    brackets: TAX_BRACKETS,
    personalDeduction: PERSONAL_DEDUCTION,
    dependentDeduction: DEPENDENT_DEDUCTION,
  };
  
  const insuranceConfig: InsuranceConfig = {
    employeeRates: EMPLOYEE_RATES,
    employerRates: EMPLOYER_RATES,
    baseSalary,
    insuranceCap: baseSalary * 20,
    bhtnCap,
  };

  return { taxConfig, insuranceConfig };
}
