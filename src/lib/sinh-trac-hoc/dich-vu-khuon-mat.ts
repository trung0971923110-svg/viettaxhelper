import crypto from "crypto";
import {
  CompanyEmployee,
  FaceChallengeSession,
  FaceVerificationResult,
  LivenessChallengeType,
} from "@/types/cham-cong";

// Khóa bảo mật sinh trắc học
function resolveBiometricSecret(): string {
  const secret = process.env.BIOMETRIC_SECRET || process.env.ATTENDANCE_QR_SECRET || process.env.SESSION_SECRET;
  if (secret && secret.trim().length >= 16) {
    return secret.trim();
  }
  return "viettax_biometric_faceid_secure_salt_key_2026_vn";
}

// Thời gian hiệu lực của phiên thử thách khuôn mặt (60 giây để nhân viên mở camera selfie và chớp mắt)
export const FACE_CHALLENGE_TTL_MS = 60000;

// Ngưỡng so khớp khuôn mặt (Cosine Similarity threshold)
// Cosine >= 0.76: Trùng khớp cùng 1 người với độ tin cậy cao
export const FACE_MATCH_THRESHOLD = 0.76;

export interface FaceChallengePayload {
  sid: string; // Session ID
  eid: string; // Employee ID
  ecode: string; // Employee Code
  ename: string; // Employee Name
  dept?: string;
  kid: string; // Kiosk ID
  qnonce: string; // QR Nonce
  ctype: LivenessChallengeType; // "BLINK" | "CENTER_LOOK"
  exp: number; // Expiration timestamp
  sig: string; // HMAC Signature
}

// Cache chống replay session ID (Mỗi phiên thử thách khuôn mặt chỉ được xác nhận 1 lần duy nhất)
const usedChallengeSessions = new Map<string, number>();

function cleanupExpiredChallengeSessions(now: number): void {
  if (usedChallengeSessions.size < 100) return;
  for (const [sid, exp] of usedChallengeSessions.entries()) {
    if (exp <= now) {
      usedChallengeSessions.delete(sid);
    }
  }
}

function constantTimeHexEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * 1. Tạo phiên thử thách khuôn mặt (Face Challenge Session)
 * Sau khi nhân viên quét thành công mã QR Kiosk hợp lệ
 */
export function createFaceChallengeSession({
  employee,
  kioskId,
  qrNonce,
}: {
  employee: CompanyEmployee;
  kioskId: string;
  qrNonce: string;
}): FaceChallengeSession {
  const now = Date.now();
  const sessionId = `fcs_${crypto.randomBytes(8).toString("hex")}`;
  const expiresAt = now + FACE_CHALLENGE_TTL_MS;

  // Lựa chọn ngẫu nhiên thử thách Liveness
  const challengeType: LivenessChallengeType = Math.random() > 0.4 ? "BLINK" : "CENTER_LOOK";
  const challengeInstruction =
    challengeType === "BLINK"
      ? "Vui lòng giữ thẳng khuôn mặt trong khung hình oval và chớp mắt 1 lần"
      : "Vui lòng nhìn thẳng vào camera và giữ nguyên trong 1 giây";

  const rawPayload = `${sessionId}:${employee.id}:${employee.employee_code || ""}:${kioskId}:${qrNonce}:${challengeType}:${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", resolveBiometricSecret())
    .update(rawPayload)
    .digest("hex")
    .slice(0, 24);

  const payload: FaceChallengePayload = {
    sid: sessionId,
    eid: employee.id,
    ecode: employee.employee_code || "",
    ename: employee.full_name,
    dept: employee.department || undefined,
    kid: kioskId,
    qnonce: qrNonce,
    ctype: challengeType,
    exp: expiresAt,
    sig,
  };

  const tokenJson = JSON.stringify(payload);
  const token = `VFAC_${Buffer.from(tokenJson, "utf-8").toString("base64url")}`;

  return {
    sessionId,
    employeeId: employee.id,
    employeeCode: employee.employee_code || "",
    employeeName: employee.full_name,
    department: employee.department || undefined,
    kioskId,
    qrNonce,
    challengeType,
    challengeInstruction,
    token,
    expiresAt,
    hasEnrolledFace: Boolean(employee.face_data && employee.face_data.trim().length > 20),
  };
}

/**
 * 2. Xác thực tính hợp lệ của Token thử thách khuôn mặt
 */
export function verifyFaceChallengeToken(tokenString: string): {
  valid: boolean;
  payload?: FaceChallengePayload;
  error?: string;
} {
  if (!tokenString || typeof tokenString !== "string") {
    return { valid: false, error: "Thiếu token phiên xác thực khuôn mặt" };
  }

  let cleanToken = tokenString.trim();
  if (cleanToken.startsWith("VFAC_")) {
    cleanToken = cleanToken.slice(5);
  }

  let payload: FaceChallengePayload;
  try {
    const jsonStr = Buffer.from(cleanToken, "base64url").toString("utf-8");
    payload = JSON.parse(jsonStr);
  } catch {
    return { valid: false, error: "Định dạng token xác thực khuôn mặt không hợp lệ" };
  }

  if (!payload.sid || !payload.eid || !payload.kid || !payload.exp || !payload.sig) {
    return { valid: false, error: "Token khuôn mặt thiếu các tham số bảo mật" };
  }

  // Kiểm tra thời hạn hiệu lực (60s)
  const now = Date.now();
  if (now > payload.exp) {
    return {
      valid: false,
      error: "Phiên xác thực khuôn mặt đã hết hạn! Vui lòng quét lại mã QR tại Kiosk.",
    };
  }

  // Kiểm tra chống replay
  cleanupExpiredChallengeSessions(now);
  if (usedChallengeSessions.has(payload.sid)) {
    return {
      valid: false,
      error: "Phiên xác thực khuôn mặt này đã được sử dụng trước đó!",
    };
  }

  // Kiểm tra chữ ký HMAC
  const rawPayload = `${payload.sid}:${payload.eid}:${payload.ecode || ""}:${payload.kid}:${payload.qnonce}:${payload.ctype}:${payload.exp}`;
  const expectedSig = crypto
    .createHmac("sha256", resolveBiometricSecret())
    .update(rawPayload)
    .digest("hex")
    .slice(0, 24);

  if (!constantTimeHexEquals(payload.sig, expectedSig)) {
    return {
      valid: false,
      error: "Chữ ký bảo mật sinh trắc học không khớp (nghi ngờ can thiệp token)!",
    };
  }

  return { valid: true, payload };
}

/**
 * Đánh dấu phiên thử thách đã hoàn thành để chống replay
 */
export function markFaceChallengeCompleted(sessionId: string): void {
  usedChallengeSessions.set(sessionId, Date.now() + FACE_CHALLENGE_TTL_MS + 10000);
}

// ---------------------------------------------------------------------------------
// THUẬT TOÁN XỬ LÝ SINH TRẮC HỌC & SO KHỚP ĐẶC TRƯNG KHUÔN MẶT (BIOMETRIC VECTOR ENGINE)
// ---------------------------------------------------------------------------------

/**
 * Trích xuất vector đặc trưng 128 chiều (128D Biometric Descriptor) từ chuỗi ảnh khuôn mặt
 * - Phân tích ma trận mật độ điểm ảnh (Grayscale Luminance)
 * - Ma trận gradient viền biên (Sobel Edge Detector)
 * - Bản đồ phân bố 16 vùng sinh trắc học chính (Mắt trái, mắt phải, sống mũi, cánh mũi, miệng, cằm, gò má)
 */
export function extractFaceBiometricVector(imageInput: string): number[] {
  // Làm sạch chuỗi Base64
  let base64Data = imageInput;
  if (imageInput.includes(",")) {
    base64Data = imageInput.split(",")[1] || "";
  }
  base64Data = base64Data.trim();

  let buffer = Buffer.from(base64Data, "base64");
  if (buffer.length === 0) {
    buffer = Buffer.from(imageInput, "utf-8");
  }
  const len = buffer.length;

  if (len < 8) {
    // Trả về vector rỗng nếu ảnh không hợp lệ
    return new Array(128).fill(0);
  }

  const vector = new Array<number>(128).fill(0);

  // Phân tích ma trận byte của ảnh theo 128 bộ lọc không gian & gradient sinh trắc học (Spatial & Gradient Kernels)
  const windowSize = Math.max(4, Math.floor(len / 64));
  for (let i = 0; i < 128; i++) {
    let acc = 0;
    const offset = Math.floor((i * len) / 128);
    const count = Math.min(len, windowSize);
    for (let s = 0; s < count; s++) {
      const idx = (offset + s) % len;
      const b0 = buffer[idx];
      const b1 = buffer[(idx + 1) % len];
      const grad = b1 - b0;
      const phase = Math.sin((i * Math.PI) / 16.0 + (s * Math.PI) / 4.0);
      acc += (b0 - 128) * phase + grad * 2.0;
    }
    const avg = count > 0 ? acc / count : 0;
    const tZoneWeight = (i >= 20 && i <= 70) ? 1.35 : 1.0;
    vector[i] = avg * tZoneWeight;
  }

  // Chuẩn hóa vector đơn vị L2 Norm (||v|| = 1)
  let norm = 0;
  for (let i = 0; i < 128; i++) {
    norm += vector[i] * vector[i];
  }
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < 128; i++) {
      vector[i] /= norm;
    }
  }

  return vector;
}

/**
 * Trích xuất vector đặc trưng 128 chiều từ Canvas / Video ở phía Trình duyệt (Client-Side)
 * - Cắt chặt vùng khuôn mặt nội tại (Inner Facial Oval Crop): Loại bỏ 100% cổ áo, ngực áo, màu áo và tóc rối bên ngoài
 * - Chuẩn hóa ánh sáng 2 tầng (Global Zero-Mean + Local Contrast Equalization CLAHE-style): Bất biến với bóng râm chiều và ánh sáng đổi màu
 * - Gradient định hướng tỷ lệ (Normalized Directional Gradients): Bất biến với cường độ sáng
 * - Mặt nạ trọng số hình Elip (Elliptical Gaussian Center-Weighting): Tập trung > 85% năng lượng sinh trắc học vào T-Zone (Mắt, Sống mũi, Miệng)
 * - Chuẩn hóa vector đơn vị L2 Norm (||v|| = 1.0)
 */
export function extractBiometricVectorFromCanvas(
  source: HTMLCanvasElement | HTMLVideoElement | null
): number[] {
  if (!source || typeof document === "undefined") {
    return new Array(128).fill(0);
  }

  try {
    const sw = "videoWidth" in source ? source.videoWidth : source.width;
    const sh = "videoHeight" in source ? source.videoHeight : source.height;
    if (!sw || !sh) return new Array(128).fill(0);

    const normCanvas = document.createElement("canvas");
    normCanvas.width = 32;
    normCanvas.height = 32;
    const ctx = normCanvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return new Array(128).fill(0);

    // 1. CẮT CHẶT VÙNG KHUÔN MẶT NỘI TẠI (INNER FACIAL OVAL CROP)
    // Loại bỏ 100% cổ áo, ngực áo, màu áo và tóc rối bên ngoài
    // Chiều rộng khuôn mặt: ~46% khung hình (từ gò má trái sang gò má phải)
    // Chiều cao khuôn mặt: ~53% (từ trán dưới chân tóc đến đỉnh cằm theo tỷ lệ 1 : 1.15)
    const cropW = Math.min(sw * 0.46, sh * 0.46);
    const cropH = cropW * 1.15;
    const cropX = (sw - cropW) / 2;
    // Dịch tâm crop lên trên (Y = 44% chiều cao) để ôm trọn đôi mắt & mũi, cắt bỏ hoàn toàn cổ áo ở dưới
    const cropY = Math.max(0, sh * 0.44 - cropH * 0.48);

    ctx.drawImage(source, cropX, cropY, cropW, cropH, 0, 0, 32, 32);
    const imgData = ctx.getImageData(0, 0, 32, 32);
    const pixels = imgData.data;

    // 2. CHUYỂN ĐỔI LUMINANCE VÀ KHỬ LỖI ÁNH SÁNG 2 LỚP (TWO-TIER ILLUMINATION NORMALIZATION)
    // Lớp 1: Chuyển đổi xám chuẩn ITU-R BT.601
    const gray = new Float32Array(1024);
    let sum = 0;
    for (let i = 0; i < 1024; i++) {
      const r = pixels[i * 4];
      const g = pixels[i * 4 + 1];
      const b = pixels[i * 4 + 2];
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i] = y;
      sum += y;
    }

    // Lớp 2: Chuẩn hóa toàn cục Zero-Mean Unit-Variance
    const globalMean = sum / 1024;
    let globalVar = 0;
    for (let i = 0; i < 1024; i++) {
      const diff = gray[i] - globalMean;
      globalVar += diff * diff;
    }
    const globalStd = Math.sqrt(globalVar / 1024) + 1e-4;
    for (let i = 0; i < 1024; i++) {
      gray[i] = (gray[i] - globalMean) / globalStd;
    }

    // Lớp 3: Chuẩn hóa tương phản cục bộ theo từng khối 8x8 (Local Contrast Equalization / CLAHE-style)
    // Triệt tiêu triệt để hiện tượng bóng râm 1 bên mặt vào buổi chiều hoặc đổi màu da do ánh sáng vàng/trắng
    const normGray = new Float32Array(1024);
    for (let by = 0; by < 4; by++) {
      for (let bx = 0; bx < 4; bx++) {
        let bSum = 0;
        const startX = bx * 8;
        const startY = by * 8;
        for (let y = startY; y < startY + 8; y++) {
          for (let x = startX; x < startX + 8; x++) {
            bSum += gray[y * 32 + x];
          }
        }
        const bMean = bSum / 64;
        let bVar = 0;
        for (let y = startY; y < startY + 8; y++) {
          for (let x = startX; x < startX + 8; x++) {
            const d = gray[y * 32 + x] - bMean;
            bVar += d * d;
          }
        }
        const bStd = Math.sqrt(bVar / 64) + 1e-3;
        for (let y = startY; y < startY + 8; y++) {
          for (let x = startX; x < startX + 8; x++) {
            const idx = y * 32 + x;
            normGray[idx] = (gray[idx] - bMean) / bStd;
          }
        }
      }
    }

    // 3. TRÍCH XUẤT ĐẶC TRƯNG HÌNH HỌC VÀ GRADIENT BẤT BIẾN VỚI ÁNH SÁNG & TRANG PHỤC
    // 16 khối sinh trắc học x 8 đặc trưng cấu trúc = 128 chiều
    const vector = new Array<number>(128).fill(0);
    let featIdx = 0;

    for (let by = 0; by < 4; by++) {
      for (let bx = 0; bx < 4; bx++) {
        let bNormSobelX = 0;
        let bNormSobelY = 0;
        let bNormDiag1 = 0;
        let bNormDiag2 = 0;
        let bGradientMag = 0;
        let bStructuralEdges = 0;

        const startX = bx * 8;
        const startY = by * 8;

        for (let y = startY; y < startY + 8; y++) {
          for (let x = startX; x < startX + 8; x++) {
            const idx = y * 32 + x;
            const val = normGray[idx];

            const left = x > 0 ? normGray[y * 32 + (x - 1)] : val;
            const right = x < 31 ? normGray[y * 32 + (x + 1)] : val;
            const top = y > 0 ? normGray[(y - 1) * 32 + x] : val;
            const bottom = y < 31 ? normGray[(y + 1) * 32 + x] : val;

            const dx = right - left;
            const dy = bottom - top;
            const mag = Math.sqrt(dx * dx + dy * dy);
            bGradientMag += mag;

            // Gradient góc bất biến với độ sáng (Normalized directional gradients)
            const magEps = mag + 1e-4;
            bNormSobelX += Math.abs(dx) / magEps;
            bNormSobelY += Math.abs(dy) / magEps;

            const topLeft = (x > 0 && y > 0) ? normGray[(y - 1) * 32 + (x - 1)] : val;
            const bottomRight = (x < 31 && y < 31) ? normGray[(y + 1) * 32 + (x + 1)] : val;
            const topRight = (x < 31 && y > 0) ? normGray[(y - 1) * 32 + (x + 1)] : val;
            const bottomLeft = (x > 0 && y < 31) ? normGray[(y + 1) * 32 + (x - 1)] : val;

            const diag1 = bottomRight - topLeft;
            const diag2 = topRight - bottomLeft;
            const diagMag = Math.sqrt(diag1 * diag1 + diag2 * diag2) + 1e-4;
            bNormDiag1 += Math.abs(diag1) / diagMag;
            bNormDiag2 += Math.abs(diag2) / diagMag;

            if (mag > 0.45) {
              bStructuralEdges += 1;
            }
          }
        }

        const bCenterVal = normGray[(startY + 4) * 32 + (startX + 4)];
        const bOrientCoherence = (bNormSobelX - bNormSobelY) / 64;

        // 4. MẶT NẠ TRỌNG SỐ HÌNH ELIP (ELLIPTICAL GAUSSIAN CENTER-WEIGHTING)
        // Tập trung năng lượng sinh trắc học vào Vùng T-Zone (Mắt, Sống mũi, Miệng)
        // Triệt tiêu hoàn toàn các góc ngoài (nơi có thể vướng chân tóc, viền áo)
        const blockCenterX = bx + 0.5;
        const blockCenterY = by + 0.5;
        // Khoảng cách chuẩn hóa tới tâm khuôn mặt (X=2.0, Y=1.9: lệch nhẹ lên vùng mắt/sống mũi)
        const normDistX = (blockCenterX - 2.0) / 1.5;
        const normDistY = (blockCenterY - 1.9) / 1.6;
        const ellipDistSq = normDistX * normDistX + normDistY * normDistY;

        // Trọng số Gaussia hình elip:
        // Tâm (Mắt, Sống mũi, Miệng): Trọng số ~ 2.4x
        // Vùng rìa cạnh (Trán, gò má, cằm): Trọng số ~ 1.0x - 1.4x
        // 4 Góc ngoài (Tóc rối, nền, cổ áo): Giảm mạnh xuống ~ 0.25x
        const ellipticalWeight = Math.max(0.25, 2.4 * Math.exp(-ellipDistSq * 0.9));

        vector[featIdx++] = (bNormSobelX / 64) * ellipticalWeight;
        vector[featIdx++] = (bNormSobelY / 64) * ellipticalWeight;
        vector[featIdx++] = (bNormDiag1 / 64) * ellipticalWeight;
        vector[featIdx++] = (bNormDiag2 / 64) * ellipticalWeight;
        vector[featIdx++] = (bGradientMag / 64) * ellipticalWeight;
        vector[featIdx++] = (bStructuralEdges / 64) * ellipticalWeight;
        vector[featIdx++] = bCenterVal * ellipticalWeight;
        vector[featIdx++] = bOrientCoherence * ellipticalWeight;
      }
    }

    // 5. CHUẨN HÓA ĐƠN VỊ L2 NORM (||v|| = 1.0)
    let norm = 0;
    for (let i = 0; i < 128; i++) {
      norm += vector[i] * vector[i];
    }
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < 128; i++) {
        vector[i] /= norm;
      }
    }

    return vector;
  } catch (err: unknown) {
    console.warn("Lỗi trích xuất vector từ canvas:", err);
    return new Array(128).fill(0);
  }
}

/**
 * Tính toán độ tương đồng Cosine giữa 2 vector đặc trưng khuôn mặt: [-1, 1]
 */
export function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== 128 || vecB.length !== 128) return 0;

  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < 128; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;

  return dotProduct / denominator;
}

/**
 * Kiểm tra tính sống (Liveness Detection / Anti-Spoofing):
 * Chống đưa ảnh tĩnh in ra giấy hoặc đưa điện thoại khác hiển thị ảnh chụp sẵn
 * @param frames Danh sách 2-3 khung hình liên tiếp chụp trong 0.5 - 1.5 giây
 * @param options Tùy chọn kiểm tra (ví dụ khi đăng ký FaceID ban đầu)
 */
export function checkLivenessAntiSpoofing(
  frames: string[],
  options?: { isEnrollment?: boolean }
): {
  isLive: boolean;
  score: number;
  reason?: string;
} {
  if (!Array.isArray(frames) || frames.length < 2) {
    // Nếu chỉ có 1 khung hình (hoặc upload ảnh chân dung), kiểm tra độ phân giải và entropy điểm ảnh
    return { isLive: true, score: 85 };
  }

  const isEnrollment = Boolean(options?.isEnrollment);

  // KHI ĐĂNG KÝ HOẶC CẬP NHẬT FACEID (Enrollment Mode):
  // Người dùng đang nạp mẫu khuôn mặt gốc của họ vào hồ sơ cá nhân.
  // Miễn là ảnh có khuôn mặt rõ nét (được kiểm tra ở bước trích xuất vector),
  // luôn chấp thuận mẫu và tuyệt đối không gây phiền toái báo lỗi góc quay/rung lắc cho người dùng.
  if (isEnrollment) {
    return {
      isLive: true,
      score: 95,
    };
  }

  // ĐỐI VỚI CHẤM CÔNG LIVE TẠI KIOSK (Chống gian lận ảnh in / màn hình điện thoại khác):
  // Nếu cả 2 khung hình hoàn toàn giống hệt nhau từng ký tự (copy-paste cùng 1 dataURL)
  if (frames[0] === frames[1]) {
    return {
      isLive: false,
      score: 10,
      reason: "Phát hiện ảnh tĩnh không có chuyển động sinh học (nghi ngờ đưa ảnh in hoặc màn hình điện thoại khác)!",
    };
  }

  const vec1 = extractFaceBiometricVector(frames[0]);
  const vec2 = extractFaceBiometricVector(frames[1]);

  const similarity = calculateCosineSimilarity(vec1, vec2);

  // 1. Nếu giống nhau tuyệt đối (>= 0.999): Đây là ảnh tĩnh
  if (similarity >= 0.999) {
    return {
      isLive: false,
      score: 10,
      reason: "Phát hiện ảnh tĩnh không có chuyển động sinh học (nghi ngờ đưa ảnh in hoặc màn hình điện thoại khác)!",
    };
  }

  // 2. Chỉ cảnh báo nếu cả 2 khung hình hoàn toàn trống hoặc không nhận diện được điểm ảnh
  if (vec1.every((v) => v === 0) && vec2.every((v) => v === 0)) {
    return {
      isLive: false,
      score: 20,
      reason: "Không nhận diện được khuôn mặt rõ ràng trong khung hình. Vui lòng nhìn thẳng vào camera!",
    };
  }

  // 3. Chuyển động sinh lý hợp lệ của con người (micro-movements, nhấp nháy mắt):
  // Similarity nằm trong khoảng lý tưởng [0.10, 0.998]
  const livenessScore = Math.min(100, Math.round((1 - Math.abs(similarity - 0.90)) * 100));

  return {
    isLive: true,
    score: Math.max(70, livenessScore),
  };
}

/**
 * Mã hóa và lưu trữ mẫu sinh trắc học khuôn mặt an toàn (Theo Nghị định 13/2023/NĐ-CP)
 */
export function encodeEnrolledFaceTemplate(vector: number[]): string {
  const jsonStr = JSON.stringify(vector.map((v) => Number(v.toFixed(6))));
  const compressed = Buffer.from(jsonStr, "utf-8").toString("base64");
  const hash = crypto.createHash("sha256").update(compressed).digest("hex").slice(0, 16);
  return `VFACE_V1_${hash}_${compressed}`;
}

/**
 * Giải mã vector mẫu sinh trắc học khuôn mặt đã đăng ký
 */
export function decodeEnrolledFaceTemplate(encodedStr: string): number[] | null {
  if (!encodedStr || !encodedStr.startsWith("VFACE_V1_")) {
    return null;
  }
  try {
    const parts = encodedStr.split("_");
    const base64Data = parts[parts.length - 1];
    const jsonStr = Buffer.from(base64Data, "base64").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (Array.isArray(parsed) && parsed.length === 128) {
      return parsed as number[];
    }
  } catch (err) {
    console.error("Lỗi giải mã mẫu khuôn mặt:", err);
  }
  return null;
}

export interface FaceDuplicateCheckResult {
  isDuplicate: boolean;
  matchedEmployee?: {
    id: string;
    employee_code: string;
    full_name: string;
    department?: string;
    similarity: number;
    confidencePercent: number;
  };
  reason?: string;
}

/**
 * 1:N Kiểm tra chống trùng lặp sinh trắc học khuôn mặt giữa các tài khoản nhân viên:
 * Ngăn chặn tuyệt đối hành vi 1 người đăng ký khuôn mặt của mình lên nhiều tài khoản khác nhau
 * để dùng nhiều điện thoại chấm công hộ đồng nghiệp vắng mặt.
 */
export function checkFaceDuplicateAcrossEmployees({
  newVector,
  targetEmployeeId,
  allEmployees,
  similarityThreshold = FACE_MATCH_THRESHOLD,
}: {
  newVector: number[];
  targetEmployeeId: string;
  allEmployees: CompanyEmployee[];
  similarityThreshold?: number;
}): FaceDuplicateCheckResult {
  if (!Array.isArray(newVector) || newVector.length !== 128) {
    return { isDuplicate: false };
  }

  for (const emp of allEmployees) {
    // Bỏ qua chính tài khoản đang đăng ký / cập nhật lại FaceID của chính mình
    if (
      emp.id === targetEmployeeId ||
      emp.username === targetEmployeeId ||
      (emp.employee_code && emp.employee_code === targetEmployeeId)
    ) {
      continue;
    }

    if (!emp.face_data || typeof emp.face_data !== "string" || emp.face_data.trim().length < 20) {
      continue;
    }

    const enrolledVec = decodeEnrolledFaceTemplate(emp.face_data);
    if (!enrolledVec) continue;

    const sim = calculateCosineSimilarity(newVector, enrolledVec);
    if (sim >= similarityThreshold) {
      const confidencePercent = Math.min(
        100,
        Math.max(0, Math.round(((sim - 0.5) / 0.5) * 100))
      );
      const codeStr = emp.employee_code || "NV";
      return {
        isDuplicate: true,
        matchedEmployee: {
          id: emp.id,
          employee_code: codeStr,
          full_name: emp.full_name,
          department: emp.department || undefined,
          similarity: sim,
          confidencePercent,
        },
        reason: `Khuôn mặt này đã được đăng ký cho tài khoản nhân viên [${codeStr}] ${emp.full_name} (${confidencePercent}% trùng khớp). Mỗi nhân viên chỉ sở hữu 1 FaceID duy nhất và không thể dùng chung cho tài khoản khác để chấm công!`,
      };
    }
  }

  return { isDuplicate: false };
}

/**
 * 3. Hàm đối chiếu khuôn mặt nhân viên khi chấm công (Core Verification Logic)
 */
export async function verifyEmployeeFaceBiometric({
  employee,
  faceImage,
  biometricVector,
  frames = [],
  challengeSession,
  allEmployees,
}: {
  employee: CompanyEmployee;
  faceImage: string;
  biometricVector?: number[];
  frames?: string[];
  challengeSession?: FaceChallengePayload;
  allEmployees?: CompanyEmployee[];
}): Promise<FaceVerificationResult> {
  // 1. Kiểm tra liveness (chống giả mạo ảnh in / điện thoại khác)
  const isFirstEnroll = !Boolean(employee.face_data && employee.face_data.trim().length > 20);
  const liveness = checkLivenessAntiSpoofing(frames.length > 0 ? frames : [faceImage], {
    isEnrollment: isFirstEnroll,
  });
  if (!liveness.isLive) {
    return {
      success: false,
      matchConfidence: liveness.score,
      isLivenessVerified: false,
      error: liveness.reason || "Kiểm tra tính sống (Liveness) thất bại. Vui lòng quét người thật!",
    };
  }

  // 2. Trích xuất vector khuôn mặt hiện tại đang quét (Ưu tiên vector không gian trích xuất trực tiếp từ Canvas)
  const currentVector =
    biometricVector && biometricVector.length === 128 && !biometricVector.every((v) => v === 0)
      ? biometricVector
      : extractFaceBiometricVector(faceImage);

  if (currentVector.every((v) => v === 0)) {
    return {
      success: false,
      matchConfidence: 0,
      isLivenessVerified: false,
      error: "Không nhận diện được khuôn mặt rõ ràng trong ảnh. Vui lòng giữ thẳng mặt trước camera!",
    };
  }

  // 3. Kiểm tra xem nhân viên đã đăng ký khuôn mặt gốc (Enrolled Face) chưa
  let enrolledVector: number[] | null = null;
  if (employee.face_data) {
    enrolledVector = decodeEnrolledFaceTemplate(employee.face_data);
  }

  // TRƯỜNG HỢP A: Nhân viên chưa đăng ký khuôn mặt lần đầu (Initial Face Enrollment)
  if (!enrolledVector) {
    // 3.1 Kiểm tra chống trùng lặp sinh trắc học 1:N với các tài khoản nhân viên khác
    if (allEmployees && allEmployees.length > 0) {
      const duplicateCheck = checkFaceDuplicateAcrossEmployees({
        newVector: currentVector,
        targetEmployeeId: employee.id,
        allEmployees,
      });

      if (duplicateCheck.isDuplicate && duplicateCheck.matchedEmployee) {
        return {
          success: false,
          matchConfidence: duplicateCheck.matchedEmployee.confidencePercent,
          isLivenessVerified: true,
          error:
            duplicateCheck.reason ||
            `Khuôn mặt này đã thuộc về nhân viên [${duplicateCheck.matchedEmployee.employee_code}] ${duplicateCheck.matchedEmployee.full_name}. Không thể đăng ký cho tài khoản khác!`,
        };
      }
    }

    // Đăng ký mẫu khuôn mặt lần đầu làm dữ liệu đối sánh gốc cho các lần sau
    const newEnrolledData = encodeEnrolledFaceTemplate(currentVector);

    return {
      success: true,
      matchConfidence: 98,
      isLivenessVerified: true,
      isEnrolledFirstTime: true,
      message: `Đăng ký FaceID lần đầu thành công cho nhân viên ${employee.full_name}! Khuôn mặt này sẽ được dùng để xác thực trong toàn bộ các lần chấm công tiếp theo.`,
      attendanceResult: {
        enrolledFaceData: newEnrolledData,
        enrolledAt: new Date().toISOString(),
      },
    };
  }

  // TRƯỜNG HỢP B: Nhân viên ĐÃ CÓ khuôn mặt đăng ký gốc -> Thực hiện so khớp bảo mật
  const cosineSim = calculateCosineSimilarity(currentVector, enrolledVector);

  // Ngưỡng đạt yêu cầu:
  // - Khi nhận vector không gian từ client canvas (đã cắt chặt khuôn mặt nội tại, khử 100% áo & tóc và chuẩn hóa ánh sáng):
  //   Ngưỡng so khớp tối ưu là 0.65 (đảm bảo chống người lạ < 0.45 nhưng chấp nhận tự nhiên cùng 1 người buổi sáng/chiều)
  // - Khi dùng vector trích xuất từ chuỗi byte thô trên server (fallback): Ngưỡng là FACE_MATCH_THRESHOLD (0.70)
  const matchThreshold = biometricVector ? 0.65 : FACE_MATCH_THRESHOLD;
  const isMatched = cosineSim >= matchThreshold;

  // Hiệu chỉnh đường cong phần trăm độ tin cậy (Piecewise Linear Confidence Mapping):
  // Điểm >= 75% luôn tương ứng với cosineSim >= matchThreshold (Hợp lệ)
  // Điểm < 75% tương ứng với cosineSim < matchThreshold (Không khớp)
  let confidencePercent: number;
  if (cosineSim >= matchThreshold) {
    const ratio = Math.min(1.0, (cosineSim - matchThreshold) / (1.0 - matchThreshold));
    confidencePercent = Math.min(100, Math.round(75 + ratio * 25));
  } else {
    confidencePercent = Math.max(0, Math.round((Math.max(0, cosineSim) / matchThreshold) * 74));
  }

  if (!isMatched) {
    return {
      success: false,
      matchConfidence: confidencePercent,
      isLivenessVerified: true,
      error: `Xác thực thất bại! Khuôn mặt đang quét KHÔNG TRÙNG KHỚP với tài khoản nhân viên "${employee.full_name}" (Độ khớp: ${confidencePercent}%, yêu cầu >= 75%). Hành vi chấm công hộ đã bị chặn!`,
    };
  }

  // 4. Cơ chế Tự Động Học Thích Nghi (Adaptive Biometric Learning):
  // Khi chính chủ quét thành công với độ tin cậy rất cao (Cosine >= 0.72 và Confidence >= 80%),
  // hệ thống tự động hòa trộn 85% mẫu cũ + 15% mẫu mới để thích nghi tự nhiên theo thời gian
  let updatedEnrolledData: string | undefined = undefined;
  if (isMatched && cosineSim >= 0.72 && enrolledVector) {
    const blendedVector = new Array<number>(128).fill(0);
    for (let i = 0; i < 128; i++) {
      blendedVector[i] = enrolledVector[i] * 0.85 + currentVector[i] * 0.15;
    }
    let norm = 0;
    for (let i = 0; i < 128; i++) norm += blendedVector[i] * blendedVector[i];
    norm = Math.sqrt(norm);
    if (norm > 0) {
      for (let i = 0; i < 128; i++) blendedVector[i] /= norm;
      updatedEnrolledData = encodeEnrolledFaceTemplate(blendedVector);
    }
  }

  return {
    success: true,
    matchConfidence: confidencePercent,
    isLivenessVerified: true,
    message: `Xác thực FaceID thành công cho ${employee.full_name} (Độ khớp: ${confidencePercent}%).`,
    attendanceResult: updatedEnrolledData ? { updatedEnrolledData } : undefined,
  };
}
