import { NextResponse } from "next/server";
import { authorizeRoles } from "@/lib/xac-thuc";
import { disburseSalaryPayment } from "@/lib/dich-vu/dich-vu-nhan-vien";

/**
 * POST /api/payroll/disburse
 * Quyền: ACCOUNTANT hoặc SUPER_ADMIN
 * Thực hiện chuyển khoản/giải ngân lương tháng cho nhân viên và tự động gửi email thông báo
 */
export const POST = authorizeRoles("ACCOUNTANT")(async (request, _context, authUser) => {
  try {
    const body = await request.json();
    const { employeeId, month, netSalary, reviewer, employees } = body;

    const reviewerName =
      reviewer || authUser.full_name || authUser.username || "Kế toán trưởng";
    const selectedMonth = month || "2026-09";

    // 1. Trường hợp chi trả hàng loạt cho danh sách nhân viên
    if (Array.isArray(employees) && employees.length > 0) {
      const results = [];
      let emailsSent = 0;
      let emailsSkipped = 0;
      let succeededCount = 0;
      let failedCount = 0;

      for (const emp of employees) {
        const res = await disburseSalaryPayment({
          employeeId: emp.id || emp.employeeId,
          month: selectedMonth,
          netSalary: emp.netSalary ?? emp.net,
          reviewer: reviewerName,
          note: emp.note || `Chi trả tiền lương kỳ Tháng ${selectedMonth.slice(5)}/${selectedMonth.slice(0, 4)}`,
        });

        if (res.success) {
          succeededCount++;
          if (res.emailResult?.success && !res.emailResult?.skipped) {
            emailsSent++;
          } else if (res.emailResult?.skipped) {
            emailsSkipped++;
          }
        } else {
          failedCount++;
        }

        results.push(res);
      }

      if (succeededCount === 0 && failedCount > 0) {
        return NextResponse.json(
          {
            success: false,
            message: results[0]?.error || "Không thể xử lý chi trả lương cho danh sách nhân viên.",
            summary: { total: results.length, succeededCount, failedCount, emailsSent, emailsSkipped },
            results,
          },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: failedCount === 0,
        message:
          failedCount > 0
            ? `Đã chuyển lương ${succeededCount}/${results.length} nhân viên, ${failedCount} nhân viên thất bại.`
            : `Đã hoàn tất lệnh chuyển lương cho ${results.length} nhân viên (Đã gửi ${emailsSent} email thông báo, bỏ qua ${emailsSkipped} do cài đặt người dùng).`,
        summary: {
          total: results.length,
          succeededCount,
          failedCount,
          emailsSent,
          emailsSkipped,
        },
        results,
      });
    }

    // 2. Trường hợp chi trả cho một nhân viên cụ thể
    if (!employeeId) {
      return NextResponse.json(
        { success: false, message: "Vui lòng cung cấp mã nhân viên (employeeId) hoặc danh sách (employees)" },
        { status: 400 }
      );
    }

    const result = await disburseSalaryPayment({
      employeeId,
      month: selectedMonth,
      netSalary,
      reviewer: reviewerName,
      note: body.note || `Chi trả tiền lương kỳ Tháng ${selectedMonth.slice(5)}/${selectedMonth.slice(0, 4)}`,
    });

    if (!result.success) {
      return NextResponse.json(
        { success: false, message: result.error || "Không thể thực hiện chi trả lương" },
        { status: 400 }
      );
    }

    const emailSent = Boolean(result.emailResult?.success && !result.emailResult?.skipped);
    const emailSkipped = Boolean(result.emailResult?.skipped);

    let message = `Đã thực hiện lệnh chuyển lương cho nhân viên ${result.employeeName}`;
    if (emailSent) {
      message += ` và gửi email thông báo thành công (Mã GD: ${result.transactionCode}).`;
    } else if (emailSkipped) {
      message += ` (Không gửi email: ${
        result.emailResult?.reason === "USER_DISABLED_EMAIL_NOTIFICATIONS"
          ? "Nhân viên đã tắt nhận thông báo qua email"
          : "Chưa cấu hình email hợp lệ"
      }).`;
    }

    return NextResponse.json({
      success: true,
      message,
      data: result,
    });
  } catch (error: unknown) {
    console.error("[Payroll Disburse API] Lỗi:", error);
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý chuyển lương" },
      { status: 500 }
    );
  }
});
