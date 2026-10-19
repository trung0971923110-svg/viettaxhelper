import { SalaryInput, SalaryResult } from '../../types/tien-luong';
import { grossToNetDecimal, netToGrossDecimal, calculateSalaryDecimal } from './dong-co-tinh-thue-chinh-xac';

/**
 * Hàm tính Gross ➔ Net với độ chính xác tuyệt đối từ Decimal.js
 */
export function grossToNet(input: SalaryInput): SalaryResult {
  return grossToNetDecimal(input);
}

/**
 * Hàm tính Net ➔ Gross với Binary Search chính xác từng đồng từ Decimal.js
 */
export function netToGross(input: SalaryInput): SalaryResult {
  return netToGrossDecimal(input);
}

/**
 * Bộ điều phối tính lương tự động
 */
export function calculateSalary(input: SalaryInput): SalaryResult {
  return calculateSalaryDecimal(input);
}

// Re-export để các module có thể import trực tiếp
export { grossToNetDecimal, netToGrossDecimal, calculateSalaryDecimal };
