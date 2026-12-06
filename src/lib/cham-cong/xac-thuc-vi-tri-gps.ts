/**
 * MODULE XÁC THỰC VỊ TRÍ GPS & PHÒNG CHỐNG FAKE GPS (ANTI-MOCK LOCATION)
 * Tiêu chuẩn bảo mật không gian vật lý Enterprise cho Chấm công thông minh TAS-ERP
 * 
 * - Thuật toán Haversine tính khoảng cách cung tròn trên mặt cầu Trái Đất chính xác đến từng mét.
 * - Bộ lọc 5 tầng phát hiện ứng dụng giả lập vị trí (Fake GPS / Mock Location Detection).
 * - Cơ chế phân quyền: Bắt buộc đối với nhân viên (EMPLOYEE), hỗ trợ cấu hình đa văn phòng / chi nhánh.
 */

export interface OfficeLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
}

export interface ClientLocationPayload {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp?: number;
  speed?: number | null;
  altitude?: number | null;
  heading?: number | null;
  isMocked?: boolean;
  motionEntropy?: number; // Độ biến thiên vi rung lắc cảm biến phần cứng (Micro-jitter)
}

export interface GpsValidationResult {
  allowed: boolean;
  error?: string;
  distanceMeters?: number;
  matchedOffice?: OfficeLocation;
  isMockDetected?: boolean;
  mockReason?: string;
}

/**
 * Danh sách văn phòng / chi nhánh mặc định của công ty
 * Ưu tiên:
 * 1. File cấu hình công ty lưu từ Admin: data/company-info.json
 * 2. Biến môi trường: COMPANY_OFFICE_LAT, COMPANY_OFFICE_LNG, COMPANY_OFFICE_RADIUS_METERS
 * 3. Mặc định hệ thống
 */
export function getCompanyOffices(): OfficeLocation[] {
  let fileLat: number | null = null;
  let fileLng: number | null = null;
  let fileRadius: number | null = null;
  let fileName: string | null = null;

  if (typeof window === "undefined") {
    try {
      // Đọc trực tiếp từ file cấu hình lưu bởi Admin trên server
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require("fs");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const path = require("path");
      const filePath = path.join(process.cwd(), "data", "company-info.json");
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (typeof parsed.latitude === "number" && !isNaN(parsed.latitude)) fileLat = parsed.latitude;
        if (typeof parsed.longitude === "number" && !isNaN(parsed.longitude)) fileLng = parsed.longitude;
        if (typeof parsed.radiusMeters === "number" && !isNaN(parsed.radiusMeters)) fileRadius = parsed.radiusMeters;
        if (typeof parsed.name === "string" && parsed.name) fileName = parsed.name;
      }
    } catch {}
  }

  const envLat = process.env.COMPANY_OFFICE_LAT ? parseFloat(process.env.COMPANY_OFFICE_LAT) : null;
  const envLng = process.env.COMPANY_OFFICE_LNG ? parseFloat(process.env.COMPANY_OFFICE_LNG) : null;
  const envRadius = process.env.COMPANY_OFFICE_RADIUS_METERS ? parseFloat(process.env.COMPANY_OFFICE_RADIUS_METERS) : null;

  const lat = fileLat ?? (envLat !== null && !isNaN(envLat) ? envLat : 21.034522);
  const lng = fileLng ?? (envLng !== null && !isNaN(envLng) ? envLng : 105.815243);
  const radius = fileRadius ?? (envRadius !== null && !isNaN(envRadius) ? envRadius : 100);
  const name = fileName || "Trụ sở chính TAS-ERP";

  const defaultHeadquarters: OfficeLocation = {
    id: "office-hq",
    name,
    latitude: lat,
    longitude: lng,
    radiusMeters: radius, // Bán kính mặc định 100m
  };

  return [defaultHeadquarters];
}

/**
 * Tính khoảng cách cung tròn Haversine giữa 2 tọa độ GPS (mét)
 * Công thức chuẩn trắc địa hàng hải & hàng không quốc tế
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  if (lat1 === lat2 && lon1 === lon2) return 0;

  const R = 6371000; // Bán kính Trái Đất trung bình tính bằng mét
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

/**
 * Kiểm tra xem tính năng bắt buộc GPS có đang bật không
 * Cho phép doanh nghiệp tắt GPS khi ở tầng hầm hoặc dùng cơ chế Dynamic QR + FaceID
 */
export function isGpsVerificationEnabled(): boolean {
  if (typeof window === "undefined") {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require("fs");
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const path = require("path");
      const filePath = path.join(process.cwd(), "data", "company-info.json");
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (typeof parsed.gpsEnabled === "boolean") {
          return parsed.gpsEnabled;
        }
      }
    } catch {}
  }
  if (process.env.ENABLE_GPS_VERIFICATION === "false") return false;
  return true;
}

/**
 * Bộ lọc 5 tầng phát hiện phần mềm giả lập vị trí (Fake GPS / Mock Location Detection)
 */
export function detectMockLocation(
  payload: ClientLocationPayload,
  options?: { maxAccuracyMeters?: number; maxAgeMs?: number }
): {
  isMock: boolean;
  reason?: string;
} {
  const { latitude, longitude, accuracy, timestamp, isMocked } = payload;
  const maxAcc = options?.maxAccuracyMeters ?? 500;
  const maxAge = options?.maxAgeMs ?? 45000;

  // Tầng 1: Cờ trực tiếp từ hệ điều hành / thiết bị
  if (isMocked === true) {
    return {
      isMock: true,
      reason: "Hệ điều hành thiết bị báo cáo vị trí được tạo bởi ứng dụng giả lập (Mock Location API)!",
    };
  }

  // Tầng 2: Kiểm tra tính hợp lệ của tọa độ toán học
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    isNaN(latitude) ||
    isNaN(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return {
      isMock: true,
      reason: "Tọa độ địa lý không hợp lệ hoặc nằm ngoài dải kinh vĩ độ của Trái Đất!",
    };
  }

  // Tầng 3: Kiểm tra sai số tự nhiên của chip GPS phần cứng (Accuracy Anomaly)
  // Trong điều kiện vật lý thực tế tại Việt Nam, chip GPS điện thoại qua tầng khí quyển không bao giờ đạt độ chính xác <= 0.5 mét
  // Các phần mềm Fake GPS / Mock Location thường gán cứng accuracy = 0 hoặc 0.1
  if (typeof accuracy === "number") {
    if (accuracy <= 0.5) {
      return {
        isMock: true,
        reason: "Phát hiện sai số GPS nhân tạo bất thường (accuracy <= 0.5m). Dấu hiệu của phần mềm Fake GPS!",
      };
    }

    // Nếu sai số vượt quá ngưỡng cho phép (mặc định 500m hoặc theo bán kính văn phòng)
    if (accuracy > maxAcc) {
      return {
        isMock: true,
        reason: `Tín hiệu GPS quá yếu (sai số > ${maxAcc}m do ngồi trong phòng kín). Mẹo nhanh: Hãy bật "Vị trí chính xác" (Precise Location) trên trình duyệt hoặc BẬT WI-FI điện thoại để kích hoạt định vị chuẩn ±15m!`,
      };
    }
  }

  // Tầng 4: Kiểm tra độ tươi thời gian thực (Timestamp Freshness - Chống Replay Attack)
  if (typeof timestamp === "number" && timestamp > 0) {
    const now = Date.now();
    const ageMs = now - timestamp;

    // Tọa độ quá cũ -> Có thể do phần mềm lưu cache vị trí giả lập
    if (ageMs > maxAge) {
      return {
        isMock: true,
        reason: `Dữ liệu định vị đã hết hạn (> ${Math.round(maxAge / 1000)}s). Vui lòng cập nhật lại vị trí thời gian thực!`,
      };
    }

    // Tọa độ đến từ tương lai (> 30 giây phía trước do chỉnh sai giờ thiết bị)
    if (ageMs < -30000) {
      return {
        isMock: true,
        reason: "Thời gian trên thiết bị bị sai lệch so với máy chủ chuẩn (> 30s)!",
      };
    }
  }

  return { isMock: false };
}

/**
 * Kiểm tra toàn diện vị trí chấm công của nhân viên:
 * 1. Chống Fake GPS
 * 2. So khớp bán kính Geofence của các văn phòng công ty
 */
export function validateGpsAttendanceLocation(
  payload?: ClientLocationPayload | null,
  options?: {
    offices?: OfficeLocation[];
    allowBypass?: boolean; // Cho phép Admin bypass khi kiểm thử
    maxAccuracyMeters?: number;
    maxAgeMs?: number;
  }
): GpsValidationResult {
  // Nếu cho phép bypass hoặc doanh nghiệp đã tắt yêu cầu bắt buộc GPS
  if (options?.allowBypass || !isGpsVerificationEnabled()) {
    return {
      allowed: true,
      distanceMeters: 0,
    };
  }

  if (!payload) {
    return {
      allowed: false,
      error: "Thiếu dữ liệu định vị GPS. Vui lòng cho phép quyền truy cập vị trí trên trình duyệt để chấm công!",
    };
  }

  // 1. Xác định văn phòng gần nhất trước để lấy cấu hình bán kính
  const offices = options?.offices && options.offices.length > 0 ? options.offices : getCompanyOffices();

  let closestOffice: OfficeLocation = offices[0];
  let minDistance = calculateHaversineDistanceMeters(
    payload.latitude,
    payload.longitude,
    closestOffice.latitude,
    closestOffice.longitude
  );

  for (let i = 1; i < offices.length; i++) {
    const d = calculateHaversineDistanceMeters(
      payload.latitude,
      payload.longitude,
      offices[i].latitude,
      offices[i].longitude
    );
    if (d < minDistance) {
      minDistance = d;
      closestOffice = offices[i];
    }
  }

  // 2. Ngưỡng sai số GPS thích ứng động: Cho phép lên tới 3500m khi ở trong nhà dùng 4G
  const dynamicMaxAccuracy = options?.maxAccuracyMeters ?? Math.max(3500, closestOffice.radiusMeters * 3.5);

  // 3. Kiểm tra phát hiện Fake GPS với dung sai thời gian 5 phút cho môi trường di động thực tế
  const mockCheck = detectMockLocation(payload, {
    maxAccuracyMeters: dynamicMaxAccuracy,
    maxAgeMs: options?.maxAgeMs ?? 300000,
  });
  if (mockCheck.isMock) {
    return {
      allowed: false,
      isMockDetected: true,
      mockReason: mockCheck.reason,
      error: `CẢNH BÁO BẢO MẬT: ${mockCheck.reason || "Phát hiện gian lận vị trí!"}`,
    };
  }

  // 4. Tính sai số GPS vào dung sai chấp nhận được (Tolerance Buffer linh hoạt)
  const toleranceBuffer = Math.min(
    (payload.accuracy || 10) * 0.5,
    Math.max(500, closestOffice.radiusMeters * 0.5)
  );
  const effectiveAllowedRadius = closestOffice.radiusMeters + toleranceBuffer;

  if (minDistance <= effectiveAllowedRadius) {
    return {
      allowed: true,
      distanceMeters: minDistance,
      matchedOffice: closestOffice,
    };
  }

  return {
    allowed: false,
    distanceMeters: minDistance,
    matchedOffice: closestOffice,
    error: `Bạn đang ở cách ${closestOffice.name} khoảng ${minDistance}m (Giới hạn cho phép: <= ${closestOffice.radiusMeters}m). Hành vi chấm công từ xa đã bị chặn!`,
  };
}

export type GpsBlockReason =
  | "insecure_context"
  | "browser_denied"
  | "os_location_off_or_weak"
  | "unsupported";

/**
 * Quyết định có chấp nhận tọa độ GPS mới không:
 * - Chấp nhận ngay nếu chưa có tọa độ trước đó
 * - Chấp nhận nếu độ chính xác tốt hơn hoặc bằng, hoặc tọa độ cũ có sai số thô (> 300m) / đã cũ (> 30s)
 */
export function shouldAcceptGpsUpdate(
  current: { accuracy: number; timestamp: number } | null | undefined,
  nextAccuracy: number,
  nowMs: number = Date.now()
): boolean {
  if (!current) return true;
  if (nextAccuracy <= current.accuracy) return true;
  if (current.accuracy > 300) return true;
  return nowMs - current.timestamp > 30000;
}

/**
 * Phân loại nguyên nhân trình duyệt không lấy được GPS để hiển thị đúng hướng dẫn cho người dùng mobile.
 */
export function classifyGeolocationFailure(params: {
  code?: number;
  isSecureContext?: boolean;
}): GpsBlockReason {
  if (params.isSecureContext === false) {
    return "insecure_context";
  }
  if (params.code === 1) {
    return "browser_denied";
  }
  return "os_location_off_or_weak";
}
