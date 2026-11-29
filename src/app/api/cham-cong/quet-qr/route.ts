import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { NextResponse } from "next/server";
import { z } from "zod";
import { processQrAttendanceScan } from "@/lib/dich-vu/dich-vu-cham-cong-qr";
import { getVnMonthString } from "@/lib/tien-ich/thoi-gian-vn";
import { isPeriodLockedInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { validateGpsAttendanceLocation } from "@/lib/cham-cong/xac-thuc-vi-tri-gps";

const LocationSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number(),
  timestamp: z.number().optional(),
  speed: z.number().nullable().optional(),
  altitude: z.number().nullable().optional(),
  heading: z.number().nullable().optional(),
  isMocked: z.boolean().optional(),
  motionEntropy: z.number().optional(),
});

const ScanQrBodySchema = z.object({
  token: z.string().trim().min(10, "Vui lòng truyền chuỗi token hợp lệ quét được từ mã QR"),
  employeeId: z.string().trim().optional(),
  employeeCode: z.string().trim().optional(),
  bypassFaceVerification: z.boolean().optional(),
  bypassGpsVerification: z.boolean().optional(),
  location: LocationSchema.optional().nullable(),
});

/**
 * POST /api/attendance/scan-qr
 * Tiếp nhận kết quả quét mã QR từ camera điện thoại / web của nhân viên
 */
export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Chưa đăng nhập" },
        { status: 401 }
      );
    }

    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN";

    const currentMonth = getVnMonthString();
    const lockState = await isPeriodLockedInSql(currentMonth);
    if (lockState.locked) {
      return NextResponse.json(
        { success: false, error: lockState.reason || `Kỳ chấm công tháng ${currentMonth} đã khóa, không thể ghi nhận quét mã QR mới.` },
        { status: 423 }
      );
    }

    const sourceUser = user.id && user.username
      ? {
          id: user.id,
          username: user.username,
          employee_code: user.employee_code || undefined,
          full_name: user.full_name || undefined,
        }
      : null;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Payload JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = ScanQrBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Thiếu token mã QR." },
        { status: 400 }
      );
    }

    const { token, employeeId, employeeCode, bypassFaceVerification, bypassGpsVerification, location } = parsed.data;

    // PHƯƠNG ÁN 2: Xác thực hàng rào địa lý GPS (Geofencing) & Chống Fake GPS
    // Ngăn chặn 100% hành vi gọi video call chấm công hộ từ xa khi ở nhà
    const canBypassGps = isAdmin && bypassGpsVerification === true;
    const gpsValidation = validateGpsAttendanceLocation(location, {
      allowBypass: canBypassGps,
    });

    if (!gpsValidation.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: gpsValidation.error || "Không thể xác thực vị trí chấm công hợp lệ!",
          isMockDetected: gpsValidation.isMockDetected,
          distanceMeters: gpsValidation.distanceMeters,
        },
        { status: 403 }
      );
    }
    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = (forwardedFor ? forwardedFor.split(",")[0]?.trim() : request.headers.get("x-real-ip")?.trim()) || undefined;
    const userAgent = request.headers.get("user-agent") || undefined;

    // Chỉ Quản trị viên mới được phép bypass bước xác thực khuôn mặt (phục vụ test hoặc cấu hình đặc biệt)
    const canBypassFace = isAdmin && bypassFaceVerification === true;
    const requireFaceVerification = !canBypassFace;

    const result = await processQrAttendanceScan({
      token,
      employeeId: isAdmin ? employeeId : user.id,
      employeeCode: isAdmin ? employeeCode : (user.employee_code || undefined),
      sourceUser,
      clientIp,
      userAgent,
      requireFaceVerification,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Lỗi quét mã" },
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
