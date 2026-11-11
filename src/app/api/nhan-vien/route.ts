import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getEmployees, createEmployee, updateEmployee, deleteEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function canManageEmployees(user: { role?: string; permissions?: string[] } | null | undefined): boolean {
  if (!user) return false;
  const role = String(user.role || "").toUpperCase();
  if (role === "ADMIN" || role === "SUPER_ADMIN") return true;
  if (Array.isArray(user.permissions) && (user.permissions.includes("ALL") || user.permissions.includes("quan_ly_nhan_su"))) {
    return true;
  }
  return false;
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  const url = new URL(request.url);
  const includeSuperAdmin = url.searchParams.get("includeSuperAdmin") === "true";

  // Nghiệp vụ: SUPER_ADMIN chỉ dùng để quản trị hệ thống và phân quyền, không phải người lao động
  // Loại bỏ hoàn toàn SUPER_ADMIN khỏi danh sách nhân viên lao động
  const employees = await getEmployees({ includeSuperAdmin });
  const nonAdminEmployees = includeSuperAdmin
    ? employees
    : employees.filter((emp) => {
        const role = String(emp.role || "").toUpperCase();
        return role !== "SUPER_ADMIN" && emp.username !== "admin" && emp.employee_code !== "ADMIN01";
      });

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  let targetList = nonAdminEmployees;
  // Tài khoản từ Admin trở xuống (Nhân sự/NV): BẮT BUỘC chỉ xem được hồ sơ của chính mình
  if (!isAdmin && user) {
    targetList = nonAdminEmployees.filter(
      (emp) =>
        emp.id === user.id ||
        (user.employee_code && emp.employee_code === user.employee_code) ||
        emp.username === user.username
    );
  }

  const sanitized = targetList.map((emp) => {
    if (isAdmin) return emp;
    const { password, ...rest } = emp;
    return rest;
  });

  return NextResponse.json({ employees: sanitized });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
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
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập." }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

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
  const user = await getSessionUser();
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
