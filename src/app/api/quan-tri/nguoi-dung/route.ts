import { NextResponse } from "next/server";
import { authorizeRoles, normalizeRole } from "@/lib/xac-thuc";
import { supabase, isSupabaseConfigured } from "@/lib/ket-noi-supabase";
import { UserRole } from "@/types/cham-cong";
import path from "path";
import fs from "fs";

const DATA_FILE_PATH = path.join(process.cwd(), "data", "company-data.json");

function getLocalData() {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      return JSON.parse(fs.readFileSync(DATA_FILE_PATH, "utf-8"));
    }
  } catch (e) {
    console.warn("Lỗi đọc local store:", e);
  }
  return { employees: [] };
}

function saveLocalData(data: unknown) {
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    console.warn("Lỗi ghi local store:", e);
  }
}

/**
 * GET /api/admin/users
 * Lấy danh sách tất cả tài khoản trong hệ thống (id, tên, email, role, phòng ban)
 * Yêu cầu: Quyền SUPER_ADMIN
 */
export const GET = authorizeRoles("SUPER_ADMIN")(async (_request, _context, adminUser) => {
  try {
    const accountsMap = new Map<string, any>();

    // 1. Đọc từ bảng public.users trên Supabase (các tài khoản liên kết Auth)
    if (isSupabaseConfigured) {
      try {
        const { data: usersData, error: uErr } = await supabase
          .from("users")
          .select("id, email, username, full_name, role, department, position, status, created_at")
          .order("created_at", { ascending: false });

        if (!uErr && usersData) {
          for (const u of usersData) {
            const role = normalizeRole(u.role);
            const key = u.email ? `email:${u.email.toLowerCase()}` : `id:${u.id}`;
            accountsMap.set(key, {
              id: u.id,
              name: u.full_name || u.username || u.email || "Người dùng",
              full_name: u.full_name || u.username || u.email || "Người dùng",
              username: u.username || (u.email ? u.email.split("@")[0] : null),
              email: u.email || "",
              role,
              department: u.department || "Ban Giám Đốc",
              position: u.position || "Thành viên",
              status: u.status || "active",
              created_at: u.created_at || new Date().toISOString(),
              source: "supabase_users",
            });
          }
        }
      } catch (err) {
        console.warn("Lỗi lấy dữ liệu từ bảng users:", err);
      }

      // 2. Đọc từ bảng public.company_employees trên Supabase (nhân sự nội bộ công ty)
      try {
        const { data: empData, error: eErr } = await supabase
          .from("company_employees")
          .select("id, username, full_name, email, role, department, position, status, created_at")
          .order("created_at", { ascending: false });

        if (!eErr && empData) {
          for (const e of empData) {
            const role = normalizeRole(e.role);
            const emailKey = e.email ? `email:${e.email.toLowerCase()}` : null;
            const userKey = `user:${e.username.toLowerCase()}`;

            // Nếu đã tồn tại tài khoản có email này trong map thì cập nhật thêm thông tin
            const existingKey = (emailKey && accountsMap.has(emailKey)) ? emailKey : null;

            if (existingKey) {
              const existing = accountsMap.get(existingKey);
              accountsMap.set(existingKey, {
                ...existing,
                username: e.username,
                department: e.department || existing.department,
                position: e.position || existing.position,
                status: e.status || existing.status,
              });
            } else {
              accountsMap.set(userKey, {
                id: e.id,
                name: e.full_name,
                full_name: e.full_name,
                username: e.username,
                email: e.email || `${e.username}@company.local`,
                role,
                department: e.department || "Chưa phân bổ",
                position: e.position || "Nhân viên",
                status: e.status || "active",
                created_at: e.created_at || new Date().toISOString(),
                source: "company_employees",
              });
            }
          }
        }
      } catch (err) {
        console.warn("Lỗi lấy dữ liệu từ bảng company_employees:", err);
      }
    }

    // 3. Fallback từ local JSON nếu map vẫn trống
    if (accountsMap.size === 0) {
      const store = getLocalData();
      for (const e of store.employees || []) {
        const role = normalizeRole(e.role);
        accountsMap.set(`local:${e.id}`, {
          id: e.id,
          name: e.full_name,
          full_name: e.full_name,
          username: e.username,
          email: e.email || `${e.username}@company.local`,
          role,
          department: e.department || "Phòng Kỹ Thuật",
          position: e.position || "Nhân viên",
          status: e.status || "active",
          created_at: e.created_at || new Date().toISOString(),
          source: "local_store",
        });
      }
    }

    const users = Array.from(accountsMap.values());

    return NextResponse.json({
      success: true,
      count: users.length,
      requester: {
        id: adminUser.id,
        role: adminUser.role,
      },
      users,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý lấy danh sách tài khoản",
      },
      { status: 500 }
    );
  }
});

/**
 * POST /api/admin/users
 * Tạo mới tài khoản và gán role ban đầu
 * Yêu cầu: Quyền SUPER_ADMIN
 */
export const POST = authorizeRoles("SUPER_ADMIN")(async (request, _context, adminUser) => {
  try {
    const body = await request.json();
    const {
      username,
      password = "123456",
      full_name,
      name,
      email,
      role = "EMPLOYEE",
      department = "Phòng Kỹ Thuật",
      position = "Nhân viên",
      base_salary = 15000000,
      phone = "",
      employee_code,
    } = body;

    const effectiveName = (full_name || name || "").trim();
    if (!effectiveName) {
      return NextResponse.json(
        { success: false, message: "Họ và tên nhân viên là bắt buộc." },
        { status: 400 }
      );
    }

    const trimmedUsername = (username || email?.split("@")[0] || "").trim().toLowerCase();
    if (!trimmedUsername) {
      return NextResponse.json(
        { success: false, message: "Tên đăng nhập là bắt buộc." },
        { status: 400 }
      );
    }

    const normalizedRole = normalizeRole(role);
    const validRoles: UserRole[] = ["SUPER_ADMIN", "ACCOUNTANT", "DEPARTMENT_HEAD", "EMPLOYEE"];
    if (!validRoles.includes(normalizedRole)) {
      return NextResponse.json(
        {
          success: false,
          message: `Role không hợp lệ. Các role được phép: ${validRoles.join(", ")}`,
        },
        { status: 400 }
      );
    }

    const effectiveEmail = (email || `${trimmedUsername}@company.local`).trim().toLowerCase();
    const effectiveCode = employee_code?.trim() || `NV${String(Date.now()).slice(-4)}`;

    // Phân quyền chi tiết theo vai trò
    const permissions =
      normalizedRole === "SUPER_ADMIN"
        ? ["ALL", "cham_cong", "xem_luong", "quan_ly_cham_cong", "quan_ly_nhan_su", "tinh_luong_hang_loat", "duyet_tam_ung"]
        : normalizedRole === "ACCOUNTANT"
        ? ["cham_cong", "xem_luong", "quan_ly_cham_cong", "tinh_luong_hang_loat", "duyet_tam_ung"]
        : normalizedRole === "DEPARTMENT_HEAD"
        ? ["cham_cong", "xem_luong", "quan_ly_cham_cong"]
        : ["cham_cong", "xem_luong"];

    // 1. Kiểm tra tài khoản đã tồn tại chưa
    if (isSupabaseConfigured) {
      const { data: existingEmp } = await supabase
        .from("company_employees")
        .select("id, username")
        .ilike("username", trimmedUsername)
        .maybeSingle();

      if (existingEmp) {
        return NextResponse.json(
          { success: false, message: `Tên đăng nhập "${trimmedUsername}" đã tồn tại.` },
          { status: 409 }
        );
      }
    }

    const newEmpId = `emp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newRecord = {
      id: newEmpId,
      username: trimmedUsername,
      password: String(password).trim() || "123456",
      full_name: effectiveName,
      employee_code: effectiveCode,
      email: effectiveEmail,
      phone: phone?.trim() || "",
      role: normalizedRole,
      department: department.trim(),
      position: position.trim(),
      base_salary: Number(base_salary) || 12000000,
      permissions,
      status: "active",
      created_at: new Date().toISOString(),
    };

    // 2. Lưu vào Supabase bảng company_employees
    if (isSupabaseConfigured) {
      try {
        const { error: sbErr } = await supabase.from("company_employees").insert([newRecord]);
        if (sbErr) {
          console.warn("Lỗi insert company_employees trên Supabase:", sbErr.message);
        }
      } catch (err: unknown) {
        console.warn("Ngoại lệ khi insert Supabase:", (err instanceof Error ? err.message : String(err)));
      }
    }

    // 3. Lưu vào local JSON store
    const store = getLocalData();
    store.employees = store.employees || [];
    store.employees.unshift(newRecord);
    saveLocalData(store);

    return NextResponse.json(
      {
        success: true,
        message: `Đã tạo tài khoản thành công cho ${effectiveName} với vai trò ${normalizedRole}.`,
        user: {
          id: newRecord.id,
          name: newRecord.full_name,
          full_name: newRecord.full_name,
          username: newRecord.username,
          email: newRecord.email,
          role: newRecord.role,
          department: newRecord.department,
          position: newRecord.position,
          status: newRecord.status,
          created_at: newRecord.created_at,
        },
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    return NextResponse.json(
      {
        success: false,
        message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý tạo tài khoản",
      },
      { status: 500 }
    );
  }
});
