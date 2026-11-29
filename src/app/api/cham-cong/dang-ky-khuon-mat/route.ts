import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { NextResponse } from "next/server";
import { z } from "zod";
import { updateEmployee, getEmployeeByUsername, getEmployees } from "@/lib/dich-vu/dich-vu-nhan-vien";
import {
  extractFaceBiometricVector,
  encodeEnrolledFaceTemplate,
  checkLivenessAntiSpoofing,
  checkFaceDuplicateAcrossEmployees,
} from "@/lib/sinh-trac-hoc/dich-vu-khuon-mat";

const EnrollFaceBodySchema = z.object({
  employeeId: z.string().trim().optional(),
  faceImage: z.string().trim().min(50, "Dữ liệu ảnh khuôn mặt không hợp lệ"),
  biometricVector: z.array(z.number()).length(128).optional(),
  frames: z.array(z.string().trim()).optional(),
});

/**
 * POST /api/cham-cong/dang-ky-khuon-mat
 * Cho phép nhân viên đăng ký FaceID gốc hoặc Admin cấp lại FaceID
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

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { success: false, error: "Payload JSON không hợp lệ." },
        { status: 400 }
      );
    }

    const parsed = EnrollFaceBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Thiếu dữ liệu ảnh khuôn mặt." },
        { status: 400 }
      );
    }

    const { employeeId, faceImage, biometricVector, frames } = parsed.data;
    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN" || user.username === "admin";

    // Tìm kiếm nhân viên mục tiêu:
    // Nếu là Admin thì ưu tiên employeeId được chọn, ngược lại dùng user.id / user.username
    const targetIdentifier = employeeId && isAdmin ? employeeId : user.id || user.username || employeeId || "";

    let employee = await getEmployeeByUsername(targetIdentifier);
    if (!employee && user.username) {
      employee = await getEmployeeByUsername(user.username);
    }
    if (!employee && employeeId) {
      employee = await getEmployeeByUsername(employeeId);
    }

    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy hồ sơ nhân viên cần đăng ký FaceID" },
        { status: 404 }
      );
    }

    // 1. Kiểm tra liveness cơ bản khi đăng ký (chế độ Enrollment cho phép người dùng ngồi yên chụp chân dung)
    const liveness = checkLivenessAntiSpoofing(
      frames && frames.length > 0 ? frames : [faceImage],
      { isEnrollment: true }
    );
    if (!liveness.isLive) {
      return NextResponse.json(
        {
          success: false,
          error: liveness.reason || "Phát hiện ảnh không phải người thật. Vui lòng chụp trực tiếp trước camera!",
        },
        { status: 400 }
      );
    }

    // 2. Trích xuất vector đặc trưng sinh trắc học (Ưu tiên vector spatial trích xuất từ Canvas)
    const vector =
      biometricVector && biometricVector.length === 128 && !biometricVector.every((v) => v === 0)
        ? biometricVector
        : extractFaceBiometricVector(faceImage);
    if (vector.every((v) => v === 0)) {
      return NextResponse.json(
        { success: false, error: "Không nhận diện được khuôn mặt rõ nét trong ảnh." },
        { status: 400 }
      );
    }

    // 2.1 Kiểm tra chống trùng lặp sinh trắc học 1:N (Anti-Duplicate Biometric Check)
    // Đảm bảo mỗi tài khoản chỉ có 1 FaceID và các tài khoản KHÔNG THỂ trùng FaceID với nhau
    const allEmployees = await getEmployees();
    const duplicateCheck = checkFaceDuplicateAcrossEmployees({
      newVector: vector,
      targetEmployeeId: employee.id,
      allEmployees,
    });

    if (duplicateCheck.isDuplicate && duplicateCheck.matchedEmployee) {
      return NextResponse.json(
        {
          success: false,
          error:
            duplicateCheck.reason ||
            `Khuôn mặt này đã được đăng ký cho nhân viên [${duplicateCheck.matchedEmployee.employee_code}] ${duplicateCheck.matchedEmployee.full_name}. Mỗi người chỉ sở hữu 1 FaceID duy nhất để chấm công, không thể dùng chung cho tài khoản khác!`,
        },
        { status: 409 }
      );
    }

    // 3. Mã hóa và lưu trữ mẫu sinh trắc học theo chuẩn Nghị định 13/2023/NĐ-CP
    const encodedTemplate = encodeEnrolledFaceTemplate(vector);
    const enrolledAt = new Date().toISOString();

    const updateRes = await updateEmployee(employee.id, {
      face_data: encodedTemplate,
      face_enrolled_at: enrolledAt,
    });

    if (updateRes.error) {
      return NextResponse.json(
        { success: false, error: updateRes.error },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Đăng ký khuôn mặt FaceID thành công cho nhân viên ${employee.full_name}!`,
        enrolledAt,
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error("Lỗi đăng ký khuôn mặt:", err);
    return NextResponse.json(
      {
        success: false,
        error: (err instanceof Error ? err.message : String(err)) || "Lỗi máy chủ khi đăng ký khuôn mặt",
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/cham-cong/dang-ky-khuon-mat
 * Hủy / Đặt lại FaceID cho tài khoản (Admin hoặc chính nhân viên)
 */
export async function DELETE(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Chưa đăng nhập hoặc phiên làm việc đã hết hạn" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const targetParam = searchParams.get("employeeId");
    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN" || user.username === "admin";

    const targetEmpId = targetParam && isAdmin ? targetParam : user.id;
    const employee = await getEmployeeByUsername(targetEmpId);
    if (!employee) {
      return NextResponse.json(
        { success: false, error: "Không tìm thấy hồ sơ nhân viên" },
        { status: 404 }
      );
    }

    const updateRes = await updateEmployee(employee.id, {
      face_data: null,
      face_enrolled_at: null,
    });

    if (updateRes.error) {
      return NextResponse.json({ success: false, error: updateRes.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Đã hủy dữ liệu FaceID thành công. Hệ thống sẽ thu thập lại trong lần chấm công tiếp theo.",
    });
  } catch (err: unknown) {
    console.error("Lỗi đặt lại FaceID:", err);
    return NextResponse.json(
      {
        success: false,
        error: (err instanceof Error ? err.message : String(err)) || "Lỗi máy chủ khi đặt lại FaceID",
      },
      { status: 500 }
    );
  }
}
