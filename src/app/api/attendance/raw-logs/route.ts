import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getRawPunchLogs,
  saveRawPunchLog,
  deleteRawPunchLog,
  calculateMonthlyAttendance,
} from "@/lib/services/attendance-sync-service";

async function getSessionUser() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("company_session");
  if (!sessionCookie?.value) return null;
  try {
    const decoded = Buffer.from(sessionCookie.value, "base64").toString("utf-8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const employeeId = searchParams.get("employeeId") || undefined;
  const fromDate = searchParams.get("fromDate") || undefined;
  const toDate = searchParams.get("toDate") || undefined;
  const month = searchParams.get("month") || undefined;
  const department = searchParams.get("department") || undefined;

  try {
    const logs = await getRawPunchLogs({ employeeId, fromDate, toDate, month, department });
    return NextResponse.json({ success: true, count: logs.length, logs });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lấy dữ liệu quẹt thẻ thô" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (!body.employee_id && !body.employeeId) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên (employee_id)" }, { status: 400 });
    }
    if (!body.date || !body.time) {
      return NextResponse.json({ error: "Thiếu ngày hoặc giờ quẹt thẻ (date, time)" }, { status: 400 });
    }

    const newLog = await saveRawPunchLog({
      id: body.id,
      employee_id: body.employee_id || body.employeeId,
      employee_code: body.employee_code || body.employeeCode || "NV",
      employee_name: body.employee_name || body.employeeName || "Nhân viên",
      department: body.department || "Văn phòng",
      date: body.date,
      time: body.time,
      device: body.device || "Kiosk QR Lễ Tân",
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
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID lượt quẹt thẻ cần xóa" }, { status: 400 });
  }

  try {
    const deleted = await deleteRawPunchLog(id);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy lượt quẹt thẻ để xóa" }, { status: 404 });
    }

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    await calculateMonthlyAttendance(currentMonthStr);

    return NextResponse.json({
      success: true,
      message: "Đã xóa lượt quẹt thẻ thô và đồng bộ lại bảng tổng hợp công",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi xóa lượt quẹt thẻ" },
      { status: 500 }
    );
  }
}
