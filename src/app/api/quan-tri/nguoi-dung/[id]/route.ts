import { NextResponse } from "next/server";
import { authorizeRoles, normalizeRole } from "@/lib/xac-thuc";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { updateEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";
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

/**
 * PATCH /api/admin/users/:id
 * Cập nhật thông tin nhân viên trên SQL Server (bảng nhan_vien)
 */
export const PATCH = authorizeRoles("SUPER_ADMIN")(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
    _adminUser
  ) => {
    try {
      const { id } = await params;
      if (!id) {
        return NextResponse.json(
          { success: false, message: "Thiếu ID tài khoản." },
          { status: 400 }
        );
      }

      const body = (await request.json()) as Record<string, unknown>;
      const { department, status, full_name, name, position, phone, role, password } = body;

      // Bảo vệ tài khoản root admin: không thể khóa
      if (
        (id === "admin-system" || id === "admin" || id === "86046d6b-8d36-4a28-a223-6175b9113bf9") &&
        status &&
        status !== "active"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể khóa tài khoản Quản trị viên hệ thống gốc!",
          },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      const updates: Record<string, unknown> = { updated_at: nowIso };

      if (department !== undefined) updates.department = department;
      if (status !== undefined) {
        if (status !== "active" && status !== "locked") {
          return NextResponse.json(
            { success: false, message: "Trạng thái tài khoản không hợp lệ (chỉ nhận active hoặc locked)." },
            { status: 400 }
          );
        }
        updates.status = status;
      }
      if (full_name || name) updates.full_name = String(full_name || name).trim();
      if (position !== undefined) updates.position = String(position).trim();
      if (phone !== undefined) {
        updates.phone = String(phone).trim();
        updates.phone_number = String(phone).trim();
      }
      if (role) updates.role = normalizeRole(role as string);
      if (typeof password === "string" && password.trim().length > 0) {
        if (password.trim().length < 6) {
          return NextResponse.json(
            { success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự." },
            { status: 400 }
          );
        }
        updates.password = password.trim();
      }

      // 1. Cập nhật local store
      const store = getLocalData();
      const empIdx = (store.employees || []).findIndex(
        (e: { id?: unknown; username?: unknown }) => e.id === id || e.username === id
      );

      let updatedEmployee: Record<string, unknown> | null = null;
      if (empIdx !== -1) {
        store.employees[empIdx] = {
          ...store.employees[empIdx],
          ...updates,
        };
        saveLocalData(store);
        updatedEmployee = store.employees[empIdx];
      }

      // 2. Cập nhật SQL Server (bảng nhan_vien)
      try {
        const pool = await getSqlPool();
        const req = pool.request();
        req.input("id", sql.NVarChar(100), id);

        const setClauses: string[] = ["updated_at = GETDATE()"];
        if (updates.department !== undefined) {
          req.input("department", sql.NVarChar(255), String(updates.department));
          setClauses.push("department = @department");
        }
        if (updates.status !== undefined) {
          req.input("status", sql.NVarChar(100), String(updates.status));
          setClauses.push("status = @status");
        }
        if (updates.full_name !== undefined) {
          req.input("full_name", sql.NVarChar(255), String(updates.full_name));
          setClauses.push("full_name = @full_name");
        }
        if (updates.position !== undefined) {
          req.input("position", sql.NVarChar(255), String(updates.position));
          setClauses.push("position = @position");
        }
        if (updates.phone !== undefined) {
          req.input("phone", sql.NVarChar(255), String(updates.phone));
          setClauses.push("phone = @phone, phone_number = @phone");
        }
        if (updates.role !== undefined) {
          req.input("role", sql.NVarChar(100), String(updates.role));
          setClauses.push("role = @role");
        }
        if (updates.password !== undefined) {
          req.input("password", sql.NVarChar(255), String(updates.password));
          setClauses.push("password = @password");
        }

        const updateSql = `
          UPDATE nhan_vien 
          SET ${setClauses.join(", ")}
          WHERE id = @id OR username = @id;
          
          SELECT TOP 1 * FROM nhan_vien WHERE id = @id OR username = @id;
        `;

        const sqlRes = await req.query(updateSql);
        if (sqlRes.recordset[0]) {
          updatedEmployee = sqlRes.recordset[0] as Record<string, unknown>;
        }
      } catch (e: unknown) {
        console.warn("SQL Server offline khi cập nhật user, sử dụng JSON fallback:", e);
      }

      // 3. Đồng bộ cascade sang toàn bộ hệ thống (Chấm công, Tạm ứng EWA, Bảng lương)
      try {
        const empId = String(updatedEmployee?.id || id);
        const cascadeRes = await updateEmployee(empId, updates);
        if (cascadeRes.data && !updatedEmployee) {
          updatedEmployee = cascadeRes.data as unknown as Record<string, unknown>;
        }
      } catch (cascadeErr) {
        console.warn("Lỗi đồng bộ cascade updateEmployee:", cascadeErr);
      }

      if (!updatedEmployee) {
        return NextResponse.json(
          { success: false, message: `Không tìm thấy tài khoản với id: ${id}` },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Cập nhật thông tin tài khoản thành công!",
        user: updatedEmployee,
      });
    } catch (error: unknown) {
      return NextResponse.json(
        { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi cập nhật tài khoản" },
        { status: 500 }
      );
    }
  }
);

/**
 * DELETE /api/admin/users/:id
 * Xóa tài khoản nhân viên trên SQL Server (bảng nhan_vien)
 */
export const DELETE = authorizeRoles("SUPER_ADMIN")(
  async (
    _request,
    { params }: { params: Promise<{ id: string }> },
    _adminUser
  ) => {
    try {
      const { id } = await params;
      if (!id) {
        return NextResponse.json(
          { success: false, message: "Thiếu ID tài khoản." },
          { status: 400 }
        );
      }

      if (id === "admin-system" || id === "admin") {
        return NextResponse.json(
          { success: false, message: "Không thể xóa tài khoản Quản trị viên hệ thống gốc!" },
          { status: 400 }
        );
      }

      // 1. Xóa trong local store
      const store = getLocalData();
      const beforeCount = (store.employees || []).length;
      store.employees = (store.employees || []).filter(
        (e: { id?: unknown; username?: unknown }) => e.id !== id && e.username !== id
      );
      const localDeleted = store.employees.length < beforeCount;
      if (localDeleted) {
        saveLocalData(store);
      }

      // 2. Xóa trong SQL Server
      let sqlDeletedCount = 0;
      try {
        const pool = await getSqlPool();
        const req = pool.request();
        req.input("id", sql.NVarChar(100), id);
        const delRes = await req.query(`DELETE FROM nhan_vien WHERE id = @id OR username = @id`);
        sqlDeletedCount = delRes.rowsAffected?.[0] ?? 0;
      } catch (e: unknown) {
        console.warn("Lỗi xóa user trên SQL Server:", e);
        return NextResponse.json(
          { success: false, message: "Lỗi xóa tài khoản trên SQL Server: " + (e instanceof Error ? e.message : String(e)) },
          { status: 500 }
        );
      }

      if (!localDeleted && sqlDeletedCount === 0) {
        return NextResponse.json(
          { success: false, message: `Không tìm thấy tài khoản cần xóa (${id}).` },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: "Đã xóa tài khoản nhân viên thành công!",
      });
    } catch (error: unknown) {
      return NextResponse.json(
        { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xóa tài khoản" },
        { status: 500 }
      );
    }
  }
);
