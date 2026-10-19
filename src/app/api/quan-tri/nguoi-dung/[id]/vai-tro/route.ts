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
 * PATCH /api/admin/users/:id/role
 * Cho phép Admin thay đổi role của một tài khoản con
 * Yêu cầu: Quyền SUPER_ADMIN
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
          { success: false, message: "Thiếu ID tài khoản cần thay đổi quyền." },
          { status: 400 }
        );
      }

      const body = await request.json();
      const { role } = body;

      if (!role) {
        return NextResponse.json(
          { success: false, message: "Vui lòng cung cấp role mới trong request body." },
          { status: 400 }
        );
      }

      const normalizedRole = normalizeRole(role);
      const validRoles: UserRole[] = ["SUPER_ADMIN", "ACCOUNTANT", "DEPARTMENT_HEAD", "EMPLOYEE"];

      if (!validRoles.includes(normalizedRole)) {
        return NextResponse.json(
          {
            success: false,
            message: `Role "${role}" không hợp lệ. Các role hợp lệ: ${validRoles.join(", ")}`,
          },
          { status: 400 }
        );
      }

      // Bảo vệ tài khoản root admin: Không thể hạ quyền tài khoản admin gốc
      if (
        (id === "admin-system" || id === "admin") &&
        normalizedRole !== "SUPER_ADMIN"
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Không thể hạ quyền tài khoản Quản trị viên hệ thống gốc!",
          },
          { status: 400 }
        );
      }

      let updatedTargetUser: Record<string, unknown> | null = null;
      let isFound = false;

      // 1. Thử cập nhật trên Supabase (bảng company_employees)
      if (isSupabaseConfigured) {
        try {
          const { data: empData, error: empErr } = await supabase
            .from("company_employees")
            .update({
              role: normalizedRole,
              updated_at: new Date().toISOString(),
            })
            .eq("id", id)
            .select("id, username, full_name, email, role, department, position")
            .maybeSingle();

          if (!empErr && empData) {
            isFound = true;
            updatedTargetUser = {
              id: empData.id,
              name: empData.full_name,
              full_name: empData.full_name,
              username: empData.username,
              email: empData.email,
              role: empData.role,
              department: empData.department,
              position: empData.position,
            };
          }
        } catch (e: unknown) {
          console.warn("Lỗi update role trên bảng company_employees:", (e instanceof Error ? e.message : String(e)));
        }

        // 2. Thử cập nhật trên Supabase (bảng users) nếu chưa tìm thấy hoặc cần đồng bộ
        try {
          const { data: uData, error: uErr } = await supabase
            .from("users")
            .update({
              role: normalizedRole,
              updated_at: new Date().toISOString(),
            })
            .eq("id", id)
            .select("id, username, full_name, email, role, department, position")
            .maybeSingle();

          if (!uErr && uData) {
            isFound = true;
            if (!updatedTargetUser) {
              updatedTargetUser = {
                id: uData.id,
                name: uData.full_name,
                full_name: uData.full_name,
                username: uData.username,
                email: uData.email,
                role: uData.role,
                department: uData.department,
                position: uData.position,
              };
            }
          }
        } catch (e: unknown) {
          console.warn("Lỗi update role trên bảng users:", (e instanceof Error ? e.message : String(e)));
        }
      }

      // 3. Cập nhật local file store
      const store = getLocalData();
      const empIndex = store.employees?.findIndex((e: { id?: string; username?: string }) => e.id === id || e.username === id);
      if (empIndex !== undefined && empIndex !== -1) {
        store.employees[empIndex].role = normalizedRole;
        store.employees[empIndex].updated_at = new Date().toISOString();
        saveLocalData(store);
        isFound = true;
        if (!updatedTargetUser) {
          const emp = store.employees[empIndex];
          updatedTargetUser = {
            id: emp.id,
            name: emp.full_name,
            full_name: emp.full_name,
            username: emp.username,
            email: emp.email,
            role: emp.role,
            department: emp.department,
            position: emp.position,
          };
        }
      }

      if (!isFound) {
        return NextResponse.json(
          {
            success: false,
            message: `Không tìm thấy tài khoản với id: ${id}`,
          },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        message: `Đã phân quyền thành công tài khoản thành vai trò ${normalizedRole}.`,
        updatedBy: {
          adminId: adminUser.id,
          adminRole: adminUser.role,
        },
        user: updatedTargetUser || {
          id,
          role: normalizedRole,
        },
      });
    } catch (error: unknown) {
      return NextResponse.json(
        {
          success: false,
          message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý cập nhật vai trò",
        },
        { status: 500 }
      );
    }
  }
);
