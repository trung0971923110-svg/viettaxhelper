import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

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

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const month = searchParams.get("month") || currentMonthStr;
  const departmentId = searchParams.get("departmentId") || undefined;

  try {
    const result = await calculateMonthlyAttendance(month, departmentId);
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi tính toán bảng tổng hợp chấm công tháng" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = body.month || currentMonthStr;
    const departmentId = body.departmentId || undefined;

    const result = await calculateMonthlyAttendance(month, departmentId);
    return NextResponse.json({
      success: true,
      message: `Đã tính toán và đồng bộ công thành công cho tháng ${month}`,
      result,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi đồng bộ tính toán bảng chấm công" },
      { status: 500 }
    );
  }
}
