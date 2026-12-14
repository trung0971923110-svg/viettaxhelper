import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import Decimal from "decimal.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import { getVnMonthString } from "@/lib/tien-ich/thoi-gian-vn";
import { isPeriodLockedInSql, saveAttendanceAuditLogInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const RecalcBodySchema = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/, "Tháng phải có định dạng YYYY-MM").optional(),
  departmentId: z.string().trim().optional(),
  manual: z.boolean().optional(),
});

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      roleUpper === "DEPARTMENT_HEAD";

    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get("month");
    const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : getVnMonthString();
    const rawDept = searchParams.get("departmentId") || undefined;
    const effectiveDepartmentId =
      roleUpper === "DEPARTMENT_HEAD" && user.department ? user.department : rawDept;
    const syncSql = isElevated && searchParams.get("sync") === "true";

    const result = await calculateMonthlyAttendance(month, effectiveDepartmentId, { syncSql });
    if (!isElevated && Array.isArray(result.records)) {
      const ownRecords = result.records.filter(
        (r) =>
          r.employee_id === user.id ||
          (user.employee_code && r.employee_code?.toUpperCase() === user.employee_code.toUpperCase())
      );
      const uniqueOwnEmployees = new Set(
        ownRecords.map((r) => r.employee_id || r.employee_code).filter(Boolean)
      );
      const ownTotalWorkDays = ownRecords
        .reduce((acc, r) => acc.plus(new Decimal(r.work_day || 0)), new Decimal(0))
        .toDecimalPlaces(1)
        .toNumber();
      const ownTotalOtHours = ownRecords
        .reduce((acc, r) => acc.plus(new Decimal(r.ovt_hours || 0)), new Decimal(0))
        .toDecimalPlaces(1)
        .toNumber();
      return NextResponse.json({
        success: true,
        result: {
          ...result,
          total_employees: uniqueOwnEmployees.size,
          total_records: ownRecords.length,
          total_work_days: ownTotalWorkDays,
          total_ot_hours: ownTotalOtHours,
          records: ownRecords,
        },
      });
    }
    return NextResponse.json({ success: true, result });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi tính toán bảng tổng hợp chấm công tháng" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      roleUpper === "DEPARTMENT_HEAD";

    if (!isElevated) {
      return NextResponse.json(
        { error: "Chỉ Quản trị viên, Kế toán hoặc Trưởng phòng mới có quyền tính & đồng bộ bảng công toàn công ty." },
        { status: 403 }
      );
    }

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim()) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        return NextResponse.json({ error: "Payload JSON không hợp lệ." }, { status: 400 });
      }
    }

    const parsed = RecalcBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Tham số tính công không hợp lệ." },
        { status: 400 }
      );
    }

    const month = parsed.data.month || getVnMonthString();
    const lockState = await isPeriodLockedInSql(month);
    if (lockState.locked) {
      return NextResponse.json(
        { error: lockState.reason || `Kỳ chấm công tháng ${month} đã khóa, không thể tính toán & ghi đè bảng công.` },
        { status: 423 }
      );
    }

    const effectiveDepartmentId =
      roleUpper === "DEPARTMENT_HEAD" && user.department
        ? user.department
        : parsed.data.departmentId;

    const result = await calculateMonthlyAttendance(month, effectiveDepartmentId);

    // Chỉ ghi nhật ký kiểm toán khi người dùng chủ động bấm "Tính lại công" (tránh spam Audit Log mỗi 30s tự động)
    if (parsed.data.manual === true) {
      await saveAttendanceAuditLogInSql({
        action: "RECALCULATE_MONTHLY_ATTENDANCE",
        month,
        actorName: user.full_name || user.username || "Quản trị viên",
        actorRole: roleUpper,
        reason: `Tính lại & đồng bộ bảng công tháng ${month}`,
        details: JSON.stringify({ departmentId: effectiveDepartmentId || null, totalEmployees: result.total_employees }),
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: `Đã tính toán và đồng bộ công thành công cho tháng ${month}`,
      result,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi đồng bộ tính toán bảng chấm công" },
      { status: 500 }
    );
  }
}
