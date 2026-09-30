export type UserRole = "SUPER_ADMIN" | "ACCOUNTANT" | "DEPARTMENT_HEAD" | "EMPLOYEE";
export type EmployeeRole = UserRole | "admin" | "employee" | "manager" | "accountant";

export type EmployeePermission =
  | "ALL"
  | "cham_cong"
  | "xem_luong"
  | "quan_ly_cham_cong"
  | "quan_ly_nhan_su"
  | "tinh_luong_hang_loat"
  | "bao_cao_thue"
  | "duyet_tam_ung";

export interface CompanyEmployee {
  id: string;
  username: string;
  password?: string;
  full_name: string;
  employee_code?: string | null;
  attendanceCode?: string | null;
  attendance_code?: string | null;
  email?: string;
  phone?: string | null;
  phoneNumber?: string | null;
  phone_number?: string | null;
  bankName?: string | null;
  bank_name?: string | null;
  bankAccountNumber?: string | null;
  bank_account_number?: string | null;
  bankAccountName?: string | null;
  bank_account_name?: string | null;
  emailNotifications?: boolean;
  email_notifications?: boolean;
  smsNotifications?: boolean;
  sms_notifications?: boolean;
  role: EmployeeRole;
  department?: string | null;
  departmentId?: string | null;
  department_id?: string | null;
  position?: string | null;
  base_salary?: number | null;
  salary?: number | null;
  idCard?: string | null;
  id_card?: string | null;
  permissions: EmployeePermission[] | string[];
  status: "active" | "inactive" | "locked";
  created_at: string;
  updated_at?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  full_name: string;
  employee_code?: string;
  role: EmployeeRole | string;
  department?: string;
  position?: string;
  phoneNumber: string | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountName: string | null;
  emailNotifications: boolean;
  smsNotifications: boolean;
  phone_number?: string | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  email_notifications?: boolean;
  sms_notifications?: boolean;
  created_at?: string;
  updated_at?: string;
}

export type AttendanceStatus =
  | "on_time"       // Đúng giờ
  | "late"          // Đi muộn
  | "early_leave"   // Về sớm
  | "on_leave"      // Nghỉ phép có lương/không lương
  | "absent"        // Vắng mặt
  | "holiday";      // Nghỉ lễ

export interface AttendanceRecord {
  id: string;
  employee_id: string;
  employee_name?: string;
  employee_code?: string;
  department?: string;
  date: string; // YYYY-MM-DD
  check_in_time: string | null; // HH:mm:ss
  check_out_time: string | null; // HH:mm:ss
  status: AttendanceStatus;
  work_hours: number;
  ot_hours: number;
  note?: string;
  created_at: string;
  updated_at?: string;
}

export interface AttendanceStats {
  total_working_days: number;
  total_work_hours: number;
  total_ot_hours: number;
  late_count: number;
  early_leave_count: number;
  leave_count: number;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  description: string;
  head_employee_id?: string;
  head_employee_name?: string;
  member_count?: number;
  total_salary?: number;
}

export interface AttendanceAdjustmentRequest {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department: string;
  date: string;
  check_in_proposed: string;
  check_out_proposed: string;
  reason_type: "forgot_card" | "machine_error" | "business_trip" | "emergency";
  reason_detail: string;
  status: "pending" | "approved" | "rejected";
  approved_by?: string;
  reviewed_at?: string;
  created_at: string;
}

export interface SalaryAdvanceRequest {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department: string;
  month: string;
  accrued_days: number;
  accrued_salary: number;
  max_advance_limit: number;
  advance_amount: number;
  reason: string;
  status: "pending" | "approved" | "disbursed" | "rejected";
  approved_by?: string;
  reviewed_at?: string;
  transaction_code?: string;
  disbursed_at?: string;
  email_sent?: boolean;
  email_status?: string;
  created_at: string;
}
