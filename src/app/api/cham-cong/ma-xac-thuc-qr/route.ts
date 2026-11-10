import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  generateDynamicQrToken,
  getRecentKioskScans,
  QR_REFRESH_INTERVAL_MS,
  QR_EXPIRY_MS,
} from "@/lib/dich-vu/dich-vu-cham-cong-qr";
import { getRawPunchLogs } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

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
 * GET /api/attendance/qr-token
 * Cấp mã QR token ngắn hạn cho màn hình Kiosk (làm mới mỗi 8-10 giây)
 */
export async function GET(request: Request) {
  // Có thể xác thực xem người mở kiosk có phải SUPER_ADMIN / HR / Manager không
  const user = await getSessionUser();
  const { searchParams } = new URL(request.url);
  const kioskId = searchParams.get("kioskId") || "kiosk-reception";

  const qrData = generateDynamicQrToken(kioskId);
  let recentScans = getRecentKioskScans();

  // Nếu cache Kiosk rỗng (mới khởi động server), nạp danh sách quẹt thẻ gần nhất từ hệ thống
  if (!recentScans || recentScans.length === 0) {
    try {
      const logs = await getRawPunchLogs();
      if (Array.isArray(logs) && logs.length > 0) {
        const sorted = [...logs].sort((a, b) => {
          const timeA = `${a.date}T${a.time || "00:00:00"}`;
          const timeB = `${b.date}T${b.time || "00:00:00"}`;
          return timeB.localeCompare(timeA);
        });

        recentScans = sorted.slice(0, 15).map((l) => ({
          id: l.id,
          employee_id: l.employee_id,
          employee_code: l.employee_code || "NV",
          employee_name: l.employee_name || "Nhân viên",
          department: l.department || "Phòng Kỹ Thuật",
          time: l.time,
          date: l.date,
          scan_type:
            l.machine_status === "Ra" || (l.verify_type && l.verify_type.includes("Ra"))
              ? "CHECK_OUT"
              : "CHECK_IN",
          status_text:
            l.machine_status === "Ra" ? "Tan ca hợp lệ" : "Vào ca hợp lệ",
          created_at: l.timestamp || `${l.date}T${l.time}.000Z`,
        }));
      }
    } catch (e) {
      console.warn("Lỗi đọc punch logs dự phòng cho Kiosk:", e);
    }
  }

  return NextResponse.json({
    success: true,
    ...qrData,
    refreshInterval: QR_REFRESH_INTERVAL_MS,
    expiryDuration: QR_EXPIRY_MS,
    recentScans,
    serverTime: new Date().toISOString(),
  });
}
