import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getAttendanceAdjustments,
  updateAttendanceAdjustmentStatus,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import { calculateMonthlyAttendance } from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import { isPeriodLockedInSql, saveAttendanceAuditLogInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const ApproveAdjustmentSchema = z.object({
  id: z.string().trim().min(1, "Thiếu mã giải trình"),
  status: z.enum(["approved", "rejected"]),
});

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN" || roleUpper === "ACCOUNTANT";
    const isDeptHead = roleUpper === "DEPARTMENT_HEAD";

    let adjustments = await getAttendanceAdjustments();
    if (isDeptHead && user.department) {
      const deptKey = user.department.trim().toLowerCase();
      adjustments = adjustments.filter(
        (a) => (a.department || "").trim().toLowerCase() === deptKey
      );
    } else if (!isAdmin && !isDeptHead) {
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
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, message: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isAdmin = roleUpper === "SUPER_ADMIN";
    const isDeptHead = roleUpper === "DEPARTMENT_HEAD";

    if (!isAdmin && !isDeptHead) {
      return NextResponse.json(
        { success: false, message: "Chỉ Quản trị viên hoặc Trưởng phòng mới có quyền duyệt giải trình chấm công." },
        { status: 403 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ success: false, message: "Payload JSON không hợp lệ." }, { status: 400 });
    }

    const parsed = ApproveAdjustmentSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || "Dữ liệu duyệt giải trình không hợp lệ." },
        { status: 400 }
      );
    }

    const allAdjustments = await getAttendanceAdjustments();
    const targetAdj = allAdjustments.find((a) => a.id === parsed.data.id);
    if (!targetAdj) {
      return NextResponse.json({ success: false, message: "Không tìm thấy đơn giải trình chấm công." }, { status: 404 });
    }

    const isSelf =
      targetAdj.employee_id === user.id ||
      (Boolean(user.employee_code) && targetAdj.employee_code?.toUpperCase() === user.employee_code?.toUpperCase());
    if (isSelf) {
      return NextResponse.json(
        { success: false, message: "Không được phép tự duyệt đơn giải trình của chính mình." },
        { status: 403 }
      );
    }

    if (isDeptHead && user.department) {
      const sameDept = (targetAdj.department || "").trim().toLowerCase() === user.department.trim().toLowerCase();
      if (!sameDept) {
        return NextResponse.json(
          { success: false, message: "Trưởng phòng chỉ được phép duyệt đơn giải trình thuộc phòng ban của mình." },
          { status: 403 }
        );
      }
    }

    const targetDate = (targetAdj.date || "").trim();
    const targetMonth = targetDate.slice(0, 7);
    if (/^\d{4}-\d{2}-\d{2}$/.test(targetDate) || /^\d{4}-\d{2}$/.test(targetMonth)) {
      const lockState = await isPeriodLockedInSql(/^\d{4}-\d{2}-\d{2}$/.test(targetDate) ? targetDate : targetMonth);
      if (lockState.locked) {
        return NextResponse.json(
          { success: false, message: lockState.reason || `Ngày/kỳ chấm công ${targetDate || targetMonth} đã khóa, không thể duyệt đơn giải trình.` },
          { status: 423 }
        );
      }
    }

    const reviewerName = user.full_name || user.username || "Quản trị viên";
    const result = await updateAttendanceAdjustmentStatus(parsed.data.id, parsed.data.status, reviewerName);
    if (result.error) {
      return NextResponse.json({ success: false, message: result.error }, { status: 404 });
    }

    if (parsed.data.status === "approved" && targetMonth && /^\d{4}-\d{2}$/.test(targetMonth)) {
      await calculateMonthlyAttendance(targetMonth);
    }

    await saveAttendanceAuditLogInSql({
      action: `ADJUSTMENT_${parsed.data.status.toUpperCase()}`,
      month: targetMonth || undefined,
      targetId: parsed.data.id,
      actorName: reviewerName,
      actorRole: roleUpper,
      reason: `Duyệt giải trình (${parsed.data.status})`,
      details: JSON.stringify({ employeeId: targetAdj.employee_id, date: targetAdj.date }),
    }).catch((err) => {
      console.warn("[AuditLog] Không thể ghi audit log duyệt giải trình:", err);
    });

    return NextResponse.json({ success: true, data: result.data });
  } catch (error: unknown) {
    return NextResponse.json(
      { success: false, message: (error instanceof Error ? error.message : String(error)) || "Lỗi xử lý duyệt giải trình" },
      { status: 500 }
    );
  }
}
