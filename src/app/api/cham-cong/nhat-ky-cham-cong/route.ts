import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getRawPunchLogs,
  getRawPunchLogById,
  saveRawPunchLog,
  deleteRawPunchLog,
  updateRawPunchLogNote,
  calculateMonthlyAttendance,
  adjustDayPunches,
} from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import { isPeriodLockedInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const DATE_REGEX = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const CreatePunchSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  employee_id: z.string().trim().min(1).optional(),
  employeeId: z.string().trim().min(1).optional(),
  employee_code: z.string().trim().max(50).optional(),
  employeeCode: z.string().trim().max(50).optional(),
  employee_name: z.string().trim().max(255).optional(),
  employeeName: z.string().trim().max(255).optional(),
  department: z.string().trim().max(100).optional(),
  date: z.string().regex(DATE_REGEX, "Ngày quẹt thẻ phải có định dạng YYYY-MM-DD"),
  time: z.string().regex(TIME_REGEX, "Giờ quẹt thẻ phải có định dạng HH:mm hoặc HH:mm:ss"),
  device: z.string().trim().max(100).optional(),
  machine_status: z.enum(["Vào", "Ra", "Tự động"]).optional(),
  machineStatus: z.enum(["Vào", "Ra", "Tự động"]).optional(),
  verify_type: z.string().trim().max(100).optional(),
  verifyType: z.string().trim().max(100).optional(),
  source: z.enum(["machine", "manual", "web"]).optional(),
  note: z.string().max(1000).optional(),
  allowMultiPunch: z.boolean().optional(),
});

const PatchPunchNoteSchema = z.object({
  id: z.string().trim().min(1, "Thiếu ID lượt quẹt thẻ"),
  note: z.string().max(1000).optional(),
});

const AdjustPairItemSchema = z.object({
  inTime: z.union([z.string().regex(TIME_REGEX), z.null(), z.literal("")]).optional(),
  outTime: z.union([z.string().regex(TIME_REGEX), z.null(), z.literal("")]).optional(),
});

const AdjustDayPunchesSchema = z.object({
  employeeId: z.string().trim().min(1).optional(),
  employeeCode: z.string().trim().max(50).optional(),
  employeeName: z.string().trim().max(255).optional(),
  department: z.string().trim().max(100).optional(),
  date: z.string().regex(DATE_REGEX, "Ngày điều chỉnh phải có định dạng YYYY-MM-DD"),
  inTime: z.union([z.string().regex(TIME_REGEX), z.null()]).optional(),
  outTime: z.union([z.string().regex(TIME_REGEX), z.null()]).optional(),
  pairs: z.array(AdjustPairItemSchema).max(6).optional(),
  note: z.string().max(1000).optional(),
});

function hasFullCompanyReadAccess(user: { role?: string | null; username?: string | null; employee_code?: string | null }): boolean {
  const roleUpper = normalizeRole(user.role);
  return (
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
}

function hasAdminMutationAccess(user: { role?: string | null; username?: string | null; employee_code?: string | null }): boolean {
  const roleUpper = normalizeRole(user.role);
  return (
    roleUpper === "SUPER_ADMIN" ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
}

export async function GET(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  const roleUpper = normalizeRole(user.role);
  const canReadAll = hasFullCompanyReadAccess(user);
  const isDeptHead = roleUpper === "DEPARTMENT_HEAD";

  const { searchParams } = new URL(request.url);
  const rawFrom = searchParams.get("fromDate") || undefined;
  const rawTo = searchParams.get("toDate") || undefined;
  const rawMonth = searchParams.get("month") || undefined;
  const preserveAll = searchParams.get("preserveAll") === "true";

  const targetEmployeeId =
    canReadAll || isDeptHead
      ? searchParams.get("employeeId") || undefined
      : user.id || user.employee_code || undefined;

  const department = canReadAll
    ? searchParams.get("department") || undefined
    : isDeptHead
    ? user.department || undefined
    : undefined;

  try {
    let logs = await getRawPunchLogs({
      employeeId: targetEmployeeId,
      fromDate: rawFrom,
      toDate: rawTo,
      month: rawMonth,
      department,
      preserveAllPunches: preserveAll,
    });

    if (isDeptHead && !canReadAll && user.department) {
      const myDept = user.department.trim().toLowerCase();
      logs = logs.filter((l) => (l.department || "").trim().toLowerCase() === myDept);
    } else if (!canReadAll && !isDeptHead) {
      logs = logs.filter(
        (l) =>
          l.employee_id === user.id ||
          (user.employee_code && l.employee_code?.toLowerCase() === user.employee_code.toLowerCase())
      );
    }
    return NextResponse.json({ success: true, count: logs.length, logs });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lấy dữ liệu quẹt thẻ thô" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  if (!hasAdminMutationAccess(user)) {
    return NextResponse.json(
      { error: "Nhân viên vui lòng chấm công qua quét mã QR; chỉ Quản trị viên mới được ghi log thủ công." },
      { status: 403 }
    );
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = CreatePunchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu quẹt thẻ không hợp lệ" },
        { status: 400 }
      );
    }

    const body = parsed.data;
    const empId = body.employee_id || body.employeeId;
    const empCode = body.employee_code || body.employeeCode || "NV";
    const empName = body.employee_name || body.employeeName || "Nhân viên";

    if (!empId) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên (employee_id)" }, { status: 400 });
    }

    const month = body.date.slice(0, 7);
    const lockState = await isPeriodLockedInSql(month);
    if (lockState.locked) {
      return NextResponse.json({ error: lockState.reason || `Kỳ ${month} đã bị khóa.` }, { status: 423 });
    }

    const formattedTime = body.time.length === 5 ? `${body.time}:00` : body.time;
    const newLog = await saveRawPunchLog(
      {
        id: body.id,
        employee_id: empId,
        employee_code: empCode,
        employee_name: empName,
        department: body.department || "Văn phòng",
        date: body.date,
        time: formattedTime,
        device: (body.device && body.device !== "Kiosk QR Lễ Tân" && body.device !== "Camera Quét QR") ? body.device : "Chấm công thủ công",
        machine_status: body.machine_status || body.machineStatus || "Vào",
        verify_type: body.verify_type || body.verifyType || "Admin hiệu chỉnh",
        source: body.source || "manual",
        note: body.note,
      },
      { allowMultiPunch: body.allowMultiPunch }
    );

    await calculateMonthlyAttendance(month);

    return NextResponse.json({
      success: true,
      message: "Đã lưu lượt quẹt thẻ thô và tự động đồng bộ sang bảng tổng hợp công",
      log: newLog,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lưu lượt quẹt thẻ thô" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  if (!hasAdminMutationAccess(user)) {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền xóa lượt quẹt thẻ chấm công." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  const reason = searchParams.get("reason")?.trim() || undefined;
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID lượt quẹt thẻ cần xóa" }, { status: 400 });
  }
  if (!reason || reason.length < 3) {
    return NextResponse.json({ error: "Vui lòng nhập lý do xóa tối thiểu 3 ký tự để lưu vết kiểm toán." }, { status: 400 });
  }

  try {
    const existingLog = await getRawPunchLogById(id);
    if (!existingLog) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để xóa" }, { status: 404 });
    }

    const logMonth = existingLog.date.slice(0, 7);
    const lockState = await isPeriodLockedInSql(logMonth);
    if (lockState.locked) {
      return NextResponse.json({ error: lockState.reason || `Kỳ ${logMonth} đã bị khóa.` }, { status: 423 });
    }

    const operator = user.full_name || user.username || user.employee_code || "Admin";
    const deleted = await deleteRawPunchLog(id, reason, operator, normalizeRole(user.role));
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để xóa" }, { status: 404 });
    }

    // Tính lại ĐÚNG tháng của lượt quẹt thẻ vừa xóa (không phải luôn tính tháng hiện tại)
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(logMonth)) {
      await calculateMonthlyAttendance(logMonth);
    }

    return NextResponse.json({
      success: true,
      deletedMonth: logMonth,
      message: "Đã xóa lượt quẹt thẻ thô và ghi nhận vào nhật ký kiểm toán (Audit Trail)",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi xóa lượt quẹt thẻ" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  if (!hasAdminMutationAccess(user)) {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền cập nhật ghi chú lượt quẹt thẻ." }, { status: 403 });
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = PatchPunchNoteSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Thiếu ID lượt quẹt thẻ cần ghi chú" },
        { status: 400 }
      );
    }

    const { id, note } = parsed.data;
    const existingLog = await getRawPunchLogById(id);
    if (!existingLog) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để cập nhật" }, { status: 404 });
    }
    const lockState = await isPeriodLockedInSql(existingLog.date.slice(0, 7));
    if (lockState.locked) {
      return NextResponse.json({ error: lockState.reason || "Kỳ đã bị khóa." }, { status: 423 });
    }

    const updated = await updateRawPunchLogNote(id, String(note || ""));
    if (!updated) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để cập nhật" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: "Đã cập nhật ghi chú thành công",
      log: updated,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi cập nhật ghi chú" },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  if (!hasAdminMutationAccess(user)) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) mới có quyền điều chỉnh giờ chấm công vào/ra." },
      { status: 403 }
    );
  }

  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = AdjustDayPunchesSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dữ liệu điều chỉnh giờ công không hợp lệ" },
        { status: 400 }
      );
    }

    const { employeeId, employeeCode, employeeName, department, date, inTime, outTime, pairs, note } = parsed.data;

    if (!employeeId && !employeeCode) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên" }, { status: 400 });
    }

    const month = date.slice(0, 7);
    const lockState = await isPeriodLockedInSql(month);
    if (lockState.locked) {
      return NextResponse.json({ error: lockState.reason || `Kỳ ${month} đã bị khóa.` }, { status: 423 });
    }

    const operator = user.full_name || user.username || user.employee_code || "Admin";
    const result = await adjustDayPunches({
      employee_id: employeeId || employeeCode || "",
      employee_code: employeeCode,
      employee_name: employeeName,
      department: department,
      date,
      in_time: inTime !== undefined ? inTime : undefined,
      out_time: outTime !== undefined ? outTime : undefined,
      pairs,
      note,
      operator,
    });

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật giờ vào/ra thành công cho ngày ${date}`,
      data: result,
      savedLogs: result.savedLogs,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi điều chỉnh giờ chấm công" },
      { status: 500 }
    );
  }
}

