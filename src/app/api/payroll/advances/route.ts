import { NextResponse } from "next/server";
import { authorizeRoles } from "@/lib/auth";
import {
  getSalaryAdvances,
  updateSalaryAdvanceStatus,
} from "@/lib/services/employee-service";

export async function GET() {
  try {
    const advances = await getSalaryAdvances();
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
