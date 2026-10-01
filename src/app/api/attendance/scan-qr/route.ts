import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { processQrAttendanceScan } from "@/lib/services/qr-attendance-service";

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

/**
 * POST /api/attendance/scan-qr
 * Tiếp nhận kết quả quét mã QR từ camera điện thoại / web của nhân viên
 */
export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    const body = await request.json().catch(() => ({}));
    const { token, employeeId, employeeCode } = body;

    if (!token) {
      return NextResponse.json(
        { success: false, error: "Vui lòng truyền chuỗi token quét được từ mã QR" },
        { status: 400 }
      );
    }

    const result = await processQrAttendanceScan({
      token,
      employeeId,
      employeeCode,
      sourceUser: user,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    console.error("Lỗi xử lý quét mã QR:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Lỗi máy chủ khi xử lý chấm công" },
      { status: 500 }
    );
  }
}
