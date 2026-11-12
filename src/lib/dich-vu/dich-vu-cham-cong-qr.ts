import crypto from "crypto";
import {
  ensureDataFile,
  saveDataFile,
  getEmployees,
  getEmployeeByUsername,
  getCompanyShifts,
  getCompanySchedules,
  getCompanyAssignments,
} from "./dich-vu-nhan-vien";
import {
  getRawPunchLogs,
  saveRawPunchLog,
  timeStringToMinutes,
} from "./dich-vu-dong-bo-cham-cong";
import { syncSingleAttendanceToSql } from "./dich-vu-dong-bo-sqlserver";
import { RawPunchLog, CompanyEmployee, AttendanceRecord } from "@/types/cham-cong";
import { resolveEmployeeShift, parseTimeToMinutes } from "./dich-vu-phan-ca-lam-viec";

// Khóa bí mật HMAC cho Kiosk QR Code (Chống giả mạo mã QR)
const QR_SECRET =
  process.env.ATTENDANCE_QR_SECRET ||
  "viettax_dynamic_qr_kiosk_secret_2026_super_secure_key_vn";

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
  const nonce = crypto.randomBytes(4).toString("hex");
  const payloadStr = `${kioskId}:${timestamp}:${nonce}`;
  const signature = crypto
    .createHmac("sha256", QR_SECRET)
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
  const base64 = Buffer.from(jsonStr).toString("base64url");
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
      // Thử fallback sang base64 thông thường
      const jsonStr = Buffer.from(base64Part, "base64").toString("utf-8");
      payload = JSON.parse(jsonStr);
    } catch {
      return { valid: false, error: "Mã QR không đúng định dạng của Hệ thống VietTax" };
    }
  }

  if (!payload.k || !payload.t || !payload.n || !payload.s) {
    return { valid: false, error: "Mã QR thiếu tham số bảo mật" };
  }

  // Kiểm tra chữ ký HMAC
  const payloadStr = `${payload.k}:${payload.t}:${payload.n}`;
  const expectedSig = crypto
    .createHmac("sha256", QR_SECRET)
    .update(payloadStr)
    .digest("hex")
    .slice(0, 16);

  if (payload.s !== expectedSig) {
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
  error?: string;
  message?: string;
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

export async function processQrAttendanceScan({

  token,
  employeeId,
  employeeCode,
  sourceUser,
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
}) {
  // 1. Kiểm tra mã QR
  const tokenCheck = verifyDynamicQrToken(token);
  if (!tokenCheck.valid) {
    return {
      success: false,
      error: tokenCheck.error || "Mã QR không hợp lệ hoặc đã hết hạn",
    };
  }

  // 2. Tìm nhân viên thực hiện quét (Ưu tiên query 1 bản ghi thay vì tải cả bảng nhan_vien)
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
        (e) => e.id === targetId || e.employee_code === targetId || e.username === targetId
      );
    }
    if (!employee && targetCode) {
      employee = employees.find(
        (e) =>
          e.employee_code?.toLowerCase() === targetCode.toLowerCase() ||
          e.username.toLowerCase() === targetCode.toLowerCase()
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

  // Khóa chống quét trùng trong vòng 5 giây cho cùng một nhân viên
  const nowMs = Date.now();
  const lockKey = `emp-${employee.id}`;
  const existingLock = recentScansLockMap.get(lockKey);
  if (existingLock && nowMs - existingLock.timestamp < 5000) {
    console.log(`[QR Lock] Chặn request quét đúp trong vòng 5s cho nhân viên ${employee.employee_code} (${employee.full_name})`);
    return existingLock.result;
  }

  // 3. Xác định ngày và giờ hiện tại theo múi giờ Việt Nam (UTC+7)
  const now = new Date();
  const vnTimeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(now); // "HH:mm:ss"

  const vnDateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now); // "YYYY-MM-DD"

  const todayStr = vnDateParts;
  const currentMinutes = timeStringToMinutes(vnTimeStr) ?? 8 * 60;

  // 4. Đọc song song trong 1 lượt duy nhất: lượt quẹt trong ngày + cấu hình ca/lịch trình/phân công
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
        (l.employee_id === employee?.id ||
          l.employee_code === employee?.employee_code)
    )
    .sort((a, b) => a.time.localeCompare(b.time));

  // 4.1. Cơ chế Chống quét trùng cùng 1 thời điểm & Quy tắc Vào đầu - Ra cuối
  function parseTimeToSeconds(timeStr: string): number {
    const [h = 0, m = 0, s = 0] = timeStr.split(":").map(Number);
    return h * 3600 + m * 60 + s;
  }

  const firstInLog = empTodayLogs.find((l) => l.machine_status === "Vào") || (empTodayLogs.length > 0 ? empTodayLogs[0] : null);
  const existingOutLog = empTodayLogs.slice().reverse().find((l) => l.machine_status === "Ra");

  if (firstInLog) {
    const currentSec = parseTimeToSeconds(vnTimeStr);
    const firstInSec = parseTimeToSeconds(firstInLog.time);
    const diffFromInSec = Math.abs(currentSec - firstInSec);

    // QUY TẮC 1: Nếu vô tình quét 2 hoặc 3 lần cùng 1 thời điểm khi vào ca (< 30 phút):
    // Hệ thống CHỈ ghi nhận lần quét đầu tiên là giờ Vào, TUYỆT ĐỐI KHÔNG sinh thêm bản ghi rác và KHÔNG đảo sang Ra ca!
    if (diffFromInSec < 30 * 60) {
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
        message: `Bạn đã chấm công Vào ca lúc ${firstInLog.time}. Hệ thống tự động ghi nhận lần quét đầu tiên làm giờ Vào và không ghi nhận các lần quét trùng cùng thời điểm!`,
      };
    }
  }

  // 5. Logic thông minh tự động nhận diện ca làm việc và trạng thái Vào ca / Ra ca:
  const isFirstPunch = empTodayLogs.length === 0;
  const punchTimeIn = isFirstPunch ? vnTimeStr.slice(0, 5) : (firstInLog ? firstInLog.time.slice(0, 5) : empTodayLogs[0].time.slice(0, 5));
  const punchTimeOut = isFirstPunch ? null : vnTimeStr.slice(0, 5);

  const { shiftCode, shiftObj } = resolveEmployeeShift({
    empId: employee.id,
    dateObj: new Date(),
    timeIn: punchTimeIn,
    timeOut: punchTimeOut,
    shifts: dynamicShifts,
    schedules: dynamicSchedules,
    assignments: dynamicAssignments,
  });

  const shiftStartMins = parseTimeToMinutes(shiftObj.firstHalfStart) ?? 8 * 60;
  let shiftEndMins = parseTimeToMinutes(shiftObj.secondHalfEnd) ?? 17 * 60;
  if (shiftEndMins < shiftStartMins) shiftEndMins += 24 * 60;

  const allowGraceMins = shiftObj.allowLateMinutes ?? 5;
  const allowEarlyMins = shiftObj.allowEarlyMinutes ?? 5;

  let scanType: "CHECK_IN" | "CHECK_OUT" = "CHECK_IN";
  let machineStatus: "Vào" | "Ra" = "Vào";
  let statusText = "Đúng giờ";
  let statusType: "on_time" | "late" | "early_leave" = "on_time";
  let lateMinutes = 0;
  let earlyMinutes = 0;
  let otHours = 0;

  if (isFirstPunch) {
    // LẦN QUÉT ĐẦU TIÊN TRONG NGÀY -> VÀO CA (CHECK_IN)
    scanType = "CHECK_IN";
    machineStatus = "Vào";

    if (currentMinutes > shiftStartMins + allowGraceMins) {
      lateMinutes = currentMinutes - shiftStartMins;
      statusText = `Đi muộn ${lateMinutes}p (${shiftObj.name} [${shiftCode}])`;
      statusType = "late";
    } else {
      statusText = `Đúng giờ (${shiftObj.name} [${shiftCode}])`;
      statusType = "on_time";
    }
  } else {
    // ĐÃ CÓ LẦN QUÉT TRƯỚC ĐÓ (VÀ ĐÃ CÁCH LẦN VÀO TRÊN 30 PHÚT) -> RA CA (CHECK_OUT)
    scanType = "CHECK_OUT";
    machineStatus = "Ra";

    let adjustedCurrent = currentMinutes;
    if (shiftEndMins > 24 * 60 && currentMinutes < 12 * 60) adjustedCurrent += 24 * 60;

    if (adjustedCurrent < shiftEndMins - allowEarlyMins) {
      earlyMinutes = shiftEndMins - adjustedCurrent;
      statusText = `Về sớm ${earlyMinutes}p (${shiftObj.name} [${shiftCode}])`;
      statusType = "early_leave";
    } else if (adjustedCurrent > shiftEndMins + (shiftObj.minOtAfterShift || 30)) {
      otHours = Math.round(((adjustedCurrent - shiftEndMins) / 60) * 10) / 10;
      statusText = `Tăng ca (+${otHours}h OT - ${shiftObj.name} [${shiftCode}])`;
      statusType = "on_time";
    } else {
      statusText = `Đúng giờ (${shiftObj.name} [${shiftCode}])`;
      statusType = "on_time";
    }
  }

  const deviceName = "QR Chấm Công";
  const verifyTypeName = "Mã QR Động";
  const note = undefined;

  // 6. Lưu bản ghi quẹt thẻ thô (truyền sẵn empTodayLogs để không query lại DB)
  const targetLogId = existingOutLog ? existingOutLog.id : undefined;

  const newLog = await saveRawPunchLog(
    {
      id: targetLogId,
      employee_id: employee.id,
      employee_code: employee.employee_code || "NV",
      employee_name: employee.full_name,
      department: employee.department || "Phòng Kỹ Thuật",
      date: todayStr,
      time: vnTimeStr,
      timestamp: `${todayStr}T${vnTimeStr}.000Z`,
      device: deviceName,
      machine_status: machineStatus,
      verify_type: verifyTypeName,
      source: "machine",
      note: note,
    },
    { knownEmpDayLogs: empTodayLogs }
  );

  // 7. Chỉ cập nhật đúng 1 dòng cham_cong của nhân viên này trong ngày hôm nay (thay vì tính & MERGE cả tháng toàn công ty)
  try {
    const inTimeFull = isFirstPunch ? newLog.time : (firstInLog?.time || newLog.time);
    const outTimeFull = isFirstPunch ? null : newLog.time;
    const targetHours = shiftObj.workHours || 8.0;
    const breakMins = shiftObj.breakTotalMinutes ?? 0;

    let dayWorkHours = 0;
    let dayWorkDay = 0;
    let dayLateMins = lateMinutes;
    let dayEarlyMins = earlyMinutes;

    if (isFirstPunch) {
      if (shiftObj.singlePunchCounted) {
        dayWorkDay = 0.5;
        dayWorkHours = Math.round((targetHours / 2) * 10) / 10;
      }
    } else {
      const inM = timeStringToMinutes(inTimeFull) ?? shiftStartMins;
      let outM = timeStringToMinutes(outTimeFull) ?? shiftEndMins;
      if (shiftEndMins > 24 * 60 && outM < inM) outM += 24 * 60;
      if (inM > shiftStartMins + allowGraceMins) {
        dayLateMins = inM - shiftStartMins;
      }
      if (outM < shiftEndMins - allowEarlyMins) {
        dayEarlyMins = shiftEndMins - outM;
      }
      const elapsed = Math.max(0, outM - inM - breakMins);
      dayWorkHours = Math.round((elapsed / 60) * 10) / 10;
      if (elapsed >= targetHours * 60 * 0.85) {
        dayWorkDay = 1.0 * (shiftObj.workCoefficient || 1.0);
      } else if (elapsed >= targetHours * 60 * 0.4) {
        dayWorkDay = 0.5 * (shiftObj.workCoefficient || 1.0);
      }
    }

    const nowIso = new Date().toISOString();
    const singleAttendance: AttendanceRecord = {
      id: `att-${employee.id}-${todayStr}`,
      employee_id: employee.id,
      employee_code: employee.employee_code || "NV",
      employee_name: employee.full_name,
      department: employee.department || "Phòng Kỹ Thuật",
      date: todayStr,
      check_in_time: inTimeFull,
      check_out_time: outTimeFull,
      status: dayLateMins > 0 ? "late" : dayEarlyMins > 0 ? "early_leave" : "on_time",
      work_hours: dayWorkHours,
      work_day: dayWorkDay,
      ot_hours: otHours,
      shift_code: shiftCode,
      leave_type: null,
      is_paid_leave: false,
      late_minutes: dayLateMins,
      early_minutes: dayEarlyMins,
      note: statusText,
      created_at: nowIso,
      updated_at: nowIso,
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
    } catch {}

    await syncSingleAttendanceToSql(singleAttendance);
  } catch (calcErr) {
    console.warn("Lỗi cập nhật bản ghi cham_cong ngày hôm nay:", calcErr);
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
    created_at: new Date().toISOString(),
  };

  recentScansCache = [recentItem, ...recentScansCache.slice(0, 19)];

  const scanResult = {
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
    message: existingOutLog
      ? `Đã cập nhật giờ Ra mới nhất: ${employee.full_name} lúc ${vnTimeStr} - ${statusText}`
      : `Chấm công ${scanType === "CHECK_IN" ? "VÀO" : "RA"} thành công: ${
          employee.full_name
        } lúc ${vnTimeStr} - ${statusText}`,
  };

  recentScansLockMap.set(lockKey, { timestamp: nowMs, result: scanResult });

  return scanResult;
}

/**
 * 4. Lấy danh sách lượt quét gần nhất cho màn hình Kiosk
 */
export function getRecentKioskScans(): RecentScanItem[] {
  return recentScansCache;
}
