import { supabase, isSupabaseConfigured } from "@/lib/ket-noi-supabase";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import {
  CompanyEmployee,
  AttendanceRecord,
  Department,
  AttendanceAdjustmentRequest,
  SalaryAdvanceRequest,
  UserProfile,
  RawPunchLog,
  LeaveRecord,
  ErpShift,
  ErpSchedule,
  ErpScheduleAssignment,
  SupplementalShiftOverride,
} from "@/types/cham-cong";
import {
  sendPaymentDisbursementEmail,
  generateTransactionCode,
  EmailSendResult,
} from "@/lib/dich-vu/dich-vu-email";
import { CompanyAnnouncement } from "@/lib/dich-vu/dich-vu-thong-bao";
import fs from "fs";
import path from "path";
import { Decimal } from "decimal.js";
import { getVnDateParts, toVnIsoTimestamp } from "@/lib/tien-ich/thoi-gian-vn";

// File lưu dữ liệu dự phòng khi chưa cấu hình Supabase hoặc chạy offline
const DATA_FILE_PATH = path.join(process.cwd(), "data", "company-data.json");

// Danh sách nhân sự mặc định ban đầu theo hệ thống RBAC mới
const DEFAULT_EMPLOYEES: CompanyEmployee[] = [
  {
    id: "86046d6b-8d36-4a28-a223-6175b9113bf9",
    username: "admin",
    password: "Admin123",
    full_name: "Quản trị viên Hệ thống (Super Admin)",
    employee_code: "ADMIN01",
    attendanceCode: null,
    email: "admin@company.local",
    phone: null,
    role: "SUPER_ADMIN",
    department: null,
    departmentId: null,
    position: "Quản trị viên Hệ thống",
    base_salary: null,
    salary: null,
    idCard: null,
    permissions: ["ALL"],
    status: "active",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "2f7869a9-f91e-4fd1-9a1a-c5abb1d93701",
    username: "truongphong_kt",
    password: "123456",
    full_name: "Trưởng phòng kĩ thuật",
    employee_code: "TP001",
    email: "truongphong@company.local",
    phone: "0912345678",
    role: "DEPARTMENT_HEAD",
    department: "Phòng Kỹ Thuật",
    position: "Trưởng Phòng Kỹ Thuật",
    base_salary: 22000000,
    permissions: ["cham_cong", "xem_luong", "quan_ly_cham_cong"],
    status: "active",
    created_at: "2026-02-01T08:00:00.000Z",
  },
  {
    id: "b64348c0-88de-4da2-9f13-35f37af0206c",
    username: "ketoan01",
    password: "123456",
    full_name: "Kế Toán 1",
    employee_code: "KT001",
    email: "ketoan@company.local",
    phone: "0987654321",
    role: "ACCOUNTANT",
    department: "Phòng Kế Toán - Tài Chính",
    position: "Kế toán trưởng",
    base_salary: 19000000,
    permissions: ["cham_cong", "xem_luong", "quan_ly_cham_cong", "tinh_luong_hang_loat", "duyet_tam_ung"],
    status: "active",
    created_at: "2026-02-15T08:00:00.000Z",
  },
  {
    id: "f286d5f4-e25e-45a1-8e40-32d72759e13c",
    username: "nhanvien01",
    password: "123456",
    full_name: "NV kĩ thuật 1",
    employee_code: "NV001",
    email: "nhanvien01@company.local",
    phone: "0934567890",
    role: "EMPLOYEE",
    department: "Phòng Kỹ Thuật",
    position: "Kỹ sư phần mềm",
    base_salary: 16000000,
    permissions: ["cham_cong", "xem_luong"],
    status: "active",
    created_at: "2026-03-01T08:00:00.000Z",
  },
  {
    id: "6134cc45-f819-4926-b44e-4c64434c0c5c",
    username: "nv004",
    password: "123456",
    full_name: "Nguyễn Thành Trung",
    employee_code: "NV004",
    email: "nv004@company.local",
    phone: null,
    role: "EMPLOYEE",
    department: "Phòng Kỹ Thuật",
    position: "Nhân viên",
    base_salary: 12000000,
    permissions: ["cham_cong", "xem_luong"],
    status: "active",
    created_at: "2026-10-01T12:24:07.225+00:00",
    bank_name: "Vietcombank (VCB)",
    bank_account_number: "0011001234567",
    bank_account_name: "NGUYEN THANH TRUNG",
    bankName: "Vietcombank (VCB)",
    bankAccountNumber: "0011001234567",
    bankAccountName: "NGUYEN THANH TRUNG",
  },
  {
    id: "ef561b1f-e88d-4048-a284-db53a591c521",
    username: "nv005",
    password: "password123",
    full_name: "Trần Trọng Quyết",
    employee_code: "NV005",
    email: "nv005@company.local",
    phone: null,
    role: "EMPLOYEE",
    department: "Phòng Kỹ Thuật",
    position: "Nhân viên",
    base_salary: 12000000,
    permissions: ["cham_cong", "xem_luong"],
    status: "active",
    created_at: "2026-10-02T08:00:00.000Z",
  },
];

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: "dept-tech",
    code: "KT-TECH",
    name: "Phòng Kỹ Thuật",
    description: "Phát triển giải pháp công nghệ, hệ thống phần mềm và hạ tầng kỹ thuật",
    head_employee_id: "2f7869a9-f91e-4fd1-9a1a-c5abb1d93701",
    head_employee_name: "Trưởng phòng kĩ thuật",
  },
  {
    id: "dept-sales",
    code: "KD-SALES",
    name: "Phòng Kinh Doanh",
    description: "Phát triển thị trường, quan hệ đối tác, kinh doanh và tối ưu doanh thu",
    head_employee_id: undefined,
    head_employee_name: "Chưa chỉ định",
  },
  {
    id: "dept-acc",
    code: "KT-FINANCE",
    name: "Phòng Kế Toán - Tài Chính",
    description: "Hạch toán kế toán, quản trị dòng tiền, chốt bảng lương & quyết toán thuế TNCN",
    head_employee_id: "b64348c0-88de-4da2-9f13-35f37af0206c",
    head_employee_name: "Kế Toán 1",
  },
  {
    id: "dept-hr",
    code: "HC-HR",
    name: "Phòng Hành Chính - Nhân Sự",
    description: "Quản trị nhân sự, tuyển dụng, chấm công, giải quyết chính sách & bảo hiểm",
    head_employee_id: undefined,
    head_employee_name: "Chưa chỉ định",
  },
];

export const DEFAULT_ADJUSTMENTS: AttendanceAdjustmentRequest[] = [];

export const DEFAULT_ADVANCES: SalaryAdvanceRequest[] = [
  {
    id: "ewa-004",
    employee_id: "6134cc45-f819-4926-b44e-4c64434c0c5c",
    employee_name: "Nguyễn Thành Trung",
    employee_code: "NV004",
    department: "Phòng Kỹ Thuật",
    month: "2026-10",
    accrued_days: 12,
    accrued_salary: 5538462,
    max_advance_limit: 3876923,
    advance_amount: 3000000,
    approved_amount: 3000000,
    reason: "Chi phí y tế phát sinh",
    status: "approved",
    payout_method: "bank_transfer",
    bank_name: "Vietcombank (VCB)",
    bank_account_number: "0011001234567",
    bank_account_name: "NGUYEN THANH TRUNG",
    recovery_period: "current_month",
    fee_amount: 0,
    fee_payer: "company",
    net_disbursed_amount: 3000000,
    audit_logs: [
      {
        id: "log-nv004-1",
        user_name: "Nguyễn Thành Trung",
        role: "EMPLOYEE",
        action: "TẠO ĐƠN",
        new_value: "3.000.000 đ",
        timestamp: "2026-10-03T09:15:00.000Z",
        note: "Chi phí y tế phát sinh",
      },
      {
        id: "log-nv004-2",
        user_name: "Quản trị viên (Admin)",
        role: "ADMIN",
        action: "ĐỔI TRẠNG THÁI",
        old_value: "PENDING",
        new_value: "APPROVED",
        timestamp: "2026-10-04T10:30:00.000Z",
        note: "Phê duyệt hạn mức 3.000.000 đ theo đề xuất",
      },
    ],
    approved_by: "Quản trị viên (Admin)",
    reviewed_at: "2026-10-04T10:30:00.000Z",
    transaction_code: "EWA-20261004-NV004",
    created_at: "2026-10-03T09:15:00.000Z",
  },
  {
    id: "ewa-001",
    employee_id: "f286d5f4-e25e-45a1-8e40-32d72759e13c",
    employee_name: "NV kĩ thuật 1",
    employee_code: "NV001",
    department: "Phòng Kỹ Thuật",
    month: "2026-10",
    accrued_days: 10,
    accrued_salary: 7272727,
    max_advance_limit: 5090909,
    advance_amount: 2500000,
    approved_amount: 2500000,
    reason: "Thanh toán viện phí gia đình đột xuất",
    status: "approved",
    approved_by: "Quản trị viên (Admin)",
    reviewed_at: "2026-10-04T14:00:00.000Z",
    transaction_code: "EWA-20261004-NV001",
    created_at: "2026-10-02T10:15:00.000Z",
  },
  {
    id: "ewa-005",
    employee_id: "ef561b1f-e88d-4048-a284-db53a591c521",
    employee_name: "Trần Trọng Quyết",
    employee_code: "NV005",
    department: "Phòng Kỹ Thuật",
    month: "2026-10",
    accrued_days: 8,
    accrued_salary: 4363636,
    max_advance_limit: 3054545,
    advance_amount: 2000000,
    approved_amount: 2000000,
    reason: "Đóng tiền học phí cho con",
    status: "pending",
    transaction_code: "EWA-20261004-NV005",
    created_at: "2026-10-04T08:30:00.000Z",
  },
];

export interface DependentItem {
  id: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  dependentName: string;
  relationship: "Con dưới 18 tuổi" | "Con theo học ĐH/CĐ" | "Cha/Mẹ hết tuổi LĐ" | "Thân nhân khuyết tật" | "Khác";
  idNumber: string;
  taxCode?: string;
  birthDate: string;
  startDate: string;
  status: "ACTIVE" | "PENDING_DOCS" | "EXPIRED";
  documentsStatus: "SUBMITTED" | "MISSING" | "VERIFIED";
  notes?: string;
  attachedFileName?: string;
  attachedFileSize?: string;
}

export const DEFAULT_DEPENDENTS: DependentItem[] = [
  {
    id: "npt-001",
    employeeCode: "NV004",
    employeeName: "Nguyễn Thành Trung",
    department: "Phòng Kỹ Thuật",
    dependentName: "Nguyễn Minh An",
    relationship: "Con dưới 18 tuổi",
    idNumber: "001201804567",
    taxCode: "8523419082",
    birthDate: "2018-05-12",
    startDate: "2020-01",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Giấy khai sinh bản sao chứng thực",
    attachedFileName: "GKS_NguyenMinhAn_BanSaoCongChung.pdf",
    attachedFileSize: "1.4 MB",
  },
  {
    id: "npt-002",
    employeeCode: "NV004",
    employeeName: "Nguyễn Thành Trung",
    department: "Phòng Kỹ Thuật",
    dependentName: "Nguyễn Thùy Chi",
    relationship: "Con dưới 18 tuổi",
    idNumber: "001202209876",
    birthDate: "2022-09-20",
    startDate: "2022-10",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Giấy khai sinh bản sao chứng thực",
    attachedFileName: "GKS_NguyenThuyChi_CongChung.pdf",
    attachedFileSize: "1.8 MB",
  },
  {
    id: "npt-003",
    employeeCode: "NV001",
    employeeName: "Trần Thị Lan",
    department: "Phòng Kế Toán",
    dependentName: "Lê Thị Mai",
    relationship: "Cha/Mẹ hết tuổi LĐ",
    idNumber: "036160002134",
    taxCode: "8129038472",
    birthDate: "1960-03-15",
    startDate: "2021-01",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Mẹ đẻ - Hết tuổi lao động, không có thu nhập",
    attachedFileName: "CCCD_LeThiMai_XacNhanCuTru.pdf",
    attachedFileSize: "2.1 MB",
  },
  {
    id: "npt-004",
    employeeCode: "NV005",
    employeeName: "Phạm Hoàng Đức",
    department: "Phòng Marketing",
    dependentName: "Phạm Tuấn Kiệt",
    relationship: "Con theo học ĐH/CĐ",
    idNumber: "001200603412",
    birthDate: "2006-11-04",
    startDate: "2026-09",
    status: "PENDING_DOCS",
    documentsStatus: "MISSING",
    notes: "Sinh viên ĐH Bách Khoa - Cần bổ sung Giấy xác nhận sinh viên",
  },
  {
    id: "npt-005",
    employeeCode: "KT001",
    employeeName: "Vũ Mai Hương",
    department: "Phòng Nhân Sự",
    dependentName: "Vũ Văn Hùng",
    relationship: "Cha/Mẹ hết tuổi LĐ",
    idNumber: "030158004521",
    birthDate: "1958-08-22",
    startDate: "2022-03",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Cha đẻ - Không có lương hưu/thu nhập",
    attachedFileName: "CCCD_VuVanHung_XacNhanThuNhap.pdf",
    attachedFileSize: "1.2 MB",
  },
];

export interface CompanyDataStore {
  employees: CompanyEmployee[];
  attendance: AttendanceRecord[];
  departments?: Department[];
  adjustments?: AttendanceAdjustmentRequest[];
  advances?: SalaryAdvanceRequest[];
  raw_punch_logs?: RawPunchLog[];
  leave_records?: LeaveRecord[];
  dependents?: DependentItem[];
  shifts?: ErpShift[];
  schedules?: ErpSchedule[];
  assignments?: ErpScheduleAssignment[];
  supplemental_shifts?: SupplementalShiftOverride[];
  announcements?: CompanyAnnouncement[];
  locked_periods?: Array<{
    month_key: string;
    is_locked: boolean;
    locked_by?: string;
    locked_role?: string;
    reason?: string;
    locked_at?: string;
    unlocked_at?: string;
  }>;
  attendance_audit_logs?: Array<{
    id: string;
    action: string;
    month_key?: string | null;
    target_id?: string | null;
    performed_by: string;
    role: string;
    reason?: string | null;
    details?: string | null;
    created_at: string;
  }>;
  company_holidays?: Array<{
    id: string;
    date: string;
    name: string;
    workCoefficient: number;
    isPaid: boolean;
    note?: string;
  }>;
}


export const DEFAULT_ERP_SHIFTS: ErpShift[] = [
  {
    id: "shift-c1",
    code: "C1",
    name: "Ca sáng",
    category: "WORK",
    shiftType: "Ca sáng",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ca nửa ngày (0.5 công)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "07:30:00",
    firstHalfEnd: "09:30:00",
    firstHalfMinutes: 120,
    secondHalfStart: "09:30:00",
    secondHalfEnd: "11:30:00",
    secondHalfMinutes: 120,
    otStartTimeBeforeShift: "07:30:00",
    otStartTimeAfterShift: "11:30:00",
    detectStart: "06:30:00",
    detectEnd: "12:30:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 4.0,
    workCoefficient: 0.5,
  },
  {
    id: "shift-c2",
    code: "C2",
    name: "Ca chiều",
    category: "WORK",
    shiftType: "Ca chiều",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "14:00:00",
    firstHalfEnd: "18:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "18:00:00",
    secondHalfEnd: "22:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "14:00:00",
    otStartTimeAfterShift: "22:00:00",
    detectStart: "12:00:00",
    detectEnd: "23:59:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
  {
    id: "shift-hc",
    code: "HC",
    name: "Hành chính",
    category: "WORK",
    shiftType: "Hành chính",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "07:30:00",
    firstHalfEnd: "11:30:00",
    firstHalfMinutes: 240,
    secondHalfStart: "13:00:00",
    secondHalfEnd: "17:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "07:30:00",
    otStartTimeAfterShift: "17:00:00",
    detectStart: "06:00:00",
    detectEnd: "22:00:00",
    allowLateMinutes: 15,
    allowEarlyMinutes: 15,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 90,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: false,
    singlePunchCounted: false,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
  {
    id: "shift-c3",
    code: "C3",
    name: "Ca tối",
    category: "WORK",
    shiftType: "Ca tối",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "18:00:00",
    firstHalfEnd: "22:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "22:30:00",
    secondHalfEnd: "02:30:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "18:00:00",
    otStartTimeAfterShift: "02:30:00",
    detectStart: "16:00:00",
    detectEnd: "04:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 30,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
  {
    id: "shift-cd",
    code: "CD",
    name: "Ca đêm",
    category: "WORK",
    shiftType: "Ca đêm (+30% BLLĐ)",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "22:00:00",
    firstHalfEnd: "02:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "02:00:00",
    secondHalfEnd: "06:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "22:00:00",
    otStartTimeAfterShift: "06:00:00",
    detectStart: "20:00:00",
    detectEnd: "08:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
];

export const DEFAULT_ERP_SCHEDULES: ErpSchedule[] = [
  {
    id: "sched-lt1",
    code: "LT1",
    name: "Lịch trình 1 (Tự động nhận diện ca)",
    inOutMode: "Chọn giờ tự động - Đi qua đêm",
    allDays: true,
    shifts: [
      { id: "s-1", sun: "", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
      { id: "s-2", sun: "", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
      { id: "s-3", sun: "", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "" },
      { id: "s-4", sun: "", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "" },
      { id: "s-5", sun: "", mon: "CD", tue: "CD", wed: "CD", thu: "CD", fri: "CD", sat: "" },
    ],
    mondayShift: "HC",
    tuesdayShift: "HC",
    wednesdayShift: "HC",
    thursdayShift: "HC",
    fridayShift: "HC",
    saturdayShift: "HC",
    sundayShift: "OFF",
  },
];

export function ensureDataFile(): CompanyDataStore {
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE_PATH)) {
      const initial: CompanyDataStore = {
        employees: DEFAULT_EMPLOYEES,
        attendance: [],
        departments: DEFAULT_DEPARTMENTS,
        adjustments: DEFAULT_ADJUSTMENTS,
        advances: DEFAULT_ADVANCES,
        raw_punch_logs: [],
        leave_records: [],
      };
      fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(initial, null, 2), "utf-8");
      return initial;
    }
    const content = fs.readFileSync(DATA_FILE_PATH, "utf-8");
    const parsed = JSON.parse(content);

    let changed = false;
    // Đảm bảo tài khoản Quản trị viên (admin) luôn tồn tại trong store để lưu cài đặt & hồ sơ
    if (!parsed.employees || parsed.employees.length === 0) {
      parsed.employees = DEFAULT_EMPLOYEES;
      changed = true;
    } else {
      const hasAdmin = parsed.employees.some(
        (e: CompanyEmployee) =>
          e.id === DEFAULT_EMPLOYEES[0].id ||
          e.username?.toLowerCase() === "admin" ||
          e.employee_code === "ADMIN01"
      );
      if (!hasAdmin) {
        parsed.employees.unshift(DEFAULT_EMPLOYEES[0]);
        changed = true;
      }
    }
    if (!parsed.departments || parsed.departments.length === 0) {
      parsed.departments = DEFAULT_DEPARTMENTS;
      changed = true;
    }
    if (!parsed.adjustments) {
      parsed.adjustments = DEFAULT_ADJUSTMENTS;
      changed = true;
    }
    if (!parsed.advances) {
      parsed.advances = DEFAULT_ADVANCES;
      changed = true;
    }
    if (!parsed.raw_punch_logs) {
      parsed.raw_punch_logs = [];
      changed = true;
    }
    if (!parsed.leave_records) {
      parsed.leave_records = [];
      changed = true;
    }
    if (!parsed.shifts || parsed.shifts.length === 0) {
      parsed.shifts = DEFAULT_ERP_SHIFTS;
      changed = true;
    }
    if (!parsed.schedules || parsed.schedules.length === 0) {
      parsed.schedules = DEFAULT_ERP_SCHEDULES;
      changed = true;
    }
    if (!parsed.dependents || parsed.dependents.length === 0) {
      parsed.dependents = DEFAULT_DEPENDENTS;
      changed = true;
    }
    if (changed) {
      saveDataFile(parsed);
    }
    return parsed;
  } catch (err) {
    console.error("Lỗi khi đọc file company-data.json:", err);
    return {
      employees: DEFAULT_EMPLOYEES,
      attendance: [],
      departments: DEFAULT_DEPARTMENTS,
      adjustments: DEFAULT_ADJUSTMENTS,
      advances: DEFAULT_ADVANCES,
      raw_punch_logs: [],
      leave_records: [],
    };
  }
}

export function saveDataFile(data: CompanyDataStore) {
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (err) {
    console.error("Lỗi khi ghi file company-data.json:", err);
  }
}

// ============================================================================
// 1. NHÓM HÀM QUẢN LÝ NHÂN VIÊN & TÀI KHOẢN (EMPLOYEES)
// ============================================================================

function isValidUUID(str?: string | null): boolean {
  if (!str) return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);
}

function sanitizeEmployeeForSupabase(emp: Partial<CompanyEmployee>) {
  const allowed = [
    "id",
    "username",
    "password",
    "full_name",
    "employee_code",
    "email",
    "phone",
    "phone_number",
    "role",
    "department",
    "position",
    "base_salary",
    "permissions",
    "status",
    "created_at",
    "updated_at",
    "bank_name",
    "bank_account_number",
    "bank_account_name",
    "email_notifications",
    "sms_notifications",
    "id_card",
    "birth_date",
    "address",
  ];
  const empRec = emp as unknown as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of allowed) {
    if (empRec[key] !== undefined) {
      out[key] = empRec[key];
    }
  }
  // Đồng bộ phone và phone_number
  if (emp.phone && !out.phone_number) out.phone_number = emp.phone;
  if (empRec.phoneNumber && !out.phone) {
    out.phone = empRec.phoneNumber as string;
    out.phone_number = empRec.phoneNumber as string;
  }
  if (emp.idCard && !out.id_card) out.id_card = emp.idCard;
  if (emp.birthDate && !out.birth_date) out.birth_date = emp.birthDate;
  return out;
}

export async function syncAttendanceToSqlDirect(rec: AttendanceRecord) {
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), rec.id);
    req.input("employee_id", sql.NVarChar(100), rec.employee_id || null);
    req.input("employee_code", sql.NVarChar(50), rec.employee_code || null);
    req.input("employee_name", sql.NVarChar(255), rec.employee_name || null);
    req.input("department", sql.NVarChar(100), rec.department || null);
    req.input("date", sql.NVarChar(50), rec.date || null);
    req.input("check_in_time", sql.NVarChar(50), rec.check_in_time || null);
    req.input("check_out_time", sql.NVarChar(50), rec.check_out_time || null);
    req.input("status", sql.NVarChar(50), rec.status || "on_time");
    req.input("work_hours", sql.Decimal(10, 2), rec.work_hours ?? 0);
    req.input("work_day", sql.Decimal(10, 2), rec.work_day ?? 0);
    req.input("ot_hours", sql.Decimal(10, 2), rec.ot_hours ?? 0);
    req.input("shift_code", sql.NVarChar(50), rec.shift_code || "HC");
    req.input("leave_type", sql.NVarChar(50), rec.leave_type || null);
    req.input("is_paid_leave", sql.Bit, rec.is_paid_leave ? 1 : 0);
    req.input("late_minutes", sql.Decimal(10, 2), rec.late_minutes ?? 0);
    req.input("early_minutes", sql.Decimal(10, 2), rec.early_minutes ?? 0);
    req.input("note", sql.NVarChar(sql.MAX), rec.note || null);

    await req.query(`
      IF EXISTS (SELECT 1 FROM cham_cong WHERE id = @id OR (employee_id = @employee_id AND date = @date))
        UPDATE cham_cong SET 
          check_in_time = COALESCE(@check_in_time, check_in_time),
          check_out_time = COALESCE(@check_out_time, check_out_time),
          status = COALESCE(@status, status),
          work_hours = @work_hours,
          work_day = @work_day,
          ot_hours = @ot_hours,
          shift_code = @shift_code,
          leave_type = @leave_type,
          is_paid_leave = @is_paid_leave,
          late_minutes = @late_minutes,
          early_minutes = @early_minutes,
          note = @note,
          updated_at = GETDATE()
        WHERE id = @id OR (employee_id = @employee_id AND date = @date);
      ELSE
        INSERT INTO cham_cong (
          id, employee_id, employee_code, employee_name, department,
          date, check_in_time, check_out_time, status, work_hours,
          work_day, ot_hours, shift_code, leave_type, is_paid_leave,
          late_minutes, early_minutes, note, created_at, updated_at
        ) VALUES (
          @id, @employee_id, @employee_code, @employee_name, @department,
          @date, @check_in_time, @check_out_time, @status, @work_hours,
          @work_day, @ot_hours, @shift_code, @leave_type, @is_paid_leave,
          @late_minutes, @early_minutes, @note, GETDATE(), GETDATE()
        );
    `);
  } catch (sqlErr) {
    console.warn("Lỗi đồng bộ cham_cong sang SQL Server:", sqlErr);
  }
}

export async function syncEmployeeToSqlDirect(emp: CompanyEmployee): Promise<boolean> {
  try {
    const { syncSingleEmployeeToSql } = await import("./dich-vu-dong-bo-sqlserver");
    return await syncSingleEmployeeToSql(emp);
  } catch (sqlErr) {
    console.warn("Lỗi đồng bộ nhan_vien sang SQL Server:", sqlErr);
    return false;
  }
}

function mapSqlEmployeeRow(row: Record<string, unknown>): CompanyEmployee {
  let permissions = row.permissions;
  if (typeof permissions === "string") {
    try {
      permissions = JSON.parse(permissions);
    } catch {}
  }
  const phoneVal = (row.phone_number as string) || (row.phone as string) || null;
  const bankNameVal = (row.bank_name as string) || null;
  const bankAccNumVal = (row.bank_account_number as string) || null;
  const bankAccNameVal = (row.bank_account_name as string) || null;
  const birthDateVal = (row.birth_date as string) || (row.birthDate as string) || null;
  const idCardVal = (row.id_card as string) || (row.idCard as string) || null;
  const idCardDateVal = (row.id_card_date as string) || (row.idCardDate as string) || null;
  const idCardPlaceVal = (row.id_card_place as string) || (row.idCardPlace as string) || null;
  const joinDateVal = (row.join_date as string) || (row.joinDate as string) || null;
  const leaveDateVal = (row.leave_date as string) || (row.leaveDate as string) || null;
  const attendanceCodeVal = (row.attendance_code as string) || (row.attendanceCode as string) || null;
  const taxCodeVal = (row.tax_code as string) || (row.taxCode as string) || null;
  const contractTypeVal = (row.contract_type as string) || (row.contractType as string) || null;
  const avatarUrlVal = (row.avatar_url as string) || (row.avatarUrl as string) || null;
  const depCountVal =
    row.dependents_count !== undefined && row.dependents_count !== null
      ? Number(row.dependents_count)
      : row.dependentsCount !== undefined && row.dependentsCount !== null
      ? Number(row.dependentsCount)
      : 0;
  const otEligibleVal = row.is_overtime_eligible !== false && row.isOvertimeEligible !== false;

  return {
    ...row,
    permissions: Array.isArray(permissions) ? permissions : ["cham_cong", "xem_luong"],
    base_salary: Number(row.base_salary) || 0,
    phone: phoneVal,
    phoneNumber: phoneVal,
    phone_number: phoneVal,
    bankName: bankNameVal,
    bank_name: bankNameVal,
    bankAccountNumber: bankAccNumVal,
    bank_account_number: bankAccNumVal,
    bankAccountName: bankAccNameVal,
    bank_account_name: bankAccNameVal,
    birthDate: birthDateVal,
    birth_date: birthDateVal,
    gender: (row.gender as string) || null,
    idCard: idCardVal,
    id_card: idCardVal,
    idCardDate: idCardDateVal,
    id_card_date: idCardDateVal,
    idCardPlace: idCardPlaceVal,
    id_card_place: idCardPlaceVal,
    address: (row.address as string) || null,
    hometown: (row.hometown as string) || null,
    joinDate: joinDateVal,
    join_date: joinDateVal,
    leaveDate: leaveDateVal,
    leave_date: leaveDateVal,
    attendanceCode: attendanceCodeVal,
    attendance_code: attendanceCodeVal,
    taxCode: taxCodeVal,
    tax_code: taxCodeVal,
    dependentsCount: depCountVal,
    dependents_count: depCountVal,
    contractType: contractTypeVal,
    contract_type: contractTypeVal,
    isOvertimeEligible: otEligibleVal,
    is_overtime_eligible: otEligibleVal,
    avatarUrl: avatarUrlVal,
    avatar_url: avatarUrlVal,
    face_data: (row.face_data as string) || (row.faceData as string) || undefined,
    face_enrolled_at: (row.face_enrolled_at as string) || (row.faceEnrolledAt as string) || undefined,
    face_verified_at: (row.face_verified_at as string) || (row.faceVerifiedAt as string) || undefined,
  } as CompanyEmployee;
}

export async function getEmployees(options?: { includeSuperAdmin?: boolean }): Promise<CompanyEmployee[]> {
  const includeSuperAdmin = !!options?.includeSuperAdmin;

  // 1. Đọc trực tiếp từ CSDL SQL Server 2019 (bảng nhan_vien)
  try {
    const pool = await getSqlPool();
    let query = "SELECT * FROM nhan_vien";
    if (!includeSuperAdmin) {
      query += " WHERE role != 'SUPER_ADMIN' AND username != 'admin' AND employee_code != 'ADMIN01'";
    }
    query += " ORDER BY created_at DESC";

    const res = await pool.request().query(query);
    if (res.recordset) {
      const mapped = res.recordset.map((row: Record<string, unknown>) => mapSqlEmployeeRow(row));
      return mapped.filter((emp) => {
        const n = (emp.full_name || "").toLowerCase().trim();
        return !n.includes("nguyễn văn a") && !n.includes("trần thị b") && !n.includes("lê văn c");
      });
    }
  } catch (err) {
    console.warn("Lỗi đọc nhan_vien từ SQL Server, dùng dữ liệu dự phòng:", err);
  }

  // 2. Fallback đọc dữ liệu local
  const store = ensureDataFile();
  const rawList = !includeSuperAdmin
    ? store.employees.filter((emp) => {
        const r = String(emp.role || "").toUpperCase();
        return r !== "SUPER_ADMIN" && emp.username !== "admin" && emp.employee_code !== "ADMIN01";
      })
    : store.employees;

  return rawList.filter((emp) => {
    const n = (emp.full_name || "").toLowerCase().trim();
    return !n.includes("nguyễn văn a") && !n.includes("trần thị b") && !n.includes("lê văn c");
  });
}

export async function getEmployeeByUsername(identifier: string): Promise<CompanyEmployee | null> {
  const normalized = (identifier || "").trim().toLowerCase();
  if (!normalized) return null;

  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), normalized);
    const res = await req.query(`
      SELECT TOP 1 * FROM nhan_vien 
      WHERE LOWER(id) = @id OR LOWER(username) = @id OR LOWER(employee_code) = @id OR LOWER(email) = @id
    `);
    if (res.recordset[0]) {
      return mapSqlEmployeeRow(res.recordset[0] as Record<string, unknown>);
    }
    // Truy vấn SQL thành công nhưng không có dòng khớp -> trả về null để tránh lấy dữ liệu cũ từ JSON
    return null;
  } catch (err) {
    console.warn("Lỗi tra cứu nhan_vien từ SQL Server:", err);
  }

  const store = ensureDataFile();
  const found = store.employees.find(
    (e) =>
      e.id.toLowerCase() === normalized ||
      e.username?.toLowerCase() === normalized ||
      (e.employee_code && e.employee_code.toLowerCase() === normalized) ||
      (e.email && e.email.toLowerCase() === normalized)
  );
  return found || null;
}

export async function createEmployee(payload: Partial<CompanyEmployee>): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  const payloadRecord = payload as unknown as Record<string, unknown>;
  const fullName = (payload.full_name || (payloadRecord.fullName as string) || "").trim();
  if (!fullName) {
    return { data: null, error: "Vui lòng nhập Họ và tên nhân viên." };
  }

  let username = (payload.username || "").trim().toLowerCase();
  if (!username) {
    if (payload.employee_code) {
      username = payload.employee_code.trim().toLowerCase();
    } else if (payload.email) {
      username = payload.email.split("@")[0].trim().toLowerCase();
    } else {
      username = `nv_${Date.now().toString().slice(-6)}`;
    }
  }

  const password = payload.password || "123456";
  const empId = isValidUUID(payload.id) ? (payload.id as string) : crypto.randomUUID();
  const employeeCode = (payload.employee_code || (payloadRecord.code as string) || `NV${String(Date.now()).slice(-4)}`).trim().toUpperCase();
  const phone = (payload.phone || payload.phoneNumber || (payloadRecord.phoneNumber as string) || "").trim();
  const email = (payload.email || `${username}@company.local`).trim().toLowerCase();
  const birthDate = (payload.birth_date ?? payload.birthDate ?? (payloadRecord.birthDate as string | null) ?? null);
  const gender = (payload.gender ?? (payloadRecord.gender as string | null) ?? null);
  const idCard = (payload.id_card ?? payload.idCard ?? (payloadRecord.idCard as string | null) ?? (payloadRecord.idCardNumber as string | null) ?? null);
  const idCardDate = (payload.id_card_date ?? payload.idCardDate ?? (payloadRecord.idCardDate as string | null) ?? null);
  const idCardPlace = (payload.id_card_place ?? payload.idCardPlace ?? (payloadRecord.idCardPlace as string | null) ?? null);
  const address = (payload.address ?? (payloadRecord.address as string | null) ?? null);
  const hometown = (payload.hometown ?? (payloadRecord.hometown as string | null) ?? null);
  const joinDate = (payload.join_date ?? payload.joinDate ?? (payloadRecord.joinDate as string | null) ?? new Date().toISOString().slice(0, 10));
  const leaveDate = (payload.leave_date ?? payload.leaveDate ?? (payloadRecord.leaveDate as string | null) ?? "9990-12-31");
  const attendanceCode = (payload.attendance_code ?? payload.attendanceCode ?? (payloadRecord.attendanceCode as string | null) ?? (payloadRecord.biometricId as string | null) ?? null);
  const taxCode = (payload.tax_code ?? payload.taxCode ?? (payloadRecord.taxCode as string | null) ?? null);
  const dependentsCount =
    payload.dependents_count !== undefined && payload.dependents_count !== null
      ? Number(payload.dependents_count)
      : payload.dependentsCount !== undefined && payload.dependentsCount !== null
      ? Number(payload.dependentsCount)
      : 0;
  const contractType = (payload.contract_type ?? payload.contractType ?? (payloadRecord.contractType as string | null) ?? null);
  const isOvertimeEligible = payload.is_overtime_eligible !== false && payload.isOvertimeEligible !== false;
  const bankName = (payload.bank_name ?? payload.bankName ?? (payloadRecord.bankName as string | null) ?? null);
  const bankAccountNumber = (payload.bank_account_number ?? payload.bankAccountNumber ?? (payloadRecord.bankAccountNumber as string | null) ?? null);
  const bankAccountName = (payload.bank_account_name ?? payload.bankAccountName ?? (payloadRecord.bankAccountName as string | null) ?? null);
  const avatarUrl = (payload.avatar_url ?? payload.avatarUrl ?? (payloadRecord.avatarUrl as string | null) ?? null);

  const newEmp: CompanyEmployee = {
    id: empId,
    username,
    password,
    full_name: fullName,
    employee_code: employeeCode,
    email,
    phone,
    phoneNumber: phone,
    phone_number: phone,
    role: payload.role || "EMPLOYEE",
    department: payload.department || (payloadRecord.dept as string) || "Nhân sự",
    position: payload.position || "Nhân viên",
    base_salary: Number(payload.base_salary) || 12000000,
    permissions: payload.permissions || ["cham_cong", "xem_luong"],
    status: payload.status || "active",
    birthDate,
    birth_date: birthDate,
    gender,
    idCard,
    id_card: idCard,
    idCardDate,
    id_card_date: idCardDate,
    idCardPlace,
    id_card_place: idCardPlace,
    address,
    hometown,
    joinDate,
    join_date: joinDate,
    leaveDate,
    leave_date: leaveDate,
    attendanceCode,
    attendance_code: attendanceCode,
    taxCode,
    tax_code: taxCode,
    dependentsCount,
    dependents_count: dependentsCount,
    contractType,
    contract_type: contractType,
    isOvertimeEligible,
    is_overtime_eligible: isOvertimeEligible,
    bankName,
    bank_name: bankName,
    bankAccountNumber,
    bank_account_number: bankAccountNumber,
    bankAccountName,
    bank_account_name: bankAccountName,
    avatarUrl,
    avatar_url: avatarUrl,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // 1. Kiểm tra trùng lặp trên SQL Server & hệ thống hiện hành
  const liveEmployees = await getEmployees({ includeSuperAdmin: true });
  const dupUsername = liveEmployees.find((e) => e.username?.toLowerCase() === username);
  if (dupUsername) {
    return { data: null, error: `Tên đăng nhập "${username}" đã tồn tại.` };
  }
  const dupCode = liveEmployees.find(
    (e) => e.employee_code && e.employee_code.trim().toUpperCase() === employeeCode
  );
  if (dupCode) {
    return { data: null, error: `Mã nhân viên "${employeeCode}" đã tồn tại.` };
  }
  if (payload.email && payload.email.trim()) {
    const dupEmail = liveEmployees.find((e) => e.email && e.email.trim().toLowerCase() === email);
    if (dupEmail) {
      return { data: null, error: `Email "${email}" đã được sử dụng.` };
    }
  }
  if (attendanceCode && attendanceCode.trim()) {
    const cleanAttCode = attendanceCode.trim().toUpperCase();
    const dupAtt = liveEmployees.find(
      (e) => e.attendance_code && e.attendance_code.trim().toUpperCase() === cleanAttCode
    );
    if (dupAtt) {
      return { data: null, error: `Mã chấm công "${cleanAttCode}" đã được gán cho nhân viên ${dupAtt.full_name}.` };
    }
  }

  // 2. Kiểm tra trùng lặp trên Supabase
  if (isSupabaseConfigured) {
    try {
      const { data: dupUser } = await supabase
        .from("company_employees")
        .select("id, username, email")
        .or(`username.ilike.${username},email.ilike.${email}`)
        .maybeSingle();

      if (dupUser) {
        if (dupUser.username?.toLowerCase() === username) {
          return { data: null, error: `Tên đăng nhập "${username}" đã tồn tại.` };
        }
        if (email && dupUser.email?.toLowerCase() === email) {
          return { data: null, error: `Email "${email}" đã được sử dụng.` };
        }
      }
    } catch (err) {
      console.warn("Lỗi kiểm tra trùng lặp trên Supabase:", err);
    }
  }

  // 3. Đồng bộ ghi vào Microsoft SQL Server 2019 (Await bắt buộc trước khi trả kết quả)
  const { syncSingleEmployeeToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleEmployeeToSql(newEmp);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể lưu nhân viên mới vào cơ sở dữ liệu SQL Server." };
  }

  // 4. Đồng bộ ghi vào Supabase
  if (isSupabaseConfigured) {
    try {
      const sbPayload = sanitizeEmployeeForSupabase(newEmp);
      const { data: inserted, error: sbErr } = await supabase
        .from("company_employees")
        .insert([sbPayload])
        .select()
        .maybeSingle();

      if (sbErr) {
        console.error("Lỗi insert company_employees trên Supabase:", sbErr);
        return { data: null, error: `Lỗi lưu lên Supabase: ${sbErr.message}` };
      }
      if (inserted) {
        Object.assign(newEmp, inserted);
      }
    } catch (e: unknown) {
      console.error("Ngoại lệ khi insert Supabase:", e);
      return { data: null, error: (e instanceof Error ? e.message : undefined) || "Lỗi lưu Supabase" };
    }
  }

  // 5. Lưu vào local cache (không fail nếu Vercel EROFS)
  const store = ensureDataFile();
  const existingIdx = store.employees.findIndex((e) => e.id === newEmp.id);
  if (existingIdx >= 0) {
    store.employees[existingIdx] = newEmp;
  } else {
    store.employees.unshift(newEmp);
  }
  saveDataFile(store);

  return { data: newEmp, error: null };
}

export async function updateEmployee(id: string, payload: Partial<CompanyEmployee>): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  const store = ensureDataFile();
  const localIdx = store.employees.findIndex((e) => e.id === id);

  // 1. Ưu tiên đọc dữ liệu hiện tại từ SQL Server 2019 (hoạt động cả trên Vercel EROFS)
  let currentEmp: CompanyEmployee | null = await getEmployeeByUsername(id);
  if (!currentEmp && localIdx >= 0) {
    currentEmp = store.employees[localIdx];
  }

  if (!currentEmp && isSupabaseConfigured) {
    try {
      const { data: sbEmp } = await supabase
        .from("company_employees")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (sbEmp) {
        currentEmp = sbEmp as unknown as CompanyEmployee;
      }
    } catch (err) {
      console.warn("Lỗi đọc nhân viên từ Supabase trước khi update:", err);
    }
  }

  if (!currentEmp) {
    return { data: null, error: "Không tìm thấy nhân viên cần sửa." };
  }

  const targetId = currentEmp.id || id;
  const cleanPassword =
    payload.password !== undefined && payload.password.trim() !== ""
      ? payload.password.trim()
      : currentEmp.password || "123456";

  const cleanUsername =
    payload.username !== undefined && payload.username.trim() !== ""
      ? payload.username.trim().toLowerCase()
      : currentEmp.username;

  // Kiểm tra trùng username / employee_code với nhân viên khác
  const liveEmployees = await getEmployees({ includeSuperAdmin: true });
  if (cleanUsername) {
    const dupU = liveEmployees.find(
      (e) => e.id !== targetId && e.username?.toLowerCase() === cleanUsername
    );
    if (dupU) {
      return { data: null, error: `Tên đăng nhập "${cleanUsername}" đã tồn tại ở nhân viên khác.` };
    }
  }
  const cleanCode = (payload.employee_code ?? currentEmp.employee_code ?? "").trim().toUpperCase();
  if (cleanCode) {
    const dupC = liveEmployees.find(
      (e) => e.id !== targetId && e.employee_code && e.employee_code.trim().toUpperCase() === cleanCode
    );
    if (dupC) {
      return { data: null, error: `Mã nhân viên "${cleanCode}" đã tồn tại ở nhân viên khác.` };
    }
  }

  const payloadRec = payload as unknown as Record<string, unknown>;
  const resolvedPhone =
    payload.phone !== undefined
      ? payload.phone
      : payload.phoneNumber !== undefined
      ? payload.phoneNumber
      : payloadRec.phone_number !== undefined
      ? (payloadRec.phone_number as string | null)
      : currentEmp.phone;
  const resolvedBankName =
    payload.bank_name !== undefined
      ? payload.bank_name
      : payload.bankName !== undefined
      ? payload.bankName
      : currentEmp.bank_name;
  const resolvedBankAcc =
    payload.bank_account_number !== undefined
      ? payload.bank_account_number
      : payload.bankAccountNumber !== undefined
      ? payload.bankAccountNumber
      : currentEmp.bank_account_number;
  const resolvedBankAccName =
    payload.bank_account_name !== undefined
      ? payload.bank_account_name
      : payload.bankAccountName !== undefined
      ? payload.bankAccountName
      : currentEmp.bank_account_name;
  const resolvedBirthDate =
    payload.birth_date !== undefined
      ? payload.birth_date
      : payload.birthDate !== undefined
      ? payload.birthDate
      : currentEmp.birth_date;
  const resolvedIdCard =
    payload.id_card !== undefined
      ? payload.id_card
      : payload.idCard !== undefined
      ? payload.idCard
      : currentEmp.id_card;
  const resolvedIdCardDate =
    payload.id_card_date !== undefined
      ? payload.id_card_date
      : payload.idCardDate !== undefined
      ? payload.idCardDate
      : currentEmp.id_card_date;
  const resolvedIdCardPlace =
    payload.id_card_place !== undefined
      ? payload.id_card_place
      : payload.idCardPlace !== undefined
      ? payload.idCardPlace
      : currentEmp.id_card_place;
  const resolvedJoinDate =
    payload.join_date !== undefined
      ? payload.join_date
      : payload.joinDate !== undefined
      ? payload.joinDate
      : currentEmp.join_date;
  const resolvedLeaveDate =
    payload.leave_date !== undefined
      ? payload.leave_date
      : payload.leaveDate !== undefined
      ? payload.leaveDate
      : currentEmp.leave_date;
  const resolvedAttCode =
    payload.attendance_code !== undefined
      ? payload.attendance_code
      : payload.attendanceCode !== undefined
      ? payload.attendanceCode
      : currentEmp.attendance_code;
  const resolvedTaxCode =
    payload.tax_code !== undefined
      ? payload.tax_code
      : payload.taxCode !== undefined
      ? payload.taxCode
      : currentEmp.tax_code;
  const resolvedDepCount =
    payload.dependents_count !== undefined
      ? Number(payload.dependents_count)
      : payload.dependentsCount !== undefined
      ? Number(payload.dependentsCount)
      : currentEmp.dependents_count ?? 0;
  const resolvedContractType =
    payload.contract_type !== undefined
      ? payload.contract_type
      : payload.contractType !== undefined
      ? payload.contractType
      : currentEmp.contract_type;
  const resolvedOtEligible =
    payload.is_overtime_eligible !== undefined
      ? Boolean(payload.is_overtime_eligible)
      : payload.isOvertimeEligible !== undefined
      ? Boolean(payload.isOvertimeEligible)
      : currentEmp.is_overtime_eligible !== false;
  const resolvedAvatar =
    payload.avatar_url !== undefined
      ? payload.avatar_url
      : payload.avatarUrl !== undefined
      ? payload.avatarUrl
      : currentEmp.avatar_url;
  const resolvedFaceData =
    payload.face_data !== undefined
      ? payload.face_data
      : currentEmp.face_data;
  const resolvedFaceEnrolledAt =
    payload.face_enrolled_at !== undefined
      ? payload.face_enrolled_at
      : currentEmp.face_enrolled_at;
  const resolvedFaceVerifiedAt =
    payload.face_verified_at !== undefined
      ? payload.face_verified_at
      : currentEmp.face_verified_at;

  const updated: CompanyEmployee = {
    ...currentEmp,
    ...payload,
    id: targetId,
    employee_code: cleanCode || currentEmp.employee_code,
    username: cleanUsername || currentEmp.username || (cleanCode ? cleanCode.toLowerCase() : "user"),
    password: cleanPassword,
    phone: resolvedPhone,
    phoneNumber: resolvedPhone,
    phone_number: resolvedPhone,
    bank_name: resolvedBankName,
    bankName: resolvedBankName,
    bank_account_number: resolvedBankAcc,
    bankAccountNumber: resolvedBankAcc,
    bank_account_name: resolvedBankAccName,
    bankAccountName: resolvedBankAccName,
    birth_date: resolvedBirthDate,
    birthDate: resolvedBirthDate,
    id_card: resolvedIdCard,
    idCard: resolvedIdCard,
    id_card_date: resolvedIdCardDate,
    idCardDate: resolvedIdCardDate,
    id_card_place: resolvedIdCardPlace,
    idCardPlace: resolvedIdCardPlace,
    join_date: resolvedJoinDate,
    joinDate: resolvedJoinDate,
    leave_date: resolvedLeaveDate,
    leaveDate: resolvedLeaveDate,
    attendance_code: resolvedAttCode,
    attendanceCode: resolvedAttCode,
    tax_code: resolvedTaxCode,
    taxCode: resolvedTaxCode,
    dependents_count: resolvedDepCount,
    dependentsCount: resolvedDepCount,
    contract_type: resolvedContractType,
    contractType: resolvedContractType,
    is_overtime_eligible: resolvedOtEligible,
    isOvertimeEligible: resolvedOtEligible,
    avatar_url: resolvedAvatar,
    avatarUrl: resolvedAvatar,
    face_data: resolvedFaceData,
    face_enrolled_at: resolvedFaceEnrolledAt,
    face_verified_at: resolvedFaceVerifiedAt,
    updated_at: new Date().toISOString(),
  } as CompanyEmployee;

  // 2. Ghi trực tiếp cập nhật nhân viên lên Microsoft SQL Server 2019 (Await bắt buộc)
  const {
    syncSingleEmployeeToSql,
    syncSingleDepartmentToSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleEmployeeToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể cập nhật thông tin nhân viên trên SQL Server." };
  }

  // 3. Cập nhật trên Supabase
  if (isSupabaseConfigured) {
    try {
      const sbPayload = sanitizeEmployeeForSupabase(updated);
      delete sbPayload.id;

      const { error: sbErr } = await supabase
        .from("company_employees")
        .update(sbPayload)
        .eq("id", targetId);

      if (sbErr) {
        console.error("Lỗi cập nhật company_employees trên Supabase:", sbErr);
        return { data: null, error: `Lỗi cập nhật Supabase: ${sbErr.message}` };
      }
    } catch (err: unknown) {
      console.error("Ngoại lệ khi update Supabase:", err);
      return { data: null, error: (err instanceof Error ? err.message : undefined) || "Lỗi cập nhật Supabase" };
    }
  }

  // 4. Cập nhật vào local cache
  if (localIdx >= 0) {
    store.employees[localIdx] = updated;
  } else {
    store.employees.unshift(updated);
  }

  // Đồng bộ tức thời sang toàn bộ đơn tạm ứng cục bộ nếu có
  if (store.advances && Array.isArray(store.advances)) {
    for (const adv of store.advances) {
      const matchId = adv.employee_id === updated.id;
      const matchCode = updated.employee_code && adv.employee_code && adv.employee_code.trim().toUpperCase() === updated.employee_code.trim().toUpperCase();
      if (matchId || matchCode) {
        if (updated.full_name) adv.employee_name = updated.full_name;
        if (updated.department) adv.department = updated.department;
        if (updated.position) adv.position = updated.position;
        if (updated.role) adv.role = updated.role;
        if (updated.employee_code) adv.employee_code = updated.employee_code;
        if (resolvedBankName) adv.bank_name = resolvedBankName;
        if (resolvedBankAcc) adv.bank_account_number = resolvedBankAcc;
        if (resolvedBankAccName) adv.bank_account_name = resolvedBankAccName;

        if (updated.base_salary && adv.accrued_days) {
          const accruedD = new Decimal(updated.base_salary).times(adv.accrued_days).dividedBy(26).round();
          adv.accrued_salary = accruedD.toNumber();
          adv.max_advance_limit = accruedD.times(0.7).round().toNumber();
        }
      }
    }
  }

  if (store.attendance && Array.isArray(store.attendance)) {
    for (const att of store.attendance) {
      const matchId = att.employee_id === updated.id;
      const matchCode = updated.employee_code && att.employee_code && att.employee_code.trim().toUpperCase() === updated.employee_code.trim().toUpperCase();
      if (matchId || matchCode) {
        if (updated.full_name) att.employee_name = updated.full_name;
        if (updated.department) att.department = updated.department;
        if (updated.position) att.position = updated.position;
        if (updated.role) att.role = updated.role;
        if (updated.employee_code) att.employee_code = updated.employee_code;
      }
    }
  }

  // QUY TẮC DUY NHẤT 1 TRƯỞNG PHÒNG: kiểm tra trên toàn bộ danh sách live (SQL + local)
  const isLeaderUpdate =
    updated.role === "DEPARTMENT_HEAD" ||
    Boolean(updated.position && /trưởng phòng|truong phong|tp kt|tp\./i.test(updated.position));

  const targetDept = updated.department || payload.department || currentEmp.department;

  if (isLeaderUpdate && targetDept) {
    const demotedEmployees: CompanyEmployee[] = [];
    for (const emp of liveEmployees) {
      const isSameDept = emp.department && emp.department.toLowerCase() === targetDept.toLowerCase();
      const isOtherEmp = emp.id !== updated.id && emp.employee_code !== updated.employee_code;

      if (isSameDept && isOtherEmp) {
        const wasLeader =
          String(emp.role || "").toUpperCase() === "DEPARTMENT_HEAD" ||
          /trưởng phòng|truong phong|tp kt|tp\./i.test(emp.position || "");

        if (wasLeader) {
          const demoted: CompanyEmployee = {
            ...emp,
            position: "Nhân viên",
            role: "EMPLOYEE",
            updated_at: new Date().toISOString(),
          };
          demotedEmployees.push(demoted);
          const lIdx = store.employees.findIndex((se) => se.id === demoted.id);
          if (lIdx >= 0) store.employees[lIdx] = demoted;
        }
      }
    }

    for (const demoted of demotedEmployees) {
      await syncSingleEmployeeToSql(demoted);
    }

    const liveDepts = await getCompanyDepartments();
    const matchedDept = liveDepts.find((d) => d.name.toLowerCase() === targetDept.toLowerCase());
    if (matchedDept) {
      await syncSingleDepartmentToSql({
        ...matchedDept,
        head_employee_id: updated.id,
        head_employee_name: updated.full_name,
      });
    }

    if (store.departments && Array.isArray(store.departments)) {
      const dIdx = store.departments.findIndex((d) => d.name.toLowerCase() === targetDept.toLowerCase());
      if (dIdx !== -1) {
        store.departments[dIdx] = {
          ...store.departments[dIdx],
          head_employee_id: updated.id,
          head_employee_name: updated.full_name,
        };
      }
    }
  }

  saveDataFile(store);

  return { data: updated, error: null };
}

export async function deleteEmployee(id: string): Promise<{ success: boolean; error: string | null }> {
  const store = ensureDataFile();
  const sqlEmp = await getEmployeeByUsername(id);
  const localEmp = store.employees.find((e) => e.id === id);
  const targetEmp = sqlEmp || localEmp;

  if (targetEmp && (targetEmp.username === "admin" || String(targetEmp.role || "").toUpperCase() === "SUPER_ADMIN" || targetEmp.employee_code === "ADMIN01")) {
    return { success: false, error: "Không thể xóa tài khoản Quản trị viên tối cao (admin)!" };
  }

  // 1. Xóa khỏi Microsoft SQL Server 2019 trước (Await bắt buộc)
  const { deleteEmployeeFromSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlDeleted = await deleteEmployeeFromSql(id);
  if (!sqlDeleted && isSqlServerConfigured()) {
    return { success: false, error: "Không thể xóa nhân viên khỏi cơ sở dữ liệu SQL Server." };
  }

  // 2. Xóa trên Supabase
  if (isSupabaseConfigured) {
    try {
      const { data: sbEmp } = await supabase
        .from("company_employees")
        .select("username, role")
        .eq("id", id)
        .maybeSingle();

      if (sbEmp && (sbEmp.username === "admin" || sbEmp.role === "SUPER_ADMIN")) {
        return { success: false, error: "Không thể xóa tài khoản Quản trị viên tối cao (admin)!" };
      }

      const { error: sbErr } = await supabase
        .from("company_employees")
        .delete()
        .eq("id", id);

      if (sbErr) {
        console.error("Lỗi xóa trên Supabase:", sbErr);
        return { success: false, error: `Lỗi xóa Supabase: ${sbErr.message}` };
      }
    } catch (err: unknown) {
      console.error("Ngoại lệ khi xóa trên Supabase:", err);
      return { success: false, error: (err instanceof Error ? err.message : undefined) || "Lỗi xóa Supabase" };
    }
  }

  // 3. Xóa khỏi local cache
  store.employees = store.employees.filter((e) => e.id !== id && e.username !== id && e.employee_code !== id);
  saveDataFile(store);

  return { success: true, error: null };
}

// ============================================================================
// 2. NHÓM HÀM CHẤM CÔNG (ATTENDANCE)
// ============================================================================

export async function getAttendanceRecords(filter?: {
  employeeId?: string;
  date?: string;
  month?: string; // YYYY-MM
}): Promise<AttendanceRecord[]> {
  // Chạy song song truy vấn nhan_vien và cham_cong để giảm độ trễ qua mạng/tunnel
  const sqlRecordsPromise = (async (): Promise<Record<string, unknown>[] | null> => {
    try {
      const pool = await getSqlPool();
      let query = `
        SELECT 
          c.*,
          e.full_name AS e_full_name,
          e.employee_code AS e_code,
          e.department AS e_department,
          e.position AS e_position,
          e.role AS e_role
        FROM cham_cong c
        LEFT JOIN nhan_vien e ON (c.employee_id = e.id OR c.employee_code = e.employee_code)
        WHERE 1=1
      `;
      const req = pool.request();
      if (filter?.employeeId) {
        req.input("empId", sql.NVarChar(100), filter.employeeId);
        query += " AND (c.employee_id = @empId OR c.employee_code = @empId)";
      }
      if (filter?.date) {
        req.input("fDate", sql.NVarChar(50), filter.date);
        query += " AND c.date = @fDate";
      }
      if (filter?.month) {
        req.input("fMonth", sql.NVarChar(50), `${filter.month}%`);
        query += " AND c.date LIKE @fMonth";
      }
      query += " ORDER BY c.date DESC, c.created_at DESC";

      const res = await req.query(query);
      return res.recordset ? (res.recordset as Record<string, unknown>[]) : null;
    } catch (err) {
      console.warn("Lỗi đọc cham_cong từ SQL Server, chuyển sang đọc local:", err);
      return null;
    }
  })();

  const [employees, sqlRows] = await Promise.all([getEmployees(), sqlRecordsPromise]);
  const empMap = new Map<string, CompanyEmployee>();
  employees.forEach((e) => {
    if (e.id) empMap.set(e.id, e);
    if (e.employee_code) {
      empMap.set(e.employee_code.trim(), e);
      empMap.set(e.employee_code.trim().toUpperCase(), e);
      empMap.set(e.employee_code.trim().toLowerCase(), e);
    }
    if (e.username) {
      empMap.set(e.username.toLowerCase(), e);
    }
  });

  if (sqlRows) {
    return sqlRows.map((r: Record<string, unknown>) => {
      const emp =
        empMap.get(String(r.employee_id || "")) ||
        (r.employee_code ? empMap.get(String(r.employee_code).trim().toUpperCase()) : undefined);
      return {
        id: String(r.id),
        employee_id: emp?.id || String(r.employee_id || ""),
        employee_code: emp?.employee_code || (r.e_code ? String(r.e_code) : "") || String(r.employee_code || ""),
        employee_name: emp?.full_name || (r.e_full_name ? String(r.e_full_name) : "") || String(r.employee_name || "Nhân viên"),
        department: emp?.department || (r.e_department ? String(r.e_department) : "") || String(r.department || ""),
        position: emp?.position || (r.e_position ? String(r.e_position) : "") || undefined,
        role: emp?.role || (r.e_role ? String(r.e_role) : "") || undefined,
        date: String(r.date || ""),
        check_in_time: r.check_in_time ? String(r.check_in_time) : null,
        check_out_time: r.check_out_time ? String(r.check_out_time) : null,
        status: (r.status as AttendanceRecord["status"]) || "on_time",
        work_hours: Number(r.work_hours) || 0,
        work_day: Number(r.work_day) || 0,
        ot_hours: Number(r.ot_hours) || 0,
        shift_code: String(r.shift_code || "HC"),
        leave_type: r.leave_type ? String(r.leave_type) : null,
        is_paid_leave: Boolean(r.is_paid_leave),
        late_minutes: Number(r.late_minutes) || 0,
        early_minutes: Number(r.early_minutes) || 0,
        note: r.note ? String(r.note) : undefined,
        created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
        updated_at: r.updated_at ? new Date(r.updated_at as string).toISOString() : new Date().toISOString(),
      };
    });
  }

  // 2. Fallback đọc dữ liệu local cache
  const store = ensureDataFile();
  let list = store.attendance;

  if (filter?.employeeId) {
    list = list.filter((r) => r.employee_id === filter.employeeId || r.employee_code === filter.employeeId);
  }
  if (filter?.date) {
    list = list.filter((r) => r.date === filter.date);
  }
  if (filter?.month) {
    list = list.filter((r) => r.date.startsWith(filter.month!));
  }

  return list
    .map((rec) => {
      const emp =
        empMap.get(rec.employee_id) ||
        (rec.employee_code ? empMap.get(rec.employee_code.trim().toUpperCase()) : undefined);
      return {
        ...rec,
        employee_id: emp?.id || rec.employee_id,
        employee_name: emp?.full_name || rec.employee_name || "Nhân viên",
        employee_code: emp?.employee_code || rec.employee_code || "",
        department: emp?.department || rec.department || "",
        position: emp?.position || rec.position || undefined,
        role: emp?.role || rec.role || undefined,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function checkIn(employeeId: string, note?: string): Promise<{ data: AttendanceRecord | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = await getEmployeeByUsername(employeeId);
  if (emp) {
    const roleUpper = String(emp.role || "").toUpperCase();
    if (roleUpper === "SUPER_ADMIN" || emp.username === "admin" || emp.employee_code === "ADMIN01") {
      return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng người lao động chấm công." };
    }
  }

  const resolvedEmpId = emp?.id || employeeId;
  const vnNow = getVnDateParts();
  const today = vnNow.dateStr;
  const nowTime = vnNow.timeStr;

  const todayRecords = await getAttendanceRecords({ employeeId: resolvedEmpId, date: today });
  const existingRecord = todayRecords.find((r) => r.check_in_time);
  if (existingRecord) {
    return {
      data: existingRecord,
      error: `Bạn đã chấm công vào lúc ${existingRecord.check_in_time} hôm nay rồi!`,
    };
  }

  const [h, m] = nowTime.split(":").map(Number);
  const isLate = h > 7 || (h === 7 && m > 45);
  const status = isLate ? "late" : "on_time";
  const nowVnIso = toVnIsoTimestamp(today, nowTime);

  const newRecord: AttendanceRecord = {
    id: `att-${resolvedEmpId}-${today}`,
    employee_id: resolvedEmpId,
    employee_code: emp?.employee_code || undefined,
    employee_name: emp?.full_name || undefined,
    department: emp?.department || undefined,
    date: today,
    check_in_time: nowTime,
    check_out_time: null,
    status,
    work_hours: 0,
    ot_hours: 0,
    note: note || (isLate ? "Đi muộn" : undefined),
    created_at: nowVnIso,
  };

  const { syncSingleAttendanceToSql, syncSinglePunchLogToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAttendanceToSql(newRecord);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể lưu dữ liệu chấm công vào SQL Server." };
  }

  // Đồng bộ 2 chiều sang nhat_ky_quet_the để calculateMonthlyAttendance không ghi đè mất
  const punchLog: RawPunchLog = {
    id: `raw-web-in-${resolvedEmpId}-${today}`,
    employee_id: resolvedEmpId,
    employee_code: emp?.employee_code || "NV",
    employee_name: emp?.full_name || "Nhân viên",
    department: emp?.department || "Văn phòng",
    date: today,
    time: nowTime,
    device: "Web Terminal",
    machine_status: "Vào",
    verify_type: "Web Check-in",
    source: "web",
    note: note || undefined,
    timestamp: nowVnIso,
    created_at: nowVnIso,
  };
  if (!store.raw_punch_logs) store.raw_punch_logs = [];
  store.raw_punch_logs = [punchLog, ...store.raw_punch_logs.filter((l) => l.id !== punchLog.id)];
  await syncSinglePunchLogToSql(punchLog);

  const existingIdx = store.attendance.findIndex((r) => r.employee_id === resolvedEmpId && r.date === today);
  if (existingIdx !== -1) {
    store.attendance[existingIdx] = { ...store.attendance[existingIdx], ...newRecord };
  } else {
    store.attendance.unshift(newRecord);
  }
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").upsert([newRecord], { onConflict: "employee_id,date" });
    } catch {}
  }

  return { data: newRecord, error: null };
}

export async function checkOut(employeeId: string, note?: string): Promise<{ data: AttendanceRecord | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = await getEmployeeByUsername(employeeId);
  if (emp) {
    const roleUpper = String(emp.role || "").toUpperCase();
    if (roleUpper === "SUPER_ADMIN" || emp.username === "admin" || emp.employee_code === "ADMIN01") {
      return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng người lao động chấm công." };
    }
  }

  const resolvedEmpId = emp?.id || employeeId;
  const vnNow = getVnDateParts();
  const today = vnNow.dateStr;
  const nowTime = vnNow.timeStr;

  const todayRecords = await getAttendanceRecords({ employeeId: resolvedEmpId, date: today });
  const existing = todayRecords.find((r) => r.check_in_time);

  if (!existing || !existing.check_in_time) {
    return { data: null, error: "Bạn chưa chấm công vào hôm nay, không thể chấm công ra!" };
  }

  let workHours = 8.0;
  let otHours = 0;

  try {
    const inParts = existing.check_in_time.split(":").map(Number);
    const outParts = nowTime.split(":").map(Number);
    const inMinutes = inParts[0] * 60 + inParts[1];
    const outMinutes = outParts[0] * 60 + outParts[1];

    let diff = outMinutes - inMinutes;
    if (diff < 0) diff += 24 * 60;
    if (diff > 300) diff -= 90;

    const calculatedHours = Math.max(0, Math.round((diff / 60) * 10) / 10);
    workHours = Math.min(8, calculatedHours);
    otHours = Math.max(0, Math.round((calculatedHours - 8) * 10) / 10);
  } catch {}

  const nowVnIso = toVnIsoTimestamp(today, nowTime);
  const updated: AttendanceRecord = {
    ...existing,
    check_out_time: nowTime,
    work_hours: workHours,
    ot_hours: otHours,
    note: note || existing.note,
    updated_at: nowVnIso,
  };

  const { syncSingleAttendanceToSql, syncSinglePunchLogToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAttendanceToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể cập nhật chấm công ra lên SQL Server." };
  }

  // Đồng bộ 2 chiều sang nhat_ky_quet_the
  const punchLogOut: RawPunchLog = {
    id: `raw-web-out-${resolvedEmpId}-${today}`,
    employee_id: resolvedEmpId,
    employee_code: emp?.employee_code || "NV",
    employee_name: emp?.full_name || "Nhân viên",
    department: emp?.department || "Văn phòng",
    date: today,
    time: nowTime,
    device: "Web Terminal",
    machine_status: "Ra",
    verify_type: "Web Check-out",
    source: "web",
    note: note || undefined,
    timestamp: nowVnIso,
    created_at: nowVnIso,
  };
  if (!store.raw_punch_logs) store.raw_punch_logs = [];
  store.raw_punch_logs = [punchLogOut, ...store.raw_punch_logs.filter((l) => l.id !== punchLogOut.id)];
  await syncSinglePunchLogToSql(punchLogOut);

  const recordIdx = store.attendance.findIndex((r) => r.id === existing.id || (r.employee_id === resolvedEmpId && r.date === today));
  if (recordIdx !== -1) store.attendance[recordIdx] = updated;
  else store.attendance.unshift(updated);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").upsert([updated], { onConflict: "employee_id,date" });
    } catch {}
  }

  return { data: updated, error: null };
}

export async function adminUpdateAttendance(id: string, payload: Partial<AttendanceRecord>): Promise<{ data: AttendanceRecord | null; error: string | null }> {
  const store = ensureDataFile();
  const idx = store.attendance.findIndex((r) => r.id === id);
  let existing: AttendanceRecord | null = idx !== -1 ? store.attendance[idx] : null;

  if (!existing) {
    try {
      const pool = await getSqlPool();
      const findReq = pool.request();
      findReq.input("id", sql.NVarChar(100), id);
      const findRes = await findReq.query("SELECT TOP 1 * FROM cham_cong WHERE id = @id");
      const r = findRes.recordset?.[0] as Record<string, unknown> | undefined;
      if (r) {
        existing = {
          id: String(r.id),
          employee_id: String(r.employee_id || ""),
          employee_code: r.employee_code ? String(r.employee_code) : undefined,
          employee_name: r.employee_name ? String(r.employee_name) : undefined,
          department: r.department ? String(r.department) : undefined,
          date: String(r.date || ""),
          check_in_time: r.check_in_time ? String(r.check_in_time) : null,
          check_out_time: r.check_out_time ? String(r.check_out_time) : null,
          status: (r.status as AttendanceRecord["status"]) || "on_time",
          work_hours: Number(r.work_hours) || 0,
          work_day: Number(r.work_day) || 0,
          ot_hours: Number(r.ot_hours) || 0,
          shift_code: r.shift_code ? String(r.shift_code) : "HC",
          leave_type: r.leave_type ? String(r.leave_type) : null,
          is_paid_leave: Boolean(r.is_paid_leave),
          late_minutes: Number(r.late_minutes) || 0,
          early_minutes: Number(r.early_minutes) || 0,
          note: r.note ? String(r.note) : undefined,
          created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
        };
      }
    } catch (sqlErr) {
      console.warn("Lỗi tra cứu cham_cong từ SQL Server:", sqlErr);
    }
  }

  if (!existing) {
    return { data: null, error: "Không tìm thấy bản ghi chấm công cần cập nhật" };
  }

  // Whitelist các trường cho phép Admin cập nhật (chống Mass Assignment)
  const sanitizedPayload: Partial<AttendanceRecord> = {};
  if (payload.check_in_time !== undefined) sanitizedPayload.check_in_time = payload.check_in_time;
  if (payload.check_out_time !== undefined) sanitizedPayload.check_out_time = payload.check_out_time;
  if (payload.status !== undefined) sanitizedPayload.status = payload.status;
  if (payload.work_hours !== undefined && Number(payload.work_hours) >= 0) sanitizedPayload.work_hours = Number(payload.work_hours);
  if (payload.work_day !== undefined && Number(payload.work_day) >= 0) sanitizedPayload.work_day = Number(payload.work_day);
  if (payload.ot_hours !== undefined && Number(payload.ot_hours) >= 0) sanitizedPayload.ot_hours = Number(payload.ot_hours);
  if (payload.shift_code !== undefined) sanitizedPayload.shift_code = payload.shift_code;
  if (payload.leave_type !== undefined) sanitizedPayload.leave_type = payload.leave_type;
  if (payload.is_paid_leave !== undefined) sanitizedPayload.is_paid_leave = Boolean(payload.is_paid_leave);
  if (payload.late_minutes !== undefined && Number(payload.late_minutes) >= 0) sanitizedPayload.late_minutes = Number(payload.late_minutes);
  if (payload.early_minutes !== undefined && Number(payload.early_minutes) >= 0) sanitizedPayload.early_minutes = Number(payload.early_minutes);
  if (payload.note !== undefined) sanitizedPayload.note = payload.note;

  const updated: AttendanceRecord = {
    ...existing,
    ...sanitizedPayload,
    id: existing.id,
    updated_at: new Date().toISOString(),
  };

  const { syncSingleAttendanceToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAttendanceToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể cập nhật bản ghi chấm công lên SQL Server." };
  }

  if (idx !== -1) store.attendance[idx] = updated;
  else store.attendance.unshift(updated);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").update(sanitizedPayload).eq("id", id);
    } catch {}
  }

  return { data: updated, error: null };
}

// ============================================================================
// 4. NGHIỆP VỤ PHÒNG BAN & CHỈ ĐỊNH TRƯỞNG PHÒNG
// ============================================================================
export async function getCompanyDepartments(): Promise<Department[]> {
  const store = ensureDataFile();
  let departments = store.departments || DEFAULT_DEPARTMENTS;

  // 1. Đọc trực tiếp từ CSDL SQL Server 2019 (bảng phong_ban)
  try {
    const pool = await getSqlPool();
    const res = await pool.request().query("SELECT * FROM phong_ban ORDER BY name ASC");
    if (res.recordset) {
      departments = res.recordset.map((row: Record<string, unknown>) => ({
        id: String(row.id),
        code: String(row.code || ""),
        name: String(row.name || ""),
        description: row.description ? String(row.description) : "",
        head_employee_id: row.head_employee_id ? String(row.head_employee_id) : undefined,
        head_employee_name: row.head_employee_name ? String(row.head_employee_name) : undefined,
        member_count: Number(row.member_count) || 0,
        total_salary: Number(row.total_salary) || 0,
      }));
    }
  } catch (err) {
    console.warn("Lỗi đọc phong_ban từ SQL Server, dùng dữ liệu dự phòng:", err);
  }

  const liveEmployees = await getEmployees({ includeSuperAdmin: false });

  // Tính số lượng nhân sự và tổng quỹ lương cho từng phòng ban từ danh sách nhân sự live
  return departments.map((dept) => {
    const members = liveEmployees.filter((e) => {
      const r = String(e.role || "").toUpperCase();
      return (
        e.department === dept.name &&
        e.status !== "locked" &&
        r !== "SUPER_ADMIN" &&
        e.username !== "admin"
      );
    });
    const totalSalary = members.reduce((sum, e) => sum + (e.base_salary || 0), 0);

    let headName = dept.head_employee_name;
    if (dept.head_employee_id) {
      const headEmp = liveEmployees.find((e) => e.id === dept.head_employee_id);
      if (headEmp) {
        headName = headEmp.full_name;
      }
    }

    return {
      ...dept,
      head_employee_name: headName || "Chưa chỉ định",
      member_count: members.length,
      total_salary: totalSalary,
    };
  });
}

export async function createDepartment(payload: {
  name: string;
  code?: string;
  description?: string;
}): Promise<{ data: Department | null; error: string | null }> {
  const name = (payload.name || "").trim();
  if (!name) {
    return { data: null, error: "Vui lòng nhập tên phòng ban." };
  }

  const liveDepts = await getCompanyDepartments();
  if (liveDepts.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
    return { data: null, error: `Phòng ban "${name}" đã tồn tại trong hệ thống.` };
  }

  let code = (payload.code || "").trim().toUpperCase();
  if (!code) {
    const cleanName = name
      .replace(/^Phòng\s+/i, "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "D")
      .replace(/[^a-zA-Z0-9\s]/g, "");
    const words = cleanName.split(/\s+/).filter(Boolean);
    const abbr = words.map((w) => w[0]?.toUpperCase() || "").join("");
    code = abbr.length >= 2 ? `PB-${abbr}` : `PB-${Date.now().toString().slice(-4)}`;
  }

  if (liveDepts.some((d) => d.code.toUpperCase() === code)) {
    code = `${code}-${Date.now().toString().slice(-3)}`;
  }

  const newDept: Department = {
    id: `dept-${Date.now()}`,
    code,
    name,
    description:
      payload.description?.trim() ||
      `Phụ trách quản trị và triển khai các nhiệm vụ chuyên môn của ${name}`,
    head_employee_id: undefined,
    head_employee_name: "Chưa chỉ định",
    member_count: 0,
    total_salary: 0,
  };

  const { syncSingleDepartmentToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleDepartmentToSql(newDept);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể lưu phòng ban mới vào cơ sở dữ liệu SQL Server." };
  }

  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];
  store.departments.push(newDept);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_departments").insert([newDept]);
    } catch {}
  }

  return { data: newDept, error: null };
}

export async function assignDepartmentHead(
  deptId: string,
  employeeId: string
): Promise<{ data: Department | null; error: string | null }> {
  const liveDepts = await getCompanyDepartments();
  const targetDept = liveDepts.find(
    (d) => d.id === deptId || d.code === deptId || d.name.toLowerCase() === deptId.toLowerCase()
  );

  if (!targetDept) {
    return { data: null, error: "Không tìm thấy phòng ban" };
  }

  const deptName = targetDept.name;
  const liveEmployees = await getEmployees({ includeSuperAdmin: true });
  const employee =
    liveEmployees.find(
      (e) =>
        e.id === employeeId ||
        (e.employee_code && e.employee_code.toLowerCase() === employeeId.toLowerCase()) ||
        e.full_name.toLowerCase() === employeeId.toLowerCase()
    ) || null;

  if (!employee) {
    return { data: null, error: "Không tìm thấy nhân viên được chỉ định" };
  }

  const roleUpper = String(employee.role || "").toUpperCase();
  if (roleUpper === "SUPER_ADMIN" || employee.username === "admin" || employee.employee_code === "ADMIN01") {
    return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thể được chỉ định làm trưởng phòng ban." };
  }

  // 1. QUY TẮC DUY NHẤT 1 TRƯỞNG PHÒNG: Hạ chức người tiền nhiệm trong cùng phòng
  const demotedEmployees: CompanyEmployee[] = [];
  for (const emp of liveEmployees) {
    const isSameDept = emp.department && emp.department.toLowerCase() === deptName.toLowerCase();
    const isOther = emp.id !== employee.id && emp.employee_code !== employee.employee_code;
    if (isSameDept && isOther) {
      const isOldHead =
        String(emp.role || "").toUpperCase() === "DEPARTMENT_HEAD" ||
        /trưởng phòng|truong phong|tp kt|tp\./i.test(emp.position || "");
      if (isOldHead) {
        demotedEmployees.push({
          ...emp,
          position: "Nhân viên",
          role: "EMPLOYEE",
          updated_at: new Date().toISOString(),
        });
      }
    }
  }

  // 2. Bổ nhiệm Trưởng phòng mới
  const headTitle = deptName.toLowerCase().startsWith("phòng") ? `Trưởng ${deptName}` : `Trưởng Phòng ${deptName}`;
  const promotedEmp: CompanyEmployee = {
    ...employee,
    position: headTitle,
    role: "DEPARTMENT_HEAD",
    department: deptName,
    updated_at: new Date().toISOString(),
  };

  const updatedDept: Department = {
    ...targetDept,
    head_employee_id: employee.id,
    head_employee_name: employee.full_name,
  };

  // 3. Đồng bộ lên SQL Server trước khi trả kết quả
  const {
    syncSingleDepartmentToSql,
    syncSingleEmployeeToSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");
  const deptOk = await syncSingleDepartmentToSql(updatedDept);
  const empOk = await syncSingleEmployeeToSql(promotedEmp);
  for (const demoted of demotedEmployees) {
    await syncSingleEmployeeToSql(demoted);
  }
  if ((!deptOk || !empOk) && isSqlServerConfigured()) {
    console.warn("[assignDepartmentHead] SQL Server không phản hồi, đồng bộ trực tiếp sang JSON fallback.");
  }

  // 4. Cập nhật local cache
  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];
  const deptIdx = store.departments.findIndex((d) => d.id === updatedDept.id || d.name.toLowerCase() === deptName.toLowerCase());
  if (deptIdx >= 0) store.departments[deptIdx] = updatedDept;
  else store.departments.push(updatedDept);

  for (const demoted of demotedEmployees) {
    const idx = store.employees.findIndex((e) => e.id === demoted.id);
    if (idx >= 0) store.employees[idx] = demoted;
  }
  const pIdx = store.employees.findIndex((e) => e.id === promotedEmp.id);
  if (pIdx >= 0) store.employees[pIdx] = promotedEmp;
  saveDataFile(store);

  return { data: updatedDept, error: null };
}

export async function updateDepartmentName(
  deptId: string,
  newName: string,
  updates?: { code?: string; description?: string }
): Promise<{ data: Department | null; error: string | null }> {
  const trimmedName = (newName || "").trim();
  if (!trimmedName) {
    return { data: null, error: "Vui lòng nhập tên mới cho phòng ban." };
  }

  const liveDepts = await getCompanyDepartments();
  const targetDept = liveDepts.find((d) => d.id === deptId || d.code === deptId);
  if (!targetDept) {
    return { data: null, error: "Không tìm thấy phòng ban." };
  }

  const oldName = targetDept.name;

  if (
    liveDepts.some(
      (d) => d.id !== targetDept.id && d.name.toLowerCase() === trimmedName.toLowerCase()
    )
  ) {
    return { data: null, error: `Phòng ban "${trimmedName}" đã tồn tại.` };
  }

  const nextCode = updates?.code !== undefined && updates.code.trim() ? updates.code.trim().toUpperCase() : targetDept.code;
  const nextDescription = updates?.description !== undefined ? updates.description.trim() : targetDept.description;

  const updatedDept: Department = {
    ...targetDept,
    name: trimmedName,
    code: nextCode,
    description: nextDescription,
  };

  const {
    syncSingleDepartmentToSql,
    cascadeDepartmentRenameInSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleDepartmentToSql(updatedDept);
  if (oldName.toLowerCase() !== trimmedName.toLowerCase()) {
    await cascadeDepartmentRenameInSql(oldName, trimmedName);
  }
  if (!sqlSaved && isSqlServerConfigured()) {
    console.warn("[updateDepartmentName] SQL Server không phản hồi, đồng bộ sang JSON fallback.");
  }

  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];
  const deptIdx = store.departments.findIndex((d) => d.id === targetDept.id || d.code === targetDept.code);
  if (deptIdx >= 0) {
    store.departments[deptIdx] = updatedDept;
  } else {
    store.departments.push(updatedDept);
  }
  store.employees = (store.employees || []).map((e) =>
    e.department === oldName ? { ...e, department: trimmedName, updated_at: new Date().toISOString() } : e
  );
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_departments").update({ name: trimmedName }).eq("id", targetDept.id);
      await supabase.from("company_employees").update({ department: trimmedName }).eq("department", oldName);
    } catch {}
  }

  return { data: updatedDept, error: null };
}

export async function deleteDepartment(
  deptId: string
): Promise<{ success: boolean; movedCount: number; error: string | null }> {
  const liveDepts = await getCompanyDepartments();
  const targetDept = liveDepts.find((d) => d.id === deptId || d.code === deptId);
  if (!targetDept) {
    return { success: false, movedCount: 0, error: "Không tìm thấy phòng ban." };
  }

  const oldName = targetDept.name;
  const liveEmployees = await getEmployees({ includeSuperAdmin: false });
  const movedCount = liveEmployees.filter((e) => e.department === oldName).length;

  const {
    deleteDepartmentFromSql,
    cascadeDepartmentDeleteInSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlDeleted = await deleteDepartmentFromSql(targetDept.id);
  if (movedCount > 0) {
    await cascadeDepartmentDeleteInSql(oldName);
  }
  if (!sqlDeleted && isSqlServerConfigured()) {
    console.warn("[deleteDepartment] SQL Server không phản hồi, đồng bộ xóa phòng ban sang JSON fallback.");
  }

  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];
  store.employees = (store.employees || []).map((e) =>
    e.department === oldName ? { ...e, department: "Chưa phân bổ", updated_at: new Date().toISOString() } : e
  );
  store.departments = store.departments.filter((d) => d.id !== targetDept.id && d.code !== targetDept.code);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_departments").delete().eq("id", targetDept.id);
      await supabase.from("company_employees").update({ department: "Chưa phân bổ" }).eq("department", oldName);
    } catch {}
  }

  return { success: true, movedCount, error: null };
}

export async function transferEmployeeDepartment(
  employeeId: string,
  targetDeptName: string
): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = await getEmployeeByUsername(employeeId);

  if (!emp) {
    return { data: null, error: "Không tìm thấy nhân viên." };
  }

  const roleUpper = String(emp.role || "").toUpperCase();
  if (roleUpper === "SUPER_ADMIN" || emp.username === "admin" || emp.employee_code === "ADMIN01") {
    return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng điều chuyển phòng ban lao động." };
  }
  const oldDeptName = emp.department;

  const updated: CompanyEmployee = {
    ...emp,
    department: targetDeptName,
    updated_at: new Date().toISOString(),
  };

  const {
    syncSingleEmployeeToSql,
    syncSingleDepartmentToSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");

  const sqlSaved = await syncSingleEmployeeToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    console.warn("[transferEmployeeDepartment] SQL Server không phản hồi, đồng bộ điều chuyển sang JSON fallback.");
  }

  // Gỡ chức vụ trưởng phòng của phòng cũ nếu nhân viên này đang là trưởng phòng của phòng cũ
  const liveDepts = await getCompanyDepartments();
  for (const d of liveDepts) {
    if (d.name === oldDeptName && d.head_employee_id === emp.id) {
      await syncSingleDepartmentToSql({
        ...d,
        head_employee_id: undefined,
        head_employee_name: "Chưa chỉ định",
      });
    }
  }

  if (store.departments) {
    store.departments = store.departments.map((d) =>
      d.name === oldDeptName && d.head_employee_id === emp.id
        ? { ...d, head_employee_id: undefined, head_employee_name: "Chưa chỉ định" }
        : d
    );
  }
  const empIdx = (store.employees || []).findIndex((e) => e.id === emp.id);
  if (empIdx >= 0) store.employees[empIdx] = updated;
  else store.employees.unshift(updated);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_employees").update({ department: targetDeptName }).eq("id", emp.id);
      await supabase.from("users").update({ department: targetDeptName }).eq("id", emp.id);
    } catch {}
  }

  return { data: updated, error: null };
}

export async function toggleEmployeeLock(
  employeeId: string
): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = await getEmployeeByUsername(employeeId);

  if (!emp) {
    return { data: null, error: "Không tìm thấy nhân viên." };
  }

  if (emp.id === "admin-system" || emp.username === "admin" || emp.employee_code === "ADMIN01" || String(emp.role || "").toUpperCase() === "SUPER_ADMIN") {
    return { data: null, error: "Không thể khóa tài khoản Quản trị viên hệ thống tối cao!" };
  }

  const newStatus = emp.status === "locked" ? "active" : "locked";
  const updated: CompanyEmployee = {
    ...emp,
    status: newStatus,
    updated_at: new Date().toISOString(),
  };

  const { syncSingleEmployeeToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleEmployeeToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể cập nhật trạng thái khóa tài khoản trên SQL Server." };
  }

  const empIdx = (store.employees || []).findIndex((e) => e.id === emp.id);
  if (empIdx >= 0) store.employees[empIdx] = updated;
  else store.employees.unshift(updated);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_employees").update({ status: newStatus }).eq("id", emp.id);
      await supabase.from("users").update({ status: newStatus }).eq("id", emp.id);
    } catch {}
  }

  return { data: updated, error: null };
}

// ============================================================================
// 5. NGHIỆP VỤ DUYỆT GIẢI TRÌNH QUÊN QUẸT THẺ
// ============================================================================
export async function getAttendanceAdjustments(): Promise<AttendanceAdjustmentRequest[]> {
  try {
    const pool = await getSqlPool();
    const { ensureAdjustmentsTableInSql } = await import("./dich-vu-dong-bo-sqlserver");
    await ensureAdjustmentsTableInSql(pool);
    const res = await pool.request().query("SELECT * FROM giai_trinh_cham_cong ORDER BY created_at DESC");
    if (res.recordset && res.recordset.length > 0) {
      return res.recordset.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        employee_id: String(r.employee_id || ""),
        employee_name: String(r.employee_name || ""),
        employee_code: String(r.employee_code || ""),
        department: String(r.department || ""),
        date: String(r.date || ""),
        reason_type: (r.reason_type as AttendanceAdjustmentRequest["reason_type"]) || "forgot_checkin",
        reason_detail: String(r.reason_detail || ""),
        check_in_proposed: String(r.check_in_proposed || ""),
        check_out_proposed: String(r.check_out_proposed || ""),
        status: (r.status as AttendanceAdjustmentRequest["status"]) || "pending",
        approved_by: r.approved_by ? String(r.approved_by) : undefined,
        reviewed_at: r.reviewed_at ? String(r.reviewed_at) : undefined,
        created_at: r.created_at ? new Date(r.created_at as string).toISOString() : new Date().toISOString(),
      }));
    }
  } catch (err) {
    console.warn("Lỗi đọc giai_trinh_cham_cong từ SQL Server:", err);
  }
  const store = ensureDataFile();
  return store.adjustments || DEFAULT_ADJUSTMENTS;
}

export async function updateAttendanceAdjustmentStatus(
  id: string,
  status: "approved" | "rejected",
  reviewer: string = "Admin"
): Promise<{ data: AttendanceAdjustmentRequest | null; error: string | null }> {
  const { syncSingleAttendanceToSql, syncSingleAdjustmentToSql, isSqlServerConfigured } = await import(
    "./dich-vu-dong-bo-sqlserver"
  );
  const store = ensureDataFile();
  if (!store.adjustments) store.adjustments = [...DEFAULT_ADJUSTMENTS];

  const allAdjustments = await getAttendanceAdjustments();
  const req = allAdjustments.find((a) => a.id === id) || store.adjustments.find((a) => a.id === id);
  if (!req) {
    return { data: null, error: "Không tìm thấy đơn giải trình chấm công" };
  }

  const updatedReq: AttendanceAdjustmentRequest = {
    ...req,
    status,
    approved_by: reviewer,
    reviewed_at: new Date().toISOString(),
  };

  const adjSqlOk = await syncSingleAdjustmentToSql(updatedReq);
  if (!adjSqlOk && isSqlServerConfigured()) {
    return { data: null, error: "Không thể lưu trạng thái giải trình chấm công vào SQL Server." };
  }

  const idx = store.adjustments.findIndex((a) => a.id === id);
  if (idx !== -1) {
    store.adjustments[idx] = updatedReq;
  } else {
    store.adjustments.unshift(updatedReq);
  }

  // Nếu duyệt thành công -> Đồng bộ 2 chiều sang cả cham_cong lẫn nhat_ky_quet_the (tránh tính lại tháng bị ghi đè mất)
  if (status === "approved") {
    const existingIdx = store.attendance.findIndex(
      (a) => a.employee_id === req.employee_id && a.date === req.date
    );

    const checkIn = req.check_in_proposed || "07:30:00";
    const checkOut = req.check_out_proposed || "17:00:00";
    const nowVn = toVnIsoTimestamp(req.date, checkIn);

    let approvedAtt: AttendanceRecord;
    if (existingIdx !== -1) {
      approvedAtt = {
        ...store.attendance[existingIdx],
        check_in_time: checkIn,
        check_out_time: checkOut,
        status: "on_time",
        work_hours: 8,
        work_day: 1.0,
        note: `Đã duyệt giải trình: ${req.reason_detail}`,
        updated_at: new Date().toISOString(),
      };
      store.attendance[existingIdx] = approvedAtt;
    } else {
      approvedAtt = {
        id: `att-${req.employee_id}-${req.date}`,
        employee_id: req.employee_id,
        employee_name: req.employee_name,
        employee_code: req.employee_code,
        department: req.department,
        date: req.date,
        check_in_time: checkIn,
        check_out_time: checkOut,
        status: "on_time",
        work_hours: 8,
        work_day: 1.0,
        ot_hours: 0,
        note: `Bổ sung theo giải trình đã duyệt: ${req.reason_detail}`,
        created_at: nowVn,
      };
      store.attendance.push(approvedAtt);
    }

    const attSqlOk = await syncSingleAttendanceToSql(approvedAtt);
    if (!attSqlOk && isSqlServerConfigured()) {
      return { data: null, error: "Không thể đồng bộ giờ chấm công đã duyệt vào SQL Server." };
    }

    const { syncSinglePunchLogToSql } = await import("./dich-vu-dong-bo-sqlserver");
    const punchIn: RawPunchLog = {
      id: `raw-adj-in-${req.employee_id}-${req.date}`,
      employee_id: req.employee_id,
      employee_code: req.employee_code || "NV",
      employee_name: req.employee_name || "Nhân viên",
      department: req.department || "Văn phòng",
      date: req.date,
      time: checkIn.length === 5 ? `${checkIn}:00` : checkIn,
      device: "Giải trình được duyệt",
      machine_status: "Vào",
      verify_type: "Giải trình bổ sung công",
      source: "manual",
      note: `Giải trình đã duyệt: ${req.reason_detail}`,
      timestamp: toVnIsoTimestamp(req.date, checkIn),
      created_at: new Date().toISOString(),
    };
    const punchOut: RawPunchLog = {
      ...punchIn,
      id: `raw-adj-out-${req.employee_id}-${req.date}`,
      time: checkOut.length === 5 ? `${checkOut}:00` : checkOut,
      machine_status: "Ra",
      timestamp: toVnIsoTimestamp(req.date, checkOut),
    };
    if (!store.raw_punch_logs) store.raw_punch_logs = [];
    store.raw_punch_logs = [
      punchOut,
      punchIn,
      ...store.raw_punch_logs.filter((l) => l.id !== punchIn.id && l.id !== punchOut.id),
    ];
    await Promise.all([syncSinglePunchLogToSql(punchIn), syncSinglePunchLogToSql(punchOut)]);
  }

  saveDataFile(store);
  return { data: updatedReq, error: null };
}

// ============================================================================
// 6. NGHIỆP VỤ DUYỆT TẠM ỨNG LƯƠNG (EWA)
// ============================================================================
function mapSqlAdvanceRow(row: Record<string, unknown>): SalaryAdvanceRequest {
  let parsedAudit: SalaryAdvanceRequest["audit_logs"] = undefined;
  if (typeof row.audit_logs === "string" && row.audit_logs.trim()) {
    try {
      const p = JSON.parse(row.audit_logs);
      if (Array.isArray(p)) parsedAudit = p;
    } catch {}
  }
  return {
    id: String(row.id),
    employee_id: String(row.employee_id || ""),
    employee_code: String(row.employee_code || ""),
    employee_name: String(row.employee_name || ""),
    department: String(row.department || ""),
    position: row.position ? String(row.position) : undefined,
    role: row.role ? String(row.role) : undefined,
    month: String(row.month || ""),
    accrued_days: Number(row.accrued_days) || 0,
    accrued_salary: Number(row.accrued_salary) || 0,
    max_advance_limit: Number(row.max_advance_limit) || 0,
    advance_amount: Number(row.advance_amount) || 0,
    approved_amount:
      row.approved_amount !== null && row.approved_amount !== undefined
        ? Number(row.approved_amount)
        : undefined,
    net_disbursed_amount:
      row.net_disbursed_amount !== null && row.net_disbursed_amount !== undefined
        ? Number(row.net_disbursed_amount)
        : undefined,
    fee_amount: Number(row.fee_amount) || 0,
    fee_payer: (row.fee_payer as SalaryAdvanceRequest["fee_payer"]) || "company",
    reason: String(row.reason || ""),
    status: (row.status as SalaryAdvanceRequest["status"]) || "pending",
    bank_name: row.bank_name ? String(row.bank_name) : undefined,
    bank_account_number: row.bank_account_number ? String(row.bank_account_number) : undefined,
    bank_account_name: row.bank_account_name ? String(row.bank_account_name) : undefined,
    payout_method: (row.payout_method as SalaryAdvanceRequest["payout_method"]) || "bank_transfer",
    recovery_period: (row.recovery_period as SalaryAdvanceRequest["recovery_period"]) || "current_month",
    approved_by: row.approved_by ? String(row.approved_by) : undefined,
    reviewed_at:
      row.reviewed_at instanceof Date
        ? row.reviewed_at.toISOString()
        : row.reviewed_at
        ? String(row.reviewed_at)
        : undefined,
    transaction_code: row.transaction_code ? String(row.transaction_code) : undefined,
    notes: row.notes ? String(row.notes) : undefined,
    audit_logs: parsedAudit,
    created_at: row.created_at
      ? new Date(row.created_at as string).toISOString()
      : new Date().toISOString(),
  };
}

export async function getSalaryAdvances(): Promise<SalaryAdvanceRequest[]> {
  const store = ensureDataFile();
  let allAdvances: SalaryAdvanceRequest[] = [];
  let loadedFromSql = false;

  // 1. Đọc song song tam_ung_luong và nhan_vien để giảm 1 round-trip qua tunnel
  const sqlAdvancesPromise = (async () => {
    try {
      const pool = await getSqlPool();
      const res = await pool.request().query("SELECT * FROM tam_ung_luong ORDER BY created_at DESC");
      if (res.recordset) {
        return res.recordset.map((row: Record<string, unknown>) => mapSqlAdvanceRow(row));
      }
    } catch (err) {
      console.warn("Lỗi đọc tam_ung_luong từ SQL Server, dùng dữ liệu dự phòng:", err);
    }
    return null;
  })();

  const [sqlAdvances, validEmployees] = await Promise.all([
    sqlAdvancesPromise,
    getEmployees({ includeSuperAdmin: true }),
  ]);

  if (sqlAdvances) {
    loadedFromSql = true;
    allAdvances = sqlAdvances;
  }

  // 2. Fallback chỉ khi SQL Server không khả dụng
  if (!loadedFromSql) {
    allAdvances = store.advances || DEFAULT_ADVANCES;
  }
  const validEmpIds = new Set(validEmployees.map((e) => e.id));
  const validEmpCodes = new Set(
    validEmployees.map((e) => (e.employee_code || "").trim().toUpperCase()).filter(Boolean)
  );

  // Map tra cứu nhanh hồ sơ nhân viên để đồng bộ tài khoản ngân hàng thời gian thực
  const empMap = new Map<string, CompanyEmployee>();
  for (const emp of validEmployees) {
    if (emp.id) empMap.set(emp.id, emp);
    if (emp.employee_code) empMap.set(emp.employee_code.trim().toUpperCase(), emp);
    if (emp.username) empMap.set(emp.username.trim().toLowerCase(), emp);
  }

  const filtered = allAdvances.filter((a) => {
    const name = (a.employee_name || "").toLowerCase().trim();
    if (
      name.includes("nguyễn văn a") ||
      name.includes("trần thị b") ||
      name.includes("lê văn c") ||
      name.includes("nguyen van a") ||
      name.includes("tran thi b") ||
      name.includes("le van c")
    ) {
      return false;
    }
    const empIdMatch = Boolean(a.employee_id && validEmpIds.has(a.employee_id));
    const empCodeMatch = Boolean(a.employee_code && validEmpCodes.has(a.employee_code.trim().toUpperCase()));
    return empIdMatch || empCodeMatch;
  });

  // Tự động đồng bộ toàn diện họ tên, phòng ban, chức vụ, vai trò, ngân hàng và hạn mức từ hồ sơ nhân viên mới nhất (Single Source of Truth)
  let hasSyncChanges = false;
  for (const adv of filtered) {
    const emp =
      empMap.get(adv.employee_id) ||
      (adv.employee_code ? empMap.get(adv.employee_code.trim().toUpperCase()) : undefined);

    if (emp) {
      if (emp.full_name && adv.employee_name !== emp.full_name) {
        adv.employee_name = emp.full_name;
        hasSyncChanges = true;
      }
      if (emp.department && adv.department !== emp.department) {
        adv.department = emp.department;
        hasSyncChanges = true;
      }
      if (emp.position && adv.position !== emp.position) {
        adv.position = emp.position;
        hasSyncChanges = true;
      }
      if (emp.role && adv.role !== emp.role) {
        adv.role = emp.role;
        hasSyncChanges = true;
      }
      if (emp.employee_code && adv.employee_code !== emp.employee_code) {
        adv.employee_code = emp.employee_code;
        hasSyncChanges = true;
      }
      if (emp.id && adv.employee_id !== emp.id) {
        adv.employee_id = emp.id;
        hasSyncChanges = true;
      }

      if (emp.base_salary && adv.accrued_days) {
        const accruedD = new Decimal(emp.base_salary).times(adv.accrued_days).dividedBy(26).round();
        const maxLimitD = accruedD.times(0.7).round();
        const accruedVal = accruedD.toNumber();
        const maxLimitVal = maxLimitD.toNumber();
        if (adv.accrued_salary !== accruedVal) {
          adv.accrued_salary = accruedVal;
          adv.max_advance_limit = maxLimitVal;
          hasSyncChanges = true;
        }
      }

      const empRecord = emp as unknown as Record<string, unknown>;
      const currentBankName =
        emp.bank_name ||
        emp.bankName ||
        (empRecord.bank_name as string) ||
        (empRecord.bankName as string);
      const currentBankAcc =
        emp.bank_account_number ||
        emp.bankAccountNumber ||
        (empRecord.bank_account_number as string) ||
        (empRecord.bankAccountNumber as string);
      const currentAccName =
        emp.bank_account_name ||
        emp.bankAccountName ||
        (empRecord.bank_account_name as string) ||
        (empRecord.bankAccountName as string);

      if (currentBankName && adv.bank_name !== currentBankName) {
        adv.bank_name = currentBankName;
        hasSyncChanges = true;
      }
      if (currentBankAcc && adv.bank_account_number !== currentBankAcc) {
        adv.bank_account_number = currentBankAcc;
        hasSyncChanges = true;
      }
      if (currentAccName && adv.bank_account_name !== currentAccName) {
        adv.bank_account_name = currentAccName;
        hasSyncChanges = true;
      }
    }
  }

  if (hasSyncChanges && !loadedFromSql && store.advances) {
    try {
      saveDataFile(store);
    } catch (saveErr) {
      console.warn("[getSalaryAdvances] Không thể lưu đồng bộ nền:", saveErr);
    }
  }

  return filtered;
}

export async function updateSalaryAdvanceStatus(
  id: string,
  status: "approved" | "disbursed" | "rejected",
  reviewer: string = "Admin"
): Promise<{
  data: SalaryAdvanceRequest | null;
  emailResult?: EmailSendResult;
  error: string | null;
}> {
  const store = ensureDataFile();
  if (!store.advances) store.advances = [];

  const idx = store.advances.findIndex((a) => a.id === id);
  let adv: SalaryAdvanceRequest | undefined = idx !== -1 ? store.advances[idx] : undefined;

  if (!adv) {
    const liveAdvs = await getSalaryAdvances();
    adv = liveAdvs.find((a) => a.id === id);
  }

  if (!adv) {
    return { data: null, error: "Không tìm thấy yêu cầu tạm ứng" };
  }

  const now = new Date().toISOString();
  const dateStr = (adv.created_at || now).slice(0, 10).replace(/-/g, "");
  const cleanEmpCode = (adv.employee_code || "NV").trim().toUpperCase();
  const txnCode = adv.transaction_code || `EWA-${dateStr}-${cleanEmpCode}`;

  let emailResult: EmailSendResult | undefined;

  if (status === "approved" || status === "disbursed") {
    try {
      const profile = await getUserProfile(adv.employee_id);
      const recipientEmail = profile?.email || `${adv.employee_code.toLowerCase()}@company.local`;
      const recipientName = profile?.full_name || adv.employee_name;
      const profileRecord = profile as unknown as Record<string, unknown>;
      const bankName = profile?.bankName || (profileRecord?.bank_name as string) || "Tài khoản nhận lương";
      const bankAccountNumber =
        profile?.bankAccountNumber || (profileRecord?.bank_account_number as string) || "Theo hồ sơ ngân sự";
      const bankAccountName =
        profile?.bankAccountName ||
        (profileRecord?.bank_account_name as string) ||
        adv.employee_name.toUpperCase();
      const emailNotifications =
        profile?.emailNotifications !== undefined ? profile.emailNotifications : true;

      emailResult = await sendPaymentDisbursementEmail({
        recipientEmail,
        recipientName,
        type: "ADVANCE",
        amount: adv.advance_amount,
        bankName,
        bankAccountNumber,
        bankAccountName,
        transactionCode: txnCode,
        period: `Tạm ứng lương Tháng ${adv.month.slice(5)}/${adv.month.slice(0, 4)}`,
        reviewerName: reviewer,
        disbursedAt: `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN")}`,
        reason: adv.reason,
        emailNotificationsEnabled: emailNotifications,
      });
    } catch (err) {
      console.error("[EmployeeService] Lỗi khi kích hoạt gửi email tạm ứng:", err);
    }
  }

  const updated: SalaryAdvanceRequest = {
    ...adv,
    status,
    approved_by: reviewer,
    reviewed_at: now,
    transaction_code: txnCode,
    disbursed_at: status === "disbursed" || status === "approved" ? now : adv.disbursed_at,
    email_sent: emailResult ? emailResult.success && !emailResult.skipped : adv.email_sent,
    email_status: emailResult?.skipped
      ? emailResult.reason
      : emailResult?.success
      ? "SENT"
      : emailResult
      ? "FAILED"
      : adv.email_status,
  };

  const { syncSingleAdvanceToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAdvanceToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, emailResult, error: "Không thể cập nhật đơn tạm ứng trên SQL Server." };
  }

  if (idx !== -1) store.advances[idx] = updated;
  else store.advances.unshift(updated);
  saveDataFile(store);

  return { data: updated, emailResult, error: null };
}
export async function createSalaryAdvance(params: {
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
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  payout_method?: "bank_transfer" | "cash";
  recovery_period?: "current_month" | "two_months";
  fee_amount?: number;
  fee_payer?: "company" | "employee";
  actor_name?: string;
  actor_role?: string;
}): Promise<{ data: SalaryAdvanceRequest | null; error: string | null }> {
  const store = ensureDataFile();
  if (!store.advances) store.advances = [...DEFAULT_ADVANCES];

  // Kiểm tra số lần tạm ứng trong tháng trên danh sách live SQL Server (tối đa 2 lần/tháng)
  const liveAdvances = await getSalaryAdvances();
  const currentMonthAdvances = liveAdvances.filter(
    (a) =>
      (a.employee_id === params.employee_id ||
        (a.employee_code && params.employee_code && a.employee_code.trim().toUpperCase() === params.employee_code.trim().toUpperCase())) &&
      a.month === params.month &&
      a.status !== "rejected"
  );
  if (currentMonthAdvances.length >= 2) {
    return {
      data: null,
      error: `Nhân viên ${params.employee_code} đã đạt giới hạn tối đa 2 lần tạm ứng trong kỳ lương tháng ${params.month}.`,
    };
  }

  const now = new Date().toISOString();
  const dateStr = now.slice(0, 10).replace(/-/g, "");
  const cleanEmpCode = (params.employee_code || "NV").trim().toUpperCase();
  const txnCode = `EWA-${dateStr}-${cleanEmpCode}`;
  const newId = `ewa-${Date.now()}`;
  const actorName = params.actor_name || params.employee_name;
  const actorRole = params.actor_role || "EMPLOYEE";

  const newAdvance: SalaryAdvanceRequest = {
    id: newId,
    transaction_code: txnCode,
    employee_id: params.employee_id,
    employee_name: params.employee_name,
    employee_code: cleanEmpCode,
    department: params.department || "Văn phòng",
    month: params.month,
    accrued_days: params.accrued_days || 0,
    accrued_salary: params.accrued_salary || 0,
    max_advance_limit: params.max_advance_limit || 0,
    advance_amount: params.advance_amount,
    approved_amount: params.advance_amount,
    reason: params.reason,
    status: "pending",
    payout_method: params.payout_method || "bank_transfer",
    bank_name: params.bank_name,
    bank_account_number: params.bank_account_number,
    bank_account_name: params.bank_account_name,
    recovery_period: params.recovery_period || "current_month",
    fee_amount: params.fee_amount || 0,
    fee_payer: params.fee_payer || "company",
    net_disbursed_amount: params.advance_amount,
    audit_logs: [
      {
        id: `log-${Date.now()}`,
        user_name: actorName,
        role: actorRole,
        action: "TẠO ĐƠN",
        new_value: `${params.advance_amount.toLocaleString("vi-VN")} đ`,
        timestamp: now,
        note: `Tạo yêu cầu tạm ứng mới với lý do: ${params.reason}`,
      },
    ],
    created_at: now,
  };

  const { syncSingleAdvanceToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAdvanceToSql(newAdvance);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể lưu yêu cầu tạm ứng vào cơ sở dữ liệu SQL Server." };
  }

  store.advances.unshift(newAdvance);
  saveDataFile(store);
  return { data: newAdvance, error: null };
}

export async function updateSalaryAdvanceFull(params: {
  id: string;
  status?: "pending" | "approved" | "disbursed" | "rejected";
  amount?: number;
  advance_amount?: number;
  approved_amount?: number;
  reason?: string;
  notes?: string;
  rejection_reason?: string;
  recovery_period?: "current_month" | "two_months";
  fee_amount?: number;
  fee_payer?: "company" | "employee";
  payout_method?: "bank_transfer" | "cash";
  bank_name?: string;
  bank_account_number?: string;
  bank_account_name?: string;
  reviewer_name: string;
  reviewer_role?: string;
  audit_note?: string;
}): Promise<{
  data: SalaryAdvanceRequest | null;
  emailResult?: EmailSendResult;
  error: string | null;
}> {
  const store = ensureDataFile();
  if (!store.advances) store.advances = [];

  const idx = store.advances.findIndex((a) => a.id === params.id);
  let adv: SalaryAdvanceRequest | undefined = idx !== -1 ? store.advances[idx] : undefined;

  if (!adv) {
    const liveAdvs = await getSalaryAdvances();
    adv = liveAdvs.find((a) => a.id === params.id);
  }

  if (!adv) {
    return { data: null, error: "Không tìm thấy yêu cầu tạm ứng" };
  }

  const now = new Date().toISOString();
  const auditLogs = adv.audit_logs ? [...adv.audit_logs] : [];

  const finalApprovedAmount =
    params.approved_amount !== undefined
      ? params.approved_amount
      : adv.approved_amount ?? adv.advance_amount;
  const feeAmount = params.fee_amount !== undefined ? params.fee_amount : adv.fee_amount ?? 0;
  const feePayer = params.fee_payer || adv.fee_payer || "company";

  let netDisbursed = finalApprovedAmount;
  if (feePayer === "employee" && feeAmount > 0) {
    netDisbursed = Math.max(0, finalApprovedAmount - feeAmount);
  }

  if (
    params.approved_amount !== undefined &&
    params.approved_amount !== (adv.approved_amount ?? adv.advance_amount)
  ) {
    const oldVal = (adv.approved_amount ?? adv.advance_amount).toLocaleString("vi-VN") + " đ";
    const newVal = params.approved_amount.toLocaleString("vi-VN") + " đ";
    auditLogs.push({
      id: `log-${Date.now()}-amount`,
      user_name: params.reviewer_name,
      role: params.reviewer_role || "ADMIN",
      action: "ĐIỀU CHỈNH SỐ TIỀN",
      old_value: oldVal,
      new_value: newVal,
      timestamp: now,
      note: params.audit_note || `Điều chỉnh số tiền từ ${oldVal} sang ${newVal}`,
    });
  }

  if (params.status && params.status !== adv.status) {
    auditLogs.push({
      id: `log-${Date.now()}-status`,
      user_name: params.reviewer_name,
      role: params.reviewer_role || "ADMIN",
      action: "ĐỔI TRẠNG THÁI",
      old_value: adv.status.toUpperCase(),
      new_value: params.status.toUpperCase(),
      timestamp: now,
      note: params.rejection_reason ? `Lý do từ chối: ${params.rejection_reason}` : undefined,
    });
  }

  if (params.recovery_period && params.recovery_period !== adv.recovery_period) {
    auditLogs.push({
      id: `log-${Date.now()}-recovery`,
      user_name: params.reviewer_name,
      role: params.reviewer_role || "ADMIN",
      action: "ĐỔI KỲ KHẤU TRỪ",
      old_value: adv.recovery_period === "two_months" ? "Chia 2 kỳ" : "Tháng hiện tại",
      new_value: params.recovery_period === "two_months" ? "Chia 2 kỳ" : "Tháng hiện tại",
      timestamp: now,
      note: params.recovery_period === "two_months" ? "Trừ 50% tháng này, 50% tháng tiếp theo" : "Trừ toàn bộ vào kỳ lương tháng này",
    });
  }

  const newStatus = params.status || adv.status;
  const dateStr = (adv.created_at || now).slice(0, 10).replace(/-/g, "");
  const cleanEmpCode = (adv.employee_code || "NV").trim().toUpperCase();
  const defaultTxnCode = `EWA-${dateStr}-${cleanEmpCode}`;
  const txnCode =
    adv.transaction_code ||
    (newStatus === "approved" || newStatus === "disbursed"
      ? defaultTxnCode
      : undefined);

  let emailResult: EmailSendResult | undefined;
  if ((newStatus === "approved" || newStatus === "disbursed") && adv.status !== newStatus) {
    try {
      const profile = await getUserProfile(adv.employee_id);
      const recipientEmail = profile?.email || `${adv.employee_code.toLowerCase()}@company.local`;
      const recipientName = profile?.full_name || adv.employee_name;
      const bankName =
        params.bank_name || adv.bank_name || profile?.bankName || "Tài khoản nhận lương";
      const bankAccountNumber =
        params.bank_account_number ||
        adv.bank_account_number ||
        profile?.bankAccountNumber ||
        "Theo hồ sơ";
      const bankAccountName =
        params.bank_account_name ||
        adv.bank_account_name ||
        profile?.bankAccountName ||
        adv.employee_name.toUpperCase();
      const emailNotifications =
        profile?.emailNotifications !== undefined ? profile.emailNotifications : true;

      emailResult = await sendPaymentDisbursementEmail({
        recipientEmail,
        recipientName,
        type: "ADVANCE",
        amount: netDisbursed,
        bankName,
        bankAccountNumber,
        bankAccountName,
        transactionCode: txnCode || "EWA-PENDING",
        period: `Tạm ứng lương Tháng ${adv.month.slice(5)}/${adv.month.slice(0, 4)}`,
        reviewerName: params.reviewer_name,
        disbursedAt: `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN")}`,
        reason: params.reason || adv.reason,
        emailNotificationsEnabled: emailNotifications,
      });
    } catch (err) {
      console.error("[EmployeeService] Lỗi gửi email tạm ứng:", err);
    }
  }

  const updated: SalaryAdvanceRequest = {
    ...adv,
    advance_amount:
      params.advance_amount !== undefined
        ? params.advance_amount
        : params.amount !== undefined
        ? params.amount
        : adv.advance_amount,
    status: newStatus,
    approved_amount: finalApprovedAmount,
    reason: params.reason !== undefined ? params.reason : adv.reason,
    notes: params.notes !== undefined ? params.notes : adv.notes,
    rejection_reason:
      params.rejection_reason !== undefined ? params.rejection_reason : adv.rejection_reason,
    recovery_period: params.recovery_period || adv.recovery_period || "current_month",
    fee_amount: feeAmount,
    fee_payer: feePayer,
    net_disbursed_amount: netDisbursed,
    payout_method: params.payout_method || adv.payout_method || "bank_transfer",
    bank_name: params.bank_name || adv.bank_name,
    bank_account_number: params.bank_account_number || adv.bank_account_number,
    bank_account_name: params.bank_account_name || adv.bank_account_name,
    approved_by: params.reviewer_name,
    reviewed_at: now,
    transaction_code: txnCode,
    disbursed_at: newStatus === "disbursed" ? now : adv.disbursed_at,
    audit_logs: auditLogs,
    email_sent: emailResult ? emailResult.success && !emailResult.skipped : adv.email_sent,
    email_status: emailResult?.skipped
      ? emailResult.reason
      : emailResult?.success
      ? "SENT"
      : emailResult
      ? "FAILED"
      : adv.email_status,
  };

  const { syncSingleAdvanceToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleAdvanceToSql(updated);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, emailResult, error: "Không thể lưu cập nhật đơn tạm ứng lên SQL Server." };
  }

  if (idx !== -1) store.advances[idx] = updated;
  else store.advances.unshift(updated);
  saveDataFile(store);
  return { data: updated, emailResult, error: null };
}

export async function deleteSalaryAdvance(id: string): Promise<{ success: boolean; error: string | null }> {
  const store = ensureDataFile();
  if (!store.advances) store.advances = [];
  const idx = store.advances.findIndex((a) => a.id === id);

  let foundInSql = false;
  try {
    const pool = await getSqlPool();
    const findReq = pool.request();
    findReq.input("id", sql.NVarChar(100), id);
    const findRes = await findReq.query("SELECT TOP 1 id FROM tam_ung_luong WHERE id = @id");
    foundInSql = Boolean(findRes.recordset?.[0]);
  } catch (sqlErr) {
    console.warn("Lỗi kiểm tra tam_ung_luong trước khi xóa:", sqlErr);
  }

  if (idx === -1 && !foundInSql) {
    return { success: false, error: "Không tìm thấy yêu cầu tạm ứng" };
  }

  const { deleteAdvanceFromSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlDeleted = await deleteAdvanceFromSql(id);
  if (!sqlDeleted && isSqlServerConfigured()) {
    return { success: false, error: "Không thể xóa đơn tạm ứng khỏi SQL Server." };
  }

  if (idx !== -1) {
    store.advances.splice(idx, 1);
    saveDataFile(store);
  }
  return { success: true, error: null };
}


/**
 * Duyệt chi trả lương tháng cho nhân viên kèm gửi Email thông báo tự động
 */
export async function disburseSalaryPayment(params: {
  employeeId: string;
  month: string;
  netSalary?: number;
  reviewer?: string;
  note?: string;
}): Promise<{
  success: boolean;
  transactionCode: string;
  emailResult?: EmailSendResult;
  employeeName: string;
  amount: number;
  error?: string;
}> {
  const profile = await getUserProfile(params.employeeId);
  if (!profile) {
    return {
      success: false,
      transactionCode: "",
      employeeName: "",
      amount: 0,
      error: "Không tìm thấy hồ sơ nhân viên trong hệ thống",
    };
  }

  const roleUpper = String(profile.role || "").toUpperCase();
  if (roleUpper === "SUPER_ADMIN" || profile.username === "admin") {
    return {
      success: false,
      transactionCode: "",
      employeeName: "",
      amount: 0,
      error: "Tài khoản Quản trị viên (Super Admin) không nằm trong danh sách tính lương & chi trả.",
    };
  }

  const txnCode = generateTransactionCode("SAL", profile.employee_code || profile.id);
  const reviewer = params.reviewer || "Kế toán trưởng";
  const profileRecord = profile as unknown as Record<string, unknown>;

  const {
    getLockedPayrollRecordForDisburse,
    markPayrollPaidDetailedInSql,
    isSqlServerConfigured,
  } = await import("./dich-vu-dong-bo-sqlserver");

  // Đối chiếu số tiền thực lĩnh đã chốt từ SQL Server trước khi giải ngân (không tin mù quáng số từ client)
  let amount = params.netSalary ?? 0;
  if (isSqlServerConfigured()) {
    const lockedRecord = await getLockedPayrollRecordForDisburse({
      employeeId: profile.id,
      employeeCode: profile.employee_code || undefined,
      month: params.month,
    });
    if (lockedRecord) {
      if (!lockedRecord.found) {
        return {
          success: false,
          transactionCode: "",
          employeeName: profile.full_name,
          amount: 0,
          error: `Chưa lưu/chốt bảng lương tháng ${params.month} của ${profile.full_name} trên SQL Server.`,
        };
      }
      if (lockedRecord.status === "PAID") {
        return {
          success: false,
          transactionCode: "",
          employeeName: profile.full_name,
          amount: lockedRecord.finalTakeHome ?? 0,
          error: `Bảng lương tháng ${params.month} của ${profile.full_name} đã được chi trả trước đó (PAID).`,
        };
      }
      if (lockedRecord.status !== "LOCKED") {
        return {
          success: false,
          transactionCode: "",
          employeeName: profile.full_name,
          amount: lockedRecord.finalTakeHome ?? 0,
          error: `Bảng lương của ${profile.full_name} đang ở trạng thái ${lockedRecord.status || "DRAFT"}. Cần Chốt & Khóa kỳ trước khi chi trả.`,
        };
      }
      if (typeof lockedRecord.finalTakeHome === "number") {
        amount = lockedRecord.finalTakeHome;
      }
    }
  }

  if (amount <= 0) {
    return {
      success: false,
      transactionCode: "",
      employeeName: profile.full_name,
      amount,
      error: `Số tiền thực lĩnh của ${profile.full_name} là ${amount.toLocaleString("vi-VN")} đ (<= 0đ), không thực hiện lệnh chuyển khoản.`,
    };
  }

  // Ghi nhận trạng thái PAID và mã giao dịch xuống SQL Server TRƯỚC khi gửi email xác nhận
  try {
    const paidRes = await markPayrollPaidDetailedInSql({
      employeeId: profile.id,
      employeeCode: profile.employee_code || undefined,
      month: params.month,
      transactionCode: txnCode,
      reviewer,
      note: params.note,
    });
    if (!paidRes.ok && isSqlServerConfigured()) {
      return {
        success: false,
        transactionCode: txnCode,
        employeeName: profile.full_name,
        amount,
        error: paidRes.error || "Không thể cập nhật trạng thái chi trả lương (PAID) vào SQL Server.",
      };
    }
  } catch (dbErr: unknown) {
    return {
      success: false,
      transactionCode: txnCode,
      employeeName: profile.full_name,
      amount,
      error: dbErr instanceof Error ? dbErr.message : "Lỗi SQL Server khi xác nhận chi trả lương.",
    };
  }

  const now = new Date();
  const disbursedAtVn = `${now.toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })} ${now.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`;

  let emailResult: EmailSendResult | undefined;
  try {
    emailResult = await sendPaymentDisbursementEmail({
      recipientEmail: profile.email,
      recipientName: profile.full_name,
      type: "SALARY",
      amount,
      bankName: profile.bankName || (profileRecord?.bank_name as string) || "Ngân hàng liên kết",
      bankAccountNumber:
        profile.bankAccountNumber || (profileRecord?.bank_account_number as string) || "Tài khoản nhận lương",
      bankAccountName:
        profile.bankAccountName ||
        (profileRecord?.bank_account_name as string) ||
        profile.full_name.toUpperCase(),
      transactionCode: txnCode,
      period: `Lương Tháng ${params.month.slice(5)}/${params.month.slice(0, 4)}`,
      reviewerName: reviewer,
      disbursedAt: disbursedAtVn,
      reason: params.note || "Chi trả tiền lương thực lĩnh qua tài khoản ngân hàng",
      emailNotificationsEnabled: profile.emailNotifications,
    });
  } catch (err: unknown) {
    console.error("[EmployeeService] Lỗi khi gửi email chi trả lương:", err);
  }

  return {
    success: true,
    transactionCode: txnCode,
    emailResult,
    employeeName: profile.full_name,
    amount,
  };
}

// ============================================================================
// 7. NGHIỆP VỤ THÔNG TIN CÁ NHÂN & CÀI ĐẶT THÔNG BÁO (USER PROFILE & NOTIFICATIONS)
// ============================================================================

/**
 * Chuẩn hóa tên chủ tài khoản ngân hàng thành in hoa không dấu:
 * "Nguyễn Thành Trung" -> "NGUYEN THANH TRUNG"
 */
export function normalizeBankAccountName(name?: string | null): string {
  if (!name) return "";
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "D")
    .replace(/[^a-zA-Z\s]/g, "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Lấy thông tin cá nhân và tài khoản thanh toán của một người dùng
 */
export async function getUserProfile(userIdOrUsername: string): Promise<UserProfile | null> {
  const identifier = (userIdOrUsername || "").trim();
  if (!identifier) return null;

  // 1. NGUỒN SỰ THẬT TỐI CAO: Tra cứu trực tiếp từ bảng nhan_vien trong SQL Server
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), identifier);
    req.input("lower", sql.NVarChar(100), identifier.toLowerCase());
    const res = await req.query(`
      SELECT TOP 1 * FROM nhan_vien 
      WHERE id = @id 
         OR LOWER(username) = @lower 
         OR LOWER(employee_code) = @lower 
         OR LOWER(email) = @lower
    `);
    if (res.recordset && res.recordset.length > 0) {
      const row = res.recordset[0] as Record<string, unknown>;
      const birthDateVal = (row.birth_date as string) || (row.birthDate as string) || null;
      const idCardVal = (row.id_card as string) || (row.idCard as string) || null;
      const phoneVal = (row.phone_number as string) || (row.phone as string) || null;
      const addressVal = (row.address as string) || null;
      const emailVal = (row.email as string) || "";
      const fullNameVal = (row.full_name as string) || (row.username as string) || identifier;
      const bankNameVal = (row.bank_name as string) || null;
      const bankAccNumVal = (row.bank_account_number as string) || null;
      const bankAccNameVal = (row.bank_account_name as string) || null;

      return {
        id: String(row.id || identifier),
        username: String(row.username || identifier),
        email: emailVal,
        full_name: fullNameVal,
        employee_code: String(row.employee_code || ""),
        role: String(row.role || "EMPLOYEE"),
        department: String(row.department || ""),
        position: String(row.position || ""),
        phoneNumber: phoneVal,
        phone_number: phoneVal,
        idCard: idCardVal,
        id_card: idCardVal,
        birthDate: birthDateVal,
        birth_date: birthDateVal,
        address: addressVal,
        bankName: bankNameVal,
        bank_name: bankNameVal,
        bankAccountNumber: bankAccNumVal,
        bank_account_number: bankAccNumVal,
        bankAccountName: bankAccNameVal,
        bank_account_name: bankAccNameVal,
        emailNotifications: row.email_notifications !== false,
        email_notifications: row.email_notifications !== false,
        smsNotifications: Boolean(row.sms_notifications),
        sms_notifications: Boolean(row.sms_notifications),
        face_data: (row.face_data as string) || null,
        face_enrolled_at: row.face_enrolled_at ? new Date(row.face_enrolled_at as string | number | Date).toISOString() : null,
        created_at: row.created_at ? new Date(row.created_at as string | number | Date).toISOString() : new Date().toISOString(),
        updated_at: row.updated_at ? new Date(row.updated_at as string | number | Date).toISOString() : undefined,
      };
    }
  } catch (sqlErr) {
    console.warn("[Profile] Lỗi đọc profile từ SQL Server:", sqlErr);
  }

  // 2. Thử lấy từ Supabase nếu có cấu hình
  if (isSupabaseConfigured) {
    try {
      // Tra cứu bảng public.users trước
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
      const userQuery = isUuid
        ? supabase.from("users").select("*").eq("id", identifier).maybeSingle()
        : supabase.from("users").select("*").or(`username.ilike.${identifier},email.ilike.${identifier}`).maybeSingle();

      const { data: u } = await userQuery;
      if (u) {
        return {
          id: u.id || identifier,
          username: u.username || u.email?.split("@")[0] || "user",
          email: u.email || "",
          full_name: u.full_name || u.username || "",
          employee_code: u.employee_code || "",
          role: u.role || "EMPLOYEE",
          department: u.department || "",
          position: u.position || "",
          phoneNumber: u.phone_number ?? u.phone ?? null,
          idCard: typeof (u as Record<string, unknown>).id_card === "string" ? ((u as Record<string, unknown>).id_card as string) : (typeof (u as Record<string, unknown>).idCard === "string" ? ((u as Record<string, unknown>).idCard as string) : null),
          id_card: typeof (u as Record<string, unknown>).id_card === "string" ? ((u as Record<string, unknown>).id_card as string) : (typeof (u as Record<string, unknown>).idCard === "string" ? ((u as Record<string, unknown>).idCard as string) : null),
          birthDate: typeof (u as Record<string, unknown>).birth_date === "string" ? ((u as Record<string, unknown>).birth_date as string) : (typeof (u as Record<string, unknown>).birthDate === "string" ? ((u as Record<string, unknown>).birthDate as string) : null),
          birth_date: typeof (u as Record<string, unknown>).birth_date === "string" ? ((u as Record<string, unknown>).birth_date as string) : (typeof (u as Record<string, unknown>).birthDate === "string" ? ((u as Record<string, unknown>).birthDate as string) : null),
          address: typeof (u as Record<string, unknown>).address === "string" ? ((u as Record<string, unknown>).address as string) : null,
          bankName: u.bank_name ?? null,
          bankAccountNumber: u.bank_account_number ?? null,
          bankAccountName: u.bank_account_name ?? null,
          emailNotifications: typeof u.email_notifications === "boolean" ? u.email_notifications : true,
          smsNotifications: typeof u.sms_notifications === "boolean" ? u.sms_notifications : false,
          phone_number: u.phone_number ?? u.phone ?? null,
          bank_name: u.bank_name ?? null,
          bank_account_number: u.bank_account_number ?? null,
          bank_account_name: u.bank_account_name ?? null,
          email_notifications: typeof u.email_notifications === "boolean" ? u.email_notifications : true,
          sms_notifications: typeof u.sms_notifications === "boolean" ? u.sms_notifications : false,
          face_data: typeof (u as Record<string, unknown>).face_data === "string" ? ((u as Record<string, unknown>).face_data as string) : null,
          face_enrolled_at: typeof (u as Record<string, unknown>).face_enrolled_at === "string" ? ((u as Record<string, unknown>).face_enrolled_at as string) : null,
          created_at: u.created_at || new Date().toISOString(),
          updated_at: u.updated_at,
        };
      }

      // Tra cứu bảng public.company_employees
      const empQuery = isUuid
        ? supabase.from("company_employees").select("*").eq("id", identifier).maybeSingle()
        : supabase.from("company_employees").select("*").or(`username.ilike.${identifier},email.ilike.${identifier}`).maybeSingle();

      const { data: emp } = await empQuery;
      if (emp) {
        return {
          id: emp.id || identifier,
          username: emp.username || identifier,
          email: emp.email || "",
          full_name: emp.full_name || emp.username || identifier,
          employee_code: emp.employee_code || "",
          role: emp.role || "EMPLOYEE",
          department: emp.department || "",
          position: emp.position || "",
          phoneNumber: emp.phone_number ?? emp.phone ?? null,
          idCard: typeof (emp as Record<string, unknown>).id_card === "string" ? ((emp as Record<string, unknown>).id_card as string) : (typeof (emp as Record<string, unknown>).idCard === "string" ? ((emp as Record<string, unknown>).idCard as string) : null),
          id_card: typeof (emp as Record<string, unknown>).id_card === "string" ? ((emp as Record<string, unknown>).id_card as string) : (typeof (emp as Record<string, unknown>).idCard === "string" ? ((emp as Record<string, unknown>).idCard as string) : null),
          birthDate: typeof (emp as Record<string, unknown>).birth_date === "string" ? ((emp as Record<string, unknown>).birth_date as string) : (typeof (emp as Record<string, unknown>).birthDate === "string" ? ((emp as Record<string, unknown>).birthDate as string) : null),
          birth_date: typeof (emp as Record<string, unknown>).birth_date === "string" ? ((emp as Record<string, unknown>).birth_date as string) : (typeof (emp as Record<string, unknown>).birthDate === "string" ? ((emp as Record<string, unknown>).birthDate as string) : null),
          address: typeof (emp as Record<string, unknown>).address === "string" ? ((emp as Record<string, unknown>).address as string) : null,
          bankName: emp.bank_name ?? null,
          bankAccountNumber: emp.bank_account_number ?? null,
          bankAccountName: emp.bank_account_name ?? null,
          emailNotifications: typeof emp.email_notifications === "boolean" ? emp.email_notifications : true,
          smsNotifications: typeof emp.sms_notifications === "boolean" ? emp.sms_notifications : false,
          phone_number: emp.phone_number ?? emp.phone ?? null,
          bank_name: emp.bank_name ?? null,
          bank_account_number: emp.bank_account_number ?? null,
          bank_account_name: emp.bank_account_name ?? null,
          email_notifications: typeof emp.email_notifications === "boolean" ? emp.email_notifications : true,
          sms_notifications: typeof emp.sms_notifications === "boolean" ? emp.sms_notifications : false,
          face_data: typeof (emp as Record<string, unknown>).face_data === "string" ? ((emp as Record<string, unknown>).face_data as string) : null,
          face_enrolled_at: typeof (emp as Record<string, unknown>).face_enrolled_at === "string" ? ((emp as Record<string, unknown>).face_enrolled_at as string) : null,
          created_at: emp.created_at || new Date().toISOString(),
          updated_at: emp.updated_at,
        };
      }
    } catch (err) {
      console.warn("[Profile] Lỗi truy vấn Supabase profile:", err);
    }
  }

  // 2. Fallback đọc từ file dữ liệu dự phòng company-data.json
  const store = ensureDataFile();
  const lower = identifier.toLowerCase();
  const localEmp = store.employees.find(
    (e) =>
      e.id === identifier ||
      e.username.toLowerCase() === lower ||
      (e.employee_code && e.employee_code.toLowerCase() === lower) ||
      (e.email && e.email.toLowerCase() === lower)
  );

  if (!localEmp) return null;

  return {
    id: localEmp.id,
    username: localEmp.username,
    email: localEmp.email || "",
    full_name: localEmp.full_name || localEmp.username,
    employee_code: localEmp.employee_code || "",
    role: localEmp.role || "EMPLOYEE",
    department: localEmp.department || "",
    position: localEmp.position || "",
    phoneNumber: localEmp.phone_number ?? localEmp.phoneNumber ?? localEmp.phone ?? null,
    idCard: localEmp.id_card ?? localEmp.idCard ?? null,
    id_card: localEmp.id_card ?? localEmp.idCard ?? null,
    birthDate: localEmp.birth_date ?? localEmp.birthDate ?? null,
    birth_date: localEmp.birth_date ?? localEmp.birthDate ?? null,
    address: localEmp.address ?? null,
    bankName: localEmp.bank_name ?? localEmp.bankName ?? null,
    bankAccountNumber: localEmp.bank_account_number ?? localEmp.bankAccountNumber ?? null,
    bankAccountName: localEmp.bank_account_name ?? localEmp.bankAccountName ?? null,
    emailNotifications: typeof localEmp.email_notifications === "boolean" ? localEmp.email_notifications : (typeof localEmp.emailNotifications === "boolean" ? localEmp.emailNotifications : true),
    smsNotifications: typeof localEmp.sms_notifications === "boolean" ? localEmp.sms_notifications : (typeof localEmp.smsNotifications === "boolean" ? localEmp.smsNotifications : false),
    phone_number: localEmp.phone_number ?? localEmp.phoneNumber ?? localEmp.phone ?? null,
    bank_name: localEmp.bank_name ?? localEmp.bankName ?? null,
    bank_account_number: localEmp.bank_account_number ?? localEmp.bankAccountNumber ?? null,
    bank_account_name: localEmp.bank_account_name ?? localEmp.bankAccountName ?? null,
    email_notifications: typeof localEmp.email_notifications === "boolean" ? localEmp.email_notifications : (typeof localEmp.emailNotifications === "boolean" ? localEmp.emailNotifications : true),
    sms_notifications: typeof localEmp.sms_notifications === "boolean" ? localEmp.sms_notifications : (typeof localEmp.smsNotifications === "boolean" ? localEmp.smsNotifications : false),
    face_data: localEmp.face_data ?? null,
    face_enrolled_at: localEmp.face_enrolled_at ?? null,
    created_at: localEmp.created_at,
    updated_at: localEmp.updated_at,
  };
}

/**
 * Cập nhật thông tin cá nhân và tài khoản thanh toán của chính người dùng
 */
export async function updateUserProfile(
  userIdOrUsername: string,
  payload: {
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
    oldPassword?: string | null;
    old_password?: string | null;
    password?: string | null;
    fullName?: string | null;
    full_name?: string | null;
    email?: string | null;
    birthDate?: string | null;
    birth_date?: string | null;
    address?: string | null;
    idCard?: string | null;
    id_card?: string | null;
  }
): Promise<{ data: UserProfile | null; error: string | null }> {
  const identifier = (userIdOrUsername || "").trim();
  if (!identifier) {
    return { data: null, error: "Thiếu định danh người dùng cần cập nhật." };
  }

  // Chuẩn hóa giá trị từ payload (hỗ trợ cả camelCase lẫn snake_case)
  const phoneNumberVal = payload.phoneNumber !== undefined
    ? (payload.phoneNumber ? String(payload.phoneNumber).trim() : null)
    : payload.phone_number !== undefined
    ? (payload.phone_number ? String(payload.phone_number).trim() : null)
    : undefined;

  const bankNameVal = payload.bankName !== undefined
    ? (payload.bankName ? String(payload.bankName).trim() : null)
    : payload.bank_name !== undefined
    ? (payload.bank_name ? String(payload.bank_name).trim() : null)
    : undefined;

  const bankAccNumVal = payload.bankAccountNumber !== undefined
    ? (payload.bankAccountNumber ? String(payload.bankAccountNumber).trim().replace(/\s+/g, "") : null)
    : payload.bank_account_number !== undefined
    ? (payload.bank_account_number ? String(payload.bank_account_number).trim().replace(/\s+/g, "") : null)
    : undefined;

  const rawAccName = payload.bankAccountName !== undefined
    ? payload.bankAccountName
    : payload.bank_account_name !== undefined
    ? payload.bank_account_name
    : undefined;
  
  const bankAccNameVal = rawAccName !== undefined
    ? (rawAccName ? normalizeBankAccountName(rawAccName) : null)
    : undefined;

  const emailNotifVal = typeof payload.emailNotifications === "boolean"
    ? payload.emailNotifications
    : typeof payload.email_notifications === "boolean"
    ? payload.email_notifications
    : undefined;

  const smsNotifVal = typeof payload.smsNotifications === "boolean"
    ? payload.smsNotifications
    : typeof payload.sms_notifications === "boolean"
    ? payload.sms_notifications
    : undefined;

  const passwordVal = payload.password !== undefined
    ? (payload.password ? String(payload.password).trim() : null)
    : undefined;

  const rawOldPassword = payload.oldPassword !== undefined ? payload.oldPassword : payload.old_password;
  const oldPasswordVal = rawOldPassword !== undefined && rawOldPassword !== null ? String(rawOldPassword).trim() : "";

  const fullNameVal = payload.fullName !== undefined
    ? (payload.fullName ? String(payload.fullName).trim() : null)
    : payload.full_name !== undefined
    ? (payload.full_name ? String(payload.full_name).trim() : null)
    : undefined;

  const emailVal = payload.email !== undefined
    ? (payload.email ? String(payload.email).trim() : null)
    : undefined;

  const birthDateVal = payload.birthDate !== undefined
    ? (payload.birthDate ? String(payload.birthDate).trim() : null)
    : payload.birth_date !== undefined
    ? (payload.birth_date ? String(payload.birth_date).trim() : null)
    : undefined;

  const addressVal = payload.address !== undefined
    ? (payload.address ? String(payload.address).trim() : null)
    : undefined;

  const idCardVal = payload.idCard !== undefined
    ? (payload.idCard ? String(payload.idCard).trim().replace(/\s+/g, "") : null)
    : payload.id_card !== undefined
    ? (payload.id_card ? String(payload.id_card).trim().replace(/\s+/g, "") : null)
    : undefined;

  const nowIso = new Date().toISOString();

  // 1. Tra cứu nhân viên hiện tại từ SQL Server TRƯỚC (hoạt động chuẩn cả trên Vercel EROFS)
  const store = ensureDataFile();
  const lower = identifier.toLowerCase();
  const sqlExistingEmp = await getEmployeeByUsername(identifier);
  const empIdx = store.employees.findIndex(
    (e) =>
      e.id === identifier ||
      e.username.toLowerCase() === lower ||
      (e.employee_code && e.employee_code.toLowerCase() === lower) ||
      (e.email && e.email.toLowerCase() === lower)
  );
  let existingEmp: CompanyEmployee | null = sqlExistingEmp || (empIdx !== -1 ? store.employees[empIdx] : null);

  // Kiểm tra xác thực mật khẩu cũ nếu người dùng yêu cầu đổi mật khẩu
  if (passwordVal !== undefined) {
    if (!passwordVal || passwordVal.length < 6) {
      return { data: null, error: "Mật khẩu mới phải có tối thiểu 6 ký tự." };
    }

    let currentPassword = existingEmp?.password;

    if (!currentPassword && isSupabaseConfigured) {
      try {
        const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);
        const query = supabase.from("company_employees").select("password, username, role");
        const { data: sbEmp } = isUuid
          ? await query.eq("id", identifier).maybeSingle()
          : await query.or(`username.ilike.${identifier},email.ilike.${identifier}`).maybeSingle();
        if (sbEmp?.password) {
          currentPassword = sbEmp.password;
        }
      } catch (err) {
        console.warn("[Profile] Lỗi kiểm tra mật khẩu hiện tại trên Supabase:", err);
      }
    }

    if (!currentPassword) {
      const isSuperAdmin = (existingEmp?.username === "admin" || lower === "admin" || existingEmp?.role === "SUPER_ADMIN");
      currentPassword = isSuperAdmin ? "Admin123" : "123456";
    }

    if (!oldPasswordVal) {
      return { data: null, error: "Vui lòng nhập mật khẩu hiện tại (mật khẩu cũ)." };
    }

    if (String(currentPassword).trim() !== oldPasswordVal) {
      return { data: null, error: "Mật khẩu hiện tại không chính xác. Vui lòng kiểm tra lại." };
    }
  }

  // Fallback nếu chưa tồn tại ở cả SQL Server lẫn local cache
  if (!existingEmp) {
    const isSuperAdmin = lower === "admin" || identifier === DEFAULT_EMPLOYEES[0].id;
    existingEmp = isSuperAdmin
      ? { ...DEFAULT_EMPLOYEES[0] }
      : {
          id: identifier,
          username: identifier,
          password: "password123",
          full_name: fullNameVal || identifier,
          employee_code: identifier.toUpperCase(),
          email: `${identifier}@company.local`,
          phone: null,
          role: "EMPLOYEE",
          department: "Phòng Kỹ Thuật",
          position: "Nhân viên",
          permissions: ["cham_cong", "xem_luong"],
          status: "active",
          created_at: nowIso,
        };
  }

  const updatedEmp: CompanyEmployee = {
    ...existingEmp,
    phone: phoneNumberVal !== undefined ? (phoneNumberVal || "") : existingEmp.phone,
    phoneNumber: phoneNumberVal !== undefined ? phoneNumberVal : existingEmp.phoneNumber,
    phone_number: phoneNumberVal !== undefined ? phoneNumberVal : existingEmp.phone_number,
    bankName: bankNameVal !== undefined ? bankNameVal : existingEmp.bankName,
    bank_name: bankNameVal !== undefined ? bankNameVal : existingEmp.bank_name,
    bankAccountNumber: bankAccNumVal !== undefined ? bankAccNumVal : existingEmp.bankAccountNumber,
    bank_account_number: bankAccNumVal !== undefined ? bankAccNumVal : existingEmp.bank_account_number,
    bankAccountName: bankAccNameVal !== undefined ? bankAccNameVal : existingEmp.bankAccountName,
    bank_account_name: bankAccNameVal !== undefined ? bankAccNameVal : existingEmp.bank_account_name,
    emailNotifications: emailNotifVal !== undefined ? emailNotifVal : existingEmp.emailNotifications,
    email_notifications: emailNotifVal !== undefined ? emailNotifVal : existingEmp.email_notifications,
    smsNotifications: smsNotifVal !== undefined ? smsNotifVal : existingEmp.smsNotifications,
    sms_notifications: smsNotifVal !== undefined ? smsNotifVal : existingEmp.sms_notifications,
    full_name: fullNameVal !== undefined ? (fullNameVal || existingEmp.full_name) : existingEmp.full_name,
    email: emailVal !== undefined ? (emailVal || existingEmp.email) : existingEmp.email,
    birthDate: birthDateVal !== undefined ? birthDateVal : existingEmp.birthDate,
    birth_date: birthDateVal !== undefined ? birthDateVal : existingEmp.birth_date,
    address: addressVal !== undefined ? addressVal : existingEmp.address,
    idCard: idCardVal !== undefined ? idCardVal : existingEmp.idCard,
    id_card: idCardVal !== undefined ? idCardVal : existingEmp.id_card,
    password: passwordVal !== undefined ? (passwordVal || existingEmp.password) : existingEmp.password,
    updated_at: nowIso,
  };

  // Đồng bộ ngay lập tức sang bảng nhan_vien của SQL Server (Single Source of Truth)
  const { syncSingleEmployeeToSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  const sqlSaved = await syncSingleEmployeeToSql(updatedEmp);
  if (!sqlSaved && isSqlServerConfigured()) {
    return { data: null, error: "Không thể cập nhật thông tin cá nhân lên SQL Server." };
  }

  if (empIdx !== -1) store.employees[empIdx] = updatedEmp;
  else store.employees.unshift(updatedEmp);

  if (store.advances && Array.isArray(store.advances) && (bankNameVal !== undefined || bankAccNumVal !== undefined || bankAccNameVal !== undefined)) {
    for (const adv of store.advances) {
      const matchId = adv.employee_id === updatedEmp.id || adv.employee_id === identifier;
      const matchCode = updatedEmp.employee_code && adv.employee_code && adv.employee_code.trim().toUpperCase() === updatedEmp.employee_code.trim().toUpperCase();
      const matchUsername = updatedEmp.username && adv.employee_code && adv.employee_code.trim().toUpperCase() === updatedEmp.username.trim().toUpperCase();
      if (matchId || matchCode || matchUsername) {
        if (bankNameVal !== undefined) adv.bank_name = bankNameVal || undefined;
        if (bankAccNumVal !== undefined) adv.bank_account_number = bankAccNumVal || undefined;
        if (bankAccNameVal !== undefined) adv.bank_account_name = bankAccNameVal || undefined;
      }
    }
  }

  saveDataFile(store);

  // 2. Cập nhật Supabase nếu có kết nối
  if (isSupabaseConfigured) {
    try {
      const updateData: Record<string, unknown> = { updated_at: nowIso };
      if (phoneNumberVal !== undefined) {
        updateData.phone_number = phoneNumberVal;
        updateData.phone = phoneNumberVal;
      }
      if (bankNameVal !== undefined) updateData.bank_name = bankNameVal;
      if (bankAccNumVal !== undefined) updateData.bank_account_number = bankAccNumVal;
      if (bankAccNameVal !== undefined) updateData.bank_account_name = bankAccNameVal;
      if (emailNotifVal !== undefined) updateData.email_notifications = emailNotifVal;
      if (smsNotifVal !== undefined) updateData.sms_notifications = smsNotifVal;
      if (fullNameVal !== undefined) updateData.full_name = fullNameVal;
      if (passwordVal !== undefined) updateData.password = passwordVal;
      if (emailVal !== undefined && emailVal) updateData.email = emailVal;
      if (birthDateVal !== undefined) updateData.birth_date = birthDateVal;
      if (addressVal !== undefined) updateData.address = addressVal;
      if (idCardVal !== undefined) updateData.id_card = idCardVal;

      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

      // A. Cập nhật bảng public.users
      if (isUuid) {
        await supabase.from("users").update(updateData).eq("id", identifier);
      } else {
        await supabase.from("users").update(updateData).or(`username.ilike.${identifier},email.ilike.${identifier}`);
      }

      // B. Cập nhật bảng public.company_employees
      if (isUuid) {
        await supabase.from("company_employees").update(updateData).eq("id", identifier);
      } else {
        await supabase.from("company_employees").update(updateData).or(`username.ilike.${identifier},email.ilike.${identifier}`);
      }
    } catch (sbErr) {
      console.warn("[Profile] Lỗi đồng bộ profile lên Supabase:", sbErr);
    }
  }

  // Lấy lại dữ liệu profile hoàn chỉnh sau khi cập nhật
  const refreshed = await getUserProfile(identifier);
  if (!refreshed) {
    return { data: null, error: "Không tìm thấy hồ sơ người dùng sau khi cập nhật." };
  }

  return { data: refreshed, error: null };
}

// ============================================================================
// 12. NHÓM HÀM QUẢN LÝ NGƯỜI PHỤ THUỘC (DEPENDENTS & NPT)
// ============================================================================
export async function getDependentsList(): Promise<DependentItem[]> {
  try {
    const pool = await getSqlPool();
    const res = await pool.request().query("SELECT * FROM nguoi_phu_thuoc ORDER BY created_at DESC");
    if (res.recordset) {
      return res.recordset.map((row: Record<string, unknown>) => ({
        id: String(row.id),
        employeeCode: (row.employee_code as string) || (row.employeeCode as string) || "",
        employeeName: (row.employee_name as string) || (row.employeeName as string) || "",
        department: (row.department as string) || "",
        dependentName: (row.dependent_name as string) || (row.full_name as string) || "",
        relationship: (row.relationship as DependentItem["relationship"]) || "Khác",
        idNumber: (row.id_card_number as string) || (row.idNumber as string) || "",
        taxCode: (row.tax_code as string) || (row.taxCode as string) || undefined,
        birthDate: (row.birth_date as string) || (row.date_of_birth as string) || (row.birthDate as string) || "2015-01-01",
        startDate: (row.start_date as string) || (row.startDate as string) || "2026-01-01",
        status: (row.status as DependentItem["status"]) || "ACTIVE",
        documentsStatus: (row.documents_status as DependentItem["documentsStatus"]) || "VERIFIED",
        notes: (row.notes as string) || undefined,
        attachedFileName: (row.attached_file_name as string) || undefined,
        attachedFileSize: (row.attached_file_size as string) || undefined,
      }));
    }
  } catch (err) {
    console.warn("Lỗi đọc nguoi_phu_thuoc từ SQL Server:", err);
  }

  const store = ensureDataFile();
  return store.dependents || DEFAULT_DEPENDENTS;
}

export async function getActiveDependentsCountForEmployee(employeeCode: string): Promise<number> {
  const list = await getDependentsList();
  const code = (employeeCode || "").trim().toUpperCase();
  return list.filter(
    (d) => d.employeeCode?.trim().toUpperCase() === code && d.status === "ACTIVE"
  ).length;
}

export async function saveDependentItem(item: DependentItem): Promise<DependentItem> {
  const { syncEmployeeDependentsCountInSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");

  // 1. Đồng bộ sang bảng nguoi_phu_thuoc trong SQL Server (bắt buộc thành công nếu SQL được cấu hình)
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), item.id);
    req.input("user_id", sql.NVarChar(100), item.employeeCode || null);
    req.input("employee_code", sql.NVarChar(50), item.employeeCode || null);
    req.input("employee_name", sql.NVarChar(255), item.employeeName || null);
    req.input("department", sql.NVarChar(100), item.department || null);
    req.input("dependent_name", sql.NVarChar(255), item.dependentName || null);
    req.input("relationship", sql.NVarChar(100), item.relationship || null);
    req.input("id_card_number", sql.NVarChar(100), item.idNumber || null);
    req.input("tax_code", sql.NVarChar(100), item.taxCode || null);
    req.input("birth_date", sql.NVarChar(50), item.birthDate || null);
    req.input("start_date", sql.NVarChar(50), item.startDate || null);
    req.input("status", sql.NVarChar(50), item.status || "ACTIVE");
    req.input("documents_status", sql.NVarChar(50), item.documentsStatus || "VERIFIED");
    req.input("notes", sql.NVarChar(sql.MAX), item.notes || null);
    req.input("attached_file_name", sql.NVarChar(255), item.attachedFileName || null);
    req.input("attached_file_size", sql.NVarChar(50), item.attachedFileSize || null);
    req.input("deduction_amount", sql.Decimal(18, 2), 4400000);

    await req.query(`
      MERGE INTO nguoi_phu_thuoc WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS source
      ON target.id = source.id
      WHEN MATCHED THEN
        UPDATE SET
          user_id = @user_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          department = @department,
          dependent_name = @dependent_name,
          full_name = @dependent_name,
          relationship = @relationship,
          id_card_number = @id_card_number,
          tax_code = @tax_code,
          birth_date = @birth_date,
          start_date = @start_date,
          status = @status,
          documents_status = @documents_status,
          notes = @notes,
          attached_file_name = @attached_file_name,
          attached_file_size = @attached_file_size,
          deduction_amount = @deduction_amount,
          updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (
          id, user_id, employee_code, employee_name, department, dependent_name, full_name,
          relationship, id_card_number, tax_code, birth_date, start_date,
          status, documents_status, notes, attached_file_name, attached_file_size,
          deduction_amount, created_at, updated_at
        ) VALUES (
          @id, @user_id, @employee_code, @employee_name, @department, @dependent_name, @dependent_name,
          @relationship, @id_card_number, @tax_code, @birth_date, @start_date,
          @status, @documents_status, @notes, @attached_file_name, @attached_file_size,
          @deduction_amount, GETDATE(), GETDATE()
        );
    `);
  } catch (err) {
    console.warn("Lỗi lưu nguoi_phu_thuoc sang SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể lưu người phụ thuộc vào SQL Server.");
    }
  }

  // 2. Cập nhật local cache và số lượng NPT trên nhan_vien SQL Server
  const store = ensureDataFile();
  if (!store.dependents) store.dependents = [];
  const idx = store.dependents.findIndex((d) => d.id === item.id);
  if (idx >= 0) store.dependents[idx] = item;
  else store.dependents.unshift(item);

  const code = item.employeeCode?.trim().toUpperCase();
  const activeCount = code ? await getActiveDependentsCountForEmployee(code) : 0;
  if (code) {
    await syncEmployeeDependentsCountInSql(code, activeCount);
  }
  store.employees = store.employees.map((e) =>
    e.employee_code?.trim().toUpperCase() === code
      ? { ...e, dependentsCount: activeCount, dependents_count: activeCount }
      : e
  );
  saveDataFile(store);

  return item;
}

export async function deleteDependentItem(id: string): Promise<boolean> {
  const store = ensureDataFile();
  const { syncEmployeeDependentsCountInSql, isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");

  const localTarget = (store.dependents || []).find((d) => d.id === id);
  let targetEmpCode = localTarget?.employeeCode?.trim().toUpperCase() || "";
  let sqlDeleted = false;

  try {
    const pool = await getSqlPool();
    if (!targetEmpCode) {
      const findReq = pool.request();
      findReq.input("id", sql.NVarChar(100), id);
      const findRes = await findReq.query("SELECT TOP 1 employee_code FROM nguoi_phu_thuoc WHERE id = @id");
      if (findRes.recordset?.[0]?.employee_code) {
        targetEmpCode = String(findRes.recordset[0].employee_code).trim().toUpperCase();
      }
    }
    const delReq = pool.request();
    delReq.input("id", sql.NVarChar(100), id);
    const delRes = await delReq.query("DELETE FROM nguoi_phu_thuoc WHERE id = @id");
    sqlDeleted = (delRes.rowsAffected?.[0] ?? 0) > 0;
  } catch (err) {
    console.warn("Lỗi xóa nguoi_phu_thuoc khỏi SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể xóa người phụ thuộc khỏi SQL Server.");
    }
  }

  let localDeleted = false;
  if (Array.isArray(store.dependents)) {
    const before = store.dependents.length;
    store.dependents = store.dependents.filter((d) => d.id !== id);
    localDeleted = store.dependents.length < before;
  }

  if (targetEmpCode) {
    const activeCount = await getActiveDependentsCountForEmployee(targetEmpCode);
    await syncEmployeeDependentsCountInSql(targetEmpCode, activeCount);
    store.employees = store.employees.map((e) =>
      e.employee_code?.trim().toUpperCase() === targetEmpCode
        ? { ...e, dependentsCount: activeCount, dependents_count: activeCount }
        : e
    );
  }
  saveDataFile(store);

  return sqlDeleted || localDeleted;
}




// ============================================================================
// NGHIỆP VỤ CA LÀM VIỆC & LỊCH TRÌNH DOANH NGHIỆP (SHIFTS & SCHEDULES)
function parseHhMmToMinsLocal(val?: string | null): number | null {
  if (!val) return null;
  const parts = String(val).trim().split(":");
  if (parts.length < 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function formatMinsToHhMmSsLocal(mins: number): string {
  const norm = ((mins % 1440) + 1440) % 1440;
  const hh = String(Math.floor(norm / 60)).padStart(2, "0");
  const mm = String(norm % 60).padStart(2, "0");
  return `${hh}:${mm}:00`;
}

function normalizeLoadedShift(shift: ErpShift): ErpShift {
  const codeUpper = (shift.code || "").trim().toUpperCase();
  const s1 = shift.firstHalfStart || "07:30:00";
  let e1 = shift.firstHalfEnd || "11:30:00";
  let s2 = shift.secondHalfStart || "13:00:00";
  const e2 = shift.secondHalfEnd || "17:00:00";
  let m1 = shift.firstHalfMinutes ?? 240;
  let m2 = shift.secondHalfMinutes ?? 240;

  const s1M = parseHhMmToMinsLocal(s1);
  const e1M = parseHhMmToMinsLocal(e1);
  const s2M = parseHhMmToMinsLocal(s2);
  const e2M = parseHhMmToMinsLocal(e2);

  // Sửa ca ban ngày bị lỗi mốc giữa "00:00:00" gây tính 28.0h (VD: C2 13:00->00:00 | 00:00->17:00)
  if (
    s1M !== null &&
    e2M !== null &&
    e2M > s1M &&
    (e1M === 0 || s2M === 0 || (e1M !== null && e1M < s1M) || (s2M !== null && s2M > e2M))
  ) {
    const midM = Math.round((s1M + e2M) / 2);
    e1 = formatMinsToHhMmSsLocal(midM);
    s2 = formatMinsToHhMmSsLocal(midM);
    m1 = midM - s1M;
    m2 = e2M - midM;
  } else if (s1M !== null && e1M !== null && s2M !== null && e2M !== null) {
    const d1 = e1M >= s1M ? e1M - s1M : e1M + 1440 - s1M;
    const d2 = e2M >= s2M ? e2M - s2M : e2M + 1440 - s2M;
    if (d1 > 0 && d1 <= 720) m1 = d1;
    if (d2 > 0 && d2 <= 720) m2 = d2;
  }

  const totalHours = Number(((m1 + m2) / 60).toFixed(1));
  const isHalfDay = m1 + m2 > 0 && m1 + m2 <= 300;
  const fixedWorkHours = totalHours > 0 ? totalHours : shift.workHours || 8;
  const fixedWorkCoeff =
    isHalfDay && (!shift.workCoefficient || shift.workCoefficient === 1) && (!shift.workType || shift.workType.includes("Ngày"))
      ? 0.5
      : shift.workCoefficient || 1;
  const fixedWorkType =
    isHalfDay && (!shift.workType || shift.workType.includes("100%") || shift.workType === "Ngày làm việc")
      ? "Ca nửa ngày (0.5 công)"
      : shift.workType;
  const fixedShiftType =
    codeUpper === "CD"
      ? "Ca đêm (+30% BLLĐ)"
      : codeUpper === "C3" && (shift.shiftType === "Ca bán thời gian (Part-time)" || !shift.shiftType)
      ? "Ca tối"
      : shift.shiftType;

  return {
    ...shift,
    firstHalfStart: s1,
    firstHalfEnd: e1,
    firstHalfMinutes: m1,
    secondHalfStart: s2,
    secondHalfEnd: e2,
    secondHalfMinutes: m2,
    shiftType: fixedShiftType,
    workHours: fixedWorkHours,
    workCoefficient: fixedWorkCoeff,
    workType: fixedWorkType,
  };
}

// ============================================================================
export async function getCompanyShifts(): Promise<ErpShift[]> {
  try {
    const pool = await getSqlPool();
    const { ensureAttendanceSchemaInSql } = await import("./dich-vu-dong-bo-sqlserver");
    await ensureAttendanceSchemaInSql(pool);

    const res = await pool.request().query("SELECT * FROM ca_lam_viec ORDER BY code ASC");
    if (res.recordset && res.recordset.length > 0) {
      return res.recordset.map((r) =>
        normalizeLoadedShift({
          id: r.id || r.code,
          code: r.code,
          name: r.name || "",
          category: (r.category as "WORK" | "LEAVE") || "WORK",
          shiftType: r.shift_type || "Sáng - Chiều",
          inOutStatus: r.in_out_status || "Vào - Ra",
          workType: r.work_type || "Ngày làm việc",
          pairingMode: r.pairing_mode || "Tự động nhận diện",
          firstHalfStart: r.first_half_start || "07:30",
          firstHalfEnd: r.first_half_end || "11:30",
          firstHalfMinutes: r.first_half_minutes ?? 240,
          secondHalfStart: r.second_half_start || "13:00",
          secondHalfEnd: r.second_half_end || "17:00",
          secondHalfMinutes: r.second_half_minutes ?? 240,
          otStartTimeBeforeShift: r.ot_start_time_before_shift || r.first_half_start || "07:30",
          otStartTimeAfterShift: r.ot_start_time_after_shift || "17:00",
          detectStart: r.detect_start || "06:00",
          detectEnd: r.detect_end || "19:00",
          allowLateMinutes: r.allow_late_minutes ?? 15,
          allowEarlyMinutes: r.allow_early_minutes ?? 15,
          attendanceUnitMinutes: r.attendance_unit_minutes ?? 30,
          otUnitMinutes: r.ot_unit_minutes ?? 30,
          breakTotalMinutes: r.break_total_minutes ?? 60,
          minOtBeforeShift: r.min_ot_before_shift ?? 60,
          minOtAfterShift: r.min_ot_after_shift ?? 30,
          addBreakToWorkTime: Boolean(r.add_break_to_work_time),
          singlePunchCounted:
            r.single_punch_counted !== undefined && r.single_punch_counted !== null
              ? Boolean(r.single_punch_counted)
              : false,
          compensateOtToWorkTime: Boolean(r.compensate_ot_to_work_time),
          allowOutNoDeduction: Boolean(r.allow_out_no_deduction),
          isActive: r.is_active !== false,
          workHours: r.work_hours ?? 8,
          workCoefficient: r.work_coefficient ? Number(r.work_coefficient) : 1,
        })
      );
    }
  } catch (err) {
    console.warn("SQL getCompanyShifts fallback to JSON:", err);
  }
  const store = ensureDataFile();
  return (store.shifts || DEFAULT_ERP_SHIFTS).map(normalizeLoadedShift);
}

export async function saveCompanyShifts(shifts: ErpShift[]): Promise<ErpShift[]> {
  const store = ensureDataFile();
  store.shifts = shifts;
  saveDataFile(store);

  const { isSqlServerConfigured, ensureAttendanceSchemaInSql } = await import("./dich-vu-dong-bo-sqlserver");
  let tx: sql.Transaction | null = null;
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    tx = new sql.Transaction(pool);
    await tx.begin();

    if (shifts.length === 0) {
      await new sql.Request(tx).query("DELETE FROM ca_lam_viec");
    } else {
      const delReq = new sql.Request(tx);
      const idParams: string[] = [];
      const codeParams: string[] = [];
      shifts.forEach((s, idx) => {
        const idKey = `keepId${idx}`;
        const codeKey = `keepCode${idx}`;
        delReq.input(idKey, sql.NVarChar(100), s.id || s.code);
        delReq.input(codeKey, sql.NVarChar(50), s.code);
        idParams.push(`@${idKey}`);
        codeParams.push(`@${codeKey}`);
      });
      await delReq.query(
        `DELETE FROM ca_lam_viec WHERE id NOT IN (${idParams.join(", ")}) AND code NOT IN (${codeParams.join(", ")})`
      );
    }

    for (const s of shifts) {
      const req = new sql.Request(tx);
      req.input("id", sql.NVarChar(100), s.id || s.code);
      req.input("code", sql.NVarChar(50), s.code);
      req.input("name", sql.NVarChar(255), s.name || "");
      req.input("category", sql.NVarChar(50), s.category || "WORK");
      req.input("shift_type", sql.NVarChar(100), s.shiftType || "Sáng - Chiều");
      req.input("in_out_status", sql.NVarChar(100), s.inOutStatus || "Vào - Ra");
      req.input("work_type", sql.NVarChar(100), s.workType || "Ngày làm việc");
      req.input("pairing_mode", sql.NVarChar(100), s.pairingMode || "Tự động nhận diện");
      req.input("first_half_start", sql.NVarChar(20), s.firstHalfStart || "07:30");
      req.input("first_half_end", sql.NVarChar(20), s.firstHalfEnd || "11:30");
      req.input("first_half_minutes", sql.Int, s.firstHalfMinutes ?? 240);
      req.input("second_half_start", sql.NVarChar(20), s.secondHalfStart || "13:00");
      req.input("second_half_end", sql.NVarChar(20), s.secondHalfEnd || "17:00");
      req.input("second_half_minutes", sql.Int, s.secondHalfMinutes ?? 240);
      req.input("total_work_minutes", sql.Int, (s.firstHalfMinutes || 0) + (s.secondHalfMinutes || 0));
      req.input("ot_start_time_before_shift", sql.NVarChar(20), s.otStartTimeBeforeShift || s.firstHalfStart || "07:30");
      req.input("ot_start_time_after_shift", sql.NVarChar(20), s.otStartTimeAfterShift || "17:00");
      req.input("detect_start", sql.NVarChar(20), s.detectStart || "06:00");
      req.input("detect_end", sql.NVarChar(20), s.detectEnd || "19:00");
      req.input("allow_late_minutes", sql.Int, s.allowLateMinutes ?? 15);
      req.input("allow_early_minutes", sql.Int, s.allowEarlyMinutes ?? 15);
      req.input("attendance_unit_minutes", sql.Int, s.attendanceUnitMinutes ?? 30);
      req.input("ot_unit_minutes", sql.Int, s.otUnitMinutes ?? 30);
      req.input("break_total_minutes", sql.Int, s.breakTotalMinutes ?? 60);
      req.input("min_ot_before_shift", sql.Int, s.minOtBeforeShift ?? 60);
      req.input("min_ot_after_shift", sql.Int, s.minOtAfterShift ?? 30);
      req.input("add_break_to_work_time", sql.Bit, s.addBreakToWorkTime ? 1 : 0);
      req.input("single_punch_counted", sql.Bit, Boolean(s.singlePunchCounted) ? 1 : 0);
      req.input("compensate_ot_to_work_time", sql.Bit, s.compensateOtToWorkTime ? 1 : 0);
      req.input("allow_out_no_deduction", sql.Bit, s.allowOutNoDeduction ? 1 : 0);
      req.input("is_active", sql.Bit, s.isActive !== false ? 1 : 0);
      req.input("work_hours", sql.Decimal(5, 2), s.workHours ?? 8);
      req.input("work_coefficient", sql.Decimal(5, 2), s.workCoefficient ?? 1);

      await req.query(`
        MERGE ca_lam_viec WITH (HOLDLOCK) AS target
        USING (SELECT @id AS id) AS src
        ON target.id = src.id
        WHEN MATCHED THEN
          UPDATE SET
            code = @code,
            name = @name,
            category = @category,
            shift_type = @shift_type,
            in_out_status = @in_out_status,
            work_type = @work_type,
            pairing_mode = @pairing_mode,
            first_half_start = @first_half_start,
            first_half_end = @first_half_end,
            first_half_minutes = @first_half_minutes,
            second_half_start = @second_half_start,
            second_half_end = @second_half_end,
            second_half_minutes = @second_half_minutes,
            total_work_minutes = @total_work_minutes,
            ot_start_time_before_shift = @ot_start_time_before_shift,
            ot_start_time_after_shift = @ot_start_time_after_shift,
            detect_start = @detect_start,
            detect_end = @detect_end,
            allow_late_minutes = @allow_late_minutes,
            allow_early_minutes = @allow_early_minutes,
            attendance_unit_minutes = @attendance_unit_minutes,
            ot_unit_minutes = @ot_unit_minutes,
            break_total_minutes = @break_total_minutes,
            min_ot_before_shift = @min_ot_before_shift,
            min_ot_after_shift = @min_ot_after_shift,
            add_break_to_work_time = @add_break_to_work_time,
            single_punch_counted = @single_punch_counted,
            compensate_ot_to_work_time = @compensate_ot_to_work_time,
            allow_out_no_deduction = @allow_out_no_deduction,
            is_active = @is_active,
            work_hours = @work_hours,
            work_coefficient = @work_coefficient,
            updated_at = SYSDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (
            id, code, name, category, shift_type, in_out_status, work_type, pairing_mode,
            first_half_start, first_half_end, first_half_minutes, second_half_start, second_half_end,
            second_half_minutes, total_work_minutes, ot_start_time_before_shift, ot_start_time_after_shift, detect_start,
            detect_end, allow_late_minutes, allow_early_minutes, attendance_unit_minutes,
            ot_unit_minutes, break_total_minutes, min_ot_before_shift, min_ot_after_shift,
            add_break_to_work_time, single_punch_counted, compensate_ot_to_work_time, allow_out_no_deduction,
            is_active, work_hours, work_coefficient, created_at, updated_at
          )
          VALUES (
            @id, @code, @name, @category, @shift_type, @in_out_status, @work_type, @pairing_mode,
            @first_half_start, @first_half_end, @first_half_minutes, @second_half_start, @second_half_end,
            @second_half_minutes, @total_work_minutes, @ot_start_time_before_shift, @ot_start_time_after_shift, @detect_start,
            @detect_end, @allow_late_minutes, @allow_early_minutes, @attendance_unit_minutes,
            @ot_unit_minutes, @break_total_minutes, @min_ot_before_shift, @min_ot_after_shift,
            @add_break_to_work_time, @single_punch_counted, @compensate_ot_to_work_time, @allow_out_no_deduction,
            @is_active, @work_hours, @work_coefficient, SYSDATETIME(), SYSDATETIME()
          );
      `);
    }
    await tx.commit();
  } catch (err) {
    if (tx) {
      await tx.rollback().catch(() => {});
    }
    console.warn("Lỗi lưu ca_lam_viec vào SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể lưu danh sách ca làm việc vào SQL Server.");
    }
  }

  return shifts;
}

export async function getCompanySchedules(): Promise<ErpSchedule[]> {
  try {
    const pool = await getSqlPool();
    const res = await pool.request().query("SELECT * FROM lich_trinh ORDER BY code ASC");
    if (res.recordset && res.recordset.length > 0) {
      return res.recordset.map((r) => {
        let parsed: Partial<ErpSchedule> = {};
        try {
          if (r.weekly_config && r.weekly_config !== "{}") {
            parsed = JSON.parse(r.weekly_config);
          }
        } catch {}
        return {
          id: r.id || r.code,
          code: r.code,
          name: r.name || "",
          inOutMode: r.mode || parsed.inOutMode || "Theo ca cố định",
          allDays: parsed.allDays ?? true,
          shifts: parsed.shifts || [],
          mondayShift: parsed.mondayShift || "HC",
          tuesdayShift: parsed.tuesdayShift || "HC",
          wednesdayShift: parsed.wednesdayShift || "HC",
          thursdayShift: parsed.thursdayShift || "HC",
          fridayShift: parsed.fridayShift || "HC",
          saturdayShift: parsed.saturdayShift || "OFF",
          sundayShift: parsed.sundayShift || "OFF",
        };
      });
    }
  } catch (err) {
    console.warn("SQL getCompanySchedules fallback to JSON:", err);
  }
  const store = ensureDataFile();
  return store.schedules || DEFAULT_ERP_SCHEDULES;
}

export async function saveCompanySchedules(schedules: ErpSchedule[]): Promise<ErpSchedule[]> {
  const store = ensureDataFile();
  store.schedules = schedules;
  saveDataFile(store);

  const { isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  let tx: sql.Transaction | null = null;
  try {
    const pool = await getSqlPool();
    tx = new sql.Transaction(pool);
    await tx.begin();

    if (schedules.length === 0) {
      await new sql.Request(tx).query("DELETE FROM lich_trinh");
    } else {
      const delReq = new sql.Request(tx);
      const idParams: string[] = [];
      const codeParams: string[] = [];
      schedules.forEach((s, idx) => {
        const idKey = `keepId${idx}`;
        const codeKey = `keepCode${idx}`;
        delReq.input(idKey, sql.NVarChar(100), s.id || s.code);
        delReq.input(codeKey, sql.NVarChar(50), s.code);
        idParams.push(`@${idKey}`);
        codeParams.push(`@${codeKey}`);
      });
      await delReq.query(
        `DELETE FROM lich_trinh WHERE id NOT IN (${idParams.join(", ")}) AND code NOT IN (${codeParams.join(", ")})`
      );
    }

    for (const s of schedules) {
      const req = new sql.Request(tx);
      req.input("id", sql.NVarChar(100), s.id || s.code);
      req.input("code", sql.NVarChar(50), s.code);
      req.input("name", sql.NVarChar(255), s.name || "");
      req.input("mode", sql.NVarChar(100), s.inOutMode || "fixed");
      req.input("weekly_config", sql.NVarChar(sql.MAX), JSON.stringify(s));

      await req.query(`
        MERGE lich_trinh WITH (HOLDLOCK) AS target
        USING (SELECT @id AS id) AS src
        ON (target.id = src.id)
        WHEN MATCHED THEN
          UPDATE SET 
            code = @code,
            name = @name,
            mode = @mode,
            weekly_config = @weekly_config,
            updated_at = SYSDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (id, code, name, mode, weekly_config, created_at, updated_at)
          VALUES (@id, @code, @name, @mode, @weekly_config, SYSDATETIME(), SYSDATETIME());
      `);
    }
    await tx.commit();
  } catch (err) {
    if (tx) {
      await tx.rollback().catch(() => {});
    }
    console.warn("Lỗi lưu lich_trinh vào SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể lưu lịch trình làm việc vào SQL Server.");
    }
  }

  return schedules;
}

export async function getCompanyAssignments(): Promise<ErpScheduleAssignment[]> {
  try {
    const pool = await getSqlPool();
    const res = await pool.request().query("SELECT * FROM phan_cong_lich_trinh ORDER BY employee_code ASC");
    if (res.recordset) {
      return res.recordset.map((r) => ({
        employeeId: r.employee_id,
        employeeCode: r.employee_code,
        employeeName: r.employee_name,
        department: r.department,
        scheduleId: r.schedule_id,
        scheduleName: r.schedule_name,
        effectiveDate: r.applied_date || "2026-10-01",
      }));
    }
  } catch (err) {
    console.warn("SQL getCompanyAssignments fallback to JSON:", err);
  }
  const store = ensureDataFile();
  return store.assignments || [];
}

export async function saveCompanyAssignments(assignments: ErpScheduleAssignment[]): Promise<ErpScheduleAssignment[]> {
  const store = ensureDataFile();
  store.assignments = assignments;
  saveDataFile(store);

  const { isSqlServerConfigured } = await import("./dich-vu-dong-bo-sqlserver");
  let tx: sql.Transaction | null = null;
  try {
    const pool = await getSqlPool();
    tx = new sql.Transaction(pool);
    await tx.begin();

    if (assignments.length === 0) {
      await new sql.Request(tx).query("DELETE FROM phan_cong_lich_trinh");
    } else {
      const delReq = new sql.Request(tx);
      const empCodeParams: string[] = [];
      assignments.forEach((a, idx) => {
        const key = `keepEmpCode${idx}`;
        delReq.input(key, sql.NVarChar(50), a.employeeCode);
        empCodeParams.push(`@${key}`);
      });
      await delReq.query(
        `DELETE FROM phan_cong_lich_trinh WHERE employee_code NOT IN (${empCodeParams.join(", ")})`
      );
    }

    for (const a of assignments) {
      const req = new sql.Request(tx);
      const assignmentId = `${a.employeeCode}_${a.scheduleId}`;
      req.input("id", sql.NVarChar(100), assignmentId);
      req.input("employee_id", sql.NVarChar(100), a.employeeId || "");
      req.input("employee_code", sql.NVarChar(50), a.employeeCode);
      req.input("employee_name", sql.NVarChar(255), a.employeeName || "");
      req.input("department", sql.NVarChar(255), a.department || "");
      req.input("schedule_id", sql.NVarChar(100), a.scheduleId || "");
      req.input("schedule_code", sql.NVarChar(50), (a.scheduleId || "").replace("sched-", "").toUpperCase());
      req.input("schedule_name", sql.NVarChar(255), a.scheduleName || "");
      req.input("applied_date", sql.NVarChar(50), a.effectiveDate || "2026-10-01");

      await req.query(`
        MERGE phan_cong_lich_trinh WITH (HOLDLOCK) AS target
        USING (SELECT @employee_code AS employee_code) AS src
        ON (target.employee_code = src.employee_code)
        WHEN MATCHED THEN
          UPDATE SET
            employee_id = @employee_id,
            employee_name = @employee_name,
            department = @department,
            schedule_id = @schedule_id,
            schedule_code = @schedule_code,
            schedule_name = @schedule_name,
            applied_date = @applied_date,
            updated_at = SYSDATETIME()
        WHEN NOT MATCHED THEN
          INSERT (id, employee_id, employee_code, employee_name, department, schedule_id, schedule_code, schedule_name, applied_date, created_at, updated_at)
          VALUES (@id, @employee_id, @employee_code, @employee_name, @department, @schedule_id, @schedule_code, @schedule_name, @applied_date, SYSDATETIME(), SYSDATETIME());
      `);
    }
    await tx.commit();
  } catch (err) {
    if (tx) {
      await tx.rollback().catch(() => {});
    }
    console.warn("Lỗi lưu phan_cong_lich_trinh vào SQL Server:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể lưu phân công lịch trình vào SQL Server.");
    }
  }

  return assignments;
}

/**
 * Lấy danh sách Ca bổ sung (điều phối ngoài ca đăng ký theo ngày & nhân sự) từ SQL Server / JSON.
 */
export async function getSupplementalShifts(): Promise<SupplementalShiftOverride[]> {
  try {
    const { ensureAttendanceSchemaInSql } = await import("./dich-vu-dong-bo-sqlserver");
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    const res = await pool
      .request()
      .query("SELECT * FROM dbo.ca_bo_sung_nhan_vien ORDER BY date DESC, updated_at DESC");
    if (res.recordset) {
      const mapped: SupplementalShiftOverride[] = res.recordset.map((r: Record<string, unknown>) => ({
        id: String(r.id || ""),
        employeeId: String(r.employee_id || ""),
        employeeCode: r.employee_code ? String(r.employee_code) : undefined,
        employeeName: r.employee_name ? String(r.employee_name) : undefined,
        date: String(r.date || ""),
        startTime: String(r.start_time || "08:00:00"),
        endTime: String(r.end_time || "17:00:00"),
        shiftCode: r.shift_code ? String(r.shift_code) : "CBS",
        shiftName: r.shift_name ? String(r.shift_name) : "Ca bổ sung",
        note: r.note ? String(r.note) : undefined,
        createdBy: r.created_by ? String(r.created_by) : undefined,
        updatedAt: r.updated_at ? new Date(String(r.updated_at)).toISOString() : undefined,
      }));
      const store = ensureDataFile();
      store.supplemental_shifts = mapped;
      saveDataFile(store);
      return mapped;
    }
  } catch (err) {
    console.warn("SQL getSupplementalShifts fallback to JSON:", err);
  }
  const store = ensureDataFile();
  return store.supplemental_shifts || [];
}

/**
 * Thêm hoặc cập nhật Ca bổ sung cho 1 nhân viên trong 1 ngày cụ thể.
 */
export async function upsertSupplementalShift(
  override: Omit<SupplementalShiftOverride, "id" | "updatedAt"> & { id?: string }
): Promise<SupplementalShiftOverride> {
  const normTime = (t: string) => {
    const trimmed = t.trim();
    return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
  };
  const nowIso = new Date().toISOString();
  const id = override.id || `supp_${override.employeeId}_${override.date}`;
  const record: SupplementalShiftOverride = {
    id,
    employeeId: override.employeeId,
    employeeCode: override.employeeCode,
    employeeName: override.employeeName,
    date: override.date,
    startTime: normTime(override.startTime),
    endTime: normTime(override.endTime),
    shiftCode: override.shiftCode || "CBS",
    shiftName: override.shiftName || "Ca bổ sung",
    note: override.note,
    createdBy: override.createdBy,
    updatedAt: nowIso,
  };

  const store = ensureDataFile();
  const existing = store.supplemental_shifts || [];
  const filtered = existing.filter(
    (s) =>
      !(
        s.id === record.id ||
        (s.date === record.date &&
          (s.employeeId === record.employeeId ||
            (record.employeeCode &&
              s.employeeCode &&
              s.employeeCode.toLowerCase() === record.employeeCode.toLowerCase())))
      )
  );
  store.supplemental_shifts = [record, ...filtered];
  saveDataFile(store);

  const { isSqlServerConfigured, ensureAttendanceSchemaInSql } = await import("./dich-vu-dong-bo-sqlserver");
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    const req = pool.request();
    req.input("id", sql.NVarChar(120), record.id);
    req.input("employee_id", sql.NVarChar(100), record.employeeId);
    req.input("employee_code", sql.NVarChar(50), record.employeeCode || null);
    req.input("employee_name", sql.NVarChar(255), record.employeeName || null);
    req.input("date", sql.NVarChar(20), record.date);
    req.input("start_time", sql.NVarChar(20), record.startTime);
    req.input("end_time", sql.NVarChar(20), record.endTime);
    req.input("shift_code", sql.NVarChar(20), record.shiftCode || "CBS");
    req.input("shift_name", sql.NVarChar(100), record.shiftName || "Ca bổ sung");
    req.input("note", sql.NVarChar(sql.MAX), record.note || null);
    req.input("created_by", sql.NVarChar(150), record.createdBy || null);

    await req.query(`
      MERGE dbo.ca_bo_sung_nhan_vien WITH (HOLDLOCK) AS target
      USING (SELECT @id AS id) AS src
      ON (target.id = src.id OR (target.employee_id = @employee_id AND target.date = @date))
      WHEN MATCHED THEN
        UPDATE SET
          employee_id = @employee_id,
          employee_code = @employee_code,
          employee_name = @employee_name,
          date = @date,
          start_time = @start_time,
          end_time = @end_time,
          shift_code = @shift_code,
          shift_name = @shift_name,
          note = @note,
          created_by = @created_by,
          updated_at = SYSDATETIME()
      WHEN NOT MATCHED THEN
        INSERT (id, employee_id, employee_code, employee_name, date, start_time, end_time, shift_code, shift_name, note, created_by, updated_at)
        VALUES (@id, @employee_id, @employee_code, @employee_name, @date, @start_time, @end_time, @shift_code, @shift_name, @note, @created_by, SYSDATETIME());
    `);
  } catch (err) {
    console.warn("Lỗi lưu dbo.ca_bo_sung_nhan_vien:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể lưu Ca bổ sung lên SQL Server.");
    }
  }

  return record;
}

/**
 * Xóa Ca bổ sung của 1 nhân viên trong 1 ngày cụ thể.
 */
export async function deleteSupplementalShift(params: {
  employeeId: string;
  employeeCode?: string;
  date: string;
}): Promise<boolean> {
  const store = ensureDataFile();
  const codeLower = params.employeeCode?.trim().toLowerCase();
  store.supplemental_shifts = (store.supplemental_shifts || []).filter(
    (s) =>
      !(
        s.date === params.date &&
        (s.employeeId === params.employeeId ||
          (codeLower && s.employeeCode && s.employeeCode.trim().toLowerCase() === codeLower))
      )
  );
  saveDataFile(store);

  const { isSqlServerConfigured, ensureAttendanceSchemaInSql } = await import("./dich-vu-dong-bo-sqlserver");
  try {
    const pool = await getSqlPool();
    await ensureAttendanceSchemaInSql(pool);
    const req = pool.request();
    req.input("employee_id", sql.NVarChar(100), params.employeeId);
    req.input("employee_code", sql.NVarChar(50), params.employeeCode || "");
    req.input("date", sql.NVarChar(20), params.date);
    await req.query(`
      DELETE FROM dbo.ca_bo_sung_nhan_vien
      WHERE date = @date
        AND (employee_id = @employee_id OR (@employee_code <> '' AND LOWER(employee_code) = LOWER(@employee_code)));
    `);
  } catch (err) {
    console.warn("Lỗi xóa dbo.ca_bo_sung_nhan_vien:", err);
    if (isSqlServerConfigured()) {
      throw new Error("Không thể xóa Ca bổ sung trên SQL Server.");
    }
  }

  return true;
}
