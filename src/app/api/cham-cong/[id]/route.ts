import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { adminUpdateAttendance } from "@/lib/dich-vu/dich-vu-nhan-vien";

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
