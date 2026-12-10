import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getSupplementalShifts,
  upsertSupplementalShift,
  deleteSupplementalShift,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import { isPeriodLockedInSql, saveAttendanceAuditLogInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const UpsertSupplementalShiftSchema = z.object({
  employeeId: z.string().trim().min(1, "Thiếu ID nhân viên"),
  employeeCode: z.string().trim().max(50).optional(),
  employeeName: z.string().trim().max(255).optional(),
  date: z.string().regex(DATE_REGEX, "Ngày phải có định dạng YYYY-MM-DD"),
  startTime: z.string().regex(TIME_REGEX, "Giờ bắt đầu ca phải có định dạng HH:mm hoặc HH:mm:ss"),
  endTime: z.string().regex(TIME_REGEX, "Giờ kết thúc ca phải có định dạng HH:mm hoặc HH:mm:ss"),
  note: z.string().max(1000).optional(),
});

const DeleteSupplementalShiftSchema = z.object({
  employeeId: z.string().trim().min(1, "Thiếu ID nhân viên"),
  employeeCode: z.string().trim().max(50).optional(),
  date: z.string().regex(DATE_REGEX, "Ngày phải có định dạng YYYY-MM-DD"),
});

function hasElevatedAccess(user: {
  role?: string | null;
  username?: string | null;
  employee_code?: string | null;
}): boolean {
  const roleUpper = normalizeRole(user.role);
  return (
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "DEPARTMENT_HEAD" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
}

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }
    const all = await getSupplementalShifts();
    if (hasElevatedAccess(user)) {
      return NextResponse.json({ success: true, supplementalShifts: all });
    }
    const codeLower = user.employee_code?.trim().toLowerCase();
    const own = all.filter(
      (s) =>
        s.employeeId === user.id ||
        (codeLower && s.employeeCode && s.employeeCode.trim().toLowerCase() === codeLower)
    );
    return NextResponse.json({ success: true, supplementalShifts: own });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi tải danh sách Ca bổ sung" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }
    if (!hasElevatedAccess(user)) {
      return NextResponse.json(
        { success: false, error: "Chỉ Quản trị viên hoặc Trưởng phòng mới có quyền cấu hình Ca bổ sung." },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = UpsertSupplementalShiftSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Dữ liệu Ca bổ sung không hợp lệ." },
        { status: 400 }
      );
    }

    const { employeeId, employeeCode, employeeName, date, startTime, endTime, note } = parsed.data;
    if (startTime.slice(0, 5) === endTime.slice(0, 5)) {
      return NextResponse.json(
        { success: false, error: "Giờ bắt đầu và giờ kết thúc Ca bổ sung không được trùng nhau." },
        { status: 400 }
      );
    }

    const lockStatus = await isPeriodLockedInSql(date);
    if (lockStatus.locked) {
      return NextResponse.json(
        {
          success: false,
          error: lockStatus.reason || `Ngày/kỳ công ${date} đã được CHỐT & KHÓA. Không thể sửa Ca bổ sung.`,
        },
        { status: 423 }
      );
    }

    const saved = await upsertSupplementalShift({
      employeeId,
      employeeCode,
      employeeName,
      date,
      startTime,
      endTime,
      shiftCode: "CBS",
      shiftName: "Ca bổ sung",
      note,
      createdBy: user.full_name || user.username || "Quản trị viên",
    });

    await saveAttendanceAuditLogInSql({
      action: "UPSERT_SUPPLEMENTAL_SHIFT",
      month: date,
      targetId: saved.id,
      actorName: user.full_name || user.username || "Quản trị viên",
      actorRole: normalizeRole(user.role),
      reason: note || `Điều phối Ca bổ sung (${startTime.slice(0, 5)} - ${endTime.slice(0, 5)})`,
      details: JSON.stringify(saved),
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      supplementalShift: saved,
      message: `Đã lưu Ca bổ sung (${saved.startTime.slice(0, 5)} - ${saved.endTime.slice(0, 5)}) cho ${employeeCode || employeeId} ngày ${date}.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi máy chủ khi lưu Ca bổ sung" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }
    if (!hasElevatedAccess(user)) {
      return NextResponse.json(
        { success: false, error: "Chỉ Quản trị viên hoặc Trưởng phòng mới có quyền xóa Ca bổ sung." },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => ({}));
    const parsed = DeleteSupplementalShiftSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || "Thiếu thông tin xóa Ca bổ sung." },
        { status: 400 }
      );
    }

    const { employeeId, employeeCode, date } = parsed.data;
    const lockStatus = await isPeriodLockedInSql(date);
    if (lockStatus.locked) {
      return NextResponse.json(
        {
          success: false,
          error: lockStatus.reason || `Ngày/kỳ công ${date} đã được CHỐT & KHÓA. Không thể xóa Ca bổ sung.`,
        },
        { status: 423 }
      );
    }

    await deleteSupplementalShift({ employeeId, employeeCode, date });
    await saveAttendanceAuditLogInSql({
      action: "DELETE_SUPPLEMENTAL_SHIFT",
      month: date,
      targetId: `supp_${employeeId}_${date}`,
      actorName: user.full_name || user.username || "Quản trị viên",
      actorRole: normalizeRole(user.role),
      reason: `Hủy điều phối Ca bổ sung ngày ${date}`,
      details: JSON.stringify({ employeeId, employeeCode, date }),
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Đã hủy Ca bổ sung ngày ${date}.`,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi máy chủ khi xóa Ca bổ sung" },
      { status: 500 }
    );
  }
}
