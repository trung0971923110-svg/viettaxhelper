import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import { getAttendanceRecords, checkIn, checkOut } from "@/lib/dich-vu/dich-vu-nhan-vien";
import { isPeriodLockedInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { getVnMonthString } from "@/lib/tien-ich/thoi-gian-vn";

const AttendanceActionSchema = z.object({
  action: z.enum(["check_in", "check_out"]),
  note: z.string().max(1000).optional(),
  employeeId: z.string().trim().min(1).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    let employeeId = searchParams.get("employeeId") || undefined;
    const date = searchParams.get("date") || undefined;
    const month = searchParams.get("month") || undefined;

    const roleUpper = normalizeRole(user.role);
    const isFullReader =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";
    const isDeptHead = roleUpper === "DEPARTMENT_HEAD";

    if (!isFullReader && !isDeptHead) {
      employeeId = user.id;
    }

    let records = await getAttendanceRecords({ employeeId, date, month });
    if (isDeptHead && !isFullReader && user.department) {
      const myDept = user.department.trim().toLowerCase();
      records = records.filter((r) => (r.department || "").trim().toLowerCase() === myDept);
    } else if (!isFullReader && !isDeptHead) {
      records = records.filter(
        (r) =>
          r.employee_id === user.id ||
          (user.employee_code && r.employee_code?.toLowerCase() === user.employee_code.toLowerCase())
      );
    }
    return NextResponse.json({ records });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi tải dữ liệu chấm công" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập hoặc tài khoản đã bị khóa" }, { status: 401 });
  }

  try {
    const roleUpper = normalizeRole(user.role);
    const isAdminUser =
      roleUpper === "SUPER_ADMIN" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    // Ngăn nhân viên gọi thẳng POST /api/cham-cong để bypass Dynamic QR
    if (!isAdminUser) {
      return NextResponse.json(
        { error: "Vui lòng thực hiện chấm công bằng tính năng Quét mã QR tại Kiosk công ty." },
        { status: 403 }
      );
    }

    const rawBody = await request.json().catch(() => null);
    const parsed = AttendanceActionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Hành động chấm công không hợp lệ" },
        { status: 400 }
      );
    }

    const { action, note, employeeId } = parsed.data;
    if (!employeeId || employeeId === user.id) {
      return NextResponse.json(
        { error: "Tài khoản Quản trị viên vui lòng chọn mã nhân viên cần ghi nhận chấm công hộ." },
        { status: 400 }
      );
    }

    const vnMonth = getVnMonthString();
    const lockState = await isPeriodLockedInSql(vnMonth);
    if (lockState.locked) {
      return NextResponse.json({ error: lockState.reason || `Kỳ ${vnMonth} đã khóa.` }, { status: 423 });
    }

    const proxyNote = note
      ? `${note} (Ghi nhận bởi ${user.full_name || user.username})`
      : `Ghi nhận bởi ${user.full_name || user.username}`;

    if (action === "check_in") {
      const result = await checkIn(employeeId, proxyNote);
      if (result.error && !result.data) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, record: result.data, message: result.error || "Chấm công vào thành công!" });
    }

    const result = await checkOut(employeeId, proxyNote);
    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ success: true, record: result.data, message: "Chấm công ra thành công!" });
  } catch (err: unknown) {
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi xử lý chấm công" }, { status: 500 });
  }
}
