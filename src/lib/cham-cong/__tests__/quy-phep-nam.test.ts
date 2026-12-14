import { describe, it, expect } from "vitest";
import {
  calculateAnnualLeaveBalance,
  countScheduleWorkingDaysForLeave,
} from "../quy-phep-nam";
import { DEFAULT_WORK_SHIFTS } from "../../dich-vu/dich-vu-phan-ca-lam-viec";

describe("Annual Leave Balance & Schedule Working Days (quy-phep-nam)", () => {
  it("prorates leave entitlement by worked months for employees joining mid-year", () => {
    const resOct1 = calculateAnnualLeaveBalance({
      joinDate: "2026-10-01",
      targetDate: "2026-12-05",
      leaveRecords: [],
      employeeId: "emp-1",
    });
    expect(resOct1.isProratedNewHire).toBe(true);
    expect(resOct1.baseEntitlement).toBe(3); // Oct, Nov, Dec (joined <= 15th)
    expect(resOct1.totalEntitlement).toBe(3);
    expect(resOct1.remainingAvailable).toBe(3);

    const resOct20 = calculateAnnualLeaveBalance({
      joinDate: "2026-10-20",
      targetDate: "2026-12-05",
      leaveRecords: [],
      employeeId: "emp-2",
    });
    expect(resOct20.baseEntitlement).toBe(2); // Nov, Dec (joined > 15th)
  });

  it("adds 1 seniority bonus day per 5 full years of service & supports Q1 carry-over", () => {
    const res = calculateAnnualLeaveBalance({
      joinDate: "2015-01-10",
      targetDate: "2026-02-15",
      leaveRecords: [
        { employee_id: "emp-sr", leave_type: "P", from_date: "2025-05-10", days_count: 10, status: "approved" },
        { employee_id: "emp-sr", leave_type: "P", from_date: "2026-01-15", days_count: 2, status: "approved" },
        { employee_id: "emp-sr", leave_type: "P", from_date: "2026-02-10", days_count: 1, status: "pending" },
      ],
      employeeId: "emp-sr",
    });
    // 2015-01-10 -> 2026-12-31 = 11 full years => +2 seniority days
    expect(res.seniorityBonus).toBe(2);
    // 2025 entitlement = 12 + 2 (10 yrs) = 14; used 10 => unused 4 => Q1 carry-over = 4
    expect(res.carryOverDays).toBe(4);
    expect(res.totalEntitlement).toBe(12 + 2 + 4);
    expect(res.approvedDays).toBe(2);
    expect(res.pendingDays).toBe(1);
    expect(res.remainingAvailable).toBe(16);
    expect(res.remainingAfterPending).toBe(15);
  });

  it("drops Q1 carry-over after March", () => {
    const res = calculateAnnualLeaveBalance({
      joinDate: "2020-01-01",
      targetDate: "2026-04-05",
      leaveRecords: [],
      employeeId: "emp-apr",
    });
    expect(res.carryOverDays).toBe(0);
    expect(res.seniorityBonus).toBe(1); // 2020->2026 = 6 yrs => +1
    expect(res.totalEntitlement).toBe(13);
  });

  it("counts P leave days according to employee actual schedule (skipping scheduled OFF & holidays)", () => {
    const hc = DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC")!;
    // Lịch 5 ngày/tuần (T7 & CN là OFF): xin nghỉ Thứ 6 2026-12-04 -> Thứ 2 2026-12-07 chỉ trừ 2 ngày (T6 & T2)
    const fiveDayRes = countScheduleWorkingDaysForLeave({
      fromDate: "2026-12-04",
      toDate: "2026-12-07",
      leaveType: "P",
      session: "Cả ngày",
      employeeId: "emp-5d",
      shifts: [hc],
      assignments: [{ employeeId: "emp-5d", scheduleId: "sched-5d" }],
      schedules: [
        {
          id: "sched-5d",
          code: "CD-5D",
          name: "Hành chính T2-T6",
          inOutMode: "Theo ca cố định",
          mondayShift: "HC",
          tuesdayShift: "HC",
          wednesdayShift: "HC",
          thursdayShift: "HC",
          fridayShift: "HC",
          saturdayShift: "OFF",
          sundayShift: "OFF",
        },
      ],
    });
    expect(fiveDayRes.skippedOffDays).toBe(2); // Sat & Sun
    expect(fiveDayRes.workingDaysCount).toBe(2);
    expect(fiveDayRes.daysCount).toBe(2);

    // Lịch làm cả CN (7 ngày): xin nghỉ CN 2026-12-06 trừ 1 ngày bình thường
    const sevenDayRes = countScheduleWorkingDaysForLeave({
      fromDate: "2026-12-06",
      toDate: "2026-12-06",
      leaveType: "P",
      session: "Cả ngày",
      employeeId: "emp-7d",
      shifts: [hc],
      assignments: [{ employeeId: "emp-7d", scheduleId: "sched-7d" }],
      schedules: [
        {
          id: "sched-7d",
          code: "CD-7D",
          name: "Ca 7 ngày",
          inOutMode: "Theo ca cố định",
          sundayShift: "HC",
        },
      ],
    });
    expect(sevenDayRes.skippedOffDays).toBe(0);
    expect(sevenDayRes.workingDaysCount).toBe(1);
    expect(sevenDayRes.daysCount).toBe(1);
  });
});
