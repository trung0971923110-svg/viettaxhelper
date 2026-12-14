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
  birthDate?: string | null;
  birth_date?: string | null;
  address?: string | null;
  taxCode?: string | null;
  tax_code?: string | null;
  dependentsCount?: number | null;
  dependents_count?: number | null;
  contractType?: string | null;
  contract_type?: string | null;
  gender?: string | null;
  idCardDate?: string | null;
  id_card_date?: string | null;
  idCardPlace?: string | null;
  id_card_place?: string | null;
  hometown?: string | null;
  joinDate?: string | null;
  join_date?: string | null;
  leaveDate?: string | null;
  leave_date?: string | null;
  isOvertimeEligible?: boolean;
  is_overtime_eligible?: boolean;
  avatarUrl?: string | null;
  avatar_url?: string | null;
  face_data?: string | null;
  face_enrolled_at?: string | null;
  face_verified_at?: string | null;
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
  idCard?: string | null;
  id_card?: string | null;
  birthDate?: string | null;
  birth_date?: string | null;
  address?: string | null;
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
  face_data?: string | null;
  face_enrolled_at?: string | null;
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
  position?: string;
  role?: string;
  date: string; // YYYY-MM-DD
  check_in_time: string | null; // HH:mm:ss
  check_out_time: string | null; // HH:mm:ss
  status: AttendanceStatus;
  work_hours: number;
  work_day?: number;
  ot_hours: number;
  night_hours?: number;
  night_ot_hours?: number;
  shift_code?: string;
  leave_type?: string | null;
  is_paid_leave?: boolean;
  late_minutes?: number;
  early_minutes?: number;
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
  position?: string;
  role?: string;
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

export interface SalaryAdvanceAuditLog {
  id: string;
  user_name: string;
  role: string;
  action: string;
  old_value?: string;
  new_value?: string;
  timestamp: string;
  note?: string;
}

export interface SalaryAdvanceRequest {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_code: string;
  department: string;
  position?: string;
  role?: string;
  month: string;
  accrued_days: number;
  accrued_salary: number;
  max_advance_limit: number;
  advance_amount: number;
  approved_amount?: number;
  reason: string;
  rejection_reason?: string;
  status: "pending" | "approved" | "disbursed" | "rejected";
  payout_method?: "bank_transfer" | "cash";
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  recovery_period?: "current_month" | "two_months";
  fee_amount?: number;
  fee_payer?: "company" | "employee";
  net_disbursed_amount?: number;
  audit_logs?: SalaryAdvanceAuditLog[];
  approved_by?: string;
  reviewed_at?: string;
  transaction_code?: string;
  disbursed_at?: string;
  email_sent?: boolean;
  email_status?: string;
  notes?: string;
  created_at: string;
}

export interface RawPunchLog {
  id: string;
  employee_id: string;
  employee_code?: string;
  employee_name?: string;
  department?: string;
  position?: string;
  role?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm:ss
  timestamp?: string;
  device?: string;
  machine_status?: "Vào" | "Ra" | "Tự động";
  verify_type?: "Mã QR Động" | "Web Terminal" | "Mã số / Web" | string;
  source?: "machine" | "manual" | "web";
  note?: string;
  created_at: string;
}

export interface LeaveRecord {
  id: string;
  employee_id: string;
  employee_code?: string;
  employee_name?: string;
  department?: string;
  position?: string;
  role?: string;
  from_date: string; // YYYY-MM-DD
  to_date: string; // YYYY-MM-DD
  leave_type: string; // "P", "CT", "OM", "TS", "R0"...
  leave_type_name: string;
  session: "Cả ngày" | "Buổi sáng" | "Buổi chiều";
  days_count: number;
  is_paid_leave: boolean; // true = 1 công (P/CT), false = 0 công (R0)
  status: "approved" | "pending" | "rejected";
  reason: string;
  approved_by?: string;
  created_at: string;
}

export interface ProcessedAttendanceDay {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  department: string;
  position?: string;
  role?: string;
  date: string;
  date_display: string;
  day_of_week: string;
  shift_code: string;
  time_in: string | null;
  time_out: string | null;
  work_minutes: number;
  work_hours: number;
  work_day: number;
  ovt_hours: number;
  night_hours?: number;
  night_ot_hours?: number;
  late_minutes: number;
  early_minutes: number;
  is_paid_leave?: boolean;
  leave_type?: string;
  note: string;
  khong_cc: string;
  status: AttendanceStatus;
}

export interface MonthlyAttendanceSummaryResult {
  month: string;
  department_id?: string;
  total_employees: number;
  total_records: number;
  total_work_days: number;
  total_ot_hours: number;
  records: ProcessedAttendanceDay[];
}

export interface ErpShift {
  id: string;
  code: string;
  name: string;
  category: "WORK" | "LEAVE";
  shiftType: string;
  inOutStatus: string;
  workType: string;
  pairingMode: string;
  leaveTypeRef?: string;
  firstHalfStart: string;
  firstHalfEnd: string;
  firstHalfMinutes: number;
  secondHalfStart: string;
  secondHalfEnd: string;
  secondHalfMinutes: number;
  otStartTimeBeforeShift?: string;
  otStartTimeAfterShift: string;
  detectStart: string;
  detectEnd: string;
  allowLateMinutes: number;
  allowEarlyMinutes: number;
  attendanceUnitMinutes: number;
  otUnitMinutes: number;
  breakTotalMinutes: number;
  minOtBeforeShift: number;
  minOtAfterShift: number;
  addBreakToWorkTime: boolean;
  singlePunchCounted: boolean;
  compensateOtToWorkTime: boolean;
  allowOutNoDeduction: boolean;
  workHours?: number;
  workCoefficient?: number;
  isActive?: boolean;
}

export interface ErpScheduleShiftRow {
  id: string;
  sun: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
  [key: string]: string | undefined;
}

export interface ErpSchedule {
  id: string;
  code: string;
  name: string;
  inOutMode: string;
  allDays: boolean;
  shifts: ErpScheduleShiftRow[];
  mondayShift?: string;
  tuesdayShift?: string;
  wednesdayShift?: string;
  thursdayShift?: string;
  fridayShift?: string;
  saturdayShift?: string;
  sundayShift?: string;
}

export interface ErpScheduleAssignment {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  scheduleId: string;
  scheduleName: string;
  effectiveDate: string;
}

export interface SupplementalShiftOverride {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  date: string;       // YYYY-MM-DD
  startTime: string;  // HH:mm:ss
  endTime: string;    // HH:mm:ss
  shiftCode?: string; // Mặc định "CBS"
  shiftName?: string; // Mặc định "Ca bổ sung"
  note?: string;
  createdBy?: string;
  updatedAt?: string;
}

// -------------------------------------------------------------
// SINH TRẮC HỌC & XÁC THỰC KHUÔN MẶT CHỐNG CHẤM CÔNG HỘ (FACEID)
// -------------------------------------------------------------

export type LivenessChallengeType = "BLINK" | "CENTER_LOOK" | "NOD";

export interface FaceChallengeSession {
  sessionId: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department?: string;
  kioskId: string;
  qrNonce: string;
  challengeType: LivenessChallengeType;
  challengeInstruction: string;
  token: string;
  expiresAt: number;
  hasEnrolledFace: boolean;
}

export interface FaceVerificationResult {
  success: boolean;
  matchConfidence: number; // Tỷ lệ tương đồng % (0 - 100)
  isLivenessVerified: boolean;
  isEnrolledFirstTime?: boolean;
  error?: string;
  message?: string;
  attendanceResult?: unknown;
}

