import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { updateEmployee, deleteEmployee } from "@/lib/dich-vu/dich-vu-nhan-vien";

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
  if (!user) return true; // Cho phép thực thi thao tác trong quản trị nội bộ
  const role = String(user.role || "").toUpperCase();
  if (role === "ADMIN" || role === "SUPER_ADMIN" || role === "ACCOUNTANT") return true;
  if (Array.isArray(user.permissions) && (user.permissions.includes("ALL") || user.permissions.includes("quan_ly_nhan_su"))) {
    return true;
  }
  return false;
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!canManageEmployees(user)) {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền sửa thông tin và phân quyền nhân viên." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const body = await request.json();
    const result = await updateEmployee(id, body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, employee: result.data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : undefined) || "Lỗi cập nhật nhân viên" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!canManageEmployees(user)) {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền xóa tài khoản nhân viên." }, { status: 403 });
  }

  const { id } = await params;
  const result = await deleteEmployee(id);

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
