import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { NextResponse } from "next/server";
import { z } from "zod";
import { adminUpdateAttendance, getAttendanceRecords } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { isPeriodLockedInSql, saveAttendanceAuditLogInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const UpdateAttendanceSchema = z
  .object({
    status: z.enum(["on_time", "late", "early_leave", "on_leave", "absent", "holiday"]).optional(),
    working_hours: z.number().min(0).max(24).optional(),
    overtime_hours: z.number().min(0).max(24).optional(),
    note: z.string().max(500).optional(),
    check_in_time: z.string().trim().max(20).nullable().optional(),
    check_out_time: z.string().trim().max(20).nullable().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await extractUserFromRequest(request);
  const roleUpper = user ? normalizeRole(user.role) : "EMPLOYEE";
  if (!user || roleUpper !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Chỉ Quản trị viên mới có quyền sửa đổi bản ghi chấm công." }, { status: 403 });
  }

  const { id } = await params;
  try {
    const rawBody: unknown = await request.json();
    const parsed = UpdateAttendanceSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Dữ liệu cập nhật chấm công không hợp lệ.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const allRecords = await getAttendanceRecords();
    const existing = allRecords.find((r) => r.id === id);
    const targetDate = parsed.data.date || existing?.date;
    const targetKey =
      targetDate && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
        ? targetDate
        : targetDate && /^\d{4}-\d{2}$/.test(targetDate.slice(0, 7))
        ? targetDate.slice(0, 7)
        : undefined;
    if (targetKey) {
      const lockState = await isPeriodLockedInSql(targetKey);
      if (lockState.locked) {
        return NextResponse.json(
          { error: lockState.reason || `Ngày/kỳ chấm công ${targetKey} đã khóa, không thể sửa đổi.` },
          { status: 423 }
        );
      }
    }

    const { reason, working_hours, overtime_hours, ...restFields } = parsed.data;
    const updatePayload = {
      ...restFields,
      ...(working_hours !== undefined ? { work_hours: working_hours } : {}),
      ...(overtime_hours !== undefined ? { ot_hours: overtime_hours } : {}),
    };
    const result = await adminUpdateAttendance(id, updatePayload);

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await saveAttendanceAuditLogInSql({
      action: "UPDATE_ATTENDANCE_RECORD",
      month: targetDate ? targetDate.slice(0, 7) : undefined,
      targetId: id,
      actorName: user.full_name || user.username || "Admin",
      actorRole: roleUpper,
      reason: reason || "Admin cập nhật bản ghi chấm công",
      details: JSON.stringify({ targetDate, updated: updatePayload }),
    }).catch(() => {});

    return NextResponse.json({ success: true, record: result.data });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi cập nhật chấm công" }, { status: 500 });
  }
}
