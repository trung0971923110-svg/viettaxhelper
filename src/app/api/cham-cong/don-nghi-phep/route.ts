import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest, normalizeRole } from "@/lib/xac-thuc/phan-quyen";
import {
  getLeaveRecords,
  saveLeaveRecord,
  deleteLeaveRecord,
  updateLeaveRecordStatus,
  calculateMonthlyAttendance,
} from "@/lib/dich-vu/dich-vu-dong-bo-cham-cong";
import {
  getEmployees,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
  getSupplementalShifts,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import {
  calculateAnnualLeaveBalance,
  countScheduleWorkingDaysForLeave,
} from "@/lib/cham-cong/quy-phep-nam";
import { getVnMonthString } from "@/lib/tien-ich/thoi-gian-vn";
import {
  getCompanyHolidaysFromSql,
  isDateRangeLockedInSql,
  saveAttendanceAuditLogInSql,
} from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";

const UpdateLeaveStatusSchema = z.object({
  action: z.literal("update_status"),
  id: z.string().trim().min(1, "Thiếu ID đơn nghỉ cần cập nhật"),
  status: z.enum(["approved", "rejected", "pending"]),
});

const CreateLeaveRecordSchema = z.object({
  id: z.string().trim().optional(),
  employee_id: z.string().trim().optional(),
  employee_code: z.string().trim().optional(),
  employee_name: z.string().trim().optional(),
  department: z.string().trim().optional(),
  from_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày bắt đầu phải theo định dạng YYYY-MM-DD"),
  to_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày kết thúc phải theo định dạng YYYY-MM-DD"),
  leave_type: z.string().trim().default("P"),
  leave_type_name: z.string().trim().optional(),
  session: z.enum(["Cả ngày", "Buổi sáng", "Buổi chiều"]).default("Cả ngày"),
  days_count: z.number().positive("Số ngày nghỉ phải lớn hơn 0").max(365, "Số ngày nghỉ tối đa 365 ngày").optional(),
  reason: z.string().trim().min(2, "Lý do xin nghỉ tối thiểu 2 ký tự").max(500, "Lý do tối đa 500 ký tự"),
  is_paid_leave: z.boolean().optional(),
  status: z.enum(["pending", "approved", "rejected"]).optional(),
});

function getAffectedMonths(fromDate: string, toDate: string): string[] {
  const startMonth = fromDate.slice(0, 7);
  const endMonth = toDate.slice(0, 7);
  return Array.from(new Set([startMonth, endMonth])).filter((m) => /^\d{4}-\d{2}$/.test(m));
}

function isSessionOverlapping(sessionA?: string | null, sessionB?: string | null): boolean {
  const a = (sessionA || "Cả ngày").trim();
  const b = (sessionB || "Cả ngày").trim();
  if (a === "Cả ngày" || b === "Cả ngày") return true;
  return a === b;
}

export async function GET(request: Request) {
  const user = await extractUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  }

  const roleUpper = normalizeRole(user.role);
  const isAdmin = roleUpper === "SUPER_ADMIN" || roleUpper === "ACCOUNTANT";
  const isDeptHead = roleUpper === "DEPARTMENT_HEAD";

  // Trưởng bộ phận nhưng không có phòng ban gán sẵn thì không xem được toàn công ty
  if (isDeptHead && !isAdmin && !user.department) {
    return NextResponse.json({ success: true, count: 0, leaves: [] });
  }

  const { searchParams } = new URL(request.url);
  const targetEmployeeId = ((isAdmin || isDeptHead) ? searchParams.get("employeeId") : (user.id || user.employee_code)) || undefined;
  const month = searchParams.get("month") || undefined;
  const status = searchParams.get("status") || undefined;
  const department = isAdmin
    ? (searchParams.get("department") || undefined)
    : isDeptHead
    ? (user.department || undefined)
    : undefined;

  try {
    let leaves = await getLeaveRecords({ employeeId: targetEmployeeId, month, status, department });
    if (!isAdmin && !isDeptHead) {
      leaves = leaves.filter(
        (l) =>
          l.employee_id === user.id ||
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

  const roleUpper = normalizeRole(user.role);
  const isSuperAdmin = roleUpper === "SUPER_ADMIN";
  const isAccountant = roleUpper === "ACCOUNTANT";
  const isDeptHead = roleUpper === "DEPARTMENT_HEAD";
  const isAdmin = isSuperAdmin || isAccountant;
  const canApprove = isSuperAdmin || isAccountant || isDeptHead;

  try {
    const rawBody = await request.json();

    // -------------------------------------------------------------
    // 1. HÀNH ĐỘNG CẬP NHẬT TRẠNG THÁI (Duyệt / Từ chối đơn)
    // -------------------------------------------------------------
    if (rawBody.action === "update_status") {
      if (!canApprove) {
        return NextResponse.json(
          { error: "Bạn không có thẩm quyền phê duyệt đơn chấm công vắng." },
          { status: 403 }
        );
      }

      const parsedStatus = UpdateLeaveStatusSchema.safeParse(rawBody);
      if (!parsedStatus.success) {
        return NextResponse.json(
          { error: parsedStatus.error.issues[0]?.message || "Trạng thái duyệt đơn không hợp lệ." },
          { status: 400 }
        );
      }

      const existingLeaves = await getLeaveRecords();
      const targetLeave = existingLeaves.find((l) => l.id === parsedStatus.data.id);
      if (!targetLeave) {
        return NextResponse.json({ error: "Không tìm thấy đơn nghỉ" }, { status: 404 });
      }

      // Chặn tuyệt đối hành vi Tự duyệt đơn của chính mình (Self-Approval Prevention)
      const isSelf =
        targetLeave.employee_id === user.id ||
        (Boolean(user.employee_code) &&
          targetLeave.employee_code?.toUpperCase() === user.employee_code?.toUpperCase());
      if (isSelf) {
        return NextResponse.json(
          { error: "Quy chuẩn nội bộ không cho phép tự phê duyệt đơn nghỉ phép của chính mình." },
          { status: 403 }
        );
      }

      // Trưởng phòng chỉ được duyệt đơn của nhân viên cùng phòng ban
      if (isDeptHead && !isAdmin) {
        const userDept = (user.department || "").trim().toLowerCase();
        const leaveDept = (targetLeave.department || "").trim().toLowerCase();
        if (!userDept || userDept !== leaveDept) {
          return NextResponse.json(
            { error: "Trưởng phòng chỉ có thẩm quyền phê duyệt đơn của nhân sự thuộc phòng ban của mình." },
            { status: 403 }
          );
        }
      }

      // Kiểm tra khóa kỳ công (theo tháng và theo từng ngày) cho toàn bộ khoảng ngày bị ảnh hưởng
      const affectedMonths = getAffectedMonths(targetLeave.from_date, targetLeave.to_date || targetLeave.from_date);
      const rangeLock = await isDateRangeLockedInSql(targetLeave.from_date, targetLeave.to_date || targetLeave.from_date);
      if (rangeLock.locked) {
        return NextResponse.json(
          { error: rangeLock.reason || `Khoảng ngày của đơn nghỉ có ngày/tháng đã khóa, không thể duyệt/từ chối đơn.` },
          { status: 423 }
        );
      }

      if (parsedStatus.data.status === "approved" && (targetLeave.leave_type || "").trim().toUpperCase() === "P") {
        const allEmployees = await getEmployees();
        const empObj = allEmployees.find(
          (e) =>
            e.id === targetLeave.employee_id ||
            (targetLeave.employee_code && e.employee_code?.toUpperCase() === targetLeave.employee_code.toUpperCase())
        );
        const balance = calculateAnnualLeaveBalance({
          joinDate: empObj?.joinDate || empObj?.join_date || empObj?.created_at?.slice(0, 10),
          targetDate: targetLeave.from_date,
          leaveRecords: existingLeaves,
          employeeId: targetLeave.employee_id,
          employeeCode: targetLeave.employee_code,
          excludeLeaveId: targetLeave.id,
        });
        const reqDays = Math.max(0.5, Number(targetLeave.days_count) || 1);
        if (reqDays > balance.remainingAvailable) {
          return NextResponse.json(
            {
              error: `Không thể duyệt nghỉ phép năm (P): Quỹ phép năm ${balance.targetYear} của nhân sự chỉ còn ${balance.remainingAvailable} ngày khả dụng (hạn mức ${balance.totalEntitlement} ngày, đã duyệt ${balance.approvedDays} ngày), đơn đang xin ${reqDays} ngày. Vui lòng chuyển sang Nghỉ không lương (KL/RO).`,
            },
            { status: 400 }
          );
        }
      }

      const updated = await updateLeaveRecordStatus(
        parsedStatus.data.id,
        parsedStatus.data.status,
        user.full_name || user.username || "Quản trị viên"
      );
      if (!updated) {
        return NextResponse.json({ error: "Không tìm thấy đơn nghỉ để cập nhật" }, { status: 404 });
      }

      // Tự động tính toán lại toàn bộ các tháng bị ảnh hưởng
      for (const m of affectedMonths) {
        await calculateMonthlyAttendance(m);
      }

      await saveAttendanceAuditLogInSql({
        action: `LEAVE_${parsedStatus.data.status.toUpperCase()}`,
        month: targetLeave.from_date.slice(0, 7) || getVnMonthString(),
        targetId: updated.id,
        actorName: user.full_name || user.username || "Admin",
        actorRole: roleUpper,
        reason: `Cập nhật trạng thái đơn nghỉ (${parsedStatus.data.status})`,
        details: JSON.stringify({
          employeeId: updated.employee_id,
          employeeCode: updated.employee_code,
          fromDate: updated.from_date,
          toDate: updated.to_date,
          status: parsedStatus.data.status,
        }),
      }).catch((err) => {
        console.warn("[AuditLog] Không thể ghi audit log duyệt đơn nghỉ:", err);
      });

      return NextResponse.json({
        success: true,
        message: `Đã ${parsedStatus.data.status === "approved" ? "duyệt" : "từ chối"} đơn chấm công vắng thành công`,
        leave: updated,
      });
    }

    // -------------------------------------------------------------
    // 2. HÀNH ĐỘNG TẠO MỚI ĐƠN CHẤM CÔNG VẮNG
    // -------------------------------------------------------------
    const normalizedPayload = {
      id: rawBody.id,
      employee_id: rawBody.employee_id || rawBody.employeeId,
      employee_code: rawBody.employee_code || rawBody.employeeCode,
      employee_name: rawBody.employee_name || rawBody.employeeName,
      department: rawBody.department,
      from_date: rawBody.from_date || rawBody.fromDate,
      to_date: rawBody.to_date || rawBody.toDate || rawBody.from_date || rawBody.fromDate,
      leave_type: rawBody.leave_type || rawBody.leaveType || rawBody.absenceTypeCode || "P",
      leave_type_name: rawBody.leave_type_name || rawBody.leaveTypeName || rawBody.absenceTypeName || "Nghỉ phép",
      session: rawBody.session || "Cả ngày",
      days_count: rawBody.days_count !== undefined ? Number(rawBody.days_count) : rawBody.daysCount !== undefined ? Number(rawBody.daysCount) : undefined,
      reason: rawBody.reason || "Giải quyết việc cá nhân",
      is_paid_leave: rawBody.is_paid_leave !== undefined ? Boolean(rawBody.is_paid_leave) : rawBody.isPaidLeave !== undefined ? Boolean(rawBody.isPaidLeave) : undefined,
      status: rawBody.status,
    };

    const parsedCreate = CreateLeaveRecordSchema.safeParse(normalizedPayload);
    if (!parsedCreate.success) {
      return NextResponse.json(
        { error: parsedCreate.error.issues[0]?.message || "Thông tin đơn nghỉ không hợp lệ" },
        { status: 400 }
      );
    }

    const { from_date: fromDate, to_date: toDate, session, reason } = parsedCreate.data;
    if (fromDate > toDate) {
      return NextResponse.json(
        { error: "Ngày bắt đầu nghỉ không được sau ngày kết thúc nghỉ" },
        { status: 400 }
      );
    }

    // Chống IDOR: Nhân viên thường bắt buộc lấy thông tin chính mình
    const empId = isAdmin ? (parsedCreate.data.employee_id || user.id) : user.id;
    const empCode = isAdmin
      ? (parsedCreate.data.employee_code || user.employee_code || "NV")
      : (user.employee_code || "NV");
    const empName = isAdmin
      ? (parsedCreate.data.employee_name || user.full_name || user.name || "Nhân viên")
      : (user.full_name || user.name || user.username || "Nhân viên");
    const department = isAdmin
      ? (parsedCreate.data.department || user.department || "Văn phòng")
      : (user.department || "Văn phòng");

    if (!empId) {
      return NextResponse.json({ error: "Thiếu thông tin định danh nhân viên (employee_id)" }, { status: 400 });
    }

    // Kiểm tra khóa kỳ công (theo tháng và theo từng ngày) cho toàn bộ khoảng ngày bị ảnh hưởng
    const affectedMonths = getAffectedMonths(fromDate, toDate);
    const rangeLock = await isDateRangeLockedInSql(fromDate, toDate);
    if (rangeLock.locked) {
      return NextResponse.json(
        { error: rangeLock.reason || `Khoảng ngày ${fromDate} → ${toDate} có ngày/tháng đã khóa, không thể tạo mới đơn nghỉ.` },
        { status: 423 }
      );
    }

    const editingId = parsedCreate.data.id;
    const allExistingLeaves = await getLeaveRecords();
    const overlappingLeave = allExistingLeaves.find((existing) => {
      if (editingId && existing.id === editingId) return false;
      const sameEmp =
        existing.employee_id === empId ||
        (Boolean(empCode) &&
          existing.employee_code?.toUpperCase() === empCode.toUpperCase());
      if (!sameEmp) return false;

      const st = (existing.status || "").toLowerCase();
      if (st === "rejected" || st === "từ chối") return false;

      const existingFrom = existing.from_date;
      const existingTo = existing.to_date || existing.from_date;
      const dateOverlaps = existingFrom <= toDate && existingTo >= fromDate;
      if (!dateOverlaps) return false;

      return isSessionOverlapping(existing.session, session);
    });

    if (overlappingLeave) {
      return NextResponse.json(
        {
          error: `Đã tồn tại đơn nghỉ [${overlappingLeave.leave_type}] (${overlappingLeave.session || "Cả ngày"}) cho nhân viên này trong khoảng ${overlappingLeave.from_date}${overlappingLeave.to_date && overlappingLeave.to_date !== overlappingLeave.from_date ? ` → ${overlappingLeave.to_date}` : ""}. Không thể tạo trùng buổi!`,
        },
        { status: 409 }
      );
    }

    const leaveType = parsedCreate.data.leave_type.toUpperCase();
    const leaveTypeName = parsedCreate.data.leave_type_name || (leaveType === "P" ? "Nghỉ phép năm" : "Nghỉ việc riêng");

    // Leo thang đặc quyền: Chỉ Admin/Kế toán mới được can thiệp cờ hưởng lương thủ công
    // Nhân viên thường tuân thủ quy tắc luật lao động (chỉ Phép P và Công tác CT hưởng 100% lương)
    const isPaidLeave = isAdmin
      ? (parsedCreate.data.is_paid_leave !== undefined
          ? parsedCreate.data.is_paid_leave
          : (leaveType === "P" || leaveType === "CT"))
      : (leaveType === "P" || leaveType === "CT");

    // Tính số ngày nghỉ thực tế theo lịch trình phân công của nhân viên & danh sách ngày lễ
    const [allEmployees, companyShifts, companySchedules, companyAssignments, supplementalShifts, companyHolidays] =
      await Promise.all([
        getEmployees(),
        getCompanyShifts(),
        getCompanySchedules(),
        getCompanyAssignments(),
        getSupplementalShifts(),
        getCompanyHolidaysFromSql(),
      ]);

    const holidayDates = new Set(companyHolidays.map((h) => h.date));
    const countRes = countScheduleWorkingDaysForLeave({
      fromDate,
      toDate,
      leaveType,
      session,
      employeeId: empId,
      employeeCode: empCode,
      schedules: companySchedules,
      assignments: companyAssignments,
      shifts: companyShifts,
      supplementalShifts,
      holidayDates,
    });

    if (leaveType === "P" && countRes.workingDaysCount <= 0) {
      return NextResponse.json(
        {
          error:
            "Khoảng ngày xin nghỉ phép năm (P) chỉ rơi vào ngày nghỉ tuần (OFF) hoặc ngày lễ theo lịch làm việc, không cần trừ phép năm.",
        },
        { status: 400 }
      );
    }

    const calculatedDaysCount = countRes.daysCount > 0 ? countRes.daysCount : session === "Cả ngày" ? 1.0 : 0.5;
    const initialStatus = isAdmin ? (parsedCreate.data.status || "approved") : "pending";

    // Kiểm tra Quỹ phép năm thực tế (BLLĐ 2019 Điều 113-114) khi tạo đơn P
    if (leaveType === "P" && initialStatus !== "rejected") {
      const empObj = allEmployees.find(
        (e) =>
          e.id === empId ||
          (empCode && e.employee_code && e.employee_code.trim().toUpperCase() === empCode.trim().toUpperCase())
      );
      const balance = calculateAnnualLeaveBalance({
        joinDate: empObj?.joinDate || empObj?.join_date || empObj?.created_at?.slice(0, 10),
        targetDate: fromDate,
        leaveRecords: allExistingLeaves,
        employeeId: empId,
        employeeCode: empCode,
        excludeLeaveId: editingId,
      });

      const availableLimit =
        initialStatus === "approved" ? balance.remainingAvailable : balance.remainingAfterPending;
      if (calculatedDaysCount > availableLimit) {
        return NextResponse.json(
          {
            error: `Vượt quỹ phép năm ${balance.targetYear}: còn ${availableLimit} ngày khả dụng (hạn mức ${balance.totalEntitlement} ngày${balance.seniorityBonus > 0 ? `, gồm +${balance.seniorityBonus} thâm niên` : ""}${balance.carryOverDays > 0 ? `, +${balance.carryOverDays} tồn Q1` : ""}; đã duyệt ${balance.approvedDays}d${balance.pendingDays > 0 ? `, đang chờ ${balance.pendingDays}d` : ""}), không đủ trừ ${calculatedDaysCount} ngày. Vui lòng chọn Nghỉ việc riêng không lương (RO/KL).`,
          },
          { status: 400 }
        );
      }
    }

    const newLeave = await saveLeaveRecord({
      id: isAdmin ? parsedCreate.data.id : undefined,
      employee_id: empId,
      employee_code: empCode,
      employee_name: empName,
      department,
      from_date: fromDate,
      to_date: toDate,
      leave_type: leaveType,
      leave_type_name: leaveTypeName,
      session,
      days_count: calculatedDaysCount,
      is_paid_leave: isPaidLeave,
      status: initialStatus,
      reason,
      approved_by: isAdmin && initialStatus === "approved" ? (user.full_name || "Admin") : undefined,
    });

    // Tự động tính toán lại bảng tổng hợp công cho toàn bộ các tháng bị ảnh hưởng
    for (const m of affectedMonths) {
      await calculateMonthlyAttendance(m);
    }

    await saveAttendanceAuditLogInSql({
      action: "CREATE_LEAVE_RECORD",
      month: fromDate.slice(0, 7) || getVnMonthString(),
      targetId: newLeave.id,
      actorName: user.full_name || user.username || "Nhân viên",
      actorRole: roleUpper,
      reason: `Tạo đơn chấm công vắng [${leaveType}] từ ${fromDate} đến ${toDate}`,
      details: JSON.stringify({
        employeeId: empId,
        employeeCode: empCode,
        session,
        daysCount: calculatedDaysCount,
        isPaidLeave,
        status: initialStatus,
      }),
    }).catch((err) => {
      console.warn("[AuditLog] Không thể ghi audit log tạo đơn nghỉ:", err);
    });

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

  const roleUpper = normalizeRole(user.role);
  const isAdmin = roleUpper === "SUPER_ADMIN" || roleUpper === "ACCOUNTANT";

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Thiếu ID đơn nghỉ cần xóa" }, { status: 400 });
  }

  try {
    const allLeaves = await getLeaveRecords();
    const targetLeave = allLeaves.find((l) => l.id === id);
    if (!targetLeave) {
      return NextResponse.json({ error: "Không tìm thấy đơn nghỉ để xóa" }, { status: 404 });
    }

    if (!isAdmin) {
      const isOwn =
        targetLeave.employee_id === user.id ||
        (Boolean(user.employee_code) && targetLeave.employee_code === user.employee_code);
      if (!isOwn) {
        return NextResponse.json({ error: "Bạn không có quyền xóa đơn chấm công vắng của tài khoản khác." }, { status: 403 });
      }

      // Chống BOLA/IDOR: Nhân viên thường KHÔNG ĐƯỢC tự ý xóa đơn đã được duyệt hoặc từ chối
      if (targetLeave.status !== "pending") {
        return NextResponse.json(
          { error: "Đơn nghỉ phép đã được xử lý (Đã duyệt hoặc Đã từ chối). Vui lòng liên hệ Nhân sự hoặc Quản trị viên để thu hồi đơn." },
          { status: 403 }
        );
      }
    }

    // Kiểm tra khóa kỳ công (theo tháng và theo từng ngày) cho toàn bộ khoảng ngày bị ảnh hưởng
    const affectedMonths = getAffectedMonths(targetLeave.from_date, targetLeave.to_date || targetLeave.from_date);
    const rangeLock = await isDateRangeLockedInSql(targetLeave.from_date, targetLeave.to_date || targetLeave.from_date);
    if (rangeLock.locked) {
      return NextResponse.json(
        { error: rangeLock.reason || `Khoảng ngày của đơn nghỉ đã khóa, không thể xóa đơn nghỉ.` },
        { status: 423 }
      );
    }

    const deleted = await deleteLeaveRecord(id);
    if (!deleted) {
      return NextResponse.json({ error: "Không tìm thấy đơn nghỉ để xóa" }, { status: 404 });
    }

    // Tự động tính toán lại toàn bộ các tháng bị ảnh hưởng
    for (const m of affectedMonths) {
      await calculateMonthlyAttendance(m);
    }

    await saveAttendanceAuditLogInSql({
      action: "DELETE_LEAVE_RECORD",
      month: targetLeave.from_date.slice(0, 7) || getVnMonthString(),
      targetId: id,
      actorName: user.full_name || user.username || "Admin",
      actorRole: roleUpper,
      reason: "Xóa đơn chấm công vắng",
      details: JSON.stringify({
        employeeId: targetLeave.employee_id,
        employeeCode: targetLeave.employee_code,
        fromDate: targetLeave.from_date,
        toDate: targetLeave.to_date,
        status: targetLeave.status,
      }),
    }).catch((err) => {
      console.warn("[AuditLog] Không thể ghi audit log xóa đơn nghỉ:", err);
    });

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
