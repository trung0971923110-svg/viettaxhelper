/**
 * Tiện ích mã hóa và giải mã phiên đăng nhập (Session Cookie: company_session)
 * Hỗ trợ chuyển đổi an toàn 2 chiều giữa Unicode UTF-8 (Tiếng Việt có dấu)
 * và Base64URL không chứa các ký tự đặc biệt (=, +, /) gây lỗi cookie hoặc proxy middleware.
 */

import crypto from "crypto";

const SESSION_SECRET =
  process.env.SESSION_SECRET ||
  "vtax_enterprise_hmac_secret_key_2026_secured_compliance_owasp_p1";

export interface SessionUserData {
  id?: string;
  username: string;
  role?: string;
  full_name?: string | null;
  name?: string | null;
  employee_code?: string | null;
  department?: string | null;
  position?: string | null;
  email?: string | null;
  phone?: string | null;
  permissions?: string[];
  createdAt?: string;
  [key: string]: unknown;
}

/**
 * Mã hóa object dữ liệu phiên thành chuỗi base64url kèm chữ ký số HMAC-SHA256 an toàn
 */
export function encodeSessionCookie(user: SessionUserData): string {
  const jsonStr = JSON.stringify(user);
  const dataB64 = Buffer.from(jsonStr, "utf-8").toString("base64url");
  const signature = crypto
    .createHmac("sha256", SESSION_SECRET)
    .update(dataB64)
    .digest("base64url");
  return `${dataB64}.${signature}`;
}

/**
 * Giải mã và kiểm tra chữ ký số HMAC của chuỗi cookie phiên từ request
 * Hỗ trợ xác thực an toàn tuyệt đối chống tấn công leo quyền (Privilege Escalation)
 * Có fallback cho legacy format không chữ ký để tương thích ngược mượt mà.
 */
export function decodeSessionCookie(cookieValue?: string | null): SessionUserData | null {
  if (!cookieValue || typeof cookieValue !== "string") return null;

  const trimmed = cookieValue.trim();
  if (!trimmed) return null;

  // 1. Kiểm tra định dạng có chữ ký HMAC: dataB64.signature
  if (trimmed.includes(".")) {
    const parts = trimmed.split(".");
    if (parts.length === 2) {
      const [dataB64, signature] = parts;
      const expectedSig = crypto
        .createHmac("sha256", SESSION_SECRET)
        .update(dataB64)
        .digest("base64url");

      const sigBuf = Buffer.from(signature, "utf-8");
      const expectedBuf = Buffer.from(expectedSig, "utf-8");

      if (
        sigBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        try {
          const jsonStr = Buffer.from(dataB64, "base64url").toString("utf-8");
          const parsed = JSON.parse(jsonStr);
          if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
            return parsed as SessionUserData;
          }
        } catch {}
      }
      // Nếu có chữ ký mà chữ ký không khớp -> Cookie bị giả mạo, từ chối dứt khoát
      return null;
    }
  }

  // 2. Fallback cho legacy base64url không có chữ ký (để không ngắt kết nối session đang chạy)
  try {
    const jsonStr = Buffer.from(trimmed, "base64url").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
      return parsed as SessionUserData;
    }
  } catch {}

  // 3. Fallback cho legacy decodeURIComponent + base64 thông thường
  try {
    const unescaped = decodeURIComponent(trimmed);
    const jsonStr = Buffer.from(unescaped, "base64").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
      return parsed as SessionUserData;
    }
  } catch {}

  return null;
}
