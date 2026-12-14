import { NextResponse } from "next/server";
import { extractUserFromRequest, normalizeRole, verifyAuthorization } from "@/lib/xac-thuc/phan-quyen";
import {
  getCompanyShifts,
  saveCompanyShifts,
  getCompanySchedules,
  saveCompanySchedules,
  getCompanyAssignments,
  saveCompanyAssignments,
  getSupplementalShifts,
} from "@/lib/dich-vu/dich-vu-nhan-vien";
import { isPeriodLockedInSql } from "@/lib/dich-vu/dich-vu-dong-bo-sqlserver";
import { getVnMonthString } from "@/lib/tien-ich/thoi-gian-vn";
import { ErpShift, ErpSchedule, ErpScheduleAssignment } from "@/types/cham-cong";

// Hàm đồng bộ và làm sạch lịch trình trên Server (Single Source of Truth & Cascade Delete)
function sanitizeServerSchedules(schedules: ErpSchedule[], shifts: ErpShift[]): ErpSchedule[] {
  const validCodes = new Set(
    (shifts || [])
      .filter((s) => s.code && s.code.trim() && s.category !== "LEAVE")
      .map((s) => s.code.trim().toUpperCase())
  );

  return (schedules || []).map((sch) => {
    const cleanedShifts = (sch.shifts || []).filter((row) => {
      if (row.id) {
        const match = row.id.match(/^s-([a-zA-Z0-9]+)-/);
        if (match && match[1]) {
          const codeUpper = match[1].toUpperCase();
          if (!validCodes.has(codeUpper) && !["1", "2", "3", "4", "5"].includes(codeUpper)) {
            return false;
          }
        }
      }
      (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).forEach((d) => {
        if (row[d] && !validCodes.has(row[d]!.trim().toUpperCase())) {
          row[d] = "";
        }
      });
      return (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).some(
        (d) => row[d] && row[d]!.trim() !== ""
      );
    });

    return {
      ...sch,
      shifts: cleanedShifts,
      mondayShift: validCodes.has((sch.mondayShift || "").toUpperCase()) ? sch.mondayShift : "HC",
      tuesdayShift: validCodes.has((sch.tuesdayShift || "").toUpperCase()) ? sch.tuesdayShift : "HC",
      wednesdayShift: validCodes.has((sch.wednesdayShift || "").toUpperCase()) ? sch.wednesdayShift : "HC",
      thursdayShift: validCodes.has((sch.thursdayShift || "").toUpperCase()) ? sch.thursdayShift : "HC",
      fridayShift: validCodes.has((sch.fridayShift || "").toUpperCase()) ? sch.fridayShift : "HC",
      saturdayShift: validCodes.has((sch.saturdayShift || "").toUpperCase()) ? sch.saturdayShift : "HC",
      sundayShift: validCodes.has((sch.sundayShift || "").toUpperCase()) ? sch.sundayShift : "OFF",
    };
  });
}

export async function GET(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }

    const roleUpper = normalizeRole(user.role);
    const isElevated =
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ACCOUNTANT" ||
      roleUpper === "DEPARTMENT_HEAD" ||
      user.username === "admin" ||
      user.employee_code === "ADMIN01";

    const [shifts, schedules, assignments, supplementalShifts] = await Promise.all([
      getCompanyShifts(),
      getCompanySchedules(),
      getCompanyAssignments(),
      getSupplementalShifts(),
    ]);

    const sanitizedSchedules = sanitizeServerSchedules(schedules, shifts);
    const codeLower = user.employee_code?.trim().toLowerCase();
    const visibleAssignments = isElevated
      ? assignments
      : assignments.filter(
          (a) =>
            a.employeeId === user.id ||
            (codeLower && a.employeeCode && a.employeeCode.trim().toLowerCase() === codeLower)
        );
    const visibleSupplemental = isElevated
      ? supplementalShifts
      : supplementalShifts.filter(
          (s) =>
            s.employeeId === user.id ||
            (codeLower && s.employeeCode && s.employeeCode.trim().toLowerCase() === codeLower)
        );

    return NextResponse.json({
      success: true,
      shifts,
      schedules: sanitizedSchedules,
      assignments: visibleAssignments,
      supplementalShifts: visibleSupplemental,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { success: false, error: "Lỗi tải ca làm việc, lịch trình & phân công: " + message },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await verifyAuthorization(request, "SUPER_ADMIN", "ADMIN");
    if (!auth.authorized) {
      return auth.response!;
    }

    const currentMonth = getVnMonthString();
    const lockState = await isPeriodLockedInSql(currentMonth);
    if (lockState.locked) {
      return NextResponse.json(
        {
          success: false,
          error:
            lockState.reason ||
            `Kỳ chấm công tháng ${currentMonth} đã chốt & khóa, không thể thay đổi cấu hình ca hoặc lịch trình.`,
        },
        { status: 423 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      shifts?: ErpShift[];
      schedules?: ErpSchedule[];
      assignments?: ErpScheduleAssignment[];
    };

    let updatedShifts: ErpShift[] | undefined;
    let updatedSchedules: ErpSchedule[] | undefined;
    let updatedAssignments: ErpScheduleAssignment[] | undefined;

    if (Array.isArray(body.shifts)) {
      updatedShifts = await saveCompanyShifts(body.shifts);
    }

    if (Array.isArray(body.schedules)) {
      const targetShifts = updatedShifts || (await getCompanyShifts());
      const sanitized = sanitizeServerSchedules(body.schedules, targetShifts);
      updatedSchedules = await saveCompanySchedules(sanitized);
    } else if (updatedShifts) {
      // Tự động cascade delete các ca bị xóa khỏi schedules hiện hữu trên server
      const existingSchedules = await getCompanySchedules();
      const sanitized = sanitizeServerSchedules(existingSchedules, updatedShifts);
      updatedSchedules = await saveCompanySchedules(sanitized);
    }

    if (Array.isArray(body.assignments)) {
      updatedAssignments = await saveCompanyAssignments(body.assignments);
    }

    return NextResponse.json({
      success: true,
      message: "Đã lưu thành công ca làm việc, lịch trình & phân công lên server (Single Source of Truth)!",
      shifts: updatedShifts,
      schedules: updatedSchedules,
      assignments: updatedAssignments,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Lỗi không xác định";
    return NextResponse.json(
      { success: false, error: "Lỗi lưu ca làm việc, lịch trình & phân công: " + message },
      { status: 500 }
    );
  }
}
