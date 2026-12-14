import { Region, Period } from './tien-luong';
import { EmployeeAllowanceItem, AllowanceCalculationDetail } from './phu-cap';

export type ContractType = 'OFFICIAL' | 'PROBATION' | 'COLLABORATOR' | 'SEASONAL';

export interface RawEmployeeRow {
  rowNumber: number;
  employeeCode: string;
  fullName: string;
  department: string;
  position?: string;
  role?: string;
  contractType?: ContractType; // Loại HĐLĐ: Chính thức, Thử việc, Cộng tác viên, Thời vụ
  region: Region;
  baseSalary: number; // Lương cơ bản theo hợp đồng (đóng bảo hiểm)
  taxableAllowances: number; // Phụ cấp chịu thuế (trách nhiệm, chức vụ...)
  nonTaxableAllowances: number; // Phụ cấp miễn thuế (ăn trưa, điện thoại, trang phục...)
  bonusAmount?: number; // Tiền thưởng hiệu quả / KPI (chịu thuế TNCN, không tính BHXH)
  otherDeductions?: number; // Khấu trừ khác (phạt vi phạm, hoàn trả tài sản...)
  allowanceItems?: EmployeeAllowanceItem[];
  hasCustomAllowances?: boolean; // Nhân sự có cấu hình phụ cấp riêng theo từng người
  standardWorkDays?: number; // Ngày công tiêu chuẩn trong tháng (mặc định 26 ngày)
  actualWorkDays?: number; // Ngày công thực tế làm việc
  paidLeaveDays?: number; // Ngày nghỉ hưởng nguyên lương (phép năm, lễ tết, công tác)
  otNormalHours: number; // Tăng ca ngày thường (150%)
  otWeekendHours: number; // Tăng ca ngày nghỉ (200%)
  otHolidayHours: number; // Tăng ca ngày lễ (300%)
  nightHours?: number; // Giờ làm việc ban đêm 22h-06h (+30% phụ cấp đêm BLLĐ)
  otNightNormalHours?: number; // Tăng ca đêm ngày thường (210%)
  otNightWeekendHours?: number; // Tăng ca đêm ngày nghỉ (270%)
  otNightHolidayHours?: number; // Tăng ca đêm ngày lễ (390%)
  dependents: number; // Số người phụ thuộc
  advanceAmount: number; // Tạm ứng trong kỳ
  lateCount?: number; // Số lần chấm công muộn trong kỳ
  unexcusedAbsenceDays?: number; // Số ngày nghỉ không phép trong kỳ
  attendanceDeductionAmount?: number; // Số tiền chuyên cần đã bị trừ do đi muộn / nghỉ không phép
  bankAccountNumber?: string; // Số tài khoản ngân hàng chi lương
  bankName?: string; // Tên ngân hàng thụ hưởng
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
  position?: string;
  role?: string;
  region: Region;
  contractType?: ContractType;
  
  // Ngày công & Giờ làm việc
  standardWorkDays?: number;
  actualWorkDays?: number;
  paidLeaveDays?: number;
  unpaidLeaveDays?: number;
  standardWorkHours?: number; // Giờ công chuẩn (VD 208h)
  actualWorkHours?: number; // Giờ làm việc thực tế (actualWorkDays x 8h)
  totalWorkHours?: number; // Tổng giờ làm việc = Giờ chuẩn thực tế + Tổng giờ OT

  // Thu nhập & Lương cơ bản
  baseSalary: number; // Lương hợp đồng nguyên tháng
  actualBaseSalary: number; // Lương cơ bản theo ngày công thực tế (prorated)
  taxableAllowances: number;
  nonTaxableAllowances: number;
  totalAllowances: number;
  bonusAmount?: number; // Tiền thưởng KPI
  allowanceBreakdown?: AllowanceCalculationDetail[];
  
  // Chi tiết OT (Giờ & Tiền)
  hourlyRate: number;
  otNormalHours?: number;
  otWeekendHours?: number;
  otHolidayHours?: number;
  nightHours?: number;
  otNightNormalHours?: number;
  otNightWeekendHours?: number;
  otNightHolidayHours?: number;
  totalOTHours?: number;
  otNormalAmount: number;
  otWeekendAmount: number;
  otHolidayAmount: number;
  nightAllowanceAmount?: number;
  otNightNormalAmount?: number;
  otNightWeekendAmount?: number;
  otNightHolidayAmount?: number;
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
  isInsuranceExemptDueToUnpaidLeave?: boolean; // Miễn đóng BHXH do nghỉ không lương >= 14 ngày (Khoản 3 Điều 85 Luật BHXH)

  // Bảo hiểm Doanh nghiệp (NSSLĐ)
  bhxhEmployer: number; // 17.0%
  bhytEmployer: number; // 3%
  bhtnEmployer: number; // 1%
  bhtnldEmployer: number; // 0.5%
  totalInsuranceEmployer: number; // 21.5%
  totalEmployerCost: number; // Gross + BH Doanh nghiệp

  // Giảm trừ gia cảnh
  personalDeduction: number; // 11.000.000 (0 đối với Thử việc/Vãng lai)
  dependentsCount: number;
  dependentDeduction: number; // 4.400.000 x N (0 đối với Thử việc/Vãng lai)
  totalDeductions: number;

  // Thuế TNCN
  taxCalculationMethod?: 'PROGRESSIVE' | 'FLAT_10'; // Biểu lũy tiến từng phần hay khấu trừ 10% tại nguồn
  taxableIncome: number; // Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
  assessableIncome: number; // Thu nhập tính thuế = Thu nhập chịu thuế - Bảo hiểm NLĐ - Giảm trừ gia cảnh
  pitAmount: number; // Thuế TNCN phải nộp

  // Bù trừ, Khấu trừ & Thực lĩnh
  advanceAmount: number; // Tạm ứng lương đã nhận (EWA)
  otherDeductions?: number; // Khấu trừ khác
  netSalary: number; // Lương Net trước tạm ứng = Gross - BH NLĐ - Thuế TNCN
  finalTakeHome: number; // Thực lĩnh chuyển khoản = Net - Tạm ứng - Khấu trừ khác (có thể âm)
  isNegativeTakeHome?: boolean; // Thực lĩnh âm (Nợ lương cần thu hồi kỳ sau)
  clawbackAmount?: number; // Số tiền nợ lương âm

  // Thông tin thanh toán ngân hàng & chuyên cần
  lateCount?: number;
  unexcusedAbsenceDays?: number;
  attendanceDeductionAmount?: number;
  bankAccountNumber?: string;
  bankName?: string;
  note?: string;
}

export interface PayrollBatchSummary {
  period: Period;
  totalEmployees: number;
  totalGross: number;
  totalBaseSalary: number;
  totalActualBaseSalary?: number;
  totalBonus: number;
  totalOtherDeductions: number;
  totalNegativeClawback: number; // Tổng nợ lương kỳ sau từ các nhân viên có thực lĩnh âm
  totalAllowances: number;
  totalTaxExemptAllowances: number;
  totalTaxableAllowances: number;
  totalOTAmount: number;
  totalOTExempt: number;
  totalNightAllowance?: number;
  totalEmployeeInsurance: number;
  totalEmployerInsurance: number;
  totalEmployerCost: number;
  totalPIT: number;
  totalAdvance: number;
  totalNet: number;
  totalFinalTakeHome: number;
  totalBankPayout?: number;
  departments: { [dept: string]: number };
}
