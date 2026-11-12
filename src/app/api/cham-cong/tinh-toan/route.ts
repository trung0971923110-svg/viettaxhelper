import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      roleUpper === "DEPARTMENT_HEAD" ||
      roleUpper === "MANAGER" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    const { searchParams } = new URL(request.url);
    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const month = searchParams.get("month") || currentMonthStr;
    const departmentId = searchParams.get("departmentId") || undefined;
    const syncSql = isElevated && searchParams.get("sync") === "true";

    const result = await calculateMonthlyAttendance(month, departmentId, { syncSql });
    if (!isElevated && Array.isArray(result.records)) {
      const ownRecords = result.records.filter(
        (r) =>
          r.employee_id === user.id ||
          (user.employee_code && r.employee_code?.toUpperCase() === user.employee_code.toUpperCase())
      );
      return NextResponse.json({
        success: true,
        result: { ...result, records: ownRecords },
      });
    }
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi tính toán bảng tổng hợp chấm công tháng" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      roleUpper === "DEPARTMENT_HEAD" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    if (!isElevated) {
      return NextResponse.json(
        { error: "Chỉ Quản trị viên, Kế toán hoặc Trưởng phòng mới có quyền tính & đồng bộ bảng công toàn công ty." },
        { status: 403 }
      );
    }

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
