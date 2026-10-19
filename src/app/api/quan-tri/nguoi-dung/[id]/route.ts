import { NextResponse } from "next/server";
import { authorizeRoles, normalizeRole } from "@/lib/xac-thuc";
import { supabase, isSupabaseConfigured } from "@/lib/ket-noi-supabase";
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
 * PATCH /api/admin/users/:id
 * Cập nhật thông tin nhân viên (phòng ban, trạng thái khóa, họ tên, vị trí, sđt)
 */
export const PATCH = authorizeRoles("SUPER_ADMIN")(
  async (
    request,
    { params }: { params: Promise<{ id: string }> },
    adminUser
  ) => {
    try {
      const { id } = await params;
      if (!id) {
        return NextResponse.json(
          { success: false, message: "Thiếu ID tài khoản." },
          { status: 400 }
        );
      }

      const body = await request.json();
      const { department, status, full_name, name, position, phone, role } = body;

      // Bảo vệ tài khoản root admin: không thể khóa
      if (
        (id === "admin-system" || id === "admin") &&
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
      const updates: Record<string, any> = { updated_at: nowIso };

      if (department !== undefined) updates.department = department;
      if (status !== undefined) updates.status = status;
      if (full_name || name) updates.full_name = (full_name || name).trim();
      if (position !== undefined) updates.position = position.trim();
      if (phone !== undefined) {
        updates.phone = phone.trim();
        updates.phone_number = phone.trim();
      }
      if (role) updates.role = normalizeRole(role);

      // 1. Cập nhật local store
      const store = getLocalData();
      const empIdx = (store.employees || []).findIndex(
        (e: { id?: string; username?: string }) => e.id === id || e.username === id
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

      // 2. Cập nhật Supabase
      if (isSupabaseConfigured) {
        try {
          await supabase.from("company_employees").update(updates).eq("id", id);
          await supabase.from("users").update(updates).eq("id", id);
        } catch (e: unknown) {
          console.warn("Lỗi cập nhật user lên Supabase:", (e instanceof Error ? e.message : String(e)));
        }
      }

      if (!updatedEmployee && !isSupabaseConfigured) {
        return NextResponse.json(
          { success: false, message: "Không tìm thấy tài khoản để cập nhật" },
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
 * Xóa tài khoản nhân viên
 */
export const DELETE = authorizeRoles("SUPER_ADMIN")(
  async (
    _request,
    { params }: { params: Promise<{ id: string }> },
    adminUser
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
      const initialCount = store.employees?.length || 0;
      store.employees = (store.employees || []).filter(
        (e: { id?: string; username?: string }) => e.id !== id && e.username !== id
      );
      saveLocalData(store);

      // 2. Xóa trong Supabase
      if (isSupabaseConfigured) {
        try {
          await supabase.from("company_employees").delete().eq("id", id);
          await supabase.from("users").delete().eq("id", id);
        } catch (e: unknown) {
          console.warn("Lỗi xóa user trên Supabase:", (e instanceof Error ? e.message : String(e)));
        }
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
