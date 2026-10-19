/**
 * Tiện ích mã hóa và giải mã phiên đăng nhập (Session Cookie: company_session)
 * Hỗ trợ chuyển đổi an toàn 2 chiều giữa Unicode UTF-8 (Tiếng Việt có dấu)
 * và Base64URL không chứa các ký tự đặc biệt (=, +, /) gây lỗi cookie hoặc proxy middleware.
 */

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
 * Mã hóa object dữ liệu phiên thành chuỗi base64url an toàn cho Cookie
 */
export function encodeSessionCookie(user: SessionUserData): string {
  const jsonStr = JSON.stringify(user);
  return Buffer.from(jsonStr, "utf-8").toString("base64url");
}

/**
 * Giải mã an toàn chuỗi cookie phiên từ request
 * Hỗ trợ cả base64url mới lẫn base64/URL-encoded cũ để tương thích ngược 100%
 */
export function decodeSessionCookie(cookieValue?: string | null): SessionUserData | null {
  if (!cookieValue || typeof cookieValue !== "string") return null;

  const trimmed = cookieValue.trim();
  if (!trimmed) return null;

  // Thử lần lượt các định dạng giải mã
  // 1. decodeURIComponent trước để xử lý nếu cookie bị browser encode (%3D, ...)
  try {
    const unescaped = decodeURIComponent(trimmed);
    const jsonStr = Buffer.from(unescaped, "base64").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
      return parsed as SessionUserData;
    }
  } catch {}

  // 2. base64url tiêu chuẩn
  try {
    const jsonStr = Buffer.from(trimmed, "base64url").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
      return parsed as SessionUserData;
    }
  } catch {}

  // 3. base64 thông thường
  try {
    const jsonStr = Buffer.from(trimmed, "base64").toString("utf-8");
    const parsed = JSON.parse(jsonStr);
    if (parsed && typeof parsed === "object" && (parsed.id || parsed.username)) {
      return parsed as SessionUserData;
    }
  } catch {}

  return null;
}
