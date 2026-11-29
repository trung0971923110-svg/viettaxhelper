import crypto from "crypto";
import {
  ensureDataFile,
  saveDataFile,
  getEmployees,
  getEmployeeByUsername,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
  updateEmployee,
} from "./dich-vu-nhan-vien";
import {
  getRawPunchLogs,
  saveRawPunchLog,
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
import { resolveEmployeeShift, parseTimeToMinutes } from "./dich-vu-phan-ca-lam-viec";
import {
  getVnDateParts,
  getVnDateObject,
  toVnIsoTimestamp,
} from "@/lib/tien-ich/thoi-gian-vn";
import {
  calculateUnifiedDayAttendance,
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

    // 4. Đọc song song lượt quẹt trong ngày + cấu hình ca/lịch trình/phân công
    const [allLogsToday, dynamicShifts, dynamicSchedules, dynamicAssignments] = await Promise.all([
      getRawPunchLogs({
        fromDate: todayStr,
        toDate: todayStr,
        employeeId: employee.id,
      }),
      getCompanyShifts(),
      getCompanySchedules(),
      getCompanyAssignments(),
    ]);

    const empTodayLogs = allLogsToday
      .filter(
        (l) =>
          l.date === todayStr &&
          (l.employee_id === employee.id ||
            (l.employee_code && employee.employee_code && l.employee_code.toLowerCase() === employee.employee_code.toLowerCase()))
      )
      .sort((a, b) => a.time.localeCompare(b.time));

    const inLogs = empTodayLogs.filter((l) => l.machine_status === "Vào");
    const firstInLog = inLogs.length > 0 ? inLogs[0] : empTodayLogs.find((l) => l.machine_status !== "Ra") || null;
    const existingOutLog = empTodayLogs.slice().reverse().find((l) => l.machine_status === "Ra");

    // 4.1 Chống quét trùng cùng thời điểm vào ca (thống nhất ngưỡng 15 phút = 900 giây)
    if (firstInLog) {
      const currentSec = parseTimeStrToSeconds(vnTimeStr) ?? currentMinutes * 60;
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

    // 5. Nếu chưa có lượt Vào (trống hoặc trước đó chỉ có 1 lượt Ra nhập nhầm), ghi nhận VÀO CA
    const isCheckInScan = !firstInLog;
    const punchTimeIn = isCheckInScan ? vnTimeStr.slice(0, 5) : firstInLog.time.slice(0, 5);
    const punchTimeOut = isCheckInScan ? null : vnTimeStr.slice(0, 5);

    const { shiftCode, shiftObj } = resolveEmployeeShift({
      empId: employee.id,
      dateObj: vnDateObj,
      timeIn: punchTimeIn,
      timeOut: punchTimeOut,
      shifts: dynamicShifts,
      schedules: dynamicSchedules,
      assignments: dynamicAssignments,
    });

    const metrics = calculateUnifiedDayAttendance({
      inTime: punchTimeIn,
      outTime: punchTimeOut,
      shift: shiftObj,
      enableUnscheduledOt: false,
    });

    let scanType: "CHECK_IN" | "CHECK_OUT" = "CHECK_IN";
    let machineStatus: "Vào" | "Ra" = "Vào";
    let statusText = `Đúng giờ (${shiftObj.name} [${shiftCode}])`;
    let statusType: "on_time" | "late" | "early_leave" = "on_time";
    const lateMinutes = metrics.lateMinutes;
    const earlyMinutes = metrics.earlyMinutes;
    const otHours = metrics.otHours;

    if (isCheckInScan) {
      scanType = "CHECK_IN";
      machineStatus = "Vào";
      if (lateMinutes > 0) {
        statusText = `Đi muộn ${lateMinutes}p (${shiftObj.name} [${shiftCode}])`;
        statusType = "late";
      }
    } else {
      scanType = "CHECK_OUT";
      machineStatus = "Ra";
      if (earlyMinutes > 0) {
        statusText = `Về sớm ${earlyMinutes}p (${shiftObj.name} [${shiftCode}])`;
        statusType = "early_leave";
      } else if (otHours > 0) {
        statusText = `Tăng ca (+${otHours}h OT - ${shiftObj.name} [${shiftCode}])`;
        statusType = "on_time";
      }
    }

    const isProxyScan = Boolean(sourceUser && sourceUser.id && sourceUser.id !== employee.id);
    const noteParts: string[] = [];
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
    const targetLogId = !isCheckInScan && existingOutLog ? existingOutLog.id : undefined;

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
      { knownEmpDayLogs: empTodayLogs }
    );

    // 7. Đồng bộ 1 dòng cham_cong trong ngày và kiểm tra kết quả SQL Server thật
    const nowVnIso = toVnIsoTimestamp(todayStr, vnTimeStr);
    const singleAttendance: AttendanceRecord = {
      id: `att-${employee.id}-${todayStr}`,
      employee_id: employee.id,
      employee_code: employee.employee_code || "NV",
      employee_name: employee.full_name,
      department: employee.department || "Phòng Kỹ Thuật",
      date: todayStr,
      check_in_time: isCheckInScan ? newLog.time : (firstInLog?.time || newLog.time),
      check_out_time: isCheckInScan ? (existingOutLog?.time || null) : newLog.time,
      status: lateMinutes > 0 ? "late" : earlyMinutes > 0 ? "early_leave" : "on_time",
      work_hours: metrics.workHours,
      work_day: metrics.workDay,
      ot_hours: metrics.otHours,
      shift_code: shiftCode,
      leave_type: null,
      is_paid_leave: false,
      late_minutes: lateMinutes,
      early_minutes: earlyMinutes,
      note: statusText,
      created_at: nowVnIso,
      updated_at: nowVnIso,
    };

    try {
      const store = ensureDataFile();
      const idx = store.attendance.findIndex(
        (a) => a.id === singleAttendance.id || (a.employee_id === employee.id && a.date === todayStr)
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
      date: todayStr,
      statusText,
      statusType,
      lateMinutes,
      earlyMinutes,
      otHours,
      logId: newLog.id,
      message: !isCheckInScan && existingOutLog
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
