import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  getLeaveRecords,
  saveLeaveRecord,
  deleteLeaveRecord,
  updateLeaveRecordStatus,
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
  const month = searchParams.get("month") || undefined;
  const status = searchParams.get("status") || undefined;
  const department = searchParams.get("department") || undefined;

  try {
    const leaves = await getLeaveRecords({ employeeId, month, status, department });
    return NextResponse.json({ success: true, count: leaves.length, leaves });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lấy danh sách chấm công vắng" },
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

    // Hành động cập nhật trạng thái (Duyệt / Từ chối đơn)
    if (body.action === "update_status" && body.id && body.status) {
      const updated = await updateLeaveRecordStatus(
        body.id,
        body.status,
        user.full_name || user.username || "Admin"
      );
      if (!updated) {
        return NextResponse.json({ error: "Không tìm thấy đơn nghỉ" }, { status: 404 });
      }

      const month = updated.from_date.slice(0, 7);
      await calculateMonthlyAttendance(month);

      return NextResponse.json({
        success: true,
        message: `Đã ${body.status === "approved" ? "duyệt" : "từ chối"} đơn chấm công vắng`,
        leave: updated,
      });
    }

    // Thêm mới đơn chấm công vắng
    if (!body.employee_id && !body.employeeId) {
      return NextResponse.json({ error: "Thiếu thông tin nhân viên (employee_id)" }, { status: 400 });
    }
    if (!body.from_date && !body.fromDate) {
      return NextResponse.json({ error: "Thiếu ngày bắt đầu nghỉ (from_date)" }, { status: 400 });
    }

    const fromDate = body.from_date || body.fromDate;
    const toDate = body.to_date || body.toDate || fromDate;
    const leaveType = body.leave_type || body.leaveType || body.absenceTypeCode || "P";
    const leaveTypeName = body.leave_type_name || body.leaveTypeName || body.absenceTypeName || "Nghỉ phép";
    const isPaidLeave =
      body.is_paid_leave !== undefined
        ? Boolean(body.is_paid_leave)
        : body.isPaidLeave !== undefined
        ? Boolean(body.isPaidLeave)
        : leaveType === "P" || leaveType === "CT" || leaveType === "OM" || leaveType === "TS";

    const newLeave = await saveLeaveRecord({
      id: body.id,
      employee_id: body.employee_id || body.employeeId,
      employee_code: body.employee_code || body.employeeCode || "NV",
      employee_name: body.employee_name || body.employeeName || "Nhân viên",
      department: body.department || "Văn phòng",
      from_date: fromDate,
      to_date: toDate,
      leave_type: leaveType,
      leave_type_name: leaveTypeName,
      session: body.session || "Cả ngày",
      days_count: body.days_count || body.daysCount || 1,
      is_paid_leave: isPaidLeave,
      status: body.status || "approved", // Mặc định duyệt khi thêm từ màn hình ERP Quản trị
      reason: body.reason || "Giải quyết việc cá nhân",
      approved_by: body.approved_by || user.full_name || "Admin",
    });

    // Tự động kích hoạt tính lại bảng tổng hợp công của tháng này
    const month = fromDate.slice(0, 7);
    await calculateMonthlyAttendance(month);

    return NextResponse.json({
      success: true,
      message: "Đã ghi nhận đơn chấm công vắng và tự động đồng bộ sang bảng tổng hợp công",
      leave: newLeave,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lưu đơn chấm công vắng" },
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
    return NextResponse.json({ error: "Thiếu ID đơn nghỉ cần xóa" }, { status: 400 });
  }

  try {
    const deleted = await deleteLeaveRecord(id);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy đơn nghỉ để xóa" }, { status: 404 });
    }

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    await calculateMonthlyAttendance(currentMonthStr);

    return NextResponse.json({
      success: true,
      message: "Đã xóa đơn chấm công vắng và tính toán lại bảng tổng hợp công",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi xóa đơn chấm công vắng" },
      { status: 500 }
    );
  }
}
