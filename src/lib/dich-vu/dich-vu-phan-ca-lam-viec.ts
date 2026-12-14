// src/lib/services/shift-resolver-service.ts
// Thuật toán nhận diện ca làm việc thông minh (Smart Shift Auto-Detection)
// Tương thích chuẩn hệ thống Wise Eye / TAS-ERP
import Decimal from "decimal.js";

export interface SupplementalShiftConfig {
  id: string;
  employeeId: string;
  employeeCode?: string;
  employeeName?: string;
  date: string;
  startTime: string;
  endTime: string;
  shiftCode?: string;
  shiftName?: string;
  note?: string;
}

export interface ShiftInfo {
  id: string;
  code: string;
  name: string;
  category?: "WORK" | "LEAVE";
  shiftType?: string;
  firstHalfStart: string; // "06:00:00"
  firstHalfEnd: string;   // "10:00:00"
  secondHalfStart: string;// "10:00:00"
  secondHalfEnd: string;  // "14:00:00"
  detectStart?: string;   // "04:00:00"
  detectEnd?: string;     // "15:00:00"
  breakTotalMinutes?: number;
  allowLateMinutes?: number;
  allowEarlyMinutes?: number;
  workHours?: number;
  workCoefficient?: number;
  workType?: string;
  otStartTimeBeforeShift?: string;
  otStartTimeAfterShift?: string;
  minOtBeforeShift?: number;
  minOtAfterShift?: number;
  singlePunchCounted?: boolean;
  pairingMode?: string;
}

// Danh sách ca chuẩn mặc định

export interface ScheduleShiftRow {
  id?: string;
  sun?: string;
  mon?: string;
  tue?: string;
  wed?: string;
  thu?: string;
  fri?: string;
  sat?: string;
  [key: string]: string | undefined;
}

export interface ScheduleInfo {
  id: string;
  code: string;
  name: string;
  inOutMode?: string;
  shifts?: ScheduleShiftRow[];
  mondayShift?: string;
  tuesdayShift?: string;
  wednesdayShift?: string;
  thursdayShift?: string;
  fridayShift?: string;
  saturdayShift?: string;
  sundayShift?: string;
}

export interface AssignmentInfo {
  employeeId: string;
  scheduleId: string;
  scheduleName?: string;
  employeeCode?: string;
  employeeName?: string;
}

export const DEFAULT_WORK_SHIFTS: ShiftInfo[] = [
  {
    id: "shift-c1",
    code: "C1",
    name: "Ca sáng",
    category: "WORK",
    shiftType: "Ca sáng",
    firstHalfStart: "06:00:00",
    firstHalfEnd: "10:00:00",
    secondHalfStart: "10:00:00",
    secondHalfEnd: "14:00:00",
    detectStart: "04:00:00",
    detectEnd: "15:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    breakTotalMinutes: 0,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: "06:00:00",
    otStartTimeAfterShift: "14:00:00",
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: true,
  },
  {
    id: "shift-hc",
    code: "HC",
    name: "Hành chính",
    category: "WORK",
    shiftType: "Hành chính",
    firstHalfStart: "07:30:00",
    firstHalfEnd: "11:30:00",
    secondHalfStart: "13:00:00",
    secondHalfEnd: "17:00:00",
    detectStart: "06:00:00",
    detectEnd: "22:00:00",
    allowLateMinutes: 15,
    allowEarlyMinutes: 15,
    breakTotalMinutes: 90,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: "07:30:00",
    otStartTimeAfterShift: "17:00:00",
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: false,
  },
  {
    id: "shift-c2",
    code: "C2",
    name: "Ca chiều",
    category: "WORK",
    shiftType: "Ca chiều",
    firstHalfStart: "14:00:00",
    firstHalfEnd: "18:00:00",
    secondHalfStart: "18:00:00",
    secondHalfEnd: "22:00:00",
    detectStart: "12:00:00",
    detectEnd: "23:59:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    breakTotalMinutes: 0,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: "14:00:00",
    otStartTimeAfterShift: "22:00:00",
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: true,
  },
  {
    id: "shift-c3",
    code: "C3",
    name: "Ca tối",
    category: "WORK",
    shiftType: "Ca tối",
    firstHalfStart: "18:00:00",
    firstHalfEnd: "22:00:00",
    secondHalfStart: "22:30:00",
    secondHalfEnd: "02:30:00",
    detectStart: "16:00:00",
    detectEnd: "04:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    breakTotalMinutes: 30,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: "18:00:00",
    otStartTimeAfterShift: "02:30:00",
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: true,
  },
  {
    id: "shift-cd",
    code: "CD",
    name: "Ca đêm",
    category: "WORK",
    shiftType: "Ca đêm",
    firstHalfStart: "22:00:00",
    firstHalfEnd: "02:00:00",
    secondHalfStart: "02:00:00",
    secondHalfEnd: "06:00:00",
    detectStart: "20:00:00",
    detectEnd: "08:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    breakTotalMinutes: 0,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: "22:00:00",
    otStartTimeAfterShift: "06:00:00",
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: true,
  },
];

export function parseTimeToMinutes(t?: string | null): number | null {
  if (!t) return null;
  const parts = t.trim().split(":").map(Number);
  if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
  return parts[0] * 60 + parts[1];
}

function formatMinutesAsTime(mins: number): string {
  const norm = ((mins % (24 * 60)) + 24 * 60) % (24 * 60);
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`;
}

function formatDateObjToKey(dateObj: Date): string {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Kiểm tra một mốc thời gian (HH:mm hoặc HH:mm:ss) có nằm trong khung giờ Ca bổ sung
 * đã tùy chỉnh trước hay không (bao gồm biên độ +-60 phút hỗ trợ vào sớm/ra trễ nhẹ và ca qua đêm).
 */
export function isTimeWithinSupplementalWindow(
  timeStr?: string | null,
  startTime?: string | null,
  endTime?: string | null,
  bufferMinutes: number = 60
): boolean {
  const tM0 = parseTimeToMinutes(timeStr);
  const sM = parseTimeToMinutes(startTime);
  const eM0 = parseTimeToMinutes(endTime);
  if (tM0 === null || sM === null || eM0 === null) return false;

  const isOvernight = eM0 <= sM;
  const eM = isOvernight ? eM0 + 24 * 60 : eM0;
  let tM = tM0;
  if (isOvernight && tM < sM - bufferMinutes) {
    tM += 24 * 60;
  }
  return tM >= sM - bufferMinutes && tM <= eM + bufferMinutes;
}

/**
 * Tạo ShiftInfo động từ cấu hình Ca bổ sung cho nhân viên.
 */
export function buildSupplementalShiftInfo(override: SupplementalShiftConfig): ShiftInfo {
  const norm = (t: string, fallback: string) => {
    const tr = (t || fallback).trim();
    return tr.length === 5 ? `${tr}:00` : tr;
  };
  const startStr = norm(override.startTime, "08:00:00");
  const endStr = norm(override.endTime, "17:00:00");
  const sM = parseTimeToMinutes(startStr) ?? 8 * 60;
  let eM = parseTimeToMinutes(endStr) ?? 17 * 60;
  if (eM <= sM) eM += 24 * 60;

  const durationMins = Math.max(30, eM - sM);
  const midStr = formatMinutesAsTime(Math.round((sM + eM) / 2));
  const workHours = new Decimal(durationMins).dividedBy(60).toDecimalPlaces(2).toNumber();

  return {
    id: override.id || `shift-cbs-${override.date}`,
    code: override.shiftCode || "CBS",
    name: override.shiftName || "Ca bổ sung",
    category: "WORK",
    shiftType: "Ca bổ sung",
    firstHalfStart: startStr,
    firstHalfEnd: midStr,
    secondHalfStart: midStr,
    secondHalfEnd: endStr,
    detectStart: formatMinutesAsTime(sM - 60),
    detectEnd: formatMinutesAsTime(eM + 60),
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    breakTotalMinutes: 0,
    workHours,
    workCoefficient: 1.0,
    otStartTimeBeforeShift: startStr,
    otStartTimeAfterShift: endStr,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    singlePunchCounted: true,
    pairingMode: "Vào đầu - Ra cuối",
  };
}

export interface HalfDayLeaveContext {
  session?: string | null;
  workWeight?: number | null;
  isPaidLeave?: boolean | null;
}

export function isOvernightSplitShift(shift?: {
  code?: string | null;
  firstHalfStart?: string | null;
  secondHalfEnd?: string | null;
} | null): boolean {
  if (!shift) return false;
  const s1 = parseTimeToMinutes(shift.firstHalfStart);
  const e2 = parseTimeToMinutes(shift.secondHalfEnd);
  return Boolean((s1 !== null && e2 !== null && e2 <= s1) || shift.code === "CD" || shift.code === "C3");
}

/**
 * Định dạng nhãn buổi nghỉ thân thiện theo ca làm việc (đặc biệt ca đêm CD / ca tối C3 qua nửa đêm):
 * - Giữ nguyên giá trị lưu trữ DB ("Cả ngày" / "Buổi sáng" / "Buổi chiều") để tương thích ngược,
 *   nhưng hiển thị rõ "Nửa ca đầu (22:00 - 02:00)" / "Nửa ca sau (02:00 - 06:00)" / "Cả ca đêm (22:00 - 06:00)".
 */
export function formatLeaveSessionForShift(
  session?: string | null,
  shift?: {
    code?: string | null;
    firstHalfStart?: string | null;
    firstHalfEnd?: string | null;
    secondHalfStart?: string | null;
    secondHalfEnd?: string | null;
  } | null
): {
  label: string;
  halfRange: string;
  workHalfHint?: string;
} {
  const raw = (session || "Cả ngày").trim();
  if (!shift || !isOvernightSplitShift(shift)) {
    return {
      label: raw,
      halfRange:
        raw === "Buổi sáng"
          ? `${(shift?.firstHalfStart || "07:30").slice(0, 5)} - ${(shift?.firstHalfEnd || "11:30").slice(0, 5)}`
          : raw === "Buổi chiều"
          ? `${(shift?.secondHalfStart || "13:00").slice(0, 5)} - ${(shift?.secondHalfEnd || "17:00").slice(0, 5)}`
          : `${(shift?.firstHalfStart || "07:30").slice(0, 5)} - ${(shift?.secondHalfEnd || "17:00").slice(0, 5)}`,
    };
  }
  const s1 = (shift.firstHalfStart || "22:00").slice(0, 5);
  const e1 = (shift.firstHalfEnd || "02:00").slice(0, 5);
  const s2 = (shift.secondHalfStart || "02:00").slice(0, 5);
  const e2 = (shift.secondHalfEnd || "06:00").slice(0, 5);
  if (raw === "Buổi sáng" || raw.toLowerCase().includes("sáng")) {
    return {
      label: `Nửa ca đầu (${s1} - ${e1})`,
      halfRange: `${s1} - ${e1}`,
      workHalfHint: `Làm nửa ca sau (${s2} → ${e2})`,
    };
  }
  if (raw === "Buổi chiều" || raw.toLowerCase().includes("chiều")) {
    return {
      label: `Nửa ca sau (${s2} - ${e2})`,
      halfRange: `${s2} - ${e2}`,
      workHalfHint: `Làm nửa ca đầu (${s1} → ${e1})`,
    };
  }
  return {
    label: `Cả ca đêm (${s1} - ${e2})`,
    halfRange: `${s1} - ${e2}`,
  };
}

function getEffectiveShiftWindowForLeave(
  shift: ShiftInfo,
  approvedLeaveSession?: string | null
): {
  fullStart: number;
  fullEnd: number;
  effStart: number;
  effEnd: number;
  e1Norm: number | null;
  s2Norm: number | null;
  hasValidTwoHalves: boolean;
  isHalfDayLeave: boolean;
} {
  const s1 = parseTimeToMinutes(shift.firstHalfStart) ?? 480;
  let s2End = parseTimeToMinutes(shift.secondHalfEnd) ?? 1020;
  if (s2End <= s1) s2End += 24 * 60;
  const isNight = s2End > 24 * 60;

  const normalizeMid = (raw?: string | null): number | null => {
    const parsed = parseTimeToMinutes(raw);
    if (parsed === null) return null;
    let val = parsed;
    if (isNight && val < s1 - 120) val += 24 * 60;
    return val >= s1 && val <= s2End ? val : null;
  };

  const e1Norm = normalizeMid(shift.firstHalfEnd);
  const s2Norm = normalizeMid(shift.secondHalfStart);
  const hasValidTwoHalves =
    e1Norm !== null &&
    s2Norm !== null &&
    e1Norm > s1 &&
    s2Norm < s2End &&
    e1Norm <= s2Norm;

  const sess = (approvedLeaveSession || "").toLowerCase();
  const isMorningLeave = sess.includes("sáng");
  const isAfternoonLeave = !isMorningLeave && sess.includes("chiều");
  const isHalfDayLeave = isMorningLeave || isAfternoonLeave;

  if (isMorningLeave && hasValidTwoHalves) {
    return { fullStart: s1, fullEnd: s2End, effStart: s2Norm!, effEnd: s2End, e1Norm, s2Norm, hasValidTwoHalves, isHalfDayLeave: true };
  }
  if (isAfternoonLeave && hasValidTwoHalves) {
    return { fullStart: s1, fullEnd: s2End, effStart: s1, effEnd: e1Norm!, e1Norm, s2Norm, hasValidTwoHalves, isHalfDayLeave: true };
  }
  return { fullStart: s1, fullEnd: s2End, effStart: s1, effEnd: s2End, e1Norm, s2Norm, hasValidTwoHalves, isHalfDayLeave };
}

/**
 * Tự động chọn ca làm việc tối ưu nhất dựa trên giờ quẹt thẻ (Vào / Ra),
 * có đối chiếu với đơn vắng nửa buổi đã duyệt (ví dụ: nghỉ sáng có phép + làm 13:00-17:00 => đối chiếu thành Ca Hành chính)
 * và lượt ra trưa khi quên quẹt vào đầu ca sáng (ví dụ: ra trưa 11:30 + chiều 13:00-17:00 => Ca Hành chính).
 */
export function detectBestShift(
  timeIn?: string | null,
  timeOut?: string | null,
  candidateShifts: ShiftInfo[] = DEFAULT_WORK_SHIFTS,
  defaultShiftCode: string = "HC",
  approvedLeave?: HalfDayLeaveContext | null,
  missedMorningOutTime?: string | null,
  openExtraInTime?: string | null
): ShiftInfo {
  const activeCandidates = candidateShifts.filter((s) => s.category !== "LEAVE");
  if (activeCandidates.length === 0) {
    return DEFAULT_WORK_SHIFTS[1]; // HC fallback
  }

  const missedMorningOutM = parseTimeToMinutes(missedMorningOutTime);
  const openExtraInM = parseTimeToMinutes(openExtraInTime);

  // Nếu không có bất kỳ lần quẹt thẻ nào: trả về ca mặc định
  if (!timeIn && !timeOut && missedMorningOutM === null) {
    const foundDefault = activeCandidates.find((s) => s.code === defaultShiftCode);
    return foundDefault || activeCandidates[0];
  }

  const inM = parseTimeToMinutes(timeIn);
  const outM = parseTimeToMinutes(timeOut);

  let bestShift = activeCandidates[0];
  let minScore = Infinity;

  for (const shift of activeCandidates) {
    const win = getEffectiveShiftWindowForLeave(shift, approvedLeave?.session);
    const hasMorningOutForSplitShift = missedMorningOutM !== null && win.hasValidTwoHalves && !win.isHalfDayLeave;
    const sStart = hasMorningOutForSplitShift ? win.s2Norm! : win.effStart;
    const sEnd = win.effEnd;

    const detStart = shift.detectStart ? (parseTimeToMinutes(shift.detectStart) ?? win.fullStart - 120) : win.fullStart - 120;
    let detEnd = shift.detectEnd ? (parseTimeToMinutes(shift.detectEnd) ?? win.fullEnd + 120) : win.fullEnd + 120;
    if (detEnd < detStart) detEnd += 24 * 60;

    let score = 0;

    if (inM !== null && outM !== null) {
      // Có cả Vào và Ra: Ghép cặp tính độ khớp cả 2 đầu
      const effectiveIn =
        (inM < detStart && detStart >= 12 * 60) || (sStart >= 24 * 60 && inM < 12 * 60)
          ? inM + 24 * 60
          : inM;
      let adjustedOut = effectiveIn > inM ? outM + 24 * 60 : outM;
      if (adjustedOut < effectiveIn) adjustedOut += 24 * 60;

      if (openExtraInM !== null) {
        let adjOpenIn =
          (openExtraInM < detStart && detStart >= 12 * 60) || (sStart >= 24 * 60 && openExtraInM < 12 * 60)
            ? openExtraInM + 24 * 60
            : openExtraInM;
        if (adjOpenIn < adjustedOut) adjOpenIn += 24 * 60;

        if (
          win.hasValidTwoHalves &&
          win.e1Norm !== null &&
          win.s2Norm !== null &&
          !win.isHalfDayLeave &&
          Math.abs(adjustedOut - win.e1Norm) <= 90 &&
          Math.abs(adjOpenIn - win.s2Norm) <= 120
        ) {
          // Có đủ [Vào sáng -> Ra trưa] + [Vào chiều (chưa có Ra chiều)]: khớp ca tách 2 nửa (vd: HC 07:30-11:30 | 13:00-17:00)
          score =
            Math.abs(effectiveIn - win.fullStart) +
            Math.abs(adjustedOut - win.e1Norm) +
            Math.abs(adjOpenIn - win.s2Norm) -
            80;
        } else {
          score = Math.abs(effectiveIn - sStart) + Math.abs(adjustedOut - sEnd);
          if (!win.hasValidTwoHalves && adjOpenIn >= win.fullEnd + 30) {
            score += 180;
          }
        }
      } else {
        const diffIn = Math.abs(effectiveIn - sStart);
        const diffOut = Math.abs(adjustedOut - sEnd);
        score = diffIn + diffOut;
      }

      // Ưu tiên nếu giờ vào nằm trong khung phát hiện của ca
      if (effectiveIn >= detStart && effectiveIn <= detEnd) {
        score -= 30;
      }
    } else if (inM !== null) {
      // Chỉ có quẹt Vào (Check-in)
      const effectiveIn =
        (inM < detStart && detStart >= 12 * 60) || (sStart >= 24 * 60 && inM < 12 * 60)
          ? inM + 24 * 60
          : inM;
      score = Math.abs(effectiveIn - sStart);

      // Thưởng điểm nếu nằm trúng khung giờ vào hợp lệ của ca
      if (effectiveIn >= detStart && effectiveIn <= sStart + 180) {
        score -= 40;
      }
    } else if (outM !== null) {
      // Chỉ có quẹt Ra (Check-out)
      let adjustedOut = outM;
      if ((win.fullEnd > 24 * 60 || sEnd > 24 * 60) && outM < 12 * 60) adjustedOut += 24 * 60;

      score = Math.abs(adjustedOut - sEnd);
      if (adjustedOut >= sEnd - 180 && adjustedOut <= detEnd) {
        score -= 40;
      }
    }

    // Khi có lượt ra trưa (quên quẹt vào sáng): đối chiếu thêm mốc ra nửa đầu [firstHalfEnd]
    // và ưu tiên ca cả ngày chia 2 nửa hợp lệ (vd: HC 07:30-11:30 | 13:00-17:00) thay vì ca chiều/đơn lẻ
    if (missedMorningOutM !== null) {
      if (win.hasValidTwoHalves && win.e1Norm !== null) {
        let adjMorningOut = missedMorningOutM;
        if (win.fullEnd > 24 * 60 && adjMorningOut < win.fullStart - 120) adjMorningOut += 24 * 60;
        score += Math.abs(adjMorningOut - win.e1Norm);
        const fullSpanNet = win.fullEnd - win.fullStart - (shift.breakTotalMinutes ?? 0);
        score -= fullSpanNet >= 420 ? 60 : 20;
      } else {
        score += 120;
      }
    }

    // Khi có đơn nghỉ nửa buổi đã duyệt: ưu tiên ca cả ngày chia 2 nửa hợp lệ (vd: HC [07:30-11:30 | 13:00-17:00])
    // hơn các ca nửa ngày hoặc ca không có mốc tách nửa ca hợp lệ (vd: mốc 00:00:00).
    if (win.isHalfDayLeave) {
      const fullSpanNet = win.fullEnd - win.fullStart - (shift.breakTotalMinutes ?? 0);
      if (!win.hasValidTwoHalves) {
        score += 120;
      } else if (fullSpanNet >= 420) {
        score -= 40;
      }
    }

    if (score < minScore) {
      minScore = score;
      bestShift = shift;
    }
  }

  return bestShift;
}

export interface ShiftMismatchError {
  type:
    | "wrong_shift"         // Lệch ca (Xếp ca này, chấm giờ ca khác)
    | "late_severe"         // Vào quá muộn (> 30p hoặc vào sau giờ tan ca)
    | "early_severe"        // Về quá sớm (> 30p hoặc về trước giờ nghỉ giữa ca)
    | "missing_punch"       // Thiếu giờ quẹt (Quên quẹt vào / Quên quẹt ra)
    | "unscheduled_work"    // Chấm công ngày nghỉ (Không có lịch ca làm)
    | "late_or_early";      // Đi muộn / Về sớm thông thường
  severity: "error" | "warning";
  title: string;
  message: string;
  details: string;
  scheduledShiftCode: string;
  scheduledShiftName: string;
  scheduledTimeRange: string;
  actualShiftCode?: string;
  actualShiftName?: string;
  actualTimeRange: string;
  timeIn?: string | null;
  timeOut?: string | null;
  diffMinutes?: number;
}

/**
 * Phát hiện giờ chấm công không phù hợp với giờ ca làm việc đã được sắp lịch
 */
export function detectShiftMismatch({
  scheduledShiftCode,
  scheduledShiftObj,
  isScheduledDayOff,
  timeIn,
  timeOut,
  candidateShifts = DEFAULT_WORK_SHIFTS,
  approvedLeaveSession,
  missedMorningOutTime,
  openExtraInTime,
}: {
  scheduledShiftCode: string;
  scheduledShiftObj?: ShiftInfo;
  isScheduledDayOff: boolean;
  timeIn?: string | null;
  timeOut?: string | null;
  candidateShifts?: ShiftInfo[];
  approvedLeaveSession?: string | null;
  missedMorningOutTime?: string | null;
  openExtraInTime?: string | null;
}): ShiftMismatchError | null {
  const hasPunch = Boolean(timeIn || timeOut);
  if (!hasPunch) return null; // Không quẹt thẻ thì không tính là lỗi không phù hợp giờ ca

  // 1. Chấm công vào ngày nghỉ (Lịch xếp là OFF nhưng có chấm công)
  if (isScheduledDayOff) {
    return {
      type: "unscheduled_work",
      severity: "warning",
      title: "Chấm công ngày nghỉ",
      message: `Ngày nghỉ [${scheduledShiftCode}] nhưng có quẹt thẻ (${timeIn || "--:--"} - ${timeOut || "--:--"}).`,
      details: `Nhân viên được xếp lịch nghỉ tuần (${scheduledShiftCode}) nhưng có phát sinh giờ quẹt thẻ. Quản lý cần kiểm tra xem có tăng ca ngày nghỉ hoặc đổi ca hay không.`,
      scheduledShiftCode,
      scheduledShiftName: "Nghỉ tuần / Ngày nghỉ",
      scheduledTimeRange: "Không có ca",
      actualTimeRange: `${timeIn || "--:--"} - ${timeOut || "--:--"}`,
      timeIn,
      timeOut,
    };
  }

  const s = scheduledShiftObj || DEFAULT_WORK_SHIFTS[1]; // Fallback HC
  const leaveWin = getEffectiveShiftWindowForLeave(s, approvedLeaveSession);
  const fullStartM = leaveWin.fullStart;
  const fullEndM = leaveWin.fullEnd;
  const hasMissedMorningOutSplit = Boolean(missedMorningOutTime && leaveWin.hasValidTwoHalves && !leaveWin.isHalfDayLeave);
  const sStartM = hasMissedMorningOutSplit ? leaveWin.s2Norm! : leaveWin.effStart;
  const sEndM = leaveWin.effEnd;

  let inM = parseTimeToMinutes(timeIn);
  let outM = parseTimeToMinutes(timeOut);
  const singleRawM = inM ?? outM;
  const isSinglePunch = (inM === null) !== (outM === null);
  const isDaytimeOnNightShift =
    fullEndM > 24 * 60 &&
    inM !== null &&
    outM !== null &&
    inM >= fullEndM - 24 * 60 &&
    outM >= inM &&
    outM <= fullStartM - 150;
  const isSingleDaytimeOnNightShift =
    fullEndM > 24 * 60 &&
    isSinglePunch &&
    singleRawM !== null &&
    singleRawM >= fullEndM - 24 * 60 &&
    singleRawM <= fullStartM - 150;
  if (!isDaytimeOnNightShift && !isSingleDaytimeOnNightShift && fullEndM > 24 * 60) {
    const nightCutoff = Math.min(12 * 60, fullStartM - 120);
    if (inM !== null && inM < nightCutoff) inM += 24 * 60;
    if (outM !== null && outM < nightCutoff) outM += 24 * 60;
  }
  if (inM !== null && outM !== null && outM < inM) outM += 24 * 60;

  const scheduledRange = `${s.firstHalfStart.slice(0, 5)} - ${s.secondHalfEnd.slice(0, 5)}`;
  const actualRange = `${timeIn || "--:--"} - ${timeOut || "--:--"}`;

  // 2. Kiểm tra lệch ca làm hoàn toàn (Wrong Shift) — Bỏ qua nếu là Ca bổ sung (CBS),
  //    còn thiếu punch / đi muộn / về sớm vẫn áp dụng giống các ca làm việc chuẩn khác.
  const bestMatched = detectBestShift(
    timeIn,
    timeOut,
    candidateShifts,
    scheduledShiftCode,
    approvedLeaveSession ? { session: approvedLeaveSession } : null,
    missedMorningOutTime,
    openExtraInTime
  );
  if (scheduledShiftCode !== "CBS" && bestMatched.code !== scheduledShiftCode) {
    const bStartM = parseTimeToMinutes(bestMatched.firstHalfStart) ?? 480;
    if (inM !== null) {
      const diffWithSched = Math.abs(inM - sStartM);
      const diffWithMatched = Math.abs(inM - bStartM);
      if (diffWithSched >= 60 && diffWithMatched < diffWithSched) {
        return {
          type: "wrong_shift",
          severity: "error",
          title: "Lệch ca làm việc",
          message: `Lịch xếp ca [${scheduledShiftCode}: ${s.name}], nhưng giờ chấm khớp ca [${bestMatched.code}: ${bestMatched.name}].`,
          details: `Lịch phân công là ca ${scheduledShiftCode} (${scheduledRange}), nhưng giờ quẹt thực tế là ${actualRange} (phù hợp ca ${bestMatched.code}: ${bestMatched.firstHalfStart.slice(0, 5)} - ${bestMatched.secondHalfEnd.slice(0, 5)}).`,
          scheduledShiftCode,
          scheduledShiftName: s.name,
          scheduledTimeRange: scheduledRange,
          actualShiftCode: bestMatched.code,
          actualShiftName: bestMatched.name,
          actualTimeRange: actualRange,
          timeIn,
          timeOut,
          diffMinutes: diffWithSched,
        };
      }
    }
  }

  // 2b. Làm hoàn toàn ngoài khung giờ ca (ví dụ quẹt ban ngày 07:00-17:30 hoặc 1 lượt 17:15 khi xếp Ca đêm CD 22:00-06:00)
  //     => Gắn là ngoài giờ ca / sai ca (wrong_shift), tránh đối chiếu nhầm sang "Về quá sớm 765p" hay "Quên vào lúc 22:00".
  const isSingleOutBeforeShift =
    !leaveWin.isHalfDayLeave && inM === null && outM !== null && outM <= sStartM - 150;
  const isSingleInAfterShift =
    !leaveWin.isHalfDayLeave && outM === null && inM !== null && inM >= sEndM + 150;
  if (
    scheduledShiftCode !== "CBS" &&
    (isDaytimeOnNightShift ||
      isSingleDaytimeOnNightShift ||
      isSingleOutBeforeShift ||
      isSingleInAfterShift ||
      (inM !== null && outM !== null && (outM <= fullStartM - 150 || inM >= fullEndM + 150)))
  ) {
    return {
      type: "wrong_shift",
      severity: "warning",
      title: "Ngoài giờ ca",
      message: isSinglePunch
        ? `Lượt chấm công (${actualRange}) nằm hoàn toàn ngoài khung giờ ca [${scheduledShiftCode}: ${scheduledRange}] (chưa đủ cặp để tính công/tăng ca).`
        : `Chấm công (${actualRange}) nằm ngoài khung giờ ca [${scheduledShiftCode}: ${scheduledRange}] (tính tăng ca ngoài giờ).`,
      details: `Lịch phân công là ca ${scheduledShiftCode} (${scheduledRange}), nhưng giờ quẹt thực tế là ${actualRange} nằm hoàn toàn ngoài khung giờ ca.`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
    };
  }

  // 3. Thiếu giờ quẹt thẻ (Chỉ có vào không có ra, hoặc chỉ có ra không có vào, hoặc quên quẹt vào đầu ca sáng)
  if (missedMorningOutTime && timeIn && timeOut) {
    return {
      type: "missing_punch",
      severity: "warning",
      title: "Quên quẹt vào",
      message: `Quên vào lúc ${s.firstHalfStart.slice(0, 5)} ca [${scheduledShiftCode}] (Ra trưa: ${missedMorningOutTime.slice(0, 5)} • Chiều: ${timeIn} → ${timeOut}).`,
      details: `Nhân viên quên quẹt vào đầu ca sáng lúc ${s.firstHalfStart.slice(0, 5)}, có lượt ra nghỉ trưa lúc ${missedMorningOutTime.slice(0, 5)} và cặp vào/ra ca chiều (${timeIn} → ${timeOut}).`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
    };
  }
  if (openExtraInTime && timeIn && timeOut) {
    const openInM = parseTimeToMinutes(openExtraInTime);
    const shiftEndM = parseTimeToMinutes(s.secondHalfEnd);
    const isValidFutureEnd =
      openInM !== null &&
      shiftEndM !== null &&
      (shiftEndM > openInM || (fullEndM > 24 * 60 && openInM < shiftEndM + 24 * 60));
    const endLabel = isValidFutureEnd ? `lúc ${s.secondHalfEnd.slice(0, 5)}` : "cuối lượt";
    return {
      type: "missing_punch",
      severity: "warning",
      title: "Thiếu giờ ra",
      message: `Quên ra ${endLabel} ca [${scheduledShiftCode}] (Sáng: ${timeIn.slice(0, 5)} → ${timeOut.slice(0, 5)} • Vào lượt 2: ${openExtraInTime.slice(0, 5)}).`,
      details: `Nhân viên đã chấm đủ lượt 1 (${timeIn.slice(0, 5)} → ${timeOut.slice(0, 5)}) và đã quẹt vào lượt 2 lúc ${openExtraInTime.slice(0, 5)}, nhưng thiếu lượt quẹt ra cuối ca (${s.secondHalfEnd.slice(0, 5)}).`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: `${timeIn.slice(0, 5)} - ${openExtraInTime.slice(0, 5)}`,
      timeIn,
      timeOut,
    };
  }
  if (timeIn && !timeOut) {
    return {
      type: "missing_punch",
      severity: "warning",
      title: "Quên quẹt ra",
      message: `Có giờ vào (${timeIn}) nhưng thiếu giờ quẹt ra của ca [${scheduledShiftCode}].`,
      details: `Nhân viên đã quẹt vào ca ${scheduledShiftCode} lúc ${timeIn} nhưng không có dữ liệu quẹt ra khi tan ca (${s.secondHalfEnd.slice(0, 5)}).`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
    };
  }
  if (!timeIn && timeOut) {
    return {
      type: "missing_punch",
      severity: "warning",
      title: "Quên quẹt vào",
      message: `Có giờ ra (${timeOut}) nhưng thiếu giờ quẹt vào đầu ca [${scheduledShiftCode}].`,
      details: `Nhân viên có dữ liệu quẹt ra lúc ${timeOut} nhưng thiếu lượt quẹt vào đầu ca (${s.firstHalfStart.slice(0, 5)}).`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
    };
  }

  // 4. Vào quá muộn (Severe Late: trễ từ 30 phút trở lên hoặc vào sau giờ tan ca)
  if (inM !== null && inM > sStartM + (s.allowLateMinutes || 5)) {
    const lateM = inM - sStartM;
    if (lateM >= 30) {
      return {
        type: "late_severe",
        severity: lateM >= 60 ? "error" : "warning",
        title: "Vào trễ ca",
        message: `Vào muộn ${lateM} phút so với giờ bắt đầu ca [${scheduledShiftCode}: ${s.firstHalfStart.slice(0, 5)}].`,
        details: `Giờ ca bắt đầu lúc ${s.firstHalfStart.slice(0, 5)}, nhân viên vào lúc ${timeIn}, trễ ${lateM} phút (vượt biên độ cho phép ${s.allowLateMinutes || 5} phút).`,
        scheduledShiftCode,
        scheduledShiftName: s.name,
        scheduledTimeRange: scheduledRange,
        actualTimeRange: actualRange,
        timeIn,
        timeOut,
        diffMinutes: lateM,
      };
    }
  }

  // 5. Về quá sớm (Severe Early: về sớm từ 30 phút trở lên)
  if (outM !== null && outM < sEndM - (s.allowEarlyMinutes || 5)) {
    const earlyM = sEndM - outM;
    if (earlyM >= 30) {
      return {
        type: "early_severe",
        severity: earlyM >= 60 ? "error" : "warning",
        title: "Về quá sớm",
        message: `Về sớm ${earlyM} phút so với giờ kết thúc ca [${scheduledShiftCode}: ${s.secondHalfEnd.slice(0, 5)}].`,
        details: `Giờ ca kết thúc lúc ${s.secondHalfEnd.slice(0, 5)}, nhân viên về lúc ${timeOut}, về sớm ${earlyM} phút (vượt biên độ cho phép ${s.allowEarlyMinutes || 5} phút).`,
        scheduledShiftCode,
        scheduledShiftName: s.name,
        scheduledTimeRange: scheduledRange,
        actualTimeRange: actualRange,
        timeIn,
        timeOut,
        diffMinutes: earlyM,
      };
    }
  }

  // 6. Đi muộn hoặc về sớm thông thường (nhỏ hơn 30 phút nhưng vượt ngưỡng cho phép)
  if (inM !== null && inM > sStartM + (s.allowLateMinutes || 5)) {
    const lateM = inM - sStartM;
    return {
      type: "late_or_early",
      severity: "warning",
      title: "Đi muộn",
      message: `Đi muộn ${lateM} phút so với giờ ca [${scheduledShiftCode}].`,
      details: `Vào lúc ${timeIn}, muộn ${lateM} phút so với giờ bắt đầu ${s.firstHalfStart.slice(0, 5)}.`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
      diffMinutes: lateM,
    };
  }
  if (outM !== null && outM < sEndM - (s.allowEarlyMinutes || 5)) {
    const earlyM = sEndM - outM;
    return {
      type: "late_or_early",
      severity: "warning",
      title: "Về sớm",
      message: `Về sớm ${earlyM} phút so với giờ ca [${scheduledShiftCode}].`,
      details: `Về lúc ${timeOut}, sớm ${earlyM} phút so với giờ kết thúc ${s.secondHalfEnd.slice(0, 5)}.`,
      scheduledShiftCode,
      scheduledShiftName: s.name,
      scheduledTimeRange: scheduledRange,
      actualTimeRange: actualRange,
      timeIn,
      timeOut,
      diffMinutes: earlyM,
    };
  }

  return null;
}

/**
 * Xác định ca làm việc của một nhân viên theo ngày:
 * 1. Nếu nhân viên đã được xếp ca cố định trước đó (Schedule có chế độ 'Theo ca cố định'): Giữ nguyên ca được xếp.
 * 2. Nếu ở chế độ 'Chọn giờ tự động' hoặc chưa được xếp ca cố định:
 *    - Nếu có quẹt thẻ (quét mã QR / Raw log): Tự động phát hiện ca phù hợp nhất.
 *    - Nếu không quẹt thẻ: Trả về ca mặc định của ngày (Chủ Nhật = OFF, Ngày thường = HC).
 * 3. Đồng thời phát hiện lỗi không phù hợp giữa giờ chấm công và ca làm việc đã được phân công.
 */
export function resolveEmployeeShift({
  empId,
  employeeCode,
  dateObj,
  dateStr,
  timeIn,
  timeOut,
  assignments = [],
  schedules = [],
  shifts = DEFAULT_WORK_SHIFTS,
  supplementalShifts = [],
  approvedLeave = null,
  missedMorningOutTime = null,
  openExtraInTime = null,
}: {
  empId: string;
  employeeCode?: string | null;
  dateObj: Date;
  dateStr?: string;
  timeIn?: string | null;
  timeOut?: string | null;
  assignments?: AssignmentInfo[];
  schedules?: ScheduleInfo[];
  shifts?: ShiftInfo[];
  supplementalShifts?: SupplementalShiftConfig[];
  approvedLeave?: HalfDayLeaveContext | null;
  missedMorningOutTime?: string | null;
  openExtraInTime?: string | null;
}): {
  shiftCode: string;
  shiftObj: ShiftInfo;
  isDayOff: boolean;
  isPreScheduled: boolean;
  scheduleName: string;
  scheduledShiftCode: string;
  scheduledShiftObj: ShiftInfo;
  isScheduledDayOff: boolean;
  isSupplementalShift?: boolean;
  mismatchError: ShiftMismatchError | null;
} {
  const targetDateKey = dateStr || formatDateObjToKey(dateObj);
  const empCodeLower = (employeeCode || "").trim().toLowerCase();
  const matchedSupp = supplementalShifts.find(
    (s) =>
      s.date === targetDateKey &&
      (s.employeeId === empId ||
        (empCodeLower && s.employeeCode && s.employeeCode.trim().toLowerCase() === empCodeLower))
  );

  if (matchedSupp) {
    const suppShiftObj = buildSupplementalShiftInfo(matchedSupp);
    const mismatchError = detectShiftMismatch({
      scheduledShiftCode: suppShiftObj.code,
      scheduledShiftObj: suppShiftObj,
      isScheduledDayOff: false,
      timeIn,
      timeOut,
      candidateShifts: [suppShiftObj],
    });
    return {
      shiftCode: suppShiftObj.code,
      shiftObj: suppShiftObj,
      isDayOff: false,
      isPreScheduled: true,
      scheduleName: `Ca bổ sung (${suppShiftObj.firstHalfStart.slice(0, 5)} - ${suppShiftObj.secondHalfEnd.slice(0, 5)})`,
      scheduledShiftCode: suppShiftObj.code,
      scheduledShiftObj: suppShiftObj,
      isScheduledDayOff: false,
      isSupplementalShift: true,
      mismatchError,
    };
  }

  const dayIdx = dateObj.getDay(); // 0 = CN, 1 = T2, 2 = T3, 3 = T4, 4 = T5, 5 = T6, 6 = T7
  const empAssign = assignments.find((a) => a.employeeId === empId);
  const empSchedule = schedules.find((s) => s.id === empAssign?.scheduleId) || schedules[0];

  // Kiểm tra xem lịch trình có phải là ca cố định đã phân công trước đó hay không
  const inOutMode = (empSchedule?.inOutMode || "").toLowerCase();
  const scheduleCode = (empSchedule?.code || "").toUpperCase();
  const scheduleName = empSchedule?.name || "Lịch trình chuẩn";

  // Lịch trình được coi là cố định khi inOutMode có chữ 'cố định' hoặc mã bắt đầu bằng 'CD-'
  const isPreScheduled =
    Boolean(empAssign) &&
    (inOutMode.includes("cố định") || scheduleCode.startsWith("CD-"));

  // 1. TÌM CA ĐƯỢC XẾP LỊCH CHO NGÀY NÀY (Scheduled Shift)
  const dayShiftFromSchedule =
    dayIdx === 0
      ? empSchedule?.sundayShift
      : dayIdx === 1
      ? empSchedule?.mondayShift
      : dayIdx === 2
      ? empSchedule?.tuesdayShift
      : dayIdx === 3
      ? empSchedule?.wednesdayShift
      : dayIdx === 4
      ? empSchedule?.thursdayShift
      : dayIdx === 5
      ? empSchedule?.fridayShift
      : empSchedule?.saturdayShift;

  let scheduledShiftCode = "";
  // Nếu là lịch trình ca cố định, lấy ca từ shifts row của lịch trình
  if (isPreScheduled && empSchedule?.shifts && empSchedule.shifts.length > 0) {
    for (const row of empSchedule.shifts) {
      const codeForDay =
        dayIdx === 0
          ? row.sun
          : dayIdx === 1
          ? row.mon
          : dayIdx === 2
          ? row.tue
          : dayIdx === 3
          ? row.wed
          : dayIdx === 4
          ? row.thu
          : dayIdx === 5
          ? row.fri
          : row.sat;
      if (codeForDay && codeForDay.trim()) {
        scheduledShiftCode = codeForDay.trim();
        break;
      }
    }
  }

  // Nếu chưa có, lấy từ cấu hình ca theo ngày của lịch trình (mondayShift, fridayShift...)
  if (!scheduledShiftCode && empSchedule) {
    scheduledShiftCode = dayShiftFromSchedule || "";
  }

  if (!scheduledShiftCode) {
    scheduledShiftCode = dayIdx === 0 ? "OFF" : "HC";
  }

  const isScheduledDayOff =
    scheduledShiftCode === "OFF" || scheduledShiftCode === "Nghỉ" || scheduledShiftCode === "CN";
  const scheduledShiftObj =
    shifts.find((s) => s.code === scheduledShiftCode) ||
    DEFAULT_WORK_SHIFTS.find((s) => s.code === scheduledShiftCode) ||
    DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC") ||
    DEFAULT_WORK_SHIFTS[1];

  // Thu thập danh sách các ca ứng viên cho việc phát hiện
  let candidateShifts: ShiftInfo[] = [];
  if (empSchedule?.shifts && empSchedule.shifts.length > 0) {
    const shiftCodeSet = new Set<string>();
    empSchedule.shifts.forEach((row: ScheduleShiftRow) => {
      ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].forEach((k) => {
        if (row[k] && row[k].trim() && row[k].trim() !== "OFF") {
          shiftCodeSet.add(row[k].trim());
        }
      });
    });
    candidateShifts = shifts.filter((s) => shiftCodeSet.has(s.code) && s.category !== "LEAVE");
  }
  if (candidateShifts.length === 0) {
    candidateShifts = shifts.filter((s) => s.category !== "LEAVE");
  }
  if (candidateShifts.length === 0) {
    candidateShifts = DEFAULT_WORK_SHIFTS;
  }

  // 2. TRƯỜNG HỢP ĐÃ ĐƯỢC XẾP CA CỐ ĐỊNH TRƯỚC ĐÓ:
  if (isPreScheduled) {
    const mismatchError = detectShiftMismatch({
      scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff,
      timeIn,
      timeOut,
      candidateShifts,
      approvedLeaveSession: approvedLeave?.session,
      missedMorningOutTime,
      openExtraInTime,
    });

    // Tự động nhận diện nếu nhân viên tăng ca ngày nghỉ (trong ngày không xếp ca) thì x2
    const hasPunch = Boolean(timeIn || timeOut);
    const matchedShift = hasPunch
      ? detectBestShift(timeIn, timeOut, candidateShifts, "HC", approvedLeave, missedMorningOutTime, openExtraInTime)
      : scheduledShiftObj;

    return {
      shiftCode: isScheduledDayOff && hasPunch ? matchedShift.code : scheduledShiftCode,
      shiftObj: isScheduledDayOff
        ? {
            ...(hasPunch ? matchedShift : scheduledShiftObj),
            workCoefficient: 2.0, // Tự động mặc định x2 ngày nghỉ
            workType: "Làm thêm ngày nghỉ (200%)",
          }
        : scheduledShiftObj,
      isDayOff: isScheduledDayOff,
      isPreScheduled: true,
      scheduleName,
      scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff,
      mismatchError,
    };
  }

  // 3. TRƯỜNG HỢP TỰ ĐỘNG CHỌN CA PHÙ HỢP THEO GIỜ CHẤM CÔNG (Auto-detect):
  if (!timeIn && !timeOut) {
    return {
      shiftCode: scheduledShiftCode,
      shiftObj: isScheduledDayOff
        ? {
            ...scheduledShiftObj,
            workCoefficient: 2.0, // Tự động mặc định x2 ngày nghỉ
            workType: "Làm thêm ngày nghỉ (200%)",
          }
        : scheduledShiftObj,
      isDayOff: isScheduledDayOff,
      isPreScheduled: false,
      scheduleName,
      scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff,
      mismatchError: null,
    };
  }

  // CÓ GIỜ QUẸT THẺ TRONG CHẾ ĐỘ TỰ ĐỘNG: TỰ ĐỘNG TÌM CA PHÙ HỢP NHẤT (ĐỐI CHIẾU VỚI ĐƠN VẮNG NỬA BUỔI NẾU CÓ)
  const matchedShift = detectBestShift(timeIn, timeOut, candidateShifts, scheduledShiftCode, approvedLeave, missedMorningOutTime, openExtraInTime);

  // Nếu lịch xếp ngày nghỉ tuần nhưng nhân viên có chấm công -> Tự động x2
  if (isScheduledDayOff) {
    const mismatchError = detectShiftMismatch({
      scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff: true,
      timeIn,
      timeOut,
      candidateShifts,
      approvedLeaveSession: approvedLeave?.session,
      missedMorningOutTime,
      openExtraInTime,
    });
    return {
      shiftCode: matchedShift.code,
      shiftObj: {
        ...matchedShift,
        workCoefficient: 2.0, // Tự động mặc định x2 ngày nghỉ
        workType: "Làm thêm ngày nghỉ (200%)",
      },
      isDayOff: false,
      isPreScheduled: false,
      scheduleName,
      scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff: true,
      mismatchError,
    };
  }

  // Kiểm tra vi phạm đối với chính ca đã được khớp (matchedShift)
  const mismatchError = detectShiftMismatch({
    scheduledShiftCode: matchedShift.code,
    scheduledShiftObj: matchedShift,
    isScheduledDayOff: false,
    timeIn,
    timeOut,
    candidateShifts,
    approvedLeaveSession: approvedLeave?.session,
    missedMorningOutTime,
    openExtraInTime,
  });

  return {
    shiftCode: matchedShift.code,
    shiftObj: matchedShift,
    isDayOff: false,
    isPreScheduled: false,
    scheduleName,
    scheduledShiftCode: matchedShift.code,
    scheduledShiftObj: matchedShift,
    isScheduledDayOff: false,
    mismatchError,
  };
}
