import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import {
  getAttendanceAdjustments,
  updateAttendanceAdjustmentStatus,
} from "@/lib/dich-vu/dich-vu-nhan-vien";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  return decodeSessionCookie(sessionCookie?.value);
}

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      roleUpper === "DEPARTMENT_HEAD" ||
      roleUpper === "MANAGER" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    let adjustments = await getAttendanceAdjustments();
    if (!isElevated) {
      adjustments = adjustments.filter(
        (a) =>
          a.employee_id === user.id ||
          (user.employee_code && a.employee_code === user.employee_code)
      );
    }

    return NextResponse.json({ success: true, adjustments });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi lấy danh sách giải trình" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = String(user.role || "").toUpperCase();
    const isApprover =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      roleUpper === "DEPARTMENT_HEAD" ||
      roleUpper === "MANAGER" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    if (!isApprover) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên hoặc Trưởng phòng mới có quyền duyệt giải trình chấm công." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { id, status, reviewer } = body;

    if (!id || !status) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã giải trình hoặc trạng thái cập nhật" },
        { status: 400 }
      );
    }

    if (status !== "approved" && status !== "rejected") {
      return NextResponse.json(
        { success: false, message: "Trạng thái duyệt chỉ chấp nhận 'approved' hoặc 'rejected'." },
        { status: 400 }
      );
    }

    const result = await updateAttendanceAdjustmentStatus(
      String(id),
      status,
      reviewer || user.full_name || user.username || "Quản trị viên"
    );
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: result.data });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý duyệt giải trình" },
      { status: 500 }
    );
  }
}
