import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, authorizeRoles, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getLockedAttendancePeriodsFromSql,
  lockOrUnlockAttendancePeriodInSql,
  isSqlServerConfigured,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const LockPeriodSchema = z
  .object({
    action: z.enum(["lock", "unlock"]),
    scope: z.enum(["month", "day"]).optional().default("month"),
    month: z.string().regex(MONTH_REGEX, "Định dạng tháng phải là YYYY-MM").optional(),
    date: z.string().regex(DATE_REGEX, "Định dạng ngày phải là YYYY-MM-DD").optional(),
    dates: z.array(z.string().regex(DATE_REGEX, "Định dạng ngày phải là YYYY-MM-DD")).max(31).optional(),
    reason: z.string().trim().min(5, "Vui lòng nhập lý do tối thiểu 5 ký tự để lưu biên bản kiểm toán").max(1000),
  })
  .superRefine((val, ctx) => {
    if (val.scope === "day") {
      const hasDate = Boolean(val.date) || (Array.isArray(val.dates) && val.dates.length > 0);
      if (!hasDate) {
        ctx.addIssue({ code: "custom", message: "Vui lòng chọn ít nhất 1 ngày để chốt/mở khóa theo ngày." });
      }
    } else if (!val.month) {
      ctx.addIssue({ code: "custom", message: "Vui lòng chọn tháng (YYYY-MM) để chốt/mở khóa theo tháng." });
    }
  });

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    if (!isSqlServerConfigured()) {
      return NextResponse.json({ success: true, lockedMonths: [], lockedDates: [], auditLogs: [] });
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
      lockedDates: data.lockedDates,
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

    const { action, scope, month, date, dates, reason } = parsed.data;
    const targetDates =
      scope === "day"
        ? Array.from(new Set([...(dates || []), ...(date ? [date] : [])])).sort()
        : undefined;
    const actorName = authUser.full_name || authUser.username || "Admin";
    const actorRole = normalizeRole(authUser.role);

    const res = await lockOrUnlockAttendancePeriodInSql({
      action: action === "lock" ? "LOCK" : "UNLOCK",
      scope,
      month,
      dates: targetDates,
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
    const targetLabel =
      scope === "day" && targetDates && targetDates.length > 0
        ? targetDates.length === 1
          ? `ngày ${targetDates[0].split("-").reverse().join("/")}`
          : `${targetDates.length} ngày (${targetDates[0].split("-").reverse().join("/")} → ${targetDates[targetDates.length - 1].split("-").reverse().join("/")})`
        : `tháng ${month}`;

    return NextResponse.json({
      success: true,
      action,
      scope,
      month,
      dates: targetDates,
      lockedMonths: updated.lockedMonths,
      lockedDates: updated.lockedDates,
      auditLogs: updated.auditLogs,
      message:
        action === "lock"
          ? `Đã CHỐT & KHÓA công ${targetLabel} trên SQL Server.`
          : `Đã MỞ KHÓA công ${targetLabel} trên SQL Server.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, message: err instanceof Error ? err.message : "Lỗi cập nhật khóa kỳ công" },
      { status: 500 }
    );
  }
});
