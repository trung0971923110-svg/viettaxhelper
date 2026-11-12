import { NextResponse } from "next/server";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import {
  getLeaveRecords,
  saveLeaveRecord,
  deleteLeaveRecord,
  updateLeaveRecordStatus,
  calculateMonthlyAttendance,
} from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";

export async function GET(request: Request) {
  const user = await extractUserFromRequest(request);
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
  const targetEmployeeId = (isAdmin ? searchParams.get("employeeId") : (user.id || user.employee_code)) || undefined;
  const month = searchParams.get("month") || undefined;
  const status = searchParams.get("status") || undefined;
  const department = isAdmin ? searchParams.get("department") || undefined : undefined;

  try {
    let leaves = await getLeaveRecords({ employeeId: targetEmployeeId, month, status, department });
    if (!isAdmin) {
      leaves = leaves.filter(
        (l) =>
          l.employee_id === user.id ||
          l.employee_id === (user as unknown as Record<string, unknown>).employee_id ||
          (user.employee_code && l.employee_code === user.employee_code)
      );
    }
    return NextResponse.json({ success: true, count: leaves.length, leaves });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: (err instanceof Error ? err.message : String(err)) || "Lỗi khi lấy danh sách chấm công vắng" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const isAdmin = Boolean(user) && (
    String(user?.role || "").toUpperCase() === "SUPER_ADMIN" ||
    String(user?.role || "").toUpperCase() === "ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );

  try {
    const body = await request.json();

    // Hành động cập nhật trạng thái (Duyệt / Từ chối đơn) - Chỉ Quản trị viên
    if (body.action === "update_status" && body.id && body.status) {
      if (!isAdmin) {
        return NextResponse.json({ error: "Chỉ Quản trị viên (Admin) mới có quyền duyệt đơn chấm công vắng." }, { status: 403 });
      }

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

    // Thêm mới đơn chấm công vắng (chống IDOR cho nhân viên thường)
    const empId = isAdmin ? (body.employee_id || body.employeeId || user.id) : user.id;
    const empCode = isAdmin
      ? (body.employee_code || body.employeeCode || user.employee_code || "NV")
      : (user.employee_code || "NV");
    const empName = isAdmin
      ? (body.employee_name || body.employeeName || user.full_name || user.name || "Nhân viên")
      : (user.full_name || user.name || user.username || "Nhân viên");

    if (!empId) {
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
      id: isAdmin ? body.id : undefined,
      employee_id: empId,
      employee_code: empCode,
      employee_name: empName,
      department: body.department || user.department || "Văn phòng",
      from_date: fromDate,
      to_date: toDate,
      leave_type: leaveType,
      leave_type_name: leaveTypeName,
      session: body.session || "Cả ngày",
      days_count: body.days_count || body.daysCount || 1,
      is_paid_leave: isPaidLeave,
      status: isAdmin ? (body.status || "approved") : "pending",
      reason: body.reason || "Giải quyết việc cá nhân",
      approved_by: isAdmin ? (body.approved_by || user.full_name || "Admin") : undefined,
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
  const user = await extractUserFromRequest(request);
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
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID đơn nghỉ cần xóa" }, { status: 400 });
  }

  try {
    if (!isAdmin) {
      const ownLeaves = await getLeaveRecords({ employeeId: (user.id || user.employee_code) || undefined });
      const isOwn = ownLeaves.some((l) => l.id === id);
      if (!isOwn) {
        return NextResponse.json({ error: "Bạn không có quyền xóa đơn chấm công vắng của tài khoản khác." }, { status: 403 });
      }
    }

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
