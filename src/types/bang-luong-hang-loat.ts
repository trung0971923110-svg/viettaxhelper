import { Region, Period } from './tien-luong';
import { EmployeeAllowanceItem, AllowanceCalculationDetail } from './phu-cap';

export interface RawEmployeeRow {
  rowNumber: number;
  employeeCode: string;
  fullName: string;
  department: string;
  position?: string;
  role?: string;
  region: Region;
  baseSalary: number; // Lương cơ bản đóng bảo hiểm
  taxableAllowances: number; // Phụ cấp chịu thuế (trách nhiệm, chức vụ...)
  nonTaxableAllowances: number; // Phụ cấp miễn thuế (ăn trưa, điện thoại, trang phục...)
  allowanceItems?: EmployeeAllowanceItem[];
  standardWorkDays?: number; // Ngày công tiêu chuẩn trong tháng (mặc định 26 ngày)
  actualWorkDays?: number; // Ngày công thực tế làm việc
  paidLeaveDays?: number; // Ngày nghỉ hưởng nguyên lương
  otNormalHours: number; // Tăng ca ngày thường (150%)
  otWeekendHours: number; // Tăng ca ngày nghỉ (200%)
  otHolidayHours: number; // Tăng ca ngày lễ (300%)
  dependents: number; // Số người phụ thuộc
  advanceAmount: number; // Tạm ứng trong kỳ
  note?: string;
}

export interface ValidationError {
  rowNumber: number;
  field: string;
  message: string;
  severity: 'error' | 'warning';
}

export interface CalculatedEmployeePayroll {
  rowNumber: number;
  employeeCode: string;
  fullName: string;
  department: string;
  region: Region;
  
  // Ngày công & Giờ làm việc
  standardWorkDays?: number;
  actualWorkDays?: number;
  paidLeaveDays?: number;
  standardWorkHours?: number; // Giờ công chuẩn (VD 208h)
  actualWorkHours?: number; // Giờ làm việc thực tế (actualWorkDays x 8h)
  totalWorkHours?: number; // Tổng giờ làm việc = Giờ chuẩn thực tế + Tổng giờ OT

  // Thu nhập
  baseSalary: number;
  taxableAllowances: number;
  nonTaxableAllowances: number;
  totalAllowances: number;
  allowanceBreakdown?: AllowanceCalculationDetail[];
  
  // Chi tiết OT (Giờ & Tiền)
  hourlyRate: number;
  otNormalHours?: number;
  otWeekendHours?: number;
  otHolidayHours?: number;
  totalOTHours?: number;
  otNormalAmount: number;
  otWeekendAmount: number;
  otHolidayAmount: number;
  totalOTAmount: number;
  otExemptAmount: number;
  otTaxableAmount: number;

  // Tổng Gross
  grossSalary: number;

  // Bảo hiểm Người lao động (NLĐ)
  bhxhEmployee: number; // 8%
  bhytEmployee: number; // 1.5%
  bhtnEmployee: number; // 1%
  totalInsuranceEmployee: number; // 10.5%

  // Bảo hiểm Doanh nghiệp (NSSLĐ)
  bhxhEmployer: number; // 17.5%
  bhytEmployer: number; // 3%
  bhtnEmployer: number; // 1%
  bhtnldEmployer: number; // 0.5%
  totalInsuranceEmployer: number; // 22%
  totalEmployerCost: number; // Gross + BH Doanh nghiệp

  // Giảm trừ gia cảnh
  personalDeduction: number; // 11.000.000
  dependentsCount: number;
  dependentDeduction: number; // 4.400.000 x N
  totalDeductions: number;

  // Thuế TNCN
  taxableIncome: number; // Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
  assessableIncome: number; // Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm NLĐ - Giảm trừ gia cảnh
  pitAmount: number; // Thuế TNCN phải nộp

  // Bù trừ & Thực lĩnh
  advanceAmount: number; // Tạm ứng lương đã nhận
  netSalary: number; // Lương Net trước tạm ứng = Gross - BH NLĐ - Thuế TNCN
  finalTakeHome: number; // Thực lĩnh chuyển khoản = Net - Tạm ứng
  note?: string;
}

export interface PayrollBatchSummary {
  period: Period;
  totalEmployees: number;
  totalGross: number;
  totalBaseSalary: number;
  totalAllowances: number;
  totalTaxExemptAllowances: number;
  totalTaxableAllowances: number;
  totalOTAmount: number;
  totalOTExempt: number;
  totalEmployeeInsurance: number;
  totalEmployerInsurance: number;
  totalEmployerCost: number;
  totalPIT: number;
  totalAdvance: number;
  totalNet: number;
  totalFinalTakeHome: number;
  departments: { [dept: string]: number };
}
