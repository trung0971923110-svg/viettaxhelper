import { NextResponse } from "next/server";
import { authorizeRoles } from "@/lib/auth";
import {
  getSalaryAdvances,
  updateSalaryAdvanceStatus,
} from "@/lib/services/employee-service";

import { cookies } from "next/headers";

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

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  const isAccountant = String(user?.role || "").toUpperCase() === "ACCOUNTANT";

  try {
    let advances = await getSalaryAdvances();
    // Tài khoản dưới Admin và không phải Kế toán CHỈ được xem tạm ứng của chính mình
    if (!isAdmin && !isAccountant) {
      advances = advances.filter(
        (a) =>
          a.employee_id === user.id ||
          a.employee_id === (user as unknown as Record<string, unknown>).employee_id ||
          (user.employee_code && a.employee_code === user.employee_code)
      );
    }
    return NextResponse.json({ success: true, advances });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi khi lấy danh sách tạm ứng" },
      { status: 500 }
    );
  }
}

export const POST = authorizeRoles("ACCOUNTANT")(async (request, _context, authUser) => {
  try {
    const body = await request.json();
    const { id, status, reviewer } = body;

    if (!id || !status) {
      return NextResponse.json(
        { success: false, message: "Thiếu mã phiếu tạm ứng hoặc trạng thái" },
        { status: 400 }
      );
    }

    const reviewerName =
      reviewer || authUser.full_name || authUser.username || "Kế toán trưởng";

    const result = await updateSalaryAdvanceStatus(id, status, reviewerName);
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 400 });
    }

    const emailSent = Boolean(result.emailResult?.success && !result.emailResult?.skipped);
    const emailSkipped = Boolean(result.emailResult?.skipped);

    let message = `Đã ${
      status === "approved" ? "phê duyệt" : status === "disbursed" ? "xác nhận giải ngân" : "từ chối"
    } yêu cầu tạm ứng`;

    if (emailSent) {
      message += ` và tự động gửi email thông báo thanh toán thành công (Mã GD: ${result.data?.transaction_code}).`;
    } else if (emailSkipped) {
      message += ` (Không gửi email: ${
        result.emailResult?.reason === "USER_DISABLED_EMAIL_NOTIFICATIONS"
          ? "Nhân viên đã tắt nhận thông báo qua email"
          : "Chưa cấu hình email hợp lệ"
      }).`;
    }

    return NextResponse.json({
      success: true,
      data: result.data,
      emailResult: result.emailResult,
      message,
    });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý duyệt tạm ứng" },
      { status: 500 }
    );
  }
});
