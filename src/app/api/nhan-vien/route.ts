import { NextResponse } from "next/server";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";

function canManageEmployees(user: { role?: string | null; permissions?: string[] } | null | undefined): boolean {
  if (!user) return false;
  const role = normalizeRole(user.role);
  if (role === "SUPER_ADMIN") return true;
  if (Array.isArray(user.permissions) && (user.permissions.includes("ALL") || user.permissions.includes("quan_ly_nhan_su"))) {
    return true;
  }
  return false;
}

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa." }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    const isElevatedReader = isAdmin || roleUpper === "ACCOUNTANT" || roleUpper === "DEPARTMENT_HEAD";

    const url = new URL(request.url);
    const includeSuperAdmin = isAdmin && url.searchParams.get("includeSuperAdmin") === "true";

    const employees = await getEmployees({ includeSuperAdmin });
    const nonAdminEmployees = includeSuperAdmin
      ? employees
      : employees.filter((emp) => {
          const role = String(emp.role || "").toUpperCase();
          return role !== "SUPER_ADMIN" && emp.username !== "admin" && emp.employee_code !== "ADMIN01";
        });

    let targetList = nonAdminEmployees;
    if (!isElevatedReader) {
      targetList = nonAdminEmployees.filter(
        (emp) =>
          emp.id === user.id ||
          (user.employee_code && emp.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
          emp.username?.toLowerCase() === user.username?.toLowerCase()
      );
    } else if (roleUpper === "DEPARTMENT_HEAD" && user.department) {
      const myDept = user.department.trim().toLowerCase();
      targetList = nonAdminEmployees.filter(
        (emp) => (emp.department || "").trim().toLowerCase() === myDept
      );
    }

    // Tuyệt đối không trả password plaintext ra API response cho bất kỳ role nào
    const sanitized = targetList.map((emp) => {
      const { password: _pw, ...rest } = emp;
      return rest;
    });

    return NextResponse.json({ employees: sanitized });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : undefined) || "Lỗi tải danh sách nhân viên." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!canManageEmployees(user)) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) hoặc người có thẩm quyền mới có quyền tạo tài khoản nhân viên." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const result = await createEmployee(body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, employee: result.data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : undefined) || "Lỗi xử lý thêm nhân viên" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const isAdmin =
    normalizeRole(user.role) === "SUPER_ADMIN" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01";

  try {
    const url = new URL(request.url);
    const body = await request.json();
    const id = url.searchParams.get("id") || body.id;

    if (!id) {
      return NextResponse.json({ error: "Thiếu ID nhân viên cần cập nhật." }, { status: 400 });
    }

    // Nếu không phải Admin, CHỈ được phép cập nhật thông tin cá nhân của chính mình
    let payload = body;
    if (!isAdmin) {
      const isSelf = id === user.id || (user.employee_code && id === user.employee_code);
      if (!isSelf) {
        return NextResponse.json(
          { error: "Bạn không có quyền sửa thông tin của tài khoản khác." },
          { status: 403 }
        );
      }
      // Áp dụng cơ chế Allow-list an toàn: Chỉ cho phép tự sửa thông tin cá nhân
      const allowedKeys = [
        "phone", "phoneNumber", "phone_number",
        "birthDate", "birth_date",
        "gender",
        "idCard", "id_card", "idNumber", "id_card_number",
        "idCardDate", "id_card_date",
        "idCardPlace", "id_card_place",
        "address", "hometown", "place_of_origin",
        "bankName", "bank_name",
        "bankAccountNumber", "bank_account_number",
        "bankAccountName", "bank_account_name",
        "avatarUrl", "avatar_url",
        "emailNotifications", "email_notifications",
        "smsNotifications", "sms_notifications",
      ];
      const sanitized: Record<string, unknown> = { id };
      for (const key of allowedKeys) {
        if (key in body) {
          sanitized[key] = body[key];
        }
      }
      payload = sanitized;
    }

    const result = await updateEmployee(id, payload);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, employee: result.data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : undefined) || "Lỗi cập nhật nhân viên" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!canManageEmployees(user)) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) mới có quyền xóa nhân viên." },
      { status: 403 }
    );
  }

  try {
    const url = new URL(request.url);
    let id = url.searchParams.get("id");
    if (!id) {
      try {
        const body = await request.json();
        id = body?.id;
      } catch {}
    }

    if (!id) {
      return NextResponse.json({ error: "Thiếu ID nhân viên cần xóa." }, { status: 400 });
    }

    const result = await deleteEmployee(id);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : undefined) || "Lỗi xóa nhân viên" }, { status: 500 });
  }
}
