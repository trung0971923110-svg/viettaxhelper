import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  CompanyEmployee,
  AttendanceRecord,
  Department,
  AttendanceAdjustmentRequest,
  SalaryAdvanceRequest,
  UserProfile,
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
    id: "admin-system",
    username: "admin",
    password: "Admin123",
    full_name: "Quản trị viên Hệ thống (Super Admin)",
    employee_code: "ADMIN01",
    email: "admin@company.local",
    phone: "0901234567",
    role: "SUPER_ADMIN",
    department: "Ban Giám Đốc",
    position: "Tổng Quản Trị Hệ Thống",
    base_salary: 35000000,
    permissions: ["ALL", "cham_cong", "xem_luong", "quan_ly_cham_cong", "quan_ly_nhan_su", "tinh_luong_hang_loat", "duyet_tam_ung"],
    status: "active",
    created_at: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "emp-nv001",
    username: "nv_nguyenvana",
    password: "123456",
    full_name: "Nguyễn Văn A",
    employee_code: "NV001",
    email: "nguyenvana@company.local",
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
    id: "emp-nv002",
    username: "nv_tranthib",
    password: "123456",
    full_name: "Trần Thị B",
    employee_code: "NV002",
    email: "tranthib@company.local",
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
    id: "emp-nv003",
    username: "nv_levanc",
    password: "123456",
    full_name: "Lê Văn C",
    employee_code: "NV003",
    email: "levanc@company.local",
    phone: "0934567890",
    role: "EMPLOYEE",
    department: "Phòng Kỹ Thuật",
    position: "Kỹ sư phần mềm",
    base_salary: 16000000,
    permissions: ["cham_cong", "xem_luong"],
    status: "active",
    created_at: "2026-03-01T08:00:00.000Z",
  },
];

export const DEFAULT_DEPARTMENTS: Department[] = [
  {
    id: "dept-tech",
    code: "KT-TECH",
    name: "Phòng Kỹ Thuật",
    description: "Phát triển giải pháp công nghệ, hệ thống phần mềm và hạ tầng kỹ thuật",
    head_employee_id: "emp-nv001",
    head_employee_name: "Nguyễn Văn A",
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
    head_employee_id: "emp-nv002",
    head_employee_name: "Trần Thị B",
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

export const DEFAULT_ADJUSTMENTS: AttendanceAdjustmentRequest[] = [
  {
    id: "adj-001",
    employee_id: "emp-nv001",
    employee_name: "Nguyễn Văn A",
    employee_code: "NV001",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-28",
    check_in_proposed: "08:15:00",
    check_out_proposed: "17:45:00",
    reason_type: "forgot_card",
    reason_detail: "Tôi để quên thẻ nhân viên ở nhà, đã có mặt làm việc đúng 08:15 cùng nhóm Kỹ thuật.",
    status: "pending",
    created_at: "2026-09-28T18:00:00.000Z",
  },
  {
    id: "adj-002",
    employee_id: "emp-nv002",
    employee_name: "Trần Thị B",
    employee_code: "NV002",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-25",
    check_in_proposed: "08:25:00",
    check_out_proposed: "18:00:00",
    reason_type: "business_trip",
    reason_detail: "Buổi sáng đi nộp hồ sơ quyết toán thuế tại Cục Thuế nên đến công ty muộn, chiều về đúng giờ.",
    status: "approved",
    approved_by: "Quản trị viên (Admin)",
    reviewed_at: "2026-09-26T09:00:00.000Z",
    created_at: "2026-09-25T18:30:00.000Z",
  },
];

export const DEFAULT_ADVANCES: SalaryAdvanceRequest[] = [
  {
    id: "ewa-001",
    employee_id: "emp-nv001",
    employee_name: "Nguyễn Văn A",
    employee_code: "NV001",
    department: "Phòng Kỹ Thuật",
    month: "2026-09",
    accrued_days: 20,
    accrued_salary: 16363636,
    max_advance_limit: 11454545,
    advance_amount: 3000000,
    reason: "Thanh toán viện phí gia đình đột xuất",
    status: "pending",
    created_at: "2026-09-27T10:15:00.000Z",
  },
  {
    id: "ewa-002",
    employee_id: "emp-nv002",
    employee_name: "Trần Thị B",
    employee_code: "NV002",
    department: "Phòng Kế Toán - Tài Chính",
    month: "2026-09",
    accrued_days: 18,
    accrued_salary: 12272727,
    max_advance_limit: 8590909,
    advance_amount: 2500000,
    reason: "Đóng học phí đầu năm cho con",
    status: "approved",
    approved_by: "Quản trị viên (Admin)",
    reviewed_at: "2026-09-28T14:00:00.000Z",
    created_at: "2026-09-28T08:30:00.000Z",
  },
];

interface CompanyDataStore {
  employees: CompanyEmployee[];
  attendance: AttendanceRecord[];
  departments?: Department[];
  adjustments?: AttendanceAdjustmentRequest[];
  advances?: SalaryAdvanceRequest[];
}

function ensureDataFile(): CompanyDataStore {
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
      };
      fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(initial, null, 2), "utf-8");
      return initial;
    }
    const content = fs.readFileSync(DATA_FILE_PATH, "utf-8");
    const parsed = JSON.parse(content);

    let changed = false;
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
    };
  }
}

function saveDataFile(data: CompanyDataStore) {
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

export async function getEmployees(): Promise<CompanyEmployee[]> {
  // Ưu tiên đọc từ Supabase nếu đã cấu hình
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("company_employees")
        .select("*")
        .order("created_at", { ascending: false });

      if (!error && data && data.length > 0) {
        return data as CompanyEmployee[];
      }
    } catch (err) {
      console.warn("Không kết nối được bảng company_employees trên Supabase, dùng dữ liệu dự phòng:", err);
    }
  }

  // Fallback đọc dữ liệu local
  const store = ensureDataFile();
  return store.employees;
}

export async function getEmployeeByUsername(username: string): Promise<CompanyEmployee | null> {
  const normalized = (username || "").trim().toLowerCase();
  
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from("company_employees")
        .select("*")
        .ilike("username", normalized)
        .maybeSingle();

      if (!error && data) {
        return data as CompanyEmployee;
      }
    } catch {}
  }

  const store = ensureDataFile();
  const found = store.employees.find((e) => e.username.toLowerCase() === normalized);
  return found || null;
}

export async function createEmployee(payload: Partial<CompanyEmployee>): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  if (!payload.username || !payload.password || !payload.full_name) {
    return { data: null, error: "Vui lòng điền đầy đủ Tên đăng nhập, Mật khẩu và Họ tên." };
  }

  const newEmp: CompanyEmployee = {
    id: `emp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    username: payload.username.trim().toLowerCase(),
    password: payload.password,
    full_name: payload.full_name.trim(),
    employee_code: payload.employee_code?.trim() || `NV${String(Date.now()).slice(-4)}`,
    email: payload.email?.trim() || `${payload.username.trim().toLowerCase()}@company.local`,
    phone: payload.phone?.trim() || "",
    role: payload.role || "employee",
    department: payload.department || "Nhân sự",
    position: payload.position || "Nhân viên",
    base_salary: Number(payload.base_salary) || 10000000,
    permissions: payload.permissions || ["cham_cong", "xem_luong"],
    status: payload.status || "active",
    created_at: new Date().toISOString(),
  };

  // Kiểm tra trùng username trong local
  const store = ensureDataFile();
  if (store.employees.some((e) => e.username.toLowerCase() === newEmp.username)) {
    return { data: null, error: `Tên đăng nhập "${newEmp.username}" đã tồn tại.` };
  }

  // Lưu vào local
  store.employees.unshift(newEmp);
  saveDataFile(store);

  // Đồng bộ lên Supabase nếu có
  if (isSupabaseConfigured) {
    try {
      const { error: sbErr } = await supabase.from("company_employees").insert([newEmp]);
      if (sbErr) {
        console.warn("Lưu lên Supabase thất bại, dữ liệu đã được lưu an toàn tại máy chủ:", sbErr.message);
      }
    } catch (e: any) {
      console.warn("Ngoại lệ Supabase:", e?.message);
    }
  }

  return { data: newEmp, error: null };
}

export async function updateEmployee(id: string, payload: Partial<CompanyEmployee>): Promise<{ data: CompanyEmployee | null; error: string | null }> {
  const store = ensureDataFile();
  const idx = store.employees.findIndex((e) => e.id === id);

  if (idx === -1) {
    return { data: null, error: "Không tìm thấy nhân viên cần sửa" };
  }

  const updated: CompanyEmployee = {
    ...store.employees[idx],
    ...payload,
    updated_at: new Date().toISOString(),
  };

  store.employees[idx] = updated;
  saveDataFile(store);

  // Cập nhật Supabase
  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_employees").update(payload).eq("id", id);
    } catch {}
  }

  return { data: updated, error: null };
}

export async function deleteEmployee(id: string): Promise<{ success: boolean; error: string | null }> {
  const store = ensureDataFile();
  const emp = store.employees.find((e) => e.id === id);

  if (emp && emp.username === "admin") {
    return { success: false, error: "Không thể xóa tài khoản Quản trị viên tối cao (admin)!" };
  }

  store.employees = store.employees.filter((e) => e.id !== id);
  saveDataFile(store);

  // Xóa trên Supabase
  if (isSupabaseConfigured) {
    try {
      await supabase.from("company_employees").delete().eq("id", id);
    } catch {}
  }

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
  const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
  const nowTime = new Date().toTimeString().split(" ")[0]; // HH:mm:ss

  const store = ensureDataFile();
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
  const today = new Date().toISOString().split("T")[0];
  const nowTime = new Date().toTimeString().split(" ")[0];

  const store = ensureDataFile();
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

  // Tính số lượng nhân sự và tổng quỹ lương cho từng phòng ban
  return departments.map((dept) => {
    const members = store.employees.filter((e) => e.department === dept.name && e.status !== "locked");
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
  return store.advances || DEFAULT_ADVANCES;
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
  const txnCode = adv.transaction_code || generateTransactionCode("EWA");

  let emailResult: EmailSendResult | undefined;

  // Khi kế toán duyệt chi hoặc xác nhận giải ngân thành công:
  if (status === "approved" || status === "disbursed") {
    try {
      // 1. Lấy thông tin tài khoản và cấu hình nhận thông báo của nhân viên
      const profile = await getUserProfile(adv.employee_id);

      const recipientEmail = profile?.email || `${adv.employee_code.toLowerCase()}@company.local`;
      const recipientName = profile?.full_name || adv.employee_name;
      const bankName = profile?.bankName || (profile as any)?.bank_name || "Tài khoản nhận lương";
      const bankAccountNumber =
        profile?.bankAccountNumber || (profile as any)?.bank_account_number || "Theo hồ sơ ngân sự";
      const bankAccountName =
        profile?.bankAccountName ||
        (profile as any)?.bank_account_name ||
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

  const txnCode = generateTransactionCode("SAL");
  const amount = params.netSalary || 15000000;
  const reviewer = params.reviewer || "Kế toán trưởng";

  let emailResult: EmailSendResult | undefined;
  try {
    emailResult = await sendPaymentDisbursementEmail({
      recipientEmail: profile.email,
      recipientName: profile.full_name,
      type: "SALARY",
      amount,
      bankName: profile.bankName || (profile as any)?.bank_name || "Ngân hàng liên kết",
      bankAccountNumber:
        profile.bankAccountNumber || (profile as any)?.bank_account_number || "Tài khoản nhận lương",
      bankAccountName:
        profile.bankAccountName ||
        (profile as any)?.bank_account_name ||
        profile.full_name.toUpperCase(),
      transactionCode: txnCode,
      period: `Lương Tháng ${params.month.slice(5)}/${params.month.slice(0, 4)}`,
      reviewerName: reviewer,
      disbursedAt: `${new Date().toLocaleDateString("vi-VN")} ${new Date().toLocaleTimeString("vi-VN")}`,
      reason: params.note || "Chi trả tiền lương thực lĩnh qua tài khoản ngân hàng",
      emailNotificationsEnabled: profile.emailNotifications,
    });
  } catch (err: any) {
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
 * "Nguyễn Văn A" -> "NGUYEN VAN A"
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

  const nowIso = new Date().toISOString();

  // 1. Cập nhật local file company-data.json
  const store = ensureDataFile();
  const lower = identifier.toLowerCase();
  const empIdx = store.employees.findIndex(
    (e) =>
      e.id === identifier ||
      e.username.toLowerCase() === lower ||
      (e.email && e.email.toLowerCase() === lower)
  );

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
      updated_at: nowIso,
    };
    store.employees[empIdx] = updatedEmp;
    saveDataFile(store);
  }

  // 2. Cập nhật Supabase nếu có kết nối
  if (isSupabaseConfigured) {
    try {
      const updateData: Record<string, any> = { updated_at: nowIso };
      if (phoneNumberVal !== undefined) {
        updateData.phone_number = phoneNumberVal;
        updateData.phone = phoneNumberVal;
      }
      if (bankNameVal !== undefined) updateData.bank_name = bankNameVal;
      if (bankAccNumVal !== undefined) updateData.bank_account_number = bankAccNumVal;
      if (bankAccNameVal !== undefined) updateData.bank_account_name = bankAccNameVal;
      if (emailNotifVal !== undefined) updateData.email_notifications = emailNotifVal;
      if (smsNotifVal !== undefined) updateData.sms_notifications = smsNotifVal;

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


