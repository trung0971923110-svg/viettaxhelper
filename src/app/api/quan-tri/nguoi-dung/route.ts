import { NextResponse } from "next/server";
import { authorizeRoles, normalizeRole } from "@/lib/xac-thuc";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { UserRole } from "@/types/cham-cong";
import path from "path";
import fs from "fs";

const DATA_FILE_PATH = path.join(process.cwd(), "data", "company-data.json");

interface LocalStore {
  employees: Array<Record<string, unknown>>;
}

function getLocalData(): LocalStore {
  try {
    if (fs.existsSync(DATA_FILE_PATH)) {
      return JSON.parse(fs.readFileSync(DATA_FILE_PATH, "utf-8")) as LocalStore;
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

interface AccountItem {
  id: string;
  name: string;
  full_name: string;
  username: string | null;
  employee_code: string | null;
  email: string;
  role: UserRole;
  department: string;
  position: string;
  status: string;
  created_at: string;
  source: string;
}

/**
 * GET /api/admin/users
 * Lấy danh sách tất cả tài khoản trong hệ thống từ SQL Server
 * Yêu cầu: Quyền SUPER_ADMIN
 */
export const GET = authorizeRoles("SUPER_ADMIN")(async (_request, _context, adminUser) => {
  try {
    const accountsMap = new Map<string, AccountItem>();

    // 1. Đọc từ SQL Server bảng nguoi_dung và nhan_vien
    try {
      const pool = await getSqlPool();

      // Bảng nguoi_dung
      const usersRes = await pool.request().query(`
        SELECT id, email, username, full_name, role, department, position, status, created_at 
        FROM nguoi_dung 
        ORDER BY created_at DESC
      `);

      for (const u of usersRes.recordset as Array<Record<string, unknown>>) {
        const role = normalizeRole(u.role as string);
        const email = (u.email as string) || "";
        const id = (u.id as string) || "";
        const key = email ? `email:${email.toLowerCase()}` : `id:${id}`;
        accountsMap.set(key, {
          id,
          name: (u.full_name as string) || (u.username as string) || email || "Người dùng",
          full_name: (u.full_name as string) || (u.username as string) || email || "Người dùng",
          username: (u.username as string) || (email ? email.split("@")[0] : null),
          employee_code: null,
          email,
          role,
          department: (u.department as string) || "Ban Giám Đốc",
          position: (u.position as string) || "Thành viên",
          status: (u.status as string) || "active",
          created_at: u.created_at ? new Date(u.created_at as string).toISOString() : new Date().toISOString(),
          source: "sql_nguoi_dung",
        });
      }

      // Bảng nhan_vien
      const empRes = await pool.request().query(`
        SELECT id, username, employee_code, full_name, email, role, department, position, status, created_at 
        FROM nhan_vien 
        ORDER BY created_at DESC
      `);

      for (const e of empRes.recordset as Array<Record<string, unknown>>) {
        const role = normalizeRole(e.role as string);
        const email = (e.email as string) || "";
        const username = (e.username as string) || "";
        const employeeCode = (e.employee_code as string) || (username ? username.toUpperCase() : null);
        const emailKey = email ? `email:${email.toLowerCase()}` : null;
        const userKey = `user:${username.toLowerCase()}`;

        const existingKey = emailKey && accountsMap.has(emailKey) ? emailKey : null;

        if (existingKey) {
          const existing = accountsMap.get(existingKey)!;
          accountsMap.set(existingKey, {
            ...existing,
            id: (e.id as string) || existing.id,
            username: username || existing.username,
            employee_code: employeeCode || existing.employee_code,
            role: e.role ? role : existing.role,
            department: (e.department as string) || existing.department,
            position: (e.position as string) || existing.position,
            status: (e.status as string) || existing.status,
          });
        } else {
          accountsMap.set(userKey, {
            id: (e.id as string) || "",
            name: (e.full_name as string) || "",
            full_name: (e.full_name as string) || "",
            username,
            employee_code: employeeCode,
            email: email || `${username}@company.local`,
            role,
            department: (e.department as string) || "Chưa phân bổ",
            position: (e.position as string) || "Nhân viên",
            status: (e.status as string) || "active",
            created_at: e.created_at ? new Date(e.created_at as string).toISOString() : new Date().toISOString(),
            source: "sql_nhan_vien",
          });
        }
      }
    } catch (err) {
      console.warn("Lỗi đọc tài khoản từ SQL Server:", err);
    }

    // 2. Fallback từ local JSON nếu map vẫn trống
    if (accountsMap.size === 0) {
      const store = getLocalData();
      for (const e of store.employees || []) {
        const role = normalizeRole(e.role as string);
        const id = (e.id as string) || "";
        const username = (e.username as string) || "";
        accountsMap.set(`local:${id}`, {
          id,
          name: (e.full_name as string) || "",
          full_name: (e.full_name as string) || "",
          username,
          employee_code: (e.employee_code as string) || (username ? username.toUpperCase() : null),
          email: (e.email as string) || `${username}@company.local`,
          role,
          department: (e.department as string) || "Phòng Kỹ Thuật",
          position: (e.position as string) || "Nhân viên",
          status: (e.status as string) || "active",
          created_at: e.created_at ? new Date(e.created_at as string).toISOString() : new Date().toISOString(),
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
 * Tạo mới tài khoản và lưu vào SQL Server table nhan_vien
 * Yêu cầu: Quyền SUPER_ADMIN
 */
export const POST = authorizeRoles("SUPER_ADMIN")(async (request, _context) => {
  try {
    const body = (await request.json()) as Record<string, unknown>;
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

    const effectiveName = String(full_name || name || "").trim();
    if (!effectiveName) {
      return NextResponse.json(
        { success: false, message: "Họ và tên nhân viên là bắt buộc." },
        { status: 400 }
      );
    }

    const trimmedUsername = String(username || (typeof email === "string" ? email.split("@")[0] : "") || "").trim().toLowerCase();
    if (!trimmedUsername) {
      return NextResponse.json(
        { success: false, message: "Tên đăng nhập là bắt buộc." },
        { status: 400 }
      );
    }

    const normalizedRole = normalizeRole(role as string);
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

    const effectiveEmail = String(email || `${trimmedUsername}@company.local`).trim().toLowerCase();
    const effectiveCode = typeof employee_code === "string" && employee_code.trim() ? employee_code.trim() : `NV${String(Date.now()).slice(-4)}`;

    const permissions =
      normalizedRole === "SUPER_ADMIN"
        ? ["ALL", "cham_cong", "xem_luong", "quan_ly_cham_cong", "quan_ly_nhan_su", "tinh_luong_hang_loat", "duyet_tam_ung"]
        : normalizedRole === "ACCOUNTANT"
        ? ["cham_cong", "xem_luong", "quan_ly_cham_cong", "tinh_luong_hang_loat", "duyet_tam_ung"]
        : normalizedRole === "DEPARTMENT_HEAD"
        ? ["cham_cong", "xem_luong", "quan_ly_cham_cong"]
        : ["cham_cong", "xem_luong"];

    // 1. Kiểm tra tài khoản đã tồn tại chưa trên SQL Server
    try {
      const pool = await getSqlPool();
      const dupReq = pool.request();
      dupReq.input("uname", sql.NVarChar(100), trimmedUsername);
      dupReq.input("email", sql.NVarChar(255), effectiveEmail);

      const dupCheck = await dupReq.query(`
        SELECT TOP 1 id, username FROM nhan_vien WHERE username = @uname OR email = @email
      `);

      if (dupCheck.recordset.length > 0) {
        return NextResponse.json(
          { success: false, message: `Tên đăng nhập "${trimmedUsername}" hoặc email đã tồn tại.` },
          { status: 409 }
        );
      }

      // 2. Chèn vào SQL Server bảng nhan_vien
      const newEmpId = `emp-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const insReq = pool.request();
      insReq.input("id", sql.NVarChar(100), newEmpId);
      insReq.input("username", sql.NVarChar(100), trimmedUsername);
      insReq.input("password", sql.NVarChar(255), String(password).trim() || "123456");
      insReq.input("full_name", sql.NVarChar(255), effectiveName);
      insReq.input("employee_code", sql.NVarChar(255), effectiveCode);
      insReq.input("email", sql.NVarChar(255), effectiveEmail);
      insReq.input("phone", sql.NVarChar(255), String(phone || "").trim());
      insReq.input("role", sql.NVarChar(100), normalizedRole);
      insReq.input("department", sql.NVarChar(255), String(department || "").trim());
      insReq.input("position", sql.NVarChar(255), String(position || "").trim());
      insReq.input("base_salary", sql.Decimal(18, 2), Number(base_salary) || 12000000);
      insReq.input("permissions", sql.NVarChar(sql.MAX), JSON.stringify(permissions));
      insReq.input("status", sql.NVarChar(100), "active");

      await insReq.query(`
        INSERT INTO nhan_vien (
          id, username, password, full_name, employee_code, email, phone, 
          role, department, position, base_salary, permissions, status, created_at, updated_at
        ) VALUES (
          @id, @username, @password, @full_name, @employee_code, @email, @phone, 
          @role, @department, @position, @base_salary, @permissions, @status, GETDATE(), GETDATE()
        );
      `);

      // 3. Đồng bộ vào local store company-data.json
      const store = getLocalData();
      if (!store.employees) store.employees = [];
      const newEmpObj: Record<string, unknown> = {
        id: newEmpId,
        username: trimmedUsername,
        password: String(password).trim() || "123456",
        full_name: effectiveName,
        employee_code: effectiveCode,
        email: effectiveEmail,
        phone: String(phone || "").trim(),
        role: normalizedRole,
        department: String(department || "").trim(),
        position: String(position || "").trim(),
        base_salary: Number(base_salary) || 12000000,
        salary: Number(base_salary) || 12000000,
        permissions,
        status: "active",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const existIdx = store.employees.findIndex((e) => e.id === newEmpId || e.username === trimmedUsername);
      if (existIdx >= 0) {
        store.employees[existIdx] = newEmpObj;
      } else {
        store.employees.unshift(newEmpObj);
      }
      saveLocalData(store);

      return NextResponse.json(
        {
          success: true,
          message: `Đã tạo tài khoản thành công cho ${effectiveName} với vai trò ${normalizedRole}.`,
          user: {
            id: newEmpId,
            name: effectiveName,
            full_name: effectiveName,
            username: trimmedUsername,
            email: effectiveEmail,
            role: normalizedRole,
            department: String(department),
            position: String(position),
            status: "active",
            created_at: new Date().toISOString(),
          },
        },
        { status: 201 }
      );
    } catch (dbErr: unknown) {
      console.warn("Lỗi ghi SQL Server:", dbErr);
      return NextResponse.json(
        {
          success: false,
          message: "Lỗi kết nối cơ sở dữ liệu: " + (dbErr instanceof Error ? dbErr.message : String(dbErr)),
        },
        { status: 500 }
      );
    }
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
