// src/lib/services/shift-resolver-service.ts
// Thuật toán nhận diện ca làm việc thông minh (Smart Shift Auto-Detection)
// Tương thích chuẩn hệ thống Wise Eye / TAS-ERP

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
  otStartTimeAfterShift?: string;
  minOtAfterShift?: number;
  singlePunchCounted?: boolean;
}

// Danh sách ca chuẩn mặc định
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
    otStartTimeAfterShift: "14:00:00",
    minOtAfterShift: 30,
    singlePunchCounted: true,
  },
  {
    id: "shift-hc",
    code: "HC",
    name: "Hành chính",
    category: "WORK",
    shiftType: "Hành chính",
    firstHalfStart: "08:00:00",
    firstHalfEnd: "12:00:00",
    secondHalfStart: "13:00:00",
    secondHalfEnd: "17:00:00",
    detectStart: "06:00:00",
    detectEnd: "22:00:00",
    allowLateMinutes: 15,
    allowEarlyMinutes: 15,
    breakTotalMinutes: 60,
    workHours: 8.0,
    workCoefficient: 1.0,
    otStartTimeAfterShift: "17:00:00",
    minOtAfterShift: 30,
    singlePunchCounted: true,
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
    otStartTimeAfterShift: "22:00:00",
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
    otStartTimeAfterShift: "02:30:00",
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

/**
 * Tự động chọn ca làm việc tối ưu nhất dựa trên giờ quẹt thẻ (Vào / Ra).
 */
export function detectBestShift(
  timeIn?: string | null,
  timeOut?: string | null,
  candidateShifts: ShiftInfo[] = DEFAULT_WORK_SHIFTS,
  defaultShiftCode: string = "HC"
): ShiftInfo {
  const activeCandidates = candidateShifts.filter((s) => s.category !== "LEAVE");
  if (activeCandidates.length === 0) {
    return DEFAULT_WORK_SHIFTS[1]; // HC fallback
  }

  // Nếu không có bất kỳ lần quẹt thẻ nào: trả về ca mặc định
  if (!timeIn && !timeOut) {
    const foundDefault = activeCandidates.find((s) => s.code === defaultShiftCode);
    return foundDefault || activeCandidates[0];
  }

  const inM = parseTimeToMinutes(timeIn);
  const outM = parseTimeToMinutes(timeOut);

  let bestShift = activeCandidates[0];
  let minScore = Infinity;

  for (const shift of activeCandidates) {
    const sStart = parseTimeToMinutes(shift.firstHalfStart) ?? 480;
    let sEnd = parseTimeToMinutes(shift.secondHalfEnd) ?? 1020;
    // Xử lý ca đêm (vd C3 tan lúc 02:30 sáng hôm sau)
    if (sEnd < sStart) sEnd += 24 * 60;

    const detStart = shift.detectStart ? (parseTimeToMinutes(shift.detectStart) ?? sStart - 120) : sStart - 120;
    let detEnd = shift.detectEnd ? (parseTimeToMinutes(shift.detectEnd) ?? sEnd + 120) : sEnd + 120;
    if (detEnd < detStart) detEnd += 24 * 60;

    let score = 0;

    if (inM !== null && outM !== null) {
      // Có cả Vào và Ra: Ghép cặp tính độ khớp cả 2 đầu
      let adjustedOut = outM;
      if (adjustedOut < inM) adjustedOut += 24 * 60;

      const diffIn = Math.abs(inM - sStart);
      const diffOut = Math.abs(adjustedOut - sEnd);
      score = diffIn + diffOut;

      // Ưu tiên nếu giờ vào nằm trong khung phát hiện của ca
      const effectiveIn = (inM < detStart && detStart >= 12 * 60) ? inM + 24 * 60 : inM;
      if (effectiveIn >= detStart && effectiveIn <= detEnd) {
        score -= 30;
      }
    } else if (inM !== null) {
      // Chỉ có quẹt Vào (Check-in)
      const effectiveIn = (inM < detStart && detStart >= 12 * 60) ? inM + 24 * 60 : inM;
      score = Math.abs(effectiveIn - sStart);

      // Thưởng điểm nếu nằm trúng khung giờ vào hợp lệ của ca
      if (effectiveIn >= detStart && effectiveIn <= sStart + 180) {
        score -= 40;
      }
    } else if (outM !== null) {
      // Chỉ có quẹt Ra (Check-out)
      let adjustedOut = outM;
      if (sEnd > 24 * 60 && outM < 12 * 60) adjustedOut += 24 * 60;

      score = Math.abs(adjustedOut - sEnd);
      if (adjustedOut >= sEnd - 180 && adjustedOut <= detEnd) {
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

/**
 * Xác định ca làm việc của một nhân viên theo ngày:
 * 1. Nếu nhân viên đã được xếp ca cố định trước đó (Schedule có chế độ 'Theo ca cố định'): Giữ nguyên ca được xếp.
 * 2. Nếu ở chế độ 'Chọn giờ tự động' hoặc chưa được xếp ca cố định:
 *    - Nếu có quẹt thẻ (quét mã QR / Raw log): Tự động phát hiện ca phù hợp nhất.
 *    - Nếu không quẹt thẻ: Trả về ca mặc định của ngày (Chủ Nhật = OFF, Ngày thường = HC).
 */
export function resolveEmployeeShift({
  empId,
  dateObj,
  timeIn,
  timeOut,
  assignments = [],
  schedules = [],
  shifts = DEFAULT_WORK_SHIFTS,
}: {
  empId: string;
  dateObj: Date;
  timeIn?: string | null;
  timeOut?: string | null;
  assignments?: any[];
  schedules?: any[];
  shifts?: ShiftInfo[];
}): {
  shiftCode: string;
  shiftObj: ShiftInfo;
  isDayOff: boolean;
  isPreScheduled: boolean;
  scheduleName: string;
} {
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

  // 1. TRƯỜNG HỢP ĐÃ ĐƯỢC XẾP CA CỐ ĐỊNH TRƯỚC ĐÓ:
  if (isPreScheduled) {
    let plannedCode = "";
    if (empSchedule?.shifts && empSchedule.shifts.length > 0) {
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
          plannedCode = codeForDay.trim();
          break;
        }
      }
    }

    if (!plannedCode && empSchedule) {
      plannedCode =
        dayIdx === 0
          ? empSchedule.sundayShift || "OFF"
          : dayIdx === 1
          ? empSchedule.mondayShift || "HC"
          : dayIdx === 2
          ? empSchedule.tuesdayShift || "HC"
          : dayIdx === 3
          ? empSchedule.wednesdayShift || "HC"
          : dayIdx === 4
          ? empSchedule.thursdayShift || "HC"
          : dayIdx === 5
          ? empSchedule.fridayShift || "HC"
          : empSchedule.saturdayShift || "HC";
    }

    if (!plannedCode) {
      plannedCode = dayIdx === 0 ? "OFF" : "HC";
    }

    const isDayOff = plannedCode === "OFF" || plannedCode === "Nghỉ" || plannedCode === "CN";
    const shiftObj =
      shifts.find((s) => s.code === plannedCode) ||
      DEFAULT_WORK_SHIFTS.find((s) => s.code === plannedCode) ||
      DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC") ||
      DEFAULT_WORK_SHIFTS[1];

    return {
      shiftCode: plannedCode,
      shiftObj,
      isDayOff,
      isPreScheduled: true,
      scheduleName,
    };
  }

  // 2. TRƯỜNG HỢP TỰ ĐỘNG CHỌN CA PHÙ HỢP THEO GIỜ CHẤM CÔNG (Auto-detect):
  // Thu thập danh sách các ca ứng viên cho việc phát hiện
  let candidateShifts: ShiftInfo[] = [];

  // Lấy các ca được chỉ định trong bảng shifts của lịch trình (nếu có)
  if (empSchedule?.shifts && empSchedule.shifts.length > 0) {
    const shiftCodeSet = new Set<string>();
    empSchedule.shifts.forEach((row: any) => {
      ["sun", "mon", "tue", "wed", "thu", "fri", "sat"].forEach((k) => {
        if (row[k] && row[k].trim() && row[k].trim() !== "OFF") {
          shiftCodeSet.add(row[k].trim());
        }
      });
    });

    candidateShifts = shifts.filter((s) => shiftCodeSet.has(s.code) && s.category !== "LEAVE");
  }

  // Nếu không có ca ứng viên từ lịch trình, lấy tất cả ca làm việc trong hệ thống
  if (candidateShifts.length === 0) {
    candidateShifts = shifts.filter((s) => s.category !== "LEAVE");
  }
  if (candidateShifts.length === 0) {
    candidateShifts = DEFAULT_WORK_SHIFTS;
  }

  // Ca mặc định nếu không quẹt thẻ
  const defaultPlannedCode = dayIdx === 0 ? "OFF" : (empSchedule?.mondayShift || "HC");

  if (!timeIn && !timeOut) {
    const isDayOff = defaultPlannedCode === "OFF" || defaultPlannedCode === "Nghỉ" || defaultPlannedCode === "CN";
    const shiftObj =
      candidateShifts.find((s) => s.code === defaultPlannedCode) ||
      DEFAULT_WORK_SHIFTS.find((s) => s.code === "HC") ||
      DEFAULT_WORK_SHIFTS[1];

    return {
      shiftCode: defaultPlannedCode,
      shiftObj,
      isDayOff,
      isPreScheduled: false,
      scheduleName,
    };
  }

  // CÓ GIỜ QUẸT THẺ (quét mã QR hoặc raw punch): TỰ ĐỘNG TÌM CA PHÙ HỢP NHẤT
  const matchedShift = detectBestShift(timeIn, timeOut, candidateShifts, defaultPlannedCode);
  return {
    shiftCode: matchedShift.code,
    shiftObj: matchedShift,
    isDayOff: false,
    isPreScheduled: false,
    scheduleName,
  };
}
