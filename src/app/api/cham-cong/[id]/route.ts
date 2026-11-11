import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminUpdateAttendance } from "@/lib/dich-vu/dich-vu-nhan-vien";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  const roleUpper = String(user?.role || "").toUpperCase();
  if (!user || (roleUpper !== "ADMIN" && roleUpper !== "SUPER_ADMIN" && user.username !== "admin" && user.employee_code !== "ADMIN01")) {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền sửa đổi bản ghi chấm công." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const body = await request.json();
    const result = await adminUpdateAttendance(id, body);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, record: result.data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi cập nhật chấm công" }, { status: 500 });
  }
}
