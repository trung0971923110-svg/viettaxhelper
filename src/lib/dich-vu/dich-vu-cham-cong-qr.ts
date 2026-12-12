import crypto from "crypto";
import {
  ensureDataFile,
  saveDataFile,
  getEmployees,
  getEmployeeByUsername,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
  getSupplementalShifts,
  updateEmployee,
} from "./dich-vu-nhan-vien";
import {
  getRawPunchLogs,
  saveRawPunchLog,
  getLeaveRecords,
} from "./dich-vu-dong-bo-cham-cong";
import { syncSingleAttendanceToSql, isSqlServerConfigured } from "./dich-vu-dong-bo-sqlserver";
import {
  RawPunchLog,
  CompanyEmployee,
  AttendanceRecord,
  FaceChallengeSession,
} from "@/types/cham-cong";
import {
  createFaceChallengeSession,
  verifyFaceChallengeToken,
  markFaceChallengeCompleted,
  verifyEmployeeFaceBiometric,
} from "@/lib/sinh-trac-hoc/dich-vu-khuon-mat";
import {
  resolveEmployeeShift,
  parseTimeToMinutes,
  isTimeWithinSupplementalWindow,
} from "./dich-vu-phan-ca-lam-viec";
import {
  getVnDateParts,
  getVnDateObject,
  shiftVnDateString,
  toVnIsoTimestamp,
} from "@/lib/tien-ich/thoi-gian-vn";
import {
  calculateUnifiedDayAttendance,
  classifySinglePunchHalfOnSplitShift,
  inferSinglePunchRoleByShift,
  pairPunchesForDay,
  parseTimeStrToSeconds,
  parseTimeStrToMinutes,
} from "@/lib/cham-cong/quy-tac-tinh-cong";

function resolveQrSecret(): string {
  const secret = process.env.ATTENDANCE_QR_SECRET || process.env.SESSION_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret.trim();
  }
  if (process.env.NODE_ENV === "production") {
    console.warn("[SECURITY] Thiếu ATTENDANCE_QR_SECRET trong biến môi trường production!");
  }
  return "viettax_dynamic_qr_kiosk_secret_2026_super_secure_key_vn";
}

// Thời gian mã QR có hiệu lực (10 giây: 5 giây chu kỳ đổi mã + 5 giây độ trễ camera & mạng)
export const QR_EXPIRY_MS = 10000;
// Chu kỳ Kiosk làm mới mã (5 giây - chống chụp ảnh gửi người khác chấm công hộ)
export const QR_REFRESH_INTERVAL_MS = 5000;

export interface QrTokenPayload {
  k: string; // Kiosk ID (e.g. "kiosk-reception")
  t: number; // Timestamp (milliseconds)
  n: string; // Nonce (ngẫu nhiên 8 ký tự)
  s: string; // HMAC Signature (16 ký tự đầu của hex)
}

export interface RecentScanItem {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  department: string;
  time: string;
  date: string;
  scan_type: "CHECK_IN" | "CHECK_OUT";
  status_text: string;
  created_at: string;
}

// Bộ nhớ đệm lưu 20 lượt quét gần nhất để Kiosk hiển thị realtime
let recentScansCache: RecentScanItem[] = [];

// Chống replay nonce theo (kioskId:nonce:employeeId) và in-flight concurrency lock
const usedQrNonceMap = new Map<string, number>();
const inFlightScanLockMap = new Map<string, Promise<QrScanResult>>();

function cleanupExpiredQrNonces(now: number): void {
  if (usedQrNonceMap.size < 200) return;
  for (const [k, exp] of usedQrNonceMap.entries()) {
    if (exp <= now) {
      usedQrNonceMap.delete(k);
    }
  }
}

function constantTimeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function checkAttendanceNetworkPolicy(clientIp?: string | null): {
  allowed: boolean;
  reason?: string;
} {
  const allowListRaw = process.env.ATTENDANCE_ALLOWED_IPS?.trim();
  if (!allowListRaw) return { allowed: true };
  const allowList = allowListRaw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowList.length === 0) return { allowed: true };
  const ip = (clientIp || "").trim();
  if (!ip) {
    return { allowed: false, reason: "Không xác định được IP thiết bị chấm công theo chính sách Wi-Fi công ty." };
  }
  const matched = allowList.some((rule) => ip === rule || ip.startsWith(rule));
  if (!matched) {
    return {
      allowed: false,
      reason: `Thiết bị (${ip}) không nằm trong dải mạng Wi-Fi/LAN công ty được phép chấm công.`,
    };
  }
  return { allowed: true };
}

/**
 * 1. Hàm tạo mã QR động có chữ ký HMAC (Dành cho Kiosk tại công ty)
 */
export function generateDynamicQrToken(kioskId: string = "kiosk-reception"): {
  token: string;
  kioskId: string;
  timestamp: number;
  expiresIn: number;
} {
  const timestamp = Date.now();
  const nonce = crypto.randomBytes(6).toString("hex");
  const payloadStr = `${kioskId}:${timestamp}:${nonce}`;
  const signature = crypto
    .createHmac("sha256", resolveQrSecret())
    .update(payloadStr)
    .digest("hex")
    .slice(0, 16);

  const payload: QrTokenPayload = {
    k: kioskId,
    t: timestamp,
    n: nonce,
    s: signature,
  };

  // Mã hóa Base64URL để QR code gọn gàng, camera điện thoại đọc siêu nhanh
  const jsonStr = JSON.stringify(payload);
  const base64 = Buffer.from(jsonStr, "utf-8").toString("base64url");
  const token = `VTAX_${base64}`;

  return {
    token,
    kioskId,
    timestamp,
    expiresIn: QR_REFRESH_INTERVAL_MS,
  };
}

/**
 * 2. Hàm xác thực tính hợp lệ và thời hạn của mã QR
 */
export function verifyDynamicQrToken(tokenString: string): {
  valid: boolean;
  kioskId?: string;
  timestamp?: number;
  nonce?: string;
  error?: string;
} {
  if (!tokenString || typeof tokenString !== "string") {
    return { valid: false, error: "Dữ liệu mã QR trống hoặc không hợp lệ" };
  }

  let base64Part = tokenString.trim();
  if (base64Part.startsWith("VTAX_")) {
    base64Part = base64Part.slice(5);
  }

  let payload: QrTokenPayload;
  try {
    const jsonStr = Buffer.from(base64Part, "base64url").toString("utf-8");
    payload = JSON.parse(jsonStr);
  } catch {
    try {
      const jsonStr = Buffer.from(base64Part, "base64").toString("utf-8");
      payload = JSON.parse(jsonStr);
    } catch {
      return { valid: false, error: "Mã QR không đúng định dạng của Hệ thống VietTax" };
    }
  }

  if (!payload.k || !payload.t || !payload.n || !payload.s || typeof payload.t !== "number") {
    return { valid: false, error: "Mã QR thiếu tham số bảo mật" };
  }

  // Kiểm tra chữ ký HMAC theo constant-time comparison
  const payloadStr = `${payload.k}:${payload.t}:${payload.n}`;
  const expectedSig = crypto
    .createHmac("sha256", resolveQrSecret())
    .update(payloadStr)
    .digest("hex")
    .slice(0, 16);

  if (!constantTimeHexEquals(String(payload.s), expectedSig)) {
    return { valid: false, error: "Chữ ký bảo mật mã QR không hợp lệ (nghi ngờ giả mạo)!" };
  }

  // Kiểm tra thời hạn hiệu lực (chống chụp ảnh gửi người khác)
  const now = Date.now();
  const age = now - payload.t;

  if (age < -3000) {
    return { valid: false, error: "Thời gian trên thiết bị quét bị sai lệch quá lớn" };
  }

  if (age > QR_EXPIRY_MS) {
    const secondsExpired = Math.round((age - QR_EXPIRY_MS) / 1000);
    return {
      valid: false,
      error: `Mã QR đã hết hạn (${secondsExpired}s trước)! Vui lòng quét mã mới đang hiển thị trên màn hình Kiosk.`,
    };
  }

  return {
    valid: true,
    kioskId: payload.k,
    timestamp: payload.t,
    nonce: payload.n,
  };
}

/**
 * 3. Xử lý quét mã chấm công của nhân viên:
 * - Xác thực token
 * - Nhận diện Vào ca / Ra ca tự động (Vào đầu - Ra cuối)
 * - Kiểm tra đi muộn / về sớm / tăng ca so với ca làm việc
 * - Ghi nhận Raw log (device: QR Chấm Công, verify_type: Mã QR Động)
 * - Đồng bộ tức thì sang Bảng tổng hợp công tháng & Supabase
 */
// Khóa chống quét đúp đồng thời trong bộ nhớ server (In-Memory Concurrency Lock)


export interface QrScanResult {
  success: boolean;
  alreadyProcessed?: boolean;
  error?: string;
  message?: string;
  requireFaceVerification?: boolean;
  challengeSession?: FaceChallengeSession;
  matchConfidence?: number;
  isLivenessVerified?: boolean;
  isEnrolledFirstTime?: boolean;
  scanType?: "CHECK_IN" | "CHECK_OUT";
  scanTypeLabel?: string;
  employee?: {
    id: string;
    code: string;
    name: string;
    department: string;
    position: string;
  } | CompanyEmployee;
  time?: string;
  date?: string;
  statusText?: string;
  statusType?: string;
  lateMinutes?: number;
  earlyMinutes?: number;
  otHours?: number;
  logId?: string;
  data?: unknown;
  punchTime?: string;
  punchDate?: string;
  machineStatus?: string;
}

const recentScansLockMap = new Map<string, { timestamp: number; result: QrScanResult }>();

export interface OvernightCheckoutEvaluation {
  isOvernightCheckoutForYesterday: boolean;
  isDuplicateAcrossMidnight: boolean;
  yesterdayDateStr: string;
  openInTime: string | null;
}

/**
 * Kiểm tra khi nhân viên quét QR lúc sáng sớm / rạng sáng (00:00 - 10:00)
 * xem có phải lượt Check-out ca qua đêm / tăng ca xuyên đêm của ngày hôm qua (D-1) hay không.
 */
export function evaluateOvernightCheckoutContext(params: {
  currentMinutes: number;
  currentTimeStr: string;
  todayStr: string;
  yesterdayStr: string;
  empTodayLogs: RawPunchLog[];
  empYesterdayLogs: RawPunchLog[];
  todayShift?: { firstHalfStart?: string; secondHalfEnd?: string } | null;
  yesterdayShift?: { firstHalfStart?: string; secondHalfEnd?: string; pairingMode?: string } | null;
}): OvernightCheckoutEvaluation {
  const {
    currentMinutes,
    currentTimeStr,
    yesterdayStr,
    empTodayLogs,
    empYesterdayLogs,
    todayShift,
    yesterdayShift,
  } = params;

  const emptyResult: OvernightCheckoutEvaluation = {
    isOvernightCheckoutForYesterday: false,
    isDuplicateAcrossMidnight: false,
    yesterdayDateStr: yesterdayStr,
    openInTime: null,
  };

  if (currentMinutes > 10 * 60 || empTodayLogs.length > 0 || empYesterdayLogs.length === 0) {
    return emptyResult;
  }

  const yStart = parseTimeStrToMinutes(yesterdayShift?.firstHalfStart);
  const yEnd = parseTimeStrToMinutes(yesterdayShift?.secondHalfEnd);
  const yesterdayIsNightShift = yStart !== null && yEnd !== null && yEnd <= yStart;
  const yesterdayHasExplicitDayShift = yStart !== null && yEnd !== null && yEnd > yStart;

  const sortedYesterday = [...empYesterdayLogs].sort((a, b) => a.time.localeCompare(b.time));
  const yPaired = pairPunchesForDay(sortedYesterday, [], {
    pairingMode: yesterdayShift?.pairingMode || "Vào đầu - Ra cuối",
    isNightShift: yesterdayIsNightShift,
    shift: yesterdayShift,
  });

  // Tìm lượt Vào chưa đóng cặp của ngày hôm qua
  const openInLog =
    yPaired.pairs.find((pr) => !pr.outLog)?.inLog ||
    (sortedYesterday.length === 1 &&
    !sortedYesterday.some((l) => l.machine_status === "Ra") &&
    (sortedYesterday[0].machine_status === "Vào" || !yesterdayHasExplicitDayShift)
      ? sortedYesterday[0]
      : undefined);

  if (!openInLog) {
    return emptyResult;
  }

  const openInMins = parseTimeStrToMinutes(openInLog.time) ?? 0;
  const todayStartMins = parseTimeStrToMinutes(todayShift?.firstHalfStart);
  const isBeforeTodayShiftStarts =
    todayStartMins === null || currentMinutes <= todayStartMins - 60;
  const isPreDawnCrossOver = currentMinutes < 6 * 60 && isBeforeTodayShiftStarts;

  // Hợp lệ để ghép về ca hôm qua nếu:
  // 1) Hôm qua là ca đêm (C3/CD) hoặc nhân viên vào từ tối >= 17:00
  // 2) Hoặc hiện tại đang là rạng sáng < 06:00 (tăng ca xuyên đêm từ ca ngày hôm qua) trước giờ vào ca hôm nay
  const qualifiesOvernight =
    yesterdayIsNightShift ||
    openInMins >= 17 * 60 ||
    isPreDawnCrossOver;

  if (!qualifiesOvernight) {
    return emptyResult;
  }

  const currentSec = parseTimeStrToSeconds(currentTimeStr) ?? currentMinutes * 60;
  const openInSec = parseTimeStrToSeconds(openInLog.time) ?? openInMins * 60;
  const elapsedAcrossMidnightSec = currentSec + 86400 - openInSec;
  if (elapsedAcrossMidnightSec < 15 * 60) {
    return {
      isOvernightCheckoutForYesterday: true,
      isDuplicateAcrossMidnight: true,
      yesterdayDateStr: yesterdayStr,
      openInTime: openInLog.time,
    };
  }

  return {
    isOvernightCheckoutForYesterday: true,
    isDuplicateAcrossMidnight: false,
    yesterdayDateStr: yesterdayStr,
    openInTime: openInLog.time,
  };
}

/**
 * Hàm lõi ghi nhận quẹt thẻ và đồng bộ chấm công
 */
async function executeAttendancePunchCore({
  employee,
  kioskId,
  verifyTypeName,
  deviceName,
  extraAuditNotes,
  sourceUser,
  clientIp,
  userAgent,
}: {
  employee: CompanyEmployee;
  kioskId: string;
  verifyTypeName: string;
  deviceName: string;
  extraAuditNotes?: string;
  sourceUser?: { id: string; username: string; full_name?: string } | null;
  clientIp?: string | null;
  userAgent?: string | null;
}): Promise<QrScanResult> {
  const lockKey = `emp-${employee.id}`;
  const nowMs = Date.now();
  const existingInFlight = inFlightScanLockMap.get(lockKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const existingLock = recentScansLockMap.get(lockKey);
  if (existingLock && nowMs - existingLock.timestamp < 5000) {
    return existingLock.result;
  }

  const executionPromise = (async (): Promise<QrScanResult> => {
    // 3. Xác định ngày và giờ hiện tại theo múi giờ Việt Nam (UTC+7)
    const now = new Date();
    const vnParts = getVnDateParts(now);
    const vnTimeStr = vnParts.timeStr;
    const todayStr = vnParts.dateStr;
    const vnDateObj = getVnDateObject(now);
    const currentMinutes = parseTimeStrToMinutes(vnTimeStr) ?? 8 * 60;

    // 4. Đọc song song lượt quẹt trong ngày (kèm ngày hôm qua nếu đang trong khung 00:00-10:00 để nhận diện Ra ca qua đêm) + cấu hình ca/lịch trình/phân công + đơn nghỉ đã duyệt
    const yesterdayStr = shiftVnDateString(todayStr, -1);
    const shouldCheckOvernight = currentMinutes <= 10 * 60;
    const [allWindowLogs, dynamicShifts, dynamicSchedules, dynamicAssignments, approvedLeavesWindow, supplementalShifts] = await Promise.all([
      getRawPunchLogs({
        fromDate: shouldCheckOvernight ? yesterdayStr : todayStr,
        toDate: todayStr,
        employeeId: employee.id,
        preserveAllPunches: true,
      }),
      getCompanyShifts(),
      getCompanySchedules(),
      getCompanyAssignments(),
      getLeaveRecords({ employeeId: employee.id }).catch(() => []),
      getSupplementalShifts(),
    ]);

    const matchesEmployeeLeave = (dateToMatch: string) =>
      approvedLeavesWindow.find(
        (l) =>
          (String(l.status) === "approved" || String(l.status) === "Đã duyệt") &&
          l.from_date <= dateToMatch &&
          dateToMatch <= l.to_date &&
          (l.employee_id === employee.id ||
            (l.employee_code && employee.employee_code && l.employee_code.toLowerCase() === employee.employee_code.toLowerCase()))
      ) || null;
    const todayApprovedLeave = matchesEmployeeLeave(todayStr);
    const todayLeaveSession = todayApprovedLeave?.session || null;

    const matchesEmployeeLog = (l: RawPunchLog) =>
      l.employee_id === employee.id ||
      (l.employee_code && employee.employee_code && l.employee_code.toLowerCase() === employee.employee_code.toLowerCase());

    const empTodayLogs = allWindowLogs
      .filter((l) => l.date === todayStr && matchesEmployeeLog(l))
      .sort((a, b) => a.time.localeCompare(b.time));
    const empYesterdayLogs = shouldCheckOvernight
      ? allWindowLogs.filter((l) => l.date === yesterdayStr && matchesEmployeeLog(l)).sort((a, b) => a.time.localeCompare(b.time))
      : [];

    // Xác định ca làm việc dự kiến theo lịch của nhân viên trước khi phân tích Vào/Ra
    const baseShiftRes = resolveEmployeeShift({
      empId: employee.id,
      employeeCode: employee.employee_code,
      dateObj: vnDateObj,
      dateStr: todayStr,
      timeIn: null,
      timeOut: null,
      shifts: dynamicShifts,
      schedules: dynamicSchedules,
      assignments: dynamicAssignments,
      supplementalShifts,
    });
    const baseScheduledShift = baseShiftRes.scheduledShiftObj || baseShiftRes.shiftObj;
    const yesterdayDateObj = new Date(vnDateObj.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayBaseShiftRes =
      shouldCheckOvernight && empYesterdayLogs.length > 0 && empTodayLogs.length === 0
        ? resolveEmployeeShift({
            empId: employee.id,
            employeeCode: employee.employee_code,
            dateObj: yesterdayDateObj,
            dateStr: yesterdayStr,
            timeIn: null,
            timeOut: null,
            shifts: dynamicShifts,
            schedules: dynamicSchedules,
            assignments: dynamicAssignments,
            supplementalShifts,
          })
        : null;
    const yesterdayBaseShift = yesterdayBaseShiftRes
      ? yesterdayBaseShiftRes.scheduledShiftObj || yesterdayBaseShiftRes.shiftObj
      : null;

    const overnightEval = evaluateOvernightCheckoutContext({
      currentMinutes,
      currentTimeStr: vnTimeStr,
      todayStr,
      yesterdayStr,
      empTodayLogs,
      empYesterdayLogs,
      todayShift: baseScheduledShift,
      yesterdayShift: yesterdayBaseShift
        ? {
            ...yesterdayBaseShift,
            pairingMode:
              yesterdayBaseShift.pairingMode ||
              dynamicShifts.find((s) => s.code === yesterdayBaseShift.code)?.pairingMode ||
              dynamicSchedules?.[0]?.inOutMode,
          }
        : null,
    });

    if (overnightEval.isOvernightCheckoutForYesterday && overnightEval.isDuplicateAcrossMidnight && overnightEval.openInTime) {
      return {
        success: true,
        alreadyProcessed: true,
        scanType: "CHECK_IN",
        scanTypeLabel: "VÀO CA",
        employee: {
          id: employee.id,
          code: employee.employee_code || "NV",
          name: employee.full_name,
          department: employee.department || "Phòng Kỹ Thuật",
          position: employee.position || "",
        },
        time: overnightEval.openInTime,
        date: yesterdayStr,
        statusText: `Đã ghi nhận Vào ca đêm (${overnightEval.openInTime})`,
        statusType: "on_time",
        message: `Bạn vừa chấm công Vào ca đêm ngày ${yesterdayStr} lúc ${overnightEval.openInTime}. Hệ thống giữ nguyên lần quét này và bỏ qua quét trùng trong 15 phút!`,
      };
    }

    const configuredPairingMode =
      baseScheduledShift.pairingMode ||
      dynamicShifts.find((s) => s.code === baseScheduledShift.code)?.pairingMode ||
      dynamicSchedules?.[0]?.inOutMode;
    const isMultiPairMode = configuredPairingMode === "Theo từng cặp vào ra";
    const currentSec = parseTimeStrToSeconds(vnTimeStr) ?? currentMinutes * 60;

    let firstInLog: RawPunchLog | null = null;
    let existingOutLog: RawPunchLog | undefined = undefined;
    let isCheckInScan = true;
    let isMissingMorningCheckIn = false;
    let missedMorningOutTimeForMetrics: string | null = null;
    let isMissingAfternoonCheckIn = false;
    let missedAfternoonOutTimeForMetrics: string | null = null;
    let isMissedMiddayOut = false;
    let multiPairIndex = 1;
    let punchTimeIn: string | null = vnTimeStr.slice(0, 5);
    let punchTimeOut: string | null = null;
    let pairsForMetrics: Array<{ inTime: string; outTime?: string | null }> | undefined = undefined;
    let finalCheckInTime: string | null = vnTimeStr;
    let finalCheckOutTime: string | null = null;
    const attendanceTargetDate = overnightEval.isOvernightCheckoutForYesterday ? yesterdayStr : todayStr;
    const attendanceTargetDateObj = overnightEval.isOvernightCheckoutForYesterday ? yesterdayDateObj : vnDateObj;

    if (overnightEval.isOvernightCheckoutForYesterday && overnightEval.openInTime) {
      isCheckInScan = false;
      isMissingMorningCheckIn = false;
      punchTimeIn = overnightEval.openInTime.slice(0, 5);
      punchTimeOut = vnTimeStr.slice(0, 5);
      finalCheckInTime = overnightEval.openInTime;
      finalCheckOutTime = vnTimeStr;
      pairsForMetrics = [{ inTime: punchTimeIn, outTime: punchTimeOut }];
    } else if (isMultiPairMode) {
      const lastTodayLog = empTodayLogs[empTodayLogs.length - 1];
      if (lastTodayLog) {
        const lastSec = parseTimeStrToSeconds(lastTodayLog.time) ?? (parseTimeStrToMinutes(lastTodayLog.time) ?? 0) * 60;
        if (Math.abs(currentSec - lastSec) < 15 * 60) {
          const isLastOut = lastTodayLog.machine_status === "Ra";
          return {
            success: true,
            alreadyProcessed: true,
            scanType: isLastOut ? "CHECK_OUT" : "CHECK_IN",
            scanTypeLabel: isLastOut ? "RA CA" : "VÀO CA",
            employee: {
              id: employee.id,
              code: employee.employee_code || "NV",
              name: employee.full_name,
              department: employee.department || "Phòng Kỹ Thuật",
              position: employee.position || "",
            },
            time: lastTodayLog.time,
            date: todayStr,
            statusText: `Đã ghi nhận ${isLastOut ? "Ra ca" : "Vào ca"} (${lastTodayLog.time})`,
            statusType: "on_time",
            message: `Bạn vừa chấm công ${isLastOut ? "Ra ca" : "Vào ca"} lúc ${lastTodayLog.time}. Hệ thống giữ nguyên lần quét này và bỏ qua quét trùng trong 15 phút!`,
          };
        }
      }

      const pairedBefore =
        empTodayLogs.length > 0
          ? pairPunchesForDay(empTodayLogs, [], {
              pairingMode: "Theo từng cặp vào ra",
              shift: baseScheduledShift,
              approvedLeaveSession: todayLeaveSession,
            })
          : null;
      const openPairIdx = pairedBefore ? pairedBefore.pairs.findIndex((p) => !p.outLog) : -1;

      // Kiểm tra trường hợp 3 lượt quét do quên quẹt Vào sáng: [Ra trưa (~11:33), Vào chiều (~13:00)] + lượt hiện tại (~17:05)
      const simulatedCheckOutLogs: RawPunchLog[] = [
        ...empTodayLogs,
        {
          id: "pending-scan",
          employee_id: employee.id,
          employee_code: employee.employee_code || "NV",
          employee_name: employee.full_name,
          department: employee.department || "Phòng Kỹ Thuật",
          date: todayStr,
          time: vnTimeStr,
          timestamp: toVnIsoTimestamp(todayStr, vnTimeStr),
          device: deviceName,
          machine_status: "Tự động",
          verify_type: verifyTypeName,
          source: "machine",
          created_at: new Date().toISOString(),
        },
      ];
      const splitMissingInCheck =
        empTodayLogs.length === 2
          ? pairPunchesForDay(simulatedCheckOutLogs, [], {
              pairingMode: "Theo từng cặp vào ra",
              shift: baseScheduledShift,
              approvedLeaveSession: todayLeaveSession,
            })
          : null;

      const isAfternoonInAfterMissedLunchOut = (() => {
        if (empTodayLogs.length !== 1 || todayLeaveSession === "Buổi sáng" || todayLeaveSession === "Buổi chiều") {
          return false;
        }
        const firstLog = empTodayLogs[0];
        if (firstLog.machine_status === "Ra") return false;
        const s1 = parseTimeStrToMinutes(baseScheduledShift.firstHalfStart);
        const e1 = parseTimeStrToMinutes(baseScheduledShift.firstHalfEnd);
        const s2 = parseTimeStrToMinutes(baseScheduledShift.secondHalfStart);
        const log1M = parseTimeStrToMinutes(firstLog.time);
        const scanM = parseTimeStrToMinutes(vnTimeStr);
        if (s1 === null || e1 === null || s2 === null || log1M === null || scanM === null) return false;
        if (e1 <= s1 || s2 <= e1 || s2 - e1 > 180) return false;
        const firstHalfMid = Math.round((s1 + e1) / 2);
        const p2Lower = Math.max(e1 + 15, s2 - 45);
        return log1M < firstHalfMid && log1M <= e1 - 30 && scanM - log1M >= 60 && scanM >= p2Lower && scanM <= s2 + 90;
      })();

      if (splitMissingInCheck?.missedMorningOutLog) {
        isCheckInScan = false;
        isMissingMorningCheckIn = true;
        multiPairIndex = 2;
      } else if (splitMissingInCheck?.missedAfternoonOutLog) {
        isCheckInScan = false;
        isMissingAfternoonCheckIn = true;
        multiPairIndex = 2;
      } else if (splitMissingInCheck?.missedMiddayOut) {
        isCheckInScan = false;
        isMissedMiddayOut = true;
        multiPairIndex = 2;
      } else if (isAfternoonInAfterMissedLunchOut) {
        isCheckInScan = true;
        isMissedMiddayOut = true;
        multiPairIndex = 2;
      } else if (openPairIdx >= 0) {
        isCheckInScan = false;
        multiPairIndex = openPairIdx + 1;
      } else if (empTodayLogs.length === 0) {
        const inferredFirstRole = inferSinglePunchRoleByShift({
          punchTime: vnTimeStr,
          shift: baseScheduledShift,
          approvedLeaveSession: todayLeaveSession,
        });
        isCheckInScan = inferredFirstRole !== "Ra";
        isMissingMorningCheckIn = !isCheckInScan;
        multiPairIndex = 1;
      } else {
        isCheckInScan = true;
        multiPairIndex = (pairedBefore?.pairs.length || 0) + 1;
      }

      const pendingStatus: "Vào" | "Ra" = isCheckInScan ? "Vào" : "Ra";
      const simulatedLogs: RawPunchLog[] = [
        ...empTodayLogs,
        {
          id: "pending-scan",
          employee_id: employee.id,
          employee_code: employee.employee_code || "NV",
          employee_name: employee.full_name,
          department: employee.department || "Phòng Kỹ Thuật",
          date: todayStr,
          time: vnTimeStr,
          timestamp: toVnIsoTimestamp(todayStr, vnTimeStr),
          device: deviceName,
          machine_status: pendingStatus,
          verify_type: verifyTypeName,
          source: "machine",
          created_at: new Date().toISOString(),
        },
      ];
      const pairedAfter = pairPunchesForDay(simulatedLogs, [], {
        pairingMode: "Theo từng cặp vào ra",
        shift: baseScheduledShift,
        approvedLeaveSession: todayLeaveSession,
      });

      punchTimeIn = pairedAfter.effectiveIn ? pairedAfter.effectiveIn.time.slice(0, 5) : null;
      punchTimeOut = pairedAfter.effectiveOut ? pairedAfter.effectiveOut.time.slice(0, 5) : null;
      finalCheckInTime = pairedAfter.effectiveIn?.time ?? (isCheckInScan ? vnTimeStr : null);
      finalCheckOutTime = pairedAfter.effectiveOut?.time ?? (!isCheckInScan ? vnTimeStr : null);
      if (pairedAfter.missedMorningOutLog) {
        isMissingMorningCheckIn = true;
        missedMorningOutTimeForMetrics = pairedAfter.missedMorningOutLog.time.slice(0, 5);
      }
      if (pairedAfter.missedAfternoonOutLog) {
        isMissingAfternoonCheckIn = true;
        missedAfternoonOutTimeForMetrics = pairedAfter.missedAfternoonOutLog.time.slice(0, 5);
      }
      if (pairedAfter.missedMiddayOut) {
        isMissedMiddayOut = true;
      }
      pairsForMetrics = pairedAfter.pairs.map((pr) => ({
        inTime: pr.inLog.time.slice(0, 5),
        outTime: pr.outLog ? pr.outLog.time.slice(0, 5) : null,
      }));
    } else {
      if (empTodayLogs.length === 1) {
        const onlyLog = empTodayLogs[0];
        const onlyLogIsOut =
          onlyLog.machine_status === "Ra" ||
          inferSinglePunchRoleByShift({
            punchTime: onlyLog.time,
            shift: baseScheduledShift,
            approvedLeaveSession: todayLeaveSession,
          }) === "Ra";
        if (onlyLogIsOut) {
          existingOutLog = onlyLog;
        } else {
          firstInLog = onlyLog;
        }
      } else if (empTodayLogs.length > 1) {
        const inLogs = empTodayLogs.filter((l) => l.machine_status === "Vào");
        firstInLog = inLogs.length > 0 ? inLogs[0] : empTodayLogs.find((l) => l.machine_status !== "Ra") || null;
        existingOutLog = empTodayLogs.slice().reverse().find((l) => l.machine_status === "Ra");
      }

      // 4.1 Chống quét trùng cùng thời điểm vào ca (thống nhất ngưỡng 15 phút = 900 giây)
      if (firstInLog) {
        const firstInSec = parseTimeStrToSeconds(firstInLog.time) ?? (parseTimeStrToMinutes(firstInLog.time) ?? 0) * 60;
        const diffFromInSec = Math.abs(currentSec - firstInSec);

        if (diffFromInSec < 15 * 60) {
          return {
            success: true,
            alreadyProcessed: true,
            scanType: "CHECK_IN",
            scanTypeLabel: "VÀO CA",
            employee: {
              id: employee.id,
              code: employee.employee_code || "NV",
              name: employee.full_name,
              department: employee.department || "Phòng Kỹ Thuật",
              position: employee.position || "",
            },
            time: firstInLog.time,
            date: todayStr,
            statusText: `Đã ghi nhận Vào ca (${firstInLog.time})`,
            statusType: "on_time",
            message: `Bạn đã chấm công Vào ca lúc ${firstInLog.time}. Hệ thống giữ nguyên lần quét đầu tiên và bỏ qua các lần quét trùng trong 15 phút!`,
          };
        }
      }

      // 5. Nếu chưa có lượt Vào -> canh theo khung giờ ca để phân biệt VÀO hay RA.
      //    Nếu đã có 2 lượt [Ra trưa, Vào chiều] và quét lượt 3 cuối ca -> nhận diện là RA CA (thiếu Vào sáng).
      const simulatedSplitCheck =
        empTodayLogs.length === 2
          ? pairPunchesForDay(
              [
                ...empTodayLogs,
                {
                  id: "pending-scan",
                  employee_id: employee.id,
                  employee_code: employee.employee_code || "NV",
                  employee_name: employee.full_name,
                  department: employee.department || "Phòng Kỹ Thuật",
                  date: todayStr,
                  time: vnTimeStr,
                  timestamp: toVnIsoTimestamp(todayStr, vnTimeStr),
                  device: deviceName,
                  machine_status: "Tự động",
                  verify_type: verifyTypeName,
                  source: "machine",
                  created_at: new Date().toISOString(),
                },
              ],
              [],
              {
                pairingMode: configuredPairingMode || "Vào đầu - Ra cuối",
                shift: baseScheduledShift,
                approvedLeaveSession: todayLeaveSession,
              }
            )
          : null;

      if (simulatedSplitCheck?.missedMorningOutLog) {
        isCheckInScan = false;
        isMissingMorningCheckIn = true;
        missedMorningOutTimeForMetrics = simulatedSplitCheck.missedMorningOutLog.time.slice(0, 5);
        punchTimeIn = simulatedSplitCheck.effectiveIn ? simulatedSplitCheck.effectiveIn.time.slice(0, 5) : null;
        punchTimeOut = vnTimeStr.slice(0, 5);
        finalCheckInTime = simulatedSplitCheck.effectiveIn?.time ?? null;
        finalCheckOutTime = vnTimeStr;
      } else {
        const inferredCurrentRole = inferSinglePunchRoleByShift({
          punchTime: vnTimeStr,
          shift: baseScheduledShift,
          approvedLeaveSession: todayLeaveSession,
        });
        isCheckInScan = firstInLog ? false : inferredCurrentRole !== "Ra";
        isMissingMorningCheckIn = !isCheckInScan && !firstInLog;
        punchTimeIn = isCheckInScan
          ? vnTimeStr.slice(0, 5)
          : firstInLog
          ? firstInLog.time.slice(0, 5)
          : null;
        punchTimeOut = isCheckInScan ? null : vnTimeStr.slice(0, 5);
        finalCheckInTime = isCheckInScan ? vnTimeStr : (firstInLog?.time ?? null);
        finalCheckOutTime = isCheckInScan
          ? existingOutLog && existingOutLog.time >= vnTimeStr
            ? existingOutLog.time
            : null
          : vnTimeStr;
      }
    }

    const targetApprovedLeave = overnightEval.isOvernightCheckoutForYesterday
      ? matchesEmployeeLeave(yesterdayStr)
      : todayApprovedLeave;
    const targetApprovedLeaveArg = targetApprovedLeave
      ? {
          workWeight: targetApprovedLeave.session === "Buổi sáng" || targetApprovedLeave.session === "Buổi chiều" ? 0.5 : 1.0,
          isPaidLeave: targetApprovedLeave.is_paid_leave !== false,
          session: targetApprovedLeave.session,
        }
      : null;

    const { shiftCode, shiftObj } = resolveEmployeeShift({
      empId: employee.id,
      employeeCode: employee.employee_code,
      dateObj: attendanceTargetDateObj,
      dateStr: attendanceTargetDate,
      timeIn: punchTimeIn,
      timeOut: punchTimeOut,
      shifts: dynamicShifts,
      schedules: dynamicSchedules,
      assignments: dynamicAssignments,
      supplementalShifts,
      missedMorningOutTime: missedMorningOutTimeForMetrics,
      approvedLeave: targetApprovedLeaveArg,
    });

    const metrics = calculateUnifiedDayAttendance({
      inTime: punchTimeIn,
      outTime: punchTimeOut,
      pairs: pairsForMetrics,
      shift: shiftObj,
      enableUnscheduledOt: overnightEval.isOvernightCheckoutForYesterday,
      missedMorningOutTime: missedMorningOutTimeForMetrics,
      missedAfternoonOutTime: missedAfternoonOutTimeForMetrics,
      missedMiddayOut: isMissedMiddayOut,
      approvedLeave: targetApprovedLeaveArg,
    });

    let scanType: "CHECK_IN" | "CHECK_OUT" = "CHECK_IN";
    let machineStatus: "Vào" | "Ra" = "Vào";
    let statusText = `Đúng giờ (${shiftObj.name} [${shiftCode}])`;
    let statusType: "on_time" | "late" | "early_leave" = "on_time";
    const lateMinutes = metrics.lateMinutes;
    const earlyMinutes = metrics.earlyMinutes;
    const otHours = metrics.otHours;

    const singleSplitHalf = classifySinglePunchHalfOnSplitShift({
      inTime: punchTimeIn,
      outTime: punchTimeOut,
      shift: shiftObj,
      approvedLeaveSession: targetApprovedLeaveArg?.isPaidLeave ? targetApprovedLeaveArg.session : null,
    });

    const qrStartHHmm = (shiftObj.firstHalfStart || "07:30").slice(0, 5);
    const qrMiddayOutHHmm = (
      shiftObj.firstHalfEnd && shiftObj.firstHalfEnd !== "00:00:00"
        ? shiftObj.firstHalfEnd
        : shiftObj.secondHalfEnd || "11:30"
    ).slice(0, 5);
    const qrAfternoonInHHmm = (
      shiftObj.secondHalfStart && shiftObj.secondHalfStart !== "00:00:00"
        ? shiftObj.secondHalfStart
        : shiftObj.firstHalfStart || "13:00"
    ).slice(0, 5);

    if (isCheckInScan) {
      scanType = "CHECK_IN";
      machineStatus = "Vào";
      if (isMissedMiddayOut) {
        statusText = `Vào lượt 2 (Quên ra lúc ${qrMiddayOutHHmm} - ${shiftObj.name} [${shiftCode}])`;
      } else if (singleSplitHalf?.kind === "afternoon_in") {
        statusText =
          lateMinutes > 0
            ? `Vào lượt 2 (Đi muộn ${lateMinutes}p • Sáng nghỉ KL - ${shiftObj.name} [${shiftCode}])`
            : `Vào lượt 2 (${shiftObj.name} [${shiftCode}] • Sáng nghỉ KL)`;
        statusType = lateMinutes > 0 ? "late" : "on_time";
      } else if (isMultiPairMode && multiPairIndex > 1) {
        statusText = `Vào lượt ${multiPairIndex} (${shiftObj.name} [${shiftCode}])`;
      } else if (lateMinutes > 0) {
        statusText = `Đi muộn ${lateMinutes}p (${shiftObj.name} [${shiftCode}])`;
        statusType = "late";
      }
    } else {
      scanType = "CHECK_OUT";
      machineStatus = "Ra";
      if (isMissingMorningCheckIn && singleSplitHalf?.kind === "morning_out") {
        statusText =
          earlyMinutes > 0
            ? `Về sớm ${earlyMinutes}p • Quên vào lúc ${qrStartHHmm} (${shiftObj.name} [${shiftCode}] • Chiều nghỉ KL)`
            : `Ra ca sáng • Quên vào lúc ${qrStartHHmm} (${shiftObj.name} [${shiftCode}] • Chiều nghỉ KL)`;
        statusType = earlyMinutes > 0 ? "early_leave" : "on_time";
      } else if (isMissingMorningCheckIn) {
        statusText =
          earlyMinutes > 0
            ? `Về sớm ${earlyMinutes}p • Quên vào lúc ${qrStartHHmm} (${shiftObj.name} [${shiftCode}])`
            : `Ra ca (Quên vào lúc ${qrStartHHmm} - ${shiftObj.name} [${shiftCode}])`;
        statusType = earlyMinutes > 0 ? "early_leave" : "on_time";
      } else if (isMissingAfternoonCheckIn) {
        statusText =
          earlyMinutes > 0
            ? `Về sớm ${earlyMinutes}p • Quên vào lúc ${qrAfternoonInHHmm} (${shiftObj.name} [${shiftCode}])`
            : `Ra ca (Quên vào lúc ${qrAfternoonInHHmm} - ${shiftObj.name} [${shiftCode}])`;
        statusType = earlyMinutes > 0 ? "early_leave" : "on_time";
      } else if (isMissedMiddayOut) {
        statusText =
          earlyMinutes > 0
            ? `Về sớm ${earlyMinutes}p • Quên ra lúc ${qrMiddayOutHHmm} (${shiftObj.name} [${shiftCode}])`
            : `Ra ca (Quên ra lúc ${qrMiddayOutHHmm} - ${shiftObj.name} [${shiftCode}])`;
        statusType = earlyMinutes > 0 ? "early_leave" : "on_time";
      } else if (isMultiPairMode && multiPairIndex === 1) {
        const firstEndM = parseTimeStrToMinutes(shiftObj.firstHalfEnd);
        const secondStartM = parseTimeStrToMinutes(shiftObj.secondHalfStart);
        const outM = parseTimeStrToMinutes(vnTimeStr);
        const isMiddayBreakOut =
          firstEndM !== null &&
          secondStartM !== null &&
          outM !== null &&
          outM >= firstEndM - (shiftObj.allowEarlyMinutes ?? 5) &&
          outM <= secondStartM + 30;
        if (isMiddayBreakOut) {
          statusText = `Ra lượt 1 (Nghỉ giữa ca - ${shiftObj.name} [${shiftCode}])`;
          statusType = "on_time";
        } else if (earlyMinutes > 0) {
          statusText = `Về sớm ${earlyMinutes}p (${shiftObj.name} [${shiftCode}])`;
          statusType = "early_leave";
        } else if (otHours > 0) {
          statusText = `Tăng ca (+${otHours}h OT - ${shiftObj.name} [${shiftCode}])`;
          statusType = "on_time";
        } else {
          statusText = `Ra lượt 1 (${shiftObj.name} [${shiftCode}])`;
        }
      } else if (earlyMinutes > 0) {
        statusText = `Về sớm ${earlyMinutes}p (${shiftObj.name} [${shiftCode}])`;
        statusType = "early_leave";
      } else if (otHours > 0) {
        statusText = `Tăng ca (+${otHours}h OT - ${shiftObj.name} [${shiftCode}])`;
        statusType = "on_time";
      } else if (isMultiPairMode) {
        statusText = `Ra lượt ${multiPairIndex} (${shiftObj.name} [${shiftCode}])`;
      }
    }

    if (
      shiftCode === "CBS" &&
      lateMinutes === 0 &&
      earlyMinutes === 0 &&
      otHours === 0 &&
      isTimeWithinSupplementalWindow(vnTimeStr, shiftObj.firstHalfStart, shiftObj.secondHalfEnd)
    ) {
      const suppRange = `${shiftObj.firstHalfStart.slice(0, 5)} - ${shiftObj.secondHalfEnd.slice(0, 5)}`;
      statusType = "on_time";
      statusText = isCheckInScan
        ? `Hợp lệ • Vào Ca bổ sung [CBS] (${suppRange})`
        : `Hợp lệ • Ra Ca bổ sung [CBS] (${suppRange})`;
    }

    const isProxyScan = Boolean(sourceUser && sourceUser.id && sourceUser.id !== employee.id);
    const noteParts: string[] = [];
    if (overnightEval.isOvernightCheckoutForYesterday) {
      noteParts.push(`Ra ca qua đêm (ghép ca ngày ${yesterdayStr})`);
    }
    if (extraAuditNotes) {
      noteParts.push(extraAuditNotes);
    }
    if (isProxyScan) {
      noteParts.push(`Quét hộ bởi ${sourceUser?.full_name || sourceUser?.username}`);
    }
    if (clientIp) {
      noteParts.push(`IP: ${clientIp}`);
    }
    if (userAgent) {
      noteParts.push(`UA: ${userAgent.slice(0, 60)}`);
    }
    const auditNote = noteParts.length > 0 ? noteParts.join(" | ") : undefined;

    // 6. Lưu bản ghi quẹt thẻ thô
    const targetLogId = !isMultiPairMode && !isCheckInScan && existingOutLog ? existingOutLog.id : undefined;

    const newLog = await saveRawPunchLog(
      {
        id: targetLogId,
        employee_id: employee.id,
        employee_code: employee.employee_code || "NV",
        employee_name: employee.full_name,
        department: employee.department || "Phòng Kỹ Thuật",
        date: todayStr,
        time: vnTimeStr,
        timestamp: toVnIsoTimestamp(todayStr, vnTimeStr),
        device: deviceName,
        machine_status: machineStatus,
        verify_type: verifyTypeName,
        source: "machine",
        note: auditNote,
      },
      { knownEmpDayLogs: empTodayLogs, allowMultiPunch: isMultiPairMode }
    );

    // 7. Đồng bộ 1 dòng cham_cong trong ngày (vào attendanceTargetDate — ngày D-1 nếu là Ra ca qua đêm)
    const nowVnIso = toVnIsoTimestamp(todayStr, vnTimeStr);
    const singleAttendance: AttendanceRecord = {
      id: `att-${employee.id}-${attendanceTargetDate}`,
      employee_id: employee.id,
      employee_code: employee.employee_code || "NV",
      employee_name: employee.full_name,
      department: employee.department || "Phòng Kỹ Thuật",
      date: attendanceTargetDate,
      check_in_time: finalCheckInTime,
      check_out_time: finalCheckOutTime,
      status: lateMinutes > 0 ? "late" : earlyMinutes > 0 ? "early_leave" : "on_time",
      work_hours: metrics.workHours,
      work_day: metrics.workDay,
      ot_hours: metrics.otHours,
      shift_code: shiftCode,
      leave_type: targetApprovedLeave?.leave_type || null,
      is_paid_leave: Boolean(targetApprovedLeave && targetApprovedLeave.is_paid_leave !== false),
      late_minutes: lateMinutes,
      early_minutes: earlyMinutes,
      note: statusText,
      created_at: nowVnIso,
      updated_at: nowVnIso,
    };

    try {
      const store = ensureDataFile();
      const idx = store.attendance.findIndex(
        (a) => a.id === singleAttendance.id || (a.employee_id === employee.id && a.date === attendanceTargetDate)
      );
      if (idx >= 0) {
        store.attendance[idx] = { ...store.attendance[idx], ...singleAttendance };
      } else {
        store.attendance.unshift(singleAttendance);
      }
      saveDataFile(store);
    } catch (fileErr) {
      console.warn("Lỗi lưu cache local attendance sau QR scan:", fileErr);
    }

    if (isSqlServerConfigured()) {
      const sqlSynced = await syncSingleAttendanceToSql(singleAttendance);
      if (!sqlSynced) {
        return {
          success: false,
          error: "Không thể đồng bộ bản ghi chấm công xuống SQL Server. Vui lòng thử quét lại!",
        };
      }
    }

    // 8. Đưa vào danh sách lượt quét gần nhất của Kiosk
    const recentItem: RecentScanItem = {
      id: newLog.id,
      employee_id: employee.id,
      employee_code: employee.employee_code || "NV",
      employee_name: employee.full_name,
      department: employee.department || "Phòng Kỹ Thuật",
      time: vnTimeStr,
      date: todayStr,
      scan_type: scanType,
      status_text: statusText,
      created_at: nowVnIso,
    };

    recentScansCache = [recentItem, ...recentScansCache.slice(0, 19)];

    const scanResult: QrScanResult = {
      success: true,
      scanType,
      scanTypeLabel: scanType === "CHECK_IN" ? "VÀO CA" : "RA CA",
      employee: {
        id: employee.id,
        code: employee.employee_code || "NV",
        name: employee.full_name,
        department: employee.department || "Phòng Kỹ Thuật",
        position: employee.position || "",
      },
      time: vnTimeStr,
      date: attendanceTargetDate,
      statusText,
      statusType,
      lateMinutes,
      earlyMinutes,
      otHours,
      logId: newLog.id,
      message: overnightEval.isOvernightCheckoutForYesterday
        ? `Chấm công RA CA qua đêm thành công (ghép vào ca ngày ${yesterdayStr}): ${employee.full_name} lúc ${vnTimeStr} - ${statusText}`
        : isMissingMorningCheckIn
        ? `Ghi nhận RA CA lúc ${vnTimeStr}: ${employee.full_name} (${shiftObj.name} [${shiftCode}]). Lưu ý: Bạn chưa có lượt chấm công VÀO ca đầu giờ!`
        : isMultiPairMode
        ? `Chấm công ${scanType === "CHECK_IN" ? "VÀO" : "RA"} (Cặp ${multiPairIndex}) thành công: ${employee.full_name} lúc ${vnTimeStr} - ${statusText}`
        : !isCheckInScan && existingOutLog
        ? `Đã cập nhật giờ Ra mới nhất: ${employee.full_name} lúc ${vnTimeStr} - ${statusText}`
        : `Chấm công ${scanType === "CHECK_IN" ? "VÀO" : "RA"} thành công: ${employee.full_name} lúc ${vnTimeStr} - ${statusText}`,
    };

    recentScansLockMap.set(lockKey, { timestamp: Date.now(), result: scanResult });
    return scanResult;
  })();

  inFlightScanLockMap.set(lockKey, executionPromise);
  try {
    return await executionPromise;
  } finally {
    inFlightScanLockMap.delete(lockKey);
  }
}

export async function processQrAttendanceScan({
  token,
  employeeId,
  employeeCode,
  sourceUser,
  clientIp,
  userAgent,
  requireFaceVerification = false,
}: {
  token: string;
  employeeId?: string;
  employeeCode?: string;
  sourceUser?: {
    id: string;
    username: string;
    employee_code?: string;
    full_name?: string;
  } | null;
  clientIp?: string | null;
  userAgent?: string | null;
  requireFaceVerification?: boolean;
}): Promise<QrScanResult> {
  // 0. Kiểm tra chính sách mạng công ty (nếu cấu hình ATTENDANCE_ALLOWED_IPS)
  const netPolicy = checkAttendanceNetworkPolicy(clientIp);
  if (!netPolicy.allowed) {
    return {
      success: false,
      error: netPolicy.reason || "Thiết bị không nằm trong mạng chấm công hợp lệ.",
    };
  }

  // 1. Kiểm tra mã QR
  const tokenCheck = verifyDynamicQrToken(token);
  if (!tokenCheck.valid) {
    return {
      success: false,
      error: tokenCheck.error || "Mã QR không hợp lệ hoặc đã hết hạn",
    };
  }

  // 2. Tìm nhân viên thực hiện quét
  const targetId = employeeId || sourceUser?.id;
  const targetCode = employeeCode || sourceUser?.employee_code;
  const primaryLookup = targetId || targetCode || sourceUser?.username || "";

  let employee: CompanyEmployee | undefined;
  if (primaryLookup) {
    const quickMatch = await getEmployeeByUsername(primaryLookup);
    if (quickMatch) {
      const rUpper = String(quickMatch.role || "").toUpperCase();
      if (rUpper !== "SUPER_ADMIN" && quickMatch.username !== "admin" && quickMatch.employee_code !== "ADMIN01") {
        employee = quickMatch;
      }
    }
  }

  if (!employee) {
    const employees = await getEmployees();
    if (targetId) {
      employee = employees.find(
        (e) =>
          e.id === targetId ||
          e.employee_code === targetId ||
          e.attendance_code === targetId ||
          e.username === targetId
      );
    }
    if (!employee && targetCode) {
      const lowerCode = targetCode.toLowerCase();
      employee = employees.find(
        (e) =>
          e.employee_code?.toLowerCase() === lowerCode ||
          e.attendance_code?.toLowerCase() === lowerCode ||
          e.username.toLowerCase() === lowerCode
      );
    }
    if (!employee && sourceUser?.username) {
      employee = employees.find(
        (e) => e.username.toLowerCase() === sourceUser.username.toLowerCase()
      );
    }
  }

  if (!employee) {
    return {
      success: false,
      error: "Không tìm thấy thông tin nhân viên trong hệ thống!",
    };
  }

  // 2.1 Kiểm tra chống replay Nonce
  const nowMs = Date.now();
  cleanupExpiredQrNonces(nowMs);
  if (tokenCheck.nonce) {
    const strictGlobal = process.env.STRICT_ONE_TIME_QR_NONCE === "true";
    const nonceKey = strictGlobal
      ? `${tokenCheck.kioskId}:${tokenCheck.nonce}`
      : `${tokenCheck.kioskId}:${tokenCheck.nonce}:${employee.id}`;
    const existingExp = usedQrNonceMap.get(nonceKey);
    if (existingExp && existingExp > nowMs) {
      return {
        success: false,
        error: "Mã QR này đã được quét trước đó! Vui lòng đợi mã QR mới hiển thị trên màn hình Kiosk.",
      };
    }
    if (!requireFaceVerification) {
      usedQrNonceMap.set(nonceKey, nowMs + QR_EXPIRY_MS + 5000);
    }
  }

  // 2.1.1 BƯỚC 1 CỦA QUY TRÌNH 2 BƯỚC ZERO-TRUST:
  // Nếu yêu cầu xác thực khuôn mặt (chống 1 người mang 3 điện thoại chấm công hộ)
  if (requireFaceVerification) {
    const challengeSession = createFaceChallengeSession({
      employee,
      kioskId: tokenCheck.kioskId || "kiosk-reception",
      qrNonce: tokenCheck.nonce || "nonce",
    });

    return {
      success: true,
      requireFaceVerification: true,
      challengeSession,
      employee: {
        id: employee.id,
        code: employee.employee_code || "NV",
        name: employee.full_name,
        department: employee.department || "Phòng Kỹ Thuật",
        position: employee.position || "",
      },
    };
  }

  // Nếu không kích hoạt xác thực khuôn mặt (legacy hoặc admin bypass): Thực thi trực tiếp
  const deviceName = `QR Chấm Công (${tokenCheck.kioskId || "kiosk"})`;
  return executeAttendancePunchCore({
    employee,
    kioskId: tokenCheck.kioskId || "kiosk",
    verifyTypeName: "Mã QR Động",
    deviceName,
    sourceUser,
    clientIp,
    userAgent,
  });
}

/**
 * 3.1 BƯỚC 2: Xử lý xác thực khuôn mặt sinh trắc học và hoàn tất chấm công
 * Chặn đứng triệt để gian lận 1 người cầm 3 điện thoại chấm công hộ
 */
export async function processFinalAttendanceAfterBiometric({
  challengeToken,
  faceImage,
  biometricVector,
  frames = [],
  clientIp,
  userAgent,
}: {
  challengeToken: string;
  faceImage: string;
  biometricVector?: number[];
  frames?: string[];
  clientIp?: string | null;
  userAgent?: string | null;
}): Promise<QrScanResult> {
  // 1. Xác thực tính hợp lệ của Challenge Token
  const tokenCheck = verifyFaceChallengeToken(challengeToken);
  if (!tokenCheck.valid || !tokenCheck.payload) {
    return {
      success: false,
      error: tokenCheck.error || "Phiên thử thách khuôn mặt không hợp lệ hoặc đã hết hạn!",
    };
  }

  const payload = tokenCheck.payload;

  // 2. Kiểm tra IP mạng (nếu có chính sách)
  const netPolicy = checkAttendanceNetworkPolicy(clientIp);
  if (!netPolicy.allowed) {
    return {
      success: false,
      error: netPolicy.reason || "Thiết bị không nằm trong mạng chấm công hợp lệ.",
    };
  }

  // 3. Tìm nhân viên sở hữu phiên (Ưu tiên tra cứu trực tiếp theo ID/Code để giảm độ trễ)
  let employee: CompanyEmployee | null = await getEmployeeByUsername(payload.eid);
  if (!employee && payload.ecode) {
    employee = await getEmployeeByUsername(payload.ecode);
  }

  // Chỉ nạp toàn bộ danh sách khi cần kiểm tra chống trùng lặp 1:N lúc đăng ký FaceID lần đầu
  let employees: CompanyEmployee[] | undefined = undefined;
  if (!employee || !employee.face_data) {
    employees = await getEmployees();
    if (!employee) {
      employee = employees.find((e) => e.id === payload.eid || e.employee_code === payload.ecode) || null;
    }
  }

  if (!employee) {
    return {
      success: false,
      error: "Không tìm thấy thông tin nhân viên tương ứng với phiên xác thực!",
    };
  }

  // 4. Đối chiếu sinh trắc học khuôn mặt và kiểm tra Liveness
  const biometricResult = await verifyEmployeeFaceBiometric({
    employee,
    faceImage,
    biometricVector,
    frames,
    challengeSession: payload,
    allEmployees: employees,
  });

  if (!biometricResult.success) {
    return {
      success: false,
      matchConfidence: biometricResult.matchConfidence,
      isLivenessVerified: biometricResult.isLivenessVerified,
      error: biometricResult.error || "Xác thực khuôn mặt thất bại!",
    };
  }

  // 5. Đánh dấu phiên đã hoàn tất để chống Replay
  markFaceChallengeCompleted(payload.sid);

  // 6. Cập nhật mẫu FaceID: Đăng ký lần đầu HOẶC Tự động học thích nghi (Adaptive Biometric Learning)
  if (biometricResult.isEnrolledFirstTime && biometricResult.attendanceResult) {
    const attRes = biometricResult.attendanceResult as { enrolledFaceData: string; enrolledAt: string };
    try {
      await updateEmployee(employee.id, {
        face_data: attRes.enrolledFaceData,
        face_enrolled_at: attRes.enrolledAt,
      });
      employee.face_data = attRes.enrolledFaceData;
      employee.face_enrolled_at = attRes.enrolledAt;
    } catch (saveErr) {
      console.warn("Lỗi lưu mẫu khuôn mặt mới vào nhân viên:", saveErr);
    }
  } else if (
    biometricResult.attendanceResult &&
    (biometricResult.attendanceResult as { updatedEnrolledData?: string }).updatedEnrolledData
  ) {
    // Tự động thích nghi khuôn mặt chính chủ theo thời gian (Adaptive Learning)
    const updatedData = (biometricResult.attendanceResult as { updatedEnrolledData?: string }).updatedEnrolledData;
    if (updatedData) {
      updateEmployee(employee.id, { face_data: updatedData }).catch(() => {});
      employee.face_data = updatedData;
    }
  }

  // Khóa QR nonce sau khi đã hoàn thành xác thực khuôn mặt
  if (payload.qnonce) {
    const strictGlobal = process.env.STRICT_ONE_TIME_QR_NONCE === "true";
    const nonceKey = strictGlobal
      ? `${payload.kid}:${payload.qnonce}`
      : `${payload.kid}:${payload.qnonce}:${employee.id}`;
    usedQrNonceMap.set(nonceKey, Date.now() + QR_EXPIRY_MS + 5000);
  }

  // 7. Thực thi ghi nhận chấm công với chữ ký verify_type là FaceID
  const kioskId = payload.kid || "kiosk";
  const punchResult = await executeAttendancePunchCore({
    employee,
    kioskId,
    verifyTypeName: "Mã QR + Khuôn mặt (FaceID)",
    deviceName: `QR Kiosk + FaceID (${kioskId})`,
    extraAuditNotes: `FaceID: ${biometricResult.matchConfidence}% khớp | ${biometricResult.isEnrolledFirstTime ? 'Đăng ký FaceID lần đầu' : 'Liveness: Đạt'}`,
    clientIp,
    userAgent,
  });

  return {
    ...punchResult,
    matchConfidence: biometricResult.matchConfidence,
    isLivenessVerified: biometricResult.isLivenessVerified,
    isEnrolledFirstTime: biometricResult.isEnrolledFirstTime,
    message: biometricResult.isEnrolledFirstTime
      ? `${biometricResult.message} ${punchResult.message || ""}`
      : punchResult.message,
  };
}

/**
 * 4. Lấy danh sách lượt quét gần nhất cho màn hình Kiosk
 */
export function getRecentKioskScans(): RecentScanItem[] {
  return recentScansCache;
}
