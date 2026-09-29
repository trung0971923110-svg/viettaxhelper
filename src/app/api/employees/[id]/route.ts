import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { updateEmployee, deleteEmployee } from "@/lib/services/employee-service";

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

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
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
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Lỗi cập nhật nhân viên" }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền xóa tài khoản nhân viên." }, { status: 403 });
  }

  const { id } = await params;
  const result = await deleteEmployee(id);

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ success: true });
}
