import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { processQrAttendanceScan } from "@/lib/dich-vu/dich-vu-cham-cong-qr";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

/**
 * POST /api/attendance/scan-qr
 * Tiếp nhận kết quả quét mã QR từ camera điện thoại / web của nhân viên
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Chưa đăng nhập" },
        { status: 401 }
      );
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isAdmin =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    const sourceUser = user.id && user.username
      ? {
          id: user.id,
          username: user.username,
          employee_code: user.employee_code || undefined,
          full_name: user.full_name || undefined,
        }
      : null;

    const body = await request.json();
    const { token, employeeId, employeeCode } = body;

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Vui lòng truyền chuỗi token quét được từ mã QR" },
        { status: 400 }
      );
    }

    const result = await processQrAttendanceScan({
      token,
      employeeId: isAdmin ? employeeId : user.id,
      employeeCode: isAdmin ? employeeCode : (user.employee_code || undefined),
      sourceUser,
    });

    const scanRes = result as unknown as { success: boolean; error?: string };
    if (!scanRes.success) {
      return NextResponse.json(
        { success: false, error: scanRes.error || "Lỗi quét mã" },
        { status: 400 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    console.error("Lỗi xử lý quét mã QR:", err);
    return NextResponse.json(
      { success: false, error: (err instanceof Error ? err.message : String(err)) || "Lỗi máy chủ khi xử lý chấm công" },
      { status: 500 }
    );
  }
}
