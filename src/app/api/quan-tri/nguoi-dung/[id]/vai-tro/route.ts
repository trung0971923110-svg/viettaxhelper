import { NextResponse } from "next/server";
import { authorizeRoles, normalizeRole } from "@/lib/xac-thuc";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";
import { updateEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";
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

/**
 * PATCH /api/admin/users/:id/role
 * Cho phép Admin thay đổi role của một tài khoản trên SQL Server (bảng nhan_vien)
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

      const body = (await request.json()) as Record<string, unknown>;
      const { role } = body;

      if (!role) {
        return NextResponse.json(
          { success: false, message: "Vui lòng cung cấp role mới trong request body." },
          { status: 400 }
        );
      }

      const normalizedRole = normalizeRole(role as string);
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

      // 1. Cập nhật trên SQL Server (bảng nhan_vien)
      try {
        const pool = await getSqlPool();
        const req = pool.request();
        req.input("id", sql.NVarChar(100), id);
        req.input("role", sql.NVarChar(100), normalizedRole);

        const checkRes = await pool.request()
          .input("chkId", sql.NVarChar(100), id)
          .query(`SELECT TOP 1 id, position, department FROM nhan_vien WHERE id = @chkId OR username = @chkId`);
        
        let autoPosition: string | undefined = undefined;
        if (checkRes.recordset[0]) {
          const currentPos = String(checkRes.recordset[0].position || "").trim();
          if (normalizedRole === "DEPARTMENT_HEAD" && (!currentPos || currentPos === "Nhân viên")) {
            autoPosition = "Trưởng phòng";
          }
        }

        let updateSql = "UPDATE nhan_vien SET role = @role, updated_at = GETDATE()";
        if (autoPosition) {
          req.input("pos", sql.NVarChar(255), autoPosition);
          updateSql = "UPDATE nhan_vien SET role = @role, position = @pos, updated_at = GETDATE()";
        }
        updateSql += `
          WHERE id = @id OR username = @id;

          SELECT TOP 1 id, username, full_name, email, role, department, position
          FROM nhan_vien 
          WHERE id = @id OR username = @id;
        `;

        const sqlRes = await req.query(updateSql);

        if (sqlRes.recordset[0]) {
          isFound = true;
          const empData = sqlRes.recordset[0] as Record<string, unknown>;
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
        return NextResponse.json(
          {
            success: false,
            message: e instanceof Error ? e.message : "Lỗi cập nhật vai trò trên SQL Server.",
          },
          { status: 500 }
        );
      }

      // 2. Cascade cập nhật vào hệ sinh thái trung tâm (Single Source of Truth)
      const empIdForUpdate = String(updatedTargetUser?.id || id);
      const updatePayload: Record<string, unknown> = { role: normalizedRole };
      if (updatedTargetUser?.position) {
        updatePayload.position = updatedTargetUser.position;
      }
      try {
        const svcRes = await updateEmployee(empIdForUpdate, updatePayload);
        if (svcRes.data) {
          isFound = true;
          if (!updatedTargetUser) {
            updatedTargetUser = svcRes.data as unknown as Record<string, unknown>;
          }
        }
      } catch (svcErr) {
        console.warn("Lỗi cascade updateEmployee:", svcErr);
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
