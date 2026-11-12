import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeRoles } from "@/lib/xac-thuc";
import { disburseSalaryPayment } from "@/lib/dich-vu/dich-vu-nhan-vien";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const DisburseEmployeeSchema = z.object({
  id: z.string().trim().min(1).optional(),
  employeeId: z.string().trim().min(1).optional(),
  netSalary: z.coerce.number().min(0).finite().optional(),
  net: z.coerce.number().min(0).finite().optional(),
  note: z.string().max(1000).optional(),
});

const DisburseBodySchema = z.object({
  employeeId: z.string().trim().min(1).optional(),
  month: z.string().regex(MONTH_REGEX, "Kỳ lương month phải có định dạng YYYY-MM"),
  netSalary: z.coerce.number().min(0).finite().optional(),
  note: z.string().max(1000).optional(),
  employees: z.array(DisburseEmployeeSchema).optional(),
});

/**
 * POST /api/bang-luong/chi-tra
 * Quyền: ACCOUNTANT hoặc SUPER_ADMIN
 * Thực hiện chuyển khoản/giải ngân lương tháng đã CHỐT cho nhân viên và tự động gửi email thông báo
 */
export const POST = authorizeRoles("ACCOUNTANT")(async (request, _context, authUser) => {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = DisburseBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsed.error.issues[0]?.message || "Dữ liệu yêu cầu chi trả lương không hợp lệ.",
        },
        { status: 400 }
      );
    }

    const { employeeId, month: selectedMonth, netSalary, employees, note } = parsed.data;
    // Khóa danh tính người duyệt chi theo tài khoản đang đăng nhập (không tin giá trị reviewer từ client)
    const reviewerName = authUser.full_name || authUser.username || "Kế toán trưởng";

    // 1. Trường hợp chi trả hàng loạt cho danh sách nhân viên
    if (Array.isArray(employees) && employees.length > 0) {
      const results = [];
      let emailsSent = 0;
      let emailsSkipped = 0;
      let succeededCount = 0;
      let failedCount = 0;

      for (const emp of employees) {
        const targetId = emp.id || emp.employeeId;
        if (!targetId) {
          failedCount++;
          results.push({
            success: false,
            transactionCode: "",
            employeeName: "",
            amount: 0,
            error: "Thiếu mã định danh nhân viên trong danh sách chi trả.",
          });
          continue;
        }

        const res = await disburseSalaryPayment({
          employeeId: targetId,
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
          { status: 400 }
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
      note: note || `Chi trả tiền lương kỳ Tháng ${selectedMonth.slice(5)}/${selectedMonth.slice(0, 4)}`,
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
      { success: false, message: "Lỗi máy chủ khi xử lý chuyển lương" },
      { status: 500 }
    );
  }
});
