import { describe, it, expect } from "vitest";
import {
  calculateUnifiedDayAttendance,
  computeNightWindowMinutes,
  type ShiftRuleConfig,
} from "../quy-tac-tinh-cong";
import {
  calculateAnnualLeaveBalance,
  countScheduleWorkingDaysForLeave,
} from "../quy-phep-nam";

const HC_SHIFT: ShiftRuleConfig = {
  code: "HC",
  name: "Hành chính",
  pairingMode: "Vào đầu - Ra cuối",
  firstHalfStart: "07:30:00",
  firstHalfEnd: "11:30:00",
  secondHalfStart: "13:00:00",
  secondHalfEnd: "17:00:00",
  otStartTimeBeforeShift: "07:30:00",
  otStartTimeAfterShift: "17:00:00",
  allowLateMinutes: 15,
  allowEarlyMinutes: 15,
  breakTotalMinutes: 90,
  minOtBeforeShift: 60,
  minOtAfterShift: 30,
  workHours: 8,
  workCoefficient: 1,
  singlePunchCounted: false,
  attendanceUnitMinutes: 1,
  otUnitMinutes: 1,
  addBreakToWorkTime: false,
  allowOutNoDeduction: false,
};

const NIGHT_SHIFT_CD: ShiftRuleConfig = {
  ...HC_SHIFT,
  code: "CD",
  name: "Ca đêm (+30% BLLĐ)",
  firstHalfStart: "22:00:00",
  firstHalfEnd: "02:00:00",
  secondHalfStart: "02:00:00",
  secondHalfEnd: "06:00:00",
  otStartTimeBeforeShift: "22:00:00",
  otStartTimeAfterShift: "06:00:00",
  breakTotalMinutes: 0,
  allowLateMinutes: 5,
  allowEarlyMinutes: 5,
  addBreakToWorkTime: true,
};

describe("Báo cáo tổng hợp công, Ca đêm & Quỹ phép năm (BLLĐ 2019)", () => {
  it("tính đúng số phút khung giờ ban đêm (22:00 - 06:00)", () => {
    // 22:00 -> 06:00 (1320 -> 1800 phút) = 480 phút
    expect(computeNightWindowMinutes(22 * 60, 30 * 60)).toBe(480);
    // Ca ngày 07:30 -> 17:00 = 0 phút đêm
    expect(computeNightWindowMinutes(7 * 60 + 30, 17 * 60)).toBe(0);
    // Tối 20:00 -> 23:30 = 90 phút đêm (22:00 -> 23:30)
    expect(computeNightWindowMinutes(20 * 60, 23 * 60 + 30)).toBe(90);
    // Tăng ca qua đêm 05:00 -> 07:00 = 60 phút đêm (05:00 -> 06:00)
    expect(computeNightWindowMinutes(29 * 60, 31 * 60)).toBe(60);
  });

  it("tính chính xác giờ đêm chuẩn (+30%) cho Ca đêm CD 22:00-06:00", () => {
    const metrics = calculateUnifiedDayAttendance({
      inTime: "22:00:00",
      outTime: "06:00:00",
      shift: NIGHT_SHIFT_CD,
    });
    expect(metrics.workDay).toBe(1);
    expect(metrics.standardMinutes).toBe(480);
    expect(metrics.nightStandardMinutes).toBe(480);
    expect(metrics.nightHours).toBe(8);
    expect(metrics.nightOtMinutes).toBe(0);
  });

  it("làm nửa ngày + nghỉ phép có lương nửa ngày = đúng 1.0 công (không bị nhân đôi thành 1.5), còn K/KL/RO giữ nguyên 0.5 công", () => {
    const halfWorkPlusPaidLeave = calculateUnifiedDayAttendance({
      inTime: "07:30:00",
      outTime: "11:30:00",
      shift: HC_SHIFT,
      approvedLeave: { session: "Buổi chiều", isPaidLeave: true, workWeight: 0.5 },
    });
    expect(halfWorkPlusPaidLeave.workDay).toBe(1);
    expect(halfWorkPlusPaidLeave.standardMinutes).toBe(480);

    // Nghỉ không lương RO / KL / K nửa ngày KHÔNG được cộng vào công trả lương
    const halfWorkPlusUnpaidRo = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:00:00",
      shift: HC_SHIFT,
      approvedLeave: { session: "Buổi sáng", isPaidLeave: false, workWeight: 0 },
    });
    expect(halfWorkPlusUnpaidRo.workDay).toBe(0.5);
  });

  it("quỹ phép năm loại trừ ngày nghỉ tuần/ngày lễ và không trừ ngày K/KL/RO vào quỹ phép P", () => {
    const workingDays = countScheduleWorkingDaysForLeave({
      fromDate: "2026-09-01",
      toDate: "2026-09-07",
      leaveType: "P",
      session: "Cả ngày",
      employeeId: "emp-004",
      holidayDates: new Set(["2026-09-02"]),
      shifts: [{ id: "hc", code: "HC", name: "Hành chính", category: "WORK", firstHalfStart: "07:30:00", firstHalfEnd: "11:30:00", secondHalfStart: "13:00:00", secondHalfEnd: "17:00:00", workHours: 8, workCoefficient: 1 }],
      assignments: [{ employeeId: "emp-004", scheduleId: "sched-hc" }],
      schedules: [
        {
          id: "sched-hc",
          code: "CD-HC",
          name: "Hành chính",
          inOutMode: "Theo ca cố định",
          mondayShift: "HC",
          tuesdayShift: "HC",
          wednesdayShift: "HC",
          thursdayShift: "HC",
          fridayShift: "HC",
          saturdayShift: "HC",
          sundayShift: "OFF",
        },
      ],
    });
    // 7 ngày trừ 02/09 (lễ) và 06/09 (CN) = 5 ngày làm việc
    expect(workingDays.workingDaysCount).toBe(5);
    expect(workingDays.skippedHolidays).toBe(1);
    expect(workingDays.skippedOffDays).toBe(1);

    const balance = calculateAnnualLeaveBalance({
      employeeId: "emp-004",
      employeeCode: "NV004",
      joinDate: "2020-01-15", // Thâm niên > 6 năm => +1 ngày
      targetDate: "2026-12-10",
      leaveRecords: [
        {
          employee_id: "emp-004",
          leave_type: "P",
          from_date: "2026-05-04",
          days_count: 2,
          status: "approved",
        },
        {
          employee_id: "emp-004",
          leave_type: "KL",
          from_date: "2026-06-10",
          days_count: 3,
          status: "approved",
        },
      ],
    });
    expect(balance.seniorityBonus).toBe(1);
    expect(balance.totalEntitlement).toBe(13);
    expect(balance.approvedDays).toBe(2); // KL 3 ngày không bị trừ vào quỹ phép P
    expect(balance.remainingAvailable).toBe(11);
  });
});
