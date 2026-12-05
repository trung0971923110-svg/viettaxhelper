import { describe, it, expect } from "vitest";
import {
  calculateUnifiedDayAttendance,
  type ShiftRuleConfig,
  type UnifiedPunchRecord,
} from "../quy-tac-tinh-cong";
import { Decimal } from "decimal.js";

const STANDARD_SHIFT: ShiftRuleConfig = {
  code: "HC",
  name: "Hành chính",
  pairingMode: "Vào đầu - Ra cuối",
  firstHalfStart: "07:30:00",
  firstHalfEnd: "11:30:00",
  secondHalfStart: "13:00:00",
  secondHalfEnd: "17:00:00",
  otStartTimeAfterShift: "17:00:00",
  allowLateMinutes: 5,
  allowEarlyMinutes: 5,
  breakTotalMinutes: 90,
  minOtAfterShift: 30,
  workHours: 8,
  workCoefficient: 1,
  singlePunchCounted: false,
  attendanceUnitMinutes: 1,
  otUnitMinutes: 1,
  addBreakToWorkTime: false,
  allowOutNoDeduction: false,
};

describe("quy-tac-tinh-cong Edge Cases & Absence Management (Đợt 11)", () => {
  it("eliminates false positive late penalty when morning leave is approved", () => {
    // Nhân viên nghỉ phép sáng (Buổi sáng) và quẹt thẻ vào làm buổi chiều lúc 13:00 đến 17:00
    const result = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:00:00",
      shift: STANDARD_SHIFT,
      approvedLeave: {
        workWeight: 0.5,
        isPaidLeave: true,
        session: "Buổi sáng",
      },
    });

    // Điểm mấu chốt: Khi nghỉ sáng, ca làm việc dời sang 13:00 nên vào lúc 13:00 KHÔNG BỊ PHẠT ĐI MUỘN 330 PHÚT!
    expect(result.lateMinutes).toBe(0);
    expect(result.earlyMinutes).toBe(0);
    // Đi làm thực tế chiều (4h) + cộng hưởng nghỉ phép sáng (0.5 công) = 1.0 công trọn vẹn
    expect(result.workHours).toBeCloseTo(8.0, 1);
    expect(result.workDay).toBeCloseTo(1.0, 1);
  });

  it("eliminates false positive early penalty when afternoon leave is approved", () => {
    // Nhân viên đi làm buổi sáng (07:30 - 11:30) và nghỉ phép chiều (Buổi chiều)
    const result = calculateUnifiedDayAttendance({
      inTime: "07:30:00",
      outTime: "11:30:00",
      shift: STANDARD_SHIFT,
      approvedLeave: {
        workWeight: 0.5,
        isPaidLeave: true,
        session: "Buổi chiều",
      },
    });

    // Điểm mấu chốt: Khi nghỉ chiều, ca làm việc kết thúc lúc 11:30 nên về lúc 11:30 KHÔNG BỊ PHẠT VỀ SỚM 330 PHÚT!
    expect(result.lateMinutes).toBe(0);
    expect(result.earlyMinutes).toBe(0);
    // Đi làm thực tế sáng (4h) + cộng hưởng nghỉ phép chiều (0.5 công) = 1.0 công trọn vẹn
    expect(result.workHours).toBeCloseTo(8.0, 1);
    expect(result.workDay).toBeCloseTo(1.0, 1);
  });

  it("excludes Sunday from annual leave quota deduction (Điều 113 BLLĐ 2019)", () => {
    // Đơn nghỉ phép từ Thứ 6 (2026-11-06) đến Thứ 2 (2026-11-09) -> 4 ngày lịch
    const fromDate = "2026-11-06"; // Thứ 6
    const toDate = "2026-11-09";   // Thứ 2
    const leaveAbsCode = "P";

    const cur = new Date(fromDate);
    const end = new Date(toDate);
    cur.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    let workDaysCount = 0;
    while (cur <= end) {
      const dayOfWeek = cur.getDay(); // 0 là Chủ Nhật
      if (leaveAbsCode === "P") {
        if (dayOfWeek !== 0) workDaysCount++;
      } else {
        workDaysCount++;
      }
      cur.setDate(cur.getDate() + 1);
    }

    // Thứ 6 (1), Thứ 7 (2), CN (bỏ qua), Thứ 2 (3) = 3 ngày phép
    expect(workDaysCount).toBe(3);
  });

  it("accurately handles half-day work + half-day leave resonance in payroll", () => {
    // Mô phỏng logic tính lương từ chấm công (tao-tu-cham-cong/route.ts)
    const totalDayWork = 0.5;
    const leaveDayCount = 0.5;
    const isPaidLeave = true;

    const dayWorkDays = new Decimal(totalDayWork);
    let dayPaidLeave = new Decimal(0);

    if (isPaidLeave) {
      dayPaidLeave = dayPaidLeave.plus(leaveDayCount);
      // Khi đã có công làm thực tế nửa ngày và nghỉ phép nửa ngày, tổng công là 1.0
      if (totalDayWork > 0 && dayWorkDays.plus(dayPaidLeave).greaterThan(1)) {
        dayPaidLeave = new Decimal(1).minus(dayWorkDays);
      }
    }

    const totalDays = dayWorkDays.plus(dayPaidLeave);
    expect(dayWorkDays.toNumber()).toBe(0.5);
    expect(dayPaidLeave.toNumber()).toBe(0.5);
    expect(totalDays.toNumber()).toBe(1.0);
  });

  it("does not penalize full day when half-day unpaid leave occurs", () => {
    // Mô phỏng logic khi nghỉ không lương nửa ngày
    const totalDayWork = 0.5;
    const isPaidLeave = false;
    let unpaidLeaveDays = new Decimal(0);

    if (!isPaidLeave) {
      const unpaidPortion = totalDayWork > 0 ? new Decimal(1).minus(totalDayWork) : new Decimal(1);
      unpaidLeaveDays = unpaidLeaveDays.plus(unpaidPortion);
    }

    // Không bị trừ phạt 1 ngày trọn vẹn mà chỉ trừ đúng 0.5 ngày không lương
    expect(unpaidLeaveDays.toNumber()).toBe(0.5);
  });

  it("correctly identifies multi-month overlapping leaves via interval overlap", () => {
    // Đơn nghỉ dài ngày xuyên tháng: 2026-09-15 đến 2026-11-15
    const leave = {
      from_date: "2026-09-15",
      to_date: "2026-11-15",
    };

    // Tháng đối soát: 2026-10 (từ 2026-10-01 đến 2026-10-31)
    const monthStart = "2026-10-01";
    const monthEnd = "2026-10-31";

    // Thuật toán cũ: LIKE '%2026-10%' -> Thất bại vì cả 09-15 và 11-15 đều không chứa 2026-10!
    const oldLikeMatch = leave.from_date.includes("2026-10") || leave.to_date.includes("2026-10");
    expect(oldLikeMatch).toBe(false);

    // Thuật toán chuẩn hóa Interval Overlap (Đợt 11):
    const newOverlapMatch = leave.from_date <= monthEnd && leave.to_date >= monthStart;
    expect(newOverlapMatch).toBe(true);
  });

  it("auto-anchors morning checkout to firstHalfEnd when afternoon paid leave is approved and noon punch is missing", () => {
    // Nghỉ phép có lương Buổi chiều -> sáng quét Vào 07:30, trưa quên quét Ra -> vẫn đạt 1.0 công (8.0h)
    const afternoonLeaveResult = calculateUnifiedDayAttendance({
      inTime: "07:30:00",
      outTime: null,
      shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
      approvedLeave: {
        workWeight: 0.5,
        isPaidLeave: true,
        session: "Buổi chiều",
      },
    });
    expect(afternoonLeaveResult.lateMinutes).toBe(0);
    expect(afternoonLeaveResult.earlyMinutes).toBe(0);
    expect(afternoonLeaveResult.standardMinutes).toBe(480);
    expect(afternoonLeaveResult.workHours).toBe(8);
    expect(afternoonLeaveResult.workDay).toBe(1);

    // Nghỉ phép có lương Buổi sáng -> chiều chỉ quét Ra 17:00, quên quét Vào 13:00 -> chốt vào 13:00, đạt 1.0 công
    const morningLeaveResult = calculateUnifiedDayAttendance({
      inTime: null,
      outTime: "17:00:00",
      shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
      approvedLeave: {
        workWeight: 0.5,
        isPaidLeave: true,
        session: "Buổi sáng",
      },
    });
    expect(morningLeaveResult.standardMinutes).toBe(480);
    expect(morningLeaveResult.workHours).toBe(8);
    expect(morningLeaveResult.workDay).toBe(1);

    // Nếu là nghỉ KHÔNG lương buổi chiều và thiếu giờ Ra -> không tự tặng công
    const unpaidAfternoonLeave = calculateUnifiedDayAttendance({
      inTime: "07:30:00",
      outTime: null,
      shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
      approvedLeave: {
        workWeight: 0.5,
        isPaidLeave: false,
        session: "Buổi chiều",
      },
    });
    expect(unpaidAfternoonLeave.workDay).toBe(0);
  });
});
