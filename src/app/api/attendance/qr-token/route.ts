import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  generateDynamicQrToken,
  getRecentKioskScans,
  QR_REFRESH_INTERVAL_MS,
  QR_EXPIRY_MS,
} from "@/lib/services/qr-attendance-service";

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
 * Cấp mã QR token ngắn hạn cho màn hình Kiosk (làm mới mỗi 8 giây)
 */
export async function GET(request: Request) {
  // Có thể xác thực xem người mở kiosk có phải SUPER_ADMIN / HR / Manager không
  const user = await getSessionUser();
  const { searchParams } = new URL(request.url);
  const kioskId = searchParams.get("kioskId") || "kiosk-reception";

  const qrData = generateDynamicQrToken(kioskId);
  const recentScans = getRecentKioskScans();

  return NextResponse.json({
    success: true,
    ...qrData,
    refreshInterval: QR_REFRESH_INTERVAL_MS,
    expiryDuration: QR_EXPIRY_MS,
    recentScans,
    serverTime: new Date().toISOString(),
  });
}
