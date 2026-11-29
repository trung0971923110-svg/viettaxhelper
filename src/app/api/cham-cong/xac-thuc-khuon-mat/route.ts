import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { NextResponse } from "next/server";
import { z } from "zod";
import { processFinalAttendanceAfterBiometric } from "@/lib/dich-vu/dich-vu-cham-cong-qr";
import { verifyFaceChallengeToken } from "@/lib/sinh-trac-hoc/dich-vu-khuon-mat";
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

const VerifyFaceBodySchema = z.object({
  challengeToken: z.string().trim().min(20, "Thiếu token phiên xác thực khuôn mặt"),
  faceImage: z.string().trim().min(50, "Dữ liệu ảnh khuôn mặt không hợp lệ"),
  biometricVector: z.array(z.number()).length(128).optional(),
  frames: z.array(z.string().trim()).optional(),
  location: LocationSchema.optional().nullable(),
});

/**
 * POST /api/cham-cong/xac-thuc-khuon-mat
 * Bước 2 trong quy trình Chấm công 2 bước Zero-Trust:
 * Tiếp nhận khuôn mặt của nhân viên và hoàn tất chấm công
 */
export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Chưa đăng nhập hoặc phiên làm việc đã hết hạn" },
        { status: 401 }
      );
    }

    const currentMonth = getVnMonthString();
    const lockState = await isPeriodLockedInSql(currentMonth);
    if (lockState.locked) {
      return NextResponse.json(
        { success: false, error: lockState.reason || `Kỳ chấm công tháng ${currentMonth} đã khóa.` },
        { status: 423 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Payload JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = VerifyFaceBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Thiếu dữ liệu xác thực khuôn mặt." },
        { status: 400 }
      );
    }

    const { challengeToken, faceImage, biometricVector, frames, location } = parsed.data;

    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN" || user.username === "admin";

    // PHƯƠNG ÁN 2: Lớp bảo vệ bổ sung kiểm tra vị trí GPS khi gửi khuôn mặt FaceID
    if (location) {
      const gpsValidation = validateGpsAttendanceLocation(location, {
        allowBypass: isAdmin,
      });
      if (!gpsValidation.allowed) {
        return NextResponse.json(
          {
            success: false,
            error: gpsValidation.error || "Không thể xác thực vị trí chấm công hợp lệ!",
            isMockDetected: gpsValidation.isMockDetected,
          },
          { status: 403 }
        );
      }
    }

    // Kiểm tra tính hợp lệ cơ bản của token và quyền hạn tài khoản (Chống IDOR / BOLA)
    const tokenCheck = verifyFaceChallengeToken(challengeToken);
    if (!tokenCheck.valid || !tokenCheck.payload) {
      return NextResponse.json(
        { success: false, error: tokenCheck.error || "Token phiên xác thực không hợp lệ hoặc đã hết hạn" },
        { status: 400 }
      );
    }

    const tokenTargetEid = tokenCheck.payload.eid;

    // Nhân viên chỉ được phép gửi khuôn mặt cho chính tài khoản của mình
    if (!isAdmin && user.id !== tokenTargetEid) {
      return NextResponse.json(
        {
          success: false,
          error: "Bạn không thể xác thực khuôn mặt cho tài khoản của nhân viên khác!",
        },
        { status: 403 }
      );
    }

    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = (forwardedFor ? forwardedFor.split(",")[0]?.trim() : request.headers.get("x-real-ip")?.trim()) || undefined;
    const userAgent = request.headers.get("user-agent") || undefined;

    const result = await processFinalAttendanceAfterBiometric({
      challengeToken,
      faceImage,
      biometricVector,
      frames,
      clientIp,
      userAgent,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Xác thực khuôn mặt thất bại",
          matchConfidence: result.matchConfidence,
          isLivenessVerified: result.isLivenessVerified,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err: unknown) {
    console.error("Lỗi xử lý xác thực khuôn mặt:", err);
    return NextResponse.json(
      {
        success: false,
        error: (err instanceof Error ? err.message : String(err)) || "Lỗi máy chủ khi xử lý sinh trắc học",
      },
      { status: 500 }
    );
  }
}
