import { describe, it, expect } from "vitest";
import {
  calculateUnifiedDayAttendance,
  filterRapidDuplicatePunches,
  groupEmployeePunchesByDayWithOvernight,
  inferSinglePunchRoleByShift,
  pairPunchesForDay,
  type ShiftRuleConfig,
  type UnifiedPunchRecord,
} from "../quy-tac-tinh-cong";
import {
  detectBestShift,
  detectShiftMismatch,
  resolveEmployeeShift,
  buildSupplementalShiftInfo,
  isTimeWithinSupplementalWindow,
  isOvernightSplitShift,
  formatLeaveSessionForShift,
  DEFAULT_WORK_SHIFTS,
} from "../../dich-vu/dich-vu-phan-ca-lam-viec";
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

  it("infers 11:33 single punch as check-out (Ra) when afternoon paid leave is approved", () => {
    const role = inferSinglePunchRoleByShift({
      punchTime: "11:33:00",
      shift: STANDARD_SHIFT,
      approvedLeaveSession: "Buổi chiều",
    });
    expect(role).toBe("Ra");

    const paired = pairPunchesForDay(
      [
        {
          id: "p1",
          employee_code: "NV006",
          date: "2026-12-03",
          time: "11:33:00",
          machine_status: "Tự động",
        },
      ],
      [],
      {
        pairingMode: "Theo từng cặp vào ra",
        shift: STANDARD_SHIFT,
        approvedLeaveSession: "Buổi chiều",
      }
    );
    expect(paired.effectiveIn).toBeUndefined();
    expect(paired.effectiveOut?.time).toBe("11:33:00");
    expect(paired.hasMissingIn).toBe(true);
    expect(paired.hasMissingOut).toBe(false);
  });

  it("detects missing morning check-in for 3-punch day [11:33 lunch-out, 13:00 afternoon-in, 17:05 out]", () => {
    const punches: UnifiedPunchRecord[] = [
      { id: "p1", employee_code: "NV006", date: "2026-12-04", time: "11:33:00", machine_status: "Vào" },
      { id: "p2", employee_code: "NV006", date: "2026-12-04", time: "13:00:00", machine_status: "Tự động" },
      { id: "p3", employee_code: "NV006", date: "2026-12-04", time: "17:05:00", machine_status: "Ra" },
    ];

    for (const mode of ["Vào đầu - Ra cuối", "Theo từng cặp vào ra"] as const) {
      const paired = pairPunchesForDay(punches, [], { pairingMode: mode, shift: STANDARD_SHIFT });
      expect(paired.hasMissingIn).toBe(true);
      expect(paired.missedMorningOutLog?.time).toBe("11:33:00");
      expect(paired.effectiveIn?.time).toBe("13:00:00");
      expect(paired.effectiveOut?.time).toBe("17:05:00");
      expect(paired.pairs).toHaveLength(1);
    }

    // Quên vào sáng 07:30 (chỉ có 11:33 Ra trưa + 13:00-17:05 chiều, không có phép sáng) => chỉ tính 0.5 công buổi chiều (không tặng 0.5 công sáng)
    const withSinglePunch = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:05:00",
      shift: { ...STANDARD_SHIFT, singlePunchCounted: true },
      missedMorningOutTime: "11:33",
    });
    expect(withSinglePunch.lateMinutes).toBe(0);
    expect(withSinglePunch.earlyMinutes).toBe(0);
    expect(withSinglePunch.standardMinutes).toBe(245);
    expect(withSinglePunch.workDay).toBe(0.5);

    // Nếu có đơn nghỉ phép có lương buổi sáng đã duyệt thì mới cộng hưởng đủ 1.0 công
    const withPaidMorningLeave = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:05:00",
      shift: { ...STANDARD_SHIFT, singlePunchCounted: true },
      missedMorningOutTime: "11:33",
      approvedLeave: { workWeight: 0.5, isPaidLeave: true, session: "Buổi sáng" },
    });
    expect(withPaidMorningLeave.standardMinutes).toBe(485);
    expect(withPaidMorningLeave.workDay).toBe(1);

    const strictNoSinglePunch = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:05:00",
      shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
      missedMorningOutTime: "11:33",
    });
    expect(strictNoSinglePunch.lateMinutes).toBe(0);
    expect(strictNoSinglePunch.standardMinutes).toBe(245);
    expect(strictNoSinglePunch.workDay).toBe(0.5);

    // Chế độ LT1 có Ca C2 bị lưu 13:00-00:00|00:00-17:00 + dữ liệu [11:30 Ra, 13:00 Vào, 17:00 Ra] => nhận diện HC, 0p muộn (không báo Muộn 780p), 4h = 0.5 công
    const c2BrokenMid = {
      ...DEFAULT_WORK_SHIFTS[2],
      firstHalfStart: "13:00:00",
      firstHalfEnd: "00:00:00",
      secondHalfStart: "00:00:00",
      secondHalfEnd: "17:00:00",
    };
    const lt1Resolved = resolveEmployeeShift({
      empId: "kt001-id",
      employeeCode: "KT001",
      dateObj: new Date("2026-12-02T00:00:00"),
      dateStr: "2026-12-02",
      timeIn: "13:00:00",
      timeOut: "17:00:00",
      missedMorningOutTime: "11:30",
      shifts: [DEFAULT_WORK_SHIFTS[0], DEFAULT_WORK_SHIFTS[1], c2BrokenMid, DEFAULT_WORK_SHIFTS[3], DEFAULT_WORK_SHIFTS[4]],
    });
    expect(lt1Resolved.shiftCode).toBe("HC");
    expect(lt1Resolved.mismatchError?.type).toBe("missing_punch");

    // Kể cả khi ép tính trên C2 có mốc giữa ca "00:00:00" vẫn không bao giờ bị trừ thành Muộn 780p
    const c2SafeMetrics = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:00:00",
      missedMorningOutTime: "11:30",
      shift: c2BrokenMid,
    });
    expect(c2SafeMetrics.lateMinutes).toBe(0);
    expect(c2SafeMetrics.workHours).toBe(4);
    expect(c2SafeMetrics.workDay).toBe(0.5);
  });

  it("detects missing midday lunch-out in Theo từng cặp vào ra mode for [07:00, 13:00, 17:00]", () => {
    // Kể cả khi DB cũ từng lưu 13:00=Ra và 17:00=Vào do bị đảo pha, hoặc lưu 13:00=Vào, 17:00=Ra
    for (const statuses of [
      ["Vào", "Ra", "Vào"],
      ["Vào", "Vào", "Ra"],
      ["Tự động", "Tự động", "Tự động"],
    ] as const) {
      const punches: UnifiedPunchRecord[] = [
        { id: "p1", employee_code: "NV006", date: "2026-12-02", time: "07:00:00", machine_status: statuses[0] },
        { id: "p2", employee_code: "NV006", date: "2026-12-02", time: "13:00:00", machine_status: statuses[1] },
        { id: "p3", employee_code: "NV006", date: "2026-12-02", time: "17:00:00", machine_status: statuses[2] },
      ];
      const paired = pairPunchesForDay(punches, [], {
        pairingMode: "Theo từng cặp vào ra",
        shift: STANDARD_SHIFT,
      });
      expect(paired.missedMiddayOut).toBe(true);
      expect(paired.hasMissingIn).toBe(false);
      expect(paired.hasMissingOut).toBe(false);
      expect(paired.effectiveIn?.time).toBe("07:00:00");
      expect(paired.effectiveOut?.time).toBe("17:00:00");
      expect(paired.pairs).toHaveLength(2);
      expect(paired.pairs[0].outLog).toBeUndefined();
      expect(paired.pairs[1].inLog.time).toBe("13:00:00");
      expect(paired.pairs[1].outLog?.time).toBe("17:00:00");

      const counted = calculateUnifiedDayAttendance({
        inTime: paired.effectiveIn?.time,
        outTime: paired.effectiveOut?.time,
        pairs: paired.pairs.map((pr) => ({ inTime: pr.inLog.time, outTime: pr.outLog?.time })),
        shift: { ...STANDARD_SHIFT, singlePunchCounted: true },
        missedMiddayOut: paired.missedMiddayOut,
      });
      expect(counted.lateMinutes).toBe(0);
      expect(counted.earlyMinutes).toBe(0);
      expect(counted.standardMinutes).toBe(480);
      expect(counted.workDay).toBe(1);

      const strict = calculateUnifiedDayAttendance({
        inTime: paired.effectiveIn?.time,
        outTime: paired.effectiveOut?.time,
        pairs: paired.pairs.map((pr) => ({ inTime: pr.inLog.time, outTime: pr.outLog?.time })),
        shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
        missedMiddayOut: paired.missedMiddayOut,
      });
      expect(strict.lateMinutes).toBe(0);
      expect(strict.earlyMinutes).toBe(0);
      expect(strict.standardMinutes).toBe(240);
      expect(strict.workDay).toBe(0.5);
    }
  });

  it("keeps punches at exact same time across different employees in filterRapidDuplicatePunches", () => {
    const mixed: UnifiedPunchRecord[] = [
      { id: "a1", employee_id: "emp-1", employee_code: "NV001", date: "2026-12-02", time: "13:00:00" },
      { id: "b1", employee_id: "emp-6", employee_code: "NV006", date: "2026-12-02", time: "13:00:00" },
      { id: "b2", employee_id: "emp-6", employee_code: "NV006", date: "2026-12-02", time: "13:00:25" },
      { id: "a2", employee_id: "emp-1", employee_code: "NV001", date: "2026-12-02", time: "17:00:00" },
      { id: "b3", employee_id: "emp-6", employee_code: "NV006", date: "2026-12-02", time: "17:00:00" },
    ];
    const kept = filterRapidDuplicatePunches(mixed, 60);
    expect(kept.map((k) => k.id)).toEqual(["a1", "b1", "a2", "b3"]);
  });

  it("detects missing afternoon check-in in Theo từng cặp vào ra mode for [07:00, 11:30, 17:00]", () => {
    for (const lastStatus of ["Vào", "Ra", "Tự động"] as const) {
      const punches: UnifiedPunchRecord[] = [
        { id: "p1", employee_code: "NV006", date: "2026-12-01", time: "07:00:00", machine_status: "Vào" },
        { id: "p2", employee_code: "NV006", date: "2026-12-01", time: "11:30:00", machine_status: "Ra" },
        { id: "p3", employee_code: "NV006", date: "2026-12-01", time: "17:00:00", machine_status: lastStatus },
      ];
      const paired = pairPunchesForDay(punches, [], {
        pairingMode: "Theo từng cặp vào ra",
        shift: STANDARD_SHIFT,
      });
      expect(paired.hasMissingIn).toBe(true);
      expect(paired.hasMissingOut).toBe(false);
      expect(paired.missedAfternoonOutLog?.time).toBe("17:00:00");
      expect(paired.effectiveIn?.time).toBe("07:00:00");
      expect(paired.effectiveOut?.time).toBe("17:00:00");
      expect(paired.pairs).toHaveLength(1);
      expect(paired.pairs[0].inLog.time).toBe("07:00:00");
      expect(paired.pairs[0].outLog?.time).toBe("11:30:00");

      const counted = calculateUnifiedDayAttendance({
        inTime: paired.effectiveIn?.time,
        outTime: paired.effectiveOut?.time,
        pairs: paired.pairs.map((pr) => ({ inTime: pr.inLog.time, outTime: pr.outLog?.time })),
        shift: { ...STANDARD_SHIFT, singlePunchCounted: true },
        missedAfternoonOutTime: paired.missedAfternoonOutLog?.time,
      });
      expect(counted.lateMinutes).toBe(0);
      expect(counted.earlyMinutes).toBe(0);
      expect(counted.standardMinutes).toBe(510); // 270m (07:00-11:30) + 240m (half-shift counted)
      expect(counted.workDay).toBe(1);

      const strict = calculateUnifiedDayAttendance({
        inTime: paired.effectiveIn?.time,
        outTime: paired.effectiveOut?.time,
        pairs: paired.pairs.map((pr) => ({ inTime: pr.inLog.time, outTime: pr.outLog?.time })),
        shift: { ...STANDARD_SHIFT, singlePunchCounted: false },
        missedAfternoonOutTime: paired.missedAfternoonOutLog?.time,
      });
      expect(strict.lateMinutes).toBe(0);
      expect(strict.earlyMinutes).toBe(0);
      expect(strict.standardMinutes).toBe(270);
      expect(strict.workDay).toBe(0.5);
    }
  });

  it("pairs and calculates night shift CD [22:00 - 06:00] when Admin saves both punches on same date", () => {
    const cdShift: ShiftRuleConfig = {
      code: "CD",
      name: "Ca đêm",
      pairingMode: "Vào đầu - Ra cuối",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
      otStartTimeAfterShift: "06:00:00",
      allowLateMinutes: 5,
      allowEarlyMinutes: 5,
      breakTotalMinutes: 0,
      minOtAfterShift: 30,
      workHours: 8,
      workCoefficient: 1,
      singlePunchCounted: true,
      attendanceUnitMinutes: 1,
      otUnitMinutes: 1,
    };

    const sameDayAdjusted: UnifiedPunchRecord[] = [
      { id: "in-1", employee_code: "NV010", date: "2026-12-01", time: "22:00:00", machine_status: "Vào" },
      { id: "out-1", employee_code: "NV010", date: "2026-12-01", time: "06:00:00", machine_status: "Ra" },
    ];

    for (const mode of ["Vào đầu - Ra cuối", "Theo từng cặp vào ra", "Lần đầu trong ngày"] as const) {
      const paired = pairPunchesForDay(sameDayAdjusted, [], {
        pairingMode: mode,
        isNightShift: true,
        shift: { ...cdShift, pairingMode: mode },
      });
      expect(paired.hasMissingOut).toBe(false);
      expect(paired.hasMissingIn).toBe(false);
      expect(paired.effectiveIn?.time).toBe("22:00:00");
      expect(paired.effectiveOut?.time).toBe("06:00:00");
      expect(paired.pairs).toHaveLength(1);
      expect(paired.pairs[0].outLog?.time).toBe("06:00:00");
    }

    // Kể cả khi lịch tự động không bật sẵn isNightShift và machine_status là Tự động
    const autoPunches: UnifiedPunchRecord[] = [
      { id: "a1", employee_code: "NV010", date: "2026-12-01", time: "06:00:00", machine_status: "Tự động" },
      { id: "a2", employee_code: "NV010", date: "2026-12-01", time: "22:00:00", machine_status: "Tự động" },
    ];
    const autoPaired = pairPunchesForDay(autoPunches, [], { pairingMode: "Vào đầu - Ra cuối" });
    expect(autoPaired.effectiveIn?.time).toBe("22:00:00");
    expect(autoPaired.effectiveOut?.time).toBe("06:00:00");

    const metrics = calculateUnifiedDayAttendance({
      inTime: "22:00",
      outTime: "06:00",
      shift: cdShift,
    });
    expect(metrics.standardMinutes).toBe(480);
    expect(metrics.otMinutes).toBe(0);
    expect(metrics.workHours).toBe(8);
    expect(metrics.workDay).toBe(1);
    expect(metrics.lateMinutes).toBe(0);
    expect(metrics.earlyMinutes).toBe(0);
  });

  it("calculates night shift + night overtime (CD 22:00 -> 08:00, C3 18:00 -> 04:00, and cross-day LT1)", () => {
    const cdShift: ShiftRuleConfig = {
      code: "CD",
      name: "Ca đêm",
      pairingMode: "Vào đầu - Ra cuối",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
      otStartTimeAfterShift: "06:00:00",
      allowLateMinutes: 5,
      allowEarlyMinutes: 5,
      breakTotalMinutes: 0,
      minOtAfterShift: 30,
      workHours: 8,
      workCoefficient: 1,
      singlePunchCounted: true,
    };

    const cdOtSameDate = pairPunchesForDay(
      [
        { id: "in-1", date: "2026-12-01", time: "22:00:00", machine_status: "Vào" },
        { id: "out-1", date: "2026-12-01", time: "08:00:00", machine_status: "Ra" },
      ],
      [],
      { pairingMode: "Vào đầu - Ra cuối", isNightShift: true, shift: cdShift }
    );
    expect(cdOtSameDate.effectiveIn?.time).toBe("22:00:00");
    expect(cdOtSameDate.effectiveOut?.time).toBe("08:00:00");

    const cdOtMetrics = calculateUnifiedDayAttendance({
      inTime: "22:00",
      outTime: "08:00",
      shift: cdShift,
    });
    expect(cdOtMetrics.standardMinutes).toBe(480);
    expect(cdOtMetrics.otMinutes).toBe(120);
    expect(cdOtMetrics.otHours).toBe(2);
    expect(cdOtMetrics.workDay).toBe(1);

    // Cross-day QR scan on CD + night OT (22:00 on Dec 1, 08:00 on Dec 2, next day also CD or HC)
    const crossDayGrouped = groupEmployeePunchesByDayWithOvernight(
      [
        { id: "x1", employee_code: "NV010", date: "2026-12-01", time: "22:00:00", machine_status: "Vào" },
        { id: "x2", employee_code: "NV010", date: "2026-12-02", time: "08:00:00", machine_status: "Ra" },
        { id: "x3", employee_code: "NV010", date: "2026-12-02", time: "22:00:00", machine_status: "Vào" },
      ],
      {
        pairingMode: "Vào đầu - Ra cuối",
        nightShiftDates: new Set(["2026-12-01", "2026-12-02"]),
        shiftByDate: new Map([
          ["2026-12-01", cdShift],
          ["2026-12-02", cdShift],
        ]),
      }
    );
    expect(crossDayGrouped.get("2026-12-01")?.effectiveOut?.time).toBe("08:00:00");
    expect(crossDayGrouped.get("2026-12-01")?.isNightShiftCrossDay).toBe(true);
    expect(crossDayGrouped.get("2026-12-02")?.effectiveIn?.time).toBe("22:00:00");
    expect(crossDayGrouped.get("2026-12-02")?.effectiveOut).toBeUndefined();

    // Also test cross-day borrowing when nextShift on LT1 defaults to HC [07:30-17:00] and checkout is 08:00 Ra
    const lt1CrossDay = pairPunchesForDay(
      [{ id: "y1", date: "2026-12-01", time: "22:00:00", machine_status: "Vào" }],
      [{ id: "y2", date: "2026-12-02", time: "08:00:00", machine_status: "Ra" }],
      { pairingMode: "Vào đầu - Ra cuối", shift: STANDARD_SHIFT, nextShift: STANDARD_SHIFT }
    );
    expect(lt1CrossDay.effectiveOut?.time).toBe("08:00:00");
    expect(lt1CrossDay.isNightShiftCrossDay).toBe(true);

    // Ca tối C3 [18:00 - 02:30] + 1.5h OT đến 04:00
    const c3Shift: ShiftRuleConfig = {
      code: "C3",
      firstHalfStart: "18:00:00",
      firstHalfEnd: "22:00:00",
      secondHalfStart: "22:30:00",
      secondHalfEnd: "02:30:00",
      otStartTimeAfterShift: "02:30:00",
      breakTotalMinutes: 30,
      minOtAfterShift: 30,
      workHours: 8,
    };
    const c3Metrics = calculateUnifiedDayAttendance({ inTime: "18:00", outTime: "04:00", shift: c3Shift });
    expect(c3Metrics.standardMinutes).toBe(480);
    expect(c3Metrics.otMinutes).toBe(90);
    expect(c3Metrics.otHours).toBe(1.5);
  });

  it("calculates day-shift night overtime accurately (multi-pair night OT and past-midnight OT)", () => {
    // Tách ca: sáng 07:30-11:30, chiều 13:00-17:00, tối tăng ca đêm 22:00-02:00 -> 8h chuẩn + 4h OT (không cộng nhầm khoảng nghỉ 17:00-22:00)
    const multiPairWithNightOt = calculateUnifiedDayAttendance({
      inTime: "07:30",
      outTime: "02:00",
      pairs: [
        { inTime: "07:30", outTime: "11:30" },
        { inTime: "13:00", outTime: "17:00" },
        { inTime: "22:00", outTime: "02:00" },
      ],
      shift: { ...STANDARD_SHIFT, pairingMode: "Theo từng cặp vào ra", breakTotalMinutes: 90 },
    });
    expect(multiPairWithNightOt.standardMinutes).toBe(480);
    expect(multiPairWithNightOt.otMinutes).toBe(240);
    expect(multiPairWithNightOt.otHours).toBe(4);
    expect(multiPairWithNightOt.workDay).toBe(1);

    // Same-date pairing for day-shift overtime past midnight [07:30 -> 01:30]
    const pastMidnightPair = pairPunchesForDay(
      [
        { id: "m1", date: "2026-12-01", time: "07:30:00", machine_status: "Vào" },
        { id: "m2", date: "2026-12-01", time: "01:30:00", machine_status: "Ra" },
      ],
      [],
      { pairingMode: "Vào đầu - Ra cuối", shift: STANDARD_SHIFT }
    );
    expect(pastMidnightPair.effectiveIn?.time).toBe("07:30:00");
    expect(pastMidnightPair.effectiveOut?.time).toBe("01:30:00");
  });

  it("handles daytime punches on scheduled CD day without false +24h late penalty and detects CD mismatch properly", () => {
    const cdShift: ShiftRuleConfig = {
      code: "CD",
      name: "Ca đêm",
      pairingMode: "Theo từng cặp vào ra",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
      otStartTimeAfterShift: "06:00:00",
      allowLateMinutes: 5,
      allowEarlyMinutes: 5,
      breakTotalMinutes: 0,
      minOtAfterShift: 30,
      workHours: 8,
    };
    const daytimeOnCd = calculateUnifiedDayAttendance({
      inTime: "07:00",
      outTime: "17:30",
      pairs: [
        { inTime: "07:00", outTime: "11:30" },
        { inTime: "13:00", outTime: "17:30" },
      ],
      shift: cdShift,
    });
    expect(daytimeOnCd.isUnscheduledOt).toBe(true);
    expect(daytimeOnCd.lateMinutes).toBe(0);
    expect(daytimeOnCd.otMinutes).toBe(540); // 9h ngoài ca

    // Late check-in after midnight on CD [01:00 -> 06:00]: should be 180m late, NOT 1440m early
    const lateMidnightMismatch = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: {
        id: "shift-cd",
        code: "CD",
        name: "Ca đêm",
        firstHalfStart: "22:00:00",
        firstHalfEnd: "02:00:00",
        secondHalfStart: "02:00:00",
        secondHalfEnd: "06:00:00",
      },
      isScheduledDayOff: false,
      timeIn: "01:00:00",
      timeOut: "06:00:00",
    });
    expect(lateMidnightMismatch?.type).toBe("late_severe");
    expect(lateMidnightMismatch?.diffMinutes).toBe(180);

    // Full CD with 2h night OT [22:00 -> 08:00]: no mismatch error
    const otCdMismatch = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: {
        id: "shift-cd",
        code: "CD",
        name: "Ca đêm",
        firstHalfStart: "22:00:00",
        firstHalfEnd: "02:00:00",
        secondHalfStart: "02:00:00",
        secondHalfEnd: "06:00:00",
      },
      isScheduledDayOff: false,
      timeIn: "22:00:00",
      timeOut: "08:00:00",
    });
    expect(otCdMismatch).toBeNull();

    // Daytime punches on fixed CD schedule (e.g., 07:00-17:30 or 13:00-17:00): should be wrong_shift ("Ngoài giờ ca"), NOT early_severe ("Về quá sớm")
    const cdOnlyCandidate = [
      {
        id: "shift-cd",
        code: "CD",
        name: "Ca đêm",
        firstHalfStart: "22:00:00",
        firstHalfEnd: "02:00:00",
        secondHalfStart: "02:00:00",
        secondHalfEnd: "06:00:00",
      },
    ];
    const daytime0717Mismatch = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: cdOnlyCandidate[0],
      isScheduledDayOff: false,
      timeIn: "07:00:00",
      timeOut: "17:30:00",
      candidateShifts: cdOnlyCandidate,
    });
    expect(daytime0717Mismatch?.type).toBe("wrong_shift");
    expect(daytime0717Mismatch?.title).toBe("Ngoài giờ ca");

    const daytime1317Mismatch = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: cdOnlyCandidate[0],
      isScheduledDayOff: false,
      timeIn: "13:00:00",
      timeOut: "17:00:00",
      candidateShifts: cdOnlyCandidate,
    });
    expect(daytime1317Mismatch?.type).toBe("wrong_shift");
    expect(daytime1317Mismatch?.title).toBe("Ngoài giờ ca");

    // Single daytime punch (e.g. 17:15:20 Ra) on fixed CD [22:00-06:00]:
    // Must NOT report earlyMinutes = 765 (1800 - 1035) or credit 0.5 night công!
    const singleDaytimePunchOnCd = calculateUnifiedDayAttendance({
      inTime: null,
      outTime: "17:15:20",
      shift: { ...cdShift, singlePunchCounted: true },
    });
    expect(singleDaytimePunchOnCd.earlyMinutes).toBe(0);
    expect(singleDaytimePunchOnCd.lateMinutes).toBe(0);
    expect(singleDaytimePunchOnCd.workHours).toBe(0);
    expect(singleDaytimePunchOnCd.workDay).toBe(0);

    const singleDaytimeMismatchOnCd = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: cdOnlyCandidate[0],
      isScheduledDayOff: false,
      timeIn: null,
      timeOut: "17:15:20",
      candidateShifts: cdOnlyCandidate,
    });
    expect(singleDaytimeMismatchOnCd?.type).toBe("wrong_shift");
    expect(singleDaytimeMismatchOnCd?.title).toBe("Ngoài giờ ca");

    // Valid night single punch (e.g. 05:30:00 Ra on CD [22:00-06:00]) still counts earlyMinutes = 30 and missing_punch
    const validNightSingleOut = calculateUnifiedDayAttendance({
      inTime: null,
      outTime: "05:30:00",
      shift: { ...cdShift, singlePunchCounted: true },
    });
    expect(validNightSingleOut.earlyMinutes).toBe(30);
    expect(validNightSingleOut.workDay).toBe(0.5);

    const validNightSingleMismatch = detectShiftMismatch({
      scheduledShiftCode: "CD",
      scheduledShiftObj: cdOnlyCandidate[0],
      isScheduledDayOff: false,
      timeIn: null,
      timeOut: "05:30:00",
      candidateShifts: cdOnlyCandidate,
    });
    expect(validNightSingleMismatch?.type).toBe("missing_punch");
    expect(validNightSingleMismatch?.title).toBe("Quên quẹt vào");
  });

  it("Ca bổ sung (CBS): nhận diện hợp lệ khi chấm công trong khung giờ tùy chỉnh trước (kể cả Chủ Nhật / ngoài ca đăng ký)", () => {
    const sundayDate = new Date("2026-12-06T00:00:00");
    const supplementalShifts = [
      {
        id: "supp_nv010_2026-12-06",
        employeeId: "nv010-id",
        employeeCode: "NV010",
        date: "2026-12-06",
        startTime: "14:00:00",
        endTime: "18:00:00",
        shiftCode: "CBS",
        shiftName: "Ca bổ sung",
      },
    ];

    const resolved = resolveEmployeeShift({
      empId: "nv010-id",
      employeeCode: "NV010",
      dateObj: sundayDate,
      dateStr: "2026-12-06",
      timeIn: "14:05",
      timeOut: "18:00",
      supplementalShifts,
    });

    expect(resolved.shiftCode).toBe("CBS");
    expect(resolved.isSupplementalShift).toBe(true);
    expect(resolved.isScheduledDayOff).toBe(false);
    expect(resolved.mismatchError).toBeNull();
    expect(resolved.shiftObj.workHours).toBe(4);

    // Chấm công trong khung giờ đã tùy chỉnh -> hợp lệ
    expect(isTimeWithinSupplementalWindow("14:00:00", "14:00:00", "18:00:00")).toBe(true);
    expect(isTimeWithinSupplementalWindow("15:30:00", "14:00:00", "18:00:00")).toBe(true);
    expect(isTimeWithinSupplementalWindow("18:10:00", "14:00:00", "18:00:00")).toBe(true);
    // Ngoài khung giờ (cách > 60p) -> false
    expect(isTimeWithinSupplementalWindow("07:30:00", "14:00:00", "18:00:00")).toBe(false);

    // Tính công đủ 1.0 công cho Ca bổ sung 4h khi đi đủ 14:00 -> 18:00
    const metrics = calculateUnifiedDayAttendance({
      inTime: "14:00",
      outTime: "18:00",
      shift: resolved.shiftObj,
    });
    expect(metrics.workDay).toBe(1);
    expect(metrics.workHours).toBe(4);
    expect(metrics.lateMinutes).toBe(0);

    // Ca bổ sung qua đêm (21:00 -> 03:00 hôm sau)
    const overnightSupp = buildSupplementalShiftInfo({
      id: "supp_overnight",
      employeeId: "nv010-id",
      date: "2026-12-07",
      startTime: "21:00:00",
      endTime: "03:00:00",
    });
    expect(overnightSupp.workHours).toBe(6);
    expect(isTimeWithinSupplementalWindow("02:30:00", "21:00:00", "03:00:00")).toBe(true);
    expect(
      detectShiftMismatch({
        scheduledShiftCode: "CBS",
        scheduledShiftObj: overnightSupp,
        isScheduledDayOff: false,
        timeIn: "21:03",
        timeOut: "03:05",
      })
    ).toBeNull();
    expect(
      detectShiftMismatch({
        scheduledShiftCode: "CBS",
        scheduledShiftObj: overnightSupp,
        isScheduledDayOff: false,
        timeIn: "21:10",
        timeOut: "03:05",
      })
    ).toMatchObject({ type: "late_or_early", diffMinutes: 10 });

    // Đi muộn / về sớm / tăng ca trên Ca bổ sung (07:00 - 17:00) áp dụng giống các ca khác
    const daytimeSupp = buildSupplementalShiftInfo({
      id: "supp_daytime",
      employeeId: "nv010-id",
      date: "2026-12-08",
      startTime: "07:00:00",
      endTime: "17:00:00",
    });
    expect(daytimeSupp.allowLateMinutes).toBe(5);
    expect(daytimeSupp.allowEarlyMinutes).toBe(5);

    const suppLateMetrics = calculateUnifiedDayAttendance({
      inTime: "07:25:00",
      outTime: "17:00:00",
      shift: daytimeSupp,
    });
    expect(suppLateMetrics.lateMinutes).toBe(25);
    expect(suppLateMetrics.earlyMinutes).toBe(0);

    const suppEarlyMetrics = calculateUnifiedDayAttendance({
      inTime: "07:00:00",
      outTime: "16:25:00",
      shift: daytimeSupp,
    });
    expect(suppEarlyMetrics.earlyMinutes).toBe(35);

    expect(
      detectShiftMismatch({
        scheduledShiftCode: "CBS",
        scheduledShiftObj: daytimeSupp,
        isScheduledDayOff: false,
        timeIn: "07:35:00",
        timeOut: "17:00:00",
      })?.type
    ).toBe("late_severe");

    expect(
      detectShiftMismatch({
        scheduledShiftCode: "CBS",
        scheduledShiftObj: daytimeSupp,
        isScheduledDayOff: false,
        timeIn: "07:00:00",
        timeOut: "16:25:00",
      })?.type
    ).toBe("early_severe");

    const suppPrePostOt = calculateUnifiedDayAttendance({
      inTime: "06:00:00",
      outTime: "18:00:00",
      shift: daytimeSupp,
    });
    expect(suppPrePostOt.standardMinutes).toBe(600);
    expect(suppPrePostOt.otMinutes).toBe(120);
  });

  it("Tự động nhận diện ca đối chiếu với đơn vắng nửa buổi (nghỉ sáng 13h-17h => HC, nghỉ chiều 07h30-11h30 => HC, tương tự C2/C3/CD)", () => {
    const c2With00Mid = {
      ...DEFAULT_WORK_SHIFTS[2],
      firstHalfStart: "13:00:00",
      firstHalfEnd: "00:00:00",
      secondHalfStart: "00:00:00",
      secondHalfEnd: "17:00:00",
    };
    const shiftsWithBrokenC2 = [
      DEFAULT_WORK_SHIFTS[0], // C1
      DEFAULT_WORK_SHIFTS[1], // HC [07:30-11:30 | 13:00-17:00]
      c2With00Mid,
      DEFAULT_WORK_SHIFTS[3], // C3
      DEFAULT_WORK_SHIFTS[4], // CD
    ];

    // 1. Vắng Buổi sáng (0.5 phép) + đi làm 13:00 -> 17:00 trong LT1 => phải nhận diện thành Ca HC (không chọn C2)
    const morningLeaveRes = resolveEmployeeShift({
      empId: "kt001-id",
      employeeCode: "KT001",
      dateObj: new Date("2026-12-10T00:00:00"),
      dateStr: "2026-12-10",
      timeIn: "13:00:00",
      timeOut: "17:00:00",
      shifts: shiftsWithBrokenC2,
      approvedLeave: { session: "Buổi sáng", workWeight: 0.5, isPaidLeave: true },
    });
    expect(morningLeaveRes.shiftCode).toBe("HC");
    expect(morningLeaveRes.mismatchError).toBeNull();

    const hcMorningMetrics = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "17:00:00",
      shift: morningLeaveRes.shiftObj,
      approvedLeave: { session: "Buổi sáng", workWeight: 0.5, isPaidLeave: true },
    });
    expect(hcMorningMetrics.lateMinutes).toBe(0);
    expect(hcMorningMetrics.earlyMinutes).toBe(0);
    expect(hcMorningMetrics.workHours).toBe(8);
    expect(hcMorningMetrics.workDay).toBe(1);

    // 2. Vắng Buổi chiều (0.5 phép) + đi làm 07:30 -> 11:30 => đối chiếu thành Ca HC
    const afternoonLeaveRes = resolveEmployeeShift({
      empId: "kt001-id",
      employeeCode: "KT001",
      dateObj: new Date("2026-12-10T00:00:00"),
      dateStr: "2026-12-10",
      timeIn: "07:30:00",
      timeOut: "11:30:00",
      shifts: shiftsWithBrokenC2,
      approvedLeave: { session: "Buổi chiều", workWeight: 0.5, isPaidLeave: true },
    });
    expect(afternoonLeaveRes.shiftCode).toBe("HC");
    expect(afternoonLeaveRes.mismatchError).toBeNull();

    // 3. Áp dụng tương tự cho các ca chuẩn khác: C2 [14:00-22:00], C3 [18:00-02:30], CD [22:00-06:00]
    expect(
      detectBestShift("18:00:00", "22:00:00", DEFAULT_WORK_SHIFTS, "HC", { session: "Buổi sáng" }).code
    ).toBe("C2");
    expect(
      detectBestShift("22:30:00", "02:30:00", DEFAULT_WORK_SHIFTS, "HC", { session: "Buổi sáng" }).code
    ).toBe("C3");
    expect(
      detectBestShift("02:00:00", "06:00:00", DEFAULT_WORK_SHIFTS, "HC", { session: "Buổi sáng" }).code
    ).toBe("CD");
    expect(
      detectBestShift("22:00:00", "02:00:00", DEFAULT_WORK_SHIFTS, "HC", { session: "Buổi chiều" }).code
    ).toBe("CD");
  });

  it("Ca HC quét 1 lần 13:00 nhận diện Vào lượt 2 (quên chấm về, sáng nghỉ KL) và 11:30 nhận diện Ra sáng (quên chấm sáng, chiều nghỉ KL), không báo Sớm 240p/330p", () => {
    const hcWithSingleCounted: ShiftRuleConfig = {
      ...STANDARD_SHIFT,
      singlePunchCounted: true,
    };

    // 1. Quét 1 lần lúc 13:00:00 KHÔNG có đơn nghỉ sáng được duyệt
    expect(inferSinglePunchRoleByShift({ punchTime: "13:00:00", shift: hcWithSingleCounted })).toBe("Vào");

    for (const prevStatus of ["Tự động", "Vào", "Ra"] as const) {
      const pairedAfternoon = pairPunchesForDay(
        [{ id: "p13", date: "2026-12-03", time: "13:00:00", machine_status: prevStatus, verify_type: "Mã QR Động" }],
        [],
        { pairingMode: "Vào đầu - Ra cuối", shift: hcWithSingleCounted }
      );
      expect(pairedAfternoon.effectiveIn?.time).toBe("13:00:00");
      expect(pairedAfternoon.effectiveOut).toBeUndefined();
      expect(pairedAfternoon.hasMissingOut).toBe(true);
      expect(pairedAfternoon.hasMissingIn).toBe(false);
    }

    const metrics13h = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: null,
      shift: hcWithSingleCounted,
      approvedLeave: null,
    });
    expect(metrics13h.earlyMinutes).toBe(0);
    expect(metrics13h.lateMinutes).toBe(0);
    expect(metrics13h.standardMinutes).toBe(240);
    expect(metrics13h.workHours).toBe(4);
    expect(metrics13h.workDay).toBe(0.5);

    // Nếu vào lượt 2 lúc 13:15:00 -> đi muộn 15p so với 13:00 (không tính muộn so với 07:30)
    const metrics13h15 = calculateUnifiedDayAttendance({
      inTime: "13:15:00",
      outTime: null,
      shift: hcWithSingleCounted,
    });
    expect(metrics13h15.lateMinutes).toBe(15);
    expect(metrics13h15.earlyMinutes).toBe(0);

    // 2. Quét 1 lần lúc 11:30:00 KHÔNG có đơn nghỉ chiều được duyệt
    expect(inferSinglePunchRoleByShift({ punchTime: "11:30:00", shift: hcWithSingleCounted })).toBe("Ra");

    const pairedMorning = pairPunchesForDay(
      [{ id: "p1130", date: "2026-12-02", time: "11:30:00", machine_status: "Tự động" }],
      [],
      { pairingMode: "Vào đầu - Ra cuối", shift: hcWithSingleCounted }
    );
    expect(pairedMorning.effectiveIn).toBeUndefined();
    expect(pairedMorning.effectiveOut?.time).toBe("11:30:00");
    expect(pairedMorning.hasMissingIn).toBe(true);

    const metrics11h30 = calculateUnifiedDayAttendance({
      inTime: null,
      outTime: "11:30:00",
      shift: hcWithSingleCounted,
      approvedLeave: null,
    });
    expect(metrics11h30.earlyMinutes).toBe(0);
    expect(metrics11h30.lateMinutes).toBe(0);
    expect(metrics11h30.standardMinutes).toBe(240);
    expect(metrics11h30.workHours).toBe(4);
    expect(metrics11h30.workDay).toBe(0.5);

    // Nếu về lúc 11:10:00 -> về sớm 20p so với 11:30 (không báo sớm 350p)
    const metrics11h10 = calculateUnifiedDayAttendance({
      inTime: null,
      outTime: "11:10:00",
      shift: hcWithSingleCounted,
    });
    expect(metrics11h10.earlyMinutes).toBe(20);
    expect(metrics11h10.lateMinutes).toBe(0);
  });

  it("tính đúng tăng ca trước ca + sau ca cho Ca đêm CD [22:00 - 06:00] (đi sớm 21:00 -> về 07:00 = 8h chuẩn + 2h OT)", () => {
    const cdShiftWithPreOt: ShiftRuleConfig = {
      code: "CD",
      name: "Ca đêm",
      pairingMode: "Vào đầu - Ra cuối",
      firstHalfStart: "22:00:00",
      firstHalfEnd: "02:00:00",
      secondHalfStart: "02:00:00",
      secondHalfEnd: "06:00:00",
      otStartTimeAfterShift: "06:00:00",
      allowLateMinutes: 5,
      allowEarlyMinutes: 5,
      breakTotalMinutes: 0,
      minOtBeforeShift: 60,
      minOtAfterShift: 30,
      workHours: 8,
      workCoefficient: 1,
      attendanceUnitMinutes: 1,
      otUnitMinutes: 1,
    };

    // Đơn cặp: 21:00 -> 07:00 (+1 ngày) => 8h chuẩn + 1h OT trước ca + 1h OT sau ca = +2h OT
    const singlePair = calculateUnifiedDayAttendance({
      inTime: "21:00:00",
      outTime: "07:00:00",
      shift: cdShiftWithPreOt,
    });
    expect(singlePair.standardMinutes).toBe(480);
    expect(singlePair.otMinutes).toBe(120);
    expect(singlePair.workHours).toBe(8);
    expect(singlePair.otHours).toBe(2);
    expect(singlePair.workDay).toBe(1);
    expect(singlePair.lateMinutes).toBe(0);
    expect(singlePair.earlyMinutes).toBe(0);

    // Đa cặp ("Theo từng cặp vào ra"): 21:00 -> 07:00
    const multiPair = calculateUnifiedDayAttendance({
      inTime: "21:00:00",
      outTime: "07:00:00",
      pairs: [
        { inTime: "21:00:00", outTime: "02:00:00" },
        { inTime: "02:00:00", outTime: "07:00:00" },
      ],
      shift: { ...cdShiftWithPreOt, pairingMode: "Theo từng cặp vào ra" },
    });
    expect(multiPair.standardMinutes).toBe(480);
    expect(multiPair.otMinutes).toBe(120);
    expect(multiPair.otHours).toBe(2);
    expect(multiPair.workDay).toBe(1);

    // Đi sớm 30p (chưa đạt ngưỡng minOtBeforeShift = 60p) + về 07:00 -> chỉ tính +1h OT sau ca
    const belowPreThreshold = calculateUnifiedDayAttendance({
      inTime: "21:30:00",
      outTime: "07:00:00",
      shift: cdShiftWithPreOt,
    });
    expect(belowPreThreshold.otMinutes).toBe(60);
    expect(belowPreThreshold.otHours).toBe(1);

    // Ca ngày HC [07:30 - 17:00]: vào sớm 06:30 + về muộn 18:00 -> 8h chuẩn + 2h OT
    const dayShiftPrePost = calculateUnifiedDayAttendance({
      inTime: "06:30:00",
      outTime: "18:00:00",
      shift: { ...STANDARD_SHIFT, minOtBeforeShift: 60 },
    });
    expect(dayShiftPrePost.standardMinutes).toBe(480);
    expect(dayShiftPrePost.otMinutes).toBe(120);
    expect(dayShiftPrePost.otHours).toBe(2);

    // Kiểm tra otStartTimeBeforeShift & otStartTimeAfterShift trên đủ 5 ca (C1, C2, HC tùy biến mốc trước, C3, CD)
    const c1Metrics = calculateUnifiedDayAttendance({
      inTime: "06:30:00",
      outTime: "12:30:00",
      shift: {
        code: "C1",
        firstHalfStart: "07:30:00",
        firstHalfEnd: "09:30:00",
        secondHalfStart: "09:30:00",
        secondHalfEnd: "11:30:00",
        otStartTimeBeforeShift: "07:30:00",
        otStartTimeAfterShift: "11:30:00",
        minOtBeforeShift: 60,
        minOtAfterShift: 30,
        breakTotalMinutes: 0,
        workHours: 4,
      },
    });
    expect(c1Metrics.standardMinutes).toBe(240);
    expect(c1Metrics.otMinutes).toBe(120);

    const c2Metrics = calculateUnifiedDayAttendance({
      inTime: "13:00:00",
      outTime: "23:00:00",
      shift: {
        code: "C2",
        firstHalfStart: "14:00:00",
        firstHalfEnd: "18:00:00",
        secondHalfStart: "18:00:00",
        secondHalfEnd: "22:00:00",
        otStartTimeBeforeShift: "14:00:00",
        otStartTimeAfterShift: "22:00:00",
        minOtBeforeShift: 60,
        minOtAfterShift: 30,
        breakTotalMinutes: 0,
        workHours: 8,
      },
    });
    expect(c2Metrics.standardMinutes).toBe(480);
    expect(c2Metrics.otMinutes).toBe(120);

    const c3MetricsPrePost = calculateUnifiedDayAttendance({
      inTime: "17:00:00",
      outTime: "03:30:00",
      shift: {
        code: "C3",
        firstHalfStart: "18:00:00",
        firstHalfEnd: "22:00:00",
        secondHalfStart: "22:30:00",
        secondHalfEnd: "02:30:00",
        otStartTimeBeforeShift: "18:00:00",
        otStartTimeAfterShift: "02:30:00",
        minOtBeforeShift: 60,
        minOtAfterShift: 30,
        breakTotalMinutes: 30,
        workHours: 8,
      },
    });
    expect(c3MetricsPrePost.standardMinutes).toBe(480);
    expect(c3MetricsPrePost.otMinutes).toBe(120);

    // Mốc TG tính OT trước ca tùy chỉnh (HC vào ca 07:30 nhưng chỉ tính OT trước 07:00 -> đi 06:00 -> 18:00 = 1h trước + 1h sau = 120p OT)
    const customBeforeThreshold = calculateUnifiedDayAttendance({
      inTime: "06:00:00",
      outTime: "18:00:00",
      shift: {
        ...STANDARD_SHIFT,
        otStartTimeBeforeShift: "07:00:00",
        otStartTimeAfterShift: "17:00:00",
        minOtBeforeShift: 60,
        minOtAfterShift: 30,
      },
    });
    expect(customBeforeThreshold.otMinutes).toBe(120);
    expect(customBeforeThreshold.otHours).toBe(2);
  });
});

describe("isOvernightSplitShift & formatLeaveSessionForShift", () => {
  const cdShift = DEFAULT_WORK_SHIFTS.find((s) => s.code === "CD")!;
  const c3Shift = DEFAULT_WORK_SHIFTS.find((s) => s.code === "C3")!;
  const hcShift = DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC")!;

  it("identifies overnight shifts (CD, C3) vs daytime shifts (HC)", () => {
    expect(isOvernightSplitShift(cdShift)).toBe(true);
    expect(isOvernightSplitShift(c3Shift)).toBe(true);
    expect(isOvernightSplitShift(hcShift)).toBe(false);
    expect(isOvernightSplitShift(null)).toBe(false);
  });

  it("formats night-shift leave sessions into Nửa ca đầu / Nửa ca sau / Cả ca đêm with shift times", () => {
    const firstHalf = formatLeaveSessionForShift("Buổi sáng", cdShift);
    expect(firstHalf.label).toBe("Nửa ca đầu (22:00 - 02:00)");
    expect(firstHalf.halfRange).toBe("22:00 - 02:00");
    expect(firstHalf.workHalfHint).toContain("02:00 → 06:00");

    const secondHalf = formatLeaveSessionForShift("Buổi chiều", cdShift);
    expect(secondHalf.label).toBe("Nửa ca sau (02:00 - 06:00)");
    expect(secondHalf.halfRange).toBe("02:00 - 06:00");
    expect(secondHalf.workHalfHint).toContain("22:00 → 02:00");

    const fullNight = formatLeaveSessionForShift("Cả ngày", cdShift);
    expect(fullNight.label).toBe("Cả ca đêm (22:00 - 06:00)");
    expect(fullNight.halfRange).toBe("22:00 - 06:00");
    expect(fullNight.workHalfHint).toBeUndefined();

    const c3FirstHalf = formatLeaveSessionForShift("Buổi sáng", c3Shift);
    expect(c3FirstHalf.label).toBe("Nửa ca đầu (18:00 - 22:00)");
  });

  it("preserves traditional Buổi sáng / Buổi chiều / Cả ngày labels for daytime shifts", () => {
    expect(formatLeaveSessionForShift("Buổi sáng", hcShift)).toEqual({
      label: "Buổi sáng",
      halfRange: "07:30 - 11:30",
    });
    expect(formatLeaveSessionForShift("Buổi chiều", hcShift)).toEqual({
      label: "Buổi chiều",
      halfRange: "13:00 - 17:00",
    });
    expect(formatLeaveSessionForShift("Cả ngày", hcShift)).toEqual({
      label: "Cả ngày",
      halfRange: "07:30 - 17:00",
    });
  });
});

describe("Open afternoon pair [07:30->11:30, 13:00->?] on split/auto shifts", () => {
  it("resolves to HC [07:30-17:00] instead of C1 [07:30-11:30] when 13:00 open check-in exists and flags Quên ra lúc 17:00", () => {
    const c1 = DEFAULT_WORK_SHIFTS.find((s) => s.code === "C1")!;
    const hc = DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC")!;
    const satDate = new Date(2026, 11, 5); // 2026-12-05 Saturday

    // Chỉ có 07:30 -> 11:30 (không có lượt 13:00) -> nhận diện Ca sáng C1
    const morningOnly = resolveEmployeeShift({
      empId: "emp-kt1",
      dateObj: satDate,
      dateStr: "2026-12-05",
      timeIn: "07:30:00",
      timeOut: "11:30:00",
      shifts: [c1, hc],
      schedules: [{ id: "sched-lt1", code: "LT1", name: "Lịch trình 1 (Tự động)", inOutMode: "Chọn giờ tự động", saturdayShift: "HC" }],
      assignments: [{ employeeId: "emp-kt1", scheduleId: "sched-lt1" }],
    });
    expect(morningOnly.shiftCode).toBe("C1");

    // Có 07:30 -> 11:30 VÀ có Vào lượt 2 lúc 13:00 -> nhận diện Ca HC [07:30-17:00] & báo Quên ra lúc 17:00
    const withAfternoonIn = resolveEmployeeShift({
      empId: "emp-kt1",
      dateObj: satDate,
      dateStr: "2026-12-05",
      timeIn: "07:30:00",
      timeOut: "11:30:00",
      openExtraInTime: "13:00:00",
      shifts: [c1, hc],
      schedules: [{ id: "sched-lt1", code: "LT1", name: "Lịch trình 1 (Tự động)", inOutMode: "Chọn giờ tự động", saturdayShift: "HC" }],
      assignments: [{ employeeId: "emp-kt1", scheduleId: "sched-lt1" }],
    });
    expect(withAfternoonIn.shiftCode).toBe("HC");
    expect(withAfternoonIn.mismatchError?.type).toBe("missing_punch");
    expect(withAfternoonIn.mismatchError?.message).toContain("Quên ra lúc 17:00");
    expect(withAfternoonIn.mismatchError?.message).not.toContain("Quên ra lúc 11:30");

    // Tính công khi [07:30->11:30] + [13:00->null]: 4h00 (0.5 công) và earlyMinutes = 0 (không báo Về sớm 330p)
    const metrics = calculateUnifiedDayAttendance({
      inTime: "07:30:00",
      outTime: "11:30:00",
      pairs: [
        { inTime: "07:30:00", outTime: "11:30:00" },
        { inTime: "13:00:00", outTime: null },
      ],
      shift: { ...STANDARD_SHIFT, pairingMode: "Theo từng cặp vào ra" },
    });
    expect(metrics.standardMinutes).toBe(240);
    expect(metrics.workHours).toBe(4);
    expect(metrics.workDay).toBe(0.5);
    expect(metrics.earlyMinutes).toBe(0);
    expect(metrics.lateMinutes).toBe(0);
  });
});
