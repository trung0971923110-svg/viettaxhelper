/**
 * VIETNAM STANDARD ALLOWANCE & BENEFIT TYPES (Chuẩn hóa Luật Thuế TNCN & BHXH 2026)
 * ==============================================================================
 * Phân chia thành 3 nhóm phụ cấp cốt lõi:
 * - NHÓM 1: Phụ cấp miễn thuế TNCN (Có điều kiện / hạn mức: Ăn trưa, Trang phục, Điện thoại, Xăng xe, Nhà ở)
 * - NHÓM 2: Phụ cấp theo hiệu suất & phúc lợi (Chịu thuế TNCN: Chuyên cần, Trách nhiệm, Thâm niên, Nuôi con nhỏ)
 * - NHÓM 3: Tiền làm thêm giờ & làm đêm (OT: Phần chênh lệch cao hơn được miễn thuế TNCN)
 */

export type AllowanceCategory = "tax_exempt" | "taxable" | "overtime";

export type AllowanceCode =
  | "MEAL"            // Tiền ăn trưa / giữa ca (Max 730.000 đ/tháng)
  | "UNIFORM"         // Phụ cấp trang phục (Max 5.000.000 đ/năm ~ 416.667 đ/tháng)
  | "PHONE"           // Phụ cấp điện thoại / liên lạc công việc
  | "TRANSPORT"       // Xăng xe / công tác phí
  | "HOUSING"         // Hỗ trợ thuê nhà (Tối đa 15% tổng thu nhập chịu thuế khác)
  | "ATTENDANCE"      // Phụ cấp chuyên cần
  | "RESPONSIBILITY"  // Phụ cấp chức vụ / trách nhiệm (Đóng BHXH)
  | "SENIORITY"       // Phụ cấp thâm niên / kỹ năng (Đóng BHXH)
  | "CHILD_CARE"      // Hỗ trợ nuôi con nhỏ / giữ trẻ
  | string;

export interface AllowanceDefinition {
  id: string;
  code: AllowanceCode;
  name: string;
  category: AllowanceCategory;
  taxFreeLimit: number; // Hạn mức miễn thuế tối đa mỗi tháng (0 nếu miễn toàn bộ theo khoán chi hoặc chịu thuế 100%)
  isTaxExempt: boolean; // Được xét miễn thuế hay không
  isInsuranceSubject: boolean; // Có phải trích đóng BHXH hay không
  description: string;
  legalBasis: string; // Căn cứ pháp lý (Thông tư 111/2013/TT-BTC, Quyết định 595/QĐ-BHXH, v.v.)
  defaultAmount?: number;
}

export interface EmployeeAllowanceItem {
  code: AllowanceCode;
  amount: number;
  customName?: string;
  note?: string;
}

export interface AllowanceCalculationDetail {
  code: AllowanceCode;
  name: string;
  category: AllowanceCategory;
  totalAmount: number;            // Số tiền thực nhận
  taxExemptAmount: number;        // Phần được miễn thuế TNCN
  taxableAmount: number;          // Phần bị tính thuế TNCN (gồm phần chịu thuế cơ bản + phần vượt định mức)
  excessTaxableAmount: number;    // Riêng phần vượt định mức bị tính thuế
  insuranceSubjectAmount: number; // Phần tính vào quỹ lương đóng BHXH
  isInsuranceSubject: boolean;
  note: string;
}

export interface AllowanceSummaryResult {
  items: AllowanceCalculationDetail[];
  totalAmount: number;
  totalTaxExempt: number;
  totalTaxable: number;
  totalInsuranceSubject: number;
}
