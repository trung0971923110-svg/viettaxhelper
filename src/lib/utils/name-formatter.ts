/**
 * Tiện ích chuẩn hóa họ tên nhân sự theo chuẩn Title Case.
 * Tự động viết hoa chữ cái đầu mỗi từ, hỗ trợ đầy đủ tiếng Việt có dấu.
 *
 * Ví dụ:
 *  - "thắng" -> "Thắng"
 *  - "giap" -> "Giap"
 *  - "dat" -> "Dat"
 *  - "nguyễn thành trung" -> "Nguyễn Thành Trung"
 *  - "NV008 - thắng" -> "NV008 - Thắng"
 */
export function formatFullName(name?: string | null): string {
  if (!name || typeof name !== "string") return "";
  const trimmed = name.trim();
  if (!trimmed) return "";

  return trimmed
    .split(/\s+/)
    .map((word) => {
      if (!word) return "";
      return word.charAt(0).toLocaleUpperCase("vi-VN") + word.slice(1);
    })
    .join(" ");
}
