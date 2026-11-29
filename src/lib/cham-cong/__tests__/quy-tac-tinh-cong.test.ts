import { describe, it, expect } from "vitest";
import {
  calculateUnifiedDayAttendance,
  computeApplicableBreakMinutes,
  doesEmployeeMatchPunch,
  groupEmployeePunchesByDayWithOvernight,
  pairPunchesForDay,
  sanitizeExcelCell,
  type ShiftRuleConfig,
  type UnifiedPunchRecord,
} from "../quy-tac-tinh-cong";
import {
  getVnDateParts,
  shiftVnDateString,
  toVnIsoTimestamp,
} from "../../tien-ich/thoi-gian-vn";

const HC_SHIFT: ShiftRuleConfig = {
  code: "HC",
  name: "Hành chính",
  pairingMode: "Vào đầu - Ra cuối",
  firstHalfStart: "08:00:00",
  firstHalfEnd: "12:00:00",
  secondHalfStart: "13:00:00",
  secondHalfEnd: "17:00:00",
  otStartTimeAfterShift: "17:00:00",
  allowLateMinutes: 5,
  allowEarlyMinutes: 5,
  breakTotalMinutes: 60,
  minOtAfterShift: 30,
  workHours: 8,
  workCoefficient: 1,
  singlePunchCounted: false,
  attendanceUnitMinutes: 1,
  otUnitMinutes: 1,
  addBreakToWorkTime: false,
  allowOutNoDeduction: false,
};

describe("quy-tac-tinh-cong & thoi-gian-vn", () => {
  it("supports all 3 pairing modes in pairPunchesForDay", () => {
    const punches: UnifiedPunchRecord[] = [
      { id: "p1", date: "2026-11-10", time: "08:00:00", machine_status: "Vào" },
      { id: "p2", date: "2026-11-10", time: "12:00:00", machine_status: "Ra" },
      { id: "p3", date: "2026-11-10", time: "13:00:00", machine_status: "Vào" },
      { id: "p4", date: "2026-11-10", time: "17:00:00", machine_status: "Ra" },
    ];

    const firstLast = pairPunchesForDay(punches, [], { pairingMode: "Vào đầu - Ra cuối" });
    expect(firstLast.effectiveIn?.time).toBe("08:00:00");
    expect(firstLast.effectiveOut?.time).toBe("17:00:00");

    const byPairs = pairPunchesForDay(punches, [], { pairingMode: "Theo từng cặp vào ra" });
    expect(byPairs.pairs).toHaveLength(2);
    expect(byPairs.pairs[0].outLog?.time).toBe("12:00:00");
    expect(byPairs.pairs[1].inLog.time).toBe("13:00:00");

    const firstInDay = pairPunchesForDay(punches, [], { pairingMode: "Lần đầu trong ngày" });
    expect(firstInDay.effectiveIn?.time).toBe("08:00:00");
    expect(firstInDay.effectiveOut?.time).toBe("12:00:00");
  });

  it("flags missing-in correctly when only a Ra punch exists", () => {
    const res = pairPunchesForDay([
      { id: "p1", date: "2026-11-10", time: "17:10:00", machine_status: "Ra" },
    ]);
    expect(res.effectiveIn).toBeUndefined();
    expect(res.effectiveOut?.time).toBe("17:10:00");
    expect(res.hasMissingIn).toBe(true);
    expect(res.hasMissingOut).toBe(false);
  });

  it("borrows next-day morning Ra for overnight night shift without double counting", () => {
    const nightShift: ShiftRuleConfig = {
      ...HC_SHIFT,
      code: "C3",
      name: "Ca Đêm",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
      otStartTimeAfterShift: "06:00:00",
      breakTotalMinutes: 0,
    };

    const grouped = groupEmployeePunchesByDayWithOvernight(
      [
        { id: "n1", employee_id: "e1", date: "2026-11-10", time: "22:00:00", machine_status: "Vào" },
        { id: "n2", employee_id: "e1", date: "2026-11-11", time: "06:00:00", machine_status: "Ra" },
      ],
      { nightShiftDates: new Set(["2026-11-10"]) }
    );

    const day10 = grouped.get("2026-11-10");
    expect(day10?.isNightShiftCrossDay).toBe(true);
    expect(day10?.effectiveIn?.time).toBe("22:00:00");
    expect(day10?.effectiveOut?.time).toBe("06:00:00");
    expect(grouped.get("2026-11-11")).toBeUndefined();

    const metrics = calculateUnifiedDayAttendance({
      inTime: day10?.effectiveIn?.time,
      outTime: day10?.effectiveOut?.time,
      shift: nightShift,
    });
    expect(metrics.workDay).toBe(1);
    expect(metrics.standardMinutes).toBe(480);
  });

  it("does not deduct lunch break on half-day morning shift", () => {
    const overlapBreak = computeApplicableBreakMinutes(8 * 60, 12 * 60, HC_SHIFT);
    expect(overlapBreak).toBe(0);

    const morningHalf = calculateUnifiedDayAttendance({
      inTime: "08:00:00",
      outTime: "12:00:00",
      shift: HC_SHIFT,
    });
    expect(morningHalf.standardMinutes).toBe(240);
    expect(morningHalf.workDay).toBe(0.5);
  });

  it("handles unscheduled OT >= 150 minutes outside shift", () => {
    const metrics = calculateUnifiedDayAttendance({
      inTime: "20:00:00",
      outTime: "23:00:00",
      shift: HC_SHIFT,
    });
    expect(metrics.isUnscheduledOt).toBe(true);
    expect(metrics.standardMinutes).toBe(0);
    expect(metrics.otMinutes).toBe(180);
    expect(metrics.otHours).toBe(3);
  });

  it("merges half-day approved paid leave + half-day work to 1.0 công and handles holiday pay vs x3 work", () => {
    const mergedHalf = calculateUnifiedDayAttendance({
      inTime: "08:00:00",
      outTime: "12:00:00",
      shift: HC_SHIFT,
      approvedLeave: { workWeight: 0.5, isPaidLeave: true },
    });
    expect(mergedHalf.workDay).toBe(1);
    expect(mergedHalf.standardMinutes).toBe(480);

    const holidayOff = calculateUnifiedDayAttendance({
      shift: HC_SHIFT,
      isHoliday: true,
      isDayOff: false,
    });
    expect(holidayOff.workDay).toBe(1);

    const holidayWorked = calculateUnifiedDayAttendance({
      inTime: "08:00:00",
      outTime: "17:00:00",
      shift: HC_SHIFT,
      isHoliday: true,
    });
    expect(holidayWorked.workDay).toBe(3);
  });

  it("matches employee strictly by ID/code/attendanceCode without partial name collision", () => {
    const emp = { id: "emp-1", employee_code: "NV001", attendance_code: "MCC01", username: "an" };
    expect(doesEmployeeMatchPunch(emp, { employee_id: "emp-1" })).toBe(true);
    expect(doesEmployeeMatchPunch(emp, { employee_code: "nv001" })).toBe(true);
    expect(doesEmployeeMatchPunch(emp, { attendance_code: "MCC01" })).toBe(true);
    expect(doesEmployeeMatchPunch(emp, { employee_name: "Nguyễn Văn An" })).toBe(false);
  });

  it("computes VN +07:00 dates accurately around midnight and formats ISO without Z", () => {
    // 2026-11-10T17:30:00.000Z === 2026-11-11 00:30:00 Asia/Ho_Chi_Minh
    const parts = getVnDateParts(new Date("2026-11-10T17:30:00.000Z"));
    expect(parts.dateStr).toBe("2026-11-11");
    expect(parts.timeStr).toBe("00:30:00");
    expect(toVnIsoTimestamp("2026-11-11", "00:30:00")).toBe("2026-11-11T00:30:00+07:00");
    expect(shiftVnDateString("2026-11-01", -1)).toBe("2026-10-31");
  });

  it("neutralizes Excel formula injection characters", () => {
    expect(sanitizeExcelCell("=CMD('calc')")).toBe("'=CMD('calc')");
    expect(sanitizeExcelCell("+1234")).toBe("'+1234");
    expect(sanitizeExcelCell("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(sanitizeExcelCell("Nguyễn Văn A")).toBe("Nguyễn Văn A");
    expect(sanitizeExcelCell(42)).toBe(42);
  });
});
