/**
 * Tiện ích chuẩn hóa ngày & giờ theo múi giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+7).
 * Tuyệt đối tránh lỗi lệch 1 ngày khi chạy trên server UTC vào khung 00:00–06:59 sáng VN
 * và tránh gắn hậu tố `.000Z` giả lên giờ địa phương Việt Nam.
 */

const VN_TIME_ZONE = "Asia/Ho_Chi_Minh";

export interface VnDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number;
  minute: number;
  second: number;
  dateStr: string; // YYYY-MM-DD
  timeStr: string; // HH:mm:ss
  monthStr: string; // YYYY-MM
}

export function getVnDateParts(date: Date = new Date()): VnDateParts {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: VN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((p) => p.type === type)?.value || "00";

  const yearStr = lookup("year");
  const monthPart = lookup("month");
  const dayPart = lookup("day");
  let hourPart = lookup("hour");
  if (hourPart === "24") hourPart = "00";
  const minutePart = lookup("minute");
  const secondPart = lookup("second");

  return {
    year: Number(yearStr),
    month: Number(monthPart),
    day: Number(dayPart),
    hour: Number(hourPart),
    minute: Number(minutePart),
    second: Number(secondPart),
    dateStr: `${yearStr}-${monthPart}-${dayPart}`,
    timeStr: `${hourPart}:${minutePart}:${secondPart}`,
    monthStr: `${yearStr}-${monthPart}`,
  };
}

export function getVnDateString(date: Date = new Date()): string {
  return getVnDateParts(date).dateStr;
}

export function getVnTimeString(date: Date = new Date()): string {
  return getVnDateParts(date).timeStr;
}

export function getVnMonthString(date: Date = new Date()): string {
  return getVnDateParts(date).monthStr;
}

/**
 * Tạo Date đại diện cho ngày/giờ VN hiện tại (dùng .getDay() trên chuỗi YYYY-MM-DDT00:00:00+07:00 hoặc Date UTC cố định để lấy đúng thứ trong tuần).
 */
export function getVnDateObject(date: Date = new Date()): Date {
  const p = getVnDateParts(date);
  return new Date(`${p.dateStr}T${p.timeStr}+07:00`);
}

/**
 * Lấy thứ trong tuần (0 = Chủ nhật .. 6 = Thứ 7) đúng theo lịch Việt Nam cho chuỗi YYYY-MM-DD hoặc Date.
 */
export function getVnDayOfWeek(dateInput: string | Date): number {
  const dateStr = typeof dateInput === "string" ? dateInput.slice(0, 10) : getVnDateString(dateInput);
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return new Date().getDay();
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * Chuẩn hóa timestamp ISO chuẩn có múi giờ +07:00 (tránh gắn `.000Z` giả lên giờ VN).
 */
export function toVnIsoTimestamp(dateStr: string, timeStr: string = "00:00:00"): string {
  const cleanDate = dateStr.trim().slice(0, 10);
  const parts = timeStr.trim().split(":");
  const hh = (parts[0] || "00").padStart(2, "0");
  const mm = (parts[1] || "00").padStart(2, "0");
  const ss = (parts[2] || "00").slice(0, 2).padStart(2, "0");
  return `${cleanDate}T${hh}:${mm}:${ss}+07:00`;
}

/**
 * Trả về chuỗi YYYY-MM-DD cộng/trừ số ngày lịch từ 1 ngày cho trước (mặc định hôm nay VN).
 */
export function shiftVnDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return getVnDateString();
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getMonthRangeVn(monthStr: string): {
  year: number;
  month: number;
  daysInMonth: number;
  fromDate: string;
  toDate: string;
} {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec((monthStr || "").trim());
  const nowParts = getVnDateParts();
  const year = match ? Number(match[1]) : nowParts.year;
  const month = match ? Number(match[2]) : nowParts.month;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthPadded = String(month).padStart(2, "0");
  return {
    year,
    month,
    daysInMonth,
    fromDate: `${year}-${monthPadded}-01`,
    toDate: `${year}-${monthPadded}-${String(daysInMonth).padStart(2, "0")}`,
  };
}

/**
 * Danh sách ngày lễ cố định Việt Nam theo tháng-ngày (MM-DD) để fallback khi chưa cấu hình DB.
 */
export const DEFAULT_VN_HOLIDAY_MMDD = new Set<string>([
  "01-01", // Tết Dương lịch
  "04-30", // Giải phóng miền Nam
  "05-01", // Quốc tế Lao động
  "09-02", // Quốc khánh
]);

export function isDefaultVnHoliday(dateStr: string): boolean {
  const mmdd = dateStr.slice(5, 10);
  return DEFAULT_VN_HOLIDAY_MMDD.has(mmdd);
}
