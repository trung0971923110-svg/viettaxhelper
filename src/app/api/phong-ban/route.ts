import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import {
  getCompanyDepartments,
  createDepartment,
  assignDepartmentHead,
  updateDepartmentName,
  deleteDepartment,
  transferEmployeeDepartment,
} from "@/lib/dich-vu/dich-vu-nhan-vien";

async function requireDepartmentAdmin() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  const user = decodeSessionCookie(sessionCookie?.value);
  if (!user) {
    return {
      ok: false as const,
      response: NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 }),
    };
  }
  const role = String(user.role || "").toUpperCase();
  const allowed =
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    role === "MANAGER" ||
    role === "DEPARTMENT_HEAD" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01" ||
    (Array.isArray(user.permissions) &&
      (user.permissions.includes("ALL") || user.permissions.includes("quan_ly_nhan_su")));
  if (!allowed) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, message: "Bạn không có quyền quản lý phòng ban." },
        { status: 403 }
      ),
    };
  }
  return { ok: true as const, user };
}

export async function GET() {
  try {
    const departments = await getCompanyDepartments();
    return NextResponse.json({ success: true, departments });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi lấy danh sách phòng ban" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireDepartmentAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { action, name, newName, code, description, deptId, employeeId, targetDeptName } = body;

    // 1. Đổi tên phòng ban
    if (action === "rename" || (deptId && newName)) {
      const targetName = (newName || name || "").trim();
      if (!deptId || !targetName) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã phòng ban hoặc tên mới" },
          { status: 400 }
        );
      }
      const result = await updateDepartmentName(deptId, targetName, {
        code: typeof code === "string" ? code : undefined,
        description: typeof description === "string" ? description : undefined,
      });
      if (result.error) {
        return NextResponse.json({ success: false, message: result.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        message: `Đã đổi tên phòng ban thành "${result.data?.name}" thành công!`,
        department: result.data,
      });
    }

    // 2. Xóa phòng ban
    if (action === "delete" || (deptId && action === "remove")) {
      if (!deptId) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã phòng ban cần xóa" },
          { status: 400 }
        );
      }
      const result = await deleteDepartment(deptId);
      if (result.error) {
        return NextResponse.json({ success: false, message: result.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        message: result.movedCount > 0
          ? `Đã xóa phòng ban thành công! Chuyển ${result.movedCount} nhân sự sang trạng thái Chưa phân bổ.`
          : "Đã xóa phòng ban thành công!",
      });
    }

    // 3. Chuyển phòng ban cho nhân viên
    if (action === "transfer" || (employeeId && targetDeptName)) {
      if (!employeeId || !targetDeptName) {
        return NextResponse.json(
          { success: false, message: "Thiếu mã nhân viên hoặc phòng ban đích" },
          { status: 400 }
        );
      }
      const result = await transferEmployeeDepartment(employeeId, targetDeptName);
      if (result.error) {
        return NextResponse.json({ success: false, message: result.error }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        message: `Đã chuyển nhân viên sang "${targetDeptName}" thành công!`,
        employee: result.data,
      });
    }

    // 4. Chỉ định trưởng phòng
    if (action === "assign_head" || (deptId && employeeId) || (body.deptName && body.employeeName)) {
      const targetDeptId = String(deptId || body.deptName || body.name || "").trim();
      const targetEmpId = String(employeeId || body.employeeName || body.managerName || "").trim();
      if (!targetDeptId || !targetEmpId) {
        return NextResponse.json(
          { success: false, message: "Thiếu thông tin phòng ban hoặc nhân viên được chỉ định làm trưởng phòng" },
          { status: 400 }
        );
      }
      const result = await assignDepartmentHead(targetDeptId, targetEmpId);
      if (result.error) {
        return NextResponse.json({ success: false, message: result.error }, { status: 400 });
      }

      return NextResponse.json({
        success: true,
        message: `Đã chỉ định trưởng phòng thành công!`,
        department: result.data,
      });
    }

    // 5. Thêm phòng ban mới (mặc định nếu action === "create" hoặc có name)
    if (action === "create" || name) {
      if (!name || typeof name !== "string" || !name.trim()) {
        return NextResponse.json(
          { success: false, message: "Vui lòng nhập tên phòng ban" },
          { status: 400 }
        );
      }

      const result = await createDepartment({ name, code, description });
      if (result.error) {
        return NextResponse.json({ success: false, message: result.error }, { status: 400 });
      }

      return NextResponse.json(
        {
          success: true,
          message: `Đã thêm phòng ban "${result.data?.name}" thành công!`,
          department: result.data,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ success: false, message: "Hành động không hợp lệ" }, { status: 400 });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi xử lý yêu cầu phòng ban" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const auth = await requireDepartmentAdmin();
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const { deptId, newName } = body;
    if (!deptId || !newName) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã phòng ban hoặc tên mới" },
        { status: 400 }
      );
    }
    const result = await updateDepartmentName(deptId, newName);
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      message: `Đã đổi tên phòng ban thành "${result.data?.name}"`,
      department: result.data,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi cập nhật phòng ban" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await requireDepartmentAdmin();
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const deptId = searchParams.get("deptId") || searchParams.get("id");
    if (!deptId) {
      return NextResponse.json(
        { success: false, message: "Thiếu tham số deptId" },
        { status: 400 }
      );
    }
    const result = await deleteDepartment(deptId);
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }
    return NextResponse.json({
      success: true,
      message: result.movedCount > 0
        ? `Đã xóa phòng ban và chuyển ${result.movedCount} nhân sự sang trạng thái Chưa phân bổ.`
        : "Đã xóa phòng ban thành công!",
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xóa phòng ban" },
      { status: 500 }
    );
  }
}
