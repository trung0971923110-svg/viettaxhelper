import { describe, it, expect } from "vitest";
import {
  calculateUnifiedDayAttendance,
  computeApplicableBreakMinutes,
  doesEmployeeMatchPunch,
  groupEmployeePunchesByDayWithOvernight,
  inferSinglePunchRoleByShift,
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

  it("infers 18:55:37 single punch on Ca HC [07:30-17:00] as Check-Out with 0 late minutes", () => {
    const hcEarlyStart: ShiftRuleConfig = {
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
    };

    expect(inferSinglePunchRoleByShift({ punchTime: "18:55:37", shift: hcEarlyStart })).toBe("Ra");
    expect(inferSinglePunchRoleByShift({ punchTime: "07:35:00", shift: hcEarlyStart })).toBe("Vào");

    // Kể cả khi bản ghi thô cũ từng lưu nhầm machine_status = "Vào" hoặc "Tự động"
    for (const status of ["Vào", "Tự động"]) {
      const paired = pairPunchesForDay(
        [{ id: "p1", date: "2026-12-03", time: "18:55:37", machine_status: status }],
        [{ id: "p2", date: "2026-12-04", time: "07:30:00", machine_status: "Tự động" }],
        { shift: hcEarlyStart }
      );
      expect(paired.hasMissingIn).toBe(true);
      expect(paired.hasMissingOut).toBe(false);
      expect(paired.effectiveIn).toBeUndefined();
      expect(paired.effectiveOut?.time).toBe("18:55:37");
      expect(paired.isNightShiftCrossDay).toBe(false);

      const metrics = calculateUnifiedDayAttendance({
        inTime: paired.effectiveIn?.time,
        outTime: paired.effectiveOut?.time,
        shift: hcEarlyStart,
      });
      expect(metrics.lateMinutes).toBe(0);
    }

    // Quét nhầm 2 lần lúc tan ca trong < 15p khi quên chấm công sáng
    const doubleExit = pairPunchesForDay(
      [
        { id: "p1", date: "2026-12-03", time: "18:50:00", machine_status: "Vào" },
        { id: "p2", date: "2026-12-03", time: "18:55:37", machine_status: "Vào" },
      ],
      [],
      { shift: hcEarlyStart }
    );
    expect(doubleExit.hasMissingIn).toBe(true);
    expect(doubleExit.effectiveIn).toBeUndefined();
    expect(doubleExit.effectiveOut?.time).toBe("18:55:37");
  });

  it("infers single punch accurately for half-day leave, C2 afternoon shift, C3/CD night shifts", () => {
    const hcEarlyStart: ShiftRuleConfig = {
      code: "HC",
      firstHalfStart: "07:30:00",
      firstHalfEnd: "11:30:00",
      secondHalfStart: "13:00:00",
      secondHalfEnd: "17:00:00",
    };
    const c2Shift: ShiftRuleConfig = {
      code: "C2",
      firstHalfStart: "14:00:00",
      firstHalfEnd: "18:00:00",
      secondHalfStart: "18:00:00",
      secondHalfEnd: "22:00:00",
    };
    const c3Shift: ShiftRuleConfig = {
      code: "C3",
      firstHalfStart: "18:00:00",
      firstHalfEnd: "22:00:00",
      secondHalfStart: "22:30:00",
      secondHalfEnd: "02:30:00",
    };
    const cdShift: ShiftRuleConfig = {
      code: "CD",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
    };

    // Nghỉ phép buổi sáng -> 13:00 là Vào ca chiều
    expect(
      inferSinglePunchRoleByShift({
        punchTime: "13:00:00",
        shift: hcEarlyStart,
        approvedLeaveSession: "Buổi sáng",
      })
    ).toBe("Vào");

    // Ca chiều C2 [14:00 - 22:00]
    expect(inferSinglePunchRoleByShift({ punchTime: "14:05:00", shift: c2Shift })).toBe("Vào");
    expect(inferSinglePunchRoleByShift({ punchTime: "22:05:00", shift: c2Shift })).toBe("Ra");

    // Ca tối C3 [18:00 - 02:30]: 18:55 là Vào ca, không phải Ra ca
    expect(inferSinglePunchRoleByShift({ punchTime: "18:55:00", shift: c3Shift })).toBe("Vào");
    expect(inferSinglePunchRoleByShift({ punchTime: "02:30:00", shift: c3Shift })).toBe("Ra");

    // Ca đêm CD [22:00 - 06:00]
    expect(inferSinglePunchRoleByShift({ punchTime: "22:05:00", shift: cdShift })).toBe("Vào");
    expect(inferSinglePunchRoleByShift({ punchTime: "06:05:00", shift: cdShift })).toBe("Ra");
  });

  it("pairs 4 punches (morning in/out + afternoon in/out) using shift.pairingMode over global default", () => {
    const multiPairHcShift: ShiftRuleConfig = {
      code: "HC",
      name: "Hành chính",
      pairingMode: "Theo từng cặp vào ra",
      firstHalfStart: "07:30:00",
      firstHalfEnd: "11:30:00",
      secondHalfStart: "13:00:00",
      secondHalfEnd: "17:00:00",
      otStartTimeAfterShift: "17:00:00",
      allowLateMinutes: 15,
      allowEarlyMinutes: 15,
      breakTotalMinutes: 90,
      minOtAfterShift: 30,
      workHours: 8,
    };

    const grouped = groupEmployeePunchesByDayWithOvernight(
      [
        { id: "p1", date: "2026-12-01", time: "07:30:10", machine_status: "Vào" },
        { id: "p2", date: "2026-12-01", time: "11:32:15", machine_status: "Ra" },
        { id: "p3", date: "2026-12-01", time: "13:01:05", machine_status: "Vào" },
        { id: "p4", date: "2026-12-01", time: "17:05:20", machine_status: "Ra" },
      ],
      {
        pairingMode: "Vào đầu - Ra cuối",
        shiftByDate: new Map([["2026-12-01", multiPairHcShift]]),
      }
    );

    const day1 = grouped.get("2026-12-01");
    expect(day1?.pairs).toHaveLength(2);
    expect(day1?.pairs[0].inLog.time).toBe("07:30:10");
    expect(day1?.pairs[0].outLog?.time).toBe("11:32:15");
    expect(day1?.pairs[1].inLog.time).toBe("13:01:05");
    expect(day1?.pairs[1].outLog?.time).toBe("17:05:20");

    const metrics = calculateUnifiedDayAttendance({
      inTime: day1?.effectiveIn?.time.slice(0, 5),
      outTime: day1?.effectiveOut?.time.slice(0, 5),
      pairs: day1?.pairs.map((pr) => ({
        inTime: pr.inLog.time.slice(0, 5),
        outTime: pr.outLog?.time.slice(0, 5) ?? null,
      })),
      shift: multiPairHcShift,
    });
    expect(metrics.standardMinutes).toBe(484);
    expect(metrics.workDay).toBe(1);
    expect(metrics.lateMinutes).toBe(0);
    expect(metrics.earlyMinutes).toBe(0);
  });

  it("handles 02:00 AM next-day checkout without splitting across 2 days (night shift, mislabeled Vào, day-shift OT)", () => {
    const hcShift: ShiftRuleConfig = {
      code: "HC",
      firstHalfStart: "07:30:00",
      firstHalfEnd: "11:30:00",
      secondHalfStart: "13:00:00",
      secondHalfEnd: "17:00:00",
      otStartTimeAfterShift: "17:00:00",
    };
    const c3Shift: ShiftRuleConfig = {
      code: "C3",
      firstHalfStart: "18:00:00",
      firstHalfEnd: "22:00:00",
      secondHalfStart: "22:30:00",
      secondHalfEnd: "02:30:00",
    };

    // 1. Ca tối C3 [18:00-02:30], lượt 02:00 sáng hôm sau bị gán nhầm "Vào", sau đó sáng D+1 lại đi ca HC lúc 07:30
    const mislabeledGrouped = groupEmployeePunchesByDayWithOvernight(
      [
        { id: "p1", date: "2026-12-03", time: "18:00:00", machine_status: "Vào" },
        { id: "p2", date: "2026-12-04", time: "02:00:00", machine_status: "Vào" },
        { id: "p3", date: "2026-12-04", time: "07:30:00", machine_status: "Vào" },
        { id: "p4", date: "2026-12-04", time: "17:00:00", machine_status: "Ra" },
      ],
      {
        nightShiftDates: new Set(["2026-12-03"]),
        shiftByDate: new Map([
          ["2026-12-03", c3Shift],
          ["2026-12-04", hcShift],
        ]),
      }
    );

    const d3 = mislabeledGrouped.get("2026-12-03");
    const d4 = mislabeledGrouped.get("2026-12-04");
    expect(d3?.isNightShiftCrossDay).toBe(true);
    expect(d3?.effectiveIn?.time).toBe("18:00:00");
    expect(d3?.effectiveOut?.time).toBe("02:00:00");
    expect(d4?.effectiveIn?.time).toBe("07:30:00");
    expect(d4?.effectiveOut?.time).toBe("17:00:00");

    // 2. Ca ngày HC tăng ca xuyên đêm đến 02:00 sáng hôm sau (ngày hôm sau chưa vào ca mới)
    const dayShiftOtGrouped = groupEmployeePunchesByDayWithOvernight(
      [
        { id: "ot1", date: "2026-12-03", time: "07:30:00", machine_status: "Vào" },
        { id: "ot2", date: "2026-12-04", time: "02:00:00", machine_status: "Vào" },
      ],
      {
        shiftByDate: new Map([
          ["2026-12-03", hcShift],
          ["2026-12-04", hcShift],
        ]),
      }
    );
    expect(dayShiftOtGrouped.get("2026-12-03")?.isNightShiftCrossDay).toBe(true);
    expect(dayShiftOtGrouped.get("2026-12-03")?.effectiveOut?.time).toBe("02:00:00");
    expect(dayShiftOtGrouped.get("2026-12-04")).toBeUndefined();

    // 3. Chế độ "Theo từng cặp vào ra" cũng mượn đúng lượt 02:00 sáng bị gán nhầm "Vào" để đóng cặp
    const multiPairOvernight = pairPunchesForDay(
      [
        { id: "m1", date: "2026-12-03", time: "07:30:00", machine_status: "Vào" },
        { id: "m2", date: "2026-12-03", time: "11:30:00", machine_status: "Ra" },
        { id: "m3", date: "2026-12-03", time: "13:00:00", machine_status: "Vào" },
      ],
      [{ id: "m4", date: "2026-12-04", time: "02:00:00", machine_status: "Vào" }],
      { pairingMode: "Theo từng cặp vào ra", shift: hcShift, nextShift: hcShift }
    );
    expect(multiPairOvernight.isNightShiftCrossDay).toBe(true);
    expect(multiPairOvernight.pairs).toHaveLength(2);
    expect(multiPairOvernight.pairs[1].outLog?.time).toBe("02:00:00");
  });
});
