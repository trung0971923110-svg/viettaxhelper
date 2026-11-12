import { Region, Period } from '../../types/tien-luong';
import { TaxConfig } from '../../types/thue';
import { InsuranceConfig } from '../../types/bao-hiem';

export const BASE_SALARY_H1_2026 = 2340000;
export const BASE_SALARY_H2_2026 = 2530000;

export const REGIONAL_MIN_WAGES: Record<Region, number> = {
  'I': 5310000,
  'II': 4730000,
  'III': 4140000,
  'IV': 3700000,
};

// Tỷ lệ trích đóng bảo hiểm Người lao động (Chuẩn theo Luật BHXH & Luật Việc làm)
export const EMPLOYEE_RATES = {
  bhxh: 0.08,  // 8%
  bhyt: 0.015, // 1.5%
  bhtn: 0.01,  // 1% (Luật Việc làm)
};

// Tỷ lệ trích đóng bảo hiểm Người sử dụng lao động (Chuẩn 21.5% theo Luật BHXH Việt Nam)
export const EMPLOYER_RATES = {
  bhxh: 0.17,    // 17.0% (14% hưu trí/tử tuất + 3% ốm đau/thai sản)
  bhyt: 0.03,    // 3.0% BHYT
  bhtn: 0.01,    // 1.0% BHTN
  bhtnld: 0.005, // 0.5% Quỹ TNLĐ-BNN (tổng BHXH+TNLĐ = 17.5%, tổng DN = 21.5%)
};

// Mức giảm trừ gia cảnh theo Luật Thuế TNCN hiện hành (Nghị quyết 954/2020/UBTVQH14)
export const PERSONAL_DEDUCTION_CURRENT = 11000000;
export const DEPENDENT_DEDUCTION_CURRENT = 4400000;

// Mức giảm trừ gia cảnh theo Dự thảo Luật Thuế TNCN sửa đổi (Dự kiến 2026)
export const PERSONAL_DEDUCTION_PROPOSED = 15500000;
export const DEPENDENT_DEDUCTION_PROPOSED = 6200000;

// Export mặc định chuẩn luật hiện hành
export const PERSONAL_DEDUCTION = PERSONAL_DEDUCTION_CURRENT;
export const DEPENDENT_DEDUCTION = DEPENDENT_DEDUCTION_CURRENT;

// 1. Biểu thuế lũy tiến từng phần 7 BẬC chuẩn theo Luật Thuế TNCN hiện hành
export const TAX_BRACKETS_7 = [
  { min: 0, max: 5000000, rate: 0.05, quickDeduction: 0 },
  { min: 5000000, max: 10000000, rate: 0.10, quickDeduction: 250000 },
  { min: 10000000, max: 18000000, rate: 0.15, quickDeduction: 750000 },
  { min: 18000000, max: 32000000, rate: 0.20, quickDeduction: 1650000 },
  { min: 32000000, max: 52000000, rate: 0.25, quickDeduction: 3250000 },
  { min: 52000000, max: 80000000, rate: 0.30, quickDeduction: 5850000 },
  { min: 80000000, max: Infinity, rate: 0.35, quickDeduction: 9850000 },
];

// 2. Biểu thuế rút gọn 5 BẬC theo Đề xuất Dự thảo sửa đổi
export const TAX_BRACKETS_5 = [
  { min: 0, max: 10000000, rate: 0.05, quickDeduction: 0 },
  { min: 10000000, max: 30000000, rate: 0.10, quickDeduction: 500000 },
  { min: 30000000, max: 60000000, rate: 0.20, quickDeduction: 3500000 },
  { min: 60000000, max: 100000000, rate: 0.30, quickDeduction: 9500000 },
  { min: 100000000, max: Infinity, rate: 0.35, quickDeduction: 14500000 },
];

// Export mặc định là biểu 7 bậc hiện hành
export const TAX_BRACKETS = TAX_BRACKETS_7;

export function getCurrentPeriod(): Period {
  return 'H1_2026';
}

export function getConfig(period: Period = getCurrentPeriod(), forceProposedTax: boolean = false) {
  const isH2 = period === 'H2_2026';
  
  const baseSalary = isH2 ? BASE_SALARY_H2_2026 : BASE_SALARY_H1_2026;
  
  const bhtnCap: Record<string, number> = {
    'I': REGIONAL_MIN_WAGES['I'] * 20,
    'II': REGIONAL_MIN_WAGES['II'] * 20,
    'III': REGIONAL_MIN_WAGES['III'] * 20,
    'IV': REGIONAL_MIN_WAGES['IV'] * 20,
  };
  
  // Chuẩn luật Thuế TNCN hiện hành (NQ 954/2020: 11tr bản thân, 4.4tr người phụ thuộc, 7 bậc).
  // Chỉ khi cố tình bật cờ mô phỏng dự thảo (forceProposedTax = true) mới áp dụng 15.5tr/6.2tr (Biểu 5 bậc).
  const taxConfig: TaxConfig = {
    brackets: forceProposedTax ? TAX_BRACKETS_5 : TAX_BRACKETS_7,
    personalDeduction: forceProposedTax ? PERSONAL_DEDUCTION_PROPOSED : PERSONAL_DEDUCTION_CURRENT,
    dependentDeduction: forceProposedTax ? DEPENDENT_DEDUCTION_PROPOSED : DEPENDENT_DEDUCTION_CURRENT,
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
