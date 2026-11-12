import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { decodeSessionCookie } from "@/lib/xac-thuc/phien-dang-nhap";
import {
  getRawPunchLogs,
  saveRawPunchLog,
  deleteRawPunchLog,
  updateRawPunchLogNote,
  calculateMonthlyAttendance,
  adjustDayPunches,
} from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

async function getSessionUser(request?: Request) {
  const user = await extractUserFromRequest(request);
  if (user) return user;
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  return decodeSessionCookie(sessionCookie.value);
}

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  const { searchParams } = new URL(request.url);
  // Nếu là tài khoản dưới Admin, BẮT BUỘC chỉ được lấy nhật ký của chính mình
  const targetEmployeeId = (isAdmin ? searchParams.get("employeeId") : (user.id || user.employee_code)) || undefined;
  const fromDate = searchParams.get("fromDate") || undefined;
  const toDate = searchParams.get("toDate") || undefined;
  const month = searchParams.get("month") || undefined;
  const department = isAdmin ? searchParams.get("department") || undefined : undefined;

  try {
    let logs = await getRawPunchLogs({ employeeId: targetEmployeeId, fromDate, toDate, month, department });
    if (!isAdmin) {
      logs = logs.filter(
        (l) =>
          l.employee_id === user.id ||
          (user.employee_code && l.employee_code === user.employee_code)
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
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const isAdmin = Boolean(user) && (
      String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
      String(user?.role || "").toUpperCase() === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01"
    );

    if (!isAdmin) {
      return NextResponse.json(
        { error: "Nhân viên vui lòng chấm công qua quét mã QR; chỉ Quản trị viên mới được ghi log thủ công." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const empId = body.employee_id || body.employeeId;
    const empCode = body.employee_code || body.employeeCode || "NV";
    const empName = body.employee_name || body.employeeName || "Nhân viên";

    if (!empId) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên (employee_id)" }, { status: 400 });
    }
    if (!body.date || !body.time) {
      return NextResponse.json({ error: "Thiếu ngày hoặc giờ quẹt thẻ (date, time)" }, { status: 400 });
    }

    const newLog = await saveRawPunchLog({
      id: body.id,
      employee_id: empId,
      employee_code: empCode,
      employee_name: empName,
      department: body.department || "Văn phòng",
      date: body.date,
      time: body.time,
      device: (body.device && body.device !== "Kiosk QR Lễ Tân" && body.device !== "Camera Quét QR") ? body.device : "QR Chấm Công",
      machine_status: body.machine_status || body.machineStatus || "Tự động",
      verify_type: body.verify_type || body.verifyType || "Mã QR Động",
      source: body.source || "manual",
      note: body.note,
    });

    // Tự động kích hoạt tính lại bảng tổng hợp công của tháng này
    const month = body.date.slice(0, 7);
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
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  if (!isAdmin) {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền xóa lượt quẹt thẻ chấm công." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const reason = searchParams.get("reason") || undefined;
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID lượt quẹt thẻ cần xóa" }, { status: 400 });
  }

  try {
    const operator = user.username || user.employee_code || user.full_name || "Admin";
    const deleted = await deleteRawPunchLog(id, reason, operator);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để xóa" }, { status: 404 });
    }

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    await calculateMonthlyAttendance(currentMonthStr);

    return NextResponse.json({
      success: true,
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
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  if (!isAdmin) {
    return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền cập nhật ghi chú lượt quẹt thẻ." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { id, note } = body;
    if (!id) {
      return NextResponse.json({ error: "Thiếu ID lượt quẹt thẻ cần ghi chú" }, { status: 400 });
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
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  if (!isAdmin) {
    return NextResponse.json(
      { error: "Chỉ Quản trị viên (Admin) mới có quyền điều chỉnh giờ chấm công vào/ra." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { employeeId, employeeCode, employeeName, department, date, inTime, outTime, note } = body;

    if (!employeeId && !employeeCode) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên" }, { status: 400 });
    }
    if (!date) {
      return NextResponse.json({ error: "Thiếu ngày cần điều chỉnh giờ công" }, { status: 400 });
    }

    const operator = user.username || user.employee_code || user.full_name || "Admin";
    const result = await adjustDayPunches({
      employee_id: employeeId || employeeCode,
      employee_code: employeeCode,
      employee_name: employeeName,
      department: department,
      date,
      in_time: inTime !== undefined ? inTime : undefined,
      out_time: outTime !== undefined ? outTime : undefined,
      note,
      operator,
    });

    return NextResponse.json({
      success: true,
      message: `Đã cập nhật giờ vào/ra thành công cho ngày ${date}`,
      data: result,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi điều chỉnh giờ chấm công" },
      { status: 500 }
    );
  }
}

