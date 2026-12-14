import { isDefaultVnHoliday, shiftVnDateString } from "@/lib/tien-ich/thoi-gian-vn";
import {
  resolveEmployeeShift,
  type AssignmentInfo,
  type ScheduleInfo,
  type ShiftInfo,
  type SupplementalShiftConfig,
} from "@/lib/dich-vu/dich-vu-phan-ca-lam-viec";

export interface LeaveBalanceRecordInput {
  id?: string | null;
  employee_id?: string | null;
  employee_code?: string | null;
  leave_type?: string | null;
  from_date: string;
  days_count?: number | null;
  status?: string | null;
}

export interface AnnualLeaveBalanceResult {
  targetYear: number;
  baseEntitlement: number;
  seniorityBonus: number;
  carryOverDays: number;
  totalEntitlement: number;
  approvedDays: number;
  pendingDays: number;
  remainingAvailable: number;
  remainingAfterPending: number;
  isProratedNewHire: boolean;
}

function isSameEmployeeLeave(
  rec: LeaveBalanceRecordInput,
  employeeId?: string | null,
  employeeCode?: string | null
): boolean {
  if (employeeId && rec.employee_id && rec.employee_id === employeeId) {
    return true;
  }
  if (
    employeeCode &&
    rec.employee_code &&
    rec.employee_code.trim().toUpperCase() === employeeCode.trim().toUpperCase()
  ) {
    return true;
  }
  return false;
}

function parseIsoYearMonthDay(dateStr?: string | null): { y: number; m: number; d: number } | null {
  if (!dateStr) return null;
  const clean = String(dateStr).trim().slice(0, 10);
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
  return { y, m, d };
}

function computeFullYearsWorked(join: { y: number; m: number; d: number }, ref: { y: number; m: number; d: number }): number {
  let years = ref.y - join.y;
  if (ref.m < join.m || (ref.m === join.m && ref.d < join.d)) {
    years--;
  }
  return Math.max(0, years);
}

/**
 * Tính quỹ phép năm thực tế theo BLLĐ 2019 (Điều 113 & Điều 114):
 * - Nhân viên làm đủ năm: 12 ngày (hoặc maxDaysPerYear tùy loại nghỉ) + 1 ngày mỗi 5 năm thâm niên.
 * - Nhân viên mới vào trong năm: tích lũy theo số tháng làm việc trong năm (1 ngày/tháng; vào <= ngày 15 tính đủ tháng).
 * - Nghỉ trong Quý 1 (tháng 01-03): tự động cộng thêm phép tồn năm trước (tối đa 5 ngày nếu năm trước đã làm việc).
 */
export function calculateAnnualLeaveBalance(params: {
  joinDate?: string | null;
  targetDate: string;
  baseDaysPerYear?: number;
  leaveRecords: LeaveBalanceRecordInput[];
  employeeId?: string | null;
  employeeCode?: string | null;
  excludeLeaveId?: string | null;
}): AnnualLeaveBalanceResult {
  const basePerYear = params.baseDaysPerYear && params.baseDaysPerYear > 0 ? params.baseDaysPerYear : 12;
  const parsedTarget = parseIsoYearMonthDay(params.targetDate) || {
    y: new Date().getFullYear(),
    m: new Date().getMonth() + 1,
    d: new Date().getDate(),
  };
  const targetYear = parsedTarget.y;
  const parsedJoin = parseIsoYearMonthDay(params.joinDate);

  let baseEntitlement = basePerYear;
  let seniorityBonus = 0;
  let isProratedNewHire = false;

  if (parsedJoin) {
    if (parsedJoin.y > targetYear) {
      baseEntitlement = 0;
      isProratedNewHire = true;
    } else if (parsedJoin.y === targetYear) {
      const workedMonths = Math.max(0, Math.min(12, 12 - parsedJoin.m + (parsedJoin.d <= 15 ? 1 : 0)));
      baseEntitlement = Math.round(((basePerYear / 12) * workedMonths) * 2) / 2;
      isProratedNewHire = true;
    } else {
      const years = computeFullYearsWorked(parsedJoin, { y: targetYear, m: 12, d: 31 });
      if (years >= 5) {
        seniorityBonus = Math.floor(years / 5);
      }
    }
  }

  let approvedDays = 0;
  let pendingDays = 0;
  let prevApprovedDays = 0;

  for (const rec of params.leaveRecords) {
    if (params.excludeLeaveId && rec.id === params.excludeLeaveId) continue;
    if ((rec.leave_type || "").trim().toUpperCase() !== "P") continue;
    if (!isSameEmployeeLeave(rec, params.employeeId, params.employeeCode)) continue;

    const st = (rec.status || "").trim().toLowerCase();
    if (st === "rejected" || st === "từ chối" || st === "cancelled") continue;

    const recYear = Number(String(rec.from_date || "").slice(0, 4));
    const days = Math.max(0, Number(rec.days_count) || 1);
    const isApproved = st === "approved" || st === "đã duyệt";

    if (recYear === targetYear) {
      if (isApproved) approvedDays += days;
      else pendingDays += days;
    } else if (recYear === targetYear - 1 && isApproved) {
      prevApprovedDays += days;
    }
  }

  // Phép tồn năm trước chuyển sang Quý 1 (tháng 1..3), tối đa 5 ngày
  let carryOverDays = 0;
  if (parsedTarget.m <= 3 && parsedJoin && parsedJoin.y <= targetYear - 1) {
    const prevYear = targetYear - 1;
    let prevEntitlement = basePerYear;
    if (parsedJoin.y === prevYear) {
      const prevWorkedMonths = Math.max(0, Math.min(12, 12 - parsedJoin.m + (parsedJoin.d <= 15 ? 1 : 0)));
      prevEntitlement = Math.round(((basePerYear / 12) * prevWorkedMonths) * 2) / 2;
    } else {
      const prevYears = computeFullYearsWorked(parsedJoin, { y: prevYear, m: 12, d: 31 });
      if (prevYears >= 5) {
        prevEntitlement += Math.floor(prevYears / 5);
      }
    }
    const unusedPrev = Math.max(0, prevEntitlement - prevApprovedDays);
    carryOverDays = Math.min(5, unusedPrev);
  }

  const totalEntitlement = baseEntitlement + seniorityBonus + carryOverDays;
  const remainingAvailable = Math.max(0, Number((totalEntitlement - approvedDays).toFixed(2)));
  const remainingAfterPending = Math.max(0, Number((totalEntitlement - approvedDays - pendingDays).toFixed(2)));

  return {
    targetYear,
    baseEntitlement,
    seniorityBonus,
    carryOverDays,
    totalEntitlement,
    approvedDays: Number(approvedDays.toFixed(2)),
    pendingDays: Number(pendingDays.toFixed(2)),
    remainingAvailable,
    remainingAfterPending,
    isProratedNewHire,
  };
}

/**
 * Đếm số ngày trừ phép dựa trên lịch trình thực tế của từng nhân viên (loại bỏ ngày OFF và ngày lễ).
 */
export function countScheduleWorkingDaysForLeave(params: {
  fromDate: string;
  toDate: string;
  leaveType: string;
  session: "Cả ngày" | "Buổi sáng" | "Buổi chiều" | string;
  employeeId: string;
  employeeCode?: string | null;
  schedules?: ScheduleInfo[];
  assignments?: AssignmentInfo[];
  shifts?: ShiftInfo[];
  supplementalShifts?: SupplementalShiftConfig[];
  holidayDates?: Set<string>;
}): { workingDaysCount: number; daysCount: number; skippedOffDays: number; skippedHolidays: number } {
  const leaveTypeUpper = (params.leaveType || "P").trim().toUpperCase();
  const isHalfSession = params.session === "Buổi sáng" || params.session === "Buổi chiều";
  const weightPerDay = isHalfSession ? 0.5 : 1.0;

  let cur = params.fromDate.slice(0, 10);
  const end = (params.toDate || params.fromDate).slice(0, 10);
  let workingDaysCount = 0;
  let calendarDaysCount = 0;
  let skippedOffDays = 0;
  let skippedHolidays = 0;
  let guard = 0;

  while (cur <= end && guard < 366) {
    calendarDaysCount++;
    const [yy, mm, dd] = cur.split("-").map(Number);
    const dateObj = new Date(yy, mm - 1, dd);
    const isHoliday = isDefaultVnHoliday(cur) || Boolean(params.holidayDates?.has(cur));

    const shiftRes = resolveEmployeeShift({
      empId: params.employeeId,
      employeeCode: params.employeeCode,
      dateObj,
      dateStr: cur,
      assignments: params.assignments,
      schedules: params.schedules,
      shifts: params.shifts,
      supplementalShifts: params.supplementalShifts,
    });

    if (leaveTypeUpper === "P") {
      if (isHoliday) {
        skippedHolidays++;
      } else if (shiftRes.isScheduledDayOff) {
        skippedOffDays++;
      } else {
        workingDaysCount++;
      }
    } else {
      workingDaysCount++;
    }

    cur = shiftVnDateString(cur, 1);
    guard++;
  }

  const effectiveDays = leaveTypeUpper === "P" ? workingDaysCount : Math.max(1, calendarDaysCount);
  const daysCount = Number((effectiveDays * weightPerDay).toFixed(2));

  return {
    workingDaysCount,
    daysCount,
    skippedOffDays,
    skippedHolidays,
  };
}
