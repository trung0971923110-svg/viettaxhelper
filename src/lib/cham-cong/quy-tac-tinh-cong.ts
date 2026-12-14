import Decimal from "decimal.js";
import { shiftVnDateString } from "@/lib/tien-ich/thoi-gian-vn";

export type PairingMode =
  | "Vào đầu - Ra cuối"
  | "Theo từng cặp vào ra"
  | "Lần đầu trong ngày";

export interface ShiftRuleConfig {
  code?: string;
  name?: string;
  pairingMode?: PairingMode | string;
  firstHalfStart?: string;
  firstHalfEnd?: string;
  secondHalfStart?: string;
  secondHalfEnd?: string;
  breakTotalMinutes?: number;
  allowLateMinutes?: number;
  allowEarlyMinutes?: number;
  workHours?: number;
  workCoefficient?: number;
  otStartTimeBeforeShift?: string;
  otStartTimeAfterShift?: string;
  minOtBeforeShift?: number;
  minOtAfterShift?: number;
  singlePunchCounted?: boolean;
  attendanceUnitMinutes?: number;
  otUnitMinutes?: number;
  addBreakToWorkTime?: boolean;
  allowOutNoDeduction?: boolean;
}

export interface UnifiedPunchRecord {
  id: string;
  employee_id?: string | null;
  employee_code?: string | null;
  attendance_code?: string | null;
  employee_name?: string | null;
  date: string;
  time: string;
  machine_status?: string | null;
  source?: string | null;
}

export interface EmployeeMatchTarget {
  id?: string | null;
  employee_code?: string | null;
  attendance_code?: string | null;
  username?: string | null;
}

export interface PairedPunchGroup<T extends UnifiedPunchRecord> {
  pairs: Array<{ inLog: T; outLog?: T }>;
  effectiveIn?: T;
  effectiveOut?: T;
  missedMorningOutLog?: T;
  missedAfternoonOutLog?: T;
  missedMiddayOut?: boolean;
  hasMissingIn: boolean;
  hasMissingOut: boolean;
  isNightShiftCrossDay: boolean;
}

export interface CalculatedAttendanceMetrics {
  standardMinutes: number;
  otMinutes: number;
  totalWorkMinutes: number;
  workHours: number;
  otHours: number;
  workDay: number;
  lateMinutes: number;
  earlyMinutes: number;
  isUnscheduledOt: boolean;
  nightStandardMinutes: number;
  nightOtMinutes: number;
  nightHours: number;
  nightOtHours: number;
}

export function parseTimeStrToMinutes(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(":").map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0])) return null;
  return parts[0] * 60 + (parts[1] || 0);
}

export function parseTimeStrToSeconds(timeStr?: string | null): number | null {
  if (!timeStr) return null;
  const [h = 0, m = 0, s = 0] = timeStr.trim().split(":").map(Number);
  if (Number.isNaN(h)) return null;
  return h * 3600 + m * 60 + s;
}

/**
 * Đối chiếu nhân viên chuẩn xác theo định danh (KHÔNG bao giờ dùng `.includes()` theo tên).
 */
export function doesEmployeeMatchPunch(
  emp: EmployeeMatchTarget,
  punch: {
    employee_id?: string | null;
    employee_code?: string | null;
    attendance_code?: string | null;
    employee_name?: string | null;
  }
): boolean {
  const empId = (emp.id || "").trim();
  const empCode = (emp.employee_code || "").trim().toLowerCase();
  const empAttCode = (emp.attendance_code || "").trim().toLowerCase();
  const pId = (punch.employee_id || "").trim();
  const pCode = (punch.employee_code || "").trim().toLowerCase();
  const pAtt = (punch.attendance_code || "").trim().toLowerCase();

  if (empId && pId && empId === pId) return true;
  if (empCode && pCode && empCode === pCode) return true;
  if (empCode && pId && empCode === pId.toLowerCase()) return true;
  if (empAttCode && pAtt && empAttCode === pAtt) return true;
  if (empAttCode && pCode && empAttCode === pCode) return true;
  return false;
}

/**
 * Kiểm tra cặp (Vào -> Ra) có vắt qua nửa đêm không (bao gồm cả trường hợp
 * 2 lượt quẹt được lưu trên cùng một ngày `date`, VD: Admin điều chỉnh ca đêm 22:00 -> 06:00).
 */
export function isOvernightOutAfterIn(params: {
  inSec: number;
  outSec: number;
  inDate?: string | null;
  outDate?: string | null;
  isNightShiftContext?: boolean;
}): boolean {
  const { inSec, outSec, inDate, outDate, isNightShiftContext } = params;
  if (inDate && outDate && outDate !== inDate) {
    return true;
  }
  if (outSec >= inSec) {
    return false;
  }
  // Ca đêm / ca tối bắt đầu chiều-tối (>= 16:00) và về sáng hôm sau (<= 12:00)
  if (inSec >= 16 * 3600 && outSec <= 12 * 3600) {
    return true;
  }
  // Ca ngày tăng ca xuyên qua nửa đêm (VD: 07:30 -> 01:30 hoặc 02:00 rạng sáng)
  if (inSec >= 6 * 3600 && outSec <= 6 * 3600) {
    return true;
  }
  // Ngữ cảnh ca đêm đã được xác định từ lịch trình / tham số
  if (isNightShiftContext && outSec <= 14 * 3600) {
    return true;
  }
  return false;
}

/**
 * Chuẩn hóa phút qua 24h cho ca tối/ca đêm (ví dụ 22:00 - 06:00).
 */
export function normalizeOvernightMinute(
  mins: number,
  shiftStartMins: number,
  shiftEndMins: number
): number {
  if (shiftEndMins > 24 * 60 && mins < Math.min(12 * 60, shiftStartMins - 120)) {
    return mins + 24 * 60;
  }
  return mins;
}

function resolveValidHalfBoundary(
  rawStr: string | undefined,
  shiftStartMins: number,
  shiftEndMins: number,
  fallbackMins: number
): number {
  const parsed = parseTimeStrToMinutes(rawStr);
  if (parsed === null) return fallbackMins;
  const norm = normalizeOvernightMinute(parsed, shiftStartMins, shiftEndMins);
  // Chặn mốc giả "00:00:00" trên ca ban ngày hoặc mốc nằm ngoài [shiftStartMins, shiftEndMins]
  if (norm < shiftStartMins || norm > shiftEndMins) return fallbackMins;
  return norm;
}

/**
 * Tính số phút nghỉ trưa/giữa ca cần khấu trừ dựa trên giao cắt thực tế với [inM, outM].
 * Tránh lỗi làm nửa buổi sáng (VD: 07:30-11:30 = 240p) bị trừ cứng 60p khiến công bị 0.
 */
export function computeApplicableBreakMinutes(
  inMins: number,
  outMins: number,
  shift: ShiftRuleConfig
): number {
  if (shift.addBreakToWorkTime) return 0;
  const configuredBreak = Math.max(0, shift.breakTotalMinutes ?? 0);
  if (configuredBreak <= 0) return 0;

  const sStart = parseTimeStrToMinutes(shift.firstHalfStart) ?? 7 * 60 + 30;
  const breakStartRaw = parseTimeStrToMinutes(shift.firstHalfEnd);
  const breakEndRaw = parseTimeStrToMinutes(shift.secondHalfStart);

  if (breakStartRaw !== null && breakEndRaw !== null && breakEndRaw > breakStartRaw) {
    let bStart = breakStartRaw;
    let bEnd = breakEndRaw;
    if (bStart < sStart) {
      bStart += 24 * 60;
      bEnd += 24 * 60;
    }
    const overlapStart = Math.max(inMins, bStart);
    const overlapEnd = Math.min(outMins, bEnd);
    const overlap = Math.max(0, overlapEnd - overlapStart);
    if (overlap <= 0) return 0;
    return Math.min(configuredBreak, overlap);
  }

  // Fallback nếu ca không khai báo khung giờ nghỉ cụ thể: chỉ trừ nếu tổng thời gian > 5 tiếng
  return outMins - inMins >= 300 ? configuredBreak : 0;
}

/**
 * Tính số phút giao cắt với khung giờ làm việc ban đêm theo Điều 105 BLLĐ 2019 (22:00 -> 06:00 sáng hôm sau).
 */
export function computeNightWindowMinutes(segStart: number, segEnd: number): number {
  if (segEnd <= segStart) return 0;
  const windows: Array<[number, number]> = [
    [0, 6 * 60],       // 00:00 - 06:00 ngày hiện tại
    [22 * 60, 30 * 60], // 22:00 - 06:00 sáng hôm sau
    [46 * 60, 54 * 60], // Fallback nếu vượt quá 46h
  ];
  let total = 0;
  for (const [wStart, wEnd] of windows) {
    const oStart = Math.max(segStart, wStart);
    const oEnd = Math.min(segEnd, wEnd);
    if (oEnd > oStart) {
      total += oEnd - oStart;
    }
  }
  return total;
}

/**
 * Khử các lần quét trùng liên tiếp quá sát nhau (< minGapSeconds) của CÙNG MỘT NHÂN VIÊN trong cùng ngày.
 */
export function filterRapidDuplicatePunches<T extends UnifiedPunchRecord>(
  sortedPunches: T[],
  minGapSeconds: number = 60
): T[] {
  const result: T[] = [];
  const lastSecByEmpDate = new Map<string, number>();

  for (const p of sortedPunches) {
    const empKey = (p.employee_id || p.employee_code || p.attendance_code || "__single__")
      .trim()
      .toLowerCase();
    const bucketKey = `${empKey}__${p.date}`;
    const sCurr = parseTimeStrToSeconds(p.time) ?? (parseTimeStrToMinutes(p.time) ?? 0) * 60;
    const prevSec = lastSecByEmpDate.get(bucketKey);

    if (prevSec !== undefined && Math.abs(sCurr - prevSec) < minGapSeconds) {
      continue;
    }

    lastSecByEmpDate.set(bucketKey, sCurr);
    result.push(p);
  }
  return result;
}

/**
 * Ghép các lần quẹt trong ngày (và mượn lần "Ra" sáng hôm sau nếu là ca đêm xuyên 24h)
 * hỗ trợ đầy đủ 3 chế độ pairingMode.
 */
/**
 * Suy luận vai trò hợp lý ("Vào" hay "Ra") cho 1 lần chấm công đơn lẻ dựa trên khung giờ ca làm việc.
 * Tránh lỗi khi nhân viên quên chấm công Vào đầu ca và chỉ chấm công Ra cuối ca (hoặc ngược lại).
 */
export function inferSinglePunchRoleByShift(params: {
  punchTime?: string | null;
  shift?: ShiftRuleConfig | null;
  approvedLeaveSession?: string | null;
}): "Vào" | "Ra" {
  const punchMins = parseTimeStrToMinutes(params.punchTime);
  if (punchMins === null) return "Vào";

  const shift = params.shift;
  const firstStart = parseTimeStrToMinutes(shift?.firstHalfStart);
  const firstEnd = parseTimeStrToMinutes(shift?.firstHalfEnd);
  const secondStart = parseTimeStrToMinutes(shift?.secondHalfStart);
  const secondEndRaw = parseTimeStrToMinutes(shift?.secondHalfEnd);

  if (firstStart === null || secondEndRaw === null) {
    return punchMins >= 13 * 60 ? "Ra" : "Vào";
  }

  let shiftStart = firstStart;
  let shiftEnd = secondEndRaw <= firstStart ? secondEndRaw + 24 * 60 : secondEndRaw;

  const session = (params.approvedLeaveSession || "").trim().toLowerCase();
  const isMorningLeave = session.includes("sáng");
  const isAfternoonLeave = !isMorningLeave && session.includes("chiều");

  if (!isMorningLeave && !isAfternoonLeave) {
    const bounds = extractSplitShiftBounds(shift);
    if (bounds) {
      const lunchMid = Math.round((bounds.firstEnd + bounds.secondStart) / 2);
      const adjPunch = normalizeOvernightMinute(punchMins, bounds.firstStart, bounds.shiftEnd);
      if (adjPunch < lunchMid) {
        return adjPunch >= bounds.firstHalfMid ? "Ra" : "Vào";
      }
      // Từ nửa nghỉ trưa đến giữa ca chiều (VD: 12:15 -> 14:59 cho ca HC, gồm 13:00): nhận diện là VÀO LƯỢT 2 (Vào ca chiều)
      return adjPunch < bounds.secondHalfMid ? "Vào" : "Ra";
    }
  }

  if (isMorningLeave && secondStart !== null) {
    shiftStart = secondStart <= firstStart ? secondStart + 24 * 60 : secondStart;
  } else if (isAfternoonLeave && firstEnd !== null) {
    shiftEnd = firstEnd <= firstStart ? firstEnd + 24 * 60 : firstEnd;
  }

  const midpoint = Math.round((shiftStart + shiftEnd) / 2);
  const adjPunch = normalizeOvernightMinute(punchMins, shiftStart, shiftEnd);
  return adjPunch >= midpoint ? "Ra" : "Vào";
}

export type SinglePunchSplitHalf = "afternoon_in" | "morning_out" | null;

/**
 * Phân loại 1 lần chấm công đơn lẻ trên ca tách buổi (VD: HC 07:30-11:30 | 13:00-17:00)
 * khi không có đơn nghỉ nửa buổi đã duyệt khớp tương ứng:
 * - "afternoon_in": vào Lượt 2 (ca chiều 13:00 -> quên chấm về 17:00; sáng nghỉ không lương)
 * - "morning_out": ra cuối nửa đầu (11:30 -> quên chấm vào 07:30; chiều nghỉ không lương)
 */
export function classifySinglePunchHalfOnSplitShift(params: {
  inTime?: string | null;
  outTime?: string | null;
  shift?: ShiftRuleConfig | null;
  approvedLeaveSession?: string | null;
}): {
  kind: SinglePunchSplitHalf;
  firstStart: number;
  firstEnd: number;
  secondStart: number;
  shiftEnd: number;
} | null {
  const bounds = extractSplitShiftBounds(params.shift);
  if (!bounds) return null;

  const hasIn = Boolean(params.inTime);
  const hasOut = Boolean(params.outTime);
  if (hasIn === hasOut) return null; // Chỉ áp dụng khi có đúng 1 lượt quẹt (hoặc Vào hoặc Ra)

  const sess = (params.approvedLeaveSession || "").trim().toLowerCase();
  const isMorningLeave = sess.includes("sáng");
  const isAfternoonLeave = !isMorningLeave && sess.includes("chiều");
  const lunchMid = Math.round((bounds.firstEnd + bounds.secondStart) / 2);

  if (hasIn && !hasOut && !isMorningLeave) {
    const rawIn = parseTimeStrToMinutes(params.inTime);
    if (rawIn === null) return null;
    const normIn = normalizeOvernightMinute(rawIn, bounds.firstStart, bounds.shiftEnd);
    if (normIn >= lunchMid && normIn < bounds.shiftEnd) {
      return {
        kind: "afternoon_in",
        firstStart: bounds.firstStart,
        firstEnd: bounds.firstEnd,
        secondStart: bounds.secondStart,
        shiftEnd: bounds.shiftEnd,
      };
    }
  }

  if (!hasIn && hasOut && !isAfternoonLeave) {
    const rawOut = parseTimeStrToMinutes(params.outTime);
    if (rawOut === null) return null;
    const normOut = normalizeOvernightMinute(rawOut, bounds.firstStart, bounds.shiftEnd);
    if (normOut >= bounds.firstHalfMid && normOut <= lunchMid) {
      return {
        kind: "morning_out",
        firstStart: bounds.firstStart,
        firstEnd: bounds.firstEnd,
        secondStart: bounds.secondStart,
        shiftEnd: bounds.shiftEnd,
      };
    }
  }

  return null;
}

function extractSplitShiftBounds(shift?: ShiftRuleConfig | null) {
  if (!shift) return null;
  const firstStart = parseTimeStrToMinutes(shift.firstHalfStart);
  const firstEndRaw = parseTimeStrToMinutes(shift.firstHalfEnd);
  const secondStartRaw = parseTimeStrToMinutes(shift.secondHalfStart);
  const secondEndRaw = parseTimeStrToMinutes(shift.secondHalfEnd);
  if (firstStart === null || firstEndRaw === null || secondStartRaw === null || secondEndRaw === null) {
    return null;
  }

  const firstEnd = firstEndRaw <= firstStart ? firstEndRaw + 24 * 60 : firstEndRaw;
  const secondStart = secondStartRaw <= firstStart ? secondStartRaw + 24 * 60 : secondStartRaw;
  const shiftEnd = secondEndRaw <= firstStart ? secondEndRaw + 24 * 60 : secondEndRaw;

  // Chỉ áp dụng cho ca có khoảng nghỉ giữa ca hợp lệ (tối đa 3 tiếng, VD 11:30 - 13:00)
  if (
    firstEnd <= firstStart ||
    secondStart <= firstEnd ||
    secondStart - firstEnd > 180 ||
    shiftEnd <= secondStart
  ) {
    return null;
  }

  return {
    firstStart,
    firstEnd,
    secondStart,
    shiftEnd,
    firstHalfMid: Math.round((firstStart + firstEnd) / 2),
    secondHalfMid: Math.round((secondStart + shiftEnd) / 2),
  };
}

/**
 * Phát hiện trường hợp ca tách buổi có nghỉ giữa ca bị quên quẹt Vào sáng:
 * Cả ngày chỉ có đúng 3 lượt quét: [Ra trưa (~giờ nghỉ trưa), Vào chiều (~đầu ca chiều), Ra chiều (~cuối ca)].
 */
function detectMissingMorningInSplitDay<T extends UnifiedPunchRecord>(
  sortedDay: T[],
  shift?: ShiftRuleConfig | null,
  approvedLeaveSession?: string | null
): PairedPunchGroup<T> | null {
  if (sortedDay.length !== 3 || !shift) return null;
  const session = (approvedLeaveSession || "").trim();
  if (session === "Buổi sáng" || session === "Buổi chiều") return null;

  const bounds = extractSplitShiftBounds(shift);
  if (!bounds) return null;
  const { firstStart, firstEnd, secondStart, shiftEnd, firstHalfMid, secondHalfMid } = bounds;

  const m1Raw = parseTimeStrToMinutes(sortedDay[0].time);
  const m2Raw = parseTimeStrToMinutes(sortedDay[1].time);
  const m3Raw = parseTimeStrToMinutes(sortedDay[2].time);
  if (m1Raw === null || m2Raw === null || m3Raw === null) return null;

  const m1 = normalizeOvernightMinute(m1Raw, firstStart, shiftEnd);
  const m2 = normalizeOvernightMinute(m2Raw, firstStart, shiftEnd);
  const m3 = normalizeOvernightMinute(m3Raw, firstStart, shiftEnd);

  // Lượt 1 (~Ra trưa): nằm trong vùng nghỉ trưa / gần cuối ca sáng (từ max(giữa sáng, cuối sáng - 30p) đến đầu chiều - 10p)
  const p1Lower = Math.max(firstHalfMid, firstEnd - 30);
  const p1Upper = secondStart - 10;
  const isP1LunchOut = m1 >= p1Lower && m1 <= p1Upper;

  // Lượt 2 (~Vào chiều): sau lượt 1 ít nhất 15p, nằm quanh đầu ca chiều [cuối sáng + 10p .. đầu chiều + 90p]
  const isP2AfternoonIn =
    m2 - m1 >= 15 &&
    m2 >= firstEnd + 10 &&
    m2 <= secondStart + 90;

  // Lượt 3 (~Ra về): nằm từ giữa ca chiều trở đi và cách lượt 2 >= 60p
  const isP3EveningOut = m3 >= secondHalfMid && m3 - m2 >= 60;

  if (!isP1LunchOut || !isP2AfternoonIn || !isP3EveningOut) {
    return null;
  }

  return {
    pairs: [{ inLog: sortedDay[1], outLog: sortedDay[2] }],
    effectiveIn: sortedDay[1],
    effectiveOut: sortedDay[2],
    missedMorningOutLog: sortedDay[0],
    hasMissingIn: true,
    hasMissingOut: false,
    isNightShiftCrossDay: false,
  };
}

/**
 * Phát hiện trường hợp ca gãy (chế độ "Theo từng cặp vào ra") bị quên quẹt Ra trưa:
 * Cả ngày chỉ có 3 lượt: [Vào sáng (~07:00), Vào chiều (~13:00), Ra chiều (~17:00)].
 * Tránh máy đảo pha gắn nhầm 13:00 là Ra và 17:00 là Vào.
 */
function detectMissingMiddayOutSplitDay<T extends UnifiedPunchRecord>(
  sortedDay: T[],
  shift?: ShiftRuleConfig | null,
  approvedLeaveSession?: string | null
): PairedPunchGroup<T> | null {
  if (sortedDay.length !== 3 || !shift) return null;
  const session = (approvedLeaveSession || "").trim();
  if (session === "Buổi sáng" || session === "Buổi chiều") return null;

  const bounds = extractSplitShiftBounds(shift);
  if (!bounds) return null;
  const { firstStart, firstEnd, secondStart, shiftEnd, firstHalfMid, secondHalfMid } = bounds;

  const m1Raw = parseTimeStrToMinutes(sortedDay[0].time);
  const m2Raw = parseTimeStrToMinutes(sortedDay[1].time);
  const m3Raw = parseTimeStrToMinutes(sortedDay[2].time);
  if (m1Raw === null || m2Raw === null || m3Raw === null) return null;

  const m1 = normalizeOvernightMinute(m1Raw, firstStart, shiftEnd);
  const m2 = normalizeOvernightMinute(m2Raw, firstStart, shiftEnd);
  const m3 = normalizeOvernightMinute(m3Raw, firstStart, shiftEnd);

  // Lượt 1 (~Vào sáng): trước điểm giữa ca sáng & trước giờ nghỉ trưa ít nhất 30p
  const isP1MorningIn = sortedDay[0].machine_status !== "Ra" && m1 < firstHalfMid && m1 <= firstEnd - 30;

  // Lượt 2 (~Vào chiều): nằm quanh đầu ca chiều (sau điểm giữa giờ nghỉ trưa, không nhầm với ra trưa 11:30)
  const p2Lower = Math.max(firstEnd + 15, secondStart - 45);
  const isP2AfternoonIn = m2 - m1 >= 60 && m2 >= p2Lower && m2 <= secondStart + 90;

  // Lượt 3 (~Ra về): từ giữa ca chiều trở đi và cách lượt 2 >= 60p
  const isP3EveningOut = m3 >= secondHalfMid && m3 - m2 >= 60;

  if (!isP1MorningIn || !isP2AfternoonIn || !isP3EveningOut) {
    return null;
  }

  return {
    pairs: [{ inLog: sortedDay[0] }, { inLog: sortedDay[1], outLog: sortedDay[2] }],
    effectiveIn: sortedDay[0],
    effectiveOut: sortedDay[2],
    missedMiddayOut: true,
    hasMissingIn: false,
    hasMissingOut: false,
    isNightShiftCrossDay: false,
  };
}

/**
 * Phát hiện trường hợp ca gãy (chế độ "Theo từng cặp vào ra") bị quên quẹt Vào chiều:
 * Cả ngày chỉ có 3 lượt: [Vào sáng (~07:00), Ra trưa (~11:30), Ra về (~17:00)].
 * Tránh máy gắn nhầm 17:00 là Vào lượt 2 hoặc bỏ sót giờ chiều.
 */
function detectMissingAfternoonInSplitDay<T extends UnifiedPunchRecord>(
  sortedDay: T[],
  shift?: ShiftRuleConfig | null,
  approvedLeaveSession?: string | null
): PairedPunchGroup<T> | null {
  if (sortedDay.length !== 3 || !shift) return null;
  const session = (approvedLeaveSession || "").trim();
  if (session === "Buổi sáng" || session === "Buổi chiều") return null;

  const bounds = extractSplitShiftBounds(shift);
  if (!bounds) return null;
  const { firstStart, firstEnd, secondStart, shiftEnd, firstHalfMid, secondHalfMid } = bounds;

  const m1Raw = parseTimeStrToMinutes(sortedDay[0].time);
  const m2Raw = parseTimeStrToMinutes(sortedDay[1].time);
  const m3Raw = parseTimeStrToMinutes(sortedDay[2].time);
  if (m1Raw === null || m2Raw === null || m3Raw === null) return null;

  const m1 = normalizeOvernightMinute(m1Raw, firstStart, shiftEnd);
  const m2 = normalizeOvernightMinute(m2Raw, firstStart, shiftEnd);
  const m3 = normalizeOvernightMinute(m3Raw, firstStart, shiftEnd);

  // Lượt 1 (~Vào sáng): trước điểm giữa ca sáng & trước giờ nghỉ trưa ít nhất 30p
  const isP1MorningIn = sortedDay[0].machine_status !== "Ra" && m1 < firstHalfMid && m1 <= firstEnd - 30;

  // Lượt 2 (~Ra trưa): nằm trong vùng nghỉ trưa trước mốc đầu ca chiều (< p2Lower của vào chiều)
  const p2LunchLower = Math.max(firstHalfMid, firstEnd - 30);
  const p2LunchUpper = Math.max(firstEnd + 14, secondStart - 46);
  const isP2LunchOut = m2 - m1 >= 30 && m2 >= p2LunchLower && m2 <= p2LunchUpper;

  // Lượt 3 (~Ra về): từ giữa ca chiều trở đi và cách lượt 2 >= 60p
  const isP3EveningOut = m3 >= secondHalfMid && m3 - m2 >= 60;

  if (!isP1MorningIn || !isP2LunchOut || !isP3EveningOut) {
    return null;
  }

  return {
    pairs: [{ inLog: sortedDay[0], outLog: sortedDay[1] }],
    effectiveIn: sortedDay[0],
    effectiveOut: sortedDay[2],
    missedAfternoonOutLog: sortedDay[2],
    hasMissingIn: true,
    hasMissingOut: false,
    isNightShiftCrossDay: false,
  };
}

export function pairPunchesForDay<T extends UnifiedPunchRecord>(
  dayPunches: T[],
  nextDayPunches: T[] = [],
  options?: {
    pairingMode?: PairingMode | string;
    isNightShift?: boolean;
    dedupSameSpotSeconds?: number;
    shift?: ShiftRuleConfig | null;
    nextShift?: ShiftRuleConfig | null;
    approvedLeaveSession?: string | null;
  }
): PairedPunchGroup<T> {
  const mode = options?.pairingMode || "Vào đầu - Ra cuối";
  const dedupGap = options?.dedupSameSpotSeconds ?? 900;

  const sortedDay = filterRapidDuplicatePunches(
    [...dayPunches].sort((a, b) => a.time.localeCompare(b.time)),
    60
  );

  // Phát hiện ca qua đêm / tăng ca xuyên đêm:
  // Hỗ trợ cả ca đêm (C3/CD), chấm công sai ca tối, và tăng ca qua đêm từ ca ngày đến rạng sáng (00:00 - 06:00),
  // kể cả trường hợp lượt rạng sáng hôm sau bị máy/QR gán nhầm trạng thái "Vào" trước giờ vào ca hôm sau.
  let overnightOut: T | undefined;
  let isNightShiftCrossDay = false;
  if (sortedDay.length > 0 && nextDayPunches.length > 0) {
    const hasOutToday = sortedDay.some((l) => l.machine_status === "Ra");
    const firstToday = sortedDay[0];
    const firstTodayMin = parseTimeStrToMinutes(firstToday.time) ?? 0;
    const shiftStartRaw = parseTimeStrToMinutes(options?.shift?.firstHalfStart);
    const shiftEndRaw = parseTimeStrToMinutes(options?.shift?.secondHalfEnd);
    const hasExplicitDayShift =
      shiftStartRaw !== null && shiftEndRaw !== null && shiftEndRaw > shiftStartRaw;

    let hasOpenCheckInToday = !hasOutToday;
    if (mode === "Theo từng cặp vào ra") {
      let pendingOpenIn = false;
      for (const p of sortedDay) {
        if (p.machine_status === "Vào") pendingOpenIn = true;
        else if (p.machine_status === "Ra") pendingOpenIn = false;
        else pendingOpenIn = !pendingOpenIn;
      }
      hasOpenCheckInToday = pendingOpenIn;
    }

    if (hasOpenCheckInToday) {
      const nextSorted = [...nextDayPunches].sort((a, b) => a.time.localeCompare(b.time));
      const candidateOut = nextSorted[0];
      const candMin = parseTimeStrToMinutes(candidateOut.time) ?? 24 * 60;
      const nextShiftStart = parseTimeStrToMinutes(options?.nextShift?.firstHalfStart);
      const isExplicitOrAutoOut =
        candidateOut.machine_status === "Ra" || candidateOut.machine_status === "Tự động";
      const isEarlyMorningWindow = candMin < 6 * 60;
      const isBeforeNextShiftOrHasMore =
        nextShiftStart === null || candMin <= nextShiftStart - 90 || nextSorted.length >= 2;
      const isPreDawnCheckout = isEarlyMorningWindow && isBeforeNextShiftOrHasMore;

      const candidateIsExplicitOut = candidateOut.machine_status === "Ra";
      const singlePunchIsDayCheckout =
        !options?.isNightShift &&
        hasExplicitDayShift &&
        sortedDay.length === 1 &&
        !candidateIsExplicitOut &&
        (firstTodayMin < 20 * 60 || (nextShiftStart !== null && candMin >= nextShiftStart - 60)) &&
        inferSinglePunchRoleByShift({
          punchTime: firstToday.time,
          shift: options?.shift,
          approvedLeaveSession: options?.approvedLeaveSession,
        }) === "Ra";

      const isNightOrLateEntry = Boolean(
        options?.isNightShift ||
          (!hasExplicitDayShift && firstTodayMin >= 17 * 60) ||
          (firstToday.machine_status === "Vào" && firstTodayMin >= 17 * 60)
      );

      // Cho phép mượn lượt Ra sáng D+1 nếu:
      // 1) D+1 có lượt rạng sáng (< 06:00, trước giờ vào ca D+1) trong khi ngày D còn lượt Vào mở (kể cả lỡ gắn nhầm "Vào" hoặc tăng ca xuyên đêm)
      // 2) Ngày D là ca đêm / vào muộn >= 17:00 và sáng D+1 (<= 10:00) có lượt "Ra" / "Tự động" (VD: CD 22:00 - 06:00)
      const canBorrowNightCheckout =
        isPreDawnCheckout ||
        (!singlePunchIsDayCheckout &&
          isNightOrLateEntry &&
          candMin <= 10 * 60 &&
          isExplicitOrAutoOut);

      if (canBorrowNightCheckout) {
        overnightOut = candidateOut;
        isNightShiftCrossDay = true;
      }
    }
  }

  if (sortedDay.length === 0) {
    return {
      pairs: [],
      effectiveIn: undefined,
      effectiveOut: undefined,
      hasMissingIn: false,
      hasMissingOut: false,
      isNightShiftCrossDay: false,
    };
  }

  // Trường hợp chỉ có 1 lần chấm công trong ngày (không ghép ca đêm sang hôm sau):
  // Nhận diện lại theo khung giờ ca làm việc để tránh gắn nhầm lượt Ra cuối ngày thành Vào muộn.
  if (sortedDay.length === 1 && !overnightOut) {
    const onlyPunch = sortedDay[0];
    const leaveSessLower = (options?.approvedLeaveSession || "").trim().toLowerCase();
    const isAfternoonLeaveSession = leaveSessLower.includes("chiều");
    const splitBounds = options?.shift ? extractSplitShiftBounds(options.shift) : null;
    const punchMinRaw = parseTimeStrToMinutes(onlyPunch.time);
    const isAutoAfternoonCheckInWindow = Boolean(
      splitBounds &&
        !isAfternoonLeaveSession &&
        onlyPunch.source !== "manual" &&
        punchMinRaw !== null &&
        (() => {
          const adj = normalizeOvernightMinute(punchMinRaw, splitBounds.firstStart, splitBounds.shiftEnd);
          const lunchMid = Math.round((splitBounds.firstEnd + splitBounds.secondStart) / 2);
          return adj >= lunchMid && adj < splitBounds.secondHalfMid;
        })()
    );
    const isExplicitOut = onlyPunch.machine_status === "Ra" && !isAutoAfternoonCheckInWindow;
    const inferredRole = isExplicitOut
      ? "Ra"
      : options?.shift
      ? inferSinglePunchRoleByShift({
          punchTime: onlyPunch.time,
          shift: options.shift,
          approvedLeaveSession: options.approvedLeaveSession,
        })
      : "Vào";

    if (inferredRole === "Ra") {
      return {
        pairs: [],
        effectiveIn: undefined,
        effectiveOut: onlyPunch,
        hasMissingIn: true,
        hasMissingOut: false,
        isNightShiftCrossDay: false,
      };
    }

    return {
      pairs: [{ inLog: onlyPunch }],
      effectiveIn: onlyPunch,
      effectiveOut: undefined,
      hasMissingIn: false,
      hasMissingOut: true,
      isNightShiftCrossDay: false,
    };
  }

  // Trường hợp quên quẹt Vào đầu ca sáng nhưng có đủ 3 lượt [Ra trưa, Vào chiều, Ra chiều]
  if (!overnightOut && sortedDay.length === 3 && options?.shift) {
    const splitMissingIn = detectMissingMorningInSplitDay(
      sortedDay,
      options.shift,
      options.approvedLeaveSession
    );
    if (splitMissingIn) {
      return splitMissingIn;
    }

    if (mode === "Theo từng cặp vào ra") {
      const splitMissingMiddayOut = detectMissingMiddayOutSplitDay(
        sortedDay,
        options.shift,
        options.approvedLeaveSession
      );
      if (splitMissingMiddayOut) {
        return splitMissingMiddayOut;
      }

      const splitMissingAfternoonIn = detectMissingAfternoonInSplitDay(
        sortedDay,
        options.shift,
        options.approvedLeaveSession
      );
      if (splitMissingAfternoonIn) {
        return splitMissingAfternoonIn;
      }
    }
  }

  // CHẾ ĐỘ 2: THEO TỪNG CẶP VÀO RA (hỗ trợ multi-punch / ca gãy trong ngày)
  if (mode === "Theo từng cặp vào ra") {
    let working = [...sortedDay];
    if (!overnightOut && working.length >= 2) {
      // Nếu cùng ngày có lượt "Ra" sáng/rạng sáng (<= 12:00) đứng trước lượt "Vào" chiều-tối (>= 16:00)
      // (VD: Admin lưu 22:00 Vào và 06:00 Ra cùng date), xoay các lượt Ra buổi sáng xuống sau để ghép đúng Vào -> Ra qua đêm.
      const firstEveningInIdx = working.findIndex((p) => {
        const sec = parseTimeStrToSeconds(p.time) ?? 0;
        return p.machine_status !== "Ra" && sec >= 16 * 3600;
      });
      const hasEarlierMorningIn = working.some((p, idx) => {
        if (firstEveningInIdx < 0 || idx >= firstEveningInIdx) return false;
        const sec = parseTimeStrToSeconds(p.time) ?? 0;
        return p.machine_status === "Vào" || (p.machine_status !== "Ra" && sec < 12 * 3600);
      });
      if (firstEveningInIdx > 0 && !hasEarlierMorningIn) {
        const leadingMorningOuts = working
          .slice(0, firstEveningInIdx)
          .filter((p) => (parseTimeStrToSeconds(p.time) ?? 0) <= 12 * 3600);
        if (leadingMorningOuts.length === firstEveningInIdx) {
          working = [...working.slice(firstEveningInIdx), ...leadingMorningOuts];
        }
      }
    }
    if (overnightOut) working.push(overnightOut);

    const pairs: Array<{ inLog: T; outLog?: T }> = [];
    let pendingIn: T | null = null;
    let hasMissingIn = false;
    let firstOrphanOutBeforePair: T | undefined;
    const isNightShiftHint = Boolean(options?.isNightShift);

    for (const punch of working) {
      const isOvernightOutPunch = Boolean(overnightOut && punch.id === overnightOut.id);
      const status = isOvernightOutPunch ? "Ra" : punch.machine_status || "Tự động";
      if (status === "Vào") {
        if (pendingIn) {
          pairs.push({ inLog: pendingIn });
        }
        pendingIn = punch;
      } else if (status === "Ra") {
        if (pendingIn) {
          const sIn = parseTimeStrToSeconds(pendingIn.time) ?? 0;
          const sOut = parseTimeStrToSeconds(punch.time) ?? 0;
          const adjOut = isOvernightOutAfterIn({
            inSec: sIn,
            outSec: sOut,
            inDate: pendingIn.date,
            outDate: punch.date,
            isNightShiftContext: isNightShiftHint,
          })
            ? sOut + 86400
            : sOut;
          if (adjOut - sIn >= 60) {
            pairs.push({ inLog: pendingIn, outLog: punch });
            pendingIn = null;
          }
        } else {
          hasMissingIn = true;
          if (!firstOrphanOutBeforePair && pairs.length === 0) {
            firstOrphanOutBeforePair = punch;
          }
        }
      } else {
        // Tự động: chẵn là Vào, lẻ là Ra
        if (!pendingIn) {
          pendingIn = punch;
        } else {
          const sIn = parseTimeStrToSeconds(pendingIn.time) ?? 0;
          const sOut = parseTimeStrToSeconds(punch.time) ?? 0;
          const adjOut = isOvernightOutAfterIn({
            inSec: sIn,
            outSec: sOut,
            inDate: pendingIn.date,
            outDate: punch.date,
            isNightShiftContext: isNightShiftHint,
          })
            ? sOut + 86400
            : sOut;
          if (adjOut - sIn >= 60) {
            pairs.push({ inLog: pendingIn, outLog: punch });
            pendingIn = null;
          }
        }
      }
    }
    if (pendingIn) {
      pairs.push({ inLog: pendingIn });
    }

    const firstPair = pairs[0];
    const lastPairedOut = [...pairs].reverse().find((p) => p.outLog)?.outLog;
    const effectiveIn = firstPair?.inLog;
    const effectiveOut = lastPairedOut;

    return {
      pairs,
      effectiveIn,
      effectiveOut,
      missedMorningOutLog:
        firstOrphanOutBeforePair && effectiveIn ? firstOrphanOutBeforePair : undefined,
      hasMissingIn,
      hasMissingOut: Boolean(pendingIn) && !effectiveOut,
      isNightShiftCrossDay,
    };
  }

  // CHẾ ĐỘ 3: LẦN ĐẦU TRONG NGÀY (chỉ lấy Vào đầu + Ra đầu hợp lệ cách >= dedupGap)
  if (mode === "Lần đầu trong ngày") {
    const isNightShiftHint = Boolean(options?.isNightShift);
    const inLogs = sortedDay.filter((l) => l.machine_status === "Vào");
    const eveningAutoIn =
      inLogs.length === 0 &&
      sortedDay.every((l) => l.machine_status !== "Ra") &&
      sortedDay.find((l) => (parseTimeStrToSeconds(l.time) ?? 0) >= 16 * 3600);
    const firstIn =
      inLogs.length > 0
        ? inLogs[0]
        : eveningAutoIn &&
          sortedDay.some(
            (l) => l.id !== eveningAutoIn.id && (parseTimeStrToSeconds(l.time) ?? 0) <= 12 * 3600
          )
        ? eveningAutoIn
        : sortedDay[0].machine_status !== "Ra"
        ? sortedDay[0]
        : undefined;
    const allOutPool = overnightOut ? [...sortedDay, overnightOut] : sortedDay;
    const explicitOutLogs = allOutPool.filter(
      (l) => l.machine_status === "Ra" || (overnightOut && l.id === overnightOut.id)
    );
    const outLogs =
      explicitOutLogs.length > 0
        ? explicitOutLogs
        : allOutPool.filter((l) => firstIn && l.id !== firstIn.id);

    if (!firstIn) {
      const onlyOut = outLogs[0] || sortedDay[0];
      return {
        pairs: [],
        effectiveIn: undefined,
        effectiveOut: onlyOut,
        hasMissingIn: true,
        hasMissingOut: false,
        isNightShiftCrossDay,
      };
    }

    const sIn = parseTimeStrToSeconds(firstIn.time) ?? 0;
    const firstValidOut = outLogs.find((o) => {
      if (o.id === firstIn.id) return false;
      const sOut = parseTimeStrToSeconds(o.time) ?? 0;
      const adj = isOvernightOutAfterIn({
        inSec: sIn,
        outSec: sOut,
        inDate: firstIn.date,
        outDate: o.date,
        isNightShiftContext: isNightShiftHint,
      })
        ? sOut + 86400
        : sOut;
      return adj - sIn >= dedupGap;
    }) || (allOutPool.length >= 2 && allOutPool[1].id !== firstIn.id && Math.abs((parseTimeStrToSeconds(allOutPool[1].time) ?? 0) - sIn) >= dedupGap ? allOutPool[1] : undefined);

    return {
      pairs: [{ inLog: firstIn, outLog: firstValidOut }],
      effectiveIn: firstIn,
      effectiveOut: firstValidOut,
      hasMissingIn: false,
      hasMissingOut: !firstValidOut,
      isNightShiftCrossDay: Boolean(overnightOut && firstValidOut?.id === overnightOut.id),
    };
  }

  // CHẾ ĐỘ 1 (MẶC ĐỊNH): VÀO ĐẦU - RA CUỐI
  const isNightShiftHint = Boolean(options?.isNightShift);
  const inLogs = sortedDay.filter((l) => l.machine_status === "Vào");
  const outLogs = sortedDay.filter((l) => l.machine_status === "Ra");

  // Nếu chỉ có punch "Ra" mà không có punch "Vào" nào (do nhập sai hoặc ca đêm ngày trước rớt sang)
  if (inLogs.length === 0 && outLogs.length === sortedDay.length && !overnightOut) {
    return {
      pairs: [],
      effectiveIn: undefined,
      effectiveOut: outLogs[outLogs.length - 1],
      hasMissingIn: true,
      hasMissingOut: false,
      isNightShiftCrossDay: false,
    };
  }

  const eveningAutoIn =
    inLogs.length === 0 &&
    outLogs.length === 0 &&
    sortedDay.find((l) => (parseTimeStrToSeconds(l.time) ?? 0) >= 16 * 3600);
  const morningAutoOut =
    eveningAutoIn &&
    sortedDay.find((l) => l.id !== eveningAutoIn.id && (parseTimeStrToSeconds(l.time) ?? 0) <= 12 * 3600);

  const firstIn = inLogs.length > 0 ? inLogs[0] : (morningAutoOut ? eveningAutoIn! : sortedDay[0]);
  let lastOut: T | undefined = overnightOut
    ? overnightOut
    : outLogs.length > 0
    ? outLogs[outLogs.length - 1]
    : morningAutoOut
    ? morningAutoOut
    : undefined;

  if (!lastOut && sortedDay.length > 1) {
    const candidate = sortedDay[sortedDay.length - 1];
    if (candidate.id !== firstIn.id) {
      lastOut = candidate;
    }
  }

  if (lastOut && lastOut.id !== firstIn.id) {
    const sIn = parseTimeStrToSeconds(firstIn.time) ?? 0;
    const sOut = parseTimeStrToSeconds(lastOut.time) ?? 0;
    const adjOut = isOvernightOutAfterIn({
      inSec: sIn,
      outSec: sOut,
      inDate: firstIn.date,
      outDate: lastOut.date,
      isNightShiftContext: isNightShiftHint,
    })
      ? sOut + 86400
      : sOut;
    if (adjOut - sIn < dedupGap) {
      lastOut = undefined;
    }
  } else if (lastOut?.id === firstIn.id) {
    lastOut = undefined;
  }

  if (
    !lastOut &&
    !overnightOut &&
    options?.shift &&
    sortedDay.every(
      (p) =>
        p.machine_status === "Ra" ||
        inferSinglePunchRoleByShift({
          punchTime: p.time,
          shift: options.shift,
          approvedLeaveSession: options.approvedLeaveSession,
        }) === "Ra"
    )
  ) {
    const onlyOut = sortedDay[sortedDay.length - 1];
    return {
      pairs: [],
      effectiveIn: undefined,
      effectiveOut: onlyOut,
      hasMissingIn: true,
      hasMissingOut: false,
      isNightShiftCrossDay: false,
    };
  }

  return {
    pairs: [{ inLog: firstIn, outLog: lastOut }],
    effectiveIn: firstIn,
    effectiveOut: lastOut,
    hasMissingIn: false,
    hasMissingOut: !lastOut,
    isNightShiftCrossDay: Boolean(overnightOut && lastOut?.id === overnightOut.id),
  };
}

/**
 * Thuật toán tính công, đi muộn, về sớm, OT hợp nhất giữa Frontend & Backend.
 */
export function calculateUnifiedDayAttendance(params: {
  inTime?: string | null;
  outTime?: string | null;
  pairs?: Array<{ inTime: string; outTime?: string | null }>;
  shift: ShiftRuleConfig;
  isDayOff?: boolean;
  isHoliday?: boolean;
  enableUnscheduledOt?: boolean;
  missedMorningOutTime?: string | null;
  missedAfternoonOutTime?: string | null;
  missedMiddayOut?: boolean;
  approvedLeave?: {
    workWeight: number; // 0.5 hoặc 1.0
    isPaidLeave: boolean;
    session?: "Cả ngày" | "Buổi sáng" | "Buổi chiều" | string | null;
  } | null;
}): CalculatedAttendanceMetrics {
  const { shift, isDayOff = false, isHoliday = false, approvedLeave = null } = params;
  const shiftStartMins = parseTimeStrToMinutes(shift.firstHalfStart) ?? 7 * 60 + 30;
  let shiftEndMins = parseTimeStrToMinutes(shift.secondHalfEnd) ?? 17 * 60;
  if (shiftEndMins <= shiftStartMins) {
    shiftEndMins += 24 * 60;
  }

  // Tinh chỉnh mốc giờ bắt đầu và kết thúc khi có đơn nghỉ nửa buổi
  const isMorningLeave = Boolean(
    approvedLeave &&
      (approvedLeave.session === "Buổi sáng" ||
        approvedLeave.session?.toLowerCase().includes("sáng") ||
        (approvedLeave.workWeight === 0.5 && !approvedLeave.session?.toLowerCase().includes("chiều")))
  );
  const isAfternoonLeave = Boolean(
    approvedLeave &&
      (approvedLeave.session === "Buổi chiều" ||
        approvedLeave.session?.toLowerCase().includes("chiều"))
  );

  const normalizeValidMidpoint = (rawStr: string | undefined, fallbackMin: number): number => {
    const parsed = parseTimeStrToMinutes(rawStr);
    if (parsed === null) return fallbackMin;
    const norm = normalizeOvernightMinute(parsed, shiftStartMins, shiftEndMins);
    return norm >= shiftStartMins && norm <= shiftEndMins ? norm : fallbackMin;
  };
  const fallbackMid = Math.round((shiftStartMins + shiftEndMins) / 2);

  const effectiveShiftStartMins = isMorningLeave
    ? normalizeValidMidpoint(shift.secondHalfStart, fallbackMid)
    : shiftStartMins;

  const effectiveShiftEndMins = isAfternoonLeave
    ? normalizeValidMidpoint(shift.firstHalfEnd, fallbackMid)
    : shiftEndMins;

  const allowLateMins = shift.allowLateMinutes ?? 5;
  const allowEarlyMins = shift.allowEarlyMinutes ?? 5;
  const targetHours = shift.workHours || 8.0;
  const targetMinutes = targetHours * 60;
  const baseWorkCoeff = isHoliday
    ? Math.max(shift.workCoefficient || 1.0, 3.0)
    : isDayOff
    ? Math.max(shift.workCoefficient || 1.0, 2.0)
    : shift.workCoefficient || 1.0;

  let otBeforeStartMins = parseTimeStrToMinutes(shift.otStartTimeBeforeShift) ?? shiftStartMins;
  if (otBeforeStartMins > shiftStartMins && otBeforeStartMins >= 12 * 60 && shiftStartMins < 12 * 60) {
    otBeforeStartMins -= 24 * 60;
  }
  let otStartMins = parseTimeStrToMinutes(shift.otStartTimeAfterShift) ?? shiftEndMins;
  if (shiftEndMins > 24 * 60 && otStartMins < shiftStartMins) {
    otStartMins += 24 * 60;
  }
  const minOtBeforeShift = shift.minOtBeforeShift ?? 60;
  const minOtAfterShift = shift.minOtAfterShift ?? 30;
  const computeSegmentMinutes = (segStart: number, segEnd: number): number => {
    if (segEnd <= segStart) return 0;
    const segBreak = computeApplicableBreakMinutes(segStart, segEnd, shift);
    return Math.max(0, segEnd - segStart - segBreak);
  };
  const computeSegmentNightMinutes = (segStart: number, segEnd: number): number => {
    if (segEnd <= segStart) return 0;
    const gross = segEnd - segStart;
    const net = computeSegmentMinutes(segStart, segEnd);
    const rawNight = computeNightWindowMinutes(segStart, segEnd);
    if (rawNight <= 0 || net <= 0 || gross <= 0) return 0;
    if (net >= gross) return rawNight;
    return Math.min(net, Math.round((rawNight * net) / gross));
  };

  const validCompletePairs = (params.pairs || []).filter((p) => Boolean(p.inTime && p.outTime));
  const hasMultiPairs = validCompletePairs.length > 1;

  const inMOrigin = parseTimeStrToMinutes(params.inTime);
  const outMOrigin = parseTimeStrToMinutes(params.outTime);

  // Không có punch nào trong ngày
  if (!hasMultiPairs && inMOrigin === null && outMOrigin === null) {
    if (approvedLeave && approvedLeave.isPaidLeave) {
      const lw = Math.min(1, Math.max(0, approvedLeave.workWeight));
      return {
        standardMinutes: Math.round(targetMinutes * lw),
        otMinutes: 0,
        totalWorkMinutes: Math.round(targetMinutes * lw),
        workHours: new Decimal(targetHours).times(lw).toDecimalPlaces(1).toNumber(),
        otHours: 0,
        workDay: new Decimal(lw).times(shift.workCoefficient || 1.0).toDecimalPlaces(2).toNumber(),
        lateMinutes: 0,
        earlyMinutes: 0,
        isUnscheduledOt: false,
        nightStandardMinutes: 0,
        nightOtMinutes: 0,
        nightHours: 0,
        nightOtHours: 0,
      };
    }
    if (isHoliday && !isDayOff) {
      return {
        standardMinutes: Math.round(targetMinutes),
        otMinutes: 0,
        totalWorkMinutes: Math.round(targetMinutes),
        workHours: targetHours,
        otHours: 0,
        workDay: shift.workCoefficient || 1.0,
        lateMinutes: 0,
        earlyMinutes: 0,
        isUnscheduledOt: false,
        nightStandardMinutes: 0,
        nightOtMinutes: 0,
        nightHours: 0,
        nightOtHours: 0,
      };
    }
    return {
      standardMinutes: 0,
      otMinutes: 0,
      totalWorkMinutes: 0,
      workHours: 0,
      otHours: 0,
      workDay: 0,
      lateMinutes: 0,
      earlyMinutes: 0,
      isUnscheduledOt: false,
      nightStandardMinutes: 0,
      nightOtMinutes: 0,
      nightHours: 0,
      nightOtHours: 0,
    };
  }

  // Trường hợp chỉ có 1 lượt quét (chỉ có Vào hoặc chỉ có Ra)
  if (!hasMultiPairs && (inMOrigin === null || outMOrigin === null)) {
    const rawSingleOrigin = inMOrigin ?? outMOrigin;
    const nightShiftEndBase = shiftEndMins > 24 * 60 ? shiftEndMins - 24 * 60 : shiftEndMins;
    const isDaytimeSingleOnNightShift =
      !isDayOff &&
      !isHoliday &&
      shiftEndMins > 24 * 60 &&
      rawSingleOrigin !== null &&
      rawSingleOrigin >= nightShiftEndBase &&
      rawSingleOrigin <= shiftStartMins - 150;

    const singleIn =
      inMOrigin !== null
        ? isDaytimeSingleOnNightShift
          ? inMOrigin
          : normalizeOvernightMinute(inMOrigin, shiftStartMins, shiftEndMins)
        : null;
    const singleOut =
      outMOrigin !== null
        ? isDaytimeSingleOnNightShift
          ? outMOrigin
          : normalizeOvernightMinute(outMOrigin, shiftStartMins, shiftEndMins)
        : null;
    const splitSingle = classifySinglePunchHalfOnSplitShift({
      inTime: params.inTime,
      outTime: params.outTime,
      shift,
      approvedLeaveSession: approvedLeave?.session,
    });

    const isOutOfShiftSinglePunch =
      !isDayOff &&
      !isHoliday &&
      !splitSingle &&
      (isDaytimeSingleOnNightShift ||
        (singleOut !== null && singleIn === null && singleOut <= effectiveShiftStartMins - 150) ||
        (singleIn !== null && singleOut === null && singleIn >= effectiveShiftEndMins + 150));

    let lateMinutes = 0;
    let earlyMinutes = 0;
    if (!isDayOff && !isHoliday && !isOutOfShiftSinglePunch) {
      if (singleIn !== null) {
        const refStart = splitSingle?.kind === "afternoon_in" ? splitSingle.secondStart : effectiveShiftStartMins;
        if (singleIn > refStart + allowLateMins) {
          lateMinutes = Math.max(0, singleIn - refStart);
        }
      }
      if (!shift.allowOutNoDeduction && singleOut !== null) {
        const refEnd = splitSingle?.kind === "morning_out" ? splitSingle.firstEnd : effectiveShiftEndMins;
        if (singleOut < refEnd - allowEarlyMins) {
          earlyMinutes = Math.max(0, refEnd - singleOut);
        }
      }
    }

    const halfMinutes = Math.round(targetMinutes / 2);
    let baseWorkDay = !isOutOfShiftSinglePunch && shift.singlePunchCounted ? 0.5 * baseWorkCoeff : 0;
    let standardMinutes =
      !isOutOfShiftSinglePunch && shift.singlePunchCounted
        ? Math.max(0, halfMinutes - (splitSingle?.kind === "afternoon_in" ? lateMinutes : splitSingle?.kind === "morning_out" ? earlyMinutes : 0))
        : 0;

    // Liên kết trực tiếp đơn nghỉ nửa ngày (Sáng/Chiều) với khung giờ ca:
    // - Nghỉ phép có lương Buổi chiều + có Vào sáng nhưng thiếu Ra trưa -> chốt Ra theo mốc kết thúc ca sáng (firstHalfEnd)
    // - Nghỉ phép có lương Buổi sáng + có Ra chiều nhưng thiếu Vào trưa -> chốt Vào theo mốc bắt đầu ca chiều (secondHalfStart)
    if (approvedLeave && approvedLeave.isPaidLeave) {
      const halfTarget = targetMinutes * 0.5;
      if (!isOutOfShiftSinglePunch && isAfternoonLeave && singleIn !== null && singleOut === null && singleIn < effectiveShiftEndMins) {
        const attUnitSingle = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
        let workedMorning = Math.max(0, effectiveShiftEndMins - singleIn);
        if (attUnitSingle > 0 && workedMorning > 0) {
          workedMorning = Math.floor(workedMorning / attUnitSingle) * attUnitSingle;
        }
        const morningDay = workedMorning >= halfTarget * 0.85 ? 0.5 * baseWorkCoeff : workedMorning >= halfTarget * 0.4 ? 0.25 * baseWorkCoeff : 0;
        const morningStd = workedMorning >= halfTarget * 0.85 ? Math.round(halfTarget) : workedMorning;
        baseWorkDay = Math.min(1 * baseWorkCoeff, morningDay + approvedLeave.workWeight);
        standardMinutes = Math.min(targetMinutes, morningStd + Math.round(targetMinutes * approvedLeave.workWeight));
      } else if (!isOutOfShiftSinglePunch && isMorningLeave && singleOut !== null && singleIn === null && singleOut > effectiveShiftStartMins) {
        const attUnitSingle = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
        let workedAfternoon = Math.max(0, Math.min(singleOut, effectiveShiftEndMins) - effectiveShiftStartMins);
        if (attUnitSingle > 0 && workedAfternoon > 0) {
          workedAfternoon = Math.floor(workedAfternoon / attUnitSingle) * attUnitSingle;
        }
        const afternoonDay = workedAfternoon >= halfTarget * 0.85 ? 0.5 * baseWorkCoeff : workedAfternoon >= halfTarget * 0.4 ? 0.25 * baseWorkCoeff : 0;
        const afternoonStd = workedAfternoon >= halfTarget * 0.85 ? Math.round(halfTarget) : workedAfternoon;
        baseWorkDay = Math.min(1 * baseWorkCoeff, afternoonDay + approvedLeave.workWeight);
        standardMinutes = Math.min(targetMinutes, afternoonStd + Math.round(targetMinutes * approvedLeave.workWeight));
      } else {
        baseWorkDay = Math.min(1 * baseWorkCoeff, baseWorkDay + approvedLeave.workWeight);
        standardMinutes = Math.min(targetMinutes, standardMinutes + Math.round(targetMinutes * approvedLeave.workWeight));
      }
    }

    const shiftNightSpan = computeNightWindowMinutes(effectiveShiftStartMins, effectiveShiftEndMins);
    const singleNightStandardMinutes =
      standardMinutes > 0 && shiftNightSpan > 0
        ? Math.min(
            standardMinutes,
            Math.round((standardMinutes * shiftNightSpan) / Math.max(1, targetMinutes))
          )
        : 0;

    return {
      standardMinutes,
      otMinutes: 0,
      totalWorkMinutes: standardMinutes,
      workHours: new Decimal(standardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      otHours: 0,
      workDay: new Decimal(baseWorkDay).toDecimalPlaces(2).toNumber(),
      lateMinutes,
      earlyMinutes,
      isUnscheduledOt: false,
      nightStandardMinutes: singleNightStandardMinutes,
      nightOtMinutes: 0,
      nightHours: new Decimal(singleNightStandardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      nightOtHours: 0,
    };
  }

  // Trường hợp quên quẹt Vào sáng (ví dụ quên vào lúc 07:30) nhưng có đủ [Ra trưa] + [Vào chiều -> Ra chiều]
  if (!hasMultiPairs && params.missedMorningOutTime && inMOrigin !== null && outMOrigin !== null) {
    const inM = normalizeOvernightMinute(inMOrigin, shiftStartMins, shiftEndMins);
    let outM = normalizeOvernightMinute(outMOrigin, shiftStartMins, shiftEndMins);
    if (outM < inM) outM += 24 * 60;

    const splitBounds = extractSplitShiftBounds(shift);
    const secondHalfStartM = splitBounds
      ? splitBounds.secondStart
      : resolveValidHalfBoundary(shift.secondHalfStart, shiftStartMins, shiftEndMins, effectiveShiftStartMins);
    const pairBreak = computeApplicableBreakMinutes(inM, outM, shift);
    const rawElapsed = Math.max(0, outM - inM - pairBreak);

    let lateMinutes = 0;
    let earlyMinutes = 0;
    let otMinutes = 0;
    if (!isDayOff && !isHoliday) {
      if (inM > secondHalfStartM + allowLateMins) {
        lateMinutes = inM - secondHalfStartM;
      }
      if (!shift.allowOutNoDeduction && outM < effectiveShiftEndMins - allowEarlyMins) {
        earlyMinutes = effectiveShiftEndMins - outM;
      }
    }
    if (outM >= otStartMins + minOtAfterShift) {
      otMinutes = outM - otStartMins;
    }

    let afternoonStd = Math.max(0, rawElapsed - otMinutes);
    const attUnitSplit = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
    if (attUnitSplit > 0 && afternoonStd > 0) {
      afternoonStd = Math.floor(afternoonStd / attUnitSplit) * attUnitSplit;
    }
    const otUnitSplit = shift.otUnitMinutes && shift.otUnitMinutes > 1 ? shift.otUnitMinutes : 0;
    if (otUnitSplit > 0 && otMinutes > 0) {
      otMinutes = Math.floor(otMinutes / otUnitSplit) * otUnitSplit;
    }

    // Quên quẹt vào đầu ca sáng (07:30) không đủ cặp Vào-Ra sáng => chỉ tính 0.5 công buổi chiều (trừ khi có đơn phép sáng có lương được duyệt)
    const hasPaidMorningLeave = Boolean(isMorningLeave && approvedLeave?.isPaidLeave);
    const morningStd = hasPaidMorningLeave ? Math.round(targetMinutes / 2) : 0;
    const morningDay = hasPaidMorningLeave ? 0.5 * baseWorkCoeff : 0;
    const afternoonDay =
      afternoonStd >= targetMinutes * 0.4
        ? 0.5 * baseWorkCoeff
        : afternoonStd >= targetMinutes * 0.2
        ? 0.25 * baseWorkCoeff
        : 0;

    const standardMinutes = morningStd + afternoonStd;
    const totalWorkMinutes = standardMinutes + otMinutes;
    const baseWorkDay = Math.min(1.0 * baseWorkCoeff, morningDay + afternoonDay);
    const nightOtMinutes =
      otMinutes > 0 && outM >= otStartMins + minOtAfterShift
        ? Math.min(otMinutes, computeSegmentNightMinutes(otStartMins, outM))
        : 0;
    const nightStandardMinutes = Math.min(
      afternoonStd,
      Math.max(0, computeSegmentNightMinutes(inM, outM) - nightOtMinutes)
    );

    return {
      standardMinutes,
      otMinutes,
      totalWorkMinutes,
      workHours: new Decimal(standardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      otHours: new Decimal(otMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      workDay: new Decimal(baseWorkDay).toDecimalPlaces(2).toNumber(),
      lateMinutes,
      earlyMinutes,
      isUnscheduledOt: false,
      nightStandardMinutes,
      nightOtMinutes,
      nightHours: new Decimal(nightStandardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      nightOtHours: new Decimal(nightOtMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
    };
  }

  // Trường hợp chế độ xen kẽ bị quên quẹt Ra trưa: [Vào sáng (thiếu Ra trưa)] + [Vào chiều -> Ra chiều]
  const isMissedMiddayOutSplit = Boolean(
    !hasMultiPairs &&
      (params.missedMiddayOut ||
        (params.pairs?.length === 2 &&
          params.pairs[0].inTime &&
          !params.pairs[0].outTime &&
          params.pairs[1].inTime &&
          params.pairs[1].outTime))
  );
  if (isMissedMiddayOutSplit && validCompletePairs.length === 1 && inMOrigin !== null) {
    const afternoonPair = validCompletePairs[0];
    const in1M = normalizeOvernightMinute(inMOrigin, shiftStartMins, shiftEndMins);
    const in2Raw = parseTimeStrToMinutes(afternoonPair.inTime) ?? inMOrigin;
    const out2Raw = parseTimeStrToMinutes(afternoonPair.outTime) ?? outMOrigin ?? in2Raw;
    const in2M = normalizeOvernightMinute(in2Raw, shiftStartMins, shiftEndMins);
    let out2M = normalizeOvernightMinute(out2Raw, shiftStartMins, shiftEndMins);
    if (out2M < in2M) out2M += 24 * 60;

    const secondHalfStartM = resolveValidHalfBoundary(
      shift.secondHalfStart,
      shiftStartMins,
      shiftEndMins,
      Math.round((shiftStartMins + shiftEndMins) / 2)
    );
    const pairBreak = computeApplicableBreakMinutes(in2M, out2M, shift);
    const rawAfternoon = Math.max(0, out2M - in2M - pairBreak);

    let lateMinutes = 0;
    let earlyMinutes = 0;
    let otMinutes = 0;
    if (!isDayOff && !isHoliday) {
      if (in1M > effectiveShiftStartMins + allowLateMins) {
        lateMinutes += in1M - effectiveShiftStartMins;
      }
      if (in2M > secondHalfStartM + allowLateMins) {
        lateMinutes += in2M - secondHalfStartM;
      }
      if (!shift.allowOutNoDeduction && out2M < effectiveShiftEndMins - allowEarlyMins) {
        earlyMinutes = effectiveShiftEndMins - out2M;
      }
    }
    if (out2M >= otStartMins + minOtAfterShift) {
      otMinutes = out2M - otStartMins;
    }

    let afternoonStd = Math.max(0, rawAfternoon - otMinutes);
    const attUnitSplit = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
    if (attUnitSplit > 0 && afternoonStd > 0) {
      afternoonStd = Math.floor(afternoonStd / attUnitSplit) * attUnitSplit;
    }
    const otUnitSplit = shift.otUnitMinutes && shift.otUnitMinutes > 1 ? shift.otUnitMinutes : 0;
    if (otUnitSplit > 0 && otMinutes > 0) {
      otMinutes = Math.floor(otMinutes / otUnitSplit) * otUnitSplit;
    }

    const morningLateDeduct = in1M > effectiveShiftStartMins + allowLateMins ? in1M - effectiveShiftStartMins : 0;
    const morningStd = shift.singlePunchCounted ? Math.max(0, Math.round(targetMinutes / 2) - morningLateDeduct) : 0;
    const morningDay =
      shift.singlePunchCounted && morningStd >= targetMinutes * 0.25 ? 0.5 * baseWorkCoeff : 0;
    const afternoonDay =
      afternoonStd >= targetMinutes * 0.4
        ? 0.5 * baseWorkCoeff
        : afternoonStd >= targetMinutes * 0.2
        ? 0.25 * baseWorkCoeff
        : 0;

    const standardMinutes = morningStd + afternoonStd;
    const totalWorkMinutes = standardMinutes + otMinutes;
    const baseWorkDay = Math.min(1.0 * baseWorkCoeff, morningDay + afternoonDay);
    const nightOtMinutes =
      otMinutes > 0 && out2M >= otStartMins + minOtAfterShift
        ? Math.min(otMinutes, computeSegmentNightMinutes(otStartMins, out2M))
        : 0;
    const nightStandardMinutes = Math.min(
      afternoonStd,
      Math.max(0, computeSegmentNightMinutes(in2M, out2M) - nightOtMinutes)
    );

    return {
      standardMinutes,
      otMinutes,
      totalWorkMinutes,
      workHours: new Decimal(standardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      otHours: new Decimal(otMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      workDay: new Decimal(baseWorkDay).toDecimalPlaces(2).toNumber(),
      lateMinutes,
      earlyMinutes,
      isUnscheduledOt: false,
      nightStandardMinutes,
      nightOtMinutes,
      nightHours: new Decimal(nightStandardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      nightOtHours: new Decimal(nightOtMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
    };
  }

  // Trường hợp chế độ xen kẽ bị quên quẹt Vào chiều: [Vào sáng -> Ra trưa] + [(thiếu Vào chiều) -> Ra về]
  const missedAfternoonOutM = parseTimeStrToMinutes(params.missedAfternoonOutTime);
  if (!hasMultiPairs && missedAfternoonOutM !== null && validCompletePairs.length === 1) {
    const morningPair = validCompletePairs[0];
    const in1Raw = parseTimeStrToMinutes(morningPair.inTime) ?? inMOrigin ?? shiftStartMins;
    const out1Raw = parseTimeStrToMinutes(morningPair.outTime) ?? in1Raw;
    const in1M = normalizeOvernightMinute(in1Raw, shiftStartMins, shiftEndMins);
    let out1M = normalizeOvernightMinute(out1Raw, shiftStartMins, shiftEndMins);
    if (out1M < in1M) out1M += 24 * 60;

    let out2M = normalizeOvernightMinute(missedAfternoonOutM, shiftStartMins, shiftEndMins);
    if (out2M < out1M) out2M += 24 * 60;

    const firstHalfEndM = resolveValidHalfBoundary(
      shift.firstHalfEnd,
      shiftStartMins,
      shiftEndMins,
      Math.round((shiftStartMins + shiftEndMins) / 2)
    );
    const pairBreak = computeApplicableBreakMinutes(in1M, out1M, shift);
    const rawMorning = Math.max(0, out1M - in1M - pairBreak);

    let lateMinutes = 0;
    let earlyMinutes = 0;
    let otMinutes = 0;
    if (!isDayOff && !isHoliday) {
      if (in1M > effectiveShiftStartMins + allowLateMins) {
        lateMinutes = in1M - effectiveShiftStartMins;
      }
      if (!shift.allowOutNoDeduction && out1M < firstHalfEndM - allowEarlyMins) {
        earlyMinutes += firstHalfEndM - out1M;
      }
      if (!shift.allowOutNoDeduction && out2M < effectiveShiftEndMins - allowEarlyMins) {
        earlyMinutes += effectiveShiftEndMins - out2M;
      }
    }
    if (out2M >= otStartMins + minOtAfterShift) {
      otMinutes = out2M - otStartMins;
    }

    let morningStd = rawMorning;
    const attUnitSplit = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
    if (attUnitSplit > 0 && morningStd > 0) {
      morningStd = Math.floor(morningStd / attUnitSplit) * attUnitSplit;
    }
    const otUnitSplit = shift.otUnitMinutes && shift.otUnitMinutes > 1 ? shift.otUnitMinutes : 0;
    if (otUnitSplit > 0 && otMinutes > 0) {
      otMinutes = Math.floor(otMinutes / otUnitSplit) * otUnitSplit;
    }

    const afternoonEarlyDeduct =
      !shift.allowOutNoDeduction && out2M < effectiveShiftEndMins - allowEarlyMins
        ? effectiveShiftEndMins - out2M
        : 0;
    const afternoonStd = shift.singlePunchCounted
      ? Math.max(0, Math.round(targetMinutes / 2) - afternoonEarlyDeduct)
      : 0;
    const morningDay =
      morningStd >= targetMinutes * 0.4
        ? 0.5 * baseWorkCoeff
        : morningStd >= targetMinutes * 0.2
        ? 0.25 * baseWorkCoeff
        : 0;
    const afternoonDay =
      shift.singlePunchCounted && afternoonStd >= targetMinutes * 0.25 ? 0.5 * baseWorkCoeff : 0;

    const standardMinutes = morningStd + afternoonStd;
    const totalWorkMinutes = standardMinutes + otMinutes;
    const baseWorkDay = Math.min(1.0 * baseWorkCoeff, morningDay + afternoonDay);
    const nightOtMinutes =
      otMinutes > 0 && out2M >= otStartMins + minOtAfterShift
        ? Math.min(otMinutes, computeSegmentNightMinutes(otStartMins, out2M))
        : 0;
    const nightStandardMinutes = Math.min(
      morningStd,
      Math.max(0, computeSegmentNightMinutes(in1M, out1M))
    );

    return {
      standardMinutes,
      otMinutes,
      totalWorkMinutes,
      workHours: new Decimal(standardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      otHours: new Decimal(otMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      workDay: new Decimal(baseWorkDay).toDecimalPlaces(2).toNumber(),
      lateMinutes,
      earlyMinutes,
      isUnscheduledOt: false,
      nightStandardMinutes,
      nightOtMinutes,
      nightHours: new Decimal(nightStandardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
      nightOtHours: new Decimal(nightOtMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
    };
  }

  // Trường hợp có đủ Vào & Ra (hoặc nhiều cặp Vào-Ra trong chế độ "Theo từng cặp vào ra")
  let standardMinutes = 0;
  let otMinutes = 0;
  let nightStandardMinutes = 0;
  let nightOtMinutes = 0;
  let lateMinutes = 0;
  let earlyMinutes = 0;
  let isUnscheduledOt = false;

  if (hasMultiPairs) {
    const enableUnscheduledOt = params.enableUnscheduledOt !== false;
    const nightShiftEndBase = shiftEndMins > 24 * 60 ? shiftEndMins - 24 * 60 : shiftEndMins;
    const allPairsDaytimeWhileNightShift =
      enableUnscheduledOt &&
      shiftEndMins > 24 * 60 &&
      validCompletePairs.every((p) => {
        const i = parseTimeStrToMinutes(p.inTime) ?? 0;
        const o = parseTimeStrToMinutes(p.outTime) ?? 0;
        return i >= nightShiftEndBase && o >= i && o <= shiftStartMins - 150;
      });

    if (allPairsDaytimeWhileNightShift) {
      let accumulatedOtMins = 0;
      let accumulatedNightOtMins = 0;
      validCompletePairs.forEach((pair) => {
        const pIn = parseTimeStrToMinutes(pair.inTime) ?? 0;
        const pOut = parseTimeStrToMinutes(pair.outTime) ?? 0;
        accumulatedOtMins += computeSegmentMinutes(pIn, pOut);
        accumulatedNightOtMins += computeSegmentNightMinutes(pIn, pOut);
      });
      isUnscheduledOt = true;
      otMinutes = accumulatedOtMins;
      nightOtMinutes = Math.min(otMinutes, accumulatedNightOtMins);
      standardMinutes = 0;
      nightStandardMinutes = 0;
    } else {
      let accumulatedMins = 0;
      let accumulatedNightMins = 0;
      let rawBeforeOtFromPairs = 0;
      let rawBeforeNightOtFromPairs = 0;
      let rawAfterOtFromPairs = 0;
      let rawAfterNightOtFromPairs = 0;
      validCompletePairs.forEach((pair, idx) => {
        const pInRaw = parseTimeStrToMinutes(pair.inTime) ?? 0;
        const pOutRaw = parseTimeStrToMinutes(pair.outTime) ?? 0;
        const pIn = normalizeOvernightMinute(pInRaw, shiftStartMins, shiftEndMins);
        let pOut = normalizeOvernightMinute(pOutRaw, shiftStartMins, shiftEndMins);
        if (pOut < pIn) pOut += 24 * 60;

        accumulatedMins += computeSegmentMinutes(pIn, pOut);
        accumulatedNightMins += computeSegmentNightMinutes(pIn, pOut);

        if (idx === 0 && !isDayOff && !isHoliday && pIn > effectiveShiftStartMins + allowLateMins) {
          lateMinutes = pIn - effectiveShiftStartMins;
        }
        if (idx === validCompletePairs.length - 1) {
          if (!isDayOff && !isHoliday && !shift.allowOutNoDeduction && pOut < effectiveShiftEndMins - allowEarlyMins) {
            earlyMinutes = effectiveShiftEndMins - pOut;
          }
        }
        // Tính chính xác thời gian làm thêm trước ca (trước mốc otBeforeStartMins) và sau ca (sau mốc otStartMins)
        const bEnd = Math.min(pOut, otBeforeStartMins);
        const aStart = Math.max(pIn, otStartMins);
        rawBeforeOtFromPairs += computeSegmentMinutes(pIn, bEnd);
        rawBeforeNightOtFromPairs += computeSegmentNightMinutes(pIn, bEnd);
        rawAfterOtFromPairs += computeSegmentMinutes(aStart, pOut);
        rawAfterNightOtFromPairs += computeSegmentNightMinutes(aStart, pOut);
      });
      const beforeOt = rawBeforeOtFromPairs >= minOtBeforeShift ? rawBeforeOtFromPairs : 0;
      const beforeNightOt = rawBeforeOtFromPairs >= minOtBeforeShift ? rawBeforeNightOtFromPairs : 0;
      const afterOt = rawAfterOtFromPairs >= minOtAfterShift ? rawAfterOtFromPairs : 0;
      const afterNightOt = rawAfterOtFromPairs >= minOtAfterShift ? rawAfterNightOtFromPairs : 0;
      otMinutes = beforeOt + afterOt;
      nightOtMinutes = Math.min(otMinutes, beforeNightOt + afterNightOt);
      standardMinutes = Math.max(0, accumulatedMins - otMinutes);
      nightStandardMinutes = Math.min(standardMinutes, Math.max(0, accumulatedNightMins - nightOtMinutes));
    }
  } else {
    const enableUnscheduledOt = params.enableUnscheduledOt !== false;
    const nightShiftEndBase = shiftEndMins > 24 * 60 ? shiftEndMins - 24 * 60 : shiftEndMins;
    const isDaytimeOnNightShift =
      enableUnscheduledOt &&
      shiftEndMins > 24 * 60 &&
      inMOrigin !== null &&
      outMOrigin !== null &&
      inMOrigin >= nightShiftEndBase &&
      outMOrigin >= inMOrigin &&
      outMOrigin <= shiftStartMins - 150;

    const inM = isDaytimeOnNightShift
      ? (inMOrigin as number)
      : normalizeOvernightMinute(inMOrigin as number, shiftStartMins, shiftEndMins);
    let outM = isDaytimeOnNightShift
      ? (outMOrigin as number)
      : normalizeOvernightMinute(outMOrigin as number, shiftStartMins, shiftEndMins);
    if (outM < inM) outM += 24 * 60;

    isUnscheduledOt =
      enableUnscheduledOt &&
      (inM >= shiftEndMins + 150 || outM <= shiftStartMins - 150);

    if (isUnscheduledOt) {
      otMinutes = computeSegmentMinutes(inM, outM);
      nightOtMinutes = Math.min(otMinutes, computeSegmentNightMinutes(inM, outM));
      standardMinutes = 0;
      nightStandardMinutes = 0;
    } else {
      const rawElapsed = computeSegmentMinutes(inM, outM);
      const rawNightElapsed = computeSegmentNightMinutes(inM, outM);

      const openTrailingPair = (params.pairs || []).find((p, idx) => idx > 0 && Boolean(p.inTime) && !p.outTime);
      const splitBoundsTrailing = openTrailingPair ? extractSplitShiftBounds(shift) : null;

      if (!isDayOff && !isHoliday) {
        if (inM > effectiveShiftStartMins + allowLateMins) {
          lateMinutes = inM - effectiveShiftStartMins;
        }
        if (openTrailingPair && splitBoundsTrailing && outM <= splitBoundsTrailing.secondStart) {
          if (!shift.allowOutNoDeduction && outM < splitBoundsTrailing.firstEnd - allowEarlyMins) {
            earlyMinutes = splitBoundsTrailing.firstEnd - outM;
          }
          const trailingInRaw = parseTimeStrToMinutes(openTrailingPair.inTime);
          if (trailingInRaw !== null) {
            const trailingInM = normalizeOvernightMinute(trailingInRaw, shiftStartMins, shiftEndMins);
            if (trailingInM > splitBoundsTrailing.secondStart + allowLateMins) {
              lateMinutes += trailingInM - splitBoundsTrailing.secondStart;
            }
          }
        } else if (!shift.allowOutNoDeduction && outM < effectiveShiftEndMins - allowEarlyMins) {
          earlyMinutes = effectiveShiftEndMins - outM;
        }
      }

      // Tính làm thêm trước ca (>= minOtBeforeShift) và sau ca (>= minOtAfterShift) để không gộp nhầm vào giờ chuẩn
      const bEnd = Math.min(outM, otBeforeStartMins);
      const aStart = Math.max(inM, otStartMins);
      const rawBeforeOt = computeSegmentMinutes(inM, bEnd);
      const rawBeforeNightOt = computeSegmentNightMinutes(inM, bEnd);
      const rawAfterOt = computeSegmentMinutes(aStart, outM);
      const rawAfterNightOt = computeSegmentNightMinutes(aStart, outM);
      const beforeOt = rawBeforeOt >= minOtBeforeShift ? rawBeforeOt : 0;
      const beforeNightOt = rawBeforeOt >= minOtBeforeShift ? rawBeforeNightOt : 0;
      const afterOt = rawAfterOt >= minOtAfterShift ? rawAfterOt : 0;
      const afterNightOt = rawAfterOt >= minOtAfterShift ? rawAfterNightOt : 0;
      otMinutes = beforeOt + afterOt;
      nightOtMinutes = Math.min(otMinutes, beforeNightOt + afterNightOt);
      standardMinutes = Math.max(0, rawElapsed - otMinutes);
      nightStandardMinutes = Math.min(standardMinutes, Math.max(0, rawNightElapsed - nightOtMinutes));
    }
  }

  // Làm tròn block nếu ca cấu hình
  const attUnit = shift.attendanceUnitMinutes && shift.attendanceUnitMinutes > 1 ? shift.attendanceUnitMinutes : 0;
  if (attUnit > 0 && standardMinutes > 0) {
    standardMinutes = Math.floor(standardMinutes / attUnit) * attUnit;
    nightStandardMinutes = Math.min(standardMinutes, nightStandardMinutes);
  }
  const otUnit = shift.otUnitMinutes && shift.otUnitMinutes > 1 ? shift.otUnitMinutes : 0;
  if (otUnit > 0 && otMinutes > 0) {
    otMinutes = Math.floor(otMinutes / otUnit) * otUnit;
    nightOtMinutes = Math.min(otMinutes, nightOtMinutes);
  }

  let baseWorkDay = 0;
  if (standardMinutes >= targetMinutes * 0.85) {
    baseWorkDay = 1.0 * baseWorkCoeff;
  } else if (standardMinutes >= targetMinutes * 0.4) {
    baseWorkDay = 0.5 * baseWorkCoeff;
  } else if (shift.singlePunchCounted && standardMinutes >= targetMinutes * 0.2) {
    baseWorkDay = 0.5 * baseWorkCoeff;
  }

  // Cộng hưởng nếu nhân viên xin nghỉ phép có lương nửa buổi và đi làm nửa buổi còn lại
  if (approvedLeave && approvedLeave.isPaidLeave) {
    baseWorkDay = Math.min(1.0 * baseWorkCoeff, baseWorkDay + approvedLeave.workWeight);
    standardMinutes = Math.min(targetMinutes, standardMinutes + Math.round(targetMinutes * approvedLeave.workWeight));
  }

  const totalWorkMinutes = standardMinutes + otMinutes;
  const workHours = new Decimal(standardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber();
  const otHours = new Decimal(otMinutes).dividedBy(60).toDecimalPlaces(1).toNumber();

  return {
    standardMinutes,
    otMinutes,
    totalWorkMinutes,
    workHours,
    otHours,
    workDay: new Decimal(baseWorkDay).toDecimalPlaces(2).toNumber(),
    lateMinutes,
    earlyMinutes,
    isUnscheduledOt,
    nightStandardMinutes,
    nightOtMinutes,
    nightHours: new Decimal(nightStandardMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
    nightOtHours: new Decimal(nightOtMinutes).dividedBy(60).toDecimalPlaces(1).toNumber(),
  };
}

/**
 * Xử lý chống Excel Formula Injection (`=`, `+`, `-`, `@`, `\t`, `\r` ở đầu chuỗi).
 */
export function sanitizeExcelCell(val: unknown): string | number {
  if (typeof val === "number") return Number.isFinite(val) ? val : 0;
  const str = String(val ?? "");
  if (!str) return "";
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Helper ghép punch theo ngày có hỗ trợ ca đêm mượn lượt "Ra" sáng ngày kế tiếp.
 */
export function groupEmployeePunchesByDayWithOvernight<T extends UnifiedPunchRecord>(
  employeePunches: T[],
  options?: {
    pairingMode?: PairingMode | string;
    nightShiftDates?: Set<string>;
    shiftByDate?: Map<string, ShiftRuleConfig>;
    approvedLeaveSessionByDate?: Map<string, string | null>;
  }
): Map<string, PairedPunchGroup<T>> {
  const byDate = new Map<string, T[]>();
  for (const p of employeePunches) {
    const arr = byDate.get(p.date) || [];
    arr.push(p);
    byDate.set(p.date, arr);
  }

  const allDates = Array.from(byDate.keys()).sort();
  const consumedAsOvernightOut = new Set<string>();
  const pairedByDate = new Map<string, PairedPunchGroup<T>>();

  for (const dateStr of allDates) {
    const rawToday = (byDate.get(dateStr) || []).filter((p) => !consumedAsOvernightOut.has(p.id));
    if (rawToday.length === 0) continue;

    const nextDateStr = shiftVnDateString(dateStr, 1);
    const nextDayPunches = byDate.get(nextDateStr) || [];

    const dayShift = options?.shiftByDate?.get(dateStr);
    const nextShift = options?.shiftByDate?.get(nextDateStr);
    const paired = pairPunchesForDay(rawToday, nextDayPunches, {
      pairingMode: dayShift?.pairingMode || options?.pairingMode,
      isNightShift: options?.nightShiftDates?.has(dateStr),
      shift: dayShift,
      nextShift,
      approvedLeaveSession: options?.approvedLeaveSessionByDate?.get(dateStr),
    });

    if (paired.isNightShiftCrossDay && paired.effectiveOut) {
      consumedAsOvernightOut.add(paired.effectiveOut.id);
    }

    pairedByDate.set(dateStr, paired);
  }

  return pairedByDate;
}
