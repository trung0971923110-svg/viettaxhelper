import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, authorizeRoles, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getLockedAttendancePeriodsFromSql,
  lockOrUnlockAttendancePeriodInSql,
  isSqlServerConfigured,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

const LockPeriodSchema = z.object({
  action: z.enum(["lock", "unlock"]),
  month: z.string().regex(MONTH_REGEX, "Định dạng tháng phải là YYYY-MM"),
  reason: z.string().trim().min(5, "Vui lòng nhập lý do tối thiểu 5 ký tự để lưu biên bản kiểm toán").max(1000),
});

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    if (!isSqlServerConfigured()) {
      return NextResponse.json({ success: true, lockedMonths: [], auditLogs: [] });
    }

    const roleUpper = normalizeRole(user.role);
    const isAdminOrAccountant =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    const data = await getLockedAttendancePeriodsFromSql();
    return NextResponse.json({
      success: true,
      lockedMonths: data.lockedMonths,
      auditLogs: isAdminOrAccountant ? data.auditLogs : [],
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi đọc trạng thái khóa kỳ công" },
      { status: 500 }
    );
  }
}

export const POST = authorizeRoles("ACCOUNTANT")(async (request, _context, authUser) => {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = LockPeriodSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Dữ liệu yêu cầu không hợp lệ." },
        { status: 400 }
      );
    }

    const { action, month, reason } = parsed.data;
    const actorName = authUser.full_name || authUser.username || "Admin";
    const actorRole = normalizeRole(authUser.role);

    const res = await lockOrUnlockAttendancePeriodInSql({
      action: action === "lock" ? "LOCK" : "UNLOCK",
      month,
      actorName,
      actorRole,
      reason,
    });

    if (!res.success) {
      return NextResponse.json(
        { success: false, message: res.error || "Không thể cập nhật khóa kỳ công trên SQL Server." },
        { status: 500 }
      );
    }

    const updated = await getLockedAttendancePeriodsFromSql();
    return NextResponse.json({
      success: true,
      action,
      month,
      lockedMonths: updated.lockedMonths,
      auditLogs: updated.auditLogs,
      message:
        action === "lock"
          ? `Đã CHỐT & KHÓA kỳ chấm công tháng ${month} trên SQL Server.`
          : `Đã MỞ KHÓA kỳ chấm công tháng ${month} trên SQL Server.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi cập nhật khóa kỳ công" },
      { status: 500 }
    );
  }
});
