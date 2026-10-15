import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  CompanyEmployee,
  AttendanceRecord,
  Department,
  AttendanceAdjustmentRequest,
  SalaryAdvanceRequest,
  UserProfile,
  RawPunchLog,
  LeaveRecord,
} from "@/types/attendance";
import {
  sendPaymentDisbursementEmail,
  generateTransactionCode,
  EmailSendResult,
} from "@/lib/services/email-service";
import fs from "fs";
import path from "path";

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
    accrued_salary: 6545455,
    max_advance_limit: 4800000,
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

export interface CompanyDataStore {
  employees: CompanyEmployee[];
  attendance: AttendanceRecord[];
  departments?: Department[];
  adjustments?: AttendanceAdjustmentRequest[];
  advances?: SalaryAdvanceRequest[];
  raw_punch_logs?: RawPunchLog[];
  leave_records?: LeaveRecord[];
}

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
  return out;
}

export async function getEmployees(options?: { includeSuperAdmin?: boolean }): Promise<CompanyEmployee[]> {
  const includeSuperAdmin = !!options?.includeSuperAdmin;

  // 1. Ưu tiên đọc từ Supabase nếu đã cấu hình
  if (isSupabaseConfigured) {
    try {
      let query = supabase
        .from("company_employees")
        .select("*")
        .order("created_at", { ascending: false });

      if (!includeSuperAdmin) {
        query = query.neq("role", "SUPER_ADMIN");
      }

      const { data, error } = await query;

      if (!error && data && data.length > 0) {
        // Đồng bộ 2 chiều: lưu cache mới nhất từ Supabase vào file local
        const store = ensureDataFile();
        store.employees = data as CompanyEmployee[];
        saveDataFile(store);

        const filtered = (includeSuperAdmin
          ? (data as CompanyEmployee[])
          : (data as CompanyEmployee[]).filter((emp) => {
              const r = String(emp.role || "").toUpperCase();
              return r !== "SUPER_ADMIN" && emp.username !== "admin" && emp.employee_code !== "ADMIN01";
            })
        ).filter((emp) => {
          const n = (emp.full_name || "").toLowerCase().trim();
          return !n.includes("nguyễn văn a") && !n.includes("trần thị b") && !n.includes("lê văn c");
        });

        return filtered;
      }
    } catch (err) {
      console.warn("Không kết nối được bảng company_employees trên Supabase, dùng dữ liệu dự phòng:", err);
    }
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
  
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("company_employees")
        .select("*")
        .or(`username.ilike.${normalized},employee_code.ilike.${normalized},email.ilike.${normalized}`)
        .maybeSingle();

      if (!error && data) {
        return data as CompanyEmployee;
      }
    } catch (err) {
      console.warn("Lỗi tra cứu nhân viên trên Supabase:", err);
    }
  }

  const store = ensureDataFile();
  const found = store.employees.find(
    (e) =>
      e.username?.toLowerCase() === normalized ||
      (e.employee_code && e.employee_code.toLowerCase() === normalized) ||
      (e.email && e.email.toLowerCase() === normalized)
  );
  return found || null;
}

export async function createEmployee(payload: Partial<CompanyEmployee>): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  // Chuẩn hóa họ tên
  const payloadRecord = payload as unknown as Record<string, unknown>;
  const fullName = (payload.full_name || (payloadRecord.fullName as string) || "").trim();
  if (!fullName) {
    return { data: null, error: "Vui lòng nhập Họ và tên nhân viên." };
  }

  // Chuẩn hóa username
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

  // Chuẩn hóa mật khẩu
  const password = payload.password || "123456";

  // Chuẩn hóa ID dạng UUID cho tương thích 100% với PostgreSQL/Supabase
  const empId = isValidUUID(payload.id) ? (payload.id as string) : crypto.randomUUID();

  // Chuẩn hóa mã nhân viên
  const employeeCode = (payload.employee_code || (payloadRecord.code as string) || `NV${String(Date.now()).slice(-4)}`).trim().toUpperCase();

  const phone = (payload.phone || (payloadRecord.phoneNumber as string) || "").trim();
  const email = (payload.email || `${username}@company.local`).trim().toLowerCase();

  const newEmp: CompanyEmployee = {
    id: empId,
    username,
    password,
    full_name: fullName,
    employee_code: employeeCode,
    email,
    phone,
    phoneNumber: phone,
    role: payload.role || "EMPLOYEE",
    department: payload.department || (payloadRecord.dept as string) || "Nhân sự",
    position: payload.position || "Nhân viên",
    base_salary: Number(payload.base_salary) || 12000000,
    permissions: payload.permissions || ["cham_cong", "xem_luong"],
    status: payload.status || "active",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  // 1. Kiểm tra trùng lặp trên Supabase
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

  // 2. Kiểm tra trùng lặp trong local
  const store = ensureDataFile();
  if (store.employees.some((e) => e.username.toLowerCase() === username)) {
    return { data: null, error: `Tên đăng nhập "${username}" đã tồn tại.` };
  }

  // 3. Đồng bộ ghi vào Supabase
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

  // 4. Lưu vào local cache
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

  // Lấy dữ liệu hiện tại
  let currentEmp: CompanyEmployee | null = localIdx >= 0 ? store.employees[localIdx] : null;

  if (isSupabaseConfigured) {
    try {
      const { data: sbEmp } = await supabase
        .from("company_employees")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (sbEmp) {
        currentEmp = sbEmp as CompanyEmployee;
      }
    } catch (err) {
      console.warn("Lỗi đọc nhân viên từ Supabase trước khi update:", err);
    }
  }

  if (!currentEmp && localIdx === -1) {
    return { data: null, error: "Không tìm thấy nhân viên cần sửa." };
  }

  const cleanPassword =
    payload.password !== undefined && payload.password.trim() !== ""
      ? payload.password.trim()
      : currentEmp?.password || "123456";

  const cleanUsername =
    payload.username !== undefined && payload.username.trim() !== ""
      ? payload.username.trim().toLowerCase()
      : currentEmp?.username;

  const updated: CompanyEmployee = {
    ...(currentEmp || {}),
    ...payload,
    username: cleanUsername || currentEmp?.username || (payload.employee_code ? payload.employee_code.trim().toLowerCase() : "user"),
    password: cleanPassword,
    id, // Giữ nguyên ID
    updated_at: new Date().toISOString(),
  } as CompanyEmployee;

  // 1. Cập nhật trên Supabase
  if (isSupabaseConfigured) {
    try {
      const sbPayload = sanitizeEmployeeForSupabase(updated);
      delete sbPayload.id; // Không update cột id khóa chính

      const { error: sbErr } = await supabase
        .from("company_employees")
        .update(sbPayload)
        .eq("id", id);

      if (sbErr) {
        console.error("Lỗi cập nhật company_employees trên Supabase:", sbErr);
        return { data: null, error: `Lỗi cập nhật Supabase: ${sbErr.message}` };
      }
    } catch (err: unknown) {
      console.error("Ngoại lệ khi update Supabase:", err);
      return { data: null, error: (err instanceof Error ? err.message : undefined) || "Lỗi cập nhật Supabase" };
    }
  }

  // 2. Cập nhật vào local cache
  if (localIdx >= 0) {
    store.employees[localIdx] = updated;
  } else {
    store.employees.unshift(updated);
  }

  // Đồng bộ tức thời sang toàn bộ đơn tạm ứng nếu có thông tin ngân hàng
  const payloadRec = payload as unknown as Record<string, unknown>;
  const bName = payload.bank_name || payload.bankName || (payloadRec.bank_name as string) || (payloadRec.bankName as string);
  const bAcc = payload.bank_account_number || payload.bankAccountNumber || (payloadRec.bank_account_number as string) || (payloadRec.bankAccountNumber as string);
  const bAccName = payload.bank_account_name || payload.bankAccountName || (payloadRec.bank_account_name as string) || (payloadRec.bankAccountName as string);
  if ((bName || bAcc || bAccName) && store.advances && Array.isArray(store.advances)) {
    for (const adv of store.advances) {
      const matchId = adv.employee_id === updated.id;
      const matchCode = updated.employee_code && adv.employee_code && adv.employee_code.trim().toUpperCase() === updated.employee_code.trim().toUpperCase();
      if (matchId || matchCode) {
        if (bName) adv.bank_name = bName;
        if (bAcc) adv.bank_account_number = bAcc;
        if (bAccName) adv.bank_account_name = bAccName;
      }
    }
  }

  saveDataFile(store);

  return { data: updated, error: null };
}

export async function deleteEmployee(id: string): Promise<{ success: boolean; error: string | null }> {
  const store = ensureDataFile();
  const localEmp = store.employees.find((e) => e.id === id);

  // Không cho xóa admin
  if (localEmp && (localEmp.username === "admin" || localEmp.role === "SUPER_ADMIN")) {
    return { success: false, error: "Không thể xóa tài khoản Quản trị viên tối cao (admin)!" };
  }

  // 1. Xóa trên Supabase
  if (isSupabaseConfigured) {
    try {
      // Kiểm tra username trên Supabase trước khi xóa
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

  // 2. Xóa khỏi local cache
  store.employees = store.employees.filter((e) => e.id !== id);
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
  const employees = await getEmployees();
  const empMap = new Map(employees.map((e) => [e.id, e]));

  // Đọc từ Supabase nếu có
  if (isSupabaseConfigured) {
    try {
      let query = supabase.from("attendance_records").select("*").order("date", { ascending: false });
      if (filter?.employeeId) {
        query = query.eq("employee_id", filter.employeeId);
      }
      if (filter?.date) {
        query = query.eq("date", filter.date);
      }
      if (filter?.month) {
        query = query.gte("date", `${filter.month}-01`).lte("date", `${filter.month}-31`);
      }

      const { data, error } = await query;
      if (!error && data) {
        return (data as AttendanceRecord[]).map((rec) => {
          const emp = empMap.get(rec.employee_id);
          return {
            ...rec,
            employee_name: emp?.full_name || rec.employee_name || "Nhân viên",
            employee_code: emp?.employee_code || rec.employee_code || "",
            department: emp?.department || rec.department || "",
          };
        });
      }
    } catch {}
  }

  // Fallback đọc local
  const store = ensureDataFile();
  let list = store.attendance;

  if (filter?.employeeId) {
    list = list.filter((r) => r.employee_id === filter.employeeId);
  }
  if (filter?.date) {
    list = list.filter((r) => r.date === filter.date);
  }
  if (filter?.month) {
    list = list.filter((r) => r.date.startsWith(filter.month!));
  }

  return list
    .map((rec) => {
      const emp = empMap.get(rec.employee_id);
      return {
        ...rec,
        employee_name: emp?.full_name || rec.employee_name || "Nhân viên",
        employee_code: emp?.employee_code || rec.employee_code || "",
        department: emp?.department || rec.department || "",
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function checkIn(employeeId: string, note?: string): Promise<{ data: AttendanceRecord | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = store.employees.find((e) => e.id === employeeId || e.username.toLowerCase() === employeeId.toLowerCase());
  if (emp) {
    const roleUpper = String(emp.role || "").toUpperCase();
    if (roleUpper === "SUPER_ADMIN" || emp.username === "admin") {
      return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng người lao động chấm công." };
    }
  }

  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const nowTime = new Date().toTimeString().split(" ")[0]; // HH:mm:ss

  const existingIdx = store.attendance.findIndex(
    (r) => r.employee_id === employeeId && r.date === today
  );

  if (existingIdx !== -1 && store.attendance[existingIdx].check_in_time) {
    return {
      data: store.attendance[existingIdx],
      error: `Bạn đã chấm công vào lúc ${store.attendance[existingIdx].check_in_time} hôm nay rồi!`,
    };
  }

  // Kiểm tra đi muộn (Quy định vào ca: 08:30)
  const [h, m] = nowTime.split(":").map(Number);
  const isLate = h > 8 || (h === 8 && m > 30);
  const status = isLate ? "late" : "on_time";

  const newRecord: AttendanceRecord = {
    id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    employee_id: employeeId,
    date: today,
    check_in_time: nowTime,
    check_out_time: null,
    status,
    work_hours: 0,
    ot_hours: 0,
    note: note || (isLate ? "Đi muộn" : undefined),
    created_at: new Date().toISOString(),
  };

  if (existingIdx !== -1) {
    store.attendance[existingIdx] = { ...store.attendance[existingIdx], ...newRecord };
  } else {
    store.attendance.unshift(newRecord);
  }

  saveDataFile(store);

  // Đồng bộ Supabase
  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").upsert([newRecord], { onConflict: "employee_id,date" });
    } catch {}
  }

  return { data: newRecord, error: null };
}

export async function checkOut(employeeId: string, note?: string): Promise<{ data: AttendanceRecord | null; error: string | null }> {
  const store = ensureDataFile();
  const emp = store.employees.find((e) => e.id === employeeId || e.username.toLowerCase() === employeeId.toLowerCase());
  if (emp) {
    const roleUpper = String(emp.role || "").toUpperCase();
    if (roleUpper === "SUPER_ADMIN" || emp.username === "admin") {
      return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng người lao động chấm công." };
    }
  }

  const today = new Date().toISOString().split("T")[0];
  const nowTime = new Date().toTimeString().split(" ")[0];

  const recordIdx = store.attendance.findIndex(
    (r) => r.employee_id === employeeId && r.date === today
  );

  if (recordIdx === -1 || !store.attendance[recordIdx].check_in_time) {
    return { data: null, error: "Bạn chưa chấm công vào hôm nay, không thể chấm công ra!" };
  }

  const existing = store.attendance[recordIdx];
  if (!existing || !existing.check_in_time) {
    return { data: null, error: "Bạn chưa chấm công vào hôm nay, không thể chấm công ra!" };
  }

  // Tính số giờ làm việc thực tế
  let workHours = 8.0;
  let otHours = 0;

  try {
    const inParts = existing.check_in_time.split(":").map(Number);
    const outParts = nowTime.split(":").map(Number);
    const inMinutes = inParts[0] * 60 + inParts[1];
    const outMinutes = outParts[0] * 60 + outParts[1];
    
    // Trừ 60 phút nghỉ trưa (12:00 - 13:00) nếu làm qua trưa
    let diff = outMinutes - inMinutes;
    if (diff > 240) diff -= 60; // Trừ giờ ăn trưa
    
    const calculatedHours = Math.max(0, Math.round((diff / 60) * 10) / 10);
    workHours = Math.min(8, calculatedHours);
    otHours = Math.max(0, Math.round((calculatedHours - 8) * 10) / 10);
  } catch {}

  const updated: AttendanceRecord = {
    ...existing,
    check_out_time: nowTime,
    work_hours: workHours,
    ot_hours: otHours,
    note: note || existing.note,
    updated_at: new Date().toISOString(),
  };

  store.attendance[recordIdx] = updated;
  saveDataFile(store);

  // Đồng bộ Supabase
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

  if (idx === -1) {
    return { data: null, error: "Không tìm thấy bản ghi chấm công cần cập nhật" };
  }

  const updated: AttendanceRecord = {
    ...store.attendance[idx],
    ...payload,
    updated_at: new Date().toISOString(),
  };

  store.attendance[idx] = updated;
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").update(payload).eq("id", id);
    } catch {}
  }

  return { data: updated, error: null };
}

// ============================================================================
// 4. NGHIỆP VỤ PHÒNG BAN & CHỈ ĐỊNH TRƯỞNG PHÒNG
// ============================================================================
export async function getCompanyDepartments(): Promise<Department[]> {
  const store = ensureDataFile();
  const departments = store.departments || DEFAULT_DEPARTMENTS;

  // Tính số lượng nhân sự và tổng quỹ lương cho từng phòng ban (bỏ qua SUPER_ADMIN)
  return departments.map((dept) => {
    const members = store.employees.filter((e) => {
      const r = String(e.role || "").toUpperCase();
      return (
        e.department === dept.name &&
        e.status !== "locked" &&
        r !== "SUPER_ADMIN" &&
        e.username !== "admin"
      );
    });
    const totalSalary = members.reduce((sum, e) => sum + (e.base_salary || 0), 0);

    // Cập nhật tên trưởng phòng nếu có
    let headName = dept.head_employee_name;
    if (dept.head_employee_id) {
      const headEmp = store.employees.find((e) => e.id === dept.head_employee_id);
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

  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];

  // Kiểm tra trùng tên phòng ban
  if (store.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
    return { data: null, error: `Phòng ban "${name}" đã tồn tại trong hệ thống.` };
  }

  // Tự động sinh mã phòng ban nếu không nhập
  let code = (payload.code || "").trim().toUpperCase();
  if (!code) {
    // Tách từ và loại bỏ dấu tiếng Việt để tạo mã ngắn gọn sạch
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

  // Kiểm tra trùng mã phòng ban
  if (store.departments.some((d) => d.code.toUpperCase() === code)) {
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

  store.departments.push(newDept);
  saveDataFile(store);

  // Đồng bộ lên Supabase nếu có bảng lưu trữ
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
  const store = ensureDataFile();
  const deptIdx = (store.departments || []).findIndex((d) => d.id === deptId || d.code === deptId);

  if (deptIdx === -1) {
    return { data: null, error: "Không tìm thấy phòng ban" };
  }

  const employee = store.employees.find((e) => e.id === employeeId);
  if (!employee) {
    return { data: null, error: "Không tìm thấy nhân viên được chỉ định" };
  }

  const roleUpper = String(employee.role || "").toUpperCase();
  if (roleUpper === "SUPER_ADMIN" || employee.username === "admin") {
    return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thể được chỉ định làm trưởng phòng ban." };
  }

  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];

  store.departments[deptIdx] = {
    ...store.departments[deptIdx],
    head_employee_id: employee.id,
    head_employee_name: employee.full_name,
  };

  // Cập nhật chức vụ của nhân viên thành Trưởng phòng (nếu chưa phải Admin)
  const empIdx = store.employees.findIndex((e) => e.id === employeeId);
  if (empIdx !== -1 && store.employees[empIdx].role !== "admin") {
    store.employees[empIdx] = {
      ...store.employees[empIdx],
      position: `Trưởng ${store.departments[deptIdx].name}`,
      department: store.departments[deptIdx].name,
      updated_at: new Date().toISOString(),
    };
  }

  saveDataFile(store);
  return { data: store.departments[deptIdx], error: null };
}

export async function updateDepartmentName(
  deptId: string,
  newName: string
): Promise<{ data: Department | null; error: string | null }> {
  const trimmedName = (newName || "").trim();
  if (!trimmedName) {
    return { data: null, error: "Vui lòng nhập tên mới cho phòng ban." };
  }

  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];

  const deptIdx = store.departments.findIndex((d) => d.id === deptId || d.code === deptId);
  if (deptIdx === -1) {
    return { data: null, error: "Không tìm thấy phòng ban." };
  }

  const oldName = store.departments[deptIdx].name;

  if (
    store.departments.some(
      (d, idx) => idx !== deptIdx && d.name.toLowerCase() === trimmedName.toLowerCase()
    )
  ) {
    return { data: null, error: `Phòng ban "${trimmedName}" đã tồn tại.` };
  }

  store.departments[deptIdx] = {
    ...store.departments[deptIdx],
    name: trimmedName,
  };

  store.employees = (store.employees || []).map((e) => {
    if (e.department === oldName) {
      return { ...e, department: trimmedName, updated_at: new Date().toISOString() };
    }
    return e;
  });

  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_departments").update({ name: trimmedName }).eq("id", deptId);
      await supabase.from("company_employees").update({ department: trimmedName }).eq("department", oldName);
    } catch {}
  }

  return { data: store.departments[deptIdx], error: null };
}

export async function deleteDepartment(
  deptId: string
): Promise<{ success: boolean; movedCount: number; error: string | null }> {
  const store = ensureDataFile();
  if (!store.departments) store.departments = [...DEFAULT_DEPARTMENTS];

  const deptIdx = store.departments.findIndex((d) => d.id === deptId || d.code === deptId);
  if (deptIdx === -1) {
    return { success: false, movedCount: 0, error: "Không tìm thấy phòng ban." };
  }

  const targetDept = store.departments[deptIdx];
  const oldName = targetDept.name;

  let movedCount = 0;
  store.employees = (store.employees || []).map((e) => {
    if (e.department === oldName) {
      movedCount++;
      return { ...e, department: "Chưa phân bổ", updated_at: new Date().toISOString() };
    }
    return e;
  });

  store.departments.splice(deptIdx, 1);
  saveDataFile(store);

  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_departments").delete().eq("id", deptId);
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
  const empIdx = (store.employees || []).findIndex(
    (e) => e.id === employeeId || e.username.toLowerCase() === employeeId.toLowerCase()
  );

  if (empIdx === -1) {
    return { data: null, error: "Không tìm thấy nhân viên." };
  }

  const emp = store.employees[empIdx];
  const roleUpper = String(emp.role || "").toUpperCase();
  if (roleUpper === "SUPER_ADMIN" || emp.username === "admin") {
    return { data: null, error: "Tài khoản Quản trị viên (Super Admin) không thuộc đối tượng điều chuyển phòng ban lao động." };
  }
  const oldDept = emp.department;

  if (store.departments) {
    store.departments = store.departments.map((d) => {
      if (d.name === oldDept && d.head_employee_id === emp.id) {
        return {
          ...d,
          head_employee_id: undefined,
          head_employee_name: "Chưa chỉ định",
        };
      }
      return d;
    });
  }

  const updated: CompanyEmployee = {
    ...emp,
    department: targetDeptName,
    updated_at: new Date().toISOString(),
  };

  store.employees[empIdx] = updated;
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
  const empIdx = (store.employees || []).findIndex(
    (e) => e.id === employeeId || e.username.toLowerCase() === employeeId.toLowerCase()
  );

  if (empIdx === -1) {
    return { data: null, error: "Không tìm thấy nhân viên." };
  }

  const emp = store.employees[empIdx];
  if (emp.id === "admin-system" || emp.username === "admin") {
    return { data: null, error: "Không thể khóa tài khoản Quản trị viên hệ thống tối cao!" };
  }

  const newStatus = emp.status === "locked" ? "active" : "locked";
  const updated: CompanyEmployee = {
    ...emp,
    status: newStatus,
    updated_at: new Date().toISOString(),
  };

  store.employees[empIdx] = updated;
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
  const store = ensureDataFile();
  return store.adjustments || DEFAULT_ADJUSTMENTS;
}

export async function updateAttendanceAdjustmentStatus(
  id: string,
  status: "approved" | "rejected",
  reviewer: string = "Admin"
): Promise<{ data: AttendanceAdjustmentRequest | null; error: string | null }> {
  const store = ensureDataFile();
  if (!store.adjustments) store.adjustments = [...DEFAULT_ADJUSTMENTS];

  const idx = store.adjustments.findIndex((a) => a.id === id);
  if (idx === -1) {
    return { data: null, error: "Không tìm thấy đơn giải trình chấm công" };
  }

  const req = store.adjustments[idx];
  const updatedReq: AttendanceAdjustmentRequest = {
    ...req,
    status,
    approved_by: reviewer,
    reviewed_at: new Date().toISOString(),
  };

  store.adjustments[idx] = updatedReq;

  // Nếu duyệt thành công -> Tự động thêm / sửa bản ghi chấm công ngày hôm đó thành Đúng Giờ
  if (status === "approved") {
    const existingIdx = store.attendance.findIndex(
      (a) => a.employee_id === req.employee_id && a.date === req.date
    );

    const checkIn = req.check_in_proposed || "08:30:00";
    const checkOut = req.check_out_proposed || "17:30:00";

    if (existingIdx !== -1) {
      store.attendance[existingIdx] = {
        ...store.attendance[existingIdx],
        check_in_time: checkIn,
        check_out_time: checkOut,
        status: "on_time",
        work_hours: 8,
        note: `Đã duyệt giải trình: ${req.reason_detail}`,
        updated_at: new Date().toISOString(),
      };
    } else {
      store.attendance.push({
        id: `att-adj-${Date.now()}`,
        employee_id: req.employee_id,
        employee_name: req.employee_name,
        employee_code: req.employee_code,
        department: req.department,
        date: req.date,
        check_in_time: checkIn,
        check_out_time: checkOut,
        status: "on_time",
        work_hours: 8,
        ot_hours: 0,
        note: `Bổ sung theo giải trình đã duyệt: ${req.reason_detail}`,
        created_at: new Date().toISOString(),
      });
    }
  }

  saveDataFile(store);
  return { data: updatedReq, error: null };
}

// ============================================================================
// 6. NGHIỆP VỤ DUYỆT TẠM ỨNG LƯƠNG (EWA)
// ============================================================================
export async function getSalaryAdvances(): Promise<SalaryAdvanceRequest[]> {
  const store = ensureDataFile();
  const allAdvances = store.advances || DEFAULT_ADVANCES;

  const validEmployees = store.employees || DEFAULT_EMPLOYEES;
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

  let hasBankSyncChanges = false;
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

  // Tự động đồng bộ ngân hàng, STK, Tên chủ thẻ từ hồ sơ nhân viên mới nhất
  for (const adv of filtered) {
    const emp =
      empMap.get(adv.employee_id) ||
      (adv.employee_code ? empMap.get(adv.employee_code.trim().toUpperCase()) : undefined);

    if (emp) {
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
        hasBankSyncChanges = true;
      }
      if (currentBankAcc && adv.bank_account_number !== currentBankAcc) {
        adv.bank_account_number = currentBankAcc;
        hasBankSyncChanges = true;
      }
      if (currentAccName && adv.bank_account_name !== currentAccName) {
        adv.bank_account_name = currentAccName;
        hasBankSyncChanges = true;
      }
    }
  }

  if (hasBankSyncChanges && store.advances) {
    try {
      saveDataFile(store);
    } catch (saveErr) {
      console.warn("[getSalaryAdvances] Không thể lưu đồng bộ ngân hàng nền:", saveErr);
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
  if (!store.advances) store.advances = [...DEFAULT_ADVANCES];

  const idx = store.advances.findIndex((a) => a.id === id);
  if (idx === -1) {
    return { data: null, error: "Không tìm thấy yêu cầu tạm ứng" };
  }

  const adv = store.advances[idx];
  const now = new Date().toISOString();
  const dateStr = (adv.created_at || now).slice(0, 10).replace(/-/g, "");
  const cleanEmpCode = (adv.employee_code || "NV").trim().toUpperCase();
  const txnCode = adv.transaction_code || `EWA-${dateStr}-${cleanEmpCode}`;

  let emailResult: EmailSendResult | undefined;

  // Khi kế toán duyệt chi hoặc xác nhận giải ngân thành công:
  if (status === "approved" || status === "disbursed") {
    try {
      // 1. Lấy thông tin tài khoản và cấu hình nhận thông báo của nhân viên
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

      // 2. Gửi email thông báo HTML qua Email Service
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

  store.advances[idx] = updated;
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

  // Kiểm tra số lần tạm ứng trong tháng (tối đa 2 lần/tháng)
  const currentMonthAdvances = store.advances.filter(
    (a) =>
      (a.employee_id === params.employee_id || a.employee_code === params.employee_code) &&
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
  if (!store.advances) store.advances = [...DEFAULT_ADVANCES];

  const idx = store.advances.findIndex((a) => a.id === params.id);
  if (idx === -1) {
    return { data: null, error: "Không tìm thấy yêu cầu tạm ứng" };
  }

  const adv = store.advances[idx];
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

  // Ghi log kiểm toán nếu có thay đổi số tiền duyệt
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

  // Ghi log kiểm toán nếu đổi trạng thái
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

  // Ghi log kiểm toán nếu đổi kỳ khấu trừ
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

  store.advances[idx] = updated;
  saveDataFile(store);
  return { data: updated, emailResult, error: null };
}

export async function deleteSalaryAdvance(id: string): Promise<{ success: boolean; error: string | null }> {
  const store = ensureDataFile();
  if (!store.advances) store.advances = [...DEFAULT_ADVANCES];
  const idx = store.advances.findIndex((a) => a.id === id);
  if (idx === -1) {
    return { success: false, error: "Không tìm thấy yêu cầu tạm ứng" };
  }
  store.advances.splice(idx, 1);
  saveDataFile(store);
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

  const txnCode = generateTransactionCode("SAL");
  const amount = params.netSalary || 15000000;
  const reviewer = params.reviewer || "Kế toán trưởng";
  const profileRecord = profile as unknown as Record<string, unknown>;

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
      disbursedAt: `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN")}`,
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

  // 1. Thử lấy từ Supabase nếu có cấu hình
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
          id: u.id,
          username: u.username || u.email?.split("@")[0] || "user",
          email: u.email || "",
          full_name: u.full_name || u.username || "",
          employee_code: u.employee_code || "",
          role: u.role || "EMPLOYEE",
          department: u.department || "",
          position: u.position || "",
          phoneNumber: u.phone_number ?? u.phone ?? null,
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
          created_at: u.created_at,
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
          id: emp.id,
          username: emp.username,
          email: emp.email || "",
          full_name: emp.full_name || emp.username,
          employee_code: emp.employee_code || "",
          role: emp.role || "EMPLOYEE",
          department: emp.department || "",
          position: emp.position || "",
          phoneNumber: emp.phone_number ?? emp.phone ?? null,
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
          created_at: emp.created_at,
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

  const nowIso = new Date().toISOString();

  // 1. Cập nhật local file company-data.json
  const store = ensureDataFile();
  const lower = identifier.toLowerCase();
  let empIdx = store.employees.findIndex(
    (e) =>
      e.id === identifier ||
      e.username.toLowerCase() === lower ||
      (e.employee_code && e.employee_code.toLowerCase() === lower) ||
      (e.email && e.email.toLowerCase() === lower)
  );

  // Kiểm tra xác thực mật khẩu cũ nếu người dùng yêu cầu đổi mật khẩu
  if (passwordVal !== undefined) {
    if (!passwordVal || passwordVal.length < 6) {
      return { data: null, error: "Mật khẩu mới phải có tối thiểu 6 ký tự." };
    }

    const existingEmp = empIdx !== -1 ? store.employees[empIdx] : null;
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

  // Nếu chưa có trong store (ví dụ tài khoản admin mới hoặc tài khoản từ Supabase/session)
  if (empIdx === -1) {
    const isSuperAdmin = lower === "admin" || identifier === DEFAULT_EMPLOYEES[0].id;
    const baseEmp: CompanyEmployee = isSuperAdmin ? { ...DEFAULT_EMPLOYEES[0] } : {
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
    store.employees.unshift(baseEmp);
    empIdx = 0;
  }

  if (empIdx !== -1) {
    const existing = store.employees[empIdx];
    const updatedEmp: CompanyEmployee = {
      ...existing,
      phone: phoneNumberVal !== undefined ? (phoneNumberVal || "") : existing.phone,
      phoneNumber: phoneNumberVal !== undefined ? phoneNumberVal : existing.phoneNumber,
      phone_number: phoneNumberVal !== undefined ? phoneNumberVal : existing.phone_number,
      bankName: bankNameVal !== undefined ? bankNameVal : existing.bankName,
      bank_name: bankNameVal !== undefined ? bankNameVal : existing.bank_name,
      bankAccountNumber: bankAccNumVal !== undefined ? bankAccNumVal : existing.bankAccountNumber,
      bank_account_number: bankAccNumVal !== undefined ? bankAccNumVal : existing.bank_account_number,
      bankAccountName: bankAccNameVal !== undefined ? bankAccNameVal : existing.bankAccountName,
      bank_account_name: bankAccNameVal !== undefined ? bankAccNameVal : existing.bank_account_name,
      emailNotifications: emailNotifVal !== undefined ? emailNotifVal : existing.emailNotifications,
      email_notifications: emailNotifVal !== undefined ? emailNotifVal : existing.email_notifications,
      smsNotifications: smsNotifVal !== undefined ? smsNotifVal : existing.smsNotifications,
      sms_notifications: smsNotifVal !== undefined ? smsNotifVal : existing.sms_notifications,
      full_name: fullNameVal !== undefined ? (fullNameVal || existing.full_name) : existing.full_name,
      password: passwordVal !== undefined ? (passwordVal || existing.password) : existing.password,
      updated_at: nowIso,
    };
    store.employees[empIdx] = updatedEmp;

    // Đồng bộ lập tức thông tin ngân hàng mới sang toàn bộ các đơn tạm ứng của nhân viên này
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
  }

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


