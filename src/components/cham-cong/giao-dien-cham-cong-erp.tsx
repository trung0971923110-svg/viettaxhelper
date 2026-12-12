"use client";

import Link from "next/link";
import { useState, useMemo, useEffect, useRef } from "react";
import {
  Clock,
  CalendarCheck,
  CalendarPlus,
  CalendarMinus,
  CalendarX,
  UsersThree,
  FileText,
  UserCheck,
  Calculator,
  Plus,
  Trash,
  ArrowLeft,
  ArrowUUpLeft,
  NotePencil,
  FloppyDisk,
  ArrowsClockwise,
  CircleNotch,
  MagnifyingGlass,
  FileArrowDown,
  X,
  Buildings,
  CheckCircle,
  WarningCircle,
  PencilSimple,
  Timer,
  Coffee,
  House,
  Check,
  FirstAid,
  PlusCircle,
  Sparkle,
  Hourglass,
  Calendar,
  CaretRight,
  CaretLeft,
  CaretDown,
  CaretUp,
  FilePlus,
  XCircle,
  Info,
  Binoculars,
  Briefcase,
  Warning,
  User,
  Folder,
  FolderOpen,
  Bell,
  PaperPlaneTilt,
  ChatText,
  Eye,
  Funnel,
  Suitcase,
  ListBullets,
  LockKey,
  LockKeyOpen,
  ShieldCheck,
  ListChecks,
  Printer,
  TrendUp,
  Table,
  Fingerprint,
  CalendarDots,
  ClipboardText,
  Database,
} from "@phosphor-icons/react";
import ExcelJS from "exceljs";
import { Decimal } from "decimal.js";
import { CompanyEmployee, AttendanceRecord, AttendanceStatus } from "@/types/cham-cong";
import { useAuth } from "@/hooks/dung-xac-thuc";
import QrScannerModal from "./hop-thoai-quet-qr";
import TabKhaiBaoNgayLe from "./tab-khai-bao-ngay-le";
import TabNguonDuLieu from "./tab-nguon-du-lieu";
import {
  Camera as CameraIcon,
  Monitor as MonitorIcon,
  MoreVertical,
  ShieldAlert,
  Calendar as CalendarIcon,
  Filter as FilterIcon,
  Pencil,
  Cpu,
  Tag as TagIcon,
  SlidersHorizontal,
  BarChart3,
  SunMedium,
  Moon,
} from "lucide-react";
import AttendanceEmployeeTree, { AttendanceDepartmentItem } from "./cay-nhan-vien-cham-cong";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";
import {
  resolveEmployeeShift,
  ShiftMismatchError,
  detectShiftMismatch,
  buildSupplementalShiftInfo,
  isTimeWithinSupplementalWindow,
  isOvernightSplitShift,
  formatLeaveSessionForShift,
  type SupplementalShiftConfig,
} from "@/lib/dich-vu/dich-vu-phan-ca-lam-viec";
import {
  getVnDateString,
  getVnMonthString,
  getVnDayOfWeek,
  isDefaultVnHoliday,
  shiftVnDateString,
} from "@/lib/tien-ich/thoi-gian-vn";
import {
  calculateUnifiedDayAttendance,
  classifySinglePunchHalfOnSplitShift,
  doesEmployeeMatchPunch,
  groupEmployeePunchesByDayWithOvernight,
  inferSinglePunchRoleByShift,
  pairPunchesForDay,
  parseTimeStrToMinutes,
  sanitizeExcelCell,
  type PairingMode,
  type ShiftRuleConfig,
} from "@/lib/cham-cong/quy-tac-tinh-cong";

// =============================================================================
// CÁC ĐỊNH NGHĨA DỮ LIỆU CHUẨN ERP CHẤM CÔNG (media_1790769747877.png & media_1790769572933.png)
// =============================================================================

// 1. Cấu hình Ca làm việc chi tiết (Khai báo ca làm việc)
export interface ErpShift {
  id: string;
  code: string; // C1, C2, HC, OM, TS, R, R0, P, CT, CO, K...
  name: string; // Ca sáng, Ca chiều, Hành chính, Nghỉ ốm...
  category: "WORK" | "LEAVE"; // "Ca làm việc" hoặc "Ca nghỉ vắng"
  shiftType: string; // "Ca sáng", "Ca chiều", "Hành chính", "Ca tối"
  inOutStatus: string; // "Xen kẽ trạng thái", "Tự động theo giờ", "Cố định vào/ra"
  workType: string; // "Làm thêm ngày lễ (300%)", "Ngày thường (100%)", "Ngày nghỉ (200%)"
  pairingMode: string; // "Vào đầu - Ra cuối", "Theo từng cặp vào ra", "Lần đầu trong ngày"
  leaveTypeRef?: string; // Thuộc loại nghỉ

  // Thời gian nửa ca đầu
  firstHalfStart: string; // "06:00:00"
  firstHalfEnd: string; // "10:00:00"
  firstHalfMinutes: number; // 240
  otStartTimeBeforeShift?: string; // "06:00:00"

  // Thời gian nửa ca sau
  secondHalfStart: string; // "10:00:00"
  secondHalfEnd: string; // "14:00:00"
  secondHalfMinutes: number; // 240
  otStartTimeAfterShift: string; // "14:00:00"

  // Thời gian xác định ca
  detectStart: string; // "04:00:00"
  detectEnd: string; // "21:30:00"

  // Các thông số quy định (Phút)
  allowLateMinutes: number; // 5
  allowEarlyMinutes: number; // 5
  attendanceUnitMinutes: number; // 1
  otUnitMinutes: number; // 1
  breakTotalMinutes: number; // 0
  minOtBeforeShift: number; // 60
  minOtAfterShift: number; // 30

  // Checkbox
  addBreakToWorkTime: boolean; // true
  singlePunchCounted: boolean; // true
  compensateOtToWorkTime: boolean; // false
  allowOutNoDeduction: boolean; // false

  // Tương thích tính toán
  workHours?: number;
  workCoefficient?: number;
  isActive?: boolean;
}

// 2. Lịch trình làm việc (Khai báo lịch trình - media_1790769824028.png)
export interface ErpScheduleShiftRow {
  id: string;
  [key: string]: string | undefined;
  sun: string;
  mon: string;
  tue: string;
  wed: string;
  thu: string;
  fri: string;
  sat: string;
}

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

export const DAYS_OF_WEEK: {
  key: DayKey;
  label: string;
  headerBg: string;
  headerBorder: string;
  headerText: string;
  badgeBg: string;
  badgeText: string;
  borderActive: string;
  textCode: string;
  checkboxAccent: string;
  ringActive: string;
  btnBorder: string;
  btnHoverBorder: string;
  btnHoverBg: string;
  btnText: string;
}[] = [
  {
    key: "mon",
    label: "Thứ 2",
    headerBg: "bg-blue-50/80 dark:bg-blue-950/40",
    headerBorder: "border-blue-200 dark:border-blue-900",
    headerText: "text-blue-900 dark:text-blue-200",
    badgeBg: "bg-blue-200/80 dark:bg-blue-900",
    badgeText: "text-blue-800 dark:text-blue-200",
    borderActive: "border-blue-300 dark:border-blue-700/80",
    textCode: "text-blue-700 dark:text-blue-400",
    checkboxAccent: "text-blue-600 accent-blue-600",
    ringActive: "ring-1 ring-blue-400/20",
    btnBorder: "border-blue-300 dark:border-blue-700",
    btnHoverBorder: "hover:border-blue-500",
    btnHoverBg: "hover:bg-blue-50/60 dark:hover:bg-blue-950/40",
    btnText: "text-blue-700 dark:text-blue-300",
  },
  {
    key: "tue",
    label: "Thứ 3",
    headerBg: "bg-blue-50/80 dark:bg-blue-950/40",
    headerBorder: "border-blue-200 dark:border-blue-900",
    headerText: "text-blue-900 dark:text-blue-200",
    badgeBg: "bg-blue-200/80 dark:bg-blue-900",
    badgeText: "text-blue-800 dark:text-blue-200",
    borderActive: "border-blue-300 dark:border-blue-700/80",
    textCode: "text-blue-700 dark:text-blue-400",
    checkboxAccent: "text-blue-600 accent-blue-600",
    ringActive: "ring-1 ring-blue-400/20",
    btnBorder: "border-blue-300 dark:border-blue-700",
    btnHoverBorder: "hover:border-blue-500",
    btnHoverBg: "hover:bg-blue-50/60 dark:hover:bg-blue-950/40",
    btnText: "text-blue-700 dark:text-blue-300",
  },
  {
    key: "wed",
    label: "Thứ 4",
    headerBg: "bg-blue-50/80 dark:bg-blue-950/40",
    headerBorder: "border-blue-200 dark:border-blue-900",
    headerText: "text-blue-900 dark:text-blue-200",
    badgeBg: "bg-blue-200/80 dark:bg-blue-900",
    badgeText: "text-blue-800 dark:text-blue-200",
    borderActive: "border-blue-300 dark:border-blue-700/80",
    textCode: "text-blue-700 dark:text-blue-400",
    checkboxAccent: "text-blue-600 accent-blue-600",
    ringActive: "ring-1 ring-blue-400/20",
    btnBorder: "border-blue-300 dark:border-blue-700",
    btnHoverBorder: "hover:border-blue-500",
    btnHoverBg: "hover:bg-blue-50/60 dark:hover:bg-blue-950/40",
    btnText: "text-blue-700 dark:text-blue-300",
  },
  {
    key: "thu",
    label: "Thứ 5",
    headerBg: "bg-blue-50/80 dark:bg-blue-950/40",
    headerBorder: "border-blue-200 dark:border-blue-900",
    headerText: "text-blue-900 dark:text-blue-200",
    badgeBg: "bg-blue-200/80 dark:bg-blue-900",
    badgeText: "text-blue-800 dark:text-blue-200",
    borderActive: "border-blue-300 dark:border-blue-700/80",
    textCode: "text-blue-700 dark:text-blue-400",
    checkboxAccent: "text-blue-600 accent-blue-600",
    ringActive: "ring-1 ring-blue-400/20",
    btnBorder: "border-blue-300 dark:border-blue-700",
    btnHoverBorder: "hover:border-blue-500",
    btnHoverBg: "hover:bg-blue-50/60 dark:hover:bg-blue-950/40",
    btnText: "text-blue-700 dark:text-blue-300",
  },
  {
    key: "fri",
    label: "Thứ 6",
    headerBg: "bg-blue-50/80 dark:bg-blue-950/40",
    headerBorder: "border-blue-200 dark:border-blue-900",
    headerText: "text-blue-900 dark:text-blue-200",
    badgeBg: "bg-blue-200/80 dark:bg-blue-900",
    badgeText: "text-blue-800 dark:text-blue-200",
    borderActive: "border-blue-300 dark:border-blue-700/80",
    textCode: "text-blue-700 dark:text-blue-400",
    checkboxAccent: "text-blue-600 accent-blue-600",
    ringActive: "ring-1 ring-blue-400/20",
    btnBorder: "border-blue-300 dark:border-blue-700",
    btnHoverBorder: "hover:border-blue-500",
    btnHoverBg: "hover:bg-blue-50/60 dark:hover:bg-blue-950/40",
    btnText: "text-blue-700 dark:text-blue-300",
  },
  {
    key: "sat",
    label: "Thứ 7",
    headerBg: "bg-amber-50/80 dark:bg-amber-950/40",
    headerBorder: "border-amber-200 dark:border-amber-900",
    headerText: "text-amber-900 dark:text-amber-200",
    badgeBg: "bg-amber-200/80 dark:bg-amber-950 text-amber-800 dark:text-amber-200",
    badgeText: "text-amber-800 dark:text-amber-200",
    borderActive: "border-amber-300 dark:border-amber-700/80",
    textCode: "text-amber-700 dark:text-amber-400",
    checkboxAccent: "text-amber-600 accent-amber-600",
    ringActive: "ring-1 ring-amber-400/20",
    btnBorder: "border-amber-300 dark:border-amber-700",
    btnHoverBorder: "hover:border-amber-500",
    btnHoverBg: "hover:bg-amber-50/60 dark:hover:bg-amber-950/40",
    btnText: "text-amber-700 dark:text-amber-300",
  },
  {
    key: "sun",
    label: "Chủ Nhật",
    headerBg: "bg-purple-50/80 dark:bg-purple-950/40",
    headerBorder: "border-purple-200 dark:border-purple-900",
    headerText: "text-purple-900 dark:text-purple-200",
    badgeBg: "bg-purple-200/80 dark:bg-purple-900",
    badgeText: "text-purple-800 dark:text-purple-200",
    borderActive: "border-purple-300 dark:border-purple-700/80",
    textCode: "text-purple-600 dark:text-purple-400",
    checkboxAccent: "text-purple-600 accent-purple-600",
    ringActive: "ring-1 ring-purple-400/20",
    btnBorder: "border-purple-300 dark:border-purple-700",
    btnHoverBorder: "hover:border-purple-500",
    btnHoverBg: "hover:bg-purple-50/60 dark:hover:bg-purple-950/40",
    btnText: "text-purple-700 dark:text-purple-300",
  },
];

export interface ErpSchedule {
  id: string;
  code: string;
  name: string;
  inOutMode?: string;
  allDays?: boolean;
  shifts?: ErpScheduleShiftRow[];
  mondayShift?: string;
  tuesdayShift?: string;
  wednesdayShift?: string;
  thursdayShift?: string;
  fridayShift?: string;
  saturdayShift?: string;
  sundayShift?: string;
}

// 3. Phân công lịch trình (Sắp xếp lịch trình)
export interface ErpScheduleAssignment {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  scheduleId: string;
  scheduleName: string;
  effectiveDate: string;
}

// 4. Loại nghỉ vắng (Danh mục loại nghỉ & Chế độ công)
export interface ErpAbsenceType {
  id: string;
  stt?: number;
  code: string; // P, CT, CO, OM, TS, R, RO, K...
  name: string;
  addToTotalWork?: boolean; // Hưởng 100% lương doanh nghiệp (cộng vào công)
  hasSocialInsurance?: boolean; // Chế độ Bảo hiểm Xã hội (BHXH) chi trả
  salaryRate: number; // % hưởng lương: 100, 75, 0...
  symbol: string; // Ký hiệu chấm công
  description: string;
  color?: string;
  maxDaysPerYear?: number | null; // Số ngày hưởng tối đa trong năm (ví dụ: 12 ngày cho phép năm, null nếu không giới hạn)
  allowHalfDay?: boolean; // Cho phép nghỉ nửa ngày (0.5 công) (Mặc định: true)
}

// 5. Chấm công vắng (Đơn / Bản ghi nghỉ vắng)
export interface ErpAbsenceRecord {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  absenceTypeCode: string;
  absenceTypeName: string;
  fromDate: string;
  toDate: string;
  session: "Cả ngày" | "Buổi sáng" | "Buổi chiều";
  daysCount: number;
  reason: string;
  status: "Đã duyệt" | "Chờ duyệt" | "Từ chối";
  isPaidLeave?: boolean; // Cờ hưởng lương: true (1 công) / false (0 công)
  rejectReason?: string; // Lý do từ chối đơn từ cấp quản lý
}

export function normalizeAbsenceStatus(status?: string): "Đã duyệt" | "Chờ duyệt" | "Từ chối" {
  const s = String(status || "").toLowerCase().trim();
  if (s === "approved" || s === "đã duyệt" || s === "da duyet" || s === "daduyet") return "Đã duyệt";
  if (
    s === "rejected" ||
    s === "từ chối" ||
    s === "tu choi" ||
    s === "tuchoi" ||
    s === "đã bị từ chối" ||
    s === "da bi tu choi" ||
    s === "cancelled" ||
    s === "canceled" ||
    s === "hủy"
  ) {
    return "Từ chối";
  }
  return "Chờ duyệt";
}

// Chuẩn hóa tên lịch trình, loại bỏ các chú thích khung giờ đằng sau nếu có (ví dụ "(08:00 - 17:00)")
export function cleanScheduleDisplayName(name?: string): string {
  if (!name) return "";
  return name.replace(/\s*\(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}(?:\s*•\s*[^)]*)?\)/gi, "").trim();
}

// Hàm đồng bộ và làm sạch lịch trình theo danh mục ca làm việc (Single Source of Truth)
// Tự động loại bỏ bất kỳ dòng cấu hình mồ côi hoặc ca đã bị xóa khỏi lịch trình
export function sanitizeSchedulesWithShifts(schedulesList: ErpSchedule[], currentShifts: ErpShift[]): ErpSchedule[] {
  const validShiftCodes = new Set(
    (currentShifts || [])
      .filter((s) => s.code && s.code.trim() && s.category !== "LEAVE")
      .map((s) => s.code.trim().toUpperCase())
  );

  return (schedulesList || []).map((sch) => {
    const cleanedShifts = (sch.shifts || []).filter((row) => {
      // 1. Nếu id được đặt theo dạng s-{shiftCode}-{timestamp}, kiểm tra xem ca đó còn tồn tại không
      if (row.id) {
        const match = row.id.match(/^s-([a-zA-Z0-9]+)-/);
        if (match && match[1]) {
          const codeUpper = match[1].toUpperCase();
          if (!validShiftCodes.has(codeUpper) && !["1", "2", "3", "4", "5"].includes(codeUpper)) {
            return false;
          }
        }
      }
      // 2. Làm sạch các ô ngày nếu chứa mã ca không tồn tại
      (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).forEach((d) => {
        if (row[d] && !validShiftCodes.has(row[d]!.trim().toUpperCase())) {
          row[d] = "";
        }
      });
      // 3. Loại bỏ dòng nếu toàn bộ 7 ngày đều rỗng
      const hasAnyDay = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).some(
        (d) => row[d] && row[d]!.trim() !== ""
      );
      return hasAnyDay;
    });

    return {
      ...sch,
      shifts: cleanedShifts,
      mondayShift: validShiftCodes.has((sch.mondayShift || "").toUpperCase()) ? sch.mondayShift : "HC",
      tuesdayShift: validShiftCodes.has((sch.tuesdayShift || "").toUpperCase()) ? sch.tuesdayShift : "HC",
      wednesdayShift: validShiftCodes.has((sch.wednesdayShift || "").toUpperCase()) ? sch.wednesdayShift : "HC",
      thursdayShift: validShiftCodes.has((sch.thursdayShift || "").toUpperCase()) ? sch.thursdayShift : "HC",
      fridayShift: validShiftCodes.has((sch.fridayShift || "").toUpperCase()) ? sch.fridayShift : "HC",
      saturdayShift: validShiftCodes.has((sch.saturdayShift || "").toUpperCase()) ? sch.saturdayShift : "HC",
      sundayShift: validShiftCodes.has((sch.sundayShift || "").toUpperCase()) ? sch.sundayShift : "OFF",
    };
  });
}

// Chuyển đổi định dạng ngày ISO (YYYY-MM-DD) sang chuẩn ngày tháng Việt Nam (DD/MM/YYYY)
export function formatDateVN(dateStr?: string): string {
  if (!dateStr) return "";
  const parts = dateStr.trim().split("-");
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
}

// 6. Dữ liệu vào/ra thô ban đầu (Raw Logs - Ghi nhận mỗi lần chấm công QR Động, Web Terminal)
export interface ErpRawPunchLog {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm:ss (chính xác đến từng giây)
  device: string; // "QR Chấm Công"
  machineStatus: "Vào" | "Ra" | "Tự động";
  verifyType: "Mã QR Động" | "Web Terminal" | "Mã số / Web" | string;
  source?: "machine" | "manual" | "web";
  note?: string;
}

// DỮ LIỆU MẪU CHUẨN XÁC 100% THEO HÌNH ẢNH media_1790769747877.png
const DEFAULT_SHIFTS: ErpShift[] = [
  // 1. Nhóm: Danh sách: Ca làm việc
  {
    id: "shift-c1",
    code: "C1",
    name: "Ca sáng",
    category: "WORK",
    shiftType: "Ca sáng",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ca nửa ngày (0.5 công)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "07:30:00",
    firstHalfEnd: "09:30:00",
    firstHalfMinutes: 120,
    secondHalfStart: "09:30:00",
    secondHalfEnd: "11:30:00",
    secondHalfMinutes: 120,
    otStartTimeBeforeShift: "07:30:00",
    otStartTimeAfterShift: "11:30:00",
    detectStart: "06:30:00",
    detectEnd: "12:30:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 4.0,
    workCoefficient: 0.5,
  },
  {
    id: "shift-c2",
    code: "C2",
    name: "Ca chiều",
    category: "WORK",
    shiftType: "Ca chiều",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "14:00:00",
    firstHalfEnd: "18:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "18:00:00",
    secondHalfEnd: "22:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "14:00:00",
    otStartTimeAfterShift: "22:00:00",
    detectStart: "12:00:00",
    detectEnd: "23:59:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
  {
    id: "shift-hc",
    code: "HC",
    name: "Hành chính",
    category: "WORK",
    shiftType: "Hành chính",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "07:30:00",
    firstHalfEnd: "11:30:00",
    firstHalfMinutes: 240,
    secondHalfStart: "13:00:00",
    secondHalfEnd: "17:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "07:30:00",
    otStartTimeAfterShift: "17:00:00",
    detectStart: "06:00:00",
    detectEnd: "22:00:00",
    allowLateMinutes: 15,
    allowEarlyMinutes: 15,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 60,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: false,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },

  {
    id: "shift-c3",
    code: "C3",
    name: "Ca tối",
    category: "WORK",
    shiftType: "Ca tối",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "18:00:00",
    firstHalfEnd: "22:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "22:30:00",
    secondHalfEnd: "02:30:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "18:00:00",
    otStartTimeAfterShift: "02:30:00",
    detectStart: "16:00:00",
    detectEnd: "04:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 30,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
  {
    id: "shift-cd",
    code: "CD",
    name: "Ca đêm",
    category: "WORK",
    shiftType: "Ca đêm",
    inOutStatus: "Xen kẽ trạng thái",
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "22:00:00",
    firstHalfEnd: "02:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "02:00:00",
    secondHalfEnd: "06:00:00",
    secondHalfMinutes: 240,
    otStartTimeBeforeShift: "22:00:00",
    otStartTimeAfterShift: "06:00:00",
    detectStart: "20:00:00",
    detectEnd: "08:00:00",
    allowLateMinutes: 5,
    allowEarlyMinutes: 5,
    attendanceUnitMinutes: 1,
    otUnitMinutes: 1,
    breakTotalMinutes: 0,
    minOtBeforeShift: 60,
    minOtAfterShift: 30,
    addBreakToWorkTime: true,
    singlePunchCounted: true,
    compensateOtToWorkTime: false,
    allowOutNoDeduction: false,
    workHours: 8.0,
    workCoefficient: 1.0,
  },
];

const DEFAULT_SCHEDULES: ErpSchedule[] = [
  {
    id: "sched-lt1",
    code: "LT1",
    name: "Lịch trình 1 (Tự động nhận diện ca)",
    inOutMode: "Chọn giờ tự động - Đi qua đêm",
    allDays: true,
    shifts: [
      { id: "s-1", sun: "", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
      { id: "s-2", sun: "", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
      { id: "s-3", sun: "", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "" },
      { id: "s-4", sun: "", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "" },
      { id: "s-5", sun: "", mon: "CD", tue: "CD", wed: "CD", thu: "CD", fri: "CD", sat: "" },
    ],
    mondayShift: "HC",
    tuesdayShift: "HC",
    wednesdayShift: "HC",
    thursdayShift: "HC",
    fridayShift: "HC",
    saturdayShift: "HC",
    sundayShift: "OFF",
  },
  {
    id: "sched-cd-hc",
    code: "CD-HC",
    name: "Lịch trình Cố định - Ca Hành chính (HC)",
    inOutMode: "Theo ca cố định",
    allDays: false,
    shifts: [
      { id: "s-cd-hc", sun: "OFF", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
    ],
    mondayShift: "HC",
    tuesdayShift: "HC",
    wednesdayShift: "HC",
    thursdayShift: "HC",
    fridayShift: "HC",
    saturdayShift: "HC",
    sundayShift: "OFF",
  },
  {
    id: "sched-cd-c1",
    code: "CD-C1",
    name: "Lịch trình Cố định - Ca Sáng (C1)",
    inOutMode: "Theo ca cố định",
    allDays: false,
    shifts: [
      { id: "s-cd-c1", sun: "OFF", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
    ],
    mondayShift: "C1",
    tuesdayShift: "C1",
    wednesdayShift: "C1",
    thursdayShift: "C1",
    fridayShift: "C1",
    saturdayShift: "C1",
    sundayShift: "OFF",
  },
  {
    id: "sched-cd-c2",
    code: "CD-C2",
    name: "Lịch trình Cố định - Ca Chiều (C2)",
    inOutMode: "Theo ca cố định",
    allDays: false,
    shifts: [
      { id: "s-cd-c2", sun: "OFF", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "C2" },
    ],
    mondayShift: "C2",
    tuesdayShift: "C2",
    wednesdayShift: "C2",
    thursdayShift: "C2",
    fridayShift: "C2",
    saturdayShift: "C2",
    sundayShift: "OFF",
  },
  {
    id: "sched-cd-c3",
    code: "CD-C3",
    name: "Lịch trình Cố định - Ca Tối (C3)",
    inOutMode: "Theo ca cố định",
    allDays: false,
    shifts: [
      { id: "s-cd-c3", sun: "OFF", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "C3" },
    ],
    mondayShift: "C3",
    tuesdayShift: "C3",
    wednesdayShift: "C3",
    thursdayShift: "C3",
    fridayShift: "C3",
    saturdayShift: "C3",
    sundayShift: "OFF",
  },
];

// Danh mục loại nghỉ vắng (Chuẩn Luật Lao Động & Chế độ BHXH)
const DEFAULT_ABSENCE_TYPES: ErpAbsenceType[] = [
  {
    id: "abs-p",
    stt: 1,
    code: "P",
    name: "Nghỉ phép năm",
    addToTotalWork: true,
    hasSocialInsurance: false,
    salaryRate: 100,
    symbol: "P",
    description: "Nghỉ phép năm hưởng 100% lương theo Luật Lao Động",
    maxDaysPerYear: 12,
    allowHalfDay: true,
    color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    id: "abs-ct",
    stt: 2,
    code: "CT",
    name: "Đi công tác",
    addToTotalWork: true,
    hasSocialInsurance: false,
    salaryRate: 100,
    symbol: "CT",
    description: "Đi công tác bên ngoài theo quyết định điều động (hưởng 100% lương)",
    maxDaysPerYear: null,
    allowHalfDay: true,
    color: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800",
  },
  {
    id: "abs-co",
    stt: 3,
    code: "CO",
    name: "Nghỉ con ốm",
    addToTotalWork: false,
    hasSocialInsurance: true,
    salaryRate: 0,
    symbol: "CO",
    description: "Nghỉ chăm sóc con ốm do cơ quan BHXH chi trả trợ cấp",
    maxDaysPerYear: 20,
    allowHalfDay: true,
    color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  {
    id: "abs-om",
    stt: 4,
    code: "OM",
    name: "Nghỉ ốm đau",
    addToTotalWork: false,
    hasSocialInsurance: true,
    salaryRate: 0,
    symbol: "OM",
    description: "Nghỉ ốm đau có xác nhận y tế, BHXH chi trả chế độ ốm đau (75%)",
    maxDaysPerYear: 30,
    allowHalfDay: true,
    color: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800",
  },
  {
    id: "abs-ts",
    stt: 5,
    code: "TS",
    name: "Nghỉ thai sản",
    addToTotalWork: false,
    hasSocialInsurance: true,
    salaryRate: 0,
    symbol: "TS",
    description: "Nghỉ chế độ thai sản theo quy định BHXH chi trả",
    maxDaysPerYear: 180,
    allowHalfDay: false,
    color: "bg-pink-50 text-pink-700 border-pink-200 dark:bg-pink-950/60 dark:text-pink-300 dark:border-pink-800",
  },
  {
    id: "abs-r",
    stt: 6,
    code: "R",
    name: "Việc riêng có lương",
    addToTotalWork: true,
    hasSocialInsurance: false,
    salaryRate: 100,
    symbol: "R",
    description: "Việc riêng có lương (Hiếu, Hỉ theo Điều 115 BLLĐ)",
    maxDaysPerYear: 3,
    allowHalfDay: true,
    color: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800",
  },
  {
    id: "abs-ro",
    stt: 7,
    code: "RO",
    name: "Việc riêng không lương",
    addToTotalWork: false,
    hasSocialInsurance: false,
    salaryRate: 0,
    symbol: "RO",
    description: "Việc riêng không hưởng lương theo thỏa thuận",
    maxDaysPerYear: null,
    allowHalfDay: true,
    color: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
  },
  {
    id: "abs-k",
    stt: 8,
    code: "K",
    name: "Nghỉ khác",
    addToTotalWork: false,
    hasSocialInsurance: false,
    salaryRate: 0,
    symbol: "K",
    description: "Nghỉ khác theo quy chế nội bộ (không hưởng lương)",
    maxDaysPerYear: null,
    allowHalfDay: true,
    color: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
];

const DEFAULT_ABSENCE_RECORDS: ErpAbsenceRecord[] = [
  {
    id: "abs-rec-p-nv001",
    employeeId: "f286d5f4-e25e-45a1-8e40-32d72759e13c",
    employeeCode: "NV001",
    employeeName: "NV kĩ thuật 1",
    department: "Phòng Kỹ Thuật",
    absenceTypeCode: "P",
    absenceTypeName: "Nghỉ phép năm",
    fromDate: "2026-10-01",
    toDate: "2026-10-02",
    session: "Cả ngày",
    daysCount: 2.0,
    isPaidLeave: true,
    reason: "Nghỉ phép năm thường niên giải quyết việc gia đình (Hưởng 100% lương)",
    status: "Đã duyệt",
  },
  {
    id: "abs-rec-ct-kt001",
    employeeId: "b64348c0-88de-4da2-9f13-35f37af0206c",
    employeeCode: "KT001",
    employeeName: "Kế Toán 1",
    department: "Phòng Kế Toán - Tài Chính",
    absenceTypeCode: "CT",
    absenceTypeName: "Công tác",
    fromDate: "2026-10-01",
    toDate: "2026-10-03",
    session: "Cả ngày",
    daysCount: 3.0,
    isPaidLeave: true,
    reason: "Đi công tác đối soát thuế và quyết toán chi nhánh Hải Phòng (Hưởng 100% lương)",
    status: "Đã duyệt",
  },
  {
    id: "abs-rec-ro-nv005",
    employeeId: "ef561b1f-e88d-4048-a284-db53a591c521",
    employeeCode: "NV005",
    employeeName: "Trần Trọng Quyết",
    department: "Phòng Kỹ Thuật",
    absenceTypeCode: "RO",
    absenceTypeName: "Việc riêng không lương",
    fromDate: "2026-10-01",
    toDate: "2026-10-20",
    session: "Cả ngày",
    daysCount: 15.0,
    isPaidLeave: false,
    reason: "Nghỉ việc riêng không hưởng lương dài ngày theo thỏa thuận với công ty (Chăm sóc người thân nằm viện)",
    status: "Đã duyệt",
  },
  {
    id: "abs-rec-om-nv006",
    employeeId: "emp-nv006",
    employeeCode: "NV006",
    employeeName: "Vũ Văn F",
    department: "Phòng Kỹ Thuật",
    absenceTypeCode: "OM",
    absenceTypeName: "Nghỉ ốm đau",
    fromDate: "2026-10-05",
    toDate: "2026-10-07",
    session: "Cả ngày",
    daysCount: 3.0,
    isPaidLeave: false,
    reason: "Điều trị sốt xuất huyết tại bệnh viện Bạch Mai (Có giấy ra viện, cơ quan BHXH chi trả 75% trợ cấp)",
    status: "Đã duyệt",
  },
  {
    id: "abs-rec-co-nv007",
    employeeId: "emp-nv007",
    employeeCode: "NV007",
    employeeName: "Đặng Thị G",
    department: "Phòng Kỹ Thuật",
    absenceTypeCode: "CO",
    absenceTypeName: "Nghỉ con ốm",
    fromDate: "2026-10-08",
    toDate: "2026-10-09",
    session: "Cả ngày",
    daysCount: 2.0,
    isPaidLeave: false,
    reason: "Nghỉ chăm con 3 tuổi sốt viêm phế quản (Có sổ y bạ, quỹ BHXH chi trả trợ cấp)",
    status: "Đã duyệt",
  },
];

// DỮ LIỆU THÔ BAN ĐẦU (Raw Logs - Ghi nhận trực tiếp từ máy chấm công mỗi khi kêu "Xin cảm ơn")
const DEFAULT_RAW_PUNCH_LOGS: ErpRawPunchLog[] = [];

// Định nghĩa các Tab Chấm công & Cấu hình Hệ thống
export type AttendanceTabType =
  | "du-lieu-vao-ra" // 6. Dữ liệu vào/ra
  | "tong-hop-bao-cao" // 7. Tổng hợp Báo cáo
  | "khai-bao-ca" // 1. Khai báo ca
  | "khai-bao-lich-trinh" // 2. Khai báo lịch trình làm việc
  | "sap-xep-lich-trinh" // 3. Sắp xếp lịch trình
  | "khai-bao-nghi-vang" // 4. Khai báo loại nghỉ vắng
  | "cham-cong-vang" // 5. Chấm công vắng
  | "khai-bao-ngay-le" // 8. Khai báo ngày lễ
  | "nguon-du-lieu"; // 9. Nguồn dữ liệu


interface ApiPunchLog {
  id: string;
  employee_id: string;
  employee_code?: string;
  employee_name: string;
  department?: string;
  date: string;
  time: string;
  device?: string;
  machine_status?: string;
  verify_type?: string;
  source?: string;
  note?: string;
}

interface ApiLeaveRecord {
  id: string;
  employee_id: string;
  employee_code?: string;
  employee_name: string;
  department?: string;
  leave_type: string;
  leave_type_name: string;
  from_date: string;
  to_date: string;
  session?: string;
  days?: number;
  days_count?: number;
  is_paid_leave?: boolean;
  reason?: string;
  status?: string;
  created_at?: string;
  approved_by?: string;
}

export interface ErpAttendanceReportRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department?: string;
  date: string;
  dateDisplay?: string;
  timeIn?: string;
  timeOut?: string;
  shiftCode?: string;
  scheduledShiftCode?: string;
  scheduledShiftTime?: string;
  managerNote?: string;
  mismatchError?: { title?: string; message?: string } | null;
  dayOfWeek?: string;
}

// Hàm hiển thị Badge Ghi chú chuẩn Enterprise (Tóm tắt nghiệp vụ + Tooltip chi tiết khi hover)
function renderAttendanceNoteBadge(note?: string, rowDate?: string) {
  if (!note || note.trim() === "" || note.trim() === "-") {
    return <span className="text-slate-400 dark:text-slate-500 font-mono text-xs">-</span>;
  }

  const trimmed = note.trim();

  // 1. DUYỆT BÙ CHẤM CÔNG VẮNG (Chuẩn Enterprise: Badge [Duyệt bù: DD/MM] + Tooltip) - Slate Neutral
  if (trimmed.includes("Duyệt bù") || trimmed.includes("duyệt bù") || trimmed.includes("Duyet bu")) {
    const dateMatch = trimmed.match(/(\d{4})-(\d{1,2})-(\d{1,2})/) || trimmed.match(/(\d{1,2})[\/\-](\d{1,2})/);
    let dateShort = "";
    if (dateMatch) {
      if (dateMatch.length >= 4) {
        const d = String(dateMatch[3]).padStart(2, "0");
        const m = String(dateMatch[2]).padStart(2, "0");
        dateShort = `${d}/${m}`;
      } else if (dateMatch.length >= 3) {
        const d = String(dateMatch[1]).padStart(2, "0");
        const m = String(dateMatch[2]).padStart(2, "0");
        dateShort = `${d}/${m}`;
      }
    }
    if (!dateShort && rowDate) {
      const parts = rowDate.split("-");
      if (parts.length >= 3) {
        dateShort = `${parts[2]}/${parts[1]}`;
      }
    }

    const fullTooltip = `${trimmed} • Được duyệt bù bởi Quản trị viên (Admin)`;

    return (
      <span
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors cursor-default select-none whitespace-nowrap"
        title={fullTooltip}
      >
        <FileText size={12} weight="bold" className="shrink-0 text-slate-500 dark:text-slate-400" />
        <span>Duyệt bù: {dateShort || "Hợp lệ"}</span>
      </span>
    );
  }

  // 2. ĐÚNG CA / SAI CA / ĐÚNG GIỜ (kèm Phép nếu có) - Pill đồng bộ cho cột Tình trạng BC Chi tiết
  if (trimmed.startsWith("Sai ca")) {
    const leaveCodeMatch = trimmed.match(/Phép\s*\(([A-Za-z0-9]+)/i);
    const shortLabel = leaveCodeMatch ? `Sai ca + Phép [${leaveCodeMatch[1].toUpperCase()}]` : "Sai ca";
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <WarningCircle size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{shortLabel}</span>
      </span>
    );
  }

  if (trimmed.startsWith("Đúng ca") || trimmed.startsWith("Đúng giờ") || trimmed.startsWith("Đi làm Lễ")) {
    const leaveCodeMatch = trimmed.match(/Phép\s*\(([A-Za-z0-9]+)/i);
    const baseText = trimmed.startsWith("Đi làm Lễ") ? "Đi làm Lễ (x3)" : "Đúng ca";
    const shortLabel = leaveCodeMatch ? `${baseText} + Phép [${leaveCodeMatch[1].toUpperCase()}]` : baseText;
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 whitespace-nowrap cursor-default"
        title={trimmed === "Đúng giờ" ? "Vào ca và tan ca đúng giờ quy định" : trimmed}
      >
        <Check size={11} weight="bold" className="shrink-0 text-slate-500 dark:text-slate-400" />
        <span>{shortLabel}</span>
      </span>
    );
  }

  // 3. QUÊN CHẤM CÔNG VÀO / RA (cho Nhật ký quẹt thẻ hoặc ghi chú không kèm Đúng ca / Sai ca)
  const forgotTimeMatch = trimmed.match(/Quên\s+(?:vào|ra)\s+lúc\s+\d{1,2}:\d{2}/);
  const legacyForgotOut = trimmed.includes("Quên quẹt ra");
  const legacyForgotIn = trimmed.includes("Quên quẹt vào");
  if (forgotTimeMatch || legacyForgotOut || legacyForgotIn) {
    const labelText = forgotTimeMatch
      ? forgotTimeMatch[0].replace(/\s+/g, " ")
      : legacyForgotOut
      ? trimmed.includes("Quên quẹt ra trưa")
        ? "Quên quẹt ra trưa"
        : "Quên quẹt ra"
      : trimmed.includes("Quên quẹt vào chiều")
      ? "Quên quẹt vào chiều"
      : "Quên quẹt vào";
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <Timer size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{labelText}</span>
      </span>
    );
  }

  // 3.5. CHƯA CHẤM CÔNG / CHƯA CÓ DỮ LIỆU
  if (trimmed === "Chưa chấm công" || trimmed === "Chưa có dữ liệu" || trimmed.includes("Chưa chấm công")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50/90 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/90 dark:border-amber-800/60 shadow-2xs whitespace-nowrap cursor-default"
        title="Ngày làm việc chưa có dữ liệu quẹt thẻ và chưa có đơn giải trình/nghỉ phép"
      >
        <Clock size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Chưa chấm công</span>
      </span>
    );
  }

  // 4. VẮNG KHÔNG PHÉP
  if (trimmed === "Vắng không phép" || trimmed.includes("Vắng không phép")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 shadow-2xs whitespace-nowrap cursor-default"
        title="Ngày làm việc không có dữ liệu quẹt thẻ và không có đơn xin nghỉ phép được phê duyệt"
      >
        <XCircle size={11} weight="bold" className="shrink-0 text-rose-500" />
        <span>Vắng không phép</span>
      </span>
    );
  }

  // 5. NGHỈ CUỐI TUẦN (CN / Tuần)
  if (trimmed === "Nghỉ CN" || trimmed === "Nghỉ tuần") {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 whitespace-nowrap cursor-default"
        title="Ngày nghỉ theo lịch phân ca định kỳ"
      >
        <Coffee size={11} weight="bold" className="shrink-0 text-slate-400 dark:text-slate-500" />
        <span>{trimmed}</span>
      </span>
    );
  }

  // 6. ĐI MUỘN / VỀ SỚM
  if (trimmed.includes("Đi muộn") || trimmed.includes("Về sớm")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-850 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <WarningCircle size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{trimmed}</span>
      </span>
    );
  }

  // 8. ĐƠN CHỜ DUYỆT
  if (trimmed.includes("Chờ duyệt")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-850 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <Hourglass size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Chờ duyệt</span>
      </span>
    );
  }

  // 9. NGHỈ THEO CHẾ ĐỘ KHÁC (P, CT, OM, R0...) - Slate Neutral
  if (trimmed.startsWith("Nghỉ ") || trimmed.startsWith("Đơn nghỉ")) {
    const codeMatch = trimmed.match(/\((P|CT|OM|R0|AL|BT|SL|CO|K|TS|Ô|KL)\)/i);
    const code = codeMatch ? codeMatch[1].toUpperCase() : "";
    let shortLabel = trimmed;
    if (code === "P" || code === "AL") {
      shortLabel = "Nghỉ phép [P]";
    } else if (code === "CT") {
      shortLabel = "Công tác [CT]";
    } else if (code === "OM" || code === "SL" || code === "Ô") {
      shortLabel = "Nghỉ ốm [Ô]";
    } else if (code === "TS") {
      shortLabel = "Thai sản [TS]";
    } else if (code === "R0" || code === "KL") {
      shortLabel = "Không lương [KL]";
    } else if (code) {
      shortLabel = `Nghỉ [${code}]`;
    } else {
      shortLabel = trimmed.length > 20 ? `${trimmed.slice(0, 18)}...` : trimmed;
    }

    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <CalendarCheck size={11} weight="bold" className="shrink-0 text-slate-500 dark:text-slate-400" />
        <span>{shortLabel}</span>
      </span>
    );
  }

  // 10. MẶC ĐỊNH
  return (
    <span className="text-slate-700 dark:text-slate-300 text-xs truncate block max-w-[200px]" title={trimmed}>
      {trimmed}
    </span>
  );
}

export interface ErpAttendanceViewProps {
  employees: CompanyEmployee[];
  attendanceRecords: AttendanceRecord[];
  onRefreshData?: () => Promise<void>;
  initialTab?: AttendanceTabType;
  initialEmployeeId?: string;
  viewScope?: "attendance" | "system" | "all";
}

export default function ErpAttendanceView({
  employees,
  attendanceRecords,
  onRefreshData,
  initialTab,
  initialEmployeeId,
  viewScope = "attendance",
}: ErpAttendanceViewProps) {
  const { user, isAdmin: authIsAdmin, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const roleUpper = String(user?.role || "").toUpperCase();
  const isStrictAdmin =
    Boolean(user) &&
    (authIsAdmin ||
      authIsSuperAdmin ||
      roleUpper === "SUPER_ADMIN" ||
      roleUpper === "ADMIN" ||
      roleUpper === "QUẢN TRỊ VIÊN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01");
  const isElevatedRole =
    isStrictAdmin ||
    (Boolean(user) &&
      (roleUpper === "ACCOUNTANT" ||
        roleUpper === "KE_TOAN" ||
        roleUpper === "DEPARTMENT_HEAD" ||
        roleUpper === "MANAGER" ||
        roleUpper.includes("KẾ TOÁN") ||
        roleUpper.includes("TRƯỞNG PHÒNG")));
  const isAdmin = isElevatedRole;
  const isSuperAdmin = isStrictAdmin;

  // Danh sách nhân sự hợp lệ trong hệ thống:
  // - Nếu là Admin: Quản lý toàn bộ nhân viên trong công ty.
  // - Nếu từ Admin trở xuống (Nhân sự/NV): BẮT BUỘC CHỈ xem và thao tác trên dữ liệu liên quan đến tài khoản của chính mình.
  const validEmployees = useMemo(() => {
    const list = employees.filter(
      (e) => e.role !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01"
    );
    let result = list;
    if (!isAdmin && user) {
      const currentEmp = list.find(
        (e) =>
          e.id === user.id ||
          (user.employee_code && e.employee_code === user.employee_code) ||
          e.username === user.username
      );
      result = currentEmp ? [currentEmp] : list.filter((e) => e.id === user.id);
    }
    return result.map((emp) => ({
      ...emp,
      full_name: formatFullName(emp.full_name),
    }));
  }, [employees, isAdmin, user]);

  // Tab đang kích hoạt & danh sách Tab đang mở trên thanh MDI
  const [activeTab, setActiveTab] = useState<AttendanceTabType>(() => {
    if (initialTab) return initialTab;
    if (viewScope === "system") return "khai-bao-ca";
    return "du-lieu-vao-ra";
  });
  const [openTabs, setOpenTabs] = useState<AttendanceTabType[]>(() => {
    if (viewScope === "system") {
      const defaultTabs: AttendanceTabType[] = [
        "khai-bao-ca",
        "khai-bao-lich-trinh",
        "khai-bao-nghi-vang",
        "khai-bao-ngay-le",
        "nguon-du-lieu",
      ];
      if (initialTab && !defaultTabs.includes(initialTab)) {
        defaultTabs.push(initialTab);
      }
      return defaultTabs;
    }
    const defaultTabs: AttendanceTabType[] = [
      "sap-xep-lich-trinh",
      "du-lieu-vao-ra",
      "cham-cong-vang",
      "tong-hop-bao-cao",
    ];
    if (initialTab && !defaultTabs.includes(initialTab)) {
      defaultTabs.push(initialTab);
    }
    return defaultTabs;
  });

  // Tự động đồng bộ tab khi initialTab thay đổi từ URL navigation (Header menu)
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
      setOpenTabs((prev) => {
        if (!prev.includes(initialTab)) {
          return [...prev, initialTab];
        }
        return prev;
      });
    }
  }, [initialTab]);

  // Kiểm tra nhẹ lượt quẹt thẻ trong ngày khi tab đang mở (tránh kéo cả 9 bảng qua tunnel mỗi 45s)
  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    const interval = setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const todayVn = getVnDateString();
        const res = await fetch(`/api/cham-cong/nhat-ky-cham-cong?fromDate=${todayVn}&toDate=${todayVn}&preserveAll=true`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const todayLogs: unknown[] = Array.isArray(json?.logs) ? json.logs : [];
        const currentTodayCount = (rawPunchLogsRef.current || []).filter((l) => l.date === todayVn).length;
        if (todayLogs.length !== currentTodayCount && isMounted && onRefreshData) {
          onRefreshData();
        }
      } catch {}
    }, 45000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [onRefreshData, user]);

  // Bộ dữ liệu cấu hình
  const [shifts, setShifts] = useState<ErpShift[]>(DEFAULT_SHIFTS);
  const [schedules, setSchedules] = useState<ErpSchedule[]>(DEFAULT_SCHEDULES);
  const [absenceTypes, setAbsenceTypes] = useState<ErpAbsenceType[]>(DEFAULT_ABSENCE_TYPES);
  const [absenceRecords, setAbsenceRecords] = useState<ErpAbsenceRecord[]>(DEFAULT_ABSENCE_RECORDS);
  const [rawPunchLogs, setRawPunchLogs] = useState<ErpRawPunchLog[]>(DEFAULT_RAW_PUNCH_LOGS);
  const [assignments, setAssignments] = useState<ErpScheduleAssignment[]>(() => {
    return employees
      .filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01")
      .map((e) => ({
        employeeId: e.id,
        employeeCode: e.employee_code || "NV",
        employeeName: e.full_name,
        department: e.department || "Phòng Kỹ Thuật",
        scheduleId: "sched-lt1",
        scheduleName: "Lịch trình 1",
        effectiveDate: "2026-10-01",
      }));
  });
  const [supplementalShifts, setSupplementalShifts] = useState<SupplementalShiftConfig[]>([]);

  // REFS BẢO TOÀN TRẠNG THÁI MỚI NHẤT TRÁNH LỖI STALE CLOSURE TRONG CÁC TIMERS & LISTENERS
  const shiftsRef = useRef<ErpShift[]>(shifts);
  const schedulesRef = useRef<ErpSchedule[]>(schedules);
  const absenceTypesRef = useRef<ErpAbsenceType[]>(absenceTypes);
  const absenceRecordsRef = useRef<ErpAbsenceRecord[]>(absenceRecords);
  const rawPunchLogsRef = useRef<ErpRawPunchLog[]>(rawPunchLogs);
  const assignmentsRef = useRef<ErpScheduleAssignment[]>(assignments);
  const supplementalShiftsRef = useRef<SupplementalShiftConfig[]>(supplementalShifts);
  const validEmployeesRef = useRef<CompanyEmployee[]>(validEmployees);
  const isAdminRef = useRef<boolean>(isAdmin);
  useEffect(() => {
    shiftsRef.current = shifts;
    schedulesRef.current = schedules;
    absenceTypesRef.current = absenceTypes;
    absenceRecordsRef.current = absenceRecords;
    rawPunchLogsRef.current = rawPunchLogs;
    assignmentsRef.current = assignments;
    supplementalShiftsRef.current = supplementalShifts;
    validEmployeesRef.current = validEmployees;
    isAdminRef.current = isAdmin;
  });

  // Bộ lọc dữ liệu thô (Tab 2: Dữ liệu vào/ra - Raw Logs)
  const [rawFromDate, setRawFromDate] = useState<string>(() => {
    const monthStr = getVnMonthString();
    return `${monthStr}-01`;
  });
  const [rawToDate, setRawToDate] = useState<string>(() => {
    const monthStr = getVnMonthString();
    const [yStr, mStr] = monthStr.split("-");
    const lastDay = new Date(Number(yStr), Number(mStr), 0).getDate();
    return `${monthStr}-${String(lastDay).padStart(2, "0")}`;
  });
  const curVnMonthStr = getVnMonthString();
  const [curYearNum, curMonthNum] = curVnMonthStr.split("-").map(Number);
  const curLastDay = new Date(curYearNum, curMonthNum, 0).getDate();
  const curMStr = String(curMonthNum).padStart(2, "0");
  const [reportMonth, setReportMonth] = useState<number>(curMonthNum);
  const [reportYear, setReportYear] = useState<number>(curYearNum);
  const [reportFromDate, setReportFromDate] = useState<string>(`${curYearNum}-${curMStr}-01`);
  const [reportToDate, setReportToDate] = useState<string>(`${curYearNum}-${curMStr}-${String(curLastDay).padStart(2, "0")}`);
  const [rawDeptFilter, setRawDeptFilter] = useState<string>("all");
  const [rawSearchQuery, setRawSearchQuery] = useState<string>("");
  const [rawDeviceFilter, setRawDeviceFilter] = useState<string>("all");
  const [rawStatusFilter, setRawStatusFilter] = useState<string>("all");
  const [rawViewMode, setRawViewMode] = useState<"daily" | "raw">("daily");
  const [rawLogViewFilter, setRawLogViewFilter] = useState<"all" | "punched" | "exceptions" | "ot" | "late_early" | "standard">("all");
  const [selectedRawLogId, setSelectedRawLogId] = useState<string | null>(null);
  const [isLoadingRawLogs, setIsLoadingRawLogs] = useState<boolean>(false);
  const [rawLogsError, setRawLogsError] = useState<string | null>(null);
  const [showMobileTreeDrawer, setShowMobileTreeDrawer] = useState<boolean>(false);
  const [companyHolidays, setCompanyHolidays] = useState<Array<{ id: string; date: string; name: string; workCoefficient: number; isPaid: boolean }>>([]);
  const rawDateRangeError = Boolean(rawFromDate && rawToDate && rawFromDate > rawToDate);
  // Trạng thái thu gọn/sổ ra của 2 mục cảnh báo pháp lý lao động & BHXH
  const [isLaborWarningExpanded, setIsLaborWarningExpanded] = useState<boolean>(false);
  const [isInsuranceWarningExpanded, setIsInsuranceWarningExpanded] = useState<boolean>(false);

  // Bộ lọc theo cây cơ cấu nhân sự (Tree View) dùng cho Tab Dữ liệu vào/ra & Chấm công vắng
  const [treeSelectedEmpId, setTreeSelectedEmpId] = useState<string | null>(null);
  const [treeSelectedDept, setTreeSelectedDept] = useState<string | null>(null);
  const [apiDepartments, setApiDepartments] = useState<AttendanceDepartmentItem[]>([]);
  const [isTreeCollapsed, setIsTreeCollapsed] = useState<boolean>(false);

  // Bộ lọc danh sách trong Tab Chấm công vắng / Đơn xin nghỉ
  const [absenceTabFilter, setAbsenceTabFilter] = useState<"all" | "pending" | "records" | "unpunched" | "approved">("all");
  const todayStr = useMemo(() => getVnDateString(), []);

  // Trạng thái chọn hàng loạt và duyệt hàng loạt trong Tab Chấm công vắng
  const [selectedUnpunchedIds, setSelectedUnpunchedIds] = useState<string[]>([]);
  const [isBatchApproving, setIsBatchApproving] = useState<boolean>(false);
  const [absenceRecordsError, setAbsenceRecordsError] = useState<string | null>(null);

  // Trạng thái cho Tab Sắp xếp lịch trình (Cây nhân sự & gán lịch nhanh)
  const [bulkScheduleId, setBulkScheduleId] = useState<string>("sched-lt1");
  const [bulkEffectiveDate, setBulkEffectiveDate] = useState<string>("2026-10-01");
  const [showPrintScheduleModal, setShowPrintScheduleModal] = useState<boolean>(false);
  const [assignTableSearch, setAssignTableSearch] = useState<string>("");
  const [selectedAssignEmpIds, setSelectedAssignEmpIds] = useState<string[]>([]);
  const [assignPage, setAssignPage] = useState<number>(1);
  const [assignPageSize, setAssignPageSize] = useState<number>(20);

  // Tải danh sách phòng ban từ API
  useEffect(() => {
    fetch("/api/phong-ban")
      .then((res) => res.json())
      .then((data) => {
        if (data?.departments && Array.isArray(data.departments)) {
          setApiDepartments(
            data.departments.map((d: { id: string; name: string; code?: string }) => ({
              id: d.id,
              name: d.name,
              code: d.code,
            }))
          );
        }
      })
      .catch(() => {});
  }, []);

  // =========================================================================
  // CHỐT & KHÓA KỲ CHẤM CÔNG (THEO THÁNG HOẶC THEO NGÀY)
  // Bảo vệ tính toàn vẹn của quỹ lương, chống nhảy số ngầm sau khi Kế toán trưởng đối soát
  // =========================================================================
  interface AttendanceAuditLogItem {
    id: string;
    action: "LOCK_PERIOD" | "UNLOCK_PERIOD" | "LOCK_DAY" | "UNLOCK_DAY" | string;
    monthKey: string;
    monthLabel: string;
    performedBy: string;
    role: string;
    reason?: string;
    timestamp: string;
  }

  // Danh sách các tháng đã bị khóa dữ liệu chấm công (Ví dụ: ["2026-09", "2026-10"])
  const [lockedAttendancePeriods, setLockedAttendancePeriods] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("erp_attendance_locked_periods");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Danh sách các ngày cụ thể đã bị khóa dữ liệu chấm công (Ví dụ: ["2026-12-01", "2026-12-05"])
  const [lockedAttendanceDates, setLockedAttendanceDates] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("erp_attendance_locked_dates");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Nhật ký kiểm toán Khóa / Mở khóa
  const [attendanceAuditLogs, setAttendanceAuditLogs] = useState<AttendanceAuditLogItem[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("erp_attendance_audit_logs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [showLockConfirmModal, setShowLockConfirmModal] = useState<boolean>(false);
  const [lockModalScope, setLockModalScope] = useState<"month" | "day">("month");
  const [lockFromDate, setLockFromDate] = useState<string>(() => getVnDateString());
  const [lockToDate, setLockToDate] = useState<string>(() => getVnDateString());
  const [lockReasonInput, setLockReasonInput] = useState<string>(
    "Chốt số liệu chấm công đối soát bảng lương & thanh toán ngân hàng"
  );
  const [lockModalError, setLockModalError] = useState<string>("");
  const [isLockSubmitting, setIsLockSubmitting] = useState<boolean>(false);

  const [showUnlockModal, setShowUnlockModal] = useState<boolean>(false);
  const [unlockModalScope, setUnlockModalScope] = useState<"month" | "day">("month");
  const [unlockTargetDate, setUnlockTargetDate] = useState<string>("");
  const [unlockReason, setUnlockReason] = useState<string>("");
  const [unlockError, setUnlockError] = useState<string>("");
  const [showAuditTrailModal, setShowAuditTrailModal] = useState<boolean>(false);

  // Xác định kỳ tháng đang xem dựa trên tab hiện tại (Tab Báo cáo theo reportFromDate, Tab Vào/Ra theo rawFromDate)
  const currentAttendanceMonthKey = useMemo(() => {
    if (activeTab === "tong-hop-bao-cao" && reportFromDate && reportFromDate.length >= 7) {
      return reportFromDate.slice(0, 7);
    }
    if (rawFromDate && rawFromDate.length >= 7) {
      return rawFromDate.slice(0, 7);
    }
    return getVnMonthString();
  }, [activeTab, reportFromDate, rawFromDate]);

  const currentAttendanceMonthLabel = useMemo(() => {
    const parts = currentAttendanceMonthKey.split("-");
    if (parts.length >= 2) {
      return `Tháng ${parseInt(parts[1], 10)}/${parts[0]}`;
    }
    return `Kỳ ${currentAttendanceMonthKey}`;
  }, [currentAttendanceMonthKey]);

  // Kiểm tra xem kỳ tháng đang xem có bị khóa toàn tháng không
  const isCurrentPeriodLocked = useMemo(() => {
    return lockedAttendancePeriods.includes(currentAttendanceMonthKey);
  }, [lockedAttendancePeriods, currentAttendanceMonthKey]);

  const lockedDatesInCurrentMonth = useMemo(() => {
    return lockedAttendanceDates.filter((d) => d.startsWith(currentAttendanceMonthKey)).sort();
  }, [lockedAttendanceDates, currentAttendanceMonthKey]);

  // Helper kiểm tra 1 ngày cụ thể hoặc khoảng ngày có bị khóa (theo ngày hoặc theo tháng) không
  const isDateLocked = (dateStr?: string | null): boolean => {
    if (!dateStr) return false;
    const d = dateStr.trim().slice(0, 10);
    if (!d) return false;
    const m = d.slice(0, 7);
    return lockedAttendancePeriods.includes(m) || lockedAttendanceDates.includes(d);
  };

  const expandLockDateRange = (fromStr: string, toStr: string): string[] => {
    const start = (fromStr || "").trim().slice(0, 10);
    const end = (toStr || start).trim().slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !/^\d{4}-\d{2}-\d{2}$/.test(end)) return [];
    const [dMin, dMax] = start <= end ? [start, end] : [end, start];
    const res: string[] = [];
    const cur = new Date(`${dMin}T12:00:00Z`);
    const last = new Date(`${dMax}T12:00:00Z`);
    while (cur <= last && res.length < 31) {
      res.push(cur.toISOString().slice(0, 10));
      cur.setUTCDate(cur.getUTCDate() + 1);
    }
    return res;
  };

  const openLockModal = (preferredScope: "month" | "day" = "month") => {
    const defaultDay =
      activeTab === "tong-hop-bao-cao" && reportToDate
        ? reportToDate.slice(0, 10)
        : rawToDate
        ? rawToDate.slice(0, 10)
        : getVnDateString();
    const todayVn = getVnDateString();
    const initialDate = todayVn.startsWith(currentAttendanceMonthKey) ? todayVn : defaultDay;
    setLockModalScope(isCurrentPeriodLocked ? "day" : preferredScope);
    setLockFromDate(initialDate);
    setLockToDate(initialDate);
    setLockReasonInput(
      preferredScope === "day"
        ? "Chốt & khóa dữ liệu chấm công theo ngày phục vụ đối soát"
        : "Chốt số liệu chấm công đối soát bảng lương & thanh toán ngân hàng"
    );
    setLockModalError("");
    setShowLockConfirmModal(true);
  };

  const openUnlockModal = (preferredScope?: "month" | "day", preferredDate?: string) => {
    const defaultScope: "month" | "day" =
      preferredScope || (!isCurrentPeriodLocked && lockedAttendanceDates.length > 0 ? "day" : "month");
    const firstDate =
      preferredDate || lockedDatesInCurrentMonth[0] || lockedAttendanceDates[0] || "";
    setUnlockModalScope(defaultScope);
    setUnlockTargetDate(firstDate);
    setUnlockReason("");
    setUnlockError("");
    setShowUnlockModal(true);
  };

  const handleConfirmLockPeriod = async () => {
    const finalReason =
      lockReasonInput.trim() ||
      (lockModalScope === "day"
        ? "Chốt & khóa dữ liệu chấm công theo ngày"
        : "Chốt số liệu chấm công đối soát bảng lương & thanh toán ngân hàng");
    if (finalReason.length < 5) {
      setLockModalError("Vui lòng nhập lý do chốt công tối thiểu 5 ký tự.");
      return;
    }

    if (lockModalScope === "month" && lockedAttendancePeriods.includes(currentAttendanceMonthKey)) {
      setShowLockConfirmModal(false);
      return;
    }

    let targetDates: string[] = [];
    if (lockModalScope === "day") {
      targetDates = expandLockDateRange(lockFromDate, lockToDate);
      if (targetDates.length === 0) {
        setLockModalError("Vui lòng chọn ngày hợp lệ cần chốt công.");
        return;
      }
    }

    setIsLockSubmitting(true);
    setLockModalError("");
    try {
      const res = await fetch("/api/cham-cong/khoa-ky", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          lockModalScope === "day"
            ? {
                action: "lock",
                scope: "day",
                dates: targetDates,
                reason: finalReason,
              }
            : {
                action: "lock",
                scope: "month",
                month: currentAttendanceMonthKey,
                reason: finalReason,
              }
        ),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        lockedMonths?: string[];
        lockedDates?: string[];
        auditLogs?: AttendanceAuditLogItem[];
      };
      if (!res.ok || json.success === false) {
        setLockModalError(json.message || "Không thể chốt & khóa công trên SQL Server.");
        return;
      }
      const nextLockedMonths = Array.isArray(json.lockedMonths)
        ? json.lockedMonths
        : lockModalScope === "month"
        ? Array.from(new Set([...lockedAttendancePeriods, currentAttendanceMonthKey]))
        : lockedAttendancePeriods;
      const nextLockedDates = Array.isArray(json.lockedDates)
        ? json.lockedDates
        : lockModalScope === "day"
        ? Array.from(new Set([...lockedAttendanceDates, ...targetDates]))
        : lockedAttendanceDates;
      setLockedAttendancePeriods(nextLockedMonths);
      setLockedAttendanceDates(nextLockedDates);

      const nextLogs = Array.isArray(json.auditLogs)
        ? json.auditLogs
        : [
            {
              id: `audit_${Date.now()}`,
              action: lockModalScope === "day" ? ("LOCK_DAY" as const) : ("LOCK_PERIOD" as const),
              monthKey: lockModalScope === "day" ? targetDates[0] : currentAttendanceMonthKey,
              monthLabel:
                lockModalScope === "day"
                  ? targetDates.length === 1
                    ? `Ngày ${targetDates[0].split("-").reverse().join("/")}`
                    : `Ngày ${targetDates[0].split("-").reverse().join("/")} → ${targetDates[targetDates.length - 1].split("-").reverse().join("/")}`
                  : currentAttendanceMonthLabel,
              performedBy: user?.full_name ? formatFullName(user.full_name) : "Kế toán trưởng (Admin)",
              role: user?.role || "ADMIN",
              reason: finalReason,
              timestamp: new Date().toISOString(),
            },
            ...attendanceAuditLogs,
          ];
      setAttendanceAuditLogs(nextLogs);
      try {
        localStorage.setItem("erp_attendance_locked_periods", JSON.stringify(nextLockedMonths));
        localStorage.setItem("erp_attendance_locked_dates", JSON.stringify(nextLockedDates));
        localStorage.setItem("erp_attendance_audit_logs", JSON.stringify(nextLogs));
      } catch {}
      setShowLockConfirmModal(false);
      showToast(json.message || `Đã chốt & khóa thành công!`);
    } catch (err) {
      setLockModalError(err instanceof Error ? err.message : "Lỗi kết nối khi chốt & khóa công.");
    } finally {
      setIsLockSubmitting(false);
    }
  };

  const handleConfirmUnlockPeriod = async () => {
    if (!unlockReason.trim() || unlockReason.trim().length < 5) {
      setUnlockError("Vui lòng nhập lý do mở khóa (tối thiểu 5 ký tự) để ghi vào Nhật ký kiểm toán.");
      return;
    }
    if (unlockModalScope === "day" && !unlockTargetDate) {
      setUnlockError("Vui lòng chọn ngày cần mở khóa.");
      return;
    }
    try {
      const res = await fetch("/api/cham-cong/khoa-ky", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          unlockModalScope === "day"
            ? {
                action: "unlock",
                scope: "day",
                date: unlockTargetDate,
                reason: unlockReason.trim(),
              }
            : {
                action: "unlock",
                scope: "month",
                month: currentAttendanceMonthKey,
                reason: unlockReason.trim(),
              }
        ),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        lockedMonths?: string[];
        lockedDates?: string[];
        auditLogs?: AttendanceAuditLogItem[];
      };
      if (!res.ok || json.success === false) {
        setUnlockError(json.message || "Không thể mở khóa trên SQL Server.");
        return;
      }
      const nextLockedMonths = Array.isArray(json.lockedMonths)
        ? json.lockedMonths
        : unlockModalScope === "month"
        ? lockedAttendancePeriods.filter((p) => p !== currentAttendanceMonthKey)
        : lockedAttendancePeriods;
      const nextLockedDates = Array.isArray(json.lockedDates)
        ? json.lockedDates
        : unlockModalScope === "day"
        ? lockedAttendanceDates.filter((d) => d !== unlockTargetDate)
        : lockedAttendanceDates;
      setLockedAttendancePeriods(nextLockedMonths);
      setLockedAttendanceDates(nextLockedDates);

      const nextLogs = Array.isArray(json.auditLogs)
        ? json.auditLogs
        : [
            {
              id: `audit_${Date.now()}`,
              action: unlockModalScope === "day" ? ("UNLOCK_DAY" as const) : ("UNLOCK_PERIOD" as const),
              monthKey: unlockModalScope === "day" ? unlockTargetDate : currentAttendanceMonthKey,
              monthLabel:
                unlockModalScope === "day"
                  ? `Ngày ${unlockTargetDate.split("-").reverse().join("/")}`
                  : currentAttendanceMonthLabel,
              performedBy: user?.full_name ? formatFullName(user.full_name) : "Kế toán trưởng (Admin)",
              role: user?.role || "ADMIN",
              reason: unlockReason.trim(),
              timestamp: new Date().toISOString(),
            },
            ...attendanceAuditLogs,
          ];
      setAttendanceAuditLogs(nextLogs);
      try {
        localStorage.setItem("erp_attendance_locked_periods", JSON.stringify(nextLockedMonths));
        localStorage.setItem("erp_attendance_locked_dates", JSON.stringify(nextLockedDates));
        localStorage.setItem("erp_attendance_audit_logs", JSON.stringify(nextLogs));
      } catch {}
      setShowUnlockModal(false);
      setUnlockReason("");
      setUnlockError("");
      showToast(json.message || "Đã mở khóa dữ liệu chấm công. Mọi chỉnh sửa được ghi nhận vào Nhật ký kiểm toán.");
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : "Lỗi kết nối khi mở khóa kỳ chấm công.");
    }
  };

  // Nếu là tài khoản nhân viên (dưới admin), tự động chọn chính mình trên cây nhân sự & chuyển tab mặc định (chỉ giữ Chấm công vắng, Dữ liệu vào ra, Tổng hợp báo cáo)
  useEffect(() => {
    if (!isAdmin && user?.id) {
      if (!treeSelectedEmpId) {
        setTreeSelectedEmpId(user.id);
      }
      if (
        activeTab === "khai-bao-ca" ||
        activeTab === "khai-bao-lich-trinh" ||
        activeTab === "sap-xep-lich-trinh" ||
        activeTab === "khai-bao-nghi-vang"
      ) {
        setActiveTab(initialTab === "cham-cong-vang" ? "cham-cong-vang" : "du-lieu-vao-ra");
      }
      setOpenTabs((prev) => {
        const list = prev.filter(
          (t) =>
            t === "du-lieu-vao-ra" ||
            t === "cham-cong-vang" ||
            t === "tong-hop-bao-cao"
        );
        if (!list.includes("du-lieu-vao-ra")) list.unshift("du-lieu-vao-ra");
        if (!list.includes("cham-cong-vang")) list.push("cham-cong-vang");
        if (!list.includes("tong-hop-bao-cao")) list.push("tong-hop-bao-cao");
        return list;
      });
    }
  }, [isAdmin, user, treeSelectedEmpId, activeTab, initialTab]);

  // Modal Quét mã QR Chấm Công (Dynamic QR Kiosk)
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  // Khóa lưu trữ dữ liệu vĩnh viễn (LocalStorage Keys)
  const STORAGE_KEY_SHIFTS = "viettax_erp_shifts_v2";
  const STORAGE_KEY_SCHEDULES = "viettax_erp_schedules_v2";
  const STORAGE_KEY_ABSENCE_TYPES = "viettax_erp_absence_types_v4";
  const STORAGE_KEY_ABSENCE_RECORDS = "viettax_erp_absence_records_v2";
  const STORAGE_KEY_RAW_PUNCH_LOGS = "viettax_erp_raw_punch_logs_v2";
  const STORAGE_KEY_ASSIGNMENTS = "viettax_erp_assignments_v2";
  const STORAGE_KEY_ACTIVE_TAB = "viettax_erp_active_tab_v2";
  const STORAGE_KEY_OPEN_TABS = "viettax_erp_open_tabs_v2";
  const STORAGE_KEY_SHIFT_OVERRIDES = "viettax_erp_shift_overrides_v2";
  const STORAGE_KEY_REMINDED = "viettax_erp_reminded_records_v2";

  // Quản lý điều chỉnh sửa đổi ca & giờ chấm công
  const [managerShiftOverrides, setManagerShiftOverrides] = useState<Record<string, {
    shiftCode?: string;
    timeIn?: string;
    timeOut?: string;
    note?: string;
    updatedBy?: string;
    updatedAt?: string;
  }>>({});

  // Danh sách các lượt đã gửi nhắc nhở
  const [remindedRecords, setRemindedRecords] = useState<Record<string, {
    remindedAt: string;
    note: string;
  }>>({});

  // State modal Quản lý sửa đổi ca làm & giờ vào ra
  const [editingShiftRow, setEditingShiftRow] = useState<ErpAttendanceReportRow | null>(null);
  const [editShiftCode, setEditShiftCode] = useState<string>("");
  const [editTimeIn, setEditTimeIn] = useState<string>("");
  const [editTimeOut, setEditTimeOut] = useState<string>("");
  const [editManagerNote, setEditManagerNote] = useState<string>("");

  // State modal Quản lý gửi nhắc nhở
  const [remindingRow, setRemindingRow] = useState<ErpAttendanceReportRow | null>(null);
  const [remindMessage, setRemindMessage] = useState<string>("");
  const [remindPostAnnouncement, setRemindPostAnnouncement] = useState<boolean>(true);
  const [isSendingReminder, setIsSendingReminder] = useState<boolean>(false);

  const [isHydrated, setIsHydrated] = useState(false);

  // 1. Tự động khôi phục toàn bộ dữ liệu đã lưu từ localStorage khi mở/tải lại trang (F5)
  useEffect(() => {
    try {
      let loadedShifts: ErpShift[] = shiftsRef.current || [];
      const savedShifts = localStorage.getItem(STORAGE_KEY_SHIFTS);
      if (savedShifts) {
        const parsed = JSON.parse(savedShifts);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed
            .filter((s: ErpShift) => s.category !== "LEAVE")
            .map((s: ErpShift) => {
              let updated = { ...s };
              // Chuẩn hóa loại công của ca thường nhật nếu trước đó lưu nhầm thành Làm thêm ngày lễ 300%
              if ((s.code === "C1" || s.name === "Ca sáng") && s.workType === "Làm thêm ngày lễ (300%)") {
                updated = { ...updated, workType: "Ngày thường (100%)", workCoefficient: 1.0 };
              }
              // Chuẩn hóa khung giờ ca sáng C1 và co khung quét an toàn ±60p
              if (s.code === "C1" || s.name === "Ca sáng") {
                if (updated.detectStart === "04:00:00" || updated.detectStart === "04:00") {
                  updated.detectStart = "06:30:00";
                }
                if (updated.detectEnd === "21:30:00" || updated.detectEnd === "21:30") {
                  updated.detectEnd = "12:30:00";
                }
                if (updated.breakTotalMinutes === 0) {
                  updated.addBreakToWorkTime = false;
                }
              }
              // Pad 2 chữ số toàn diện cho tất cả các mốc giờ
              const pad2 = (val?: string): string => {
                if (!val) return "08:00:00";
                const p = val.trim().split(":");
                return `${String(Number(p[0]) || 0).padStart(2, "0")}:${String(Number(p[1]) || 0).padStart(2, "0")}:${String(Number(p[2]) || 0).padStart(2, "0")}`;
              };
              updated.firstHalfStart = pad2(updated.firstHalfStart);
              updated.firstHalfEnd = pad2(updated.firstHalfEnd);
              updated.secondHalfStart = pad2(updated.secondHalfStart);
              updated.secondHalfEnd = pad2(updated.secondHalfEnd);
              updated.otStartTimeBeforeShift = pad2(updated.otStartTimeBeforeShift || updated.firstHalfStart);
              updated.otStartTimeAfterShift = pad2(updated.otStartTimeAfterShift);
              updated.detectStart = pad2(updated.detectStart);
              updated.detectEnd = pad2(updated.detectEnd);
              return updated;
            });
          if (clean.length > 0) {
            setShifts(clean);
            shiftsRef.current = clean;
            loadedShifts = clean;
          }
        }
      }

      const savedSchedules = localStorage.getItem(STORAGE_KEY_SCHEDULES);
      if (savedSchedules) {
        const parsed = JSON.parse(savedSchedules);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Chuẩn hóa và bổ sung ca tự động C1, HC, C2, C3 cho lịch trình, đảm bảo Chủ Nhật là ngày nghỉ chuẩn BLLĐ
          const normalizedSchedules = parsed.map((sched: ErpSchedule) => {
            const cleanCode = (sched.code || "").replace(/\s+/g, "").toUpperCase();
            if (sched.id === "sched-lt1" || cleanCode === "LT1") {
              const hasC1 = sched.shifts?.some(
                (r) => r.mon === "C1" || r.tue === "C1" || r.wed === "C1"
              );
              if (!hasC1) {
                return {
                  ...sched,
                  code: cleanCode || "LT1",
                  name: "Lịch trình 1 (Tự động nhận diện ca)",
                  inOutMode: "Chọn giờ tự động - Đi qua đêm",
                  sundayShift: "OFF",
                  shifts: [
                    { id: "s-1", sun: "", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
                    { id: "s-2", sun: "", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
                    { id: "s-3", sun: "", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "" },
                    { id: "s-4", sun: "", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "" },
                  ],
                };
              } else {
                // Tắt ca Chủ Nhật nếu chưa được cấu hình làm việc cuối tuần (chuẩn Điều 111 BLLĐ 2019)
                return {
                  ...sched,
                  code: cleanCode || sched.code,
                  sundayShift: sched.sundayShift === "C2" || sched.sundayShift === "C1" || sched.sundayShift === "HC" ? "OFF" : (sched.sundayShift || "OFF"),
                  shifts: (sched.shifts || []).map((r) => ({
                    ...r,
                    sun: sched.sundayShift === "OFF" || !sched.sundayShift ? "" : r.sun,
                  })),
                };
              }
            }
            // Chuẩn hóa inOutMode cho các lịch trình cố định không phải LT1
            const normalizedInOut =
              cleanCode === "LT1"
                ? (sched.inOutMode || "Chọn giờ tự động - Đi qua đêm")
                : (sched.inOutMode && sched.inOutMode !== "Chọn giờ tự động - Đi qua đêm" ? sched.inOutMode : "Theo ca cố định");

            return {
              ...sched,
              code: cleanCode || sched.code,
              name: cleanScheduleDisplayName(sched.name),
              inOutMode: normalizedInOut,
            };
          });
          const sanitizedLocalStorageSchedules = sanitizeSchedulesWithShifts(normalizedSchedules, loadedShifts);
          setSchedules(sanitizedLocalStorageSchedules);
          schedulesRef.current = sanitizedLocalStorageSchedules;
          try {
            localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(sanitizedLocalStorageSchedules));
          } catch {}
        }
      }

      const savedAbsenceTypes =
        localStorage.getItem(STORAGE_KEY_ABSENCE_TYPES) ||
        localStorage.getItem("viettax_erp_absence_types_v2");
      if (savedAbsenceTypes) {
        const parsed = JSON.parse(savedAbsenceTypes);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const codeOrder: Record<string, number> = {
            P: 1,
            CT: 2,
            CO: 3,
            OM: 4,
            TS: 5,
            R: 6,
            RO: 7,
            K: 8,
          };
          const normalized = parsed.map((item: ErpAbsenceType) => {
            let code = (item.code || "").toUpperCase();
            if (code === "R0") code = "RO";
            const isStandardCompanyPaid = code === "P" || code === "CT" || code === "R";
            const isStandardBhxh = code === "CO" || code === "OM" || code === "TS";
            const isUnpaid = code === "RO" || code === "K";
            const cleanName = code === "P" ? "Nghỉ phép năm" : code === "CT" ? "Đi công tác" : code === "K" ? "Nghỉ khác" : item.name;
            const cleanDesc =
              code === "CT"
                ? "Đi công tác bên ngoài theo quyết định điều động (hưởng 100% lương)"
                : code === "K"
                ? "Nghỉ khác theo quy chế nội bộ (không hưởng lương)"
                : item.description;
            return {
              ...item,
              name: cleanName,
              description: cleanDesc,
              code,
              symbol: code,
              addToTotalWork: isUnpaid || isStandardBhxh
                ? false
                : isStandardCompanyPaid
                ? true
                : item.addToTotalWork !== undefined
                ? item.addToTotalWork
                : false,
              hasSocialInsurance: isStandardBhxh
                ? true
                : isStandardCompanyPaid || isUnpaid
                ? false
                : item.hasSocialInsurance !== undefined
                ? item.hasSocialInsurance
                : false,
              maxDaysPerYear:
                item.maxDaysPerYear !== undefined
                  ? item.maxDaysPerYear
                  : code === "P"
                  ? 12
                  : code === "CO"
                  ? 20
                  : code === "OM"
                  ? 30
                  : code === "TS"
                  ? 180
                  : code === "R"
                  ? 3
                  : null,
              allowHalfDay:
                item.allowHalfDay !== undefined
                  ? item.allowHalfDay
                  : code === "TS"
                  ? false
                  : true,
            };
          });
          normalized.sort((a, b) => {
            const orderA = codeOrder[a.code] || a.stt || 99;
            const orderB = codeOrder[b.code] || b.stt || 99;
            return orderA - orderB;
          });
          setAbsenceTypes(normalized);
          try {
            localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(normalized));
          } catch {}
        }
      }

            const isLegacyEmp = (name?: string) => {
        const n = (name || "").trim().toLowerCase();
        return n.includes("nguyễn văn a") || n.includes("trần thị b") || n.includes("lê văn c") || n.includes("nguyen van a") || n.includes("tran thi b") || n.includes("le van c");
      };

      const savedAbsenceRecords = localStorage.getItem(STORAGE_KEY_ABSENCE_RECORDS);
      let loadedAbsences: ErpAbsenceRecord[] = DEFAULT_ABSENCE_RECORDS;
      if (savedAbsenceRecords) {
        try {
          const parsed = JSON.parse(savedAbsenceRecords);
          if (Array.isArray(parsed)) {
            loadedAbsences = parsed
              .filter((ar: ErpAbsenceRecord) => !isLegacyEmp(ar.employeeName))
              .map((ar: ErpAbsenceRecord) => {
                let code = ar.absenceTypeCode;
                let name = ar.absenceTypeName;
                if (code === "AL") { code = "P"; name = "Nghỉ phép"; }
                if (code === "BT") { code = "CT"; name = "Nghỉ công tác"; }
                if (code === "SL") { code = "OM"; name = "Nghỉ ốm"; }
                if (code === "UP") { code = "R0"; name = "Việc riêng không lương"; }
                return { ...ar, absenceTypeCode: code, absenceTypeName: name };
              });
            const seenLocal = new Set<string>();
            loadedAbsences = loadedAbsences.filter((ar) => {
              const normSt = normalizeAbsenceStatus(ar.status);
              if (normSt === "Từ chối") return true;
              const k = `${(ar.employeeCode || ar.employeeId || "").toUpperCase()}|${ar.fromDate}|${ar.toDate || ar.fromDate}|${(ar.session || "Cả ngày").trim()}`;
              if (seenLocal.has(k)) return false;
              seenLocal.add(k);
              return true;
            });
          }
        } catch {}
      }
      setAbsenceRecords(loadedAbsences);
      try {
        localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(loadedAbsences));
      } catch {}

      const savedRawLogs = localStorage.getItem(STORAGE_KEY_RAW_PUNCH_LOGS);
      if (savedRawLogs) {
        const parsed = JSON.parse(savedRawLogs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Lọc bỏ sạch mọi bản ghi nhân viên cũ/mẫu và chuẩn hóa thiết bị duy nhất
          const cleaned = parsed
            .filter((l: ErpRawPunchLog) => !isLegacyEmp(l.employeeName))
            .map((l: ErpRawPunchLog) => ({
              ...l,
              device: "QR Chấm Công",
              note: l.note
                ? l.note.replace(/Kiosk QR/g, "QR Chấm Công").replace(/Camera Quét QR/g, "QR Chấm Công")
                : l.note,
            }));
          setRawPunchLogs(cleaned);
          try {
            localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(cleaned));
          } catch {}
        }
      }

      const savedAssignments = localStorage.getItem(STORAGE_KEY_ASSIGNMENTS);
      if (savedAssignments) {
        const parsed = JSON.parse(savedAssignments);
        if (Array.isArray(parsed) && parsed.length > 0) setAssignments(parsed);
      }

      const savedActiveTab = localStorage.getItem(STORAGE_KEY_ACTIVE_TAB);
      if (savedActiveTab) {
        if (viewScope === "system") {
          if (
            savedActiveTab === "khai-bao-ca" ||
            savedActiveTab === "khai-bao-lich-trinh" ||
            savedActiveTab === "khai-bao-nghi-vang" ||
            savedActiveTab === "khai-bao-ngay-le" ||
            savedActiveTab === "nguon-du-lieu"
          ) {
            setActiveTab(initialTab || (savedActiveTab as AttendanceTabType));
          } else {
            setActiveTab(initialTab || "khai-bao-ca");
          }
        } else if (viewScope === "attendance") {
          if (
            savedActiveTab === "du-lieu-vao-ra" ||
            savedActiveTab === "tong-hop-bao-cao" ||
            savedActiveTab === "sap-xep-lich-trinh" ||
            savedActiveTab === "cham-cong-vang"
          ) {
            setActiveTab(initialTab || (savedActiveTab as AttendanceTabType));
          } else {
            setActiveTab(initialTab || "du-lieu-vao-ra");
          }
        } else {
          if (!isAdmin && (savedActiveTab === "khai-bao-ca" || savedActiveTab === "khai-bao-lich-trinh" || savedActiveTab === "sap-xep-lich-trinh" || savedActiveTab === "khai-bao-nghi-vang")) {
            setActiveTab("du-lieu-vao-ra");
          } else {
            setActiveTab(savedActiveTab as AttendanceTabType);
          }
        }
      }

      const savedOpenTabs = localStorage.getItem(STORAGE_KEY_OPEN_TABS);
      if (savedOpenTabs) {
        const parsed = JSON.parse(savedOpenTabs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (viewScope === "system") {
            const filtered = parsed.filter(
              (t: string) =>
                t === "khai-bao-ca" ||
                t === "khai-bao-lich-trinh" ||
                t === "khai-bao-nghi-vang" ||
                t === "khai-bao-ngay-le" ||
                t === "nguon-du-lieu"
            );
            setOpenTabs(
              filtered.length > 0
                ? (filtered as AttendanceTabType[])
                : ["khai-bao-ca", "khai-bao-lich-trinh", "khai-bao-nghi-vang", "khai-bao-ngay-le", "nguon-du-lieu"]
            );
          } else if (viewScope === "attendance") {
            const filtered = parsed.filter(
              (t: string) => t === "du-lieu-vao-ra" || t === "tong-hop-bao-cao" || t === "sap-xep-lich-trinh" || t === "cham-cong-vang"
            );
            setOpenTabs(filtered.length > 0 ? (filtered as AttendanceTabType[]) : ["du-lieu-vao-ra", "tong-hop-bao-cao", "sap-xep-lich-trinh", "cham-cong-vang"]);
          } else {
            const filtered = !isAdmin
              ? parsed.filter((t: string) => t === "du-lieu-vao-ra" || t === "cham-cong-vang" || t === "tong-hop-bao-cao")
              : parsed;
            setOpenTabs(filtered.length > 0 ? (filtered as AttendanceTabType[]) : ["du-lieu-vao-ra", "cham-cong-vang", "tong-hop-bao-cao"]);
          }
        }
      }

      const savedOverrides = localStorage.getItem(STORAGE_KEY_SHIFT_OVERRIDES);
      if (savedOverrides) {
        try {
          const parsed = JSON.parse(savedOverrides);
          if (parsed && typeof parsed === "object") setManagerShiftOverrides(parsed);
        } catch {}
      }

      const savedReminded = localStorage.getItem(STORAGE_KEY_REMINDED);
      if (savedReminded) {
        try {
          const parsed = JSON.parse(savedReminded);
          if (parsed && typeof parsed === "object") setRemindedRecords(parsed);
        } catch {}
      }
    } catch (e) {
      console.error("Lỗi khôi phục dữ liệu chấm công từ localStorage:", e);
    } finally {
      setIsHydrated(true);

      // Tải ca làm việc & lịch trình từ Backend API (Single Source of Truth)
      void refreshShiftConfigFromServer();

      // Tải và đồng bộ dữ liệu mới nhất từ Backend Pipeline (kèm Khóa kỳ, Ngày lễ SQL Server & preserveAll cho ca đa lượt)
      setIsLoadingRawLogs(true);
      setRawLogsError(null);
      Promise.all([
        fetch("/api/cham-cong/nhat-ky-cham-cong?preserveAll=true", { cache: "no-store" })
          .then(async (r) => {
            if (!r.ok) {
              const errJson = await r.json().catch(() => ({}));
              throw new Error(errJson?.error || `Lỗi tải nhật ký chấm công (${r.status})`);
            }
            return r.json();
          }),
        fetch("/api/cham-cong/don-nghi-phep", { cache: "no-store" })
          .then(async (r) => {
            if (!r.ok) {
              const err = await r.json().catch(() => ({}));
              throw new Error(err?.error || `Lỗi tải đơn nghỉ (${r.status})`);
            }
            setAbsenceRecordsError(null);
            return r.json();
          })
          .catch((e: Error) => {
            setAbsenceRecordsError(e.message || "Không thể tải danh sách đơn nghỉ");
            return null;
          }),
        fetch("/api/cham-cong/khoa-ky", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch("/api/cham-cong/ngay-le", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ])
        .then(([rawRes, leaveRes, lockRes, holidayRes]) => {
          if (rawRes && Array.isArray(rawRes.logs)) {
            const mappedLogs: ErpRawPunchLog[] = rawRes.logs.map((l: ApiPunchLog) => ({
              id: l.id,
              employeeId: l.employee_id,
              employeeCode: l.employee_code || "NV",
              employeeName: l.employee_name,
              department: l.department || "Văn phòng",
              date: l.date,
              time: l.time,
              device: "QR Chấm Công",
              machineStatus: l.machine_status || "Tự động",
              verifyType: l.verify_type || "Mã QR Động",
              source: l.source || "machine",
              note: l.note,
            }));
            setRawPunchLogs(mappedLogs);
            try {
              localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(mappedLogs));
            } catch {}
          }
          if (leaveRes && Array.isArray(leaveRes.leaves)) {
            const mappedLeaves: ErpAbsenceRecord[] = leaveRes.leaves.map((l: ApiLeaveRecord) => ({
              id: l.id,
              employeeId: l.employee_id,
              employeeCode: l.employee_code || "NV",
              employeeName: l.employee_name,
              department: l.department || "Văn phòng",
              absenceTypeCode: l.leave_type,
              absenceTypeName: l.leave_type_name,
              fromDate: l.from_date,
              toDate: l.to_date,
              session: l.session,
              daysCount: l.days_count,
              isPaidLeave: l.is_paid_leave,
              reason: l.reason,
              status: normalizeAbsenceStatus(l.status),
            }));
            setAbsenceRecords(mappedLeaves);
            try {
              localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(mappedLeaves));
            } catch {}
          }
          if (lockRes?.success) {
            if (Array.isArray(lockRes.lockedMonths)) {
              setLockedAttendancePeriods(lockRes.lockedMonths);
              try {
                localStorage.setItem("erp_attendance_locked_periods", JSON.stringify(lockRes.lockedMonths));
              } catch {}
            }
            if (Array.isArray(lockRes.lockedDates)) {
              setLockedAttendanceDates(lockRes.lockedDates);
              try {
                localStorage.setItem("erp_attendance_locked_dates", JSON.stringify(lockRes.lockedDates));
              } catch {}
            }
            if (Array.isArray(lockRes.auditLogs)) {
              setAttendanceAuditLogs(lockRes.auditLogs);
              try {
                localStorage.setItem("erp_attendance_audit_logs", JSON.stringify(lockRes.auditLogs));
              } catch {}
            }
          }
          if (holidayRes?.success && Array.isArray(holidayRes.holidays)) {
            setCompanyHolidays(holidayRes.holidays);
          }
        })
        .catch((err: unknown) => {
          setRawLogsError(err instanceof Error ? err.message : "Không thể tải nhật ký vào/ra từ máy chủ.");
        })
        .finally(() => {
          setIsLoadingRawLogs(false);
        });
    }
  }, []);

  // 2. Tự động đồng bộ và bảo toàn dữ liệu sau khi người dùng thay đổi/lưu
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(shifts));
    } catch {}
  }, [shifts, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(schedules));
    } catch {}
  }, [schedules, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(absenceTypes));
    } catch {}
  }, [absenceTypes, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(absenceRecords));
    } catch {}
  }, [absenceRecords, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(rawPunchLogs));
    } catch {}
  }, [rawPunchLogs, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(absenceRecords));
    } catch {}
  }, [absenceRecords, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(assignments));
    } catch {}
  }, [assignments, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE_TAB, activeTab);
      localStorage.setItem(STORAGE_KEY_OPEN_TABS, JSON.stringify(openTabs));
    } catch {}
  }, [activeTab, openTabs, isHydrated]);

  // 3. TỰ ĐỘNG ĐỒNG BỘ DANH SÁCH NHÂN SỰ VÀO PHÂN CÔNG LỊCH TRÌNH
  // Đảm bảo không bao giờ bị lệch: nhân viên có trong hệ thống là luôn có trong phân công lịch trình
  useEffect(() => {
    if (!isHydrated || validEmployees.length === 0) return;

    setAssignments((prevAssignments) => {
      let changed = false;
      const defaultSched = schedules[0] || { id: "sched-lt1", name: "Lịch trình 1" };
      const next: ErpScheduleAssignment[] = [];
      const currentEmpIds = new Set(validEmployees.map((e) => e.id));

      validEmployees.forEach((emp) => {
        const existing = prevAssignments.find((a) => a.employeeId === emp.id);
        if (existing) {
          const matchedSched = schedules.find((s) => s.id === existing.scheduleId);
          const validSchedId = matchedSched ? existing.scheduleId : defaultSched.id;
          const validSchedName = matchedSched ? matchedSched.name : defaultSched.name;

          if (
            existing.employeeName !== emp.full_name ||
            existing.employeeCode !== (emp.employee_code || "NV") ||
            existing.department !== (emp.department || "Phòng Kỹ Thuật") ||
            existing.scheduleId !== validSchedId ||
            existing.scheduleName !== validSchedName
          ) {
            changed = true;
            next.push({
              ...existing,
              employeeName: emp.full_name,
              employeeCode: emp.employee_code || "NV",
              department: emp.department || "Phòng Kỹ Thuật",
              scheduleId: validSchedId,
              scheduleName: validSchedName,
            });
          } else {
            next.push(existing);
          }
        } else {
          changed = true;
          next.push({
            employeeId: emp.id,
            employeeCode: emp.employee_code || "NV",
            employeeName: emp.full_name,
            department: emp.department || "Phòng Kỹ Thuật",
            scheduleId: defaultSched.id,
            scheduleName: defaultSched.name,
            effectiveDate: "2026-10-01",
          });
        }
      });

      if (prevAssignments.some((a) => !currentEmpIds.has(a.employeeId))) {
        changed = true;
      }

      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(next));
        } catch {}
        return next;
      }
      return prevAssignments;
    });
  }, [validEmployees, schedules, isHydrated]);

  // 4. TỰ ĐỘNG ĐỒNG BỘ PHÒNG BAN CHO NHẬT KÝ QUẸT THẺ (RAW PUNCH LOGS)
  // Đảm bảo dữ liệu phòng ban của nhân viên luôn chính xác 100% giữa các màn hình
  useEffect(() => {
    if (!isHydrated || validEmployees.length === 0) return;

    setRawPunchLogs((prevLogs) => {
      let hasChanges = false;
      const updated = prevLogs.map((log) => {
        const matchedEmp = validEmployees.find(
          (e) => e.id === log.employeeId || (e.employee_code && e.employee_code === log.employeeCode)
        );
        const correctDept = matchedEmp?.department || (log.department === "Phòng Kỹ thuật" || log.department === "văn phòng" || log.department === "Văn phòng" ? "Phòng Kỹ Thuật" : log.department);
        const correctName = matchedEmp?.full_name || log.employeeName;

        if (log.department !== correctDept || log.employeeName !== correctName) {
          hasChanges = true;
          return {
            ...log,
            employeeName: correctName,
            department: correctDept,
          };
        }
        return log;
      });

      if (hasChanges) {
        try {
          localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(updated));
        } catch {}
        return updated;
      }
      return prevLogs;
    });
  }, [validEmployees, isHydrated]);

  // Ca đang được chọn trong Tab "Khai báo ca"
  const [selectedShiftId, setSelectedShiftId] = useState<string>("shift-c1");
  const selectedShift = useMemo(() => {
    return shifts.find((s) => s.id === selectedShiftId) || shifts[0];
  }, [shifts, selectedShiftId]);

  // STATE FORM KHAI BÁO CA (Biding 100% các ô nhập theo media_1790769747877.png)
  const [formCode, setFormCode] = useState(selectedShift?.code || "C1");
  const [formName, setFormName] = useState(selectedShift?.name || "Ca sáng");
  const [formShiftType, setFormShiftType] = useState(selectedShift?.shiftType || "Ca sáng");
  const [formInOutStatus, setFormInOutStatus] = useState(selectedShift?.inOutStatus || "Xen kẽ trạng thái");
  const [formWorkType, setFormWorkType] = useState(
    (selectedShift?.code === "C1" || selectedShift?.name === "Ca sáng") && selectedShift?.workType === "Làm thêm ngày lễ (300%)"
      ? "Ngày thường (100%)"
      : (selectedShift?.workType || "Ngày thường (100%)")
  );
  const [formIsActive, setFormIsActive] = useState<boolean>(selectedShift?.isActive ?? true);

  // Helper chuẩn hóa hiển thị thời gian HH:mm:ss đầy đủ 2 chữ số (pad 2 digits)
  const formatTimePad = (val?: string): string => {
    if (!val) return "08:00:00";
    const parts = val.trim().split(":");
    const h = String(Number(parts[0]) || 0).padStart(2, "0");
    const m = String(Number(parts[1]) || 0).padStart(2, "0");
    const s = String(Number(parts[2]) || 0).padStart(2, "0");
    return `${h}:${m}:${s}`;
  };
  const [formPairingMode, setFormPairingMode] = useState(selectedShift?.pairingMode || "Vào đầu - Ra cuối");
  const [formLeaveTypeRef, setFormLeaveTypeRef] = useState(selectedShift?.leaveTypeRef || "");

  // Nửa ca đầu
  const [formFirstHalfStart, setFormFirstHalfStart] = useState(selectedShift?.firstHalfStart || "06:00:00");
  const [formFirstHalfEnd, setFormFirstHalfEnd] = useState(selectedShift?.firstHalfEnd || "10:00:00");
  const [formFirstHalfMinutes, setFormFirstHalfMinutes] = useState(selectedShift?.firstHalfMinutes || 240);
  const [formOtStartTimeBefore, setFormOtStartTimeBefore] = useState(
    selectedShift?.otStartTimeBeforeShift || selectedShift?.firstHalfStart || "06:00:00"
  );

  // Nửa ca sau
  const [formSecondHalfStart, setFormSecondHalfStart] = useState(selectedShift?.secondHalfStart || "10:00:00");
  const [formSecondHalfEnd, setFormSecondHalfEnd] = useState(selectedShift?.secondHalfEnd || "14:00:00");
  const [formSecondHalfMinutes, setFormSecondHalfMinutes] = useState(selectedShift?.secondHalfMinutes || 240);
  const [formOtStartTime, setFormOtStartTime] = useState(selectedShift?.otStartTimeAfterShift || "14:00:00");

  // Thời gian xác định ca
  const [formDetectStart, setFormDetectStart] = useState(selectedShift?.detectStart || "04:00:00");
  const [formDetectEnd, setFormDetectEnd] = useState(selectedShift?.detectEnd || "21:30:00");

  // Thông số quy định
  const [formAllowLate, setFormAllowLate] = useState(selectedShift?.allowLateMinutes ?? 5);
  const [formAllowEarly, setFormAllowEarly] = useState(selectedShift?.allowEarlyMinutes ?? 5);
  const [formUnitAttendance, setFormUnitAttendance] = useState(selectedShift?.attendanceUnitMinutes ?? 1);
  const [formUnitOt, setFormUnitOt] = useState(selectedShift?.otUnitMinutes ?? 1);
  const [formBreakTotal, setFormBreakTotal] = useState(selectedShift?.breakTotalMinutes ?? 0);
  const [formMinOtBefore, setFormMinOtBefore] = useState(selectedShift?.minOtBeforeShift ?? 60);
  const [formMinOtAfter, setFormMinOtAfter] = useState(selectedShift?.minOtAfterShift ?? 30);

  // Checkbox
  const [formAddBreakToWork, setFormAddBreakToWork] = useState(selectedShift?.addBreakToWorkTime ?? true);
  const [formSinglePunch, setFormSinglePunch] = useState(selectedShift?.singlePunchCounted ?? true);
  const [formCompensateOt, setFormCompensateOt] = useState(selectedShift?.compensateOtToWorkTime ?? false);
  const [formOutNoDeduction, setFormOutNoDeduction] = useState(selectedShift?.allowOutNoDeduction ?? false);

  // Hàm tự động căn mốc quét thẻ nhận diện ca (±60 phút) để tránh đè chéo ca khác
  const autoFitDetectWindow = () => {
    if (!formFirstHalfStart || !formSecondHalfEnd) return;
    const newStart = addMinutesToTime(formFirstHalfStart, -60);
    const newEnd = addMinutesToTime(formSecondHalfEnd, 60);
    setFormDetectStart(newStart);
    setFormDetectEnd(newEnd);
    showToast(`Đã căn khung nhận diện quét thẻ: ${newStart.slice(0, 5)} ➔ ${newEnd.slice(0, 5)} (±60 phút)`);
  };

  // Thống kê số lượng nhân sự đang được phân công áp dụng từng ca làm việc
  const shiftEmployeeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of shifts) counts[s.code] = 0;
    for (const a of assignments) {
      const sc = schedules.find((sch) => sch.id === a.scheduleId || sch.code === a.scheduleId);
      if (sc) {
        const codes = [
          sc.mondayShift,
          sc.tuesdayShift,
          sc.wednesdayShift,
          sc.thursdayShift,
          sc.fridayShift,
          sc.saturdayShift,
          sc.sundayShift,
        ];
        (sc.shifts || []).forEach((r) => codes.push(r.mon, r.tue, r.wed, r.thu, r.fri, r.sat, r.sun));
        for (const code of codes) {
          if (typeof code === "string" && code && counts[code] !== undefined) {
            counts[code] = (counts[code] || 0) + 1;
          }
        }
      }
    }
    return counts;
  }, [shifts, assignments, schedules]);

  // Hàm tính chênh lệch số phút tự động giữa 2 mốc thời gian (hỗ trợ cả ca đêm / qua ngày)
  const calcMinutes = (start: string, end: string): number | null => {
    if (!start || !end) return null;
    const parse = (t: string) => {
      const parts = t.trim().split(":").map(Number);
      if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
      return parts[0] * 60 + parts[1] + (parts[2] ? parts[2] / 60 : 0);
    };
    const s = parse(start);
    const e = parse(end);
    if (s === null || e === null) return null;
    let diff = e - s;
    if (diff < 0) diff += 24 * 60; // Hỗ trợ ca qua đêm
    return Math.round(diff);
  };

  // Hàm chuyển đổi chuỗi giờ HH:mm hoặc HH:mm:ss thành số phút trong ngày
  const parseTimeToMins = (t?: string): number | null => {
    if (!t) return null;
    const parts = t.trim().split(":").map(Number);
    if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return null;
    return parts[0] * 60 + parts[1];
  };

  // Helper xác định ca làm việc thông minh:
  // - Nếu nhân viên đã được xếp ca cố định trước đó (lịch trình 'Theo ca cố định'): Giữ nguyên ca được xếp.
  // - Nếu ở chế độ 'Chọn giờ tự động' hoặc chưa được xếp ca: Tự động chọn ca phù hợp với khoảng thời gian chấm công quét mã QR/thẻ thô.
  const getEmployeeShiftForDate = (
    empId: string,
    dateObj: Date,
    timeIn?: string | null,
    timeOut?: string | null,
    employeeCode?: string | null,
    approvedLeave?: { session?: string | null; isPaidLeave?: boolean | null; workWeight?: number | null } | null,
    missedMorningOutTime?: string | null,
    openExtraInTime?: string | null
  ) => {
    const dateKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(
      dateObj.getDate()
    ).padStart(2, "0")}`;
    const res = resolveEmployeeShift({
      empId,
      employeeCode,
      dateObj,
      dateStr: dateKey,
      timeIn,
      timeOut,
      assignments,
      schedules,
      supplementalShifts,
      missedMorningOutTime,
      openExtraInTime,
      approvedLeave,
      shifts: shifts.map(s => ({
        ...s,
        firstHalfStart: s.firstHalfStart || "08:00:00",
        firstHalfEnd: s.firstHalfEnd || "12:00:00",
        secondHalfStart: s.secondHalfStart || "13:00:00",
        secondHalfEnd: s.secondHalfEnd || "17:00:00",
      })),
    });

    const toErpShift = (src: typeof res.shiftObj): ErpShift => ({
      id: src.id,
      code: src.code,
      name: src.name,
      category: src.category === "LEAVE" ? "LEAVE" : "WORK",
      shiftType: src.shiftType || src.name,
      inOutStatus: "Theo giờ ca",
      workType: src.workType || "Ngày thường (100%)",
      pairingMode: src.pairingMode || "Vào đầu - Ra cuối",
      firstHalfStart: src.firstHalfStart,
      firstHalfEnd: src.firstHalfEnd,
      firstHalfMinutes: Math.round(((src.workHours || 8) * 60) / 2),
      secondHalfStart: src.secondHalfStart,
      secondHalfEnd: src.secondHalfEnd,
      secondHalfMinutes: Math.round(((src.workHours || 8) * 60) / 2),
      otStartTimeBeforeShift: src.otStartTimeBeforeShift || src.firstHalfStart,
      otStartTimeAfterShift: src.otStartTimeAfterShift || src.secondHalfEnd,
      detectStart: src.detectStart || src.firstHalfStart,
      detectEnd: src.detectEnd || src.secondHalfEnd,
      allowLateMinutes: src.allowLateMinutes ?? 15,
      allowEarlyMinutes: src.allowEarlyMinutes ?? 15,
      attendanceUnitMinutes: 1,
      otUnitMinutes: 1,
      breakTotalMinutes: src.breakTotalMinutes ?? 0,
      minOtBeforeShift: src.minOtBeforeShift ?? 60,
      minOtAfterShift: src.minOtAfterShift ?? 30,
      addBreakToWorkTime: true,
      singlePunchCounted: src.singlePunchCounted ?? true,
      compensateOtToWorkTime: false,
      allowOutNoDeduction: false,
      workHours: src.workHours ?? 8.0,
      workCoefficient: src.workCoefficient ?? 1.0,
    });

    const baseShiftObj = res.isSupplementalShift
      ? toErpShift(res.shiftObj)
      : (shifts.find(s => s.code === res.shiftCode) || shifts.find(s => s.code === "HC") || shifts[0]);
    const shiftObj = res.shiftObj?.workCoefficient && res.shiftObj.workCoefficient > 1
      ? { ...baseShiftObj, workCoefficient: res.shiftObj.workCoefficient, workType: res.shiftObj.workType || "Làm thêm ngày nghỉ (200%)" }
      : (res.isScheduledDayOff && (timeIn || timeOut)
        ? { ...baseShiftObj, workCoefficient: 2.0, workType: "Làm thêm ngày nghỉ (200%)" }
        : baseShiftObj);
    const scheduledShiftObj = res.isSupplementalShift
      ? toErpShift(res.scheduledShiftObj)
      : (shifts.find((s) => s.code === res.scheduledShiftCode) ||
        shifts.find((s) => s.code === "HC") ||
        shifts[0]);

    return {
      plannedCode: res.shiftCode,
      shiftCode: res.shiftCode,
      isDayOff: res.isDayOff,
      isPreScheduled: res.isPreScheduled,
      isSupplementalShift: Boolean(res.isSupplementalShift),
      shiftObj,
      scheduleName: res.scheduleName,
      scheduledShiftCode: res.scheduledShiftCode,
      scheduledShiftObj,
      isScheduledDayOff: res.isScheduledDayOff,
      mismatchError: res.mismatchError,
    };
  };

  // Hàm cộng/trừ số phút vào chuỗi giờ "HH:mm:ss"
  const addMinutesToTime = (timeStr: string, minutesToAdd: number): string => {
    if (!timeStr) return "08:00:00";
    const parts = timeStr.trim().split(":").map(Number);
    const totalMins = (parts[0] || 0) * 60 + (parts[1] || 0) + minutesToAdd;
    const normalizedMins = ((totalMins % 1440) + 1440) % 1440;
    const h = Math.floor(normalizedMins / 60);
    const m = normalizedMins % 60;
    const s = parts[2] || 0;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const handleFirstHalfStartChange = (val: string) => {
    setFormFirstHalfStart(val);
    const mins = calcMinutes(val, formFirstHalfEnd);
    if (mins !== null && mins > 0) {
      setFormFirstHalfMinutes(mins);
    }
    if (!formOtStartTimeBefore || formOtStartTimeBefore === formFirstHalfStart) {
      setFormOtStartTimeBefore(val);
    }
  };

  const handleFirstHalfEndChange = (val: string) => {
    setFormFirstHalfEnd(val);
    const mins = calcMinutes(formFirstHalfStart, val);
    if (mins !== null && mins > 0) {
      setFormFirstHalfMinutes(mins);
    }
  };

  // Đồng bộ 2 chiều: Khi đổi số phút quy định nửa ca đầu -> Tự động tính lại giờ kết thúc nửa đầu
  const handleFirstHalfMinutesChange = (mins: number) => {
    setFormFirstHalfMinutes(mins);
    if (mins > 0 && formFirstHalfStart) {
      const newEnd = addMinutesToTime(formFirstHalfStart, mins);
      setFormFirstHalfEnd(newEnd);
      // Nếu nửa ca sau đang nối tiếp nửa ca đầu
      if (formSecondHalfStart === formFirstHalfEnd) {
        setFormSecondHalfStart(newEnd);
        const newSecondEnd = addMinutesToTime(newEnd, formSecondHalfMinutes);
        setFormSecondHalfEnd(newSecondEnd);
        if (formOtStartTime === formSecondHalfEnd) {
          setFormOtStartTime(newSecondEnd);
        }
      }
    }
  };

  const handleSecondHalfStartChange = (val: string) => {
    setFormSecondHalfStart(val);
    const mins = calcMinutes(val, formSecondHalfEnd);
    if (mins !== null && mins > 0) {
      setFormSecondHalfMinutes(mins);
    }
  };

  const handleSecondHalfEndChange = (val: string) => {
    setFormSecondHalfEnd(val);
    const mins = calcMinutes(formSecondHalfStart, val);
    if (mins !== null && mins > 0) {
      setFormSecondHalfMinutes(mins);
    }
    // Cập nhật giờ tính làm thêm sau ca nếu trước đó đang trùng với giờ kết thúc
    if (!formOtStartTime || formOtStartTime === formSecondHalfEnd) {
      setFormOtStartTime(val);
    }
  };

  // Đồng bộ 2 chiều: Khi đổi số phút quy định nửa ca sau -> Tự động tính lại giờ kết thúc ca
  const handleSecondHalfMinutesChange = (mins: number) => {
    setFormSecondHalfMinutes(mins);
    if (mins > 0 && formSecondHalfStart) {
      const newEnd = addMinutesToTime(formSecondHalfStart, mins);
      setFormSecondHalfEnd(newEnd);
      if (!formOtStartTime || formOtStartTime === formSecondHalfEnd) {
        setFormOtStartTime(newEnd);
      }
    }
  };

  // Hàm tinh chỉnh nhanh giờ vào ca (+/- số phút)
  const adjustShiftStart = (deltaMinutes: number) => {
    const newStart = addMinutesToTime(formFirstHalfStart, deltaMinutes);
    setFormFirstHalfStart(newStart);
    if (!formOtStartTimeBefore || formOtStartTimeBefore === formFirstHalfStart) {
      setFormOtStartTimeBefore(newStart);
    }
    // Giữ nguyên tổng giờ nửa đầu -> tự tịnh tiến mốc kết thúc nửa đầu
    const newFirstEnd = addMinutesToTime(newStart, formFirstHalfMinutes);
    setFormFirstHalfEnd(newFirstEnd);
    if (formSecondHalfStart === formFirstHalfEnd) {
      setFormSecondHalfStart(newFirstEnd);
      const newSecondEnd = addMinutesToTime(newFirstEnd, formSecondHalfMinutes);
      setFormSecondHalfEnd(newSecondEnd);
      if (formOtStartTime === formSecondHalfEnd) {
        setFormOtStartTime(newSecondEnd);
      }
    }
  };

  // Hàm tinh chỉnh nhanh giờ tan ca (+/- số phút)
  const adjustShiftEnd = (deltaMinutes: number) => {
    const newEnd = addMinutesToTime(formSecondHalfEnd, deltaMinutes);
    setFormSecondHalfEnd(newEnd);
    const newMins = calcMinutes(formSecondHalfStart, newEnd);
    if (newMins !== null && newMins > 0) {
      setFormSecondHalfMinutes(newMins);
    }
    if (!formOtStartTime || formOtStartTime === formSecondHalfEnd) {
      setFormOtStartTime(newEnd);
    }
  };

  // Hàm áp dụng nhanh Preset ca làm việc chuẩn 8 tiếng
  const applyStandardShiftPreset = (preset: "c1_morning_half" | "c2_afternoon_half" | "c1_morning" | "office" | "c2_afternoon" | "c3_night") => {
    if (preset === "c1_morning_half") {
      setFormCode("C1");
      setFormName("Ca sáng");
      setFormShiftType("Ca sáng");
      setFormWorkType("Ca nửa ngày (0.5 công)");
      setFormFirstHalfStart("07:30:00");
      setFormFirstHalfEnd("09:30:00");
      setFormFirstHalfMinutes(120);
      setFormSecondHalfStart("09:30:00");
      setFormSecondHalfEnd("11:30:00");
      setFormSecondHalfMinutes(120);
      setFormOtStartTimeBefore("07:30:00");
      setFormOtStartTime("11:30:00");
      setFormDetectStart("06:30:00");
      setFormDetectEnd("12:30:00");
      setFormBreakTotal(0);
      showToast("Đã áp dụng mẫu: Ca sáng 4.0h (07:30 - 11:30 / 0.5 công)");
    } else if (preset === "c2_afternoon_half") {
      setFormCode("C2");
      setFormName("Ca chiều");
      setFormShiftType("Ca chiều");
      setFormWorkType("Ca nửa ngày (0.5 công)");
      setFormFirstHalfStart("13:00:00");
      setFormFirstHalfEnd("15:00:00");
      setFormFirstHalfMinutes(120);
      setFormSecondHalfStart("15:00:00");
      setFormSecondHalfEnd("17:00:00");
      setFormSecondHalfMinutes(120);
      setFormOtStartTimeBefore("13:00:00");
      setFormOtStartTime("17:00:00");
      setFormDetectStart("12:00:00");
      setFormDetectEnd("18:00:00");
      setFormBreakTotal(0);
      showToast("Đã áp dụng mẫu: Ca chiều 4.0h (13:00 - 17:00 / 0.5 công)");
    } else if (preset === "c1_morning") {
      setFormCode("C1");
      setFormName("Ca sáng (8h)");
      setFormShiftType("Ca sáng");
      setFormWorkType("Ngày thường (100%)");
      setFormFirstHalfStart("06:00:00");
      setFormFirstHalfEnd("10:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("10:00:00");
      setFormSecondHalfEnd("14:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTimeBefore("06:00:00");
      setFormOtStartTime("14:00:00");
      setFormDetectStart("05:00:00");
      setFormDetectEnd("15:00:00");
      setFormBreakTotal(0);
      showToast("Đã áp dụng mẫu: C1 Sáng 8h (06:00 - 14:00)");
    } else if (preset === "office") {
      setFormCode("HC");
      setFormName("Hành chính");
      setFormShiftType("Hành chính");
      setFormWorkType("Ngày thường (100%)");
      setFormFirstHalfStart("08:00:00");
      setFormFirstHalfEnd("12:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("13:00:00");
      setFormSecondHalfEnd("17:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTimeBefore("08:00:00");
      setFormOtStartTime("17:00:00");
      setFormDetectStart("06:30:00");
      setFormDetectEnd("19:00:00");
      setFormBreakTotal(60);
      showToast("Đã áp dụng mẫu: HC Hành chính 8h (08:00 - 17:00, nghỉ trưa 12h-13h)");
    } else if (preset === "c2_afternoon") {
      setFormCode("C2");
      setFormName("Ca chiều (8h)");
      setFormShiftType("Ca chiều");
      setFormWorkType("Ngày thường (100%)");
      setFormFirstHalfStart("14:00:00");
      setFormFirstHalfEnd("18:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("18:00:00");
      setFormSecondHalfEnd("22:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTimeBefore("14:00:00");
      setFormOtStartTime("22:00:00");
      setFormDetectStart("12:30:00");
      setFormDetectEnd("23:30:00");
      setFormBreakTotal(0);
      showToast("Đã áp dụng mẫu: C2 Chiều 8h (14:00 - 22:00)");
    } else if (preset === "c3_night") {
      setFormCode("C3");
      setFormName("Ca tối");
      setFormShiftType("Ca tối");
      setFormWorkType("Ca đêm (130%)");
      setFormFirstHalfStart("22:00:00");
      setFormFirstHalfEnd("02:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("02:00:00");
      setFormSecondHalfEnd("06:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTimeBefore("22:00:00");
      setFormOtStartTime("06:00:00");
      setFormDetectStart("20:30:00");
      setFormDetectEnd("07:30:00");
      setFormBreakTotal(0);
      showToast("Đã áp dụng mẫu: C3 Ca tối 8h (22:00 - 06:00 qua đêm)");
    }
  };

  // Hàm khôi phục lại cấu hình ca đã lưu ban đầu (Undo/Reset)
  const handleShiftResetToSaved = () => {
    if (selectedShift) {
      setFormCode(selectedShift.code);
      setFormName(selectedShift.name);
      setFormShiftType(
        ["Ca sáng", "Ca chiều", "Hành chính", "Ca tối"].includes(selectedShift.shiftType)
          ? selectedShift.shiftType
          : "Hành chính"
      );
      setFormInOutStatus(
        ["Xen kẽ trạng thái", "Tự động theo giờ", "Cố định vào/ra"].includes(selectedShift.inOutStatus)
          ? selectedShift.inOutStatus
          : "Xen kẽ trạng thái"
      );
      setFormWorkType(
        (selectedShift.code === "C1" || selectedShift.name === "Ca sáng") && selectedShift.workType === "Làm thêm ngày lễ (300%)"
          ? "Ngày thường (100%)"
          : (selectedShift.workType || "Ngày thường (100%)")
      );
      setFormPairingMode(selectedShift.pairingMode);
      setFormIsActive(selectedShift.isActive ?? true);
      setFormLeaveTypeRef(selectedShift.leaveTypeRef || "");

      setFormFirstHalfStart(formatTimePad(selectedShift.firstHalfStart));
      setFormFirstHalfEnd(formatTimePad(selectedShift.firstHalfEnd));
      setFormFirstHalfMinutes(selectedShift.firstHalfMinutes);

      setFormSecondHalfStart(formatTimePad(selectedShift.secondHalfStart));
      setFormSecondHalfEnd(formatTimePad(selectedShift.secondHalfEnd));
      setFormSecondHalfMinutes(selectedShift.secondHalfMinutes);
      setFormOtStartTimeBefore(formatTimePad(selectedShift.otStartTimeBeforeShift || selectedShift.firstHalfStart));
      setFormOtStartTime(formatTimePad(selectedShift.otStartTimeAfterShift));

      // Chuẩn hóa khung nhận diện an toàn cho ca sáng C1
      let dStart = selectedShift.detectStart;
      let dEnd = selectedShift.detectEnd;
      if (selectedShift.code === "C1" && (dStart === "04:00:00" || dStart === "04:00")) {
        dStart = "06:30:00";
      }
      if (selectedShift.code === "C1" && (dEnd === "21:30:00" || dEnd === "21:30")) {
        dEnd = "12:30:00";
      }
      setFormDetectStart(formatTimePad(dStart));
      setFormDetectEnd(formatTimePad(dEnd));

      setFormAllowLate(selectedShift.allowLateMinutes);
      setFormAllowEarly(selectedShift.allowEarlyMinutes);
      setFormUnitAttendance(selectedShift.attendanceUnitMinutes);
      setFormUnitOt(selectedShift.otUnitMinutes);
      setFormBreakTotal(selectedShift.breakTotalMinutes);
      setFormMinOtBefore(selectedShift.minOtBeforeShift);
      setFormMinOtAfter(selectedShift.minOtAfterShift);

      setFormAddBreakToWork(selectedShift.addBreakToWorkTime);
      setFormSinglePunch(selectedShift.singlePunchCounted);
      setFormCompensateOt(selectedShift.compensateOtToWorkTime);
      setFormOutNoDeduction(selectedShift.allowOutNoDeduction);
      showToast(`Đã khôi phục dữ liệu gốc của ca [${selectedShift.code}] - ${selectedShift.name}`);
    }
  };

  // Đồng bộ khi chọn ca khác trong danh sách
  useEffect(() => {
    if (!selectedShiftId) {
      // Đang ở chế độ Tạo ca mới, KHÔNG được ghi đè formCode / formName!
      return;
    }
    if (selectedShift) {
      setFormCode(selectedShift.code);
      setFormName(selectedShift.name);
      setFormShiftType(
        ["Ca sáng", "Ca chiều", "Hành chính", "Ca tối"].includes(selectedShift.shiftType)
          ? selectedShift.shiftType
          : "Hành chính"
      );
      setFormInOutStatus(
        ["Xen kẽ trạng thái", "Tự động theo giờ", "Cố định vào/ra"].includes(selectedShift.inOutStatus)
          ? selectedShift.inOutStatus
          : "Xen kẽ trạng thái"
      );
      setFormWorkType(
        (selectedShift.code === "C1" || selectedShift.name === "Ca sáng") && selectedShift.workType === "Làm thêm ngày lễ (300%)"
          ? "Ngày thường (100%)"
          : (selectedShift.workType || "Ngày thường (100%)")
      );
      setFormPairingMode(selectedShift.pairingMode);
      setFormLeaveTypeRef(selectedShift.leaveTypeRef || "");
      setFormIsActive(selectedShift.isActive ?? true);

      setFormFirstHalfStart(selectedShift.firstHalfStart);
      setFormFirstHalfEnd(selectedShift.firstHalfEnd);
      setFormFirstHalfMinutes(selectedShift.firstHalfMinutes);

      setFormSecondHalfStart(selectedShift.secondHalfStart);
      setFormSecondHalfEnd(selectedShift.secondHalfEnd);
      setFormSecondHalfMinutes(selectedShift.secondHalfMinutes);
      setFormOtStartTimeBefore(selectedShift.otStartTimeBeforeShift || selectedShift.firstHalfStart);
      setFormOtStartTime(selectedShift.otStartTimeAfterShift);

      setFormDetectStart(selectedShift.detectStart);
      setFormDetectEnd(selectedShift.detectEnd);

      setFormAllowLate(selectedShift.allowLateMinutes);
      setFormAllowEarly(selectedShift.allowEarlyMinutes);
      setFormUnitAttendance(selectedShift.attendanceUnitMinutes);
      setFormUnitOt(selectedShift.otUnitMinutes);
      setFormBreakTotal(selectedShift.breakTotalMinutes);
      setFormMinOtBefore(selectedShift.minOtBeforeShift);
      setFormMinOtAfter(selectedShift.minOtAfterShift);

      setFormAddBreakToWork(selectedShift.addBreakToWorkTime);
      setFormSinglePunch(selectedShift.singlePunchCounted);
      setFormCompensateOt(selectedShift.compensateOtToWorkTime);
      setFormOutNoDeduction(selectedShift.allowOutNoDeduction);
    }
  }, [selectedShift]);

  // Modal Giải thích nghiệp vụ chấm công
  const [showExplanationModal, setShowExplanationModal] = useState(false);

  // =========================================================================
  // STATE CHO TAB "KHAI BÁO LỊCH TRÌNH LÀM VIỆC" (media_1790769824028.png)
  // =========================================================================
  const [selectedScheduleId, setSelectedScheduleId] = useState<string>("sched-lt1");
  const selectedSchedule = useMemo(() => {
    return schedules.find((s) => s.id === selectedScheduleId || s.code === selectedScheduleId) || schedules[0];
  }, [schedules, selectedScheduleId]);

  const [schedFormCode, setSchedFormCode] = useState(selectedSchedule?.code || "LT1");
  const [schedFormName, setSchedFormName] = useState(selectedSchedule?.name || "Lịch trình 1");
  const [schedFormInOutMode, setSchedFormInOutMode] = useState(selectedSchedule?.inOutMode || "Chọn giờ tự động - Đi qua đêm");
  const [schedFormAllDays, setSchedFormAllDays] = useState(selectedSchedule?.allDays ?? true);
  const [selectedShiftRowId, setSelectedShiftRowId] = useState<string>("s-1");

  // Modal Chọn Ca cho Lịch trình
  const [showShiftPickerModal, setShowShiftPickerModal] = useState(false);
  const [pickerShiftCode, setPickerShiftCode] = useState("C1");
  const [pickerTargetCol, setPickerTargetCol] = useState<DayKey>("sun");
  const [pickerDays, setPickerDays] = useState({
    sun: true,
    mon: true,
    tue: true,
    wed: true,
    thu: true,
    fri: true,
    sat: true,
  });

  // Modal Xóa Lịch trình (Cảnh báo an toàn)
  const [showDeleteSchedModal, setShowDeleteSchedModal] = useState(false);
  // Modal Xóa Ca làm việc (AlertDialog chuẩn SaaS)
  const [isShiftDeleteDialogOpen, setIsShiftDeleteDialogOpen] = useState(false);

  // Đồng bộ form lịch trình khi chọn lịch trình khác

  useEffect(() => {
    if (selectedSchedule) {
      setSchedFormCode((selectedSchedule.code || "LT1").replace(/\s+/g, "").toUpperCase());
      setSchedFormName(selectedSchedule.name);
      // Chuẩn hóa cơ chế quét: LT1 là tự động qua đêm, các lịch trình cố định (LT2...) mặc định là "Theo ca cố định"
      const defaultMode =
        selectedSchedule.inOutMode &&
        (selectedSchedule.code === "LT1" || selectedSchedule.inOutMode !== "Chọn giờ tự động - Đi qua đêm")
          ? selectedSchedule.inOutMode
          : selectedSchedule.code === "LT1"
          ? "Chọn giờ tự động - Đi qua đêm"
          : "Theo ca cố định";
      setSchedFormInOutMode(defaultMode);
      setSchedFormAllDays(selectedSchedule.allDays ?? true);
      if (selectedSchedule.shifts && selectedSchedule.shifts.length > 0) {
        setSelectedShiftRowId(selectedSchedule.shifts[0].id);
      } else {
        setSelectedShiftRowId("");
      }
    }
  }, [selectedSchedule]);

  // =========================================================================
  // STATE CHO TAB "KHAI BÁO LOẠI NGHỈ VẮNG" (Danh mục loại nghỉ & Chế độ công)
  // =========================================================================
  const [isAbsModalOpen, setIsAbsModalOpen] = useState<boolean>(false);
  const [absModalMode, setAbsModalMode] = useState<"create" | "edit">("create");
  const [editingAbsenceType, setEditingAbsenceType] = useState<ErpAbsenceType | null>(null);
  const [absModalCode, setAbsModalCode] = useState<string>("");
  const [absModalName, setAbsModalName] = useState<string>("");
  const [absModalDesc, setAbsModalDesc] = useState<string>("");
  const [absModalAddToTotal, setAbsModalAddToTotal] = useState<boolean>(true);
  const [absModalHasBhxh, setAbsModalHasBhxh] = useState<boolean>(false);
  const [absModalMaxDays, setAbsModalMaxDays] = useState<number | string>(12);
  const [absModalAllowHalfDay, setAbsModalAllowHalfDay] = useState<boolean>(true);
  const [absModalSalaryRate, setAbsModalSalaryRate] = useState<number>(100);

  // Modal xác nhận xóa loại nghỉ
  const [isAbsDeleteModalOpen, setIsAbsDeleteModalOpen] = useState<boolean>(false);
  const [absenceToDelete, setAbsenceToDelete] = useState<ErpAbsenceType | null>(null);

  // =========================================================================
  // STATE CHO TAB "CHẤM CÔNG VẮNG" (Tab 7)
  // =========================================================================
  const [leaveEmpId, setLeaveEmpId] = useState<string>("");
  const [leaveAbsCode, setLeaveAbsCode] = useState<string>("P");
  const [leaveIsPaid, setLeaveIsPaid] = useState<boolean>(true);
  const [leaveFromDate, setLeaveFromDate] = useState<string>(() => getVnDateString());
  const [leaveToDate, setLeaveToDate] = useState<string>(() => getVnDateString());
  const [leaveSession, setLeaveSession] = useState<"Cả ngày" | "Buổi sáng" | "Buổi chiều">("Cả ngày");
  const [leaveReason, setLeaveReason] = useState<string>("");
  // Trạng thái trượt Drawer Slide-Over từ bên phải qua
  const [isLeaveDrawerOpen, setIsLeaveDrawerOpen] = useState<boolean>(false);
  const [activeAbsenceItemId, setActiveAbsenceItemId] = useState<string | null>(null);
  const [isSubmittingLeave, setIsSubmittingLeave] = useState<boolean>(false);

  // Tính số ngày nghỉ / công tác của biểu mẫu hiện tại
  const leaveDayCount = useMemo(() => {
    let dayCount = 1;
    if (leaveFromDate && leaveToDate) {
      const d1 = new Date(leaveFromDate);
      const d2 = new Date(leaveToDate);
      if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
        const diff = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        dayCount = diff * (leaveSession === "Cả ngày" ? 1 : 0.5);
      }
    }
    return dayCount;
  }, [leaveFromDate, leaveToDate, leaveSession]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isLeaveDrawerOpen) {
        setIsLeaveDrawerOpen(false);
        setActiveAbsenceItemId(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLeaveDrawerOpen]);

  // Tự động ẩn Trợ lý AI nổi khi mở Drawer duyệt công vắng để không che nút duyệt CTA chính
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (isLeaveDrawerOpen) {
      document.body.setAttribute("data-leave-drawer-open", "true");
    } else {
      document.body.removeAttribute("data-leave-drawer-open");
    }
    return () => {
      document.body.removeAttribute("data-leave-drawer-open");
    };
  }, [isLeaveDrawerOpen]);

  const handleOpenLeaveDrawerForUnpunched = (item: {
    id?: string;
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department: string;
    date: string;
    dateDisplay?: string;
    reason?: string;
    employeeReason?: string;
    absenceTypeCode?: string;
    isPaidLeave?: boolean;
  }) => {
    if (item.id) setActiveAbsenceItemId(item.id);
    setLeaveEmpId(item.employeeId);
    setLeaveFromDate(item.date);
    setLeaveToDate(item.date);
    if (item.absenceTypeCode) setLeaveAbsCode(item.absenceTypeCode);
    if (item.isPaidLeave !== undefined) setLeaveIsPaid(item.isPaidLeave);
    const resolvedReason =
      item.employeeReason ||
      (item.reason && !item.reason.includes("Hệ thống phát hiện tự động")
        ? item.reason
        : `Xử lý vắng ngày ${item.dateDisplay || item.date}`);
    setLeaveReason(resolvedReason);
    setIsLeaveDrawerOpen(true);
  };

  const handleOpenLeaveDrawerForRecord = (ar: ErpAbsenceRecord) => {
    setActiveAbsenceItemId(ar.id);
    setLeaveEmpId(ar.employeeId);
    setLeaveFromDate(ar.fromDate);
    setLeaveToDate(ar.toDate);
    if (ar.absenceTypeCode) setLeaveAbsCode(ar.absenceTypeCode);
    if (ar.isPaidLeave !== undefined) setLeaveIsPaid(ar.isPaidLeave !== false);
    setLeaveSession((ar.session as "Cả ngày" | "Buổi sáng" | "Buổi chiều") || "Cả ngày");
    setLeaveReason(ar.reason);
    setIsLeaveDrawerOpen(true);
  };

  const handleAbsCodeChange = (code: string) => {
    setLeaveAbsCode(code);
    const abs = absenceTypes.find((a) => a.code === code);
    if (abs) {
      setLeaveIsPaid(abs.addToTotalWork ?? false);
      if (abs.allowHalfDay === false && leaveSession !== "Cả ngày") {
        setLeaveSession("Cả ngày");
      }
    } else if (code === "RO" || code === "R0" || code === "KL" || code === "OM" || code === "CO" || code === "TS") {
      setLeaveIsPaid(false);
    } else {
      setLeaveIsPaid(true);
    }
  };

  // Thông tin nhân viên đang được chọn trên cây nhân sự (Tree View)
  const treeSelectedEmp = useMemo(() => {
    if (!treeSelectedEmpId) return null;
    return (
      validEmployees.find(
        (e) =>
          e.id === treeSelectedEmpId ||
          (e.employee_code && e.employee_code.toLowerCase() === treeSelectedEmpId.toLowerCase())
      ) || null
    );
  }, [treeSelectedEmpId, validEmployees]);

  const hasManualEmpSelectionRef = useRef<boolean>(false);
  const isManualReportViewModeRef = useRef<boolean>(false);

  const handleSelectTreeEmployee = (emp: CompanyEmployee, isAutoSelect: boolean = false) => {
    if (!isAdmin && user && emp.id !== user.id && (!user.employee_code || emp.employee_code !== user.employee_code)) {
      return;
    }
    if (!isAutoSelect) {
      hasManualEmpSelectionRef.current = true;
    }
    setTreeSelectedEmpId(emp.id);
    setTreeSelectedDept(emp.department || null);
    // Khi đang ở tab Chấm công vắng, tự động điền nhân viên này vào form đăng ký
    setLeaveEmpId(emp.id);
    // Khi đang ở tab Tổng hợp Báo cáo và người dùng chưa khóa thủ công Chế độ xem -> nhảy sang BC Chi tiết
    if (activeTab === "tong-hop-bao-cao" && !isAutoSelect && !isManualReportViewModeRef.current) {
      setReportSubTab("chi-tiet-2-cot");
      setReportFilterAction("detail");
    }
  };

  const handleSelectTreeDepartment = (deptName: string) => {
    if (!isAdmin && user) return; // Tài khoản dưới Admin không được xem dữ liệu toàn phòng ban
    hasManualEmpSelectionRef.current = false;
    if (activeTab === "du-lieu-vao-ra") {
      // Tab Dữ liệu vào/ra xem chi tiết theo từng nhân sự
      const firstInDept = validEmployees.find(
        (e) => (e.department || "").trim().toLowerCase() === deptName.trim().toLowerCase()
      );
      if (firstInDept) {
        handleSelectTreeEmployee(firstInDept, true);
        return;
      }
    }
    setTreeSelectedEmpId(null);
    setTreeSelectedDept(deptName);
    setRawDeptFilter(deptName);
    if (activeTab === "tong-hop-bao-cao" && !isManualReportViewModeRef.current) {
      setReportFilterAction("summary");
    }
  };

  const handleSelectAllTree = () => {
    if (!isAdmin && user) return; // Tài khoản dưới Admin không được xem dữ liệu toàn công ty
    hasManualEmpSelectionRef.current = false;
    if (activeTab === "du-lieu-vao-ra") {
      // Tab Dữ liệu vào/ra xem chi tiết theo từng nhân sự
      if (validEmployees.length > 0) {
        handleSelectTreeEmployee(validEmployees[0], true);
        return;
      }
    }
    setTreeSelectedEmpId(null);
    setTreeSelectedDept(null);
    setRawDeptFilter("all");
    if (activeTab === "tong-hop-bao-cao" && !isManualReportViewModeRef.current) {
      setReportFilterAction("summary");
    }
  };

  // Khi mở tab Dữ liệu vào/ra hoặc có initialEmployeeId được truyền vào từ bảng lương:
  // Tab Dữ liệu vào/ra luôn bắt đầu ở 1 nhân sự cụ thể; Tab Tổng hợp Báo cáo mặc định hiển thị toàn bộ nhân sự nếu chưa chọn nhân viên.
  useEffect(() => {
    if (initialEmployeeId && validEmployees.length > 0) {
      const targetEmp = validEmployees.find(
        (e) =>
          e.id === initialEmployeeId ||
          (e.employee_code && e.employee_code.trim().toLowerCase() === initialEmployeeId.trim().toLowerCase()) ||
          (e.username && e.username.trim().toLowerCase() === initialEmployeeId.trim().toLowerCase())
      );
      if (targetEmp) {
        handleSelectTreeEmployee(targetEmp);
        return;
      }
    }

    if (activeTab === "du-lieu-vao-ra" && validEmployees.length > 0) {
      if (!treeSelectedEmpId) {
        let targetEmp: CompanyEmployee | undefined;
        if (treeSelectedDept) {
          targetEmp = validEmployees.find(
            (e) => (e.department || "").trim().toLowerCase() === treeSelectedDept.trim().toLowerCase()
          );
        }
        if (!targetEmp) {
          targetEmp = validEmployees[0];
        }
        if (targetEmp) {
          handleSelectTreeEmployee(targetEmp, true);
        }
      }
    }
  }, [activeTab, validEmployees, treeSelectedEmpId, treeSelectedDept, initialEmployeeId]);


  // Xác định nhân sự đang được xem trong tab Dữ liệu vào/ra (Luôn đảm bảo 1 nhân sự cụ thể, bỏ cấp độ toàn công ty/phòng ban để tránh rối)
  const rawLogSelectedEmp: CompanyEmployee | null = useMemo(() => {
    if (!isAdmin && user) {
      return (
        validEmployees.find(
          (e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code)
        ) || null
      );
    }
    if (treeSelectedEmp) return treeSelectedEmp;
    if (validEmployees.length > 0) return validEmployees[0];
    return null;
  }, [isAdmin, user, treeSelectedEmp, validEmployees]);

  // Vị trí index hiện tại của nhân sự đang xem trong danh sách
  const rawLogCurrentEmpIndex = useMemo(() => {
    if (!rawLogSelectedEmp) return -1;
    return validEmployees.findIndex(
      (e) =>
        e.id === rawLogSelectedEmp.id ||
        (e.employee_code && rawLogSelectedEmp.employee_code && e.employee_code.toLowerCase() === rawLogSelectedEmp.employee_code.toLowerCase())
    );
  }, [rawLogSelectedEmp, validEmployees]);

  const handlePrevRawLogEmployee = () => {
    if (validEmployees.length === 0) return;
    const prevIdx = (rawLogCurrentEmpIndex - 1 + validEmployees.length) % validEmployees.length;
    handleSelectTreeEmployee(validEmployees[prevIdx]);
  };

  const handleNextRawLogEmployee = () => {
    if (validEmployees.length === 0) return;
    const nextIdx = (rawLogCurrentEmpIndex + 1) % validEmployees.length;
    handleSelectTreeEmployee(validEmployees[nextIdx]);
  };

  const handleCreateAbsenceRecord = async () => {
    if (isSubmittingLeave) return;

    if (isDateLocked(leaveFromDate) || isDateLocked(leaveToDate)) {
      showToast(
        `Ngày/kỳ công trong khoảng ${leaveFromDate} → ${leaveToDate} đã được CHỐT & KHÓA. Không thể tạo đơn xin nghỉ.`,
        "error"
      );
      return;
    }

    const validEmps = employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin");
    const currentEmp = !isAdmin && user
      ? employees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
      : null;
    const targetEmp = currentEmp || employees.find((e) => e.id === leaveEmpId) || validEmps[0];
    if (!targetEmp) {
      showToast("Vui lòng chọn nhân viên!", "error");
      return;
    }
    if (!leaveFromDate || !leaveToDate || leaveFromDate > leaveToDate) {
      showToast("Khoảng ngày nghỉ không hợp lệ (Từ ngày phải ≤ Đến ngày).", "error");
      return;
    }

    const editingRecordId =
      activeAbsenceItemId && absenceRecords.some((r) => r.id === activeAbsenceItemId)
        ? activeAbsenceItemId
        : null;

    // Kiểm tra trùng ngày & trùng buổi trước khi gửi API (chỉ cho phép ghép Buổi sáng + Buổi chiều, cấm tạo trùng 2 đơn cùng buổi)
    const normalizeSession = (s?: string | null) => (s || "Cả ngày").trim();
    const targetSess = normalizeSession(leaveSession);
    const conflictRecord = absenceRecords.find((existing) => {
      if (editingRecordId && existing.id === editingRecordId) return false;
      const sameEmp =
        existing.employeeId === targetEmp.id ||
        (Boolean(targetEmp.employee_code) &&
          existing.employeeCode?.toUpperCase() === targetEmp.employee_code?.toUpperCase());
      if (!sameEmp) return false;
      const normStatus = normalizeAbsenceStatus(existing.status);
      if (normStatus === "Từ chối") return false;
      const exFrom = existing.fromDate;
      const exTo = existing.toDate || existing.fromDate;
      if (!(exFrom <= leaveToDate && exTo >= leaveFromDate)) return false;
      const exSess = normalizeSession(existing.session);
      if (targetSess === "Cả ngày" || exSess === "Cả ngày") return true;
      return targetSess === exSess;
    });

    if (conflictRecord) {
      showToast(
        `Đã có đơn nghỉ [${conflictRecord.absenceTypeCode}] (${conflictRecord.session || "Cả ngày"}) từ ${formatDateVN(conflictRecord.fromDate)}${conflictRecord.toDate && conflictRecord.toDate !== conflictRecord.fromDate ? ` đến ${formatDateVN(conflictRecord.toDate)}` : ""}. Vui lòng sửa hoặc xóa đơn cũ trước khi tạo đơn trùng buổi!`,
        "error"
      );
      return;
    }

    const targetAbs = absenceTypes.find((a) => a.code === leaveAbsCode) || absenceTypes[0];

    const d1 = new Date(leaveFromDate);
    const d2 = new Date(leaveToDate);
    let workingDaysCount = 0;
    if (!isNaN(d1.getTime()) && !isNaN(d2.getTime())) {
      const curDate = new Date(d1);
      const endDate = new Date(d2);
      curDate.setHours(0, 0, 0, 0);
      endDate.setHours(0, 0, 0, 0);
      while (curDate <= endDate) {
        const dayOfWeek = curDate.getDay(); // 0: Chủ Nhật
        // Theo Điều 113 BLLĐ 2019, ngày phép năm không tính ngày nghỉ hàng tuần (Chủ Nhật)
        if (leaveAbsCode === "P") {
          if (dayOfWeek !== 0) workingDaysCount++;
        } else {
          workingDaysCount++;
        }
        curDate.setDate(curDate.getDate() + 1);
      }
    }
    const finalDiffDays = Math.max(1, workingDaysCount);
    const daysCount = leaveSession === "Cả ngày" ? finalDiffDays * 1.0 : finalDiffDays * 0.5;

    const isSubmittedByEmployee = !isAdmin && !!user;
    const initialStatus: "Chờ duyệt" | "Đã duyệt" = isSubmittedByEmployee ? "Chờ duyệt" : "Đã duyệt";
    const apiStatus = isSubmittedByEmployee ? "pending" : "approved";

    const newRecordId = editingRecordId || `leave-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newRecord: ErpAbsenceRecord = {
      id: newRecordId,
      employeeId: targetEmp.id,
      employeeCode: targetEmp.employee_code || "NV",
      employeeName: targetEmp.full_name,
      department: targetEmp.department || "Văn phòng",
      absenceTypeCode: targetAbs?.code || "P",
      absenceTypeName: targetAbs?.name || "Nghỉ phép",
      fromDate: leaveFromDate,
      toDate: leaveToDate,
      session: leaveSession,
      daysCount,
      isPaidLeave: leaveIsPaid,
      reason: leaveReason.trim() || (isSubmittedByEmployee ? "Đơn xin nghỉ phép" : "Nghỉ theo kế hoạch"),
      status: initialStatus,
    };

    // Đồng bộ sang backend API trước khi xác nhận lưu trên giao diện
    setIsSubmittingLeave(true);
    try {
      const res = await fetch("/api/cham-cong/don-nghi-phep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: newRecordId,
          employee_id: targetEmp.id,
          employee_code: targetEmp.employee_code || "NV",
          employee_name: targetEmp.full_name,
          department: targetEmp.department || "Văn phòng",
          from_date: leaveFromDate,
          to_date: leaveToDate,
          leave_type: targetAbs?.code || "P",
          leave_type_name: targetAbs?.name || "Nghỉ phép",
          session: leaveSession,
          days_count: daysCount,
          is_paid_leave: leaveIsPaid,
          status: apiStatus,
          reason: leaveReason.trim() || (isSubmittedByEmployee ? "Đơn xin nghỉ phép" : "Nghỉ theo kế hoạch"),
        }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || errJson?.message || "Lỗi khi lưu đơn lên máy chủ", "error");
        return;
      }

      const json = await res.json().catch(() => null);
      const syncedRecord: ErpAbsenceRecord = json?.leave?.id
        ? { ...newRecord, id: json.leave.id, status: normalizeAbsenceStatus(json.leave.status) }
        : newRecord;

      const nextRecords = editingRecordId
        ? absenceRecords.map((r) => (r.id === editingRecordId ? syncedRecord : r))
        : [syncedRecord, ...absenceRecords];
      setAbsenceRecords(nextRecords);
      try {
        localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
      } catch {}

      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (e) {
      console.error("Lỗi khi gửi đơn xin nghỉ:", e);
      showToast("Lỗi kết nối khi gửi đơn xin nghỉ", "error");
      return;
    } finally {
      setIsSubmittingLeave(false);
    }

    setLeaveReason("");
    setIsLeaveDrawerOpen(false);
    setActiveAbsenceItemId(null);
    if (isSubmittedByEmployee) {
      showToast(`Đã gửi đơn xin nghỉ (${leaveFromDate} đến ${leaveToDate}) thành công! Đơn đang ở trạng thái Chờ duyệt.`);
    } else {
      showToast(`Đã duyệt & chấm công vắng [${leaveIsPaid ? "Hưởng 100% lương" : "Không lương"}] cho ${targetEmp.full_name}! Dữ liệu đã tự động cập nhật sang Báo cáo.`);
    }
  };

  // Duyệt đơn xin nghỉ của nhân viên (Chỉ Admin)
  const handleApproveAbsenceRecord = async (recordId: string) => {
    const rec = absenceRecords.find((r) => r.id === recordId);
    if (rec && (isDateLocked(rec.fromDate) || isDateLocked(rec.toDate))) {
      showToast(
        `Ngày/kỳ công của đơn (${rec.fromDate}) đã được CHỐT & KHÓA. Không thể duyệt đơn trong khoảng đã khóa.`,
        "error"
      );
      return;
    }

    const prevRecords = [...absenceRecords];
    const nextRecords = absenceRecords.map((r) =>
      r.id === recordId ? { ...r, status: "Đã duyệt" as const } : r
    );
    setAbsenceRecords(nextRecords);

    try {
      const res = await fetch("/api/cham-cong/don-nghi-phep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_status",
          id: recordId,
          status: "approved",
        }),
      });
      if (res.ok) {
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
        } catch {}
        showToast(`Đã duyệt đơn xin nghỉ của ${rec?.employeeName || "nhân viên"}! Đã tự động cập nhật vào Báo cáo.`);
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        setAbsenceRecords(prevRecords);
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Không thể duyệt đơn trên máy chủ", "error");
      }
    } catch (e) {
      setAbsenceRecords(prevRecords);
      console.error("Lỗi khi duyệt đơn:", e);
      showToast("Lỗi kết nối khi gửi yêu cầu duyệt", "error");
    }
  };

  // Từ chối đơn xin nghỉ (Chỉ Admin)
  const handleRejectAbsenceRecord = async (recordId: string) => {
    const rec = absenceRecords.find((r) => r.id === recordId);
    if (rec && (isDateLocked(rec.fromDate) || isDateLocked(rec.toDate))) {
      showToast(
        `Ngày/kỳ công của đơn (${rec.fromDate}) đã được CHỐT & KHÓA. Không thể thao tác trên khoảng đã khóa.`,
        "error"
      );
      return;
    }

    const prevRecords = [...absenceRecords];
    const nextRecords = absenceRecords.map((r) =>
      r.id === recordId ? { ...r, status: "Từ chối" as const } : r
    );
    setAbsenceRecords(nextRecords);

    try {
      const res = await fetch("/api/cham-cong/don-nghi-phep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_status",
          id: recordId,
          status: "rejected",
        }),
      });
      if (res.ok) {
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
        } catch {}
        showToast(`Đã từ chối đơn xin nghỉ của ${rec?.employeeName || "nhân viên"}.`);
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        setAbsenceRecords(prevRecords);
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Không thể cập nhật từ chối đơn trên máy chủ", "error");
      }
    } catch (e) {
      setAbsenceRecords(prevRecords);
      console.error("Lỗi khi từ chối đơn:", e);
      showToast("Lỗi kết nối khi gửi yêu cầu từ chối", "error");
    }
  };

  // Quản lý duyệt ngày nhân viên không chấm công
  const handleApproveUnpunchedDay = async (
    item: {
      employeeId: string;
      employeeCode: string;
      employeeName: string;
      department: string;
      date: string;
      employeeReason?: string;
      reason?: string;
    },
    absenceCode: "P" | "RO" | "Ro" | "CT" | "OM",
    isPaid: boolean
  ) => {
    if (isDateLocked(item.date)) {
      showToast(
        `Ngày/kỳ công ${item.date} đã được CHỐT & KHÓA. Không thể duyệt bù công trong ngày đã khóa.`,
        "error"
      );
      return;
    }

    const targetAbs = absenceTypes.find((a) => a.code === absenceCode) || absenceTypes[0];
    const userReason = item.employeeReason || (item.reason && !item.reason.includes("Hệ thống phát hiện tự động") ? item.reason : "");
    const finalReason = userReason
      ? userReason
      : `Duyệt bù chấm công vắng ngày ${item.date} (Không quẹt thẻ)`;

    const newRecord: ErpAbsenceRecord = {
      id: `abs-rec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      employeeId: item.employeeId,
      employeeCode: item.employeeCode,
      employeeName: item.employeeName,
      department: item.department || "Văn phòng",
      absenceTypeCode: targetAbs?.code || absenceCode,
      absenceTypeName: targetAbs?.name || (isPaid ? "Nghỉ phép" : "Nghỉ không lương"),
      fromDate: item.date,
      toDate: item.date,
      session: "Cả ngày",
      daysCount: 1.0,
      isPaidLeave: isPaid,
      reason: finalReason,
      status: "Đã duyệt",
    };

    const nextRecords = [newRecord, ...absenceRecords];
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    try {
      const res = await fetch("/api/cham-cong/don-nghi-phep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: item.employeeId,
          employee_code: item.employeeCode,
          employee_name: item.employeeName,
          department: item.department || "Văn phòng",
          from_date: item.date,
          to_date: item.date,
          leave_type: newRecord.absenceTypeCode,
          leave_type_name: newRecord.absenceTypeName,
          session: "Cả ngày",
          days_count: 1.0,
          is_paid_leave: isPaid,
          status: "approved",
          reason: newRecord.reason,
        }),
      });
      if (res.ok && onRefreshData) {
        await onRefreshData();
      }
    } catch (e) {
      console.error("Lỗi khi duyệt vắng:", e);
    }

    showToast(
      `Đã duyệt [${newRecord.absenceTypeName} - ${isPaid ? "Có lương (1 công)" : "Không lương"}] ngày ${item.date} cho ${item.employeeName}!`
    );
  };

  const handleDeleteAbsenceRecord = async (recordId: string) => {
    const rec = absenceRecords.find((r) => r.id === recordId);
    const recMonthKey = rec?.fromDate ? rec.fromDate.substring(0, 7) : currentAttendanceMonthKey;
    if (lockedAttendancePeriods.includes(recMonthKey)) {
      showToast(
        `Kỳ công tháng ${recMonthKey.split("-")[1]}/${recMonthKey.split("-")[0]} đã được CHỐT & KHÓA. Không thể xóa đơn trong kỳ đã khóa.`,
        "error"
      );
      return;
    }

    const prevRecords = [...absenceRecords];
    const nextRecords = absenceRecords.filter((r) => r.id !== recordId);
    setAbsenceRecords(nextRecords);

    try {
      const res = await fetch(`/api/cham-cong/don-nghi-phep?id=${recordId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
        } catch {}
        showToast("Đã xóa bản ghi chấm công vắng và cập nhật lại bảng tổng hợp công");
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        setAbsenceRecords(prevRecords);
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Không thể xóa đơn trên máy chủ", "error");
      }
    } catch (e) {
      setAbsenceRecords(prevRecords);
      console.error("Lỗi khi xóa đơn vắng:", e);
      showToast("Lỗi kết nối khi xóa đơn nghỉ", "error");
    }
  };

  // Đồng hồ chạy thời gian thực
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Bộ lọc chung cho Dữ liệu vào/ra & Báo cáo (luôn chuẩn múi giờ VN +07:00)
  const [selectedMonth, setSelectedMonth] = useState(() => getVnMonthString());
  const [selectedDeptFilter, setSelectedDeptFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type?: "success" | "error" } | null>(null);

  // =========================================================================
  // STATE CHO TAB "TỔNG HỢP BÁO CÁO" (media_1790770109033.png)
  // =========================================================================
  const [reportExportExcel, setReportExportExcel] = useState<boolean>(false);
  const [reportGroupByDept, setReportGroupByDept] = useState<boolean>(true);
  const [reportSubTab, setReportSubTab] = useState<"gio-nguon" | "gio-chia-2-cot" | "chi-tiet-2-cot" | "chi-tiet-4-cot">("chi-tiet-2-cot");
  const [reportFilterAction, setReportFilterAction] = useState<string>(isAdmin ? "summary" : "detail");
  const [selectedReportRowId, setSelectedReportRowId] = useState<string | null>(null);

  const handleMonthChange = (m: number) => {
    setReportMonth(m);
    const mStr = String(m).padStart(2, "0");
    const lastDay = new Date(reportYear, m, 0).getDate();
    const from = `${reportYear}-${mStr}-01`;
    const to = `${reportYear}-${mStr}-${String(lastDay).padStart(2, "0")}`;
    setReportFromDate(from);
    setReportToDate(to);
    setRawFromDate(from);
    setRawToDate(to);
  };

  const handleYearChange = (y: number) => {
    setReportYear(y);
    const mStr = String(reportMonth).padStart(2, "0");
    const lastDay = new Date(y, reportMonth, 0).getDate();
    const from = `${y}-${mStr}-01`;
    const to = `${y}-${mStr}-${String(lastDay).padStart(2, "0")}`;
    setReportFromDate(from);
    setReportToDate(to);
    setRawFromDate(from);
    setRawToDate(to);
  };

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const refreshShiftConfigFromServer = async (): Promise<boolean> => {
    try {
      const r = await fetch("/api/cham-cong/ca-lam-viec", { cache: "no-store" });
      const d = await r.json();
      if (d?.success) {
        const nextShifts: ErpShift[] =
          Array.isArray(d.shifts) && d.shifts.length > 0 ? d.shifts : shiftsRef.current || [];
        if (Array.isArray(d.shifts) && d.shifts.length > 0) {
          setShifts(d.shifts);
          shiftsRef.current = d.shifts;
          try {
            localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(d.shifts));
          } catch {}
        }
        if (Array.isArray(d.schedules) && d.schedules.length > 0) {
          const cleanedSchedules = sanitizeSchedulesWithShifts(d.schedules, nextShifts);
          setSchedules(cleanedSchedules);
          schedulesRef.current = cleanedSchedules;
          try {
            localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(cleanedSchedules));
          } catch {}
        }
        if (Array.isArray(d.assignments) && d.assignments.length > 0) {
          setAssignments(d.assignments);
          assignmentsRef.current = d.assignments;
          try {
            localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(d.assignments));
          } catch {}
        }
        if (Array.isArray(d.supplementalShifts)) {
          setSupplementalShifts(d.supplementalShifts);
          supplementalShiftsRef.current = d.supplementalShifts;
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  const persistShiftConfigToServer = async (payload: {
    shifts?: ErpShift[];
    schedules?: ErpSchedule[];
    assignments?: ErpScheduleAssignment[];
  }): Promise<boolean> => {
    try {
      const res = await fetch("/api/cham-cong/ca-lam-viec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || json.success === false) {
        showToast(
          json.error || json.message || "Không thể lưu cấu hình ca/lịch trình lên SQL Server.",
          "error"
        );
        return false;
      }
      return true;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Lỗi kết nối khi lưu cấu hình ca/lịch trình.",
        "error"
      );
      return false;
    }
  };

  const enterReportTab = () => {
    setActiveTab("tong-hop-bao-cao");
    if (isAdmin && !hasManualEmpSelectionRef.current) {
      setTreeSelectedEmpId(null);
      if (!isManualReportViewModeRef.current) {
        setReportFilterAction("summary");
      }
    } else if (isAdmin && !treeSelectedEmpId && !isManualReportViewModeRef.current) {
      setReportFilterAction("summary");
    }
  };

  // Mở một tab từ Ribbon
  const handleOpenTab = (tab: AttendanceTabType) => {
    if (!isAdmin && (tab === "khai-bao-ca" || tab === "khai-bao-lich-trinh" || tab === "sap-xep-lich-trinh" || tab === "khai-bao-nghi-vang")) {
      return;
    }
    if (!openTabs.includes(tab)) {
      setOpenTabs([...openTabs, tab]);
    }
    if (tab === "tong-hop-bao-cao") {
      enterReportTab();
      return;
    }
    setActiveTab(tab);
    if (tab === "du-lieu-vao-ra" && !treeSelectedEmpId && validEmployees.length > 0) {
      const targetEmp = (treeSelectedDept ? validEmployees.find((e) => (e.department || "").trim().toLowerCase() === treeSelectedDept.trim().toLowerCase()) : null) || validEmployees[0];
      if (targetEmp) {
        handleSelectTreeEmployee(targetEmp, true);
      }
    }
  };

  // Đóng một tab
  const handleCloseTab = (tab: AttendanceTabType, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextTabs = openTabs.filter((t) => t !== tab);
    if (nextTabs.length === 0) {
      nextTabs.push(viewScope === "system" ? "khai-bao-ca" : "du-lieu-vao-ra");
    }
    setOpenTabs(nextTabs);
    if (activeTab === tab) {
      setActiveTab(nextTabs[nextTabs.length - 1]);
    }
  };

  // Danh sách phòng ban
  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => {
      if (e.department && e.role !== "SUPER_ADMIN") set.add(e.department);
    });
    return Array.from(set);
  }, [employees]);

  // Nguồn punch logs phục vụ ghép cặp & ca qua đêm (không cắt mất lượt Vào/Ra khi lọc rawStatusFilter, không drops lượt giữa ca đa lượt)
  const scopedPunchesForPairing = useMemo(() => {
    const extendedFrom = rawFromDate ? shiftVnDateString(rawFromDate, -1) : "";
    const extendedTo = rawToDate ? shiftVnDateString(rawToDate, 1) : "";

    return rawPunchLogs
      .map((log) => {
        const emp = validEmployees.find((ve) =>
          doesEmployeeMatchPunch(
            { id: ve.id, employee_code: ve.employee_code, attendance_code: ve.attendance_code, username: ve.username },
            { employee_id: log.employeeId, employee_code: log.employeeCode, employee_name: log.employeeName }
          )
        );
        if (emp) {
          return {
            ...log,
            employeeId: emp.id,
            employeeName: emp.full_name || log.employeeName,
            employeeCode: emp.employee_code || log.employeeCode,
            department: emp.department || log.department,
          };
        }
        return log;
      })
      .filter((log) => {
        const isLegacy =
          (log.employeeName || "").toLowerCase().includes("nguyễn văn a") ||
          (log.employeeName || "").toLowerCase().includes("trần thị b") ||
          (log.employeeName || "").toLowerCase().includes("lê văn c");
        if (isLegacy) return false;

        const matchEmp = validEmployees.some((ve) =>
          doesEmployeeMatchPunch(
            { id: ve.id, employee_code: ve.employee_code, attendance_code: ve.attendance_code, username: ve.username },
            { employee_id: log.employeeId, employee_code: log.employeeCode, employee_name: log.employeeName }
          )
        );
        if (!matchEmp) return false;

        if (extendedFrom && log.date < extendedFrom) return false;
        if (extendedTo && log.date > extendedTo) return false;
        if (rawDeptFilter !== "all" && log.department !== rawDeptFilter) return false;
        if (rawDeviceFilter !== "all" && log.device !== rawDeviceFilter) return false;

        if (!isAdmin && user) {
          const isOwn = doesEmployeeMatchPunch(
            { id: user.id, employee_code: user.employee_code, username: user.username },
            { employee_id: log.employeeId, employee_code: log.employeeCode, employee_name: log.employeeName }
          );
          if (!isOwn) return false;
        }

        const currentTargetEmp = activeTab === "du-lieu-vao-ra" ? rawLogSelectedEmp : treeSelectedEmp;
        if (currentTargetEmp) {
          return doesEmployeeMatchPunch(
            {
              id: currentTargetEmp.id,
              employee_code: currentTargetEmp.employee_code,
              attendance_code: currentTargetEmp.attendance_code,
              username: currentTargetEmp.username,
            },
            { employee_id: log.employeeId, employee_code: log.employeeCode, employee_name: log.employeeName }
          );
        }
        if (activeTab !== "du-lieu-vao-ra" && treeSelectedDept && rawDeptFilter === "all") {
          if ((log.department || "").trim().toLowerCase() !== treeSelectedDept.trim().toLowerCase()) return false;
        }

        return true;
      })
      .sort((a, b) => {
        const dateCmp = a.date.localeCompare(b.date);
        if (dateCmp !== 0) return dateCmp;
        return a.time.localeCompare(b.time);
      });
  }, [rawPunchLogs, rawFromDate, rawToDate, rawDeptFilter, rawDeviceFilter, treeSelectedEmp, treeSelectedDept, isAdmin, user, activeTab, rawLogSelectedEmp, validEmployees]);

  // Danh sách dòng quẹt thẻ thô (Raw Logs) hiển thị ở chế độ xem thô / xuất Excel thô
  const filteredRawLogs = useMemo(() => {
    return scopedPunchesForPairing.filter((log) => {
      if (rawFromDate && log.date < rawFromDate) return false;
      if (rawToDate && log.date > rawToDate) return false;
      if (rawStatusFilter !== "all" && log.machineStatus !== rawStatusFilter) return false;
      if (rawSearchQuery.trim()) {
        const q = rawSearchQuery.toLowerCase();
        const matchCode = (log.employeeCode || "").toLowerCase().includes(q);
        const matchName = (log.employeeName || "").toLowerCase().includes(q);
        const matchDept = (log.department || "").toLowerCase().includes(q);
        const matchDevice = (log.device || "").toLowerCase().includes(q);
        const matchDate = (log.date || "").toLowerCase().includes(q);
        if (!matchCode && !matchName && !matchDept && !matchDevice && !matchDate) return false;
      }
      return true;
    });
  }, [scopedPunchesForPairing, rawFromDate, rawToDate, rawStatusFilter, rawSearchQuery]);

  // Kiểm tra đang ở chế độ xem một nhân sự cụ thể (tab Dữ liệu vào/ra luôn xem từng người, hoặc chọn từ cây, hoặc tài khoản cá nhân)
  const isSingleEmployee = Boolean(activeTab === "du-lieu-vao-ra" || treeSelectedEmp || (!isAdmin && user));

  // Kiểu bản ghi gom theo ngày
  type DailyRowType = {
    id: string;
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department: string;
    date: string;
    dayOfWeek: string;
    dateDisplay: string;
    inTime?: string;
    outTime?: string;
    durationText: string;
    durationMinutes: number;
    standardMinutes: number;
    standardHoursText: string;
    workCoefficient?: number;
    workDay?: number;
    otMinutes: number;
    otHoursText: string;
    lateMinutes: number;
    earlyMinutes: number;
    isOverLimit12h: boolean;
    shiftCode: string;
    shiftName: string;
    scheduledShiftCode: string;
    scheduledShiftName: string;
    scheduledTimeRange: string;
    actualShiftCode: string;
    actualShiftName: string;
    actualTimeRange: string;
    isShiftMismatch: boolean;
    isUnscheduledOt: boolean;
    isNightWork: boolean;
    shiftNote?: string;
    device: string;
    ipAddress?: string;
    shiftStatusKey?: "chua_vao_ca" | "da_vao_ca" | "da_ket_thuc_ca" | "gio_lam_them" | "nghi_tuan" | "nghi_phep" | "cong_tac" | "che_do" | "khong_luong" | "vang" | "quen_quet_ra" | "quen_quet_vao" | "thieu_gio";
    shiftStatusLabel?: string;
    shiftStatusSubLabel?: string;
    missedMorningStartStr?: string;
    statusBadge: {
      label: string;
      variant: "valid" | "warning" | "error" | "empty";
      subLabel?: string;
    };
    legalWarning?: string;
    inLog?: ErpRawPunchLog;
    outLog?: ErpRawPunchLog;
    autoLeaveOutTime?: string;
    pairs?: Array<{ inTime: string; outTime?: string | null }>;
    allPunches: ErpRawPunchLog[];
    absenceRecord?: ErpAbsenceRecord;
    isAbsence?: boolean;
    absenceTypeCode?: string;
    absenceTypeName?: string;
    isPaidAbsence?: boolean;
    isUnexcusedAbsence?: boolean;
    isDayOff?: boolean;
    unpaidDaysInMonth?: number;
    isOver14DaysUnpaid?: boolean;
    consecutiveAbsentCount?: number;
    isConsecutive5DaysAbsent?: boolean;
  };

  // Danh sách dòng quẹt thẻ gom theo ngày (Dùng unified engine hỗ trợ 3 chế độ ghép cặp, ca qua đêm, nghỉ nửa ngày & ngày lễ)
  const groupedDailyPunchRecords = useMemo(() => {
    const dayNames = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    type WrappedPunch = {
      id: string;
      employee_id?: string | null;
      employee_code?: string | null;
      employee_name?: string | null;
      date: string;
      time: string;
      machine_status?: string | null;
      orig: ErpRawPunchLog;
    };

    const buildShiftRuleConfig = (sObj?: ErpShift): ShiftRuleConfig => ({
      code: sObj?.code || "HC",
      name: sObj?.name || "Hành chính",
      pairingMode: (sObj?.pairingMode as PairingMode) || "Vào đầu - Ra cuối",
      firstHalfStart: sObj?.firstHalfStart || "08:00:00",
      firstHalfEnd: sObj?.firstHalfEnd || "12:00:00",
      secondHalfStart: sObj?.secondHalfStart || "13:00:00",
      secondHalfEnd: sObj?.secondHalfEnd || "17:00:00",
      otStartTimeBeforeShift: sObj?.otStartTimeBeforeShift || sObj?.firstHalfStart || "08:00:00",
      otStartTimeAfterShift: sObj?.otStartTimeAfterShift || sObj?.secondHalfEnd || "17:00:00",
      allowLateMinutes: sObj?.allowLateMinutes ?? 5,
      allowEarlyMinutes: sObj?.allowEarlyMinutes ?? 5,
      breakTotalMinutes: sObj?.breakTotalMinutes ?? 60,
      minOtBeforeShift: sObj?.minOtBeforeShift ?? 60,
      minOtAfterShift: sObj?.minOtAfterShift ?? 30,
      workHours: sObj?.workHours ?? 8.0,
      workCoefficient: sObj?.workCoefficient ?? 1.0,
      singlePunchCounted: sObj?.singlePunchCounted ?? false,
      attendanceUnitMinutes: sObj?.attendanceUnitMinutes ?? 1,
      otUnitMinutes: sObj?.otUnitMinutes ?? 1,
      addBreakToWorkTime: sObj?.addBreakToWorkTime ?? false,
      allowOutNoDeduction: sObj?.allowOutNoDeduction ?? false,
    });

    const checkIsHoliday = (dateStr: string) =>
      companyHolidays.some((h) => h.date === dateStr) || isDefaultVnHoliday(dateStr);

    const processPunchesForDay = (
      punches: ErpRawPunchLog[],
      fallbackEmp: { id?: string | null; employee_code?: string | null; attendance_code?: string | null; full_name?: string | null; department?: string | null },
      dateStr: string,
      pairedOverride?: {
        inLog?: ErpRawPunchLog;
        outLog?: ErpRawPunchLog;
        missedMorningOutLog?: ErpRawPunchLog;
        missedAfternoonOutLog?: ErpRawPunchLog;
        missedMiddayOut?: boolean;
        pairs?: Array<{ inTime: string; outTime?: string | null }>;
        isNightCrossDay?: boolean;
        hasMissingIn?: boolean;
      }
    ): DailyRowType => {
      const parts = dateStr.split("-").map(Number);
      const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
      const dayOfWeek = dayNames[dObj.getDay()] || "";
      const dateDisplay = `${String(parts[2]).padStart(2, "0")}/${String(parts[1]).padStart(2, "0")}/${parts[0]}`;

      // Đối soát đơn vắng/nghỉ (CHỈ đơn ĐÃ DUYỆT mới tính công; Chờ duyệt hiển thị riêng không cộng công)
      const matchingAbsence = absenceRecords.find((ar) => {
        if (ar.status === "Từ chối") return false;
        const matchEmp = doesEmployeeMatchPunch(
          { id: fallbackEmp.id, employee_code: fallbackEmp.employee_code, attendance_code: fallbackEmp.attendance_code },
          { employee_id: ar.employeeId, employee_code: ar.employeeCode }
        );
        return matchEmp && ar.fromDate <= dateStr && dateStr <= ar.toDate;
      });
      const approvedAbsence = matchingAbsence && matchingAbsence.status === "Đã duyệt" ? matchingAbsence : undefined;
      const approvedLeaveArg = approvedAbsence
        ? {
            workWeight: approvedAbsence.session === "Buổi sáng" || approvedAbsence.session === "Buổi chiều" ? 0.5 : 1.0,
            isPaidLeave: approvedAbsence.isPaidLeave !== false && approvedAbsence.absenceTypeCode !== "RO" && approvedAbsence.absenceTypeCode !== "R0" && approvedAbsence.absenceTypeCode !== "KL",
            session: approvedAbsence.session || "Cả ngày",
          }
        : null;

      // Fallback tổng hợp từ SQL attendanceRecords nếu chưa có log chi tiết
      let effectivePunches = punches;
      if ((!effectivePunches || effectivePunches.length === 0) && !pairedOverride?.inLog && !pairedOverride?.outLog) {
        const matchingAtt = attendanceRecords.find(
          (r) =>
            doesEmployeeMatchPunch(
              { id: fallbackEmp.id, employee_code: fallbackEmp.employee_code, attendance_code: fallbackEmp.attendance_code },
              { employee_id: r.employee_id, employee_code: r.employee_code }
            ) && r.date === dateStr
        );
        if (matchingAtt && (matchingAtt.check_in_time || matchingAtt.check_out_time)) {
          const synth: ErpRawPunchLog[] = [];
          if (matchingAtt.check_in_time) {
            synth.push({
              id: `synth_in_${matchingAtt.id || dateStr}`,
              employeeId: fallbackEmp.id || "",
              employeeCode: fallbackEmp.employee_code || "NV",
              employeeName: fallbackEmp.full_name || "Nhân viên",
              department: fallbackEmp.department || "Phòng Kỹ Thuật",
              date: dateStr,
              time: matchingAtt.check_in_time,
              device: "QR Chấm Công",
              machineStatus: "Vào",
              verifyType: "Mã QR Động",
              source: "machine",
            });
          }
          if (matchingAtt.check_out_time) {
            synth.push({
              id: `synth_out_${matchingAtt.id || dateStr}`,
              employeeId: fallbackEmp.id || "",
              employeeCode: fallbackEmp.employee_code || "NV",
              employeeName: fallbackEmp.full_name || "Nhân viên",
              department: fallbackEmp.department || "Phòng Kỹ Thuật",
              date: dateStr,
              time: matchingAtt.check_out_time,
              device: "QR Chấm Công",
              machineStatus: "Ra",
              verifyType: "Mã QR Động",
              source: "machine",
            });
          }
          effectivePunches = synth;
        }
      }

      const sorted = [...effectivePunches].sort((a, b) => a.time.localeCompare(b.time));
      let inLog = pairedOverride?.inLog;
      let outLog = pairedOverride?.outLog;
      let localMissedMorningOutLog = pairedOverride?.missedMorningOutLog;
      let localMissedAfternoonOutLog = pairedOverride?.missedAfternoonOutLog;
      let localMissedMiddayOut = Boolean(pairedOverride?.missedMiddayOut);
      let localPairs = pairedOverride?.pairs;
      if (!inLog && !outLog && sorted.length > 0) {
        const baseShiftForDay = getEmployeeShiftForDate(
          fallbackEmp.id || sorted[0].employeeId || "",
          dObj,
          null,
          null,
          fallbackEmp.employee_code || sorted[0].employeeCode,
          approvedLeaveArg
        );
        const dayShiftObj = baseShiftForDay.scheduledShiftObj || baseShiftForDay.shiftObj;
        const dayRuleShift = buildShiftRuleConfig(dayShiftObj);
        const fallbackPaired = pairPunchesForDay(
          sorted.map((s) => ({
            id: s.id,
            employee_id: s.employeeId,
            employee_code: s.employeeCode,
            date: s.date,
            time: s.time,
            machine_status: s.machineStatus,
            orig: s,
          })),
          [],
          {
            pairingMode: dayRuleShift.pairingMode || "Vào đầu - Ra cuối",
            shift: dayRuleShift,
            approvedLeaveSession: approvedAbsence?.session,
          }
        );
        inLog = fallbackPaired.effectiveIn?.orig;
        outLog = fallbackPaired.effectiveOut?.orig;
        localMissedMorningOutLog = fallbackPaired.missedMorningOutLog?.orig;
        localMissedAfternoonOutLog = fallbackPaired.missedAfternoonOutLog?.orig;
        localMissedMiddayOut = Boolean(fallbackPaired.missedMiddayOut);
        localPairs = [
          ...(fallbackPaired.missedMorningOutLog
            ? [{ inTime: "", outTime: fallbackPaired.missedMorningOutLog.time }]
            : []),
          ...fallbackPaired.pairs.map((pr) => ({
            inTime: pr.inLog.time,
            outTime: pr.outLog?.time,
          })),
          ...(fallbackPaired.missedAfternoonOutLog
            ? [{ inTime: "", outTime: fallbackPaired.missedAfternoonOutLog.time }]
            : []),
        ];
      }

      const first = sorted[0] || inLog || outLog || localMissedMorningOutLog || localMissedAfternoonOutLog;
      const inTime = inLog?.time;
      const outTime = outLog?.time;
      const missedMorningOutTime = localMissedMorningOutLog ? localMissedMorningOutLog.time.slice(0, 5) : null;
      const missedAfternoonOutTime = localMissedAfternoonOutLog ? localMissedAfternoonOutLog.time.slice(0, 5) : null;
      const morningOutForMissedAfternoonStr = missedAfternoonOutTime ? (localPairs?.[0]?.outTime?.slice(0, 5) || "") : "";
      const afternoonInStr = localMissedMiddayOut ? (localPairs?.[1]?.inTime?.slice(0, 5) || "") : "";
      const hasAnyPunch = Boolean(inTime || outTime || missedMorningOutTime || missedAfternoonOutTime);
      const hasOpenExtraPair = Boolean(
        localPairs &&
          localPairs.length > 1 &&
          localPairs[localPairs.length - 1].inTime &&
          !localPairs[localPairs.length - 1].outTime
      );
      const openExtraInTime = hasOpenExtraPair ? (localPairs?.[localPairs.length - 1]?.inTime || null) : null;

      const shiftRes = getEmployeeShiftForDate(
        fallbackEmp.id || first?.employeeId || "",
        dObj,
        inTime,
        outTime,
        fallbackEmp.employee_code || first?.employeeCode,
        approvedLeaveArg,
        missedMorningOutTime,
        openExtraInTime
      );
      const scheduledShiftCode = shiftRes.scheduledShiftCode || "HC";
      const scheduledShiftObj = shiftRes.scheduledShiftObj || shiftRes.shiftObj;
      const scheduledShiftName = scheduledShiftObj?.name || "Hành chính";
      const scheduledTimeRange =
        scheduledShiftObj?.firstHalfStart && scheduledShiftObj?.secondHalfEnd
          ? `${scheduledShiftObj.firstHalfStart.slice(0, 5)} - ${scheduledShiftObj.secondHalfEnd.slice(0, 5)}`
          : "08:00 - 17:00";

      const actualShiftCode = shiftRes.shiftCode || scheduledShiftCode;
      const actualShiftObj = shiftRes.shiftObj || scheduledShiftObj;
      const actualShiftName = actualShiftObj?.name || scheduledShiftName;
      const actualTimeRange =
        actualShiftObj?.firstHalfStart && actualShiftObj?.secondHalfEnd
          ? `${actualShiftObj.firstHalfStart.slice(0, 5)} - ${actualShiftObj.secondHalfEnd.slice(0, 5)}`
          : scheduledTimeRange;

      const isSunday = dObj.getDay() === 0;
      const isHoliday = checkIsHoliday(dateStr);
      const isSupplementalShift = Boolean(shiftRes.isSupplementalShift || scheduledShiftCode === "CBS");
      const isScheduledDayOff =
        !isHoliday &&
        !isSupplementalShift &&
        (scheduledShiftCode === "OFF" || shiftRes.isScheduledDayOff || isSunday);
      const ruleShift = buildShiftRuleConfig(actualShiftObj || scheduledShiftObj);

      const metrics = calculateUnifiedDayAttendance({
        inTime,
        outTime,
        pairs: localPairs,
        shift: ruleShift,
        isDayOff: isScheduledDayOff,
        isHoliday,
        missedMorningOutTime,
        missedAfternoonOutTime,
        missedMiddayOut: localMissedMiddayOut,
        approvedLeave: approvedLeaveArg,
      });

      const workCoeff = isHoliday
        ? Math.max(ruleShift.workCoefficient || 1.0, 3.0)
        : isScheduledDayOff
        ? Math.max(ruleShift.workCoefficient || 1.0, 2.0)
        : (ruleShift.workCoefficient || 1.0);

      // Trường hợp KHÔNG có quẹt thẻ nào trong ngày
      if (!hasAnyPunch) {
        const isPastOrToday = dateStr <= todayStr;
        let durationText = "-";
        let durationMinutes = 0;
        let standardMinutes = metrics.standardMinutes;
        let standardHoursText = "-";
        let device = "-";
        let isUnexcusedAbsence = false;
        let isDayOff = false;
        let isAbsence = false;
        let absenceTypeCode: string | undefined;
        let absenceTypeName: string | undefined;
        let isPaidAbsence: boolean | undefined;
        let shiftNote = "";
        let shiftStatusKey: DailyRowType["shiftStatusKey"] = "chua_vao_ca";
        let shiftStatusLabel = "Chưa vào ca";
        let shiftStatusSubLabel: string | undefined;
        let statusBadge: DailyRowType["statusBadge"] = { label: "-", variant: "empty" };

        if (matchingAbsence) {
          isAbsence = true;
          absenceTypeCode = matchingAbsence.absenceTypeCode;
          absenceTypeName = matchingAbsence.absenceTypeName;
          const isApproved = matchingAbsence.status === "Đã duyệt";
          isPaidAbsence = isApproved && Boolean(approvedLeaveArg?.isPaidLeave);
          const isFullDay = matchingAbsence.session !== "Buổi sáng" && matchingAbsence.session !== "Buổi chiều";
          const statusTagText = isApproved ? "Đã duyệt" : "Chờ duyệt (0 công)";

          if (!isApproved) {
            durationMinutes = 0;
            standardMinutes = 0;
            durationText = "0h";
            standardHoursText = `0h (${statusTagText})`;
            device = "Đơn đang chờ duyệt";
            statusBadge = {
              label: `${matchingAbsence.absenceTypeName || "Đơn nghỉ"} (${matchingAbsence.absenceTypeCode || "P"})`,
              variant: "warning",
              subLabel: statusTagText,
            };
            shiftNote = `Đơn ${matchingAbsence.absenceTypeName} đang Chờ duyệt (chưa tính vào công kỳ lương)`;
            shiftStatusKey = "nghi_phep";
            shiftStatusLabel = "Chờ duyệt đơn";
            shiftStatusSubLabel = statusTagText;
          } else if (matchingAbsence.absenceTypeCode === "CT") {
            durationMinutes = isFullDay ? 480 : 240;
            durationText = isFullDay ? "8h00" : "4h00";
            standardHoursText = isFullDay ? "8h00 (1.0 công)" : "4h00 (0.5 công)";
            device = "Lệnh điều động công tác";
            statusBadge = { label: "Công tác (CT)", variant: "valid", subLabel: `Hưởng 100% lương • ${statusTagText}` };
            shiftNote = `Công tác hưởng 100% lương (${matchingAbsence.reason || "Công tác"})`;
            shiftStatusKey = "cong_tac";
            shiftStatusLabel = "Công tác (CT)";
            shiftStatusSubLabel = statusTagText;
          } else if (matchingAbsence.absenceTypeCode === "OM" || matchingAbsence.absenceTypeCode === "CO" || matchingAbsence.absenceTypeCode === "TS") {
            durationText = "0h";
            standardHoursText = "0h (BHXH trả)";
            device = "Hồ sơ BHXH";
            statusBadge = { label: `${matchingAbsence.absenceTypeName} (${matchingAbsence.absenceTypeCode})`, variant: "warning", subLabel: "BHXH chi trả trợ cấp" };
            shiftNote = `Nghỉ chế độ ${matchingAbsence.absenceTypeName} do quỹ BHXH chi trả`;
            shiftStatusKey = "che_do";
            shiftStatusLabel = `${matchingAbsence.absenceTypeName} (${matchingAbsence.absenceTypeCode})`;
            shiftStatusSubLabel = "BHXH chi trả";
          } else if (!approvedLeaveArg?.isPaidLeave) {
            durationText = "0h";
            standardHoursText = "0h (Không lương)";
            device = "Đơn xin nghỉ không lương";
            statusBadge = { label: "Nghỉ không lương (KL)", variant: "error", subLabel: "Không hưởng lương" };
            shiftNote = matchingAbsence.reason || "Nghỉ việc riêng không hưởng lương (Đ.115 BLLĐ)";
            shiftStatusKey = "khong_luong";
            shiftStatusLabel = "Nghỉ không lương (KL)";
            shiftStatusSubLabel = "Không hưởng lương";
          } else {
            durationMinutes = isFullDay ? 480 : 240;
            durationText = isFullDay ? "8h00" : "4h00";
            standardHoursText = isFullDay ? "8h00 (1.0 công)" : "4h00 (0.5 công)";
            device = "Đơn xin nghỉ phép";
            statusBadge = { label: `${matchingAbsence.absenceTypeName || "Nghỉ phép"} (${matchingAbsence.absenceTypeCode || "P"})`, variant: "valid", subLabel: `Hưởng 100% lương • ${statusTagText}` };
            shiftNote = matchingAbsence.reason || "Nghỉ phép hưởng lương";
            shiftStatusKey = "nghi_phep";
            shiftStatusLabel = matchingAbsence.absenceTypeName || "Nghỉ phép (P)";
            shiftStatusSubLabel = `Hưởng 100% lương • ${statusTagText}`;
          }
        } else if (isHoliday && !isScheduledDayOff) {
          durationText = "8h00";
          durationMinutes = standardMinutes;
          standardHoursText = "8h00 (Nghỉ Lễ hưởng 100%)";
          device = "Nghỉ Lễ Luật Định";
          const holName = companyHolidays.find((h) => h.date === dateStr)?.name || "Ngày Lễ Quốc Gia";
          statusBadge = { label: `Nghỉ Lễ (${holName})`, variant: "valid", subLabel: "Hưởng nguyên lương (Đ.112 BLLĐ)" };
          shiftNote = `Nghỉ Lễ hưởng 100% lương (${holName})`;
          shiftStatusKey = "nghi_phep";
          shiftStatusLabel = "Nghỉ Lễ";
          shiftStatusSubLabel = holName;
        } else if (isScheduledDayOff) {
          isDayOff = true;
          standardHoursText = "0h (Nghỉ tuần)";
          statusBadge = { label: isSunday ? "Chủ Nhật (Nghỉ tuần)" : `Nghỉ tuần (${scheduledShiftCode})`, variant: "empty", subLabel: "Lịch nghỉ quy định" };
          shiftNote = "Ngày nghỉ tuần theo lịch phân công";
          shiftStatusKey = "nghi_tuan";
          shiftStatusLabel = "Nghỉ tuần";
          shiftStatusSubLabel = "Lịch nghỉ quy định";
        } else if (isPastOrToday) {
          isUnexcusedAbsence = true;
          durationText = "0h";
          standardHoursText = "0h (Vắng K)";
          device = "Chưa quẹt thẻ";
          statusBadge = { label: "Vắng không phép (K)", variant: "error", subLabel: `Ca ${scheduledShiftCode} [${scheduledTimeRange}]` };
          shiftNote = `Chưa quẹt thẻ và chưa có đơn xin nghỉ phép ca ${scheduledShiftCode}.`;
          shiftStatusKey = "vang";
          shiftStatusLabel = "Vắng";
          shiftStatusSubLabel = "Không chấm công cả ngày";
        } else {
          statusBadge = isSupplementalShift
            ? { label: `Ca bổ sung [${scheduledTimeRange}]`, variant: "valid", subLabel: "Chờ quẹt thẻ trong khung giờ" }
            : { label: `Lịch ca ${scheduledShiftCode}`, variant: "empty", subLabel: "Chưa tới ngày làm việc" };
          shiftNote = isSupplementalShift
            ? `Điều phối Ca bổ sung [${scheduledTimeRange}]`
            : `Ca phân công theo lịch [${scheduledTimeRange}]`;
        }

        return {
          id: `${(fallbackEmp.employee_code || fallbackEmp.id || "nv").toLowerCase()}_${dateStr}`,
          employeeId: fallbackEmp.id || "",
          employeeCode: fallbackEmp.employee_code || "",
          employeeName: fallbackEmp.full_name || "",
          department: fallbackEmp.department || "Phòng Kỹ Thuật",
          date: dateStr,
          dayOfWeek,
          dateDisplay,
          durationText,
          durationMinutes,
          standardMinutes,
          standardHoursText,
          workCoefficient: workCoeff,
          workDay: metrics.workDay,
          otMinutes: 0,
          otHoursText: "-",
          lateMinutes: 0,
          earlyMinutes: 0,
          isOverLimit12h: false,
          shiftCode: isScheduledDayOff ? "OFF" : scheduledShiftCode,
          shiftName: isScheduledDayOff ? "Nghỉ tuần" : scheduledShiftName,
          scheduledShiftCode: isScheduledDayOff ? "OFF" : scheduledShiftCode,
          scheduledShiftName: isScheduledDayOff ? "Nghỉ tuần" : scheduledShiftName,
          scheduledTimeRange: isScheduledDayOff ? "Nghỉ tuần" : scheduledTimeRange,
          actualShiftCode: isScheduledDayOff ? "OFF" : scheduledShiftCode,
          actualShiftName: isScheduledDayOff ? "Nghỉ tuần" : scheduledShiftName,
          actualTimeRange: isScheduledDayOff ? "Nghỉ tuần" : scheduledTimeRange,
          isShiftMismatch: false,
          isUnscheduledOt: false,
          isNightWork: false,
          shiftNote,
          device,
          shiftStatusKey,
          shiftStatusLabel,
          shiftStatusSubLabel,
          statusBadge,
          allPunches: [],
          absenceRecord: matchingAbsence,
          isAbsence,
          absenceTypeCode,
          absenceTypeName,
          isPaidAbsence,
          isUnexcusedAbsence,
          isDayOff,
        };
      }

      // Có dữ liệu quẹt thẻ trong ngày (hoặc mượn Ra ca đêm sáng D+1)
      let durationText = "-";
      let durationMinutes = 0;
      if (inTime && outTime) {
        const [hIn = 0, mIn = 0, sIn = 0] = inTime.split(":").map(Number);
        const [hOut = 0, mOut = 0, sOut = 0] = outTime.split(":").map(Number);
        let secDiff = hOut * 3600 + mOut * 60 + sOut - (hIn * 3600 + mIn * 60 + sIn);
        if (secDiff < 0) secDiff += 24 * 3600;
        const hours = Math.floor(secDiff / 3600);
        const minutes = Math.floor((secDiff % 3600) / 60);
        durationText = `${hours}h ${String(minutes).padStart(2, "0")}m`;
        durationMinutes = Math.round(secDiff / 60);
      }

      const standardMinutes = metrics.standardMinutes;
      const otMinutes = metrics.otMinutes;
      const stdH = Math.floor(standardMinutes / 60);
      const stdM = standardMinutes % 60;
      const standardHoursText =
        standardMinutes > 0
          ? `${stdH}h${stdM > 0 ? String(stdM).padStart(2, "0") + "m" : "00"}`
          : metrics.isUnscheduledOt
          ? "0h (Ngoài ca)"
          : "-";
      const otH = Math.floor(otMinutes / 60);
      const otM = otMinutes % 60;
      const otHoursText = otMinutes > 0 ? `${otH}h ${String(otM).padStart(2, "0")}m` : "-";
      const isOverLimit12h = durationMinutes > 720;
      const legalWarning = isOverLimit12h
        ? `Cảnh báo vi phạm Điều 107 Bộ luật Lao động 2019: Tổng giờ làm việc (${durationText}) vượt trần 12 giờ/ngày.`
        : "";

      const [inHour = 0] = (inTime || "08:00").split(":").map(Number);
      const [outHour = 0] = (outTime || "17:00").split(":").map(Number);
      const isOvernightOutPair = Boolean(inTime && outTime && outTime < inTime);
      const isNightShiftRule =
        ruleShift.code === "CD" ||
        ruleShift.code === "C3" ||
        Boolean(ruleShift.secondHalfEnd && ruleShift.firstHalfStart && ruleShift.secondHalfEnd <= ruleShift.firstHalfStart);
      const isNightWork =
        Boolean(pairedOverride?.isNightCrossDay) ||
        isOvernightOutPair ||
        isNightShiftRule ||
        inHour >= 22 ||
        inHour < 6 ||
        (Boolean(outTime) && (outHour <= 6 || outHour >= 22));
      const isSupplementalWindowValid =
        isSupplementalShift &&
        metrics.lateMinutes === 0 &&
        metrics.earlyMinutes === 0 &&
        (!inTime || isTimeWithinSupplementalWindow(inTime, actualShiftObj?.firstHalfStart, actualShiftObj?.secondHalfEnd)) &&
        (!outTime || isTimeWithinSupplementalWindow(outTime, actualShiftObj?.firstHalfStart, actualShiftObj?.secondHalfEnd));
      const isShiftMismatch = isSupplementalShift
        ? false
        : Boolean(shiftRes.mismatchError && shiftRes.mismatchError.type === "wrong_shift");

      const isHalfDayPaidLeave = Boolean(approvedAbsence && approvedLeaveArg?.isPaidLeave && approvedLeaveArg.workWeight === 0.5);
      const isAfternoonPaidLeave = Boolean(
        isHalfDayPaidLeave &&
          (approvedAbsence?.session === "Buổi chiều" || approvedAbsence?.session?.toLowerCase().includes("chiều"))
      );
      const isMorningPaidLeave = Boolean(
        isHalfDayPaidLeave &&
          !isAfternoonPaidLeave &&
          (approvedAbsence?.session === "Buổi sáng" || approvedAbsence?.session?.toLowerCase().includes("sáng"))
      );
      const autoHalfDayOutByLeave = Boolean(isAfternoonPaidLeave && inTime && !outTime && metrics.workDay >= 1.0);
      const autoHalfDayInByLeave = Boolean(isMorningPaidLeave && !inTime && outTime && metrics.workDay >= 1.0);
      const autoLeaveOutTime = autoHalfDayOutByLeave ? (ruleShift.firstHalfEnd || "11:30:00").slice(0, 5) : undefined;
      const singleSplitHalf = classifySinglePunchHalfOnSplitShift({
        inTime,
        outTime,
        shift: ruleShift,
        approvedLeaveSession: approvedLeaveArg?.isPaidLeave ? approvedLeaveArg.session : null,
      });

      const shiftStartHHmm = (ruleShift.firstHalfStart || "07:30").slice(0, 5);
      const middayOutHHmm = (
        ruleShift.firstHalfEnd && ruleShift.firstHalfEnd !== "00:00:00"
          ? ruleShift.firstHalfEnd
          : ruleShift.secondHalfEnd || "11:30"
      ).slice(0, 5);
      const afternoonInHHmm = (
        ruleShift.secondHalfStart && ruleShift.secondHalfStart !== "00:00:00"
          ? ruleShift.secondHalfStart
          : ruleShift.firstHalfStart || "13:00"
      ).slice(0, 5);
      const shiftEndHHmm = (ruleShift.secondHalfEnd || "17:00").slice(0, 5);
      const openExtraInHHmm = openExtraInTime ? openExtraInTime.slice(0, 5) : "";
      const openExtraInM = parseTimeStrToMinutes(openExtraInTime);
      const shiftEndMinsForOpen = parseTimeStrToMinutes(shiftEndHHmm);
      const isValidFutureEndForOpen = Boolean(
        openExtraInM !== null &&
          shiftEndMinsForOpen !== null &&
          (shiftEndMinsForOpen > openExtraInM || pairedOverride?.isNightCrossDay)
      );
      const missedMorningStartStr =
        missedMorningOutTime && inTime && outTime ? shiftStartHHmm : undefined;

      let shiftNote = "";
      if (isHoliday) {
        shiftNote = `Đi làm ngày Lễ (Hưởng hệ số x3 - 300% lương)`;
      } else if (isSupplementalWindowValid) {
        shiftNote = `Hợp lệ • Ca bổ sung [${actualTimeRange}]`;
      } else if (isSupplementalShift && (metrics.lateMinutes > 0 || metrics.earlyMinutes > 0)) {
        const parts: string[] = [];
        if (metrics.lateMinutes > 0) parts.push(`Đi muộn ${metrics.lateMinutes}p`);
        if (metrics.earlyMinutes > 0) parts.push(`Về sớm ${metrics.earlyMinutes}p`);
        shiftNote = `${parts.join(", ")} • Ca bổ sung [${actualTimeRange}]`;
      } else if (isScheduledDayOff) {
        shiftNote = "Tăng ca ngày nghỉ (Tự động x2 - Hưởng 200%)";
      } else if (metrics.isUnscheduledOt) {
        shiftNote = isNightWork
          ? `Tăng ca đêm ngoài ca ${scheduledShiftCode} [${scheduledTimeRange}]`
          : `Làm thêm ngoài ca ${scheduledShiftCode} [${scheduledTimeRange}]`;
      } else if (pairedOverride?.isNightCrossDay || isOvernightOutPair) {
        shiftNote =
          otMinutes > 0
            ? `Ca đêm qua 24h (${inTime?.slice(0, 5) || "--:--"} → ${outTime?.slice(0, 5) || "--:--"} +1d) • Tăng ca đêm ${otHoursText}`
            : `Ca đêm qua 24h (Giờ ra sáng hôm sau: ${outTime})`;
      } else if (missedMorningOutTime && inTime && outTime) {
        shiftNote = `Quên vào lúc ${shiftStartHHmm} (Ra trưa: ${missedMorningOutTime}) • Chiều: ${inTime.slice(0, 5)} → ${outTime.slice(0, 5)}`;
      } else if (missedAfternoonOutTime && inTime && outTime) {
        shiftNote = `Quên vào lúc ${afternoonInHHmm} (Sáng: ${inTime.slice(0, 5)} → ${morningOutForMissedAfternoonStr || "--:--"} • Ra về: ${missedAfternoonOutTime})`;
      } else if (localMissedMiddayOut && inTime && outTime) {
        shiftNote = `Quên ra lúc ${middayOutHHmm} (Sáng vào: ${inTime.slice(0, 5)} • Chiều: ${afternoonInStr || "--:--"} → ${outTime.slice(0, 5)})`;
      } else if (hasOpenExtraPair && inTime && outTime && dateStr < todayStr) {
        shiftNote = isValidFutureEndForOpen
          ? `Quên ra lúc ${shiftEndHHmm} (Sáng: ${inTime.slice(0, 5)} → ${outTime.slice(0, 5)} • Vào lượt ${localPairs?.length}: ${openExtraInHHmm})`
          : `Quên ra lượt ${localPairs?.length} (Lượt 1: ${inTime.slice(0, 5)} → ${outTime.slice(0, 5)} • Vào lượt ${localPairs?.length}: ${openExtraInHHmm})`;
      } else if (autoHalfDayOutByLeave) {
        const leaveSessLbl = formatLeaveSessionForShift(approvedAbsence?.session || "Buổi chiều", actualShiftObj || scheduledShiftObj).label;
        shiftNote = `Làm ${isNightWork ? "nửa ca đầu" : "buổi sáng"} (chốt mốc kết thúc nửa ca ${autoLeaveOutTime}) + ${approvedAbsence?.absenceTypeName || "Nghỉ phép"} (${leaveSessLbl})`;
      } else if (autoHalfDayInByLeave) {
        const leaveSessLbl = formatLeaveSessionForShift(approvedAbsence?.session || "Buổi sáng", actualShiftObj || scheduledShiftObj).label;
        shiftNote = `Làm ${isNightWork ? "nửa ca sau" : "buổi chiều"} (chốt mốc vào nửa ca ${afternoonInHHmm}) + ${approvedAbsence?.absenceTypeName || "Nghỉ phép"} (${leaveSessLbl})`;
      } else if (approvedAbsence && approvedAbsence.session !== "Cả ngày") {
        const leaveSessLbl = formatLeaveSessionForShift(approvedAbsence.session, actualShiftObj || scheduledShiftObj).label;
        shiftNote = `Làm nửa ngày + ${approvedAbsence.absenceTypeName} (${leaveSessLbl})`;
      } else if (isShiftMismatch) {
        shiftNote = `Lệch ca: Lịch ${scheduledShiftCode} [${scheduledTimeRange}], thực tế ${actualShiftCode} [${actualTimeRange}]`;
      } else if (localPairs && localPairs.length > 1) {
        shiftNote = `Chấm công ${localPairs.length} cặp: ${localPairs
          .map((pr, idx) => `Lượt ${idx + 1} (${pr.inTime.slice(0, 5)}-${pr.outTime ? pr.outTime.slice(0, 5) : "?"})`)
          .join(", ")}`;
      }

      let shiftStatusKey: DailyRowType["shiftStatusKey"];
      let shiftStatusLabel = "";
      let shiftStatusSubLabel = "";

      if (missedMorningOutTime && inTime && outTime) {
        shiftStatusKey = "quen_quet_vao";
        shiftStatusLabel = `Quên vào lúc ${shiftStartHHmm}`;
        shiftStatusSubLabel = `Ra trưa: ${missedMorningOutTime} • Chiều: ${inTime.slice(0, 5)}-${outTime.slice(0, 5)}`;
      } else if (missedAfternoonOutTime && inTime && outTime) {
        shiftStatusKey = "quen_quet_vao";
        shiftStatusLabel = `Quên vào lúc ${afternoonInHHmm}`;
        shiftStatusSubLabel = `Sáng: ${inTime.slice(0, 5)}-${morningOutForMissedAfternoonStr || "--:--"} • Ra về: ${missedAfternoonOutTime}`;
      } else if (localMissedMiddayOut && inTime && outTime) {
        shiftStatusKey = "quen_quet_ra";
        shiftStatusLabel = `Quên ra lúc ${middayOutHHmm}`;
        shiftStatusSubLabel = `Sáng: ${inTime.slice(0, 5)} • Chiều: ${afternoonInStr || "--:--"}-${outTime.slice(0, 5)}`;
      } else if (inTime && outTime) {
        if (hasOpenExtraPair) {
          if (dateStr < todayStr) {
            shiftStatusKey = "quen_quet_ra";
            shiftStatusLabel = isValidFutureEndForOpen
              ? `Quên ra lúc ${shiftEndHHmm}`
              : `Quên ra lượt ${localPairs?.length}`;
            shiftStatusSubLabel = `Vào lượt ${localPairs?.length}: ${openExtraInHHmm}`;
          } else {
            shiftStatusKey = "da_vao_ca";
            shiftStatusLabel = "Đã vào ca";
            shiftStatusSubLabel = `Vào lượt ${localPairs?.length}`;
          }
        } else if (standardMinutes < 210 && !metrics.isUnscheduledOt && otMinutes === 0) {
          shiftStatusKey = "thieu_gio";
          shiftStatusLabel = "Thiếu giờ ca";
          shiftStatusSubLabel = `Làm việc ${durationText} / ${ruleShift.workHours || 8}h`;
        } else {
          shiftStatusKey = "da_ket_thuc_ca";
          shiftStatusLabel = "Đã kết thúc ca";
          shiftStatusSubLabel = pairedOverride?.isNightCrossDay ? `Quét về (+1d): ${outTime}` : `Quét về: ${outTime}`;
        }
      } else if (autoHalfDayOutByLeave) {
        shiftStatusKey = "da_ket_thuc_ca";
        shiftStatusLabel = "Đã kết thúc ca";
        shiftStatusSubLabel = `Chốt ca sáng ${autoLeaveOutTime} • Phép chiều`;
      } else if (autoHalfDayInByLeave) {
        shiftStatusKey = "da_ket_thuc_ca";
        shiftStatusLabel = "Đã kết thúc ca";
        shiftStatusSubLabel = `Phép sáng • Quét về ${outTime}`;
      } else if (inTime && !outTime) {
        if (singleSplitHalf?.kind === "afternoon_in") {
          shiftStatusKey = dateStr < todayStr ? "quen_quet_ra" : "da_vao_ca";
          shiftStatusLabel = dateStr < todayStr ? `Quên ra lúc ${shiftEndHHmm}` : "Vào lượt 2";
          shiftStatusSubLabel = `Vào lượt 2 (${inTime}) • Sáng nghỉ không lương`;
          if (!shiftNote) {
            shiftNote = `Vào lượt 2 (${inTime.slice(0, 5)} → ${shiftEndHHmm}) • ${dateStr < todayStr ? `Quên ra lúc ${shiftEndHHmm}` : "Chưa chấm về"} (Sáng nghỉ không lương)`;
          }
        } else if (dateStr < todayStr) {
          shiftStatusKey = "quen_quet_ra";
          shiftStatusLabel = `Quên ra lúc ${shiftEndHHmm}`;
          shiftStatusSubLabel = `Quét vào: ${inTime} • Quên ra lúc ${shiftEndHHmm}`;
          if (!shiftNote) {
            shiftNote = `Quét vào: ${inTime} • Quên ra lúc ${shiftEndHHmm}`;
          }
        } else {
          shiftStatusKey = "da_vao_ca";
          shiftStatusLabel = "Đã vào ca";
          shiftStatusSubLabel = `Quét vào: ${inTime}`;
        }
      } else if (!inTime && outTime) {
        shiftStatusKey = "quen_quet_vao";
        shiftStatusLabel = `Quên vào lúc ${shiftStartHHmm}`;
        if (singleSplitHalf?.kind === "morning_out") {
          shiftStatusSubLabel = `Ra sáng: ${outTime} • Chiều nghỉ không lương`;
          if (!shiftNote) {
            shiftNote = `Làm sáng (${shiftStartHHmm} → ${outTime.slice(0, 5)}) • Quên vào lúc ${shiftStartHHmm} (Chiều nghỉ không lương)`;
          }
        } else {
          shiftStatusSubLabel = `Quét về: ${outTime} • Quên vào lúc ${shiftStartHHmm}`;
          if (!shiftNote) {
            shiftNote = `Quên vào lúc ${shiftStartHHmm} • Quét về: ${outTime}`;
          }
        }
      } else {
        shiftStatusKey = "chua_vao_ca";
        shiftStatusLabel = "Chưa vào ca";
      }

      let statusBadge: DailyRowType["statusBadge"];
      if (missedMorningOutTime && inTime && outTime) {
        statusBadge = {
          label: `Quên vào lúc ${shiftStartHHmm} ca ${scheduledShiftCode}`,
          variant: "warning",
          subLabel: `Ra trưa ${missedMorningOutTime} • Chiều ${inTime.slice(0, 5)}-${outTime.slice(0, 5)}`,
        };
      } else if (missedAfternoonOutTime && inTime && outTime) {
        statusBadge = {
          label: `Quên vào lúc ${afternoonInHHmm} ca ${scheduledShiftCode}`,
          variant: "warning",
          subLabel: `Sáng ${inTime.slice(0, 5)}-${morningOutForMissedAfternoonStr || "--:--"} • Ra ${missedAfternoonOutTime}`,
        };
      } else if (localMissedMiddayOut && inTime && outTime) {
        statusBadge = {
          label: `Quên ra lúc ${middayOutHHmm} ca ${scheduledShiftCode}`,
          variant: "warning",
          subLabel: `Sáng ${inTime.slice(0, 5)} • Chiều ${afternoonInStr || "--:--"}-${outTime.slice(0, 5)}`,
        };
      } else if (inTime && outTime) {
        if (hasOpenExtraPair && dateStr < todayStr) {
          statusBadge = {
            label: isValidFutureEndForOpen
              ? `Quên ra lúc ${shiftEndHHmm} ca ${actualShiftCode}`
              : `Quên ra lượt ${localPairs?.length}`,
            variant: "warning",
            subLabel: `Lượt 1 ${inTime.slice(0, 5)}-${outTime.slice(0, 5)} • Vào ${openExtraInHHmm}`,
          };
        } else if (isOverLimit12h) {
          statusBadge = { label: `Đủ công + ${otHoursText} OT`, variant: "warning", subLabel: `Ca ${actualShiftCode} [${actualTimeRange}]` };
        } else if (isSupplementalWindowValid) {
          statusBadge = {
            label: otMinutes > 0 ? `Hợp lệ • Ca bổ sung (+${otHoursText} OT)` : `Hợp lệ • Ca bổ sung`,
            variant: "valid",
            subLabel: `Khung giờ [${actualTimeRange}]`,
          };
        } else if (isSupplementalShift && (metrics.lateMinutes > 0 || metrics.earlyMinutes > 0)) {
          const parts: string[] = [];
          if (metrics.lateMinutes > 0) parts.push(`Muộn ${metrics.lateMinutes}p`);
          if (metrics.earlyMinutes > 0) parts.push(`Sớm ${metrics.earlyMinutes}p`);
          statusBadge = {
            label: `${parts.join(" • ")} (CBS)`,
            variant: "warning",
            subLabel: `Khung giờ [${actualTimeRange}]`,
          };
        } else if (isHoliday) {
          statusBadge = { label: `Đi làm Lễ (x3)`, variant: "valid", subLabel: `${standardHoursText}` };
        } else if (isScheduledDayOff) {
          statusBadge = { label: "Đã kết thúc ca", variant: "valid", subLabel: `Tăng ca ngày nghỉ (x2 • ${standardHoursText})` };
        } else if (metrics.isUnscheduledOt) {
          statusBadge = {
            label: isNightWork ? `Tăng ca đêm (${otHoursText})` : `Tăng ca ngoài lịch (${otHoursText})`,
            variant: "warning",
            subLabel: `Ngoài ca ${scheduledShiftCode}`,
          };
        } else if (otMinutes > 0) {
          statusBadge = { label: `Đủ công + ${otHoursText} OT`, variant: "valid", subLabel: `Ca ${actualShiftCode} [${actualTimeRange}]` };
        } else if (metrics.workDay >= 1.0) {
          statusBadge = { label: `Đủ công (${actualShiftCode})`, variant: "valid", subLabel: `Ca ${actualShiftCode} [${actualTimeRange}]` };
        } else if (metrics.workDay >= 0.5) {
          statusBadge = { label: `Nửa ca ${actualShiftCode} (${durationText})`, variant: "warning", subLabel: `Chuẩn ca: ${ruleShift.workHours || 8}h` };
        } else {
          statusBadge = { label: `Thiếu giờ ca ${actualShiftCode} (${durationText})`, variant: "warning", subLabel: `Chuẩn ca: ${ruleShift.workHours || 8}h` };
        }
      } else if (autoHalfDayOutByLeave) {
        statusBadge = { label: `Đủ công (Sáng + Phép chiều)`, variant: "valid", subLabel: `Chốt ca sáng ${autoLeaveOutTime}` };
      } else if (autoHalfDayInByLeave) {
        statusBadge = { label: `Đủ công (Phép sáng + Chiều)`, variant: "valid", subLabel: `Ca ${actualShiftCode} [${actualTimeRange}]` };
      } else if (inTime && !outTime) {
        statusBadge = singleSplitHalf?.kind === "afternoon_in"
          ? { label: `Vào lượt 2 • Sáng nghỉ KL`, variant: "warning", subLabel: `${inTime.slice(0, 5)} → ${shiftEndHHmm} (Quên ra lúc ${shiftEndHHmm})` }
          : { label: `Quên ra lúc ${shiftEndHHmm} ca ${scheduledShiftCode}`, variant: "warning", subLabel: `Ca ${scheduledShiftCode} [${scheduledTimeRange}]` };
      } else {
        statusBadge = singleSplitHalf?.kind === "morning_out"
          ? { label: `Quên vào lúc ${shiftStartHHmm} • Chiều nghỉ KL`, variant: "warning", subLabel: `${shiftStartHHmm} → ${outTime?.slice(0, 5) || middayOutHHmm}` }
          : { label: `Quên vào lúc ${shiftStartHHmm} ca ${scheduledShiftCode}`, variant: "warning", subLabel: `Ca ${scheduledShiftCode} [${scheduledTimeRange}]` };
      }

      const device = inLog?.device || outLog?.device || first?.device || "QR Chấm Công";
      const ipAddress = inLog?.verifyType || outLog?.verifyType || first?.verifyType;

      return {
        id: `${(first?.employeeCode || fallbackEmp.employee_code || "").toLowerCase()}_${dateStr}`,
        employeeId: first?.employeeId || fallbackEmp.id || "",
        employeeCode: first?.employeeCode || fallbackEmp.employee_code || "",
        employeeName: first?.employeeName || fallbackEmp.full_name || "",
        department: first?.department || fallbackEmp.department || "",
        date: dateStr,
        dayOfWeek,
        dateDisplay,
        inTime,
        outTime,
        durationText,
        durationMinutes,
        standardMinutes,
        standardHoursText,
        workCoefficient: workCoeff,
        workDay: metrics.workDay,
        otMinutes,
        otHoursText,
        lateMinutes: metrics.lateMinutes,
        earlyMinutes: metrics.earlyMinutes,
        isOverLimit12h,
        shiftCode: actualShiftCode,
        shiftName: actualShiftName,
        scheduledShiftCode,
        scheduledShiftName,
        scheduledTimeRange,
        actualShiftCode,
        actualShiftName,
        actualTimeRange,
        isShiftMismatch,
        isUnscheduledOt: metrics.isUnscheduledOt,
        isNightWork,
        shiftNote,
        device,
        ipAddress,
        shiftStatusKey,
        shiftStatusLabel,
        shiftStatusSubLabel,
        missedMorningStartStr,
        statusBadge,
        legalWarning,
        inLog,
        outLog,
        autoLeaveOutTime,
        pairs: localPairs,
        allPunches: sorted,
        absenceRecord: matchingAbsence,
        isAbsence: Boolean(approvedAbsence && approvedAbsence.session !== "Cả ngày"),
        isPaidAbsence: Boolean(approvedLeaveArg?.isPaidLeave),
        absenceTypeCode: approvedAbsence?.absenceTypeCode,
        absenceTypeName: approvedAbsence?.absenceTypeName,
      };
    };

    const dailyRows: DailyRowType[] = [];

    const singleEmp = treeSelectedEmp || (!isAdmin && user ? {
      id: user.id || "emp-me",
      employee_code: user.employee_code || "NV",
      attendance_code: user.employee_code || undefined,
      username: user.username,
      full_name: user.full_name || "Nhân sự",
      department: user.department || "Phòng Kỹ Thuật",
    } : null);

    const targetEmps = activeTab === "du-lieu-vao-ra"
      ? (rawLogSelectedEmp ? [rawLogSelectedEmp] : [])
      : singleEmp
      ? [singleEmp]
      : treeSelectedDept && treeSelectedDept !== "all"
      ? validEmployees.filter((e) => e.department === treeSelectedDept)
      : validEmployees.length <= 10
      ? validEmployees
      : [];

    // Helper chạy ghép cặp + mượn lượt Ra sáng D+1 cho ca qua đêm theo từng nhân viên
    const buildEmployeePairedMap = (empTarget: { id?: string | null; employee_code?: string | null; attendance_code?: string | null; username?: string | null }, rawList: ErpRawPunchLog[]) => {
      const empPunchesWrapped: WrappedPunch[] = rawList
        .filter((l) =>
          doesEmployeeMatchPunch(empTarget, {
            employee_id: l.employeeId,
            employee_code: l.employeeCode,
            employee_name: l.employeeName,
          })
        )
        .map((orig) => ({
          id: orig.id,
          employee_id: orig.employeeId,
          employee_code: orig.employeeCode,
          employee_name: orig.employeeName,
          date: orig.date,
          time: orig.time,
          machine_status: orig.machineStatus,
          orig,
        }));

      const uniqueDates = Array.from(new Set(empPunchesWrapped.map((p) => p.date)));
      const nightShiftDates = new Set<string>();
      const shiftByDate = new Map<string, ShiftRuleConfig>();
      const approvedLeaveSessionByDate = new Map<string, string | null>();
      let dominantPairingMode: PairingMode | string = "Vào đầu - Ra cuối";

      for (const ds of uniqueDates) {
        const [y, m, d] = ds.split("-").map(Number);
        const sRes = getEmployeeShiftForDate(
          empTarget.id || "",
          new Date(y, m - 1, d),
          null,
          null,
          empTarget.employee_code
        );
        const sObj = sRes.scheduledShiftObj || sRes.shiftObj;
        if (sObj) {
          shiftByDate.set(ds, sObj);
          if (sObj.pairingMode) dominantPairingMode = sObj.pairingMode;
        }
        const sm = parseTimeStrToMinutes(sObj?.firstHalfStart);
        const em = parseTimeStrToMinutes(sObj?.secondHalfEnd);
        if (sm !== null && em !== null && em <= sm) {
          nightShiftDates.add(ds);
        }
        const empLeave = absenceRecords.find(
          (ar) =>
            ar.status === "Đã duyệt" &&
            ar.fromDate <= ds &&
            ds <= ar.toDate &&
            doesEmployeeMatchPunch(empTarget, {
              employee_id: ar.employeeId,
              employee_code: ar.employeeCode,
            })
        );
        if (empLeave?.session) {
          approvedLeaveSessionByDate.set(ds, empLeave.session);
        }
      }

      return groupEmployeePunchesByDayWithOvernight(empPunchesWrapped, {
        pairingMode: dominantPairingMode,
        nightShiftDates,
        shiftByDate,
        approvedLeaveSessionByDate,
      });
    };

    if (targetEmps.length > 0) {
      const dateList: string[] = [];
      if (rawFromDate && rawToDate && rawFromDate <= rawToDate) {
        const [y1 = 2026, m1 = 10, d1 = 1] = rawFromDate.split("-").map(Number);
        const [y2 = 2026, m2 = 10, d2 = 31] = rawToDate.split("-").map(Number);
        const cur = new Date(y1, m1 - 1, d1);
        const end = new Date(y2, m2 - 1, d2);
        let guard = 0;
        while (cur <= end && guard < 65) {
          const y = cur.getFullYear();
          const m = String(cur.getMonth() + 1).padStart(2, "0");
          const d = String(cur.getDate()).padStart(2, "0");
          dateList.push(`${y}-${m}-${d}`);
          cur.setDate(cur.getDate() + 1);
          guard++;
        }
      }

      const filteredEmps = targetEmps.filter((emp) => {
        if (rawDeptFilter !== "all" && emp.department !== rawDeptFilter) return false;
        return true;
      });

      for (const emp of filteredEmps) {
        const pairedMap = buildEmployeePairedMap(
          {
            id: emp.id,
            employee_code: emp.employee_code,
            attendance_code: emp.attendance_code,
            username: emp.username,
          },
          scopedPunchesForPairing
        );

        for (const dStr of dateList) {
          const paired = pairedMap.get(dStr);
          const dayOrigPunches = paired
            ? [
                ...(paired.missedMorningOutLog ? [paired.missedMorningOutLog.orig] : []),
                ...paired.pairs.flatMap((pr) => (pr.outLog ? [pr.inLog.orig, pr.outLog.orig] : [pr.inLog.orig])),
                ...(paired.missedAfternoonOutLog ? [paired.missedAfternoonOutLog.orig] : []),
              ]
            : [];
          dailyRows.push(
            processPunchesForDay(
              dayOrigPunches,
              {
                id: emp.id,
                employee_code: emp.employee_code,
                attendance_code: emp.attendance_code,
                full_name: emp.full_name,
                department: emp.department ?? undefined,
              },
              dStr,
              paired
                ? {
                    inLog: paired.effectiveIn?.orig,
                    outLog: paired.effectiveOut?.orig,
                    missedMorningOutLog: paired.missedMorningOutLog?.orig,
                    missedAfternoonOutLog: paired.missedAfternoonOutLog?.orig,
                    missedMiddayOut: paired.missedMiddayOut,
                    pairs: [
                      ...(paired.missedMorningOutLog
                        ? [{ inTime: "", outTime: paired.missedMorningOutLog.time }]
                        : []),
                      ...paired.pairs.map((pr) => ({
                        inTime: pr.inLog.time,
                        outTime: pr.outLog?.time,
                      })),
                      ...(paired.missedAfternoonOutLog
                        ? [{ inTime: "", outTime: paired.missedAfternoonOutLog.time }]
                        : []),
                    ],
                    isNightCrossDay: paired.isNightShiftCrossDay,
                    hasMissingIn: paired.hasMissingIn,
                  }
                : undefined
            )
          );
        }
      }
    } else {
      const groups = new Map<string, ErpRawPunchLog[]>();
      for (const log of scopedPunchesForPairing) {
        if (rawFromDate && log.date < rawFromDate) continue;
        if (rawToDate && log.date > rawToDate) continue;
        const empKey = (log.employeeId || log.employeeCode || "").trim().toLowerCase();
        const groupKey = `${empKey}_${log.date}`;
        const list = groups.get(groupKey) || [];
        list.push(log);
        groups.set(groupKey, list);
      }

      for (const [, punches] of groups.entries()) {
        if (punches.length === 0) continue;
        const first = punches[0];
        dailyRows.push(
          processPunchesForDay(
            punches,
            {
              id: first.employeeId,
              employee_code: first.employeeCode,
              full_name: first.employeeName,
              department: first.department,
            },
            first.date
          )
        );
      }
    }

    // 2. Tính tổng số ngày nghỉ không hưởng lương trong tháng theo từng nhân sự
    const unpaidCountMap = new Map<string, number>();
    for (const r of dailyRows) {
      const isUnpaid =
        r.absenceTypeCode === "RO" ||
        r.absenceTypeCode === "R0" ||
        r.isUnexcusedAbsence === true ||
        (r.absenceRecord && r.absenceRecord.status === "Đã duyệt" && r.absenceRecord.isPaidLeave === false);
      if (isUnpaid) {
        const empKey = (r.employeeId || r.employeeCode).trim().toLowerCase();
        unpaidCountMap.set(empKey, (unpaidCountMap.get(empKey) || 0) + 1);
      }
    }

    for (const r of dailyRows) {
      const empKey = (r.employeeId || r.employeeCode).trim().toLowerCase();
      const count = unpaidCountMap.get(empKey) || 0;
      r.unpaidDaysInMonth = count;
      const isUnpaidRow =
        r.absenceTypeCode === "RO" ||
        r.absenceTypeCode === "R0" ||
        r.isUnexcusedAbsence === true ||
        (r.absenceRecord && r.absenceRecord.status === "Đã duyệt" && r.absenceRecord.isPaidLeave === false);
      if (count >= 14 && isUnpaidRow) {
        r.isOver14DaysUnpaid = true;
        r.legalWarning = `Cảnh báo Pháp lý BHXH (Khoản 3 Điều 85 Luật BHXH 2014 & Điều 42 QĐ 595/QĐ-BHXH): Nhân sự đã tích lũy ${count} ngày nghỉ không hưởng lương trong tháng (vượt ngưỡng 14 ngày làm việc).`;
      }
    }

    // 3. Tính số ngày làm việc vắng không phép liên tiếp (Điểm e Khoản 1 Điều 36 BLLĐ 2019)
    dailyRows.sort((a, b) => a.date.localeCompare(b.date));
    const consecutiveAbsentMap = new Map<string, number>();
    for (const r of dailyRows) {
      const empKey = (r.employeeId || r.employeeCode).trim().toLowerCase();
      if (r.isDayOff || r.dayOfWeek === "Chủ Nhật") {
        continue;
      }
      if (r.isUnexcusedAbsence) {
        const cur = (consecutiveAbsentMap.get(empKey) || 0) + 1;
        consecutiveAbsentMap.set(empKey, cur);
        r.consecutiveAbsentCount = cur;
        if (cur >= 5) {
          r.isConsecutive5DaysAbsent = true;
          r.legalWarning = `Cảnh báo Pháp lý Lao động (Điểm e Khoản 1 Điều 36 & Điều 125 BLLĐ 2019): Người lao động vắng không phép ${cur} ngày làm việc liên tiếp.`;
        }
      } else if (r.inTime || r.outTime || (r.isAbsence && r.absenceTypeCode !== "RO" && r.absenceTypeCode !== "R0")) {
        consecutiveAbsentMap.set(empKey, 0);
      }
    }

    return dailyRows.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.employeeCode.localeCompare(b.employeeCode);
    });
  }, [
    scopedPunchesForPairing,
    treeSelectedEmp,
    isAdmin,
    user,
    rawFromDate,
    rawToDate,
    validEmployees,
    treeSelectedDept,
    rawDeptFilter,
    shifts,
    assignments,
    schedules,
    absenceRecords,
    attendanceRecords,
    companyHolidays,
    todayStr,
    activeTab,
    rawLogSelectedEmp,
  ]);

  // Danh sách nhân sự nghỉ không lương >= 14 ngày trong tháng (Cảnh báo dừng đóng BHXH)
  const over14UnpaidEmployees = useMemo(() => {
    const map = new Map<string, { empId: string; empCode: string; empName: string; dept: string; unpaidCount: number }>();
    groupedDailyPunchRecords.forEach((r) => {
      if (r.isOver14DaysUnpaid && r.unpaidDaysInMonth && r.unpaidDaysInMonth >= 14) {
        const key = (r.employeeCode || r.employeeId).toLowerCase();
        if (!map.has(key)) {
          map.set(key, {
            empId: r.employeeId,
            empCode: r.employeeCode,
            empName: r.employeeName,
            dept: r.department,
            unpaidCount: r.unpaidDaysInMonth,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [groupedDailyPunchRecords]);

  // Danh sách nhân sự vắng không phép >= 5 ngày làm việc liên tục (Điều 36 Bộ luật Lao động 2019)
  const over5DaysConsecutiveEmployees = useMemo(() => {
    const map = new Map<string, { empId: string; empCode: string; empName: string; dept: string; consecutiveDays: number }>();
    groupedDailyPunchRecords.forEach((r) => {
      if (r.isConsecutive5DaysAbsent && r.consecutiveAbsentCount && r.consecutiveAbsentCount >= 5) {
        const key = (r.employeeCode || r.employeeId).toLowerCase();
        const current = map.get(key);
        if (!current || r.consecutiveAbsentCount > current.consecutiveDays) {
          map.set(key, {
            empId: r.employeeId,
            empCode: r.employeeCode,
            empName: r.employeeName,
            dept: r.department,
            consecutiveDays: r.consecutiveAbsentCount,
          });
        }
      }
    });
    return Array.from(map.values());
  }, [groupedDailyPunchRecords]);

  // Helper kiểm tra ngày nghỉ Lễ/Tết (Ưu tiên cấu hình SQL công ty + mặc định Luật Lao động VN)
  const isHolidayDate = (dateStr: string): boolean => {
    if (companyHolidays.some((h) => h.date === dateStr)) return true;
    return isDefaultVnHoliday(dateStr);
  };

  // BẢNG CHỈ SỐ KẾ TOÁN TIỀN LƯƠNG & QUẢN TRỊ THUẾ CHUẨN ERP
  // Phục vụ trực tiếp tính lương Gross-Net, OT (Điều 98 BLLĐ), BHXH và thanh tra lao động
  const payrollAccountingStats = useMemo(() => {
    let actualWorkdaysDecimal = new Decimal(0);
    let paidLeaveDaysDecimal = new Decimal(0);
    let totalWorkMinutesDecimal = new Decimal(0);

    let otWeekdayMinutesDecimal = new Decimal(0); // 150%
    let otWeekendMinutesDecimal = new Decimal(0); // 200%
    let otHolidayMinutesDecimal = new Decimal(0); // 300%

    let totalLateMinutesDecimal = new Decimal(0);
    let lateOccurrences = 0;
    let totalEarlyMinutesDecimal = new Decimal(0);
    let earlyOccurrences = 0;

    let missingPunchOutCount = 0;
    let missingPunchInCount = 0;
    let shiftMismatchCount = 0;
    let unexcusedAbsenceCount = 0;
    let overLimit12hCount = 0;

    for (const r of groupedDailyPunchRecords) {
      // 1. Tổng công chuẩn đi làm thực tế (đồng bộ 100% từ Engine quy-tac-tinh-cong.ts)
      if (r.inTime && r.outTime) {
        if (typeof r.workDay === "number" && r.workDay > 0) {
          actualWorkdaysDecimal = actualWorkdaysDecimal.plus(r.workDay);
        } else if (!r.isUnscheduledOt) {
          const coeff = r.workCoefficient || 1.0;
          if (r.standardMinutes >= 450) {
            actualWorkdaysDecimal = actualWorkdaysDecimal.plus(new Decimal(1).times(coeff));
          } else if (r.standardMinutes >= 210) {
            actualWorkdaysDecimal = actualWorkdaysDecimal.plus(new Decimal(0.5).times(coeff));
          } else if (r.standardMinutes > 0) {
            actualWorkdaysDecimal = actualWorkdaysDecimal.plus(
              new Decimal(r.standardMinutes).dividedBy(480).times(coeff).toDecimalPlaces(2)
            );
          }
        }
        totalWorkMinutesDecimal = totalWorkMinutesDecimal.plus(r.standardMinutes + r.otMinutes);
      } else if (r.inTime || r.outTime) {
        if (r.inTime && !r.outTime) missingPunchOutCount++;
        if (!r.inTime && r.outTime) missingPunchInCount++;
        if (typeof r.workDay === "number" && r.workDay > 0) {
          actualWorkdaysDecimal = actualWorkdaysDecimal.plus(r.workDay);
          totalWorkMinutesDecimal = totalWorkMinutesDecimal.plus(r.standardMinutes);
        }
      }

      // Công nghỉ phép hưởng lương (CHỈ đơn ĐÃ DUYỆT - không tính Chờ duyệt)
      if (r.isAbsence && r.isPaidAbsence && r.absenceRecord?.status === "Đã duyệt") {
        const isHalf = r.absenceRecord.session === "Buổi sáng" || r.absenceRecord.session === "Buổi chiều";
        paidLeaveDaysDecimal = paidLeaveDaysDecimal.plus(isHalf ? 0.5 : 1.0);
      }

      // 2. Phân rã giờ làm thêm OT (150%, 200%, 300%)
      if (r.otMinutes > 0) {
        const isHoliday = isHolidayDate(r.date) ||
          r.shiftName.toLowerCase().includes("lễ") ||
          r.scheduledShiftName.toLowerCase().includes("lễ");
        const isWeekendOrOff = r.dayOfWeek === "Chủ Nhật" || r.scheduledShiftCode === "OFF" || r.isDayOff;

        if (isHoliday) {
          otHolidayMinutesDecimal = otHolidayMinutesDecimal.plus(r.otMinutes);
        } else if (isWeekendOrOff) {
          otWeekendMinutesDecimal = otWeekendMinutesDecimal.plus(r.otMinutes);
        } else {
          otWeekdayMinutesDecimal = otWeekdayMinutesDecimal.plus(r.otMinutes);
        }
      }

      // 3. Đi muộn / Về sớm
      if (r.lateMinutes > 0) {
        totalLateMinutesDecimal = totalLateMinutesDecimal.plus(r.lateMinutes);
        lateOccurrences++;
      }
      if (r.earlyMinutes > 0) {
        totalEarlyMinutesDecimal = totalEarlyMinutesDecimal.plus(r.earlyMinutes);
        earlyOccurrences++;
      }

      // 4. Bất thường (Exceptions)
      if (r.isShiftMismatch) shiftMismatchCount++;
      if (r.isUnexcusedAbsence) unexcusedAbsenceCount++;
      if (r.isOverLimit12h) overLimit12hCount++;
    }

    // Số công chuẩn động của tháng đang xem (trừ các ngày Chủ Nhật)
    const [mYear = 2026, mNum = 1] = currentAttendanceMonthKey.split("-").map(Number);
    const daysInMonth = new Date(mYear, mNum, 0).getDate();
    let standardMonthWorkdays = 0;
    for (let day = 1; day <= daysInMonth; day++) {
      if (new Date(mYear, mNum - 1, day).getDay() !== 0) {
        standardMonthWorkdays++;
      }
    }

    const actualWorkdays = actualWorkdaysDecimal.toDecimalPlaces(1).toNumber();
    const paidLeaveDays = paidLeaveDaysDecimal.toDecimalPlaces(1).toNumber();
    const totalPaidWorkdays = actualWorkdaysDecimal.plus(paidLeaveDaysDecimal).toDecimalPlaces(1).toNumber();

    const totalWorkHours = totalWorkMinutesDecimal.dividedBy(60).toDecimalPlaces(1).toNumber();

    const otWeekdayHours = otWeekdayMinutesDecimal.dividedBy(60).toDecimalPlaces(1).toNumber();
    const otWeekendHours = otWeekendMinutesDecimal.dividedBy(60).toDecimalPlaces(1).toNumber();
    const otHolidayHours = otHolidayMinutesDecimal.dividedBy(60).toDecimalPlaces(1).toNumber();
    const totalOtHours = otWeekdayMinutesDecimal
      .plus(otWeekendMinutesDecimal)
      .plus(otHolidayMinutesDecimal)
      .dividedBy(60)
      .toDecimalPlaces(1)
      .toNumber();

    const totalLateMinutes = totalLateMinutesDecimal.toNumber();
    const totalEarlyMinutes = totalEarlyMinutesDecimal.toNumber();

    const totalExceptions =
      missingPunchOutCount +
      missingPunchInCount +
      shiftMismatchCount +
      unexcusedAbsenceCount +
      overLimit12hCount;

    return {
      actualWorkdays,
      paidLeaveDays,
      totalPaidWorkdays,
      standardMonthWorkdays: standardMonthWorkdays || 26,
      totalWorkHours,
      otWeekdayHours,
      otWeekendHours,
      otHolidayHours,
      totalOtHours,
      totalLateMinutes,
      lateOccurrences,
      totalEarlyMinutes,
      earlyOccurrences,
      missingPunchOutCount,
      missingPunchInCount,
      shiftMismatchCount,
      unexcusedAbsenceCount,
      overLimit12hCount,
      totalExceptions,
    };
  }, [groupedDailyPunchRecords, companyHolidays, currentAttendanceMonthKey]);

  // Danh sách dòng quẹt thẻ hiển thị sau khi lọc trạng thái máy & chế độ xem & tìm kiếm (áp dụng SAU khi ghép cặp để không phá hủy cặp Vào/Ra)
  const displayedGroupedDailyPunchRecords = useMemo(() => {
    let rows = groupedDailyPunchRecords;
    if (rawStatusFilter === "Vào") {
      rows = rows.filter((r) => Boolean(r.inTime));
    } else if (rawStatusFilter === "Ra") {
      rows = rows.filter((r) => Boolean(r.outTime));
    } else if (rawStatusFilter === "Tự động") {
      rows = rows.filter((r) => r.allPunches.some((p) => p.machineStatus === "Tự động"));
    }

    if (rawLogViewFilter === "standard") {
      rows = rows.filter(
        (r) =>
          Boolean(r.inTime && r.outTime && r.standardMinutes > 0 && !r.isUnscheduledOt) ||
          Boolean(r.isAbsence && r.isPaidAbsence && r.absenceRecord?.status === "Đã duyệt")
      );
    } else if (rawLogViewFilter === "punched") {
      rows = rows.filter((r) => r.inTime || r.outTime);
    } else if (rawLogViewFilter === "ot") {
      rows = rows.filter((r) => r.otMinutes > 0 || r.isUnscheduledOt);
    } else if (rawLogViewFilter === "late_early") {
      rows = rows.filter((r) => r.lateMinutes > 0 || r.earlyMinutes > 0);
    } else if (rawLogViewFilter === "exceptions") {
      rows = rows.filter(
        (r) =>
          r.isUnexcusedAbsence ||
          r.isShiftMismatch ||
          (r.inTime && !r.outTime) ||
          (!r.inTime && r.outTime) ||
          r.isOverLimit12h ||
          r.shiftStatusKey === "vang" ||
          Boolean(r.isConsecutive5DaysAbsent)
      );
    }

    if (rawSearchQuery.trim()) {
      const q = rawSearchQuery.trim().toLowerCase();
      rows = rows.filter(
        (r) =>
          (r.employeeCode && r.employeeCode.toLowerCase().includes(q)) ||
          (r.employeeName && r.employeeName.toLowerCase().includes(q)) ||
          (r.department && r.department.toLowerCase().includes(q)) ||
          (r.dateDisplay && r.dateDisplay.toLowerCase().includes(q)) ||
          (r.date && r.date.toLowerCase().includes(q)) ||
          (r.dayOfWeek && r.dayOfWeek.toLowerCase().includes(q)) ||
          (r.scheduledShiftCode && r.scheduledShiftCode.toLowerCase().includes(q)) ||
          (r.scheduledShiftName && r.scheduledShiftName.toLowerCase().includes(q)) ||
          (r.shiftNote && r.shiftNote.toLowerCase().includes(q)) ||
          (r.device && r.device.toLowerCase().includes(q)) ||
          (r.statusBadge && r.statusBadge.label.toLowerCase().includes(q))
      );
    }

    return rows;
  }, [groupedDailyPunchRecords, rawStatusFilter, rawLogViewFilter, rawSearchQuery]);

  // Modal xử lý nhanh ngoại lệ chấm công tại dòng (Inline Quick Action)
  const [inlineActionModal, setInlineActionModal] = useState<{
    open: boolean;
    row: DailyRowType | null;
    actionType: "add_punch" | "convert_leave" | "discipline" | null;
    timeIn: string;
    timeOut: string;
    reason: string;
    leaveType: string;
  }>({
    open: false,
    row: null,
    actionType: null,
    timeIn: "08:00",
    timeOut: "17:00",
    reason: "",
    leaveType: "P",
  });

  // Xử lý bổ sung giờ quẹt (quên chấm công) - đồng bộ thực sự xuống SQL Server
  const handleQuickAddPunch = async () => {
    if (!inlineActionModal.row) return;
    const row = inlineActionModal.row;
    if (isDateLocked(row.date)) {
      showToast(`Ngày/kỳ công ${row.date} đã bị CHỐT & KHÓA. Không thể bổ sung quẹt thẻ.`, "error");
      return;
    }
    const tIn = inlineActionModal.timeIn.includes(":") && inlineActionModal.timeIn.length === 5
      ? `${inlineActionModal.timeIn}:00`
      : inlineActionModal.timeIn;
    const tOut = inlineActionModal.timeOut.includes(":") && inlineActionModal.timeOut.length === 5
      ? `${inlineActionModal.timeOut}:00`
      : inlineActionModal.timeOut;
    const reasonNote = inlineActionModal.reason || "Bổ sung công quên quẹt thẻ có xác nhận";

    try {
      const res = await fetch("/api/cham-cong/nhat-ky-cham-cong", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: row.employeeId,
          employeeCode: row.employeeCode,
          employeeName: row.employeeName,
          department: row.department,
          date: row.date,
          inTime: tIn || null,
          outTime: tOut || null,
          note: reasonNote,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || json.success === false) {
        showToast(json.error || json.message || "Không thể lưu giờ bổ sung vào SQL Server.", "error");
        return;
      }

      await handleReloadRawLogs({ silent: true });
      if (onRefreshData) await onRefreshData();
      showToast(`Đã bổ sung giờ quẹt (${inlineActionModal.timeIn} - ${inlineActionModal.timeOut}) cho [${row.employeeCode}] ${row.employeeName}`);
      setInlineActionModal({
        open: false,
        row: null,
        actionType: null,
        timeIn: "08:00",
        timeOut: "17:00",
        reason: "",
        leaveType: "P",
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lỗi kết nối khi bổ sung giờ quẹt.", "error");
    }
  };

  // Xử lý chuyển đổi sang nghỉ phép / công tác - đồng bộ thực sự xuống SQL Server
  const handleQuickConvertLeave = async () => {
    if (!inlineActionModal.row) return;
    const row = inlineActionModal.row;
    const targetMonthKey = (row.date || "").slice(0, 7) || currentAttendanceMonthKey;
    if (lockedAttendancePeriods.includes(targetMonthKey)) {
      showToast(`Kỳ công tháng ${targetMonthKey.split("-")[1]}/${targetMonthKey.split("-")[0]} đã bị CHỐT & KHÓA. Không thể chuyển phép.`, "error");
      return;
    }
    const code = inlineActionModal.leaveType;
    const typeObj = absenceTypes.find((t) => t.code === code);
    const leaveName = typeObj?.name || (code === "P" ? "Nghỉ phép năm" : code === "CT" ? "Nghỉ công tác" : "Nghỉ không lương");
    const isPaid = code === "P" || code === "CT" || code === "R";

    try {
      const res = await fetch("/api/cham-cong/don-nghi-phep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_id: row.employeeId,
          employee_code: row.employeeCode,
          employee_name: row.employeeName,
          department: row.department,
          from_date: row.date,
          to_date: row.date,
          leave_type: code,
          leave_type_name: leaveName,
          session: "Cả ngày",
          days_count: 1,
          is_paid_leave: isPaid,
          status: isAdmin ? "approved" : "pending",
          reason: inlineActionModal.reason || "Bổ sung từ bảng đối soát vào/ra",
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        leave?: ApiLeaveRecord;
      };
      if (!res.ok || json.success === false) {
        showToast(json.error || "Không thể ghi nhận đơn nghỉ phép lên SQL Server.", "error");
        return;
      }

      const newAbsence: ErpAbsenceRecord = {
        id: json.leave?.id || `absence_quick_${Date.now()}`,
        employeeId: row.employeeId,
        employeeCode: row.employeeCode,
        employeeName: row.employeeName,
        department: row.department,
        absenceTypeCode: code,
        absenceTypeName: leaveName,
        fromDate: row.date,
        toDate: row.date,
        daysCount: 1,
        session: "Cả ngày",
        reason: inlineActionModal.reason || "Bổ sung từ bảng đối soát vào/ra",
        status: json.leave?.status ? normalizeAbsenceStatus(json.leave.status) : (isAdmin ? "Đã duyệt" : "Chờ duyệt"),
        isPaidLeave: isPaid,
      };

      setAbsenceRecords((prev) => [newAbsence, ...prev]);
      if (onRefreshData) await onRefreshData();
      showToast(`Đã ghi nhận ${newAbsence.absenceTypeName} ngày ${row.date} cho [${row.employeeCode}] ${row.employeeName}`);
      setInlineActionModal({
        open: false,
        row: null,
        actionType: null,
        timeIn: "08:00",
        timeOut: "17:00",
        reason: "",
        leaveType: "P",
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lỗi kết nối khi lưu đơn chuyển đổi.", "error");
    }
  };

  // Xử lý lập biên bản vi phạm kỷ luật (Điều 36 & 125 BLLĐ 2019)
  const handleQuickConfirmDiscipline = () => {
    if (!inlineActionModal.row) return;
    const row = inlineActionModal.row;
    showToast(`Đã lập biên bản vi phạm kỷ luật (Đ.36 BLLĐ 2019) cho [${row.employeeCode}] ${row.employeeName}`);
    setInlineActionModal({
      open: false,
      row: null,
      actionType: null,
      timeIn: "08:00",
      timeOut: "17:00",
      reason: "",
      leaveType: "P",
    });
  };

  // Danh sách chấm công vắng được lọc theo cây nhân sự (Tree View)
  const filteredAbsenceRecords = useMemo(() => {
    return absenceRecords
      .map((ar) => {
        const emp = validEmployees.find(
          (ve) =>
            ve.id === ar.employeeId ||
            (ve.employee_code && (ar.employeeCode || "").trim().toLowerCase() === ve.employee_code.trim().toLowerCase())
        );
        if (emp) {
          return {
            ...ar,
            employeeName: emp.full_name || ar.employeeName,
            employeeCode: emp.employee_code || ar.employeeCode,
            department: emp.department || ar.department,
          };
        }
        return ar;
      })
      .filter((ar) => {
      // Chỉ chấp nhận nhân viên có trong danh sách quản lý hợp lệ
      const isLegacy = (ar.employeeName || "").toLowerCase().includes("nguyễn văn a") ||
                       (ar.employeeName || "").toLowerCase().includes("trần thị b") ||
                       (ar.employeeName || "").toLowerCase().includes("lê văn c");
      if (isLegacy) return false;

      const matchEmp = validEmployees.some(
        (ve) =>
          ve.id === ar.employeeId ||
          (ve.employee_code && (ar.employeeCode || "").trim().toLowerCase() === ve.employee_code.trim().toLowerCase())
      );
      if (!isAdmin && user) {
        const isOwn =
          ar.employeeId === user.id ||
          (user.employee_code && (ar.employeeCode || "").trim().toLowerCase() === user.employee_code.trim().toLowerCase());
        if (!isOwn) return false;
      }
      if (treeSelectedEmp) {
        const matchId = ar.employeeId && ar.employeeId === treeSelectedEmp.id;
        const matchCode =
          treeSelectedEmp.employee_code &&
          (ar.employeeCode || "").trim().toLowerCase() === treeSelectedEmp.employee_code.trim().toLowerCase();
        const matchName =
          treeSelectedEmp.full_name &&
          (ar.employeeName || "").trim().toLowerCase().includes(treeSelectedEmp.full_name.trim().toLowerCase());
        if (!matchId && !matchCode && !matchName) return false;
      } else if (treeSelectedDept) {
        if ((ar.department || "").trim().toLowerCase() !== treeSelectedDept.trim().toLowerCase()) return false;
      }
      return true;
    });
  }, [absenceRecords, treeSelectedEmp, treeSelectedDept, validEmployees, isAdmin, user]);

  // Thống kê Quỹ phép năm & Tình trạng ngày nghỉ dành riêng cho Tài khoản nhân viên (Chuẩn Điều 113 & 114 BLLĐ 2019)
  const employeeLeaveBalance = useMemo(() => {
    // Tính thâm niên theo Điều 114 BLLĐ 2019: Cứ đủ 05 năm làm việc được tăng thêm tương ứng 01 ngày phép năm
    let seniorityBonus = 0;
    const currentEmp = !isAdmin && user
      ? validEmployees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
      : treeSelectedEmp || null;
    const rawJoinDate = currentEmp?.joinDate || currentEmp?.join_date;
    if (rawJoinDate) {
      const join = new Date(rawJoinDate);
      if (!isNaN(join.getTime())) {
        const now = new Date();
        let years = now.getFullYear() - join.getFullYear();
        const monthDiff = now.getMonth() - join.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < join.getDate())) {
          years--;
        }
        if (years >= 5) {
          seniorityBonus = Math.floor(years / 5);
        }
      }
    }
    const totalAnnualLeaveQuota = 12 + seniorityBonus; // 12 ngày phép năm chuẩn Điều 113 + ngày thâm niên Điều 114
    let usedAnnualLeaveThisMonth = 0;
    let usedAnnualLeaveYearToDate = 0;
    let pendingAnnualLeaveDays = 0;
    let pendingCount = 0;

    const currentMonthPrefix = getVnMonthString();
    const currentYear = Number(currentMonthPrefix.slice(0, 4));

    filteredAbsenceRecords.forEach((ar) => {
      const normStatus = normalizeAbsenceStatus(ar.status);
      const isAnnualLeave = ar.absenceTypeCode === "P" || ar.absenceTypeCode === "AL";

      if (normStatus === "Chờ duyệt") {
        pendingCount++;
        if (isAnnualLeave) {
          pendingAnnualLeaveDays += ar.daysCount || 1;
        }
      } else if (normStatus === "Đã duyệt" && isAnnualLeave) {
        // Chỉ trừ Quỹ phép năm đối với các đơn Phép năm (P), tuyệt đối không trừ ngày Công tác (CT) hay Chế độ (R)
        if (ar.fromDate.startsWith(String(currentYear))) {
          usedAnnualLeaveYearToDate += ar.daysCount || 1;
        }
        if (ar.fromDate.startsWith(currentMonthPrefix)) {
          usedAnnualLeaveThisMonth += ar.daysCount || 1;
        }
      }
    });

    const remainingQuota = Math.max(0, totalAnnualLeaveQuota - usedAnnualLeaveYearToDate);

    return {
      totalQuota: totalAnnualLeaveQuota,
      seniorityBonus,
      usedThisMonth: usedAnnualLeaveThisMonth,
      usedYearToDate: usedAnnualLeaveYearToDate,
      usedAnnualLeaveThisMonth,
      usedAnnualLeaveYearToDate,
      remainingQuota,
      pendingCount,
      pendingAnnualLeaveDays,
    };
  }, [filteredAbsenceRecords, isAdmin, user, validEmployees, treeSelectedEmp]);

  // Hành động nút "Nạp dữ liệu" & tự động tải lại khi thay đổi khoảng ngày (Đọc trực tiếp qua API với preserveAll=true)
  const handleReloadRawLogs = async (options?: { silent?: boolean }) => {
    if (rawFromDate && rawToDate && rawFromDate > rawToDate) {
      const msg = "Khoảng ngày không hợp lệ: Từ ngày phải nhỏ hơn hoặc bằng Đến ngày.";
      setRawLogsError(msg);
      if (!options?.silent) showToast(msg, "error");
      return;
    }

    setActionLoading(true);
    setIsLoadingRawLogs(true);
    setRawLogsError(null);
    try {
      const queryParams = new URLSearchParams();
      if (rawFromDate) queryParams.set("fromDate", shiftVnDateString(rawFromDate, -1));
      if (rawToDate) queryParams.set("toDate", shiftVnDateString(rawToDate, 1));
      if (rawDeptFilter !== "all") queryParams.set("department", rawDeptFilter);
      queryParams.set("preserveAll", "true");

      const res = await fetch(`/api/cham-cong/nhat-ky-cham-cong?${queryParams.toString()}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        logs?: ApiPunchLog[];
        error?: string;
        message?: string;
      };
      if (!res.ok || !Array.isArray(data.logs)) {
        const errMsg = data?.error || data?.message || `Không thể tải dữ liệu vào/ra (${res.status}).`;
        setRawLogsError(errMsg);
        if (!options?.silent) showToast(errMsg, "error");
        return;
      }

      const mappedLogs: ErpRawPunchLog[] = data.logs.map((l: ApiPunchLog) => ({
        id: l.id,
        employeeId: l.employee_id,
        employeeCode: l.employee_code || "NV",
        employeeName: l.employee_name,
        department: l.department || "Văn phòng",
        date: l.date,
        time: l.time,
        device: "QR Chấm Công",
        machineStatus:
          l.machine_status === "Vào" || l.machine_status === "Ra" || l.machine_status === "Tự động"
            ? l.machine_status
            : "Tự động",
        verifyType: l.verify_type || "Mã QR Động",
        source: l.source === "manual" ? "manual" : "machine",
        note: l.note,
      }));
      setRawPunchLogs(mappedLogs);
      try {
        localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(mappedLogs));
      } catch {}
      if (!options?.silent) {
        showToast(`Đã nạp thành công ${mappedLogs.length} dòng dữ liệu vào/ra từ ${rawFromDate} đến ${rawToDate}!`);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Lỗi kết nối khi tải nhật ký vào/ra.";
      setRawLogsError(errMsg);
      if (!options?.silent) showToast(errMsg, "error");
    } finally {
      setActionLoading(false);
      setIsLoadingRawLogs(false);
    }
  };

  // Làm mới nhanh toàn bộ dữ liệu chấm công (không cần Shift + F5)
  const handleQuickRefreshAttendance = async () => {
    try {
      setActionLoading(true);
      await Promise.all([
        handleReloadRawLogs({ silent: false }),
        refreshShiftConfigFromServer(),
      ]);
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (err) {
      console.error("Lỗi làm mới chấm công:", err);
    } finally {
      setActionLoading(false);
    }
  };

  // Tự động nạp lại dữ liệu khi người dùng đổi Từ ngày / Đến ngày ở Tab Dữ liệu vào/ra
  const initialDateFetchSkippedRef = useRef<boolean>(false);
  useEffect(() => {
    if (!isHydrated || activeTab !== "du-lieu-vao-ra") return;
    if (!initialDateFetchSkippedRef.current) {
      initialDateFetchSkippedRef.current = true;
      return;
    }
    void handleReloadRawLogs({ silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawFromDate, rawToDate, isHydrated, activeTab]);

  // Tự động nạp lại nhật ký quẹt thẻ khi nhân viên quét mã QR từ Header menu
  useEffect(() => {
    const handleAttendanceUpdated = () => {
      void handleReloadRawLogs({ silent: true });
      if (onRefreshData) onRefreshData();
    };
    window.addEventListener("attendance_updated", handleAttendanceUpdated);
    return () => window.removeEventListener("attendance_updated", handleAttendanceUpdated);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawFromDate, rawToDate, rawDeptFilter]);

  // Quản lý Thao tác & Kiểm toán an toàn (Audit Trail) cho Dữ liệu chấm công thô
  const [rawLogMenuOpenId, setRawLogMenuOpenId] = useState<string | null>(null);
  const [rawLogToDelete, setRawLogToDelete] = useState<ErpRawPunchLog | null>(null);
  const [rawLogDetailModal, setRawLogDetailModal] = useState<ErpRawPunchLog | null>(null);
  const [selectedRowForDetail, setSelectedRowForDetail] = useState<DailyRowType | null>(null);
  const [deleteRawReason, setDeleteRawReason] = useState("");
  const [deleteRawReasonError, setDeleteRawReasonError] = useState<string | null>(null);
  const [isDeletingRawLog, setIsDeletingRawLog] = useState(false);

  const handleOpenDeleteRawLogModal = (log: ErpRawPunchLog) => {
    setRawLogMenuOpenId(null);
    setRawLogToDelete(log);
    setDeleteRawReason("");
    setDeleteRawReasonError(null);
  };

  const handleConfirmDeleteRawLog = async () => {
    if (!rawLogToDelete) return;
    const trimmed = deleteRawReason.trim();
    if (!trimmed || trimmed.length < 5) {
      setDeleteRawReasonError("Vui lòng nhập lý do kiểm toán cụ thể (tối thiểu 5 ký tự) để ghi nhận vào nhật ký hệ thống.");
      return;
    }

    setIsDeletingRawLog(true);
    const targetId = rawLogToDelete.id;
    const logInfo = `[${rawLogToDelete.employeeCode}] ${rawLogToDelete.employeeName} (${rawLogToDelete.date} ${rawLogToDelete.time})`;

    try {
      const res = await fetch(`/api/cham-cong/nhat-ky-cham-cong?id=${encodeURIComponent(targetId)}&reason=${encodeURIComponent(trimmed)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
      };
      if (!res.ok || json.success === false) {
        showToast(json.error || json.message || "Không thể xóa lượt quẹt khỏi máy chủ SQL Server.", "error");
        return;
      }

      const nextLogs = rawPunchLogs.filter((p) => p.id !== targetId);
      setRawPunchLogs(nextLogs);
      try {
        localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(nextLogs));
      } catch {}

      showToast(`Đã xóa lượt quẹt ${logInfo} và lưu lý do vào nhật ký kiểm toán hệ thống.`);
      setRawLogToDelete(null);
      setDeleteRawReason("");
      setDeleteRawReasonError(null);
      if (onRefreshData) onRefreshData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Lỗi kết nối khi xóa lượt quẹt.", "error");
    } finally {
      setIsDeletingRawLog(false);
    }
  };

  // Quản lý Điều chỉnh giờ Vào / Ra (Admin bổ sung / sửa giờ khi nhân viên quên quẹt thẻ hoặc sửa 2 cặp sáng-chiều)
  const [adjustPunchModal, setAdjustPunchModal] = useState<{
    isOpen: boolean;
    rowId: string;
    employeeId: string;
    employeeCode: string;
    employeeName: string;
    department: string;
    date: string;
    dayOfWeek: string;
    inTime: string;
    outTime: string;
    pairs: Array<{ inTime: string; outTime: string }>;
    hadMultiPairs?: boolean;
    note: string;
    isSaving: boolean;
  }>({
    isOpen: false,
    rowId: "",
    employeeId: "",
    employeeCode: "",
    employeeName: "",
    department: "",
    date: "",
    dayOfWeek: "",
    inTime: "",
    outTime: "",
    pairs: [{ inTime: "", outTime: "" }],
    hadMultiPairs: false,
    note: "",
    isSaving: false,
  });
  const [adjustSelectedShiftCode, setAdjustSelectedShiftCode] = useState<string>("");
  const [adjustIsSupplemental, setAdjustIsSupplemental] = useState<boolean>(false);
  const [adjustSuppStartTime, setAdjustSuppStartTime] = useState<string>("");
  const [adjustSuppEndTime, setAdjustSuppEndTime] = useState<string>("");
  const [adjustHadSupplemental, setAdjustHadSupplemental] = useState<boolean>(false);

  const handleOpenAdjustPunchModal = (row: DailyRowType) => {
    setRawLogMenuOpenId(null);
    setAdjustSelectedShiftCode("");
    const empCodeLower = (row.employeeCode || "").trim().toLowerCase();
    const matchedSupp = (supplementalShiftsRef.current || []).find(
      (s) =>
        s.date === row.date &&
        (s.employeeId === row.employeeId ||
          (empCodeLower && s.employeeCode && s.employeeCode.trim().toLowerCase() === empCodeLower))
    );
    if (matchedSupp) {
      setAdjustIsSupplemental(true);
      setAdjustHadSupplemental(true);
      setAdjustSuppStartTime(formatTimePad(matchedSupp.startTime));
      setAdjustSuppEndTime(formatTimePad(matchedSupp.endTime));
    } else {
      setAdjustIsSupplemental(false);
      setAdjustHadSupplemental(false);
      setAdjustSuppStartTime("");
      setAdjustSuppEndTime("");
    }
    const initPairs =
      row.pairs && row.pairs.length > 0
        ? row.pairs.map((pr) => ({ inTime: pr.inTime || "", outTime: pr.outTime || "" }))
        : [{ inTime: row.inTime || "", outTime: row.outTime || "" }];
    setAdjustPunchModal({
      isOpen: true,
      rowId: row.id,
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      department: row.department,
      date: row.date,
      dayOfWeek: row.dayOfWeek,
      inTime: initPairs[0]?.inTime || "",
      outTime: initPairs[initPairs.length - 1]?.outTime || "",
      pairs: initPairs,
      hadMultiPairs: initPairs.length > 1,
      note:
        row.inLog?.note ||
        row.outLog?.note ||
        (matchedSupp ? matchedSupp.note || "Điều phối làm Ca bổ sung" : "Nhân viên quên chấm công ra cuối ca"),
      isSaving: false,
    });
  };

  const handleOpenAdjustPunchModalFromLog = (log: ErpRawPunchLog) => {
    // Tìm các punches của cùng NV trong ngày này để lấy giờ vào/ra hiện có (kể cả đa cặp)
    const targetCode = (log.employeeCode || "").trim().toLowerCase();
    const targetId = (log.employeeId || "").trim().toLowerCase();
    const sameDayLogs = rawPunchLogs
      .filter(
        (l) =>
          l.date === log.date &&
          ((targetCode && (l.employeeCode || "").trim().toLowerCase() === targetCode) ||
            (targetId && (l.employeeId || "").trim().toLowerCase() === targetId))
      )
      .sort((a, b) => a.time.localeCompare(b.time));

    const [y, m, d] = log.date.split("-").map(Number);
    const sRes = getEmployeeShiftForDate(log.employeeId || "", new Date(y, (m || 1) - 1, d || 1), null, null);
    const dayShift = sRes.scheduledShiftObj || sRes.shiftObj;
    const pairedDay =
      sameDayLogs.length > 0
        ? pairPunchesForDay(
            sameDayLogs.map((l) => ({
              id: l.id,
              employee_id: l.employeeId,
              employee_code: l.employeeCode,
              employee_name: l.employeeName,
              date: l.date,
              time: l.time,
              machine_status: l.machineStatus,
            })),
            [],
            {
              pairingMode: dayShift?.pairingMode || "Vào đầu - Ra cuối",
              shift: dayShift,
            }
          )
        : null;

    const initPairs =
      pairedDay && (pairedDay.pairs.length > 0 || pairedDay.missedMorningOutLog || pairedDay.missedAfternoonOutLog)
        ? [
            ...(pairedDay.missedMorningOutLog
              ? [{ inTime: "", outTime: pairedDay.missedMorningOutLog.time || "" }]
              : []),
            ...pairedDay.pairs.map((pr) => ({
              inTime: pr.inLog.time || "",
              outTime: pr.outLog?.time || "",
            })),
            ...(pairedDay.missedAfternoonOutLog
              ? [{ inTime: "", outTime: pairedDay.missedAfternoonOutLog.time || "" }]
              : []),
          ]
        : [
            {
              inTime: (log.machineStatus === "Vào" ? log.time : "") || "",
              outTime: (log.machineStatus === "Ra" ? log.time : "") || "",
            },
          ];

    setAdjustSelectedShiftCode("");
    setAdjustPunchModal({
      isOpen: true,
      rowId: log.id,
      employeeId: log.employeeId,
      employeeCode: log.employeeCode,
      employeeName: log.employeeName,
      department: log.department,
      date: log.date,
      dayOfWeek: "",
      inTime: initPairs[0]?.inTime || "",
      outTime: initPairs[initPairs.length - 1]?.outTime || "",
      pairs: initPairs,
      hadMultiPairs: initPairs.length > 1,
      note: log.note || "Nhân viên quên chấm công ra cuối ca",
      isSaving: false,
    });
    setRawLogDetailModal(null);
  };

  // Helper xử lý nhập liệu giờ 24h định dạng chuẩn Enterprise (HH:mm:ss)
  const formatTime24hInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9:]/g, "");
    if (cleaned.length > 8) return cleaned.slice(0, 8);
    return cleaned;
  };

  const sanitizeTime24hOnBlur = (val: string): string => {
    if (!val || !val.trim()) return "";
    const clean = val.trim();
    if (!clean.includes(":")) {
      if (clean.length === 6) {
        return `${clean.slice(0, 2)}:${clean.slice(2, 4)}:${clean.slice(4, 6)}`;
      }
      if (clean.length === 4) {
        return `${clean.slice(0, 2)}:${clean.slice(2, 4)}:00`;
      }
      if (clean.length === 2) {
        return `${clean}:00:00`;
      }
    }
    const parts = clean.split(":").map((p) => p.trim());
    if (parts.length === 1 && parts[0]) {
      return `${parts[0].padStart(2, "0")}:00:00`;
    }
    if (parts.length === 2) {
      const h = (Number(parts[0]) || 0).toString().padStart(2, "0");
      const m = (Number(parts[1]) || 0).toString().padStart(2, "0");
      return `${h}:${m}:00`;
    }
    if (parts.length >= 3) {
      const h = (Number(parts[0]) || 0).toString().padStart(2, "0");
      const m = (Number(parts[1]) || 0).toString().padStart(2, "0");
      const s = (Number(parts[2]) || 0).toString().padStart(2, "0");
      return `${h}:${m}:${s}`;
    }
    return clean;
  };

  // Tính toán thời lượng dự kiến khi Admin điều chỉnh giờ Vào / Ra
  const calculateAdjustDuration = (
    inT: string,
    outT: string
  ): { isValid: true; diffMinutes: number; text: string } | { isValid: false; text: string; diffMinutes?: never } | null => {
    if (!inT || !outT) return null;
    const parseTimeToMin = (t: string) => {
      const parts = t.trim().split(":").map(Number);
      if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        if (parts[0] < 0 || parts[0] > 23 || parts[1] < 0 || parts[1] > 59) return null;
        if (parts[2] !== undefined && (isNaN(parts[2]) || parts[2] < 0 || parts[2] > 59)) return null;
        return parts[0] * 60 + parts[1];
      }
      return null;
    };
    const inMin = parseTimeToMin(inT);
    const outMin = parseTimeToMin(outT);
    if (inMin === null || outMin === null) return null;
    let diff = outMin - inMin;
    let isOvernight = false;
    if (diff < 0) {
      // Hỗ trợ ca đêm (VD: 18:00/22:00 -> 02:30/06:00/08:00) hoặc ca ngày tăng ca qua nửa đêm (07:30 -> 01:30)
      if ((inMin >= 16 * 60 && outMin <= 12 * 60) || (inMin >= 6 * 60 && outMin <= 6 * 60)) {
        diff += 24 * 60;
        isOvernight = true;
      } else {
        return { isValid: false, text: "Giờ ra sớm hơn giờ vào!" };
      }
    }
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return {
      isValid: true,
      diffMinutes: diff,
      text: `${h}h ${m.toString().padStart(2, "0")}m${isOvernight ? " (Qua đêm)" : ""}`,
    };
  };

  const handleSaveAdjustPunch = async () => {
    if (isDateLocked(adjustPunchModal.date)) {
      showToast(
        `Ngày/kỳ công ${adjustPunchModal.date} đã được CHỐT & KHÓA. Không thể sửa giờ quẹt.`,
        "error"
      );
      return;
    }

    const formatHHMMSS = (t?: string) => {
      if (!t || !t.trim()) return null;
      const trimmed = t.trim();
      return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
    };

    const nonEmptyPairs = adjustPunchModal.pairs
      .map((pr) => ({
        inTime: formatHHMMSS(pr.inTime),
        outTime: formatHHMMSS(pr.outTime),
      }))
      .filter((pr) => Boolean(pr.inTime || pr.outTime));

    const firstInVal = nonEmptyPairs[0]?.inTime ?? formatHHMMSS(adjustPunchModal.inTime);
    const lastOutVal =
      (nonEmptyPairs.length > 0 ? nonEmptyPairs[nonEmptyPairs.length - 1]?.outTime : null) ??
      formatHHMMSS(adjustPunchModal.outTime);

    const cleanSuppStart = formatHHMMSS(sanitizeTime24hOnBlur(adjustSuppStartTime));
    const cleanSuppEnd = formatHHMMSS(sanitizeTime24hOnBlur(adjustSuppEndTime));

    const hasAnyPunchInput = Boolean(firstInVal || lastOutVal);
    if (adjustIsSupplemental) {
      if (!cleanSuppStart || !cleanSuppEnd) {
        showToast("Vui lòng nhập đầy đủ giờ bắt đầu và giờ kết thúc cho Ca bổ sung (24h HH:mm:ss).", "error");
        return;
      }
      if (cleanSuppStart.slice(0, 5) === cleanSuppEnd.slice(0, 5)) {
        showToast("Giờ bắt đầu và giờ kết thúc Ca bổ sung không được trùng nhau.", "error");
        return;
      }
    }

    setAdjustPunchModal((prev) => ({ ...prev, isSaving: true }));

    const dateStr = adjustPunchModal.date;
    const empCodeLowerForCheck = adjustPunchModal.employeeCode.trim().toLowerCase();
    const empIdLowerForCheck = adjustPunchModal.employeeId.trim().toLowerCase();
    const hadExistingPunchesOnDay = rawPunchLogs.some(
      (l) =>
        l.date === dateStr &&
        ((l.employeeCode && l.employeeCode.trim().toLowerCase() === empCodeLowerForCheck) ||
          (l.employeeId && l.employeeId.trim().toLowerCase() === empIdLowerForCheck))
    );
    const usePairsPayload =
      adjustPunchModal.pairs.length > 1 || Boolean(adjustPunchModal.hadMultiPairs);

    try {
      // 1. Lưu hoặc hủy Ca bổ sung nếu có thay đổi
      if (adjustIsSupplemental) {
        const suppRes = await fetch("/api/cham-cong/ca-bo-sung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: adjustPunchModal.employeeId,
            employeeCode: adjustPunchModal.employeeCode,
            employeeName: adjustPunchModal.employeeName,
            date: dateStr,
            startTime: cleanSuppStart,
            endTime: cleanSuppEnd,
            note: adjustPunchModal.note || "Cấp trên điều phối làm Ca bổ sung",
          }),
        });
        const suppJson = (await suppRes.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          supplementalShift?: SupplementalShiftConfig;
        };
        if (!suppRes.ok || suppJson.success === false) {
          showToast(suppJson.error || "Không thể lưu Ca bổ sung.", "error");
          setAdjustPunchModal((prev) => ({ ...prev, isSaving: false }));
          return;
        }
        if (suppJson.supplementalShift) {
          const savedSupp = suppJson.supplementalShift;
          setSupplementalShifts((prev) => {
            const next = [
              savedSupp,
              ...prev.filter(
                (s) =>
                  !(
                    s.date === dateStr &&
                    (s.employeeId === adjustPunchModal.employeeId ||
                      (adjustPunchModal.employeeCode &&
                        s.employeeCode?.toLowerCase() === adjustPunchModal.employeeCode.toLowerCase()))
                  )
              ),
            ];
            supplementalShiftsRef.current = next;
            return next;
          });
        }
      } else if (adjustHadSupplemental) {
        const delRes = await fetch("/api/cham-cong/ca-bo-sung", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: adjustPunchModal.employeeId,
            employeeCode: adjustPunchModal.employeeCode,
            date: dateStr,
          }),
        });
        if (delRes.ok) {
          setSupplementalShifts((prev) => {
            const next = prev.filter(
              (s) =>
                !(
                  s.date === dateStr &&
                  (s.employeeId === adjustPunchModal.employeeId ||
                    (adjustPunchModal.employeeCode &&
                      s.employeeCode?.toLowerCase() === adjustPunchModal.employeeCode.toLowerCase()))
                )
            );
            supplementalShiftsRef.current = next;
            return next;
          });
        }
      }

      // Nếu chỉ cấu hình/hủy Ca bổ sung mà ngày đó không có giờ chấm công cần xóa -> xong ngay
      if (!hasAnyPunchInput && (adjustIsSupplemental || adjustHadSupplemental) && !hadExistingPunchesOnDay) {
        showToast(
          adjustIsSupplemental
            ? `Đã lưu Ca bổ sung (${cleanSuppStart} - ${cleanSuppEnd}) cho [${adjustPunchModal.employeeCode}] ngày ${dateStr}. Áp dụng đi muộn / về sớm & OT giống các ca khác!`
            : `Đã hủy Ca bổ sung cho [${adjustPunchModal.employeeCode}] ngày ${dateStr}.`
        );
        setAdjustPunchModal((prev) => ({ ...prev, isOpen: false, isSaving: false }));
        if (onRefreshData) await onRefreshData();
        return;
      }

      // Gọi API PUT atomic trước, chỉ cập nhật UI theo dữ liệu thật (kèm UUID thật từ server; nếu để trống cả 2 ô sẽ xóa giờ chấm công cũ trong ngày)
      const res = await fetch("/api/cham-cong/nhat-ky-cham-cong", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: adjustPunchModal.employeeId,
          employeeCode: adjustPunchModal.employeeCode,
          employeeName: adjustPunchModal.employeeName,
          department: adjustPunchModal.department,
          date: dateStr,
          inTime: firstInVal,
          outTime: lastOutVal,
          ...(!hasAnyPunchInput ? { pairs: [] } : usePairsPayload ? { pairs: nonEmptyPairs } : {}),
          note: adjustPunchModal.note || (hasAnyPunchInput ? "Admin điều chỉnh giờ chấm công" : `Admin xóa / để trống giờ ngày ${dateStr}`),
        }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
        savedLogs?: ApiPunchLog[];
      };
      if (!res.ok || json.success === false) {
        showToast(
          json.error || json.message || `Không thể lưu giờ chấm công cho [${adjustPunchModal.employeeCode}] lên SQL Server.`,
          "error"
        );
        setAdjustPunchModal((prev) => ({ ...prev, isSaving: false }));
        return;
      }

      const isOvernightSave = Boolean(firstInVal && lastOutVal && lastOutVal < firstInVal);
      if (Array.isArray(json.savedLogs) && !isOvernightSave) {
        const empCodeLower = adjustPunchModal.employeeCode.trim().toLowerCase();
        const empIdLower = adjustPunchModal.employeeId.trim().toLowerCase();
        setRawPunchLogs((prevLogs) => {
          const withoutDay = prevLogs.filter(
            (l) =>
              !(
                l.date === dateStr &&
                ((l.employeeCode && l.employeeCode.trim().toLowerCase() === empCodeLower) ||
                  (l.employeeId && l.employeeId.trim().toLowerCase() === empIdLower))
              )
          );
          const serverMapped: ErpRawPunchLog[] = json.savedLogs!.map((l) => ({
            id: l.id,
            employeeId: l.employee_id,
            employeeCode: l.employee_code || adjustPunchModal.employeeCode,
            employeeName: l.employee_name || adjustPunchModal.employeeName,
            department: l.department || adjustPunchModal.department,
            date: l.date,
            time: l.time,
            device: "QR Chấm Công",
            machineStatus:
              l.machine_status === "Vào" || l.machine_status === "Ra" || l.machine_status === "Tự động"
                ? l.machine_status
                : "Tự động",
            verifyType: l.verify_type || "Mã QR Động",
            source: l.source === "manual" ? "manual" : "machine",
            note: l.note,
          }));
          const next = [...serverMapped, ...withoutDay];
          try {
            localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(next));
          } catch {}
          return next;
        });
      } else {
        await handleReloadRawLogs({ silent: true });
      }

      showToast(
        hasAnyPunchInput
          ? `Đã cập nhật giờ vào/ra thành công cho [${adjustPunchModal.employeeCode}] ${adjustPunchModal.employeeName} ngày ${dateStr}!`
          : `Đã lưu để trống (xóa dữ liệu chấm công) cho [${adjustPunchModal.employeeCode}] ${adjustPunchModal.employeeName} ngày ${dateStr}!`
      );
      setAdjustPunchModal((prev) => ({ ...prev, isOpen: false, isSaving: false }));
      if (onRefreshData) await onRefreshData();
    } catch (err) {
      console.error("Lỗi cập nhật giờ vào ra:", err);
      showToast(
        err instanceof Error ? err.message : "Lỗi kết nối khi lưu điều chỉnh giờ chấm công.",
        "error"
      );
      setAdjustPunchModal((prev) => ({ ...prev, isSaving: false }));
    }
  };

  // Trạng thái tính toán công
  const [isCalculating, setIsCalculating] = useState(false);

  // HÀM TÍNH TOÁN LẠI CÔNG THÁNG (Sync Service Engine - Đọc và ghi đồng bộ Supabase)
  const handleCalculateMonthlyAttendance = async () => {
    setIsCalculating(true);
    try {
      const monthStr = `${reportYear}-${String(reportMonth).padStart(2, "0")}`;
      const res = await fetch("/api/cham-cong/tinh-toan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: monthStr,
          departmentId: selectedDeptFilter !== "all" ? selectedDeptFilter : undefined,
        }),
      });

      // Tự động kéo lại dữ liệu mới nhất từ 2 màn hình Dữ liệu vào/ra & Chấm công vắng
      const [rawRes, leaveRes] = await Promise.all([
        fetch(`/api/cham-cong/nhat-ky-cham-cong?month=${monthStr}&preserveAll=true`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch(`/api/cham-cong/don-nghi-phep?month=${monthStr}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (rawRes && Array.isArray(rawRes.logs)) {
        const mappedLogs: ErpRawPunchLog[] = rawRes.logs.map((l: ApiPunchLog) => ({
          id: l.id,
          employeeId: l.employee_id,
          employeeCode: l.employee_code || "NV",
          employeeName: l.employee_name,
          department: l.department || "Văn phòng",
          date: l.date,
          time: l.time,
          device: "QR Chấm Công",
          machineStatus: l.machine_status || "Tự động",
          verifyType: l.verify_type || "Mã QR Động",
          source: l.source || "machine",
          note: l.note,
        }));
        setRawPunchLogs(mappedLogs);
        try {
          localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(mappedLogs));
        } catch {}
      }

      if (leaveRes && Array.isArray(leaveRes.leaves)) {
        const mappedLeaves: ErpAbsenceRecord[] = leaveRes.leaves.map((l: ApiLeaveRecord) => ({
          id: l.id,
          employeeId: l.employee_id,
          employeeCode: l.employee_code || "NV",
          employeeName: l.employee_name,
          department: l.department || "Văn phòng",
          absenceTypeCode: l.leave_type,
          absenceTypeName: l.leave_type_name,
          fromDate: l.from_date,
          toDate: l.to_date,
          session: l.session,
          daysCount: l.days_count,
          isPaidLeave: l.is_paid_leave,
          reason: l.reason,
          status: normalizeAbsenceStatus(l.status),
        }));
        setAbsenceRecords(mappedLeaves);
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(mappedLeaves));
        } catch {}
      }

      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (onRefreshData) onRefreshData();
        showToast(
          `Đã đồng bộ & tính toán lại công thành công: ${data.result?.total_work_days ?? 0} ngày công cho ${data.result?.total_employees ?? validEmployees.length} nhân sự (Tháng ${monthStr})!`
        );
      } else {
        const errJson = await res.json().catch(() => ({}));
        showToast(errJson?.error || errJson?.message || "Không thể tính lại công tháng từ máy chủ.", "error");
      }
    } catch (err: unknown) {
      showToast("Lỗi khi tính toán lại công: " + ((err instanceof Error ? err.message : undefined) || "Lỗi kết nối"), "error");
    } finally {
      setIsCalculating(false);
    }
  };

  // Xuất file Excel Nhật ký Dữ liệu vào/ra thô (Chống CSV/Excel formula injection & xuất đúng danh sách đã lọc)
  const handleExportRawLogsExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Nhat_Ky_Vao_Ra_Tho");

      sheet.addRow([`NHẬT KÝ DỮ LIỆU VÀO / RA THÔ (RAW PUNCH LOGS - BAN ĐẦU)`]);
      sheet.addRow([`Khoảng thời gian: ${rawFromDate} đến ${rawToDate} | Ngày xuất: ${new Date().toLocaleDateString("vi-VN")}`]);
      sheet.addRow([]);

      if (rawViewMode === "daily") {
        if (isSingleEmployee && (treeSelectedEmp || rawLogSelectedEmp)) {
          sheet.addRow([
            "STT",
            "Ngày Quẹt",
            "Thứ",
            "Ca Phân Công",
            "Ca Nhận Diện Thực Tế",
            "Thời Gian Vào",
            "Thời Gian Ra",
            "Thời Lượng Tổng",
            "Giờ Chuẩn",
            "Làm Thêm Giờ (OT)",
            "Cảnh Báo Pháp Lý (BLLĐ & BHXH)",
            "Thiết Bị / Điểm Quẹt",
            "Trạng Thái Ca",
            "Ghi Chú Phân Ca",
          ]);
          displayedGroupedDailyPunchRecords.forEach((r, idx) => {
            sheet.addRow([
              idx + 1,
              r.date,
              r.dayOfWeek,
              sanitizeExcelCell(`${r.scheduledShiftCode || "HC"} [${r.scheduledTimeRange || "08:00 - 17:00"}]`),
              sanitizeExcelCell(
                r.isUnscheduledOt
                  ? (r.isNightWork ? `Tăng ca đêm (${r.otHoursText})` : `Tăng ca ngoài lịch (${r.otHoursText})`)
                  : `${r.actualShiftCode || "HC"} [${r.actualTimeRange || "08:00 - 17:00"}]`
              ),
              sanitizeExcelCell(r.inTime || "-"),
              sanitizeExcelCell(r.outTime || "-"),
              sanitizeExcelCell(r.durationText),
              sanitizeExcelCell(r.standardHoursText),
              sanitizeExcelCell(r.otMinutes > 0 ? r.otHoursText : "0h"),
              sanitizeExcelCell(
                r.isOver14DaysUnpaid
                  ? `CẢNH BÁO BHXH: NGHỈ KL ${r.unpaidDaysInMonth}/14 NGÀY (DỪNG ĐÓNG BHXH KHOẢN 3 Đ.85)`
                  : r.isOverLimit12h
                  ? "CẢNH BÁO BLLĐ: VƯỢT TRẦN >12H/NGÀY (KHOẢN 2 ĐIỀU 107 BLLĐ 2019)"
                  : "Hợp lệ"
              ),
              sanitizeExcelCell(r.device),
              sanitizeExcelCell(r.statusBadge.label + (r.statusBadge.subLabel ? ` (${r.statusBadge.subLabel})` : "")),
              sanitizeExcelCell(r.shiftNote || r.inLog?.note || r.outLog?.note || ""),
            ]);
          });
        } else {
          sheet.addRow([
            "STT",
            "Mã NV / Số ID",
            "Họ và Tên",
            "Phòng Ban",
            "Ngày Quẹt",
            "Thứ",
            "Ca Phân Công",
            "Ca Nhận Diện Thực Tế",
            "Thời Gian Vào",
            "Thời Gian Ra",
            "Thời Lượng Tổng",
            "Giờ Chuẩn",
            "Làm Thêm Giờ (OT)",
            "Cảnh Báo Pháp Lý (BLLĐ & BHXH)",
            "Thiết Bị / Điểm Quẹt",
            "Trạng Thái Ca",
            "Ghi Chú Phân Ca",
          ]);
          displayedGroupedDailyPunchRecords.forEach((r, idx) => {
            sheet.addRow([
              idx + 1,
              sanitizeExcelCell(r.employeeCode),
              sanitizeExcelCell(r.employeeName),
              sanitizeExcelCell(r.department),
              r.date,
              r.dayOfWeek,
              sanitizeExcelCell(`${r.scheduledShiftCode || "HC"} [${r.scheduledTimeRange || "08:00 - 17:00"}]`),
              sanitizeExcelCell(
                r.isUnscheduledOt
                  ? (r.isNightWork ? `Tăng ca đêm (${r.otHoursText})` : `Tăng ca ngoài lịch (${r.otHoursText})`)
                  : `${r.actualShiftCode || "HC"} [${r.actualTimeRange || "08:00 - 17:00"}]`
              ),
              sanitizeExcelCell(r.inTime || "-"),
              sanitizeExcelCell(r.outTime || "-"),
              sanitizeExcelCell(r.durationText),
              sanitizeExcelCell(r.standardHoursText),
              sanitizeExcelCell(r.otMinutes > 0 ? r.otHoursText : "0h"),
              sanitizeExcelCell(
                r.isOver14DaysUnpaid
                  ? `CẢNH BÁO BHXH: NGHỈ KL ${r.unpaidDaysInMonth}/14 NGÀY (DỪNG ĐÓNG BHXH KHOẢN 3 Đ.85)`
                  : r.isOverLimit12h
                  ? "CẢNH BÁO BLLĐ: VƯỢT TRẦN >12H/NGÀY (KHOẢN 2 ĐIỀU 107 BLLĐ 2019)"
                  : "Hợp lệ"
              ),
              sanitizeExcelCell(r.device),
              sanitizeExcelCell(r.statusBadge.label + (r.statusBadge.subLabel ? ` (${r.statusBadge.subLabel})` : "")),
              sanitizeExcelCell(r.shiftNote || r.inLog?.note || r.outLog?.note || ""),
            ]);
          });
        }
      } else {
        sheet.addRow([
          "STT",
          "Mã NV / Số ID",
          "Họ và Tên",
          "Phòng Ban",
          "Ngày Quẹt",
          "Thời Gian (hh:mm:ss)",
          "Thiết Bị / Điểm Chấm Công",
          "Trạng Thái Máy",
          "Kiểu Xác Thực",
          "Ghi Chú",
        ]);

        filteredRawLogs.forEach((r, idx) => {
          sheet.addRow([
            idx + 1,
            sanitizeExcelCell(r.employeeCode),
            sanitizeExcelCell(r.employeeName),
            sanitizeExcelCell(r.department),
            r.date,
            r.time,
            sanitizeExcelCell(r.device && (r.device.includes("QR") || r.device.includes("Kiosk")) ? "QR Chấm Công" : (r.device || "QR Chấm Công")),
            sanitizeExcelCell(r.machineStatus),
            sanitizeExcelCell(r.verifyType),
            sanitizeExcelCell(r.note || ""),
          ]);
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Nhat_Ky_Vao_Ra_Tho_${rawFromDate}_${rawToDate}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã xuất nhật ký quẹt thẻ thô ra Excel thành công!");
    } catch (err) {
      showToast("Lỗi khi xuất file Excel!", "error");
    }
  };

  // =========================================================================
  // XỬ LÝ DỮ LIỆU TAB "TỔNG HỢP BÁO CÁO" (Processed Attendance - Kết quả tính công)
  // Gom toàn bộ "Dữ liệu vào/ra" thô, ghép ca theo cặp "Vào đầu - Ra cuối", đối chiếu Ca & Lịch trình
  // =========================================================================

  // Danh sách dòng chi tiết cho Báo Cáo Tổng Hợp (Chuẩn 16 cột + STT của TAS-ERP)
  const detailedReportRows = useMemo(() => {
    const fromParts = reportFromDate.split("-").map(Number);
    const toParts = reportToDate.split("-").map(Number);

    const startDate = new Date(fromParts[0] || reportYear, (fromParts[1] || reportMonth) - 1, fromParts[2] || 1);
    const endDate = new Date(toParts[0] || reportYear, (toParts[1] || reportMonth) - 1, toParts[2] || 30);

    const dates: string[] = [];
    const curr = new Date(startDate);
    let count = 0;
    while (curr <= endDate && count < 31) {
      const y = curr.getFullYear();
      const m = String(curr.getMonth() + 1).padStart(2, "0");
      const d = String(curr.getDate()).padStart(2, "0");
      dates.push(`${y}-${m}-${d}`);
      curr.setDate(curr.getDate() + 1);
      count++;
    }

    const dayNames = ["CN", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy"];
    const rows: {
      id: string;
      stt: number;
      employeeId: string;
      employeeCode: string;
      employeeName: string;
      department: string;
      date: string;
      dateDisplay: string;
      dayOfWeek: string;
      shiftCode: string;
      timeIn: string;
      timeOut: string;
      pairs?: Array<{ inTime: string; outTime?: string }>;
      workMinutes: number;
      ovtHours: number;
      lateMinutes: number;
      earlyMinutes: number;
      workHours: number;
      workDay: number;
      note: string;
      khongCC: string;
      scheduledShiftCode: string;
      scheduledShiftName: string;
      scheduledShiftTime: string;
      isScheduledDayOff: boolean;
      mismatchError: ShiftMismatchError | null;
      hasShiftError: boolean;
      isResolvedByManager: boolean;
      managerNote?: string;
      isReminded: boolean;
      remindedAt?: string;
    }[] = [];

    let stt = 1;
    const vnTodayStr = getVnDateString();

    validEmployees.forEach((emp) => {
      const empWrapped = rawPunchLogs
        .filter((p) =>
          doesEmployeeMatchPunch(
            { id: emp.id, employee_code: emp.employee_code, attendance_code: emp.attendance_code, username: emp.username },
            { employee_id: p.employeeId, employee_code: p.employeeCode, employee_name: p.employeeName }
          )
        )
        .map((orig) => ({
          id: orig.id,
          employee_id: orig.employeeId,
          employee_code: orig.employeeCode,
          employee_name: orig.employeeName,
          date: orig.date,
          time: orig.time,
          machine_status: orig.machineStatus,
          orig,
        }));

      const empShiftByDate = new Map<string, ShiftRuleConfig>();
      const empNightShiftDates = new Set<string>();
      const empApprovedLeaveByDate = new Map<string, string | null>();
      let empPairingMode: PairingMode | string = "Vào đầu - Ra cuối";
      for (const ds of Array.from(new Set(empWrapped.map((p) => p.date)))) {
        const [y, m, d] = ds.split("-").map(Number);
        const sRes = getEmployeeShiftForDate(emp.id || "", new Date(y, m - 1, d), null, null);
        const sObj = sRes.scheduledShiftObj || sRes.shiftObj;
        if (sObj) {
          empShiftByDate.set(ds, sObj);
          if (sObj.pairingMode) empPairingMode = sObj.pairingMode;
        }
        const sm = parseTimeStrToMinutes(sObj?.firstHalfStart);
        const em = parseTimeStrToMinutes(sObj?.secondHalfEnd);
        if (sm !== null && em !== null && em <= sm) {
          empNightShiftDates.add(ds);
        }
        const abs = absenceRecords.find(
          (a) =>
            a.status === "Đã duyệt" &&
            a.fromDate <= ds &&
            ds <= a.toDate &&
            doesEmployeeMatchPunch(
              { id: emp.id, employee_code: emp.employee_code, attendance_code: emp.attendance_code, username: emp.username },
              { employee_id: a.employeeId, employee_code: a.employeeCode }
            )
        );
        if (abs?.session) {
          empApprovedLeaveByDate.set(ds, abs.session);
        }
      }

      const pairedByDateMap = groupEmployeePunchesByDayWithOvernight(empWrapped, {
        pairingMode: empPairingMode,
        nightShiftDates: empNightShiftDates,
        shiftByDate: empShiftByDate,
        approvedLeaveSessionByDate: empApprovedLeaveByDate,
      });

      dates.forEach((dateStr) => {
        const parts = dateStr.split("-");
        const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const dayIdx = dateObj.getDay();
        const dayOfWeek = dayNames[dayIdx];
        const dateDisplay = `${parts[2]}/${parts[1]}/${parts[0]}`;

        const pairedDay = pairedByDateMap.get(dateStr);
        const empPunches = pairedDay
          ? pairedDay.pairs.flatMap((pr) => (pr.outLog ? [pr.inLog.orig, pr.outLog.orig] : [pr.inLog.orig]))
          : [];

        const foundAtt = attendanceRecords.find(
          (r) =>
            doesEmployeeMatchPunch(
              { id: emp.id, employee_code: emp.employee_code, attendance_code: emp.attendance_code, username: emp.username },
              { employee_id: r.employee_id, employee_code: r.employee_code }
            ) && r.date === dateStr
        );

        const absFound = absenceRecords.find(
          (a) =>
            doesEmployeeMatchPunch(
              { id: emp.id, employee_code: emp.employee_code, attendance_code: emp.attendance_code, username: emp.username },
              { employee_id: a.employeeId, employee_code: a.employeeCode }
            ) &&
            a.fromDate <= dateStr &&
            a.toDate >= dateStr &&
            a.status !== "Từ chối"
        );

        let timeIn = "";
        let timeOut = "";
        let workMinutes = 0;
        let ovtHours = 0;
        let lateMinutes = 0;
        let earlyMinutes = 0;
        let workHours = 0;
        let workDay = 0;
        let note = "";
        let khongCC = "";

        const missedMorningOutTime = pairedDay?.missedMorningOutLog?.time || null;
        const missedAfternoonOutTime = pairedDay?.missedAfternoonOutLog?.time || null;
        const missedAfternoonMorningOut = missedAfternoonOutTime ? (pairedDay?.pairs?.[0]?.outLog?.time?.slice(0, 5) || "") : "";
        const missedMiddayOut = Boolean(pairedDay?.missedMiddayOut);
        const missedMiddayAfternoonIn = missedMiddayOut ? (pairedDay?.pairs?.[1]?.inLog?.time?.slice(0, 5) || "") : "";
        const hasOpenExtraPairRpt = Boolean(
          pairedDay?.pairs &&
            pairedDay.pairs.length > 1 &&
            pairedDay.pairs[pairedDay.pairs.length - 1].inLog?.time &&
            !pairedDay.pairs[pairedDay.pairs.length - 1].outLog
        );
        const openExtraInTimeRpt = hasOpenExtraPairRpt
          ? (pairedDay?.pairs?.[pairedDay.pairs.length - 1]?.inLog?.time || null)
          : null;

        if (pairedDay) {
          timeIn = pairedDay.effectiveIn?.time.slice(0, 5) || "";
          timeOut = pairedDay.effectiveOut?.time.slice(0, 5) || "";
          if (missedMorningOutTime) {
            khongCC = "Không quẹt vào sáng";
          } else if (missedAfternoonOutTime) {
            khongCC = "Không quẹt vào chiều";
          } else if (missedMiddayOut) {
            khongCC = "Không quẹt ra trưa";
          } else if (hasOpenExtraPairRpt) {
            khongCC = dateStr === vnTodayStr ? "Chưa quẹt ra" : "Không quẹt ra";
          } else if (timeIn && !timeOut) {
            khongCC = dateStr === vnTodayStr ? "Chưa quẹt ra" : "Không quẹt ra";
          } else if (!timeIn && timeOut) {
            khongCC = "Không quẹt vào";
          }
        } else if (empPunches.length > 0) {
          timeIn = empPunches[0]?.time.slice(0, 5) || "";
          timeOut = empPunches.length > 1 ? empPunches[empPunches.length - 1].time.slice(0, 5) : "";
        } else if (foundAtt && (foundAtt.check_in_time || foundAtt.check_out_time)) {
          timeIn = (foundAtt.check_in_time || "").slice(0, 5);
          timeOut = (foundAtt.check_out_time || "").slice(0, 5);
          if (!timeIn && !timeOut) khongCC = "Không CC cả ngày";
          else if (!timeIn) khongCC = "Không quẹt vào";
          else if (!timeOut) khongCC = "Không quẹt ra";
        }

        const rowId = `${emp.id}_${dateStr}`;
        const override = managerShiftOverrides[rowId];
        if (override) {
          if (override.timeIn !== undefined && override.timeIn !== "") timeIn = override.timeIn;
          if (override.timeOut !== undefined && override.timeOut !== "") timeOut = override.timeOut;
        }

        const absLeaveArg =
          absFound && absFound.status === "Đã duyệt"
            ? {
                session: absFound.session || "Cả ngày",
                workWeight: absFound.session === "Buổi sáng" || absFound.session === "Buổi chiều" ? 0.5 : 1.0,
                isPaidLeave: absFound.isPaidLeave !== false,
              }
            : null;
        const {
          plannedCode,
          isDayOff,
          shiftObj: initialShiftObj,
          scheduledShiftCode,
          scheduledShiftObj,
          isScheduledDayOff,
          mismatchError,
        } = getEmployeeShiftForDate(emp.id, dateObj, timeIn, timeOut, emp.employee_code, absLeaveArg, missedMorningOutTime, openExtraInTimeRpt);

        let shiftCode = override?.shiftCode || plannedCode;
        const shiftObj = override?.shiftCode
          ? shifts.find((s) => s.code === override.shiftCode) || initialShiftObj
          : initialShiftObj;
        const rptStartHHmm = (shiftObj?.firstHalfStart || "07:30").slice(0, 5);
        const rptMiddayOutHHmm = (
          shiftObj?.firstHalfEnd && shiftObj.firstHalfEnd !== "00:00:00"
            ? shiftObj.firstHalfEnd
            : shiftObj?.secondHalfEnd || "11:30"
        ).slice(0, 5);
        const rptAfternoonInHHmm = (
          shiftObj?.secondHalfStart && shiftObj.secondHalfStart !== "00:00:00"
            ? shiftObj.secondHalfStart
            : shiftObj?.firstHalfStart || "13:00"
        ).slice(0, 5);
        const rptEndHHmm = (shiftObj?.secondHalfEnd || "17:00").slice(0, 5);
        const openInRptM = parseTimeStrToMinutes(openExtraInTimeRpt);
        const rptEndM = parseTimeStrToMinutes(rptEndHHmm);
        const isValidFutureRptEnd = Boolean(
          openInRptM !== null &&
            rptEndM !== null &&
            (rptEndM > openInRptM || Boolean(pairedDay?.isNightShiftCrossDay))
        );
        const morningStartForMissedStr = missedMorningOutTime ? rptStartHHmm : undefined;
        if (missedMorningOutTime && morningStartForMissedStr) {
          khongCC = `Quên vào lúc ${morningStartForMissedStr}`;
        } else if (missedAfternoonOutTime) {
          khongCC = `Quên vào lúc ${rptAfternoonInHHmm}`;
        } else if (missedMiddayOut) {
          khongCC = `Quên ra lúc ${rptMiddayOutHHmm}`;
        } else if (hasOpenExtraPairRpt && openExtraInTimeRpt) {
          khongCC = isValidFutureRptEnd
            ? dateStr === vnTodayStr
              ? `Chưa ra lúc ${rptEndHHmm}`
              : `Quên ra lúc ${rptEndHHmm}`
            : dateStr === vnTodayStr
            ? `Chưa ra lượt ${pairedDay?.pairs.length}`
            : `Quên ra lượt ${pairedDay?.pairs.length}`;
        } else if (timeIn && !timeOut) {
          khongCC = dateStr === vnTodayStr ? `Chưa ra lúc ${rptEndHHmm}` : `Quên ra lúc ${rptEndHHmm}`;
        } else if (!timeIn && timeOut) {
          khongCC = `Quên vào lúc ${rptStartHHmm}`;
        }

        const effectiveMismatchError: ShiftMismatchError | null =
          missedMorningOutTime &&
          !override &&
          (!mismatchError ||
            mismatchError.type === "late_severe" ||
            mismatchError.type === "wrong_shift" ||
            mismatchError.type === "late_or_early")
            ? {
                type: "missing_punch",
                severity: "warning",
                title: "Quên quẹt vào",
                message: `Quên vào lúc ${rptStartHHmm} ca [${shiftCode}] (Ra trưa: ${missedMorningOutTime.slice(0, 5)} • Chiều: ${timeIn} → ${timeOut}).`,
                details: `Nhân viên quên quẹt vào đầu ca sáng lúc ${rptStartHHmm}, có lượt quẹt ra nghỉ trưa lúc ${missedMorningOutTime.slice(0, 5)} và cặp vào/ra ca chiều (${timeIn} → ${timeOut}).`,
                scheduledShiftCode: scheduledShiftCode || shiftCode || "HC",
                scheduledShiftName: scheduledShiftObj?.name || shiftObj?.name || "Ca chuẩn",
                scheduledTimeRange: scheduledShiftObj
                  ? `${scheduledShiftObj.firstHalfStart.slice(0, 5)} - ${scheduledShiftObj.secondHalfEnd.slice(0, 5)}`
                  : "07:30 - 17:00",
                actualTimeRange: `${timeIn || "--:--"} - ${timeOut || "--:--"}`,
                timeIn: timeIn || null,
                timeOut: timeOut || null,
              }
            : missedMiddayOut && !override && !mismatchError
            ? {
                type: "missing_punch",
                severity: "warning",
                title: "Quên quẹt ra",
                message: `Quên ra lúc ${rptMiddayOutHHmm} ca [${shiftCode}] (Sáng vào: ${timeIn} • Chiều: ${missedMiddayAfternoonIn || "--:--"} → ${timeOut}).`,
                details: `Nhân viên đã vào ca sáng lúc ${timeIn}, quên quẹt ra nghỉ trưa lúc ${rptMiddayOutHHmm}, và có cặp vào/ra ca chiều (${missedMiddayAfternoonIn || "--:--"} → ${timeOut}).`,
                scheduledShiftCode: scheduledShiftCode || shiftCode || "HC",
                scheduledShiftName: scheduledShiftObj?.name || shiftObj?.name || "Ca chuẩn",
                scheduledTimeRange: scheduledShiftObj
                  ? `${scheduledShiftObj.firstHalfStart.slice(0, 5)} - ${scheduledShiftObj.secondHalfEnd.slice(0, 5)}`
                  : "07:30 - 17:00",
                actualTimeRange: `${timeIn || "--:--"} - ${timeOut || "--:--"}`,
                timeIn: timeIn || null,
                timeOut: timeOut || null,
              }
            : missedAfternoonOutTime &&
              !override &&
              (!mismatchError ||
                mismatchError.type === "early_severe" ||
                mismatchError.type === "wrong_shift" ||
                mismatchError.type === "late_or_early")
            ? {
                type: "missing_punch",
                severity: "warning",
                title: "Quên quẹt vào",
                message: `Quên vào lúc ${rptAfternoonInHHmm} ca [${shiftCode}] (Sáng: ${timeIn} → ${missedAfternoonMorningOut || "--:--"} • Ra về: ${missedAfternoonOutTime.slice(0, 5)}).`,
                details: `Nhân viên đã chấm đủ ca sáng (${timeIn} → ${missedAfternoonMorningOut || "--:--"}), quên quẹt vào đầu ca chiều lúc ${rptAfternoonInHHmm} và có lượt quẹt ra về lúc ${missedAfternoonOutTime.slice(0, 5)}.`,
                scheduledShiftCode: scheduledShiftCode || shiftCode || "HC",
                scheduledShiftName: scheduledShiftObj?.name || shiftObj?.name || "Ca chuẩn",
                scheduledTimeRange: scheduledShiftObj
                  ? `${scheduledShiftObj.firstHalfStart.slice(0, 5)} - ${scheduledShiftObj.secondHalfEnd.slice(0, 5)}`
                  : "07:30 - 17:00",
                actualTimeRange: `${timeIn || "--:--"} - ${timeOut || "--:--"}`,
                timeIn: timeIn || null,
                timeOut: timeOut || null,
              }
            : mismatchError;

        const isResolvedByManager = Boolean(override);
        const hasShiftError = Boolean(effectiveMismatchError && !isResolvedByManager);
        const remindedInfo = remindedRecords[rowId];
        const isReminded = Boolean(remindedInfo);
        const remindedAt = remindedInfo?.remindedAt;

        const hasPunch = Boolean(timeIn || timeOut);
        const isHoliday = companyHolidays.some((h) => h.date === dateStr) || isDefaultVnHoliday(dateStr);
        const approvedLeave =
          absFound && absFound.status === "Đã duyệt"
            ? {
                workWeight: absFound.session === "Buổi sáng" || absFound.session === "Buổi chiều" ? 0.5 : 1.0,
                isPaidLeave:
                  absFound.isPaidLeave !== false &&
                  absFound.absenceTypeCode !== "RO" &&
                  absFound.absenceTypeCode !== "R0" &&
                  absFound.absenceTypeCode !== "KL" &&
                  absFound.absenceTypeCode !== "OM" &&
                  absFound.absenceTypeCode !== "TS",
                session: absFound.session || "Cả ngày",
              }
            : null;

        const ruleShift: ShiftRuleConfig = {
          code: shiftObj?.code || "HC",
          name: shiftObj?.name || "Hành chính",
          pairingMode: (shiftObj?.pairingMode as PairingMode) || "Vào đầu - Ra cuối",
          firstHalfStart: shiftObj?.firstHalfStart || "08:00:00",
          firstHalfEnd: shiftObj?.firstHalfEnd || "12:00:00",
          secondHalfStart: shiftObj?.secondHalfStart || "13:00:00",
          secondHalfEnd: shiftObj?.secondHalfEnd || "17:00:00",
          otStartTimeBeforeShift: shiftObj?.otStartTimeBeforeShift || shiftObj?.firstHalfStart || "08:00:00",
          otStartTimeAfterShift: shiftObj?.otStartTimeAfterShift || shiftObj?.secondHalfEnd || "17:00:00",
          allowLateMinutes: shiftObj?.allowLateMinutes ?? 5,
          allowEarlyMinutes: shiftObj?.allowEarlyMinutes ?? 5,
          breakTotalMinutes: shiftObj?.breakTotalMinutes ?? 60,
          minOtBeforeShift: shiftObj?.minOtBeforeShift ?? 60,
          minOtAfterShift: shiftObj?.minOtAfterShift ?? 30,
          workHours: shiftObj?.workHours ?? 8.0,
          workCoefficient: shiftObj?.workCoefficient ?? 1.0,
          singlePunchCounted: shiftObj?.singlePunchCounted ?? false,
          attendanceUnitMinutes: shiftObj?.attendanceUnitMinutes ?? 1,
          otUnitMinutes: shiftObj?.otUnitMinutes ?? 1,
          addBreakToWorkTime: shiftObj?.addBreakToWorkTime ?? false,
          allowOutNoDeduction: shiftObj?.allowOutNoDeduction ?? false,
        };

        const metrics = calculateUnifiedDayAttendance({
          inTime: timeIn || null,
          outTime: timeOut || null,
          pairs: pairedDay?.pairs.map((pr) => ({ inTime: pr.inLog.time, outTime: pr.outLog?.time })),
          missedMorningOutTime,
          missedAfternoonOutTime,
          missedMiddayOut,
          shift: ruleShift,
          isDayOff: !isHoliday && (isDayOff || dayIdx === 0),
          isHoliday,
          approvedLeave,
        });

        workMinutes = metrics.standardMinutes;
        workHours = metrics.workHours;
        ovtHours = metrics.otHours;
        workDay = metrics.workDay;
        lateMinutes = metrics.lateMinutes;
        earlyMinutes = metrics.earlyMinutes;

        if (hasPunch) {
          const formattedLeaveSession = absFound
            ? formatLeaveSessionForShift(absFound.session, shiftObj).label
            : "";
          const leaveSuffix = approvedLeave ? ` + Phép (${absFound?.absenceTypeCode || "P"} ${formattedLeaveSession})` : "";
          const isWrongShiftNote =
            !isHoliday &&
            !isDayOff &&
            Boolean(metrics.isUnscheduledOt || effectiveMismatchError?.type === "wrong_shift");
          const caPrefix = isHoliday ? "Đi làm Lễ (x3)" : isWrongShiftNote ? "Sai ca" : "Đúng ca";
          let detailSummary = "";
          if (missedMorningOutTime) {
            const afternoonIssueParts: string[] = [];
            if (lateMinutes > 0) afternoonIssueParts.push(`Đi muộn chiều ${lateMinutes}p`);
            if (earlyMinutes > 0) afternoonIssueParts.push(`Về sớm ${earlyMinutes}p`);
            const afternoonSuffix = afternoonIssueParts.length > 0 ? ` (${afternoonIssueParts.join(", ")})` : "";
            detailSummary = `Quên vào lúc ${rptStartHHmm} (Ra trưa: ${missedMorningOutTime.slice(0, 5)}) • Chiều: ${timeIn} → ${timeOut}${afternoonSuffix}`;
          } else if (missedAfternoonOutTime && timeIn && timeOut) {
            const issueParts: string[] = [];
            if (lateMinutes > 0) issueParts.push(`Đi muộn ${lateMinutes}p`);
            if (earlyMinutes > 0) issueParts.push(`Về sớm ${earlyMinutes}p`);
            const issueSuffix = issueParts.length > 0 ? ` (${issueParts.join(", ")})` : "";
            detailSummary = `Quên vào lúc ${rptAfternoonInHHmm} (Sáng: ${timeIn} → ${missedAfternoonMorningOut || "--:--"} • Ra về: ${missedAfternoonOutTime.slice(0, 5)})${issueSuffix}`;
          } else if (missedMiddayOut && timeIn && timeOut) {
            const issueParts: string[] = [];
            if (lateMinutes > 0) issueParts.push(`Đi muộn ${lateMinutes}p`);
            if (earlyMinutes > 0) issueParts.push(`Về sớm ${earlyMinutes}p`);
            const issueSuffix = issueParts.length > 0 ? ` (${issueParts.join(", ")})` : "";
            detailSummary = `Quên ra lúc ${rptMiddayOutHHmm} (Sáng vào: ${timeIn} • Chiều: ${missedMiddayAfternoonIn || "--:--"} → ${timeOut})${issueSuffix}`;
          } else if (hasOpenExtraPairRpt && openExtraInTimeRpt && timeIn && timeOut) {
            const issueParts: string[] = [];
            if (lateMinutes > 0) issueParts.push(`Đi muộn ${lateMinutes}p`);
            if (earlyMinutes > 0) issueParts.push(`Về sớm ${earlyMinutes}p`);
            const issueSuffix = issueParts.length > 0 ? ` (${issueParts.join(", ")})` : "";
            const missingOutRptText = isValidFutureRptEnd
              ? `Quên ra lúc ${rptEndHHmm}`
              : `Quên ra lượt ${pairedDay?.pairs.length}`;
            detailSummary = `${missingOutRptText} (Sáng: ${timeIn} → ${timeOut} • Vào lượt ${pairedDay?.pairs.length}: ${openExtraInTimeRpt.slice(0, 5)})${issueSuffix}`;
          } else if (lateMinutes > 0 && earlyMinutes > 0) {
            detailSummary = `Muộn ${lateMinutes}p, Sớm ${earlyMinutes}p`;
          } else if (lateMinutes > 0) {
            detailSummary = `Muộn ${lateMinutes}p`;
          } else if (earlyMinutes > 0) {
            detailSummary = `Sớm ${earlyMinutes}p`;
          } else if (isWrongShiftNote) {
            detailSummary = `Ngoài khung giờ ca ${shiftCode} (${timeIn || "--:--"} → ${timeOut || "--:--"})`;
          } else if (timeIn && !timeOut) {
            const isAutoClosedAfternoon = Boolean(approvedLeave?.isPaidLeave && approvedLeave.workWeight === 0.5 && workDay >= 1 && (absFound?.session || "").toLowerCase().includes("chiều"));
            const splitHalfIn = classifySinglePunchHalfOnSplitShift({ inTime: timeIn, outTime: null, shift: ruleShift, approvedLeaveSession: approvedLeave?.isPaidLeave ? absFound?.session : null });
            detailSummary = isAutoClosedAfternoon
              ? `Làm sáng (chốt ${rptMiddayOutHHmm})`
              : splitHalfIn?.kind === "afternoon_in"
              ? `Vào lượt 2 (Quên ra lúc ${rptEndHHmm}) • Sáng nghỉ KL`
              : `Quên ra lúc ${rptEndHHmm}`;
          } else if (timeOut && !timeIn) {
            const isAutoClosedMorning = Boolean(approvedLeave?.isPaidLeave && approvedLeave.workWeight === 0.5 && workDay >= 1 && (absFound?.session || "").toLowerCase().includes("sáng"));
            const splitHalfOut = classifySinglePunchHalfOnSplitShift({ inTime: null, outTime: timeOut, shift: ruleShift, approvedLeaveSession: approvedLeave?.isPaidLeave ? absFound?.session : null });
            detailSummary = isAutoClosedMorning
              ? `Làm chiều (chốt ${rptAfternoonInHHmm})`
              : splitHalfOut?.kind === "morning_out"
              ? `Quên vào lúc ${rptStartHHmm} (Ra ${timeOut}) • Chiều nghỉ KL`
              : `Quên vào lúc ${rptStartHHmm}`;
          }
          note = `${caPrefix}${leaveSuffix}${detailSummary ? ` • ${detailSummary}` : ""}`;
          if (approvedLeave) {
            khongCC = khongCC || `Phép ${approvedLeave.workWeight === 0.5 ? "0.5" : "1.0"} (${absFound?.absenceTypeCode || "P"})`;
          }
        } else if (isHoliday && !isDayOff && dayIdx !== 0) {
          shiftCode = plannedCode !== "OFF" ? plannedCode : "HC";
          note = "Nghỉ Lễ hưởng 100% lương";
        } else if (isDayOff || dayIdx === 0) {
          shiftCode = "-";
          note = dayIdx === 0 ? "Nghỉ CN" : "Nghỉ tuần";
          khongCC = "";
        } else if (absFound && absFound.status === "Đã duyệt") {
          const absType = absenceTypes.find((t) => t.code === absFound.absenceTypeCode) || absenceTypes.find((t) => t.name === absFound.absenceTypeName);
          shiftCode = plannedCode !== "OFF" ? plannedCode : "HC";
          note = approvedLeave?.isPaidLeave
            ? (absFound.reason ? `Nghỉ ${absFound.reason} (${absFound.absenceTypeCode})` : `Nghỉ ${absType?.name || absFound.absenceTypeName} (${absFound.absenceTypeCode})`)
            : (absFound.reason ? `Nghỉ ${absFound.reason} (${absFound.absenceTypeCode} - Không lương)` : `Nghỉ ${absType?.name || absFound.absenceTypeName} (${absFound.absenceTypeCode} - Không lương)`);
          khongCC = `Vắng (${absFound.absenceTypeCode})`;
        } else if (absFound && absFound.status === "Chờ duyệt") {
          shiftCode = plannedCode !== "OFF" ? plannedCode : "HC";
          note = `Đơn nghỉ ${absFound.absenceTypeName} (Chờ duyệt)`;
          khongCC = `Chờ duyệt (${absFound.absenceTypeCode})`;
        } else {
          shiftCode = plannedCode;
          if (dateStr <= vnTodayStr) {
            note = "Chưa chấm công";
            khongCC = "Chưa có dữ liệu";
          }
        }

        rows.push({
          id: `${emp.id}_${dateStr}`,
          stt: stt++,
          employeeId: emp.id,
          employeeCode: emp.employee_code || "NV",
          employeeName: emp.full_name,
          department: emp.department || "Văn phòng",
          date: dateStr,
          dateDisplay,
          dayOfWeek,
          shiftCode,
          timeIn,
          timeOut,
          pairs: pairedDay
            ? [
                ...(pairedDay.missedMorningOutLog
                  ? [{ inTime: "", outTime: pairedDay.missedMorningOutLog.time.slice(0, 5) }]
                  : []),
                ...pairedDay.pairs.map((pr) => ({
                  inTime: pr.inLog.time.slice(0, 5),
                  outTime: pr.outLog?.time ? pr.outLog.time.slice(0, 5) : "",
                })),
                ...(pairedDay.missedAfternoonOutLog
                  ? [{ inTime: "", outTime: pairedDay.missedAfternoonOutLog.time.slice(0, 5) }]
                  : []),
              ]
            : undefined,
          workMinutes,
          ovtHours,
          lateMinutes,
          earlyMinutes,
          workHours,
          workDay,
          note,
          khongCC,
          scheduledShiftCode,
          scheduledShiftName: scheduledShiftObj?.name || "Ca chuẩn",
          scheduledShiftTime: scheduledShiftObj
            ? `${scheduledShiftObj.firstHalfStart.slice(0, 5)} - ${scheduledShiftObj.secondHalfEnd.slice(0, 5)}`
            : "08:00 - 17:00",
          isScheduledDayOff,
          mismatchError: effectiveMismatchError,
          hasShiftError,
          isResolvedByManager,
          managerNote: override?.note,
          isReminded,
          remindedAt,
        });
      });
    });

    return rows;
  }, [validEmployees, rawPunchLogs, attendanceRecords, absenceRecords, assignments, schedules, shifts, absenceTypes, reportFromDate, reportToDate, reportMonth, reportYear, managerShiftOverrides, remindedRecords]);

  // Danh sách các ngày vắng không chấm công (chưa quẹt thẻ và chưa có đơn được duyệt)
  const unpunchedAbsenceDays = useMemo(() => {
    return detailedReportRows
      .filter((r) => {
        if (r.date > todayStr) return false;
        // Loại bỏ tuyệt đối ngày nghỉ tuần (Chủ Nhật) và ngày nghỉ quy định theo lịch trình (OFF)
        const dateParts = r.date.split("-");
        if (dateParts.length >= 3) {
          const dObj = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
          if (dObj.getDay() === 0) return false; // Chủ Nhật mặc định là ngày nghỉ tuần, không yêu cầu xin nghỉ
        }
        if (r.dayOfWeek === "CN" || r.dayOfWeek === "Chủ Nhật" || r.isScheduledDayOff || r.shiftCode === "OFF" || r.shiftCode === "-") return false;
        const isUnpunched =
          !r.timeIn &&
          !r.timeOut &&
          (r.note === "Vắng không phép" || r.note === "Chưa chấm công" || r.khongCC === "Không CC cả ngày" || r.khongCC === "Chưa có dữ liệu");
        if (!isUnpunched) return false;

        const hasAbsence = absenceRecords.some(
          (a) =>
            (a.employeeId === r.employeeId ||
              (r.employeeCode &&
                (a.employeeCode || "").trim().toLowerCase() ===
                  r.employeeCode.trim().toLowerCase())) &&
            a.fromDate <= r.date &&
            a.toDate >= r.date
        );
        if (hasAbsence) return false;

        if (!isAdmin && user) {
          const isOwn =
            r.employeeId === user.id ||
            (user.employee_code && r.employeeCode === user.employee_code);
          if (!isOwn) return false;
        }
        if (treeSelectedEmp) {
          if (
            r.employeeId !== treeSelectedEmp.id &&
            r.employeeCode !== treeSelectedEmp.employee_code
          )
            return false;
        } else if (treeSelectedDept) {
          if (
            (r.department || "").trim().toLowerCase() !==
            treeSelectedDept.trim().toLowerCase()
          )
            return false;
        }

        return true;
      })
      .map((r) => {
        const relatedAbs = absenceRecords.find(
          (a) =>
            (a.employeeId === r.employeeId ||
              (r.employeeCode &&
                (a.employeeCode || "").trim().toLowerCase() ===
                  r.employeeCode.trim().toLowerCase())) &&
            a.fromDate <= r.date &&
            a.toDate >= r.date
        );
        const empReason = relatedAbs?.reason || "";
        return {
          id: `unpunched_${r.employeeId}_${r.date}`,
          employeeId: r.employeeId,
          employeeCode: r.employeeCode,
          employeeName: r.employeeName,
          department: r.department,
          date: r.date,
          dateDisplay: r.dateDisplay,
          dayOfWeek: r.dayOfWeek,
          shiftCode: r.shiftCode,
          reason: empReason || "Không có quẹt thẻ vào/ra cả ngày (Hệ thống phát hiện tự động)",
          employeeReason: empReason,
          hasEmployeeNote: Boolean(empReason),
          absenceTypeCode: relatedAbs?.absenceTypeCode || "P",
          absenceTypeName: relatedAbs?.absenceTypeName || "Nghỉ phép",
          isPaidLeave: relatedAbs?.isPaidLeave,
          session: relatedAbs?.session || "Cả ngày",
          status: "Chờ duyệt vắng" as const,
        };
      });
  }, [
    detailedReportRows,
    todayStr,
    absenceRecords,
    isAdmin,
    user,
    treeSelectedEmp,
  ]);

  // Đếm số đơn chờ duyệt và số ngày vắng cần xử lý
  const pendingLeavesCount = useMemo(() => {
    return filteredAbsenceRecords.filter((r) => r.status === "Chờ duyệt").length;
  }, [filteredAbsenceRecords]);

  const totalActionRequiredCount = pendingLeavesCount + unpunchedAbsenceDays.length;

  // Danh sách các ngày vắng hiển thị theo bộ lọc tab hiện tại
  const visibleUnpunchedItems = useMemo(() => {
    if (!isAdmin) return [];
    if (absenceTabFilter === "records" || absenceTabFilter === "approved") return [];
    return unpunchedAbsenceDays;
  }, [isAdmin, absenceTabFilter, unpunchedAbsenceDays]);

  const handleToggleSelectUnpunched = (id: string) => {
    setSelectedUnpunchedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAllVisibleUnpunched = () => {
    const visibleIds = visibleUnpunchedItems.map((item) => item.id);
    if (selectedUnpunchedIds.length === visibleIds.length && visibleIds.length > 0) {
      setSelectedUnpunchedIds([]);
    } else {
      setSelectedUnpunchedIds(visibleIds);
    }
  };

  // Dọn dẹp ID chọn nếu không còn tồn tại trong danh sách
  useEffect(() => {
    if (selectedUnpunchedIds.length === 0) return;
    const currentVisibleIds = new Set(visibleUnpunchedItems.map((item) => item.id));
    setSelectedUnpunchedIds((prev) => prev.filter((id) => currentVisibleIds.has(id)));
  }, [visibleUnpunchedItems]);

  // Duyệt hàng loạt đơn vắng chưa chấm công (Batch Approval 1 cú click)
  const handleBatchApproveUnpunched = async (
    absenceCode: "P" | "RO" | "CT" | "OM",
    isPaid: boolean
  ) => {
    if (isCurrentPeriodLocked) {
      showToast(
        `Kỳ công ${currentAttendanceMonthLabel} đã được CHỐT & KHÓA. Không thể duyệt hàng loạt trong kỳ đã khóa.`,
        "error"
      );
      return;
    }
    const itemsToApprove = unpunchedAbsenceDays.filter((item) =>
      selectedUnpunchedIds.includes(item.id)
    );
    const lockedBatchItem = itemsToApprove.find((item) => isDateLocked(item.date));
    if (lockedBatchItem) {
      showToast(
        `Ngày ${lockedBatchItem.date} đã được CHỐT & KHÓA. Vui lòng bỏ chọn ngày đã khóa trước khi duyệt hàng loạt.`,
        "error"
      );
      return;
    }
    if (itemsToApprove.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 đơn để duyệt hàng loạt!", "error");
      return;
    }

    setIsBatchApproving(true);
    const targetAbs = absenceTypes.find((a) => a.code === absenceCode) || absenceTypes[0];
    const absName = targetAbs?.name || (isPaid ? "Nghỉ phép" : "Nghỉ không lương");

    const newRecords: ErpAbsenceRecord[] = itemsToApprove.map((item, idx) => {
      const userReason =
        item.employeeReason ||
        (item.reason && !item.reason.includes("Hệ thống phát hiện tự động") ? item.reason : "");
      const finalReason = userReason
        ? userReason
        : `Duyệt bù chấm công vắng ngày ${item.date} (Không quẹt thẻ)`;

      return {
        id: `abs-rec-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
        employeeId: item.employeeId,
        employeeCode: item.employeeCode,
        employeeName: item.employeeName,
        department: item.department || "Văn phòng",
        absenceTypeCode: targetAbs?.code || absenceCode,
        absenceTypeName: targetAbs?.name || absName,
        fromDate: item.date,
        toDate: item.date,
        session: "Cả ngày",
        daysCount: 1.0,
        isPaidLeave: isPaid,
        reason: finalReason,
        status: "Đã duyệt",
      };
    });

    const successRecords: typeof newRecords = [];
    let failedCount = 0;

    try {
      const results = await Promise.allSettled(
        newRecords.map(async (rec) => {
          const res = await fetch("/api/cham-cong/don-nghi-phep", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              employee_id: rec.employeeId,
              employee_code: rec.employeeCode,
              employee_name: rec.employeeName,
              department: rec.department,
              from_date: rec.fromDate,
              to_date: rec.toDate,
              leave_type: rec.absenceTypeCode,
              leave_type_name: rec.absenceTypeName,
              session: "Cả ngày",
              days_count: 1.0,
              is_paid_leave: isPaid,
              status: "approved",
              reason: rec.reason,
            }),
          });
          const json = (await res.json().catch(() => ({}))) as { success?: boolean };
          if (!res.ok || json.success === false) {
            return null;
          }
          return rec;
        })
      );

      for (const r of results) {
        if (r.status === "fulfilled" && r.value) {
          successRecords.push(r.value);
        } else {
          failedCount += 1;
        }
      }

      if (successRecords.length > 0) {
        const nextRecords = [...successRecords, ...absenceRecords];
        setAbsenceRecords(nextRecords);
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
        } catch {}
        if (onRefreshData) {
          await onRefreshData();
        }
      }

      if (failedCount > 0 && successRecords.length === 0) {
        showToast("Không thể lưu duyệt đơn vắng mặt lên máy chủ SQL Server.", "error");
      } else if (failedCount > 0) {
        showToast(
          `Đã duyệt ${successRecords.length} đơn, ${failedCount} đơn gặp lỗi lưu SQL Server.`,
          "error"
        );
      } else {
        showToast(
          `Đã duyệt nhanh ${itemsToApprove.length} đơn thành [${absName} - ${
            isPaid ? "Có lương (1 công)" : "Không lương"
          }] thành công!`
        );
      }
    } catch (e) {
      console.error("Lỗi khi duyệt hàng loạt đơn vắng:", e);
      showToast("Lỗi kết nối khi duyệt hàng loạt đơn vắng mặt.", "error");
    } finally {
      setIsBatchApproving(false);
      setSelectedUnpunchedIds([]);
    }
  };

  // Danh sách nhân sự lọc theo Cây nhân sự cho Báo Cáo Tổng Hợp
  const reportEmployees = useMemo(() => {
    if (treeSelectedEmpId) {
      return validEmployees.filter(
        (e) => e.id === treeSelectedEmpId || e.employee_code === treeSelectedEmpId
      );
    }
    if (treeSelectedDept) {
      return validEmployees.filter((e) => (e.department || "").trim() === treeSelectedDept.trim());
    }
    return validEmployees;
  }, [validEmployees, treeSelectedEmpId, treeSelectedDept]);

  // Danh sách dòng báo cáo theo phạm vi Cây nhân sự & Quyền (không bị ảnh hưởng bởi bộ lọc con của bảng)
  const scopedReportRows = useMemo(() => {
    let list = detailedReportRows;
    if (treeSelectedEmpId) {
      list = list.filter(
        (r) => r.employeeId === treeSelectedEmpId || r.employeeCode === treeSelectedEmpId
      );
    } else if (treeSelectedDept) {
      list = list.filter((r) => (r.department || "").trim() === treeSelectedDept.trim());
    }

    if (!isAdmin && user) {
      list = list.filter(
        (r) =>
          r.employeeId === user.id ||
          (user.employee_code && r.employeeCode === user.employee_code) ||
          r.employeeName === user.full_name
      );
    }
    return list;
  }, [detailedReportRows, treeSelectedEmpId, treeSelectedDept, isAdmin, user]);

  // Bộ lọc dữ liệu theo Sub-Toolbar Action (Dành cho việc render Bảng bên dưới)
  const filteredReportRows = useMemo(() => {
    const list = scopedReportRows;

    if (reportFilterAction === "in_out") {
      return list.filter((r) => r.timeIn || r.timeOut);
    }
    if (reportFilterAction === "late_early") {
      return list.filter((r) => r.lateMinutes > 0 || r.earlyMinutes > 0);
    }
    if (reportFilterAction === "absent") {
      // Vắng mặt thực tế: Không có quẹt thẻ vào/ra cả ngày
      return list.filter((r) => (!r.timeIn && !r.timeOut) && (r.khongCC !== "" || (r.workDay === 0 && r.dayOfWeek !== "CN")));
    }
    if (reportFilterAction === "ot") {
      return list.filter((r) => r.ovtHours > 0);
    }
    if (reportFilterAction === "shift_error") {
      return list.filter((r) => Boolean(r.hasShiftError || (r.mismatchError && !r.isResolvedByManager)));
    }
    return list;
  }, [scopedReportRows, reportFilterAction]);

  // Xác định nhân sự đơn lẻ đang được chọn (từ Tree View hoặc danh sách lọc)
  const singleSelectedEmployee = useMemo(() => {
    if (treeSelectedEmp) return treeSelectedEmp;
    if (treeSelectedEmpId) {
      const found = validEmployees.find(
        (e) => e.id === treeSelectedEmpId || (e.employee_code && e.employee_code.toLowerCase() === treeSelectedEmpId.toLowerCase())
      );
      if (found) return found;
    }
    // Nếu toàn bộ dòng báo cáo đang lọc thuộc về cùng 1 nhân sự
    const rows = scopedReportRows || [];
    if (rows.length > 0) {
      const firstCode = rows[0].employeeCode;
      const allSame = rows.every((r) => r.employeeCode === firstCode);
      if (allSame && (treeSelectedEmpId || !isAdmin)) {
        return (
          validEmployees.find((e) => e.employee_code === firstCode) || ({
            id: rows[0].employeeId,
            employee_code: firstCode,
            full_name: rows[0].employeeName,
            department: rows[0].department,
          } as CompanyEmployee)
        );
      }
    }
    return null;
  }, [treeSelectedEmp, treeSelectedEmpId, validEmployees, scopedReportRows, isAdmin]);

  // Thống kê tổng hợp các lỗi ca làm việc phát hiện được
  const shiftErrorStats = useMemo(() => {
    let totalErrors = 0;
    let wrongShift = 0;
    let severeLateEarly = 0;
    let missingPunch = 0;
    let unscheduled = 0;

    detailedReportRows.forEach((r) => {
      if (r.hasShiftError && !r.isResolvedByManager) {
        totalErrors++;
        if (r.mismatchError?.type === "wrong_shift") wrongShift++;
        else if (r.mismatchError?.type === "late_severe" || r.mismatchError?.type === "early_severe") severeLateEarly++;
        else if (r.mismatchError?.type === "missing_punch") missingPunch++;
        else if (r.mismatchError?.type === "unscheduled_work") unscheduled++;
      }
    });

    return { totalErrors, wrongShift, severeLateEarly, missingPunch, unscheduled };
  }, [detailedReportRows]);

  // Số lỗi ca trong phạm vi nhân sự/phòng ban đang xem
  const scopeShiftErrors = useMemo(() => {
    return scopedReportRows.filter((r) => r.hasShiftError && !r.isResolvedByManager).length;
  }, [scopedReportRows]);

  // Thống kê 5 chỉ số KPI Tổng hợp Báo cáo (Executive Summary Banner) - Luôn ổn định theo phạm vi nhân sự/kỳ
  const reportKpiStats = useMemo(() => {
    const rows = scopedReportRows || [];
    const empIds = new Set(rows.map((r) => r.employeeId || r.employeeCode));
    const empCount = empIds.size || (singleSelectedEmployee ? 1 : validEmployees.length || 1);

    // Công chuẩn: Tính chuẩn xác theo số ngày không phải Chủ nhật và không OFF
    const standardDays = singleSelectedEmployee
      ? (rows.filter((r) => r.dayOfWeek !== "CN" && r.shiftCode !== "OFF").length || 26)
      : (rows.filter((r) => r.dayOfWeek !== "CN" && r.shiftCode !== "OFF").length || (empCount * 26));

    let actualDaysDec = new Decimal(0);
    let workedDaysDec = new Decimal(0);
    let paidLeaveDaysDec = new Decimal(0);
    let otHoursDec = new Decimal(0);
    let unexcusedAbsences = 0;
    let approvedLeaves = 0;

    rows.forEach((r) => {
      if (r.workDay && r.workDay > 0) {
        actualDaysDec = actualDaysDec.plus(r.workDay);
        // Phân tách giữa công đi làm thực tế có mặt (để tính tiền ăn trưa, phụ cấp xăng xe) và công hưởng chế độ/phép
        if (r.timeIn || r.timeOut) {
          workedDaysDec = workedDaysDec.plus(r.workDay);
        } else {
          paidLeaveDaysDec = paidLeaveDaysDec.plus(r.workDay);
        }
      }
      if (r.ovtHours && r.ovtHours > 0) {
        otHoursDec = otHoursDec.plus(r.ovtHours);
      }
      const isLeave = Boolean(
        r.note &&
        (r.note.includes("Phép") ||
          r.note.includes("nghỉ phép") ||
          r.note.includes("Ốm") ||
          r.note.includes("Thai sản") ||
          r.note.includes("Công tác") ||
          r.note.includes("Chế độ") ||
          r.note.includes("(P)") ||
          r.note.includes("(CT)") ||
          r.note.includes("(OM)") ||
          r.note.includes("Duyệt bù") ||
          r.note.includes("Đơn nghỉ"))
      );

      const isUnexcused =
        !isLeave &&
        (r.workDay === 0 || !r.workDay) &&
        !r.timeIn &&
        !r.timeOut &&
        (r.note === "Vắng không phép" || r.note === "Chưa chấm công" || r.khongCC === "Không CC cả ngày" || r.khongCC === "Chưa có dữ liệu") &&
        r.dayOfWeek !== "CN" &&
        !r.isScheduledDayOff &&
        r.shiftCode !== "-" &&
        r.shiftCode !== "OFF" &&
        r.date <= todayStr;
      if (isUnexcused) {
        unexcusedAbsences++;
      }
      if (isLeave) {
        approvedLeaves++;
      }
    });

    // Bù trừ đơn vắng hợp lệ: Loại trừ các ngày đã có đơn nghỉ khỏi tổng số ngày vắng chưa rõ lý do
    const netUnexcusedAbsences = Math.max(0, unexcusedAbsences - approvedLeaves);

    return {
      empCount,
      standardDays,
      actualDays: actualDaysDec.toNumber(),
      workedDays: workedDaysDec.toNumber(),
      paidLeaveDays: paidLeaveDaysDec.toNumber(),
      otHours: otHoursDec.toNumber(),
      unexcusedAbsences: netUnexcusedAbsences,
      approvedLeaves,
    };
  }, [scopedReportRows, singleSelectedEmployee, validEmployees, todayStr]);

  // Bản đồ cảnh báo trạng thái chấm công nhân viên cho Cây nhân sự (Health indicators)
  const employeeAlertMap = useMemo<Record<string, { status: "error" | "warning" | "ok"; text?: string }>>(() => {
    const map: Record<string, { status: "error" | "warning" | "ok"; text?: string }> = {};

    validEmployees.forEach((emp) => {
      const empRows = detailedReportRows.filter(
        (r) =>
          r.employeeId === emp.id ||
          (emp.employee_code && r.employeeCode?.toLowerCase() === emp.employee_code.toLowerCase())
      );

      const hasShiftErrors = empRows.some((r) => r.hasShiftError && !r.isResolvedByManager);
      const unexcusedCount = empRows.filter(
        (r) =>
          (r.note === "Vắng không phép" || r.khongCC === "Không CC cả ngày") &&
          r.dayOfWeek !== "CN" &&
          !r.isScheduledDayOff &&
          r.date <= todayStr
      ).length;
      const lateEarlyCount = empRows.filter((r) => r.lateMinutes > 0 || r.earlyMinutes > 0).length;

      let status: "error" | "warning" | "ok" = "ok";
      let text = "Chấm công đầy đủ & hợp lệ";

      if (hasShiftErrors) {
        status = "error";
        text = "Có lỗi ca chưa được xử lý";
      } else if (unexcusedCount >= 3) {
        status = "error";
        text = `Vắng không phép ${unexcusedCount} ngày (Vi phạm nghiêm trọng)`;
      } else if (unexcusedCount > 0) {
        status = "warning";
        text = `Vắng không phép ${unexcusedCount} ngày`;
      } else if (lateEarlyCount >= 3) {
        status = "warning";
        text = `Đi muộn / về sớm ${lateEarlyCount} lần`;
      }

      map[emp.id] = { status, text };
      if (emp.employee_code) {
        map[emp.employee_code] = { status, text };
      }
    });

    return map;
  }, [validEmployees, detailedReportRows, todayStr]);

  // Phân nhóm theo bộ phận khi reportGroupByDept === true
  const groupedReportData = useMemo(() => {
    const rows = filteredReportRows || [];
    if (!reportGroupByDept) {
      return [{ department: "Tất cả bộ phận", rows }];
    }
    const map = new Map<string, typeof rows>();
    rows.forEach((r) => {
      const dept = r.department || "Chưa phân bổ";
      if (!map.has(dept)) map.set(dept, []);
      map.get(dept)!.push(r);
    });
    return Array.from(map.entries()).map(([dept, groupRows]) => ({
      department: dept,
      rows: groupRows,
    }));
  }, [filteredReportRows, reportGroupByDept]);

  // Tổng hợp công theo từng nhân viên (dùng chung cho bảng BC Tổng hợp & xuất Excel)
  const employeeSummaryRows = useMemo(() => {
    return reportEmployees.map((emp) => {
      const empRows = detailedReportRows.filter((r) => r.employeeId === emp.id);
      const standardWorkDays = empRows.filter((r) => r.dayOfWeek !== "CN" && r.shiftCode !== "OFF").length || 26;

      let actualDaysDec = new Decimal(0);
      let paidLeaveDaysDec = new Decimal(0);
      let pDaysDec = new Decimal(0);
      let ctDaysDec = new Decimal(0);
      let omDaysDec = new Decimal(0);
      let r0DaysDec = new Decimal(0);
      let otHoursDec = new Decimal(0);
      let lateCount = 0;

      empRows.forEach((r) => {
        if ((r.timeIn || r.timeOut) && r.workDay > 0) {
          actualDaysDec = actualDaysDec.plus(r.workDay);
        } else if (r.workDay > 0) {
          paidLeaveDaysDec = paidLeaveDaysDec.plus(r.workDay);
        }

        if (r.note) {
          if (r.note.includes("(P)") || r.note.includes("[P]") || r.note.includes("Phép") || r.note.includes("Duyệt bù")) {
            pDaysDec = pDaysDec.plus(r.workDay > 0 ? r.workDay : 1);
          } else if (r.note.includes("(CT)") || r.note.includes("[CT]") || r.note.includes("Công tác")) {
            ctDaysDec = ctDaysDec.plus(r.workDay > 0 ? r.workDay : 1);
          } else if (r.note.includes("(Ô)") || r.note.includes("[Ô]") || r.note.includes("(OM)") || r.note.includes("[OM]") || r.note.includes("Ốm")) {
            omDaysDec = omDaysDec.plus(1);
          } else if (r.note.includes("(KL)") || r.note.includes("[KL]") || r.note.includes("(R0)") || r.note.includes("[R0]") || r.note.includes("Không lương")) {
            r0DaysDec = r0DaysDec.plus(1);
          }
        }

        if (r.lateMinutes > 0) {
          lateCount++;
        }
        if (r.ovtHours && r.ovtHours > 0) {
          otHoursDec = otHoursDec.plus(r.ovtHours);
        }
      });

      if (paidLeaveDaysDec.greaterThan(pDaysDec.plus(ctDaysDec))) {
        pDaysDec = paidLeaveDaysDec.minus(ctDaysDec);
      }

      return {
        emp,
        standardWorkDays,
        actualDays: actualDaysDec.toNumber(),
        pDays: pDaysDec.toNumber(),
        ctDays: ctDaysDec.toNumber(),
        omDays: omDaysDec.toNumber(),
        r0Days: r0DaysDec.toNumber(),
        otHours: otHoursDec.toNumber(),
        lateCount,
        empErrorCount: empRows.filter((r) => r.hasShiftError && !r.isResolvedByManager).length,
        totalPayableDays: actualDaysDec.plus(paidLeaveDaysDec).toNumber(),
      };
    });
  }, [reportEmployees, detailedReportRows]);

  const groupedSummaryData = useMemo(() => {
    if (!reportGroupByDept || singleSelectedEmployee) {
      return [{ department: "Tất cả bộ phận", items: employeeSummaryRows }];
    }
    const map = new Map<string, typeof employeeSummaryRows>();
    employeeSummaryRows.forEach((item) => {
      const dept = item.emp.department || "Chưa phân bổ";
      if (!map.has(dept)) map.set(dept, []);
      map.get(dept)!.push(item);
    });
    return Array.from(map.entries()).map(([department, items]) => ({ department, items }));
  }, [employeeSummaryRows, reportGroupByDept, singleSelectedEmployee]);

  // Xuất file Excel Báo cáo tổng hợp chi tiết / tổng hợp theo nhân sự
  const handleExportReportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const isSummaryMode = reportFilterAction === "summary";
      const sheet = workbook.addWorksheet(isSummaryMode ? "Tong_Hop_Cong" : "Chi_Tiet_Cham_Cong");

      sheet.addRow([
        isSummaryMode
          ? `BẢNG TỔNG HỢP CÔNG NHÂN SỰ - THÁNG ${reportMonth}/${reportYear}`
          : `BẢNG TỔNG HỢP CHI TIẾT CHẤM CÔNG - THÁNG ${reportMonth}/${reportYear}`,
      ]);
      sheet.addRow([`Thời gian lọc: Từ ${reportFromDate} đến ${reportToDate}`]);
      sheet.addRow([`Ngày xuất: ${new Date().toLocaleDateString("vi-VN")}`]);
      sheet.addRow([]);

      if (isSummaryMode) {
        sheet.addRow([
          "STT",
          "Mã NV",
          "Họ và Tên",
          "Bộ Phận",
          "Công Chuẩn",
          "Công Thực Tế",
          "Phép & Chế Độ (P)",
          "Công Tác (CT)",
          "Nghỉ Ốm (Ô)",
          "Không Lương (KL)",
          "Đi Muộn (lần)",
          "Giờ OT",
          "Lỗi Ca Làm",
          "Tổng Công Tính Lương",
        ]);
        employeeSummaryRows.forEach((item, idx) => {
          sheet.addRow([
            idx + 1,
            item.emp.employee_code || "NV",
            item.emp.full_name,
            item.emp.department || "",
            item.standardWorkDays,
            item.actualDays,
            item.pDays,
            item.ctDays,
            item.omDays,
            item.r0Days,
            item.lateCount,
            item.otHours,
            item.empErrorCount,
            item.totalPayableDays,
          ]);
        });
      } else {
        sheet.addRow([
          "STT",
          "Mã NV",
          "Họ và Tên",
          "Bộ Phận",
          "Ngày",
          "Thứ",
          "Ca LV",
          "TG Đến",
          "TG Về",
          "Phút L.V",
          "OVT",
          "Đ.Muộn",
          "V.Sớm",
          "Giờ",
          "Công",
          "Ghi Chú",
          "Không CC",
        ]);

        filteredReportRows.forEach((r, idx) => {
          sheet.addRow([
            idx + 1,
            r.employeeCode,
            r.employeeName,
            r.department,
            r.dateDisplay,
            r.dayOfWeek,
            r.shiftCode,
            r.timeIn || "--:--",
            r.timeOut || "--:--",
            r.workMinutes,
            r.ovtHours,
            r.lateMinutes,
            r.earlyMinutes,
            r.workHours,
            r.workDay,
            r.note,
            r.khongCC,
          ]);
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = isSummaryMode
        ? `Bao_Cao_Tong_Hop_Cong_Thang_${reportMonth}_${reportYear}.xlsx`
        : `Bao_Cao_Tong_Hop_Chi_Tiet_Thang_${reportMonth}_${reportYear}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã xuất Báo cáo tổng hợp ra file Excel thành công!");
    } catch (err: unknown) {
      showToast((err instanceof Error ? err.message : undefined) || "Lỗi khi xuất file Excel!", "error");
    }
  };

  // Hành động nút Lọc (Kéo dữ liệu mới nhất từ Supabase cho tháng được chọn)
  const handleFilterReport = async () => {
    const monthStr = `${reportYear}-${String(reportMonth).padStart(2, "0")}`;
    try {
      const [rawRes, leaveRes] = await Promise.all([
        fetch(`/api/cham-cong/nhat-ky-cham-cong?month=${monthStr}&preserveAll=true`).then((r) => r.json()).catch(() => null),
        fetch(`/api/cham-cong/don-nghi-phep?month=${monthStr}`).then((r) => r.json()).catch(() => null),
      ]);
      if (rawRes?.logs && Array.isArray(rawRes.logs)) {
        const mappedLogs: ErpRawPunchLog[] = rawRes.logs.map((l: ApiPunchLog) => ({
          id: l.id,
          employeeId: l.employee_id,
          employeeCode: l.employee_code || "NV",
          employeeName: l.employee_name,
          department: l.department || "Văn phòng",
          date: l.date,
          time: l.time,
          device: "QR Chấm Công",
          machineStatus: l.machine_status || "Tự động",
          verifyType: l.verify_type || "Mã QR Động",
          source: l.source || "machine",
          note: l.note,
        }));
        setRawPunchLogs((prev) => {
          const ids = new Set(mappedLogs.map((m) => m.id));
          const kept = prev.filter((p) => !ids.has(p.id));
          return [...mappedLogs, ...kept];
        });
        try {
          localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(mappedLogs));
        } catch {}
      }
      if (leaveRes?.leaves && Array.isArray(leaveRes.leaves)) {
        const mappedLeaves: ErpAbsenceRecord[] = leaveRes.leaves.map((l: ApiLeaveRecord) => ({
          id: l.id,
          employeeId: l.employee_id,
          employeeCode: l.employee_code || "NV",
          employeeName: l.employee_name,
          department: l.department || "Văn phòng",
          absenceTypeCode: l.leave_type,
          absenceTypeName: l.leave_type_name,
          fromDate: l.from_date,
          toDate: l.to_date,
          session: l.session,
          daysCount: l.days_count,
          isPaidLeave: l.is_paid_leave,
          reason: l.reason,
          status: normalizeAbsenceStatus(l.status),
        }));
        setAbsenceRecords((prev) => {
          const ids = new Set(mappedLeaves.map((m) => m.id));
          const kept = prev.filter((p) => !ids.has(p.id));
          return [...mappedLeaves, ...kept];
        });
        try {
          localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(mappedLeaves));
        } catch {}
      }
    } catch {}

    showToast(`Đã lọc dữ liệu: Tháng ${reportMonth}/${reportYear} (${reportFromDate} đến ${reportToDate})`);
    if (reportExportExcel) {
      handleExportReportExcel();
    }
  };

  // =========================================================================
  // CÁC THAO TÁC NÚT BẤM FORM KHAI BÁO CA (Tạo mới, Lưu, Xóa, Thoát)
  // =========================================================================

  // 1. Tạo mới ca
  const handleShiftNew = () => {
    const nextIndex = shifts.filter((s) => s.category === "WORK").length + 1;
    const newCode = `C${nextIndex}`;
    setSelectedShiftId("");
    setFormCode(newCode);
    setFormName(`Ca làm việc ${nextIndex}`);
    setFormShiftType("Ca sáng");
    setFormInOutStatus("Xen kẽ trạng thái");
    setFormWorkType("Ngày thường (100%)");
    setFormPairingMode("Vào đầu - Ra cuối");
    setFormLeaveTypeRef("");

    setFormFirstHalfStart("08:00:00");
    setFormFirstHalfEnd("12:00:00");
    setFormFirstHalfMinutes(240);
    setFormSecondHalfStart("13:00:00");
    setFormSecondHalfEnd("17:00:00");
    setFormSecondHalfMinutes(240);
    setFormOtStartTimeBefore("08:00:00");
    setFormOtStartTime("17:00:00");
    setFormDetectStart("06:00:00");
    setFormDetectEnd("22:00:00");

    setFormAllowLate(5);
    setFormAllowEarly(5);
    setFormUnitAttendance(1);
    setFormUnitOt(1);
    setFormBreakTotal(60);
    setFormMinOtBefore(60);
    setFormMinOtAfter(30);

    setFormAddBreakToWork(false);
    setFormSinglePunch(true);
    setFormCompensateOt(false);
    setFormOutNoDeduction(false);
    setFormIsActive(true);

    showToast("Đã chuyển sang chế độ tạo mới ca làm việc. Hãy chỉnh sửa thông số và bấm Lưu.");
  };

  // 2. Lưu ca (Thêm mới hoặc Cập nhật)
  const handleShiftSave = () => {
    const trimmedCode = formCode.trim().toUpperCase();
    const trimmedName = formName.trim();
    if (!trimmedCode || !trimmedName) {
      showToast("Vui lòng nhập Mã ca và Tên ca!", "error");
      return;
    }

    const updatedShiftData: ErpShift = {
      id: selectedShiftId || `shift-${Date.now()}`,
      code: trimmedCode,
      name: trimmedName,
      category: formLeaveTypeRef ? "LEAVE" : "WORK",
      shiftType: formShiftType,
      inOutStatus: formInOutStatus,
      workType: formWorkType,
      pairingMode: formPairingMode,
      leaveTypeRef: formLeaveTypeRef || undefined,

      firstHalfStart: formatTimePad(formFirstHalfStart),
      firstHalfEnd: formatTimePad(formFirstHalfEnd),
      firstHalfMinutes: Number(formFirstHalfMinutes) || 120,

      secondHalfStart: formatTimePad(formSecondHalfStart),
      secondHalfEnd: formatTimePad(formSecondHalfEnd),
      secondHalfMinutes: Number(formSecondHalfMinutes) || 120,
      otStartTimeBeforeShift: formatTimePad(formOtStartTimeBefore || formFirstHalfStart),
      otStartTimeAfterShift: formatTimePad(formOtStartTime),

      detectStart: formatTimePad(formDetectStart),
      detectEnd: formatTimePad(formDetectEnd),

      allowLateMinutes: Number(formAllowLate) || 0,
      allowEarlyMinutes: Number(formAllowEarly) || 0,
      attendanceUnitMinutes: Number(formUnitAttendance) || 1,
      otUnitMinutes: Number(formUnitOt) || 1,
      breakTotalMinutes: Number(formBreakTotal) || 0,
      minOtBeforeShift: Number(formMinOtBefore) || 0,
      minOtAfterShift: Number(formMinOtAfter) || 0,

      addBreakToWorkTime: formAddBreakToWork,
      singlePunchCounted: formSinglePunch,
      compensateOtToWorkTime: formCompensateOt,
      allowOutNoDeduction: formOutNoDeduction,
      isActive: formIsActive,

      workHours: 8.0,
      workCoefficient: formWorkType.includes("300%")
        ? 3.0
        : formWorkType.includes("200%")
        ? 2.0
        : formWorkType.includes("150%")
        ? 1.5
        : formWorkType.includes("130%")
        ? 1.3
        : 1.0,
    };

    const oldShift = shifts.find((s) => s.id === updatedShiftData.id);
    const oldCode = oldShift?.code;

    const exists = shifts.some((s) => s.id === updatedShiftData.id);
    let nextShifts: ErpShift[];
    if (exists) {
      nextShifts = shifts.map((s) => (s.id === updatedShiftData.id ? updatedShiftData : s));
      setShifts(nextShifts);
    } else {
      nextShifts = [...shifts, updatedShiftData];
      setShifts(nextShifts);
      setSelectedShiftId(updatedShiftData.id);
    }
    shiftsRef.current = nextShifts;
    try {
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(nextShifts));
    } catch {}

    // Lưu bền vững lên server API (Single Source of Truth)
    void persistShiftConfigToServer({ shifts: nextShifts, schedules: schedulesRef.current }).then((ok) => {
      if (ok) {
        showToast(
          exists
            ? `Đã lưu thành công cấu hình ca [${trimmedCode}] - ${trimmedName}`
            : `Đã thêm mới ca làm việc [${trimmedCode}] - ${trimmedName}`
        );
      } else if (onRefreshData) {
        onRefreshData();
      }
    });

    // Nếu đổi mã ca, tự động đồng bộ sang tất cả lịch trình đang dùng mã ca này
    if (oldCode && oldCode !== trimmedCode) {
      setSchedules((prevSchedules) => {
        const next = prevSchedules.map((sc) => ({
          ...sc,
          shifts: (sc.shifts || []).map((row) => ({
            ...row,
            sun: row.sun === oldCode ? trimmedCode : row.sun,
            mon: row.mon === oldCode ? trimmedCode : row.mon,
            tue: row.tue === oldCode ? trimmedCode : row.tue,
            wed: row.wed === oldCode ? trimmedCode : row.wed,
            thu: row.thu === oldCode ? trimmedCode : row.thu,
            fri: row.fri === oldCode ? trimmedCode : row.fri,
            sat: row.sat === oldCode ? trimmedCode : row.sat,
          })),
          mondayShift: sc.mondayShift === oldCode ? trimmedCode : sc.mondayShift,
          tuesdayShift: sc.tuesdayShift === oldCode ? trimmedCode : sc.tuesdayShift,
          wednesdayShift: sc.wednesdayShift === oldCode ? trimmedCode : sc.wednesdayShift,
          thursdayShift: sc.thursdayShift === oldCode ? trimmedCode : sc.thursdayShift,
          fridayShift: sc.fridayShift === oldCode ? trimmedCode : sc.fridayShift,
          saturdayShift: sc.saturdayShift === oldCode ? trimmedCode : sc.saturdayShift,
          sundayShift: sc.sundayShift === oldCode ? trimmedCode : sc.sundayShift,
        }));
        try {
          localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  // 3. Xóa ca (Kích hoạt AlertDialog xác nhận)
  const handleShiftDelete = () => {
    if (!selectedShift) {
      showToast("Vui lòng chọn ca cần xóa!", "error");
      return;
    }
    setIsShiftDeleteDialogOpen(true);
  };

  // Thực thi xóa ca sau khi người dùng bấm xác nhận trong AlertDialog
  const executeShiftDelete = () => {
    if (!selectedShift) return;
    const deletedCode = selectedShift.code;
    const nextShifts = shifts.filter((s) => s.id !== selectedShift.id);
    setShifts(nextShifts);
    if (nextShifts.length > 0) {
      setSelectedShiftId(nextShifts[0].id);
    } else {
      setSelectedShiftId("");
    }
    shiftsRef.current = nextShifts;
    try {
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(nextShifts));
    } catch {}

    // Liên kết & Đồng bộ làm sạch triệt để ca bị xóa khỏi tất cả lịch trình (Cascade Delete)
    const nextSchedules = sanitizeSchedulesWithShifts(schedulesRef.current, nextShifts);
    setSchedules(nextSchedules);
    schedulesRef.current = nextSchedules;
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    // Đồng bộ tức thì ca làm việc và lịch trình sạch lên server (Single Source of Truth)
    void persistShiftConfigToServer({ shifts: nextShifts, schedules: nextSchedules }).then((ok) => {
      if (ok) {
        showToast(`Đã xóa ca [${selectedShift.code}] - ${selectedShift.name} và tự động gỡ khỏi toàn bộ lịch trình`);
      } else if (onRefreshData) {
        onRefreshData();
      }
    });
  };

  // 4. Hủy / Đặt lại (Ghost/Outline): Khôi phục lại cấu hình ca đã lưu hoặc hủy tạo mới
  const handleShiftCancelOrReset = () => {
    if (selectedShiftId && selectedShift) {
      handleShiftResetToSaved();
      showToast(`Đã hủy các thay đổi và đặt lại ca [${selectedShift.code}]`);
    } else {
      if (shifts.length > 0) {
        setSelectedShiftId(shifts[0].id);
      }
      showToast("Đã hủy tạo mới ca làm việc");
    }
  };

  // 5. Thoát khỏi tab Khai báo ca (phụ trợ)
  const handleShiftExit = () => {
    handleCloseTab("khai-bao-ca");
  };

  // =========================================================================
  // CÁC THAO TÁC TAB KHAI BÁO LỊCH TRÌNH (Tạo mới, Lưu, Xóa, Thoát, Thêm ca, Xóa ca)
  // =========================================================================
  const handleSchedNew = () => {
    const existingNums = schedules
      .map((s) => {
        const match = s.code.match(/^LT(\d+)$/i);
        return match ? parseInt(match[1], 10) : 0;
      })
      .filter((n) => !isNaN(n) && n > 0);
    const nextIdx = (existingNums.length > 0 ? Math.max(...existingNums) : schedules.length) + 1;
    const newCode = `LT${nextIdx}`;
    const newName = `Lịch trình ${nextIdx}`;
    const newId = `sched-lt${nextIdx}-${Date.now()}`;
    const now = Date.now();

    const newSchedule: ErpSchedule = {
      id: newId,
      code: newCode,
      name: newName,
      inOutMode: "Theo ca cố định",
      allDays: true,
      shifts: [
        { id: `s-1-${now}`, sun: "", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
        { id: `s-2-${now}`, sun: "", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
        { id: `s-3-${now}`, sun: "", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "" },
        { id: `s-4-${now}`, sun: "", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "" },
      ],
      mondayShift: "HC",
      tuesdayShift: "HC",
      wednesdayShift: "HC",
      thursdayShift: "HC",
      fridayShift: "HC",
      saturdayShift: "HC",
      sundayShift: "OFF",
    };

    const nextSchedules = [...schedules, newSchedule];
    setSchedules(nextSchedules);
    schedulesRef.current = nextSchedules;
    setSelectedScheduleId(newId);
    setSchedFormCode(newCode);
    setSchedFormName(newName);
    setSchedFormInOutMode(newSchedule.inOutMode || "Theo ca cố định");
    setSchedFormAllDays(true);
    setSelectedShiftRowId(newSchedule.shifts?.[0]?.id || "");

    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    void persistShiftConfigToServer({ schedules: nextSchedules }).then((ok) => {
      if (ok) {
        showToast(`Đã thêm mới [${newCode}] - ${newName}. Bạn có thể thay đổi các ca và bấm Lưu thay đổi.`);
      } else if (onRefreshData) {
        onRefreshData();
      }
    });
  };

  const handleSchedSave = () => {
    const trimmedCode = schedFormCode.trim().toUpperCase();
    const trimmedName = schedFormName.trim();
    if (!trimmedCode || !trimmedName) {
      showToast("Vui lòng nhập Mã và Tên lịch trình!", "error");
      return;
    }

    const currentShifts = selectedSchedule?.shifts || [];
    const updatedSchedule: ErpSchedule = {
      id: selectedScheduleId || `sched-${Date.now()}`,
      code: trimmedCode,
      name: trimmedName,
      inOutMode: schedFormInOutMode,
      allDays: schedFormAllDays,
      shifts: currentShifts,
      mondayShift: currentShifts[0]?.mon || "HC",
      tuesdayShift: currentShifts[0]?.tue || "HC",
      wednesdayShift: currentShifts[0]?.wed || "HC",
      thursdayShift: currentShifts[0]?.thu || "HC",
      fridayShift: currentShifts[0]?.fri || "HC",
      saturdayShift: currentShifts[0]?.sat || "C1",
      sundayShift: currentShifts[0]?.sun || "OFF",
    };

    const exists = schedules.some((s) => s.id === updatedSchedule.id);
    let rawNextSchedules: ErpSchedule[];
    if (exists) {
      rawNextSchedules = schedules.map((s) => (s.id === updatedSchedule.id ? updatedSchedule : s));
    } else {
      rawNextSchedules = [...schedules, updatedSchedule];
      setSelectedScheduleId(updatedSchedule.id);
    }
    const nextSchedules = sanitizeSchedulesWithShifts(rawNextSchedules, shifts);
    setSchedules(nextSchedules);
    schedulesRef.current = nextSchedules;
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    // Đồng bộ ngay tên lịch trình sang phân công nhân sự (assignments)
    const nextAssignments = (assignmentsRef.current || assignments).map((as) =>
      as.scheduleId === updatedSchedule.id
        ? { ...as, scheduleName: updatedSchedule.name }
        : as
    );
    setAssignments(nextAssignments);
    assignmentsRef.current = nextAssignments;
    try {
      localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
    } catch {}

    // Lưu bền vững lên server API (Single Source of Truth)
    void persistShiftConfigToServer({
      schedules: nextSchedules,
      assignments: nextAssignments,
    }).then((ok) => {
      if (ok) {
        showToast(
          exists
            ? `Đã lưu thành công lịch trình [${trimmedCode}] - ${trimmedName}`
            : `Đã thêm mới lịch trình [${trimmedCode}] - ${trimmedName}`
        );
      } else if (onRefreshData) {
        onRefreshData();
      }
    });
  };

  const handleSchedDelete = () => {
    if (!selectedSchedule) {
      showToast("Vui lòng chọn lịch trình cần xóa!", "error");
      return;
    }
    setShowDeleteSchedModal(true);
  };

  const handleConfirmDeleteSchedule = () => {
    if (!selectedSchedule) {
      showToast("Vui lòng chọn lịch trình cần xóa!", "error");
      setShowDeleteSchedModal(false);
      return;
    }
    const deletedCode = selectedSchedule.code;
    const deletedName = selectedSchedule.name;
    const nextSchedules = schedules.filter((s) => s.id !== selectedSchedule.id);
    setSchedules(nextSchedules);
    schedulesRef.current = nextSchedules;
    if (nextSchedules.length > 0) {
      setSelectedScheduleId(nextSchedules[0].id);
    }
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    // Tự động chuyển nhân viên đang gán lịch trình bị xóa sang lịch trình còn lại đầu tiên
    const fallbackSched = nextSchedules[0];
    const affectedCount = assignments.filter((as) => as.scheduleId === selectedSchedule.id).length;
    const nextAssignments = (assignmentsRef.current || assignments).map((as) =>
      as.scheduleId === selectedSchedule.id
        ? {
            ...as,
            scheduleId: fallbackSched ? fallbackSched.id : "",
            scheduleName: fallbackSched ? fallbackSched.name : "Chưa phân công",
          }
        : as
    );
    setAssignments(nextAssignments);
    assignmentsRef.current = nextAssignments;
    try {
      localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
    } catch {}
    setShowDeleteSchedModal(false);

    void persistShiftConfigToServer({
      schedules: nextSchedules,
      assignments: nextAssignments,
    }).then((ok) => {
      if (ok) {
        showToast(
          affectedCount > 0
            ? `Đã xóa lịch trình [${deletedCode}] và chuyển ${affectedCount} nhân sự sang [${fallbackSched?.name || "mặc định"}]`
            : `Đã xóa lịch trình [${deletedCode}] - ${deletedName}`
        );
      } else if (onRefreshData) {
        onRefreshData();
      }
    });
  };

  const handleSchedExit = () => {
    handleCloseTab("khai-bao-lich-trinh");
  };

  const handleOpenShiftPicker = (col: DayKey) => {
    setPickerTargetCol(col);

    // 1. Tự động tick sẵn (Pre-checked) chính xác ngày tương ứng với cột mở modal
    setPickerDays({
      sun: col === "sun",
      mon: col === "mon",
      tue: col === "tue",
      wed: col === "wed",
      thu: col === "thu",
      fri: col === "fri",
      sat: col === "sat",
    });

    // 2. Tự động gợi ý ca làm việc chưa có trong ngày đó (Smart Shift Pre-select)
    const workList = shifts.filter((s) => s.category === "WORK");
    const currentScheduleShifts = selectedSchedule?.shifts || [];
    const activeCodesInCol = currentScheduleShifts.map((r) => r[col] || "").filter(Boolean);

    const availableShift = workList.find((s) => !activeCodesInCol.includes(s.code)) || workList[0];
    if (availableShift) {
      setPickerShiftCode(availableShift.code);
    }

    setShowShiftPickerModal(true);
  };

  const handleToggleDayShift = (dayKey: DayKey, shiftCode: string) => {
    if (!selectedSchedule) return;
    const currentShifts = [...(selectedSchedule.shifts || [])];
    const rowIdx = currentShifts.findIndex((r) => r[dayKey] === shiftCode);

    let nextShifts: ErpScheduleShiftRow[];
    let isNowActive = false;

    if (rowIdx >= 0) {
      // Đang bật -> Tắt cho ngày này
      const row = currentShifts[rowIdx];
      const updatedRow = { ...row, [dayKey]: "" };
      const hasOtherDay = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).some(
        (k) => k !== dayKey && updatedRow[k] && updatedRow[k]!.trim() !== ""
      );
      if (hasOtherDay) {
        nextShifts = currentShifts.map((r, i) => (i === rowIdx ? updatedRow : r));
      } else {
        // Nếu ca này không còn áp dụng cho bất kỳ ngày nào trong tuần -> Xóa bỏ hoàn toàn dòng phân bổ
        nextShifts = currentShifts.filter((_, i) => i !== rowIdx);
      }
      isNowActive = false;
    } else {
      // Đang tắt -> Bật cho ngày này
      const existingOtherDayIdx = currentShifts.findIndex(
        (r) =>
          r.mon === shiftCode ||
          r.tue === shiftCode ||
          r.wed === shiftCode ||
          r.thu === shiftCode ||
          r.fri === shiftCode ||
          r.sat === shiftCode ||
          r.sun === shiftCode ||
          r.id?.toLowerCase().includes(`-${shiftCode.toLowerCase()}-`)
      );

      if (existingOtherDayIdx >= 0) {
        const row = currentShifts[existingOtherDayIdx];
        const updatedRow = { ...row, [dayKey]: shiftCode };
        nextShifts = currentShifts.map((r, i) => (i === existingOtherDayIdx ? updatedRow : r));
      } else {
        const newRow: ErpScheduleShiftRow = {
          id: `s-${shiftCode.toLowerCase()}-${Date.now()}`,
          sun: "",
          mon: "",
          tue: "",
          wed: "",
          thu: "",
          fri: "",
          sat: "",
          [dayKey]: shiftCode,
        };
        nextShifts = [...currentShifts, newRow];
      }
      isNowActive = true;
    }

    const dayLabel = DAYS_OF_WEEK.find((d) => d.key === dayKey)?.label || dayKey;
    commitScheduleGridUpdate(
      schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s)),
      `${isNowActive ? "Đã kích hoạt" : "Đã tắt"} ca [${shiftCode}] cho ${dayLabel}`
    );
  };

  const commitScheduleGridUpdate = (rawNextSchedules: ErpSchedule[], successMsg: string) => {
    const nextSchedules = sanitizeSchedulesWithShifts(rawNextSchedules, shifts);
    setSchedules(nextSchedules);
    schedulesRef.current = nextSchedules;
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}
    void persistShiftConfigToServer({ schedules: nextSchedules }).then((ok) => {
      if (ok) {
        showToast(successMsg);
      } else if (onRefreshData) {
        onRefreshData();
      }
    });
  };

  const handleToggleWeekday = (shiftCode: string) => handleToggleDayShift("mon", shiftCode);
  const handleToggleSaturday = (shiftCode: string) => handleToggleDayShift("sat", shiftCode);
  const handleToggleSunday = (shiftCode: string) => handleToggleDayShift("sun", shiftCode);

  const handleRemoveShiftFromSchedule = (shiftCode: string) => {
    if (!selectedSchedule) return;
    const currentShifts = selectedSchedule.shifts || [];
    const nextShifts = currentShifts.filter(
      (r) => r.mon !== shiftCode && r.tue !== shiftCode && r.wed !== shiftCode && r.thu !== shiftCode && r.fri !== shiftCode && r.sat !== shiftCode && r.sun !== shiftCode
    );
    commitScheduleGridUpdate(
      schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s)),
      `Đã gỡ ca [${shiftCode}] khỏi lịch trình [${selectedSchedule.code}]`
    );
  };

  const handleConfirmAddShift = () => {
    if (!selectedSchedule) return;
    const currentShifts = selectedSchedule.shifts || [];
    const existingIdx = currentShifts.findIndex(
      (r) => r.mon === pickerShiftCode || r.sat === pickerShiftCode || r.sun === pickerShiftCode
    );

    let nextShifts: ErpScheduleShiftRow[];
    if (existingIdx >= 0) {
      const existing = currentShifts[existingIdx];
      const merged: ErpScheduleShiftRow = {
        ...existing,
        sun: pickerDays.sun ? pickerShiftCode : existing.sun,
        mon: pickerDays.mon ? pickerShiftCode : existing.mon,
        tue: pickerDays.tue ? pickerShiftCode : existing.tue,
        wed: pickerDays.wed ? pickerShiftCode : existing.wed,
        thu: pickerDays.thu ? pickerShiftCode : existing.thu,
        fri: pickerDays.fri ? pickerShiftCode : existing.fri,
        sat: pickerDays.sat ? pickerShiftCode : existing.sat,
      };
      nextShifts = currentShifts.map((r, i) => (i === existingIdx ? merged : r));
    } else {
      const newShiftRow: ErpScheduleShiftRow = {
        id: `shift-row-${Date.now()}`,
        sun: pickerDays.sun ? pickerShiftCode : "",
        mon: pickerDays.mon ? pickerShiftCode : "",
        tue: pickerDays.tue ? pickerShiftCode : "",
        wed: pickerDays.wed ? pickerShiftCode : "",
        thu: pickerDays.thu ? pickerShiftCode : "",
        fri: pickerDays.fri ? pickerShiftCode : "",
        sat: pickerDays.sat ? pickerShiftCode : "",
      };
      nextShifts = [...currentShifts, newShiftRow];
    }

    setShowShiftPickerModal(false);
    commitScheduleGridUpdate(
      schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s)),
      `Đã thêm ca [${pickerShiftCode}] vào lịch trình [${selectedSchedule.code}]`
    );
  };

  const handleSchedDeleteShift = () => {
    if (!selectedSchedule || !selectedShiftRowId) {
      showToast("Vui lòng chọn dòng ca cần xóa trong lịch trình!", "error");
      return;
    }
    const currentShifts = selectedSchedule.shifts || [];
    const nextShifts = currentShifts.filter((r) => r.id !== selectedShiftRowId);
    if (nextShifts.length > 0) {
      setSelectedShiftRowId(nextShifts[0].id);
    } else {
      setSelectedShiftRowId("");
    }
    commitScheduleGridUpdate(
      schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s)),
      "Đã xóa ca khỏi lịch trình"
    );
  };

  // =========================================================================
  // CÁC THAO TÁC TAB KHAI BÁO LOẠI NGHỈ VẮNG (Hiện đại: Thêm, Sửa, Xóa, Lưu tất cả)
  // =========================================================================
  const handleToggleAddToTotalWork = (id: string) => {
    const next = absenceTypes.map((item) => {
      if (item.id !== id) return item;
      const willBeCompanyPaid = !item.addToTotalWork;
      return {
        ...item,
        addToTotalWork: willBeCompanyPaid,
        salaryRate: willBeCompanyPaid ? 100 : 0,
        // Loại trừ lẫn nhau: Khi bật hưởng lương DN, tự động tắt hưởng BHXH
        hasSocialInsurance: willBeCompanyPaid ? false : item.hasSocialInsurance,
      };
    });
    setAbsenceTypes(next);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(next));
    } catch {}
    const changed = next.find((item) => item.id === id);
    showToast(`Đã ${changed?.addToTotalWork ? "bật" : "tắt"} chế độ Hưởng lương DN cho [${changed?.code}]`);
  };

  const handleToggleSocialInsurance = (id: string) => {
    const next = absenceTypes.map((item) => {
      if (item.id !== id) return item;
      const willBeBhxh = !item.hasSocialInsurance;
      return {
        ...item,
        hasSocialInsurance: willBeBhxh,
        // Loại trừ lẫn nhau: Khi bật hưởng BHXH, tự động tắt hưởng lương DN
        addToTotalWork: willBeBhxh ? false : item.addToTotalWork,
        salaryRate: willBeBhxh ? 0 : item.salaryRate,
      };
    });
    setAbsenceTypes(next);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(next));
    } catch {}
    const changed = next.find((item) => item.id === id);
    showToast(`Đã ${changed?.hasSocialInsurance ? "bật" : "tắt"} chế độ BHXH cho [${changed?.code}]`);
  };

  const handleOpenCreateAbsModal = () => {
    setEditingAbsenceType(null);
    setAbsModalMode("create");
    setAbsModalCode("");
    setAbsModalName("");
    setAbsModalDesc("");
    setAbsModalAddToTotal(true);
    setAbsModalHasBhxh(false);
    setAbsModalMaxDays("");
    setAbsModalAllowHalfDay(true);
    setIsAbsModalOpen(true);
  };

  const handleOpenEditAbsModal = (t: ErpAbsenceType) => {
    setEditingAbsenceType(t);
    setAbsModalMode("edit");
    setAbsModalCode(t.code);
    setAbsModalName(t.name);
    setAbsModalDesc(t.description || "");
    // Chuẩn hóa loại trừ lẫn nhau: 100% DN hoặc BHXH hoặc Không lương
    const isCompanyPaid = Boolean(t.addToTotalWork);
    const isBhxhPaid = !isCompanyPaid && Boolean(t.hasSocialInsurance);
    setAbsModalAddToTotal(isCompanyPaid);
    setAbsModalHasBhxh(isBhxhPaid);
    setAbsModalMaxDays(
      t.maxDaysPerYear !== undefined && t.maxDaysPerYear !== null
        ? t.maxDaysPerYear
        : t.code === "P"
        ? 12
        : ""
    );
    setAbsModalAllowHalfDay(t.allowHalfDay !== false);
    setAbsModalSalaryRate(t.salaryRate !== undefined && t.salaryRate !== null ? t.salaryRate : (t.addToTotalWork ? 100 : 0));
    setIsAbsModalOpen(true);
  };

  const handleOpenDeleteAbsModal = (t: ErpAbsenceType) => {
    setAbsenceToDelete(t);
    setIsAbsDeleteModalOpen(true);
  };

  const handleConfirmDeleteAbsence = () => {
    if (!absenceToDelete) return;
    const next = absenceTypes.filter((item) => item.id !== absenceToDelete.id);
    setAbsenceTypes(next);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(next));
    } catch {}
    showToast(`Đã xóa loại nghỉ [${absenceToDelete.code}] khỏi danh mục`);
    setIsAbsDeleteModalOpen(false);
    setAbsenceToDelete(null);
  };

  const handleSaveAllAbsenceTypes = () => {
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(absenceTypes));
      showToast("Đã lưu danh mục loại nghỉ vắng và quy tắc hưởng lương thành công!");
    } catch {
      showToast("Có lỗi khi lưu dữ liệu vào trình duyệt!", "error");
    }
  };

  const handleSaveAbsModal = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedCode = absModalCode.trim().toUpperCase();
    const trimmedName = absModalName.trim();
    if (!trimmedCode || !trimmedName) {
      showToast("Vui lòng nhập đầy đủ Mã/Ký hiệu và Tên loại nghỉ!", "error");
      return;
    }

    const parsedMaxDays =
      absModalMaxDays === "" || absModalMaxDays === null || isNaN(Number(absModalMaxDays))
        ? null
        : Math.max(0, Number(absModalMaxDays));

    const finalSalaryRate = absModalAddToTotal ? Math.max(1, Math.min(100, Number(absModalSalaryRate) || 100)) : 0;
    if (absModalMode === "create") {
      if (absenceTypes.some((a) => a.code.toUpperCase() === trimmedCode)) {
        showToast(`Mã ký hiệu [${trimmedCode}] đã tồn tại trong danh mục!`, "error");
        return;
      }

      const newType: ErpAbsenceType = {
        id: `abs-${Date.now()}`,
        stt: absenceTypes.length + 1,
        code: trimmedCode,
        name: trimmedName,
        symbol: trimmedCode,
        description: absModalDesc.trim() || trimmedName,
        addToTotalWork: absModalAddToTotal,
        hasSocialInsurance: absModalHasBhxh,
        salaryRate: finalSalaryRate,
        maxDaysPerYear: parsedMaxDays,
        allowHalfDay: absModalAllowHalfDay,
        color: absModalAddToTotal
          ? "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800"
          : absModalHasBhxh
          ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
          : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800",
      };
      const next = [...absenceTypes, newType];
      setAbsenceTypes(next);
      try {
        localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(next));
      } catch {}
      showToast(`Đã thêm mới loại nghỉ [${trimmedCode}] - ${trimmedName}`);
    } else if (editingAbsenceType) {
      const oldCode = editingAbsenceType.code;
      const isCoreCode = ["P", "CT", "CO", "OM", "TS", "R", "RO"].includes(oldCode.toUpperCase());
      const safeCode = isCoreCode ? oldCode : trimmedCode;
      const next = absenceTypes.map((item) =>
        item.id === editingAbsenceType.id
          ? {
              ...item,
              code: safeCode,
              name: trimmedName,
              symbol: safeCode,
              description: absModalDesc.trim(),
              addToTotalWork: absModalAddToTotal,
              hasSocialInsurance: absModalHasBhxh,
              salaryRate: finalSalaryRate,
              maxDaysPerYear: parsedMaxDays,
              allowHalfDay: absModalAllowHalfDay,
            }
          : item
      );
      setAbsenceTypes(next);
      try {
        localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(next));
      } catch {}

      if (oldCode !== trimmedCode) {
        setAbsenceRecords((prev) => {
          const updated = prev.map((ar) =>
            ar.absenceTypeCode === oldCode
              ? { ...ar, absenceTypeCode: trimmedCode, absenceTypeName: trimmedName }
              : ar
          );
          try {
            localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(updated));
          } catch {}
          return updated;
        });
      }
      showToast(`Đã cập nhật loại nghỉ [${trimmedCode}] - ${trimmedName}`);
    }
    setIsAbsModalOpen(false);
  };

  const handleAbsenceSave = handleSaveAllAbsenceTypes;
  const handleAbsenceExit = () => {
    handleCloseTab("khai-bao-nghi-vang");
  };

  // =========================================================================
  // HÀM ĐỒNG BỘ TOÀN DIỆN DỮ LIỆU TẤT CẢ CÁC MỤC (Sync All Modules)
  // =========================================================================
  const handleSynchronizeAllData = (silent: boolean = false) => {
    if (!isAdminRef.current) return;
    try {
      const currentEmployees = validEmployeesRef.current;
      const currentShifts = shiftsRef.current;
      const currentSchedules = schedulesRef.current;
      const currentAssignments = assignmentsRef.current;
      const currentAbsenceRecords = absenceRecordsRef.current;
      const currentAbsenceTypes = absenceTypesRef.current;
      const currentRawPunchLogs = rawPunchLogsRef.current;

      const defaultSched = currentSchedules[0] || { id: "sched-lt1", name: "Lịch trình 1" };

      // 1. Đồng bộ Assignments với danh sách nhân sự thực tế
      const updatedAssignments: ErpScheduleAssignment[] = currentEmployees.map((emp) => {
        const existing = currentAssignments.find((a) => a.employeeId === emp.id);
        const matchedSched = currentSchedules.find((s) => s.id === existing?.scheduleId);
        return {
          employeeId: emp.id,
          employeeCode: emp.employee_code || "NV",
          employeeName: emp.full_name,
          department: emp.department || "Văn phòng",
          scheduleId: matchedSched ? existing!.scheduleId : defaultSched.id,
          scheduleName: matchedSched ? matchedSched.name : defaultSched.name,
          effectiveDate: existing?.effectiveDate || "2026-10-01",
        };
      });
      setAssignments(updatedAssignments);
      assignmentsRef.current = updatedAssignments;
      localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(updatedAssignments));

      // 2. Đồng bộ Schedules với Shifts
      const validShiftCodes = new Set(currentShifts.map((s) => s.code));
      const fallbackShiftCode = currentShifts.find((s) => s.category === "WORK")?.code || "HC";
      const updatedSchedules = currentSchedules.map((sc) => ({
        ...sc,
        shifts: (sc.shifts || []).map((row) => ({
          ...row,
          sun: row.sun && !validShiftCodes.has(row.sun) && row.sun !== "OFF" ? fallbackShiftCode : row.sun,
          mon: row.mon && !validShiftCodes.has(row.mon) ? fallbackShiftCode : row.mon,
          tue: row.tue && !validShiftCodes.has(row.tue) ? fallbackShiftCode : row.tue,
          wed: row.wed && !validShiftCodes.has(row.wed) ? fallbackShiftCode : row.wed,
          thu: row.thu && !validShiftCodes.has(row.thu) ? fallbackShiftCode : row.thu,
          fri: row.fri && !validShiftCodes.has(row.fri) ? fallbackShiftCode : row.fri,
          sat: row.sat && !validShiftCodes.has(row.sat) ? fallbackShiftCode : row.sat,
        })),
        mondayShift: validShiftCodes.has(sc.mondayShift || "") ? sc.mondayShift : fallbackShiftCode,
        tuesdayShift: validShiftCodes.has(sc.tuesdayShift || "") ? sc.tuesdayShift : fallbackShiftCode,
        wednesdayShift: validShiftCodes.has(sc.wednesdayShift || "") ? sc.wednesdayShift : fallbackShiftCode,
        thursdayShift: validShiftCodes.has(sc.thursdayShift || "") ? sc.thursdayShift : fallbackShiftCode,
        fridayShift: validShiftCodes.has(sc.fridayShift || "") ? sc.fridayShift : fallbackShiftCode,
        saturdayShift: validShiftCodes.has(sc.saturdayShift || "") ? sc.saturdayShift : fallbackShiftCode,
        sundayShift: sc.sundayShift === "OFF" || validShiftCodes.has(sc.sundayShift || "") ? sc.sundayShift : "OFF",
      }));
      setSchedules(updatedSchedules);
      schedulesRef.current = updatedSchedules;
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(updatedSchedules));

      // 3. Chuẩn hóa Absence Records với Absence Types
      const normalizedAbsences = currentAbsenceRecords.map((ar) => {
        let code = ar.absenceTypeCode;
        let name = ar.absenceTypeName;
        if (code === "AL") { code = "P"; name = "Nghỉ phép"; }
        if (code === "BT") { code = "CT"; name = "Nghỉ công tác"; }
        if (code === "SL") { code = "OM"; name = "Nghỉ ốm"; }
        if (code === "UP") { code = "R0"; name = "Việc riêng không lương"; }
        const matched = currentAbsenceTypes.find((t) => t.code === code);
        return {
          ...ar,
          absenceTypeCode: code,
          absenceTypeName: matched?.name || name,
        };
      });
      setAbsenceRecords(normalizedAbsences);
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(normalizedAbsences));

      // 4. Lưu lại ca và loại nghỉ vắng
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(currentShifts));
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(currentAbsenceTypes));

      // 5. Chuẩn hóa và đồng bộ Dữ liệu Vào/Ra (Raw Punch Logs) với danh sách nhân sự (dùng Ref tránh stale closure)
      const updatedRawLogs: ErpRawPunchLog[] = currentRawPunchLogs.map((p) => {
        const matchedEmp = currentEmployees.find((e) => e.id === p.employeeId || e.employee_code === p.employeeCode);
        return matchedEmp
          ? {
              ...p,
              employeeId: matchedEmp.id,
              employeeName: matchedEmp.full_name,
              employeeCode: matchedEmp.employee_code || p.employeeCode,
              department: matchedEmp.department || p.department,
            }
          : p;
      });
      setRawPunchLogs(updatedRawLogs);
      localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(updatedRawLogs));

      // 6. Gửi lệnh tính toán công và lưu bền vững vào backend (không tính lại khi tháng đang khóa)
      const monthStr = getVnMonthString();
      const calcPromise = fetch("/api/cham-cong/tinh-toan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: monthStr }),
      }).then(async (res) => {
        if (!res.ok && res.status !== 423) {
          throw new Error("Không thể cập nhật bảng tổng hợp công trên máy chủ.");
        }
      });

      // 6.1. Kéo dữ liệu mới nhất từ Microsoft SQL Server 2019 (chống ghi đè dữ liệu đã xóa)
      const pullPromise = fetch("/api/he-thong/dong-bo-sqlserver?action=pull", { method: "GET" })
        .then(async (res) => {
          const json = (await res.json().catch(() => ({}))) as {
            success?: boolean;
            message?: string;
            error?: string;
          };
          if (!res.ok || json.success === false) {
            throw new Error(json.error || json.message || "Lỗi đồng bộ dữ liệu từ SQL Server.");
          }
          if (json.message) console.log("✓ SQL Server 2019:", json.message);
        });

      // 6.2. Kéo lại Ca làm việc, Lịch trình & Phân công mới nhất từ máy chủ (không ghi đè ngược bằng cache localStorage cũ)
      const shiftPromise = refreshShiftConfigFromServer();

      // 7. Làm mới dữ liệu từ server sau khi đồng bộ
      void Promise.all([calcPromise, pullPromise, shiftPromise])
        .then(([, , shiftOk]) => {
          if (onRefreshData) onRefreshData();
          if (!silent && shiftOk) {
            showToast("Đã đồng bộ toàn bộ dữ liệu: Dự án ⇄ Microsoft SQL Server 2019, Vào/Ra, Báo cáo tính công & Lịch trình!");
          }
        })
        .catch((syncErr: unknown) => {
          console.warn("Lỗi đồng bộ SQL Server:", syncErr);
          if (!silent) {
            showToast(
              syncErr instanceof Error ? syncErr.message : "Lỗi đồng bộ dữ liệu với SQL Server 2019.",
              "error"
            );
          }
        });
    } catch (err: unknown) {
      if (!silent) {
        showToast("Lỗi khi đồng bộ dữ liệu: " + ((err instanceof Error ? err.message : undefined) || "Không xác định"), "error");
      }
    }
  };



  // Tự động đồng bộ liên tục ngầm cho Admin/Quản lý (tắt 403 polling đối với Nhân viên thường)
  useEffect(() => {
    if (!isAdmin) return;
    // 1. Tự động đồng bộ lần đầu sau khi tải giao diện
    const initialSyncTimer = setTimeout(() => {
      handleSynchronizeAllData(true);
    }, 1200);

    // 2. Tự động đồng bộ khi người dùng quay lại tab trình duyệt
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        handleSynchronizeAllData(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 3. Tự động đồng bộ khi có thay đổi dữ liệu hoặc quẹt thẻ từ tab khác
    const handleExternalUpdate = () => {
      handleSynchronizeAllData(true);
    };
    window.addEventListener("storage", handleExternalUpdate);
    window.addEventListener("attendance_updated", handleExternalUpdate);

    // 4. Polling ngầm định kỳ mỗi 30 giây khi tab đang hiển thị
    const autoSyncInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        handleSynchronizeAllData(true);
      }
    }, 30000);

    return () => {
      clearTimeout(initialSyncTimer);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleExternalUpdate);
      window.removeEventListener("attendance_updated", handleExternalUpdate);
      clearInterval(autoSyncInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  // =========================================================================
  // XỬ LÝ QUẢN LÝ SỬA ĐỔI CA LÀM VÀ GIỜ CHẤM CÔNG (Manager Shift Override)
  // =========================================================================
  const handleOpenEditShiftModal = (row: ErpAttendanceReportRow) => {
    setEditingShiftRow(row);
    setEditShiftCode(row.shiftCode || row.scheduledShiftCode || "HC");
    setEditTimeIn(row.timeIn || "");
    setEditTimeOut(row.timeOut || "");
    setEditManagerNote(row.managerNote || (row.mismatchError ? `Quản lý điều chỉnh do: ${row.mismatchError.title}` : ""));
  };

  const handleSaveEditShift = async () => {
    if (!editingShiftRow) return;
    const rowId = editingShiftRow.id;
    const empId = editingShiftRow.employeeId;
    const dateStr = editingShiftRow.date;
    const targetMonthKey = (dateStr || "").slice(0, 7) || currentAttendanceMonthKey;
    if (lockedAttendancePeriods.includes(targetMonthKey)) {
      showToast(
        `Kỳ công tháng ${targetMonthKey.split("-")[1]}/${targetMonthKey.split("-")[0]} đã được CHỐT & KHÓA. Không thể sửa ca hoặc giờ chấm công.`,
        "error"
      );
      return;
    }

    const formattedIn = editTimeIn ? (editTimeIn.length === 5 ? `${editTimeIn}:00` : editTimeIn) : null;
    const formattedOut = editTimeOut ? (editTimeOut.length === 5 ? `${editTimeOut}:00` : editTimeOut) : null;

    // Đồng bộ atomic xuống SQL Server (nhat_ky_quet_the) qua PUT trước khi chốt UI override
    try {
      if (formattedIn || formattedOut) {
        const res = await fetch("/api/cham-cong/nhat-ky-cham-cong", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: empId,
            employeeCode: editingShiftRow.employeeCode,
            employeeName: editingShiftRow.employeeName,
            department: editingShiftRow.department || "Văn phòng",
            date: dateStr,
            inTime: formattedIn,
            outTime: formattedOut,
            note: editManagerNote || "Quản lý điều chỉnh ca & giờ chấm công",
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
        if (!res.ok || json.success === false) {
          showToast(json.error || json.message || "Không thể lưu giờ chấm công xuống SQL Server.", "error");
          return;
        }
      } else {
        const monthStr = targetMonthKey;
        const calcRes = await fetch("/api/cham-cong/tinh-toan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ month: monthStr }),
        });
        if (!calcRes.ok) {
          const errJson = await calcRes.json().catch(() => ({}));
          showToast(errJson?.error || errJson?.message || "Không thể cập nhật lại bảng công trên máy chủ.", "error");
          return;
        }
      }
    } catch {
      showToast("Lỗi kết nối khi lưu điều chỉnh ca làm lên máy chủ.", "error");
      return;
    }

    const updatedOverrides = {
      ...managerShiftOverrides,
      [rowId]: {
        shiftCode: editShiftCode,
        timeIn: editTimeIn,
        timeOut: editTimeOut,
        note: editManagerNote || "Quản lý đã duyệt điều chỉnh ca & giờ",
        updatedBy: user?.full_name || "Quản trị viên",
        updatedAt: new Date().toISOString(),
      },
    };
    setManagerShiftOverrides(updatedOverrides);
    try {
      localStorage.setItem(STORAGE_KEY_SHIFT_OVERRIDES, JSON.stringify(updatedOverrides));
    } catch {}

    await handleReloadRawLogs({ silent: true });
    if (onRefreshData) await onRefreshData();
    showToast(`Đã sửa đổi ca làm & giờ chấm công cho ${editingShiftRow.employeeName} ngày ${editingShiftRow.dateDisplay}!`);
    setEditingShiftRow(null);
  };

  // =========================================================================
  // XỬ LÝ QUẢN LÝ GỬI NHẮC NHỞ NHÂN VIÊN (Manager Send Reminder)
  // =========================================================================
  const handleOpenRemindModal = (row: ErpAttendanceReportRow) => {
    setRemindingRow(row);
    const issueDesc = row.mismatchError?.message || "Giờ vào/ra không phù hợp quy định ca làm";
    const defaultMsg = `Chào ${row.employeeName},\n\nHệ thống chấm công ghi nhận vào ngày ${row.dateDisplay}, bạn được xếp ca làm việc [${row.scheduledShiftCode}: ${row.scheduledShiftTime}], nhưng giờ chấm công thực tế là Vào: ${row.timeIn || "--:--"}, Ra: ${row.timeOut || "--:--"} (${issueDesc}).\n\nVui lòng liên hệ Quản lý bộ phận hoặc gửi đơn giải trình để bộ phận nhân sự kiểm tra và cập nhật lại dữ liệu chấm công kịp thời!`;
    setRemindMessage(defaultMsg);
    setRemindPostAnnouncement(true);
  };

  const handleSendReminder = async () => {
    if (!remindingRow) return;
    setIsSendingReminder(true);
    const rowId = remindingRow.id;

    try {
      const nowStr = new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + " " + new Date().toLocaleDateString("vi-VN");
      const updatedReminded = {
        ...remindedRecords,
        [rowId]: {
          remindedAt: nowStr,
          note: remindMessage,
        },
      };
      setRemindedRecords(updatedReminded);
      try {
        localStorage.setItem(STORAGE_KEY_REMINDED, JSON.stringify(updatedReminded));
      } catch {}

      if (remindPostAnnouncement) {
        await fetch("/api/thong-bao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: `[Nhắc nhở Chấm công] ${remindingRow.employeeName} (${remindingRow.employeeCode}) - Ngày ${remindingRow.dateDisplay}`,
            content: remindMessage,
            category: "URGENT",
            priority: "HIGH",
            author: user?.full_name || "Quản trị viên",
            author_role: "SUPER_ADMIN",
            target_department: remindingRow.department || "ALL",
            is_pinned: false,
          }),
        }).catch(() => {});
      }

      showToast(`Đã gửi thông báo nhắc nhở tới nhân viên ${remindingRow.employeeName}!`);
      setRemindingRow(null);
    } catch (e: unknown) {
      showToast("Lỗi khi gửi thông báo: " + ((e instanceof Error ? e.message : undefined) || "Không xác định"), "error");
    } finally {
      setIsSendingReminder(false);
    }
  };

  // Danh sách Ca làm việc
  const workShifts = useMemo(() => shifts.filter((s) => s.category === "WORK"), [shifts]);

  return (
    <div className="w-full flex-1 flex flex-col min-h-[calc(100vh-140px)] 2xl:min-h-[calc(100vh-160px)] rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden font-sans text-slate-800 dark:text-slate-100 transition-colors">
      
      {/* Toast thông báo */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200 ${
            toastMessage.type === "error"
              ? "bg-rose-600/95 text-white shadow-rose-900/30"
              : "bg-emerald-600/95 text-white shadow-emerald-900/30"
          }`}
        >
          {toastMessage.type === "error" ? <WarningCircle size={16} weight="bold" /> : <CheckCircle size={16} weight="bold" />}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* 2. FLAT NAVIGATION & ACTIONS HEADER (DESKTOP & TABLET: GIỮ NGUYÊN ĐẦY ĐỦ CÁC TAB CHO KẾ TOÁN/QUẢN TRỊ) */}
      {/* ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 select-none">
        {/* Nhóm tab chính dạng Segmented Control / Flat Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/60 overflow-x-auto scrollbar-none max-w-full">
          {viewScope === "system" ? (
            <>
              {/* Tab 1: Khai báo ca (Màu Xanh Dương Blue) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-ca")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-ca"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <Clock size={16} weight={activeTab === "khai-bao-ca" ? "fill" : "duotone"} className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Khai báo ca</span>
              </button>

              {/* Tab 2: Khai báo lịch trình (Màu Vàng Hổ Phách Amber) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-lich-trinh")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-lich-trinh"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <CalendarPlus size={16} weight={activeTab === "khai-bao-lich-trinh" ? "fill" : "duotone"} className="text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Khai báo lịch trình</span>
              </button>

              {/* Tab 3: Loại nghỉ vắng (Màu Xanh Mòng Két Teal) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-nghi-vang")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-nghi-vang"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <Suitcase size={16} weight={activeTab === "khai-bao-nghi-vang" ? "fill" : "duotone"} className="text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Loại nghỉ vắng</span>
              </button>

              {/* Tab 4: Khai báo ngày lễ (Màu Xanh Lá Emerald) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-ngay-le")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-ngay-le"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <CalendarPlus size={16} weight={activeTab === "khai-bao-ngay-le" ? "fill" : "duotone"} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Khai báo ngày lễ</span>
              </button>

              {/* Tab 5: Nguồn dữ liệu (Màu Tím Purple) */}
              <button
                type="button"
                onClick={() => setActiveTab("nguon-du-lieu")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "nguon-du-lieu"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <Database size={16} weight={activeTab === "nguon-du-lieu" ? "fill" : "duotone"} className="text-purple-600 dark:text-purple-400 shrink-0" />
                <span>Nguồn dữ liệu</span>
              </button>
            </>
          ) : isAdmin ? (
            <>
              {/* Tab 1: Dữ liệu vào/ra */}
              <button
                type="button"
                onClick={() => setActiveTab("du-lieu-vao-ra")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "du-lieu-vao-ra"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <Fingerprint size={16} weight={activeTab === "du-lieu-vao-ra" ? "fill" : "duotone"} className={activeTab === "du-lieu-vao-ra" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"} />
                <span>Dữ liệu vào/ra</span>
              </button>

              {/* Tab 2: Chấm công vắng */}
              <button
                type="button"
                onClick={() => setActiveTab("cham-cong-vang")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "cham-cong-vang"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <CalendarCheck size={16} weight={activeTab === "cham-cong-vang" ? "fill" : "duotone"} className={activeTab === "cham-cong-vang" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"} />
                <span>Chấm công vắng</span>
              </button>

              {/* Tab 3: Tổng hợp Báo cáo */}
              <button
                type="button"
                onClick={enterReportTab}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "tong-hop-bao-cao"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <Table size={16} weight={activeTab === "tong-hop-bao-cao" ? "fill" : "duotone"} className={activeTab === "tong-hop-bao-cao" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"} />
                <span>Tổng hợp Báo cáo</span>
              </button>

              {/* Tab 4: Sắp xếp lịch trình */}
              <button
                type="button"
                onClick={() => setActiveTab("sap-xep-lich-trinh")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "sap-xep-lich-trinh"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/50 font-medium"
                }`}
              >
                <CalendarDots size={16} weight={activeTab === "sap-xep-lich-trinh" ? "fill" : "duotone"} className={activeTab === "sap-xep-lich-trinh" ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"} />
                <span>Sắp xếp lịch trình</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setActiveTab("du-lieu-vao-ra")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "du-lieu-vao-ra"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CalendarCheck size={15} weight="duotone" className="text-emerald-600" />
                <span>Chấm công</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("cham-cong-vang")}
                className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeTab === "cham-cong-vang"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                <CalendarPlus size={15} weight="duotone" className="text-indigo-600 dark:text-indigo-400" />
                <span>Đơn xin nghỉ &amp; Giải trình</span>
              </button>
            </>
          )}
        </div>

        {/* Cụm hành động nhanh chuẩn SaaS bên phải: Tinh giản, loại bỏ thông số debug kỹ thuật */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Chốt & Khóa, Nhật ký kiểm toán: CHỈ xuất hiện trong tab Tổng hợp Báo cáo */}
          {activeTab === "tong-hop-bao-cao" && (
            <>

              {/* Cụm Chốt & Khóa kỳ chấm công (Theo Tháng hoặc Theo Ngày) */}
              {isCurrentPeriodLocked ? (
                <div className="flex items-center gap-1.5">
                  <div
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 border border-slate-900 dark:border-white text-xs font-semibold shadow-2xs select-none"
                    title={`Kỳ chấm công ${currentAttendanceMonthLabel} đã bị khóa dữ liệu phục vụ tính lương. Không thể sửa đổi.`}
                  >
                    <LockKey size={14} weight="fill" className="text-white dark:text-slate-900" />
                    <span>ĐÃ KHÓA {currentAttendanceMonthLabel.toUpperCase()}</span>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openUnlockModal("month")}
                      title={`Mở khóa kỳ chấm công ${currentAttendanceMonthLabel} (Cần nhập lý do kiểm toán)`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <LockKeyOpen size={14} weight="bold" className="text-slate-600 dark:text-slate-300" />
                      <span className="hidden sm:inline">Mở khóa</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowAuditTrailModal(true)}
                      title="Xem Nhật ký kiểm toán Khóa / Mở khóa kỳ công"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium shadow-2xs transition-all cursor-pointer"
                    >
                      <ShieldCheck size={14} weight="bold" className="text-slate-500" />
                      <span className="hidden xl:inline">Nhật ký kiểm toán</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => openLockModal("month")}
                      title={`Chốt & Khóa dữ liệu chấm công (chọn theo Tháng ${currentAttendanceMonthLabel} hoặc theo Ngày cụ thể)`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.98] text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border border-slate-900 dark:border-white text-xs font-semibold shadow-xs hover:shadow transition-all cursor-pointer"
                    >
                      <LockKey size={14} weight="bold" />
                      <span>Chốt &amp; Khóa {currentAttendanceMonthLabel}</span>
                    </button>
                  )}
                  {isAdmin && lockedDatesInCurrentMonth.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openUnlockModal("day", lockedDatesInCurrentMonth[0])}
                      title={`Đang khóa ${lockedDatesInCurrentMonth.length} ngày trong ${currentAttendanceMonthLabel}: ${lockedDatesInCurrentMonth.join(", ")}. Nhấn để xem hoặc mở khóa theo ngày.`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <LockKey size={13} weight="fill" className="text-amber-600 dark:text-amber-400" />
                      <span>Đã chốt {lockedDatesInCurrentMonth.length} ngày</span>
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setShowAuditTrailModal(true)}
                      title="Xem Nhật ký kiểm toán Khóa / Mở khóa kỳ công"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium shadow-2xs transition-all cursor-pointer"
                    >
                      <ShieldCheck size={14} weight="bold" className="text-slate-500" />
                      <span className="hidden xl:inline">Nhật ký kiểm toán</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. NỘI DUNG CHÍNH THEO TAB ĐANG MỞ                                       */}
      {/* ========================================================================= */}
      <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-3 sm:p-4 min-h-[380px] sm:min-h-[480px] lg:min-h-[580px] overflow-y-auto">

        {/* ===================================================================== */}
        {/* TAB 1: KHAI BÁO CA LÀM VIỆC (CHÍNH XÁC 100% media_1790769747877.png)   */}
        {/* ===================================================================== */}
        {(isAdmin || viewScope === "system") && activeTab === "khai-bao-ca" && (
          <div className="bg-slate-100/80 dark:bg-slate-900/90 rounded-2xl border border-slate-300 dark:border-slate-700/80 shadow-lg p-3 sm:p-4 text-xs font-sans">
            
            {/* STICKY HEADER CỐ ĐỊNH: TIÊU ĐỀ + BỘ NÚT HÀNH ĐỘNG + DẢI CHỌN CA LÀM VIỆC (CỐ ĐỊNH TRÊN CÙNG) */}
            <div className="sticky top-0 z-20 -mx-3 sm:-mx-4 -mt-3 sm:-mt-4 p-3 sm:p-4 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-300 dark:border-slate-700/80 rounded-t-2xl shadow-xs select-none space-y-2.5 mb-3.5">
              {/* DÒNG 1: TIÊU ĐỀ CA & BỘ NÚT HÀNH ĐỘNG CỐ ĐỊNH */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shrink-0">
                    <CalendarPlus size={16} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    Khai báo ca làm việc
                  </h3>
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pl-2.5 border-l border-slate-300 dark:border-slate-700">
                    <span>Đang cấu hình:</span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold font-mono text-xs border border-slate-300 dark:border-slate-700">
                      [{formCode}] {formName}
                    </span>
                  </div>
                </div>

                {/* BỘ NÚT HÀNH ĐỘNG CHUẨN SAAS TỐI GIẢN */}
                <div className="flex items-center gap-2 flex-wrap">
                  {/* 1. Tạo ca mới */}
                  <button
                    type="button"
                    onClick={handleShiftNew}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Thêm một ca làm việc mới vào hệ thống"
                  >
                    <FilePlus size={15} weight="bold" className="text-blue-600 dark:text-blue-400" />
                    <span>Tạo ca mới</span>
                  </button>

                  {/* 2. Xóa ca: dạng icon thùng rác viền mờ, đặt góc xa tách biệt an toàn */}
                  {selectedShiftId && shifts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setIsShiftDeleteDialogOpen(true)}
                      aria-label={`Xóa ca làm việc [${selectedShift?.code || formCode}]`}
                      className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700/80 hover:border-rose-200 dark:hover:border-rose-900 transition-all cursor-pointer active:scale-95"
                      title={`Xóa ca làm việc [${selectedShift?.code || formCode}]`}
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                  )}

                  {/* Vạch phân cách an toàn cho cụm lưu trữ */}
                  <div className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5 hidden sm:block" />

                  {/* 3. 1 nút phụ duy nhất: Hủy / Đặt lại (Ghost/Outline) */}
                  <button
                    type="button"
                    onClick={handleShiftCancelOrReset}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Bỏ các thay đổi vừa gõ và khôi phục lại cấu hình ca đã lưu"
                  >
                    <ArrowsClockwise size={15} weight="bold" className="text-slate-500 dark:text-slate-400" />
                    <span>Hủy / Đặt lại</span>
                  </button>

                  {/* 4. 1 nút chính: Lưu thay đổi (Primary - Xanh lá) */}
                  <button
                    type="button"
                    onClick={handleShiftSave}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-xs transition-all cursor-pointer ring-2 ring-emerald-500/20"
                    title="Lưu tất cả các thay đổi vừa chỉnh sửa của ca làm việc"
                  >
                    <FloppyDisk size={15} weight="bold" />
                    <span>Lưu thay đổi</span>
                  </button>
                </div>
              </div>

              {/* DÒNG 2: THANH CHỌN CA LÀM VIỆC DẠNG CARD NGANG (CỐ ĐỊNH TRÊN HEADER ĐỂ CHUYỂN CA TỨC THÌ) */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-300 dark:border-slate-700 p-2 sm:p-2.5 shadow-2xs">
                <div className="flex items-center justify-between gap-2 mb-1.5 pb-1 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Clock size={15} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                    <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      Danh sách Ca làm việc ({workShifts.length} ca)
                    </span>
                  </div>
                </div>

                {/* Dải danh sách ca dạng Card ngang (ĐỒNG BỘ 2-WAY DATA BINDING THỜI GIAN THỰC) */}
                <div className="flex items-center gap-2.5 overflow-x-auto pb-0.5 pt-0.5 select-none scrollbar-thin">
                  {workShifts.map((s) => {
                    const isSelected = selectedShiftId === s.id;
                    // Khi ca đang được chọn -> Đọc dữ liệu trực tiếp từ state form đang chỉnh sửa
                    const displayCode = isSelected ? formCode : s.code;
                    const displayName = isSelected ? formName : s.name;
                    const displayStart = isSelected ? formFirstHalfStart : s.firstHalfStart;
                    const displayEnd = isSelected ? formSecondHalfEnd : s.secondHalfEnd;
                    const displayMins = isSelected
                      ? (formFirstHalfMinutes + formSecondHalfMinutes)
                      : (s.firstHalfMinutes + s.secondHalfMinutes);
                    const displayHours = (displayMins / 60).toFixed(1);
                    
                    // Quy đổi số công chuẩn xác theo giờ làm việc & hệ số chế độ làm việc (x2 cho ngày nghỉ 200%, x3 cho ngày lễ 300%)
                    const activeCoeff = isSelected
                      ? (formWorkType.includes("300%") ? 3.0 : formWorkType.includes("200%") ? 2.0 : formWorkType.includes("150%") ? 1.5 : formWorkType.includes("130%") ? 1.3 : 1.0)
                      : (s.workCoefficient || (s.workType?.includes("300%") ? 3.0 : s.workType?.includes("200%") ? 2.0 : s.workType?.includes("150%") ? 1.5 : s.workType?.includes("130%") ? 1.3 : 1.0));

                    let baseWorkDay = 1.0;
                    if (displayMins >= 210 && displayMins <= 270) {
                      baseWorkDay = 0.5;
                    } else if (displayMins < 450) {
                      baseWorkDay = Number((displayMins / 480).toFixed(2));
                    }

                    const totalWorkDay = Number((baseWorkDay * activeCoeff).toFixed(1));

                    let workLabel = `${totalWorkDay} công`;
                    let workBadgeClass = "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800";

                    if (activeCoeff > 1.0) {
                      workLabel = `${totalWorkDay} công (x${activeCoeff})`;
                      workBadgeClass = "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800 font-bold";
                    } else if (baseWorkDay === 0.5) {
                      workLabel = "0.5 công";
                      workBadgeClass = "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800";
                    } else if (displayMins < 450) {
                      workLabel = `${displayHours}h / Part-time`;
                      workBadgeClass = "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800";
                    }

                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedShiftId(s.id)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs transition-all cursor-pointer shrink-0 border text-left ${
                          isSelected
                            ? "bg-amber-100/90 dark:bg-amber-950/70 border-amber-500 dark:border-amber-600 text-amber-950 dark:text-amber-100 shadow-xs ring-2 ring-amber-400/30 font-bold"
                            : "bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                        }`}
                      >
                        <span
                          className={`px-2 py-0.5 rounded font-mono font-bold text-xs ${
                            isSelected
                              ? "bg-amber-500 text-white shadow-2xs"
                              : "bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {displayCode}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-bold text-xs leading-tight truncate">{displayName}</span>
                            <span className={`text-[9px] px-1.5 py-0.2 rounded font-sans font-bold ${workBadgeClass}`}>
                              {workLabel}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                            <span>{displayStart?.slice(0, 5) || "08:00"} - {displayEnd?.slice(0, 5) || "17:00"}</span>
                            <span className="font-bold text-blue-600 dark:text-blue-400 font-sans">({displayHours}h)</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* VÙNG DỮ LIỆU CUỘN LÊN XUỐNG ĐỘC LẬP: Chỉ có form chi tiết bên dưới cuộn, header và dải ca luôn cố định ở trên */}
            <div className="overflow-y-auto max-h-[calc(100vh-270px)] min-h-[280px] sm:min-h-[380px] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overscroll-contain pr-1 scrollbar-thin">
              {/* FORM CẤU HÌNH CHI TIẾT TOÀN DIỆN (FULL-WIDTH 100%) */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-300 dark:border-slate-700 p-4 shadow-2xs flex flex-col justify-between space-y-4">
                
                {/* PHẦN 1: THÔNG TIN CHUNG & QUY TẮC VÀO RA */}
                <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80">
                  <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mb-2.5 flex items-center gap-2">
                    <div className="p-1 rounded-md bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span>1. Thông tin chung & Quy tắc vào/ra</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Mã ca :</label>
                      <input
                        type="text"
                        value={formCode}
                        onChange={(e) => setFormCode(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Tên ca :</label>
                      <input
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-medium bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs"
                      />
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Loại ca :</label>
                      <select
                        value={
                          ["Ca sáng", "Ca chiều", "Hành chính", "Ca ngày tiêu chuẩn (100%)"].includes(formShiftType)
                            ? "Ca ngày tiêu chuẩn (100%)"
                            : formShiftType === "Ca tối"
                            ? "Ca bán thời gian (Part-time)"
                            : formShiftType
                        }
                        onChange={(e) => setFormShiftType(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer font-medium"
                      >
                        <option value="Ca ngày tiêu chuẩn (100%)">Ca ngày tiêu chuẩn (100%)</option>
                        <option value="Ca đêm (+30% BLLĐ)">Ca đêm (+30% BLLĐ)</option>
                        <option value="Ca gãy (Split shift)">Ca gãy (Split shift)</option>
                        <option value="Ca xoay (Rotating)">Ca xoay (Rotating)</option>
                        <option value="Ca bán thời gian (Part-time)">Ca bán thời gian (Part-time)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Trạng thái ca :</label>
                      <select
                        value={formIsActive ? "active" : "inactive"}
                        onChange={(e) => setFormIsActive(e.target.value === "active")}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer font-medium"
                      >
                        <option value="active">🟢 Đang áp dụng</option>
                        <option value="inactive">⚪ Tạm ngưng</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Quy tắc nhận diện Vào/Ra :</label>
                      <select
                        value={formInOutStatus}
                        onChange={(e) => setFormInOutStatus(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="Xen kẽ trạng thái">Xen kẽ trạng thái (Quẹt 1 Vào - Quẹt 2 Ra)</option>
                        <option value="Tự động theo giờ">Tự động theo giờ (Vào ca / Tan ca)</option>
                        <option value="Cố định vào/ra">Cố định theo phím máy chấm công</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Cách chọn cặp vào ra :</label>
                      <select
                        value={formPairingMode}
                        onChange={(e) => setFormPairingMode(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="Vào đầu - Ra cuối">Vào đầu - Ra cuối</option>
                        <option value="Theo từng cặp vào ra">Theo từng cặp vào ra</option>
                        <option value="Lần đầu trong ngày">Lần đầu trong ngày</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Chế độ làm việc & Hệ số công :</label>
                      <select
                        value={formWorkType}
                        onChange={(e) => setFormWorkType(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer font-medium"
                      >
                        <option value="Ngày thường (100%)">Ngày thường (Hệ số 100% - 1.0 công)</option>
                        <option value="Ca chuẩn (1 công)">Ca chuẩn (1.0 công chuẩn 8h)</option>
                        <option value="Ca nửa ngày (0.5 công)">Ca nửa ngày (0.5 công / 4.0h)</option>
                        <option value="Ca đêm (130%)">Ca đêm (Hệ số 130% theo Luật Lao động)</option>
                        <option value="Làm thêm ngày nghỉ (200%)">Làm thêm ngày nghỉ hàng tuần (Hệ số 200%)</option>
                        <option value="Làm thêm ngày lễ (300%)">Làm thêm ngày Lễ, Tết (Hệ số 300%)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* THANH TIMELINE TRỰC QUAN 24H (VISUAL SHIFT BAR) CO GIÃN THỜI GIAN THỰC */}
                {(() => {
                  const toPercent = (timeStr?: string): number => {
                    if (!timeStr) return 0;
                    const parts = timeStr.trim().split(":").map(Number);
                    if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return 0;
                    const mins = parts[0] * 60 + parts[1] + (parts[2] ? parts[2] / 60 : 0);
                    return Math.min(Math.max((mins / 1440) * 100, 0), 100);
                  };

                  const toMins = (timeStr?: string): number => {
                    if (!timeStr) return 0;
                    const parts = timeStr.trim().split(":").map(Number);
                    if (parts.length < 2 || isNaN(parts[0]) || isNaN(parts[1])) return 0;
                    return parts[0] * 60 + parts[1];
                  };

                  const firstEndPct = toPercent(formFirstHalfEnd);
                  const otStartPct = toPercent(formOtStartTime);

                  const detectStartMins = toMins(formDetectStart);
                  const detectEndMins = toMins(formDetectEnd);
                  const shiftEndMins = toMins(formSecondHalfEnd);
                  const shiftStartMins = toMins(formFirstHalfStart);

                  const isShiftOvernight = shiftEndMins < shiftStartMins;
                  const isDetectOvernight = detectEndMins < detectStartMins;
                  const isOvernight = isShiftOvernight || isDetectOvernight;

                  let hasEndMismatch = false;
                  let hasStartMismatch = false;

                  if (!isOvernight) {
                    hasEndMismatch = detectEndMins > 0 && shiftEndMins > detectEndMins;
                    hasStartMismatch = detectStartMins > 0 && shiftStartMins < detectStartMins;
                  } else {
                    if (isShiftOvernight && !isDetectOvernight) {
                      hasEndMismatch = true;
                    } else if (isShiftOvernight && isDetectOvernight) {
                      hasEndMismatch = shiftEndMins > detectEndMins;
                      hasStartMismatch = shiftStartMins < detectStartMins;
                    }
                  }

                  // Hàm tách các phân đoạn thời gian vượt qua nửa đêm (24:00 / 00:00) thành 2 đoạn liên tục
                  interface TimelineSegment {
                    leftPct: number;
                    widthPct: number;
                    period: "today" | "next_day" | "normal";
                    startStr: string;
                    endStr: string;
                  }

                  const getTimelineSegments = (startStr?: string, endStr?: string): TimelineSegment[] => {
                    if (!startStr || !endStr) return [];
                    const startM = toMins(startStr);
                    const endM = toMins(endStr);
                    if (isNaN(startM) || isNaN(endM) || (startM === 0 && endM === 0 && startStr === endStr)) return [];
                    if (startM === endM) return [];

                    if (endM < startM) {
                      // Vượt qua nửa đêm (Crosses midnight): tách thành 2 phân đoạn liên tục
                      const todayLeft = (startM / 1440) * 100;
                      const todayWidth = ((1440 - startM) / 1440) * 100;

                      const nextLeft = 0;
                      const nextWidth = (endM / 1440) * 100;

                      const segments: TimelineSegment[] = [];
                      if (todayWidth > 0.01) {
                        segments.push({
                          leftPct: todayLeft,
                          widthPct: todayWidth,
                          period: "today",
                          startStr: startStr.slice(0, 5),
                          endStr: "24:00",
                        });
                      }
                      if (nextWidth > 0.01) {
                        segments.push({
                          leftPct: nextLeft,
                          widthPct: nextWidth,
                          period: "next_day",
                          startStr: "00:00",
                          endStr: endStr.slice(0, 5),
                        });
                      }
                      return segments;
                    } else {
                      // Phân đoạn bình thường trong ngày
                      const left = (startM / 1440) * 100;
                      const width = Math.max(((endM - startM) / 1440) * 100, 0);
                      if (width <= 0.01) return [];
                      return [
                        {
                          leftPct: left,
                          widthPct: width,
                          period: "normal",
                          startStr: startStr.slice(0, 5),
                          endStr: endStr.slice(0, 5),
                        },
                      ];
                    }
                  };

                  const hasBreak = Boolean(
                    formFirstHalfEnd &&
                    formSecondHalfStart &&
                    toMins(formFirstHalfEnd) !== toMins(formSecondHalfStart)
                  );

                  const detectSegments = getTimelineSegments(formDetectStart, formDetectEnd);
                  const firstHalfSegments = getTimelineSegments(formFirstHalfStart, formFirstHalfEnd);
                  const breakSegments = hasBreak ? getTimelineSegments(formFirstHalfEnd, formSecondHalfStart) : [];
                  const secondHalfSegments = getTimelineSegments(formSecondHalfStart, formSecondHalfEnd);

                  return (
                    <div className="bg-slate-50/80 dark:bg-slate-800/50 rounded-xl p-3 sm:p-3.5 border border-slate-200 dark:border-slate-700/80 shadow-2xs space-y-2.5">
                      {/* Tiêu đề & Chú thích các dải màu */}
                      <div className="flex items-center justify-between gap-2 flex-wrap pb-1 border-b border-slate-200/70 dark:border-slate-700/70">
                        <div className="flex items-center gap-2">
                          <div className="p-1 rounded-md bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800">
                            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                            2. Dòng thời gian trực quan 24h (Visual Shift Timeline)
                          </span>
                          {isOvernight && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200">
                              🌙 Ca làm việc qua đêm
                            </span>
                          )}
                        </div>

                        {/* Chú giải ý nghĩa các dải màu */}
                        <div className="flex items-center gap-3 text-[11px] select-none flex-wrap">
                          <div className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 border border-slate-400"></span>
                            <span className="text-slate-600 dark:text-slate-300">
                              Khung quẹt thẻ ({formDetectStart?.slice(0, 5)} - {formDetectEnd?.slice(0, 5)}{detectEndMins < detectStartMins ? " +1" : ""})
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-emerald-500 shadow-2xs"></span>
                            <span className="text-slate-600 dark:text-slate-300 font-semibold">
                              Giờ làm chính ({formFirstHalfStart?.slice(0, 5)} - {formSecondHalfEnd?.slice(0, 5)}{isOvernight ? " +1" : ""})
                            </span>
                          </div>
                          {hasBreak ? (
                            <div className="flex items-center gap-1.5">
                              <span className="size-2.5 rounded-xs bg-amber-400"></span>
                              <span className="text-slate-600 dark:text-slate-300">
                                Nghỉ ({formFirstHalfEnd?.slice(0, 5)} - {formSecondHalfStart?.slice(0, 5)})
                              </span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <span className="size-2.5 rounded-xs bg-emerald-400"></span>
                              <span className="text-slate-600 dark:text-slate-300">
                                Ca liên tục (Không nghỉ)
                              </span>
                            </div>
                          )}
                          <div className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-purple-500"></span>
                            <span className="text-slate-600 dark:text-slate-300">
                              OT sau ca ({formOtStartTime?.slice(0, 5)}{toMins(formOtStartTime) < shiftStartMins && isOvernight ? " +1" : ""})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Cảnh báo tâm lý học thị giác: Kế toán cấu hình nhầm giữa Giờ ca & Mốc quẹt thẻ */}
                      {(hasEndMismatch || hasStartMismatch) && (
                        <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] text-rose-800 dark:text-rose-200 flex items-center gap-2">
                          <WarningCircle size={15} weight="fill" className="text-rose-600 shrink-0" />
                          <div>
                            {hasEndMismatch && (
                              <span>⚠️ <strong>Cảnh báo cấu hình lệch:</strong> Giờ kết thúc ca (<strong>{formSecondHalfEnd}</strong>) vượt ngoài Mốc kết thúc xác định ca (<strong>{formDetectEnd}</strong>). Nhân viên quẹt thẻ ra về sẽ bị mất công!</span>
                            )}
                            {hasStartMismatch && (
                              <span className="block mt-0.5">⚠️ <strong>Cảnh báo cấu hình lệch:</strong> Giờ bắt đầu ca (<strong>{formFirstHalfStart}</strong>) sớm hơn Mốc bắt đầu xác định ca (<strong>{formDetectStart}</strong>)!</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* VÙNG THƯỚC ĐO 24H & DẢI MÀU CO GIÃN THỜI GIAN THỰC */}
                      <div className="space-y-1 select-none">
                        {/* Thước đo các mốc giờ 00h -> 24h */}
                        <div className="relative h-4 text-[10px] font-mono text-slate-400 dark:text-slate-500">
                          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((hour) => {
                            const pct = (hour / 24) * 100;
                            return (
                              <div
                                key={hour}
                                className="absolute transform -translate-x-1/2 flex flex-col items-center"
                                style={{ left: `${pct}%` }}
                              >
                                <span>{String(hour).padStart(2, "0")}:00</span>
                                <div className="w-px h-1 bg-slate-300 dark:bg-slate-700 mt-0.5"></div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Thanh Timeline tổng thể 24h */}
                        <div className="relative h-11 bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 overflow-hidden shadow-inner">
                          {/* Lưới vạch chia mờ mỗi 3 giờ */}
                          {[0, 3, 6, 9, 12, 15, 18, 21, 24].map((hour) => (
                            <div
                              key={hour}
                              className="absolute top-0 bottom-0 w-px bg-slate-100 dark:bg-slate-800 pointer-events-none"
                              style={{ left: `${(hour / 24) * 100}%` }}
                            />
                          ))}

                          {/* 1. DẢI XÁM MỜ: KHUNG CHO PHÉP QUẸT THẺ (MỐC XÁC ĐỊNH CA - TÁCH 2 PHÂN ĐOẠN NẾU QUA ĐÊM) */}
                          {detectSegments.map((seg, idx) => (
                            <div
                              key={`detect-${seg.period}-${idx}`}
                              className={`absolute top-1 bottom-1 bg-slate-200/90 dark:bg-slate-750/90 border border-slate-400/80 dark:border-slate-600 flex items-center justify-between px-2 text-[10px] font-mono text-slate-600 dark:text-slate-300 shadow-2xs transition-all duration-300 overflow-hidden ${
                                seg.period === "today"
                                  ? "rounded-l-lg rounded-r-none border-r-dashed border-r-slate-400/60"
                                  : seg.period === "next_day"
                                  ? "rounded-r-lg rounded-l-none border-l-dashed border-l-slate-400/60"
                                  : "rounded-lg"
                              }`}
                              style={{
                                left: `${seg.leftPct}%`,
                                width: `${seg.widthPct}%`,
                              }}
                              title={
                                seg.period === "today"
                                  ? `Khung quẹt thẻ hôm nay: ${seg.startStr} ➔ 24:00`
                                  : seg.period === "next_day"
                                  ? `Khung quẹt thẻ hôm sau: 00:00 ➔ ${seg.endStr}`
                                  : `Khung giờ quẹt thẻ hợp lệ: ${formDetectStart} -> ${formDetectEnd}`
                              }
                            >
                              {seg.period === "today" ? (
                                <>
                                  <span className="opacity-80 font-semibold truncate text-[9px] md:text-[10px]">
                                    Quẹt vào: {seg.startStr}
                                  </span>
                                  <span className="opacity-80 font-semibold truncate text-[9px] md:text-[10px]">
                                    ➔ 24:00
                                  </span>
                                </>
                              ) : seg.period === "next_day" ? (
                                <>
                                  <span className="opacity-80 font-semibold truncate text-[9px] md:text-[10px]">
                                    00:00 ➔
                                  </span>
                                  <span className="opacity-80 font-semibold truncate text-[9px] md:text-[10px]">
                                    Quẹt ra: {seg.endStr}
                                  </span>
                                </>
                              ) : null}
                            </div>
                          ))}

                          {/* 2. DẢI GIỜ LÀM CHÍNH: NẾU CA LIÊN TỤC KHÔNG NGHỈ (VD CA 4H) THÌ VẼ 1 KHỐI DUY NHẤT */}
                          {!hasBreak && (!formBreakTotal || formBreakTotal === 0) ? (
                            getTimelineSegments(formFirstHalfStart, formSecondHalfEnd).map((seg, idx) => (
                              <div
                                key={`continuous-${seg.period}-${idx}`}
                                className={`absolute top-1.5 bottom-1.5 bg-gradient-to-r from-emerald-500 via-emerald-600 to-teal-600 text-white flex items-center justify-center font-bold text-[10px] shadow-xs transition-all duration-300 overflow-hidden z-10 px-2 ${
                                  seg.period === "today"
                                    ? "rounded-l-md rounded-r-none border-r border-dashed border-white/50"
                                    : seg.period === "next_day"
                                    ? "rounded-r-md rounded-l-none border-l border-dashed border-white/50"
                                    : "rounded-md"
                                }`}
                                style={{
                                  left: `${seg.leftPct}%`,
                                  width: `${seg.widthPct}%`,
                                }}
                                title={`Ca làm việc liên tục: ${formFirstHalfStart} - ${formSecondHalfEnd} (${(formFirstHalfMinutes + formSecondHalfMinutes)} phút)`}
                              >
                                <span className="truncate whitespace-nowrap">
                                  {seg.startStr} - {seg.endStr} (Ca liên tục)
                                </span>
                              </div>
                            ))
                          ) : (
                            <>
                              {/* 2.1. Nửa ca đầu */}
                              {firstHalfSegments.map((seg, idx) => (
                                <div
                                  key={`first-${seg.period}-${idx}`}
                                  className={`absolute top-1.5 bottom-1.5 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white flex items-center justify-center font-bold text-[10px] shadow-xs transition-all duration-300 overflow-hidden z-10 px-1 ${
                                    seg.period === "today"
                                      ? "rounded-l-md rounded-r-none border-r border-dashed border-white/50"
                                      : seg.period === "next_day"
                                      ? "rounded-r-md rounded-l-none border-l border-dashed border-white/50"
                                      : "rounded-l-md"
                                  }`}
                                  style={{
                                    left: `${seg.leftPct}%`,
                                    width: `${seg.widthPct}%`,
                                  }}
                                  title={`Nửa ca đầu: ${formFirstHalfStart} - ${formFirstHalfEnd} (${formFirstHalfMinutes} phút)`}
                                >
                                  <span className="truncate whitespace-nowrap">
                                    {seg.startStr} - {seg.endStr}
                                  </span>
                                </div>
                              ))}

                              {/* 2.2. Vạch / Dải vàng nghỉ trưa */}
                              {breakSegments.map((seg, idx) => (
                                <div
                                  key={`break-${seg.period}-${idx}`}
                                  className={`absolute top-1.5 bottom-1.5 bg-amber-400 dark:bg-amber-500 text-amber-950 flex items-center justify-center font-bold text-[9px] shadow-xs transition-all duration-300 z-10 overflow-hidden px-0.5 ${
                                    seg.period === "today"
                                      ? "rounded-none border-r border-dashed border-amber-700/50"
                                      : seg.period === "next_day"
                                      ? "rounded-none border-l border-dashed border-amber-700/50"
                                      : "rounded-none"
                                  }`}
                                  style={{
                                    left: `${seg.leftPct}%`,
                                    width: `${seg.widthPct}%`,
                                  }}
                                  title={`Nghỉ giữa ca: ${formFirstHalfEnd} - ${formSecondHalfStart}`}
                                >
                                  <span className="truncate">Nghỉ</span>
                                </div>
                              ))}

                              {/* 2.3. Nửa ca sau */}
                              {secondHalfSegments.map((seg, idx) => (
                                <div
                                  key={`second-${seg.period}-${idx}`}
                                  className={`absolute top-1.5 bottom-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex items-center justify-center font-bold text-[10px] shadow-xs transition-all duration-300 overflow-hidden z-10 px-1 ${
                                    seg.period === "today"
                                      ? "rounded-none border-r border-dashed border-white/60"
                                      : seg.period === "next_day"
                                      ? "rounded-r-md border-l border-dashed border-white/60"
                                      : "rounded-r-md"
                                  }`}
                                  style={{
                                    left: `${seg.leftPct}%`,
                                    width: `${seg.widthPct}%`,
                                  }}
                                  title={`Nửa ca sau: ${formSecondHalfStart} - ${formSecondHalfEnd} (${formSecondHalfMinutes} phút)`}
                                >
                                  <span className="truncate whitespace-nowrap">
                                    {seg.startStr} - {seg.endStr}
                                  </span>
                                </div>
                              ))}
                            </>
                          )}

                          {/* 5. VẠCH CHỈ THỊ OT BẮT ĐẦU TÍNH SAU CA */}
                          {otStartPct > 0 && (
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-purple-500 z-20"
                              style={{ left: `${otStartPct}%` }}
                              title={`Mốc bắt đầu tính làm thêm sau ca: ${formOtStartTime}${toMins(formOtStartTime) < shiftStartMins && isOvernight ? " (+1)" : ""}`}
                            >
                              <div className="absolute -top-1 -left-1 size-2.5 rounded-full bg-purple-500 ring-2 ring-white dark:ring-slate-900 shadow-xs"></div>
                            </div>
                          )}
                        </div>

                        {/* Thẻ chỉ số tổng kết nhanh dưới thanh Timeline */}
                        {(() => {
                          const totalShiftMinutes = (Number(formFirstHalfMinutes) || 0) + (Number(formSecondHalfMinutes) || 0);
                          const totalShiftHours = (totalShiftMinutes / 60).toFixed(1);
                          const isStandard8Hours = totalShiftMinutes === 480;
                          const isHalfDayShift = totalShiftMinutes === 240 || (totalShiftMinutes >= 210 && totalShiftMinutes <= 270);

                          return (
                            <div className="space-y-2 pt-0.5">
                              {/* Dòng tóm tắt thông số */}
                              <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 flex-wrap gap-2">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>🕒 Giờ ca: <strong className="font-mono text-emerald-700 dark:text-emerald-400 font-bold">{formFirstHalfStart?.slice(0, 5)} ➔ {formSecondHalfEnd?.slice(0, 5)}{isOvernight ? " (+1)" : ""}</strong></span>
                                  <span>•</span>
                                  <span>Tổng giờ làm chuẩn: <strong className="font-mono text-blue-700 dark:text-blue-400 font-bold">{totalShiftHours} giờ</strong> ({totalShiftMinutes} phút)</span>
                                  {isStandard8Hours ? (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 inline-flex items-center gap-1">
                                      <Check size={11} weight="bold" />
                                      <span>Chuẩn 8.0h (1.0 công)</span>
                                    </span>
                                  ) : isHalfDayShift ? (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-300 dark:border-blue-700 inline-flex items-center gap-1">
                                      <Check size={11} weight="bold" />
                                      <span>Ca nửa ngày ({totalShiftHours}h / 0.5 công)</span>
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700 inline-flex items-center gap-1">
                                      <WarningCircle size={11} weight="fill" />
                                      <span>{totalShiftHours}h (Khác ca chuẩn)</span>
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>🎯 Khung nhận diện: <strong className="font-mono text-slate-700 dark:text-slate-200 font-bold">{formDetectStart?.slice(0, 5)} ~ {formDetectEnd?.slice(0, 5)}{detectEndMins < detectStartMins ? " (+1)" : ""}</strong></span>
                                  <span>•</span>
                                  <span>⚡ Bắt đầu OT: <strong className="font-mono text-purple-700 dark:text-purple-400 font-bold">{formOtStartTime?.slice(0, 5)}{toMins(formOtStartTime) < shiftStartMins && isOvernight ? " (+1)" : ""}</strong></span>
                                </div>
                              </div>

                              {/* Cảnh báo khi tổng giờ khác 8h chuẩn và không phải ca nửa ngày 4h chuẩn */}
                              {!isStandard8Hours && !isHalfDayShift && (() => {
                                const standardHoursRange =
                                  (formCode === "C1" || formName.toLowerCase().includes("sáng")) ? "06h - 14h" :
                                  (formCode === "C2" || formName.toLowerCase().includes("chiều")) ? "14h - 22h" :
                                  (formCode === "C3" || formName.toLowerCase().includes("tối")) ? "22h - 06h" :
                                  "08h - 17h";

                                return (
                                  <div className="p-2 sm:p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2.5 flex-wrap shadow-2xs">
                                    <div className="flex items-center gap-2">
                                      <WarningCircle size={16} weight="fill" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                      <span>
                                        <strong>Cảnh báo thời lượng ca:</strong> Đang cài đặt <strong className="font-mono">{totalShiftHours} giờ</strong> ({totalShiftMinutes} phút), {totalShiftMinutes < 480 ? `thiếu ${480 - totalShiftMinutes} phút so với ca chuẩn 8.0h (480 phút)` : `vượt ${totalShiftMinutes - 480} phút so với ca chuẩn 8.0h`}.
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (formCode === "C1" || formName.toLowerCase().includes("sáng")) {
                                          applyStandardShiftPreset("c1_morning");
                                        } else if (formCode === "C2" || formName.toLowerCase().includes("chiều")) {
                                          applyStandardShiftPreset("c2_afternoon");
                                        } else if (formCode === "C3" || formName.toLowerCase().includes("tối")) {
                                          applyStandardShiftPreset("c3_night");
                                        } else {
                                          applyStandardShiftPreset("office");
                                        }
                                      }}
                                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] shadow-2xs transition-all cursor-pointer active:scale-95 shrink-0"
                                      title={`Áp dụng khung giờ chuẩn 8.0h (${standardHoursRange}) cho ca làm việc này`}
                                    >
                                      <Sparkle size={13} weight="fill" />
                                      <span>⚡ Áp dụng ca chuẩn 8.0h ({standardHoursRange})</span>
                                    </button>
                                  </div>
                                );
                              })()}

                              {/* Thanh công cụ tương tác 2 chiều: Stepper chỉnh nhanh +/- 30p & Phím tắt Ca chuẩn 8h */}
                              <div className="flex items-center justify-between gap-2.5 flex-wrap pt-1.5 border-t border-slate-200/70 dark:border-slate-700/70 text-xs">
                                {/* Bộ Stepper +/- 30p */}
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
                                    <span className="text-[11px] text-slate-500 font-medium">Giờ vào:</span>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftStart(-30)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Lùi giờ vào 30 phút"
                                    >
                                      -30p
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftStart(30)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Tăng giờ vào 30 phút"
                                    >
                                      +30p
                                    </button>
                                  </div>

                                  <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
                                    <span className="text-[11px] text-slate-500 font-medium">Giờ ra:</span>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftEnd(-30)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Lùi giờ ra 30 phút"
                                    >
                                      -30p
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftEnd(30)}
                                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Tăng giờ ra 30 phút"
                                    >
                                      +30p
                                    </button>
                                  </div>
                                </div>

                                {/* Phím tắt áp dụng nhanh Preset ca thông dụng (4h và 8h) */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">Mẫu ca thông dụng:</span>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c1_morning_half")}
                                    className="px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700 hover:bg-blue-100"
                                    title="C1 Ca sáng nửa ngày: 07:30 - 11:30 (4h / 0.5 công)"
                                  >
                                    ⚡ Sáng 4h (07h30-11h30)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c2_afternoon_half")}
                                    className="px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-300 dark:border-teal-700 hover:bg-teal-100"
                                    title="C2 Ca chiều nửa ngày: 13:00 - 17:00 (4h / 0.5 công)"
                                  >
                                    ⚡ Chiều 4h (13h-17h)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("office")}
                                    className="px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 hover:bg-emerald-100"
                                    title="HC Hành chính: 08:00 - 17:00 (nghỉ trưa 12h-13h, 8h làm)"
                                  >
                                    HC 8h (08h-17h)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c3_night")}
                                    className="px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700 hover:bg-purple-100"
                                    title="C3 Ca tối: 22:00 - 06:00 (8h qua đêm)"
                                  >
                                    C3 Tối (22h-06h)
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })()}

                {/* PHẦN 2: THỜI GIAN CÁC NỬA CA & MỐC XÁC ĐỊNH (3 CỘT CÂN ĐỐI) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {/* Card 2.1: Nửa ca đầu & OT */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <SunMedium className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span>3.1 Thời gian nửa ca đầu & OT</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG bắt đầu ca :</span>
                      <input
                        type="text"
                        value={formFirstHalfStart}
                        onChange={(e) => handleFirstHalfStartChange(e.target.value)}
                        onBlur={(e) => setFormFirstHalfStart(formatTimePad(e.target.value))}
                        placeholder="08:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG kết thúc nửa đầu :</span>
                      <input
                        type="text"
                        value={formFirstHalfEnd}
                        onChange={(e) => handleFirstHalfEndChange(e.target.value)}
                        onBlur={(e) => setFormFirstHalfEnd(formatTimePad(e.target.value))}
                        placeholder="12:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG quy định nửa đầu :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formFirstHalfMinutes}
                          onChange={(e) => handleFirstHalfMinutesChange(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-emerald-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG tính OT trước ca :</span>
                      <input
                        type="text"
                        value={formOtStartTimeBefore}
                        onChange={(e) => setFormOtStartTimeBefore(e.target.value)}
                        onBlur={(e) => setFormOtStartTimeBefore(formatTimePad(e.target.value || formFirstHalfStart))}
                        placeholder="08:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Card 2.2: Nửa ca sau & OT */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <Hourglass size={16} weight="bold" className="text-blue-600 shrink-0" />
                      <span>3.2 Thời gian nửa ca sau & OT</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG bắt đầu nửa sau :</span>
                      <input
                        type="text"
                        value={formSecondHalfStart}
                        onChange={(e) => handleSecondHalfStartChange(e.target.value)}
                        onBlur={(e) => setFormSecondHalfStart(formatTimePad(e.target.value))}
                        placeholder="13:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG kết thúc ca :</span>
                      <input
                        type="text"
                        value={formSecondHalfEnd}
                        onChange={(e) => handleSecondHalfEndChange(e.target.value)}
                        onBlur={(e) => setFormSecondHalfEnd(formatTimePad(e.target.value))}
                        placeholder="17:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG quy định nửa sau :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formSecondHalfMinutes}
                          onChange={(e) => handleSecondHalfMinutesChange(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-blue-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG tính OT sau ca :</span>
                      <input
                        type="text"
                        value={formOtStartTime}
                        onChange={(e) => setFormOtStartTime(e.target.value)}
                        onBlur={(e) => setFormOtStartTime(formatTimePad(e.target.value))}
                        placeholder="17:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Card 2.3: Mốc xác định ca */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center justify-between gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Fingerprint size={16} weight="bold" className="text-amber-600 shrink-0" />
                        <span>3.3 Mốc xác định ca & Quét thẻ</span>
                      </div>
                      <button
                        type="button"
                        onClick={autoFitDetectWindow}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[10px] font-bold cursor-pointer transition-all shadow-2xs"
                        title="Tự động căn mốc quét thẻ: [Giờ vào - 60p] đến [Giờ ra + 60p] để tránh đè ca khác"
                      >
                        <Sparkle size={11} weight="fill" />
                        <span>Căn an toàn (±60p)</span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Mốc bắt đầu :</span>
                      <input
                        type="text"
                        value={formDetectStart}
                        onChange={(e) => setFormDetectStart(e.target.value)}
                        onBlur={(e) => setFormDetectStart(formatTimePad(e.target.value))}
                        placeholder="06:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Mốc kết thúc :</span>
                      <input
                        type="text"
                        value={formDetectEnd}
                        onChange={(e) => setFormDetectEnd(e.target.value)}
                        onBlur={(e) => setFormDetectEnd(formatTimePad(e.target.value))}
                        placeholder="22:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* PHẦN 3: DUNG SAI & QUY TẮC NÂNG CAO (2 CỘT CÂN ĐỐI) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Cột 3.1: Dung sai thời gian */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <ShieldCheck size={16} weight="bold" className="text-purple-600 shrink-0" />
                      <span>4.1 Tham số Dung sai & Nghỉ giữa ca</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Cho phép đi muộn :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formAllowLate}
                          onChange={(e) => setFormAllowLate(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Cho phép về sớm :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formAllowEarly}
                          onChange={(e) => setFormAllowEarly(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Đơn vị chấm công :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formUnitAttendance}
                          onChange={(e) => setFormUnitAttendance(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Đơn vị làm thêm :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formUnitOt}
                          onChange={(e) => setFormUnitOt(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Tổng nghỉ giữa ca :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formBreakTotal}
                          onChange={(e) => setFormBreakTotal(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-purple-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Cột 3.2: Ngưỡng OT & Checkbox tùy chọn */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <Timer size={16} weight="bold" className="text-rose-600 shrink-0" />
                      <span>4.2 Ngưỡng Làm thêm & Quy tắc quẹt thẻ</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Làm thêm tối thiểu trước ca :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formMinOtBefore}
                          onChange={(e) => setFormMinOtBefore(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-rose-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Làm thêm tối thiểu sau ca :</span>
                      <div className="relative w-28 h-7">
                        <input
                          type="number"
                          value={formMinOtAfter}
                          onChange={(e) => setFormMinOtAfter(Number(e.target.value))}
                          className="w-full h-full pl-2 pr-9 text-right text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs focus:outline-none focus:ring-1 focus:ring-rose-500 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 dark:text-slate-500 pointer-events-none select-none font-medium">
                          phút
                        </span>
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 space-y-1.5">
                      <div className="hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <label className={`flex items-center justify-between ${formBreakTotal <= 0 ? "opacity-60 cursor-not-allowed" : "cursor-pointer"}`}>
                          <span className="text-slate-700 dark:text-slate-200 text-xs font-medium">Cộng nghỉ giữa ca vào TG làm :</span>
                          <input
                            type="checkbox"
                            disabled={formBreakTotal <= 0}
                            checked={formBreakTotal > 0 && formAddBreakToWork}
                            onChange={(e) => setFormAddBreakToWork(e.target.checked)}
                            className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer disabled:cursor-not-allowed"
                          />
                        </label>
                        <div className="text-[10px] mt-0.5">
                          {formBreakTotal <= 0 ? (
                            <span className="text-slate-400 dark:text-slate-500 italic flex items-center gap-1">
                              ✓ Ca làm việc liên tục (Không có giờ nghỉ giữa ca).
                            </span>
                          ) : formAddBreakToWork ? (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1">
                              ⚠️ Lưu ý kiểm soát: Đang tính lương cả giờ nghỉ giữa ca (${formBreakTotal} phút - quỹ lương tăng thêm).
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-400">
                              Mặc định chuẩn: Không tính lương thời gian nghỉ giữa ca (trừ giờ ăn trưa).
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <label className="flex items-center justify-between cursor-pointer">
                          <span className="text-slate-700 dark:text-slate-200 text-xs font-medium">Quẹt 1 lần vẫn tính công :</span>
                          <input
                            type="checkbox"
                            checked={formSinglePunch}
                            onChange={(e) => setFormSinglePunch(e.target.checked)}
                            className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                          />
                        </label>
                        <div className="text-[10px] mt-0.5">
                          {formSinglePunch ? (
                            <span className="text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1">
                              <WarningCircle size={12} weight="fill" className="shrink-0" />
                              ⚠️ Cảnh báo kiểm toán: Bật tính năng này có thể dẫn đến rủi ro gian lận chấm công.
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                              <Check size={11} weight="bold" className="shrink-0" />
                              Chuẩn kiểm soát: Quẹt 1 lần sẽ ghi nhận &ldquo;Thiếu giờ vào/ra&rdquo;, cần giải trình phê duyệt.
                            </span>
                          )}
                        </div>
                      </div>
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Cho phép giờ OT bù trừ vào giờ đi muộn / về sớm :</span>
                        <input
                          type="checkbox"
                          checked={formCompensateOt}
                          onChange={(e) => setFormCompensateOt(e.target.checked)}
                          className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Không trừ công khi ra ngoài giữa ca (theo phiếu duyệt) :</span>
                        <input
                          type="checkbox"
                          checked={formOutNoDeduction}
                          onChange={(e) => setFormOutNoDeduction(e.target.checked)}
                          className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* PHẦN 4: HÀNG DƯỚI CÙNG - GIẢI THÍCH QUY TẮC CẤU HÌNH */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-start flex-wrap gap-3">
                  {/* Link Giải thích */}
                  <button
                    type="button"
                    onClick={() => setShowExplanationModal(true)}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer flex items-center gap-1.5 text-xs bg-blue-50/80 dark:bg-blue-950/40 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-900 shadow-2xs"
                  >
                    <Info size={15} weight="bold" />
                    <span>Giải thích các quy tắc cấu hình Ca Chấm Công</span>
                  </button>
                </div>

              </div>

            </div>
          </div>
        )}

        {/* MODAL XÁC NHẬN XÓA CA LÀM VIỆC (AlertDialog chuẩn SaaS) */}
        {isShiftDeleteDialogOpen && selectedShift && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div
              role="alertdialog"
              aria-labelledby="delete-shift-title"
              aria-describedby="delete-shift-desc"
              className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans animate-in zoom-in-95 duration-150"
            >
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold border border-rose-200 dark:border-rose-900 shrink-0">
                    <Trash size={20} weight="bold" />
                  </div>
                  <div>
                    <h4 id="delete-shift-title" className="text-sm font-bold text-slate-900 dark:text-white">
                      Xác nhận xóa ca làm việc
                    </h4>
                    <p id="delete-shift-desc" className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Thao tác này sẽ gỡ bỏ ca làm việc khỏi hệ thống ERP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsShiftDeleteDialogOpen(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <span>Ca làm việc được chọn:</span>
                    <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">
                      [{selectedShift.code}]
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedShift.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Khung giờ: {selectedShift.firstHalfStart} - {selectedShift.secondHalfEnd} ({selectedShift.workHours || 8}h làm việc)
                  </div>
                </div>

                <div className="p-3.5 rounded-xl border bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200">
                  <div className="flex items-start gap-2.5">
                    <WarningCircle size={18} weight="fill" className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1 flex-1">
                      <div className="font-bold text-xs leading-snug">
                        Lưu ý an toàn lịch trình &amp; chấm công
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90 text-slate-600 dark:text-slate-300">
                        Mã ca này sẽ được tự động dọn sạch khỏi tất cả lịch trình đang áp dụng và thay thế bằng ca làm việc mặc định để không làm gián đoạn việc tính công.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsShiftDeleteDialogOpen(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsShiftDeleteDialogOpen(false);
                    executeShiftDelete();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs active:scale-95 cursor-pointer transition-all"
                >
                  <Trash size={14} weight="bold" />
                  <span>Xác nhận xóa</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL GIẢI THÍCH NGHIỆP VỤ CHẤM CÔNG CA */}
        {showExplanationModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Info size={18} weight="duotone" className="text-blue-600" />
                  <span>Giải thích các quy tắc cấu hình Ca Chấm Công</span>
                </h4>
                <button
                  onClick={() => setShowExplanationModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2.5 text-slate-600 dark:text-slate-300 leading-relaxed overflow-y-auto max-h-[380px] pr-1">
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">• Vào đầu - Ra cuối:</strong>
                  <span>Hệ thống chỉ lấy lần chấm công sớm nhất trong mốc xác định ca làm Giờ Vào, và lần chấm công muộn nhất làm Giờ Ra. Các lần ghi nhận trung gian sẽ tự động bỏ qua.</span>
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">• Mốc bắt đầu & Mốc kết thúc (Thời gian xác định ca):</strong>
                  <span>Khoảng giờ hệ thống chấp nhận dữ liệu để gán vào ca này. Bất kỳ lượt chấm công nào nằm ngoài khoảng này sẽ không được tính cho ca.</span>
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">• Chấm công 1 lần vẫn tính công:</strong>
                  <span>Nếu nhân viên chỉ chấm vào mà quên chấm ra (hoặc ngược lại), hệ thống vẫn tự động tính nửa ca (0.5 công) thay vì coi là vắng mặt hoàn toàn.</span>
                </div>
                <div>
                  <strong className="text-slate-900 dark:text-white block font-semibold">• Cho phép đi muộn / về sớm:</strong>
                  <span>Số phút châm chước không bị trừ lương. Ví dụ đặt 5 phút, nhân viên vào lúc 06:05 vẫn được coi là đúng giờ.</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowExplanationModal(false)}
                  className="px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-xl font-bold text-xs hover:bg-slate-800"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL CHỌN CA CHO LỊCH TRÌNH */}
        {showShiftPickerModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-4 flex flex-col gap-3.5 text-xs font-sans">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <CalendarPlus size={16} weight="duotone" className="text-blue-600" />
                    <span>Chọn ca làm việc cho lịch trình</span>
                  </h4>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                    pickerTargetCol === "sun"
                      ? "bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                      : pickerTargetCol === "sat"
                      ? "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                      : "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                  }`}>
                    {DAYS_OF_WEEK.find((d) => d.key === pickerTargetCol)?.label || "Ngày trong tuần"}
                  </span>
                </div>
                <button
                  onClick={() => setShowShiftPickerModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                    Ca làm việc cần thêm:
                  </label>
                  <select
                    value={pickerShiftCode}
                    onChange={(e) => setPickerShiftCode(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white focus:outline-none"
                  >
                    {shifts
                      .filter((s) => s.category === "WORK")
                      .map((s) => (
                        <option key={s.id} value={s.code}>
                          [{s.code}] {s.name} ({s.firstHalfStart?.slice(0, 5)} - {s.secondHalfEnd?.slice(0, 5)})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="font-semibold text-slate-700 dark:text-slate-200">Áp dụng cho các thứ trong tuần:</label>
                    <button
                      type="button"
                      onClick={() => {
                        const allChecked = Object.values(pickerDays).every(Boolean);
                        setPickerDays({
                          sun: !allChecked,
                          mon: !allChecked,
                          tue: !allChecked,
                          wed: !allChecked,
                          thu: !allChecked,
                          fri: !allChecked,
                          sat: !allChecked,
                        });
                      }}
                      className="text-[11px] text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                    >
                      {Object.values(pickerDays).every(Boolean) ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-2 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "mon" ? "bg-blue-100/70 dark:bg-blue-950/50 ring-1 ring-blue-300 dark:ring-blue-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.mon}
                        onChange={(e) => setPickerDays({ ...pickerDays, mon: e.target.checked })}
                        className="size-3.5 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Thứ 2</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "tue" ? "bg-blue-100/70 dark:bg-blue-950/50 ring-1 ring-blue-300 dark:ring-blue-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.tue}
                        onChange={(e) => setPickerDays({ ...pickerDays, tue: e.target.checked })}
                        className="size-3.5 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Thứ 3</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "wed" ? "bg-blue-100/70 dark:bg-blue-950/50 ring-1 ring-blue-300 dark:ring-blue-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.wed}
                        onChange={(e) => setPickerDays({ ...pickerDays, wed: e.target.checked })}
                        className="size-3.5 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Thứ 4</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "thu" ? "bg-blue-100/70 dark:bg-blue-950/50 ring-1 ring-blue-300 dark:ring-blue-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.thu}
                        onChange={(e) => setPickerDays({ ...pickerDays, thu: e.target.checked })}
                        className="size-3.5 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Thứ 5</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "fri" ? "bg-blue-100/70 dark:bg-blue-950/50 ring-1 ring-blue-300 dark:ring-blue-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.fri}
                        onChange={(e) => setPickerDays({ ...pickerDays, fri: e.target.checked })}
                        className="size-3.5 text-blue-600 rounded cursor-pointer accent-blue-600"
                      />
                      <span>Thứ 6</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "sat" ? "bg-amber-100/70 dark:bg-amber-950/50 ring-1 ring-amber-300 dark:ring-amber-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.sat}
                        onChange={(e) => setPickerDays({ ...pickerDays, sat: e.target.checked })}
                        className="size-3.5 text-amber-600 rounded cursor-pointer accent-amber-600"
                      />
                      <span className="font-semibold text-amber-700 dark:text-amber-400">Thứ 7</span>
                    </label>
                    <label className={`flex items-center gap-1.5 cursor-pointer p-1 rounded-md transition-colors ${pickerTargetCol === "sun" ? "bg-purple-100/70 dark:bg-purple-950/50 ring-1 ring-purple-300 dark:ring-purple-700 font-bold" : ""}`}>
                      <input
                        type="checkbox"
                        checked={pickerDays.sun}
                        onChange={(e) => setPickerDays({ ...pickerDays, sun: e.target.checked })}
                        className="size-3.5 text-purple-600 rounded cursor-pointer accent-purple-600"
                      />
                      <span className="font-semibold text-purple-600 dark:text-purple-400">Chủ Nhật</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowShiftPickerModal(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium transition-all active:scale-95 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAddShift}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <Plus size={13} weight="bold" />
                  <span>Thêm Ca Vào Lịch Trình</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL XÁC NHẬN XÓA LỊCH TRÌNH */}
        {showDeleteSchedModal && selectedSchedule && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold border border-rose-200 dark:border-rose-900 shrink-0">
                    <Warning size={20} weight="fill" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Xác nhận xóa lịch trình
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Thao tác này sẽ gỡ bỏ lịch trình khỏi hệ thống
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDeleteSchedModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    <span>Lịch trình được chọn:</span>
                    <span className="font-mono text-rose-600 dark:text-rose-400 font-bold">
                      [{selectedSchedule.code}]
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    {selectedSchedule.name}
                  </div>
                </div>

                {(() => {
                  const affectedCount = assignments.filter((as) => as.scheduleId === selectedSchedule.id).length;
                  const fallbackSched = schedules.find((s) => s.id !== selectedSchedule.id);

                  return (
                    <div
                      className={`p-3.5 rounded-xl border ${
                        affectedCount > 0
                          ? "bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <WarningCircle
                          size={18}
                          weight="fill"
                          className={`shrink-0 mt-0.5 ${
                            affectedCount > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-400"
                          }`}
                        />
                        <div className="space-y-1.5 flex-1">
                          <div className="font-bold text-xs leading-snug">
                            {affectedCount > 0
                              ? `Lịch trình này đang áp dụng cho ${affectedCount} nhân sự, bạn có chắc chắn muốn xóa?`
                              : "Lịch trình này hiện chưa có nhân sự nào áp dụng."}
                          </div>
                          {affectedCount > 0 && fallbackSched && (
                            <p className="text-[11px] leading-relaxed opacity-90 text-slate-600 dark:text-slate-300">
                              Để tránh gián đoạn dữ liệu chấm công, toàn bộ <strong>{affectedCount} nhân sự</strong> sẽ được tự động chuyển sang lịch trình thay thế:{" "}
                              <strong className="font-semibold text-emerald-700 dark:text-emerald-300">
                                [{fallbackSched.code}] {fallbackSched.name}
                              </strong>
                              .
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowDeleteSchedModal(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteSchedule}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs active:scale-95 cursor-pointer transition-all"
                >
                  <Trash size={14} weight="bold" />
                  <span>Xác nhận xóa</span>
                </button>
              </div>
            </div>
          </div>
        )}


        {/* ===================================================================== */}
        {/* TAB 2: DỮ LIỆU VÀO / RA (Raw Logs - Nhật ký chấm công QR Động & Web thô ban đầu) */}
        {/* ===================================================================== */}
        {activeTab === "du-lieu-vao-ra" && (
          <div className="space-y-3.5">
            {/* Bố cục 2 cột: Cây nhân sự bên trái + Bảng nhật ký vào/ra bên phải */}
            <div className="flex flex-col xl:flex-row gap-4 items-start">
              {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) - CHỈ CHO ADMIN */}
              {isAdmin && (
                <div className={`hidden xl:block ${isTreeCollapsed ? "w-12" : "w-full xl:w-72 2xl:w-80"} shrink-0 xl:sticky xl:top-3.5 xl:self-start transition-all duration-200`}>
                  <AttendanceEmployeeTree
                    employees={validEmployees}
                    departments={apiDepartments}
                    selectedEmployeeId={treeSelectedEmpId}
                    selectedDept={treeSelectedDept}
                    onSelectEmployee={handleSelectTreeEmployee}
                    onSelectDepartment={handleSelectTreeDepartment}
                    onSelectAll={handleSelectAllTree}
                    onRefresh={onRefreshData}
                    isRefreshing={actionLoading}
                    isAdmin={isAdmin}
                    isCollapsible={true}
                    isCollapsed={isTreeCollapsed}
                    onToggleCollapse={() => setIsTreeCollapsed(!isTreeCollapsed)}
                  />
                </div>
              )}

              {/* CỘT PHẢI: BANNER THÔNG BÁO LỌC + BỘ LỌC + BẢNG DỮ LIỆU */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* BANNER THÔNG BÁO KHÓA KỲ CHẤM CÔNG (FREEZE PERIOD NOTICE) */}
                {isCurrentPeriodLocked && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200 shadow-2xs animate-in fade-in duration-150">
                    <div className="flex items-start sm:items-center gap-3">
                      <div className="size-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                        <LockKey size={18} weight="fill" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <strong className="text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-300">
                            KỲ CHẤM CÔNG {currentAttendanceMonthLabel.toUpperCase()} ĐÃ ĐƯỢC CHỐT &amp; KHÓA (CHỈ ĐỌC)
                          </strong>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-200 dark:bg-rose-900 text-rose-800 dark:text-rose-200 font-bold font-mono">
                            LOCKED
                          </span>
                        </div>
                        <p className="text-[11px] text-rose-700 dark:text-rose-300/90 mt-0.5">
                          Dữ liệu đã được Kế toán trưởng đóng băng để phục vụ tính lương và chi trả ngân hàng. Toàn bộ tính năng quét bù, sửa giờ quẹt và duyệt đơn nghỉ trong kỳ này đã chuyển sang chế độ Chỉ Đọc.
                        </p>
                      </div>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setUnlockReason("");
                          setUnlockError("");
                          setShowUnlockModal(true);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 text-xs font-bold transition-all shadow-2xs shrink-0 cursor-pointer flex items-center gap-1.5 self-end sm:self-center"
                      >
                        <LockKeyOpen size={14} weight="bold" />
                        <span>Mở khóa kỳ công</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 1. THẺ HỒ SƠ NHÂN SỰ ĐANG XEM: Tối ưu chống rối - Chỉ xem từng nhân sự cụ thể */}
                {rawLogSelectedEmp && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs shadow-2xs">
                    <div className="flex items-center gap-3">
                      <div className="size-9 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center font-bold text-xs shadow-xs shrink-0 font-mono">
                        {rawLogSelectedEmp.employee_code?.slice(-3) || "NV"}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium">Bảng chấm công chi tiết:</span>
                          <strong className="text-slate-900 dark:text-white font-bold text-sm">
                            [{rawLogSelectedEmp.employee_code || "NV"}] {formatFullName(rawLogSelectedEmp.full_name)}
                          </strong>
                          {rawLogSelectedEmp.department && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {rawLogSelectedEmp.department}
                            </span>
                          )}
                          {(rawLogSelectedEmp.position || rawLogSelectedEmp.role) && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {rawLogSelectedEmp.position || (rawLogSelectedEmp.role === "DEPARTMENT_HEAD" ? "Trưởng phòng" : "Nhân viên")}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Nút lật nhanh nhân sự Trước / Sau (Chỉ hiển thị cho Admin) */}
                    {isAdmin && validEmployees.length > 1 && (
                      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={handlePrevRawLogEmployee}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 shadow-2xs transition-all cursor-pointer"
                          aria-label="Xem nhân viên liền trước"
                          title="Xem nhân viên liền trước"
                        >
                          <CaretLeft size={13} weight="bold" />
                          <span className="hidden md:inline">Trước</span>
                        </button>
                        <span className="px-2.5 py-1 text-[11px] font-mono font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg">
                          {rawLogCurrentEmpIndex >= 0 ? rawLogCurrentEmpIndex + 1 : 1}/{validEmployees.length}
                        </span>
                        <button
                          type="button"
                          onClick={handleNextRawLogEmployee}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 shadow-2xs transition-all cursor-pointer"
                          aria-label="Xem nhân viên tiếp theo"
                          title="Xem nhân viên tiếp theo"
                        >
                          <span className="hidden md:inline">Sau</span>
                          <CaretRight size={13} weight="bold" />
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 2. CHỈ SỐ TỔNG HỢP CÔNG & KỶ LUẬT THÁNG (4 THẺ KPI CHUẨN KẾ TOÁN ERP) */}
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
                  {/* Thẻ 1: Tổng công hưởng lương */}
                  <div className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2 overflow-hidden">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                        Tổng công tính lương
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                          {payrollAccountingStats.totalPaidWorkdays}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">/ 26 công</span>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate mt-0.5" title={`Đi làm: ${payrollAccountingStats.actualWorkdays} công • Phép/CT: ${payrollAccountingStats.paidLeaveDays} công`}>
                        Đi làm: {payrollAccountingStats.actualWorkdays} • Phép: {payrollAccountingStats.paidLeaveDays}
                      </span>
                    </div>
                    <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                      <CalendarCheck size={18} weight="duotone" />
                    </div>
                  </div>

                  {/* Thẻ 2: Tổng giờ làm việc */}
                  <div className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2 overflow-hidden">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                        Tổng giờ làm thực tế
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                          {payrollAccountingStats.totalWorkHours}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">giờ</span>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate mt-0.5" title={`Gồm ${(payrollAccountingStats.totalWorkHours - payrollAccountingStats.totalOtHours).toFixed(1)}h chuẩn + ${payrollAccountingStats.totalOtHours}h OT`}>
                        {(payrollAccountingStats.totalWorkHours - payrollAccountingStats.totalOtHours).toFixed(1)}h chuẩn + {payrollAccountingStats.totalOtHours}h OT
                      </span>
                    </div>
                    <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                      <Clock size={18} weight="duotone" />
                    </div>
                  </div>

                  {/* Thẻ 3: Làm thêm giờ (OT) */}
                  <div className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2 overflow-hidden">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                        Giờ làm thêm (OT)
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                          {payrollAccountingStats.totalOtHours}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">giờ</span>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate mt-0.5" title={`Thường: ${payrollAccountingStats.otWeekdayHours}h • Nghỉ/Lễ: ${(payrollAccountingStats.otWeekendHours + payrollAccountingStats.otHolidayHours).toFixed(1)}h`}>
                        Thường: {payrollAccountingStats.otWeekdayHours}h • Nghỉ: {(payrollAccountingStats.otWeekendHours + payrollAccountingStats.otHolidayHours).toFixed(1)}h
                      </span>
                    </div>
                    <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0">
                      <Timer size={18} weight="duotone" />
                    </div>
                  </div>

                  {/* Thẻ 4: Kỷ luật giờ giấc */}
                  <div className="p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between gap-2 overflow-hidden">
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                        Kỷ luật giờ giấc
                      </span>
                      <div className="flex items-baseline gap-1 mt-0.5">
                        <span className={`text-xl font-bold font-mono tabular-nums ${
                          payrollAccountingStats.lateOccurrences > 0 ||
                          payrollAccountingStats.earlyOccurrences > 0 ||
                          payrollAccountingStats.missingPunchOutCount > 0 ||
                          payrollAccountingStats.missingPunchInCount > 0
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-slate-900 dark:text-white"
                        }`}>
                          {payrollAccountingStats.lateOccurrences +
                            payrollAccountingStats.earlyOccurrences +
                            payrollAccountingStats.missingPunchOutCount +
                            payrollAccountingStats.missingPunchInCount}
                        </span>
                        <span className="text-[11px] font-medium text-slate-500">lần</span>
                      </div>
                      <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate mt-0.5" title={payrollAccountingStats.missingPunchOutCount + payrollAccountingStats.missingPunchInCount > 0
                          ? `Quên quẹt: ${payrollAccountingStats.missingPunchOutCount + payrollAccountingStats.missingPunchInCount} • Muộn: ${payrollAccountingStats.lateOccurrences} • Sớm: ${payrollAccountingStats.earlyOccurrences}`
                          : `Muộn: ${payrollAccountingStats.lateOccurrences} (${payrollAccountingStats.totalLateMinutes}p) • Sớm: ${payrollAccountingStats.earlyOccurrences} (${payrollAccountingStats.totalEarlyMinutes}p)`}>
                        {payrollAccountingStats.missingPunchOutCount + payrollAccountingStats.missingPunchInCount > 0
                          ? `Quên quẹt: ${payrollAccountingStats.missingPunchOutCount + payrollAccountingStats.missingPunchInCount} • Muộn: ${payrollAccountingStats.lateOccurrences}`
                          : `Muộn: ${payrollAccountingStats.lateOccurrences} (${payrollAccountingStats.totalLateMinutes}p) • Sớm: ${payrollAccountingStats.earlyOccurrences}`}
                      </span>
                    </div>
                    <div className={`size-9 rounded-xl border flex items-center justify-center shrink-0 ${
                      payrollAccountingStats.lateOccurrences > 0 ||
                      payrollAccountingStats.earlyOccurrences > 0 ||
                      payrollAccountingStats.missingPunchOutCount > 0 ||
                      payrollAccountingStats.missingPunchInCount > 0
                        ? "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400"
                        : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                    }`}>
                      {payrollAccountingStats.lateOccurrences > 0 ||
                      payrollAccountingStats.earlyOccurrences > 0 ||
                      payrollAccountingStats.missingPunchOutCount > 0 ||
                      payrollAccountingStats.missingPunchInCount > 0 ? (
                        <WarningCircle size={18} weight="duotone" />
                      ) : (
                        <ShieldCheck size={18} weight="duotone" />
                      )}
                    </div>
                  </div>
                </div>

                {/* 3. Thanh công cụ lọc: Gom cụm thời gian bên trái, chọn nhân viên & thuộc tính ở giữa, tìm kiếm & xuất Excel bên phải */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Nhóm 1: Cụm thời gian (Từ ngày - Đến ngày) */}
                    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl shadow-2xs">
                      <div className="flex items-center gap-1.5 px-2 py-1 text-xs">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium">Từ:</span>
                        <input
                          type="date"
                          value={rawFromDate}
                          onChange={(e) => setRawFromDate(e.target.value)}
                          className="bg-transparent font-medium font-mono focus:outline-none text-slate-800 dark:text-slate-200 cursor-pointer text-xs"
                        />
                      </div>
                      <span className="text-slate-300 dark:text-slate-600 font-medium select-none">→</span>
                      <div className="flex items-center gap-1.5 px-2 py-1 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 text-[11px] font-medium">Đến:</span>
                        <input
                          type="date"
                          value={rawToDate}
                          onChange={(e) => setRawToDate(e.target.value)}
                          className="bg-transparent font-medium font-mono focus:outline-none text-slate-800 dark:text-slate-200 cursor-pointer text-xs"
                        />
                      </div>
                    </div>

                    {/* Vạch ngăn cách dọc */}
                    <div className="hidden sm:block h-6 w-px bg-slate-200 dark:bg-slate-700 mx-0.5"></div>

                    {/* Nhóm 2: Cụm bộ lọc thuộc tính (Trạng thái máy) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {/* Trạng thái máy */}
                      <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 hover:border-slate-300 dark:hover:border-slate-600 px-2.5 py-1.5 rounded-xl text-xs shadow-2xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                        <FilterIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <select
                          value={rawStatusFilter}
                          onChange={(e) => setRawStatusFilter(e.target.value)}
                          className="bg-transparent font-medium focus:outline-none text-slate-800 dark:text-slate-200 cursor-pointer text-xs"
                        >
                          <option value="all">Tất cả trạng thái</option>
                          <option value="Vào">Vào</option>
                          <option value="Ra">Ra</option>
                          <option value="Tự động">Tự động</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Nhóm 3: Tìm kiếm & Nút Hành Động (Xuất Excel) */}
                  <div className="flex items-center gap-2.5 w-full lg:w-auto">
                    {/* Ô tìm kiếm mở rộng linh hoạt */}
                    <div className="relative flex-1 lg:w-56 xl:w-64">
                      <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder={isAdmin ? "Tìm mã NV, tên..." : "Tìm theo ca, ngày, ghi chú..."}
                        value={rawSearchQuery}
                        onChange={(e) => setRawSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none text-slate-800 dark:text-slate-200 shadow-2xs transition-all"
                      />
                      {rawSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setRawSearchQuery("")}
                          aria-label="Xóa nội dung tìm kiếm"
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      )}
                    </div>

                    {/* NÚT LÀM MỚI NHANH (QUICK REFRESH - KHÔNG CẦN SHIFT + F5) */}
                    <button
                      type="button"
                      disabled={actionLoading || isLoadingRawLogs}
                      onClick={handleQuickRefreshAttendance}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs shrink-0 disabled:opacity-50"
                      title="Làm mới nhanh toàn bộ dữ liệu chấm công vào/ra (không cần Shift + F5)"
                    >
                      <ArrowsClockwise
                        size={15}
                        weight="bold"
                        className={actionLoading || isLoadingRawLogs ? "animate-spin text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"}
                      />
                      <span>{actionLoading || isLoadingRawLogs ? "Đang làm mới..." : "Làm mới"}</span>
                    </button>

                    {/* XUẤT EXCEL CHUẨN SAAS */}
                    <button
                      type="button"
                      onClick={handleExportRawLogsExcel}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs shrink-0"
                      title="Xuất bảng nhật ký dữ liệu vào/ra ra file Excel"
                    >
                      <FileArrowDown size={15} weight="duotone" className="text-slate-500 dark:text-slate-400 shrink-0" />
                      <span>Xuất Excel</span>
                    </button>
                  </div>
                </div>



                {/* 4. BẢNG DỮ LIỆU VÀO/RA (RAW PUNCH LOGS / DAILY GROUPED) - CUỘN ĐỘC LẬP */}
                <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden isolate shadow-2xs">
                  <div className="overflow-x-auto max-h-[calc(100vh-270px)] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overflow-y-auto overscroll-contain scrollbar-thin rounded-[15px]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-10 shadow-2xs">
                        <tr>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-12">STT</th>
                          {!isSingleEmployee && (
                            <>
                              <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV / Số ID</th>
                              <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                              <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                            </>
                          )}
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">Ngày Quẹt</th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">
                            Ca Làm Việc (Shift)
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                            Thời Gian Vào
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                            Thời Gian Ra
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                            Giờ Làm (h)
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-slate-700 dark:text-slate-300">
                            Làm Thêm (OT)
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phương Thức / Căn Cứ</th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">Trạng Thái Ca</th>
                          <th className="py-2.5 px-3 text-center whitespace-nowrap w-16">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                        {displayedGroupedDailyPunchRecords.length === 0 ? (
                          <tr>
                            <td colSpan={isSingleEmployee ? 10 : 13} className="py-16 px-4 text-center">
                              <div className="flex flex-col items-center justify-center max-w-md mx-auto">
                                <div className="size-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-400 dark:text-slate-500 ring-8 ring-slate-100/60 dark:ring-slate-800/40 mb-3.5 shadow-2xs">
                                  <Clock size={28} weight="duotone" className="text-slate-400 dark:text-slate-500" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                                  {groupedDailyPunchRecords.length > 0 && rawLogViewFilter !== "all"
                                    ? `Không có bản ghi thuộc bộ lọc "${
                                        rawLogViewFilter === "ot"
                                          ? "Làm thêm giờ (OT)"
                                          : rawLogViewFilter === "late_early"
                                          ? "Đi muộn / Về sớm"
                                          : rawLogViewFilter === "exceptions"
                                          ? "Bất thường cần xử lý"
                                          : rawLogViewFilter === "standard"
                                          ? "Công chuẩn thực tế"
                                          : "Chỉ ngày có quẹt"
                                      }"`
                                    : isAdmin
                                    ? "Chưa có dữ liệu vào/ra"
                                    : "Chưa có lịch sử chấm công"}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5 max-w-sm">
                                  {groupedDailyPunchRecords.length > 0 && rawLogViewFilter !== "all" ? (
                                    <>
                                      Hiện không có bản ghi nào phù hợp. Vui lòng chuyển sang tab{" "}
                                      <strong className="text-blue-600 dark:text-blue-400 font-semibold cursor-pointer underline" onClick={() => setRawLogViewFilter("all")}>
                                        Tất cả ({groupedDailyPunchRecords.length})
                                      </strong>{" "}
                                      để xem đầy đủ dữ liệu tháng.
                                    </>
                                  ) : treeSelectedEmp ? (
                                    <>
                                      {isAdmin ? (
                                        <>
                                          Không tìm thấy bản ghi quẹt thẻ nào của{" "}
                                          <strong className="text-slate-700 dark:text-slate-200 font-semibold">
                                            [{treeSelectedEmp.employee_code || "NV"}] {formatFullName(treeSelectedEmp.full_name)}
                                          </strong>{" "}
                                          từ {rawFromDate} đến {rawToDate}.
                                        </>
                                      ) : (
                                        <>
                                          Bạn chưa có lịch sử chấm công nào trong khoảng thời gian từ ngày{" "}
                                          <strong className="font-mono text-slate-700 dark:text-slate-200 font-semibold">{rawFromDate}</strong> đến{" "}
                                          <strong className="font-mono text-slate-700 dark:text-slate-200 font-semibold">{rawToDate}</strong>.
                                        </>
                                      )}
                                    </>
                                  ) : (
                                    <>Không tìm thấy bản ghi quẹt thẻ nào từ ngày {rawFromDate} đến ngày {rawToDate}.</>
                                  )}
                                </p>
                                <div className="flex flex-wrap items-center justify-center gap-2.5">
                                  {groupedDailyPunchRecords.length > 0 && rawLogViewFilter !== "all" ? (
                                    <button
                                      type="button"
                                      onClick={() => setRawLogViewFilter("all")}
                                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs active:scale-95 transition-all cursor-pointer"
                                    >
                                      <span>Xem tất cả ({groupedDailyPunchRecords.length} ngày)</span>
                                    </button>
                                  ) : (
                                    <>
                                      {isAdmin && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            void handleReloadRawLogs();
                                          }}
                                          disabled={actionLoading}
                                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                                        >
                                          <ArrowsClockwise size={14} className={actionLoading ? "animate-spin" : ""} weight="bold" />
                                          <span>Đồng bộ lại dữ liệu</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const mStr = getVnMonthString();
                                          const [yNum, mNum] = mStr.split("-").map(Number);
                                          const lastDay = new Date(yNum, mNum, 0).getDate();
                                          setRawFromDate(`${mStr}-01`);
                                          setRawToDate(`${mStr}-${String(lastDay).padStart(2, "0")}`);
                                          setRawDeptFilter("all");
                                          setRawSearchQuery("");
                                          setRawDeviceFilter("all");
                                          setRawStatusFilter("all");
                                          setRawLogViewFilter("all");
                                          handleSelectAllTree();
                                        }}
                                        className="inline-flex items-center gap-1.5 min-h-[44px] md:min-h-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                                      >
                                        <X size={13} weight="bold" />
                                        <span>Xóa bộ lọc</span>
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          displayedGroupedDailyPunchRecords.map((row, idx) => (
                            <tr
                              key={row.id}
                              onDoubleClick={() => {
                                const isRowAbsent = !row.inTime && !row.outTime;
                                const targetLog: ErpRawPunchLog =
                                  row.inLog ||
                                  row.outLog ||
                                  (row.allPunches && row.allPunches[0]) ||
                                  {
                                    id: `row-${row.id}`,
                                    employeeId: row.employeeId,
                                    employeeCode: row.employeeCode,
                                    employeeName: row.employeeName,
                                    department: row.department,
                                    date: row.date,
                                    time: row.inTime || row.outTime || "--:--",
                                    machineStatus: row.inTime ? "Vào" : "Chưa quẹt",
                                    device: row.device && row.device !== "-" ? row.device : (isRowAbsent ? "—" : "QR Chấm Công"),
                                    verifyType: isRowAbsent ? "—" : "Mã QR Động",
                                    source: isRowAbsent ? "machine" : "manual",
                                    note: isRowAbsent ? "" : (row.shiftNote || ""),
                                  };
                                setRawLogDetailModal(targetLog);
                                setSelectedRowForDetail(row);
                              }}
                              onClick={() => setSelectedRowForDetail(row)}
                              className={`transition-colors cursor-pointer ${
                                selectedRowForDetail?.id === row.id
                                  ? "bg-indigo-50/80 dark:bg-indigo-950/40 ring-1 ring-inset ring-indigo-500/50"
                                  : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                              }`}
                              title="Bấm để chọn dòng hoặc nhấp đúp để xem chi tiết"
                            >
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400 tabular-nums">
                                {idx + 1}
                              </td>
                              {!isSingleEmployee && (
                                <>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                    {row.employeeCode}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                    {row.employeeName}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      {row.department}
                                    </span>
                                  </td>
                                </>
                              )}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-xs">
                                  {row.dateDisplay}
                                </span>
                                {row.dayOfWeek && (
                                  <span className="ml-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                    ({row.dayOfWeek})
                                  </span>
                                )}
                              </td>
                              {/* CỘT CA LÀM VIỆC (SHIFT) */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.shiftStatusKey === "nghi_tuan" || row.isDayOff || row.scheduledShiftCode === "OFF" ? (
                                  row.inTime || row.outTime ? (
                                    <div className="inline-flex flex-col items-center gap-0.5">
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold font-mono bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60 font-semibold shadow-2xs">
                                        <span>Tăng ca ngày nghỉ (x2)</span>
                                      </span>
                                      <span className="text-[10px] text-purple-600 dark:text-purple-400 font-medium">
                                        Hưởng 200% lương
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="inline-flex flex-col items-center gap-0.5">
                                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold font-mono bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                        <House size={12} weight="bold" className="text-slate-500 shrink-0" />
                                        <span>Nghỉ tuần (OFF)</span>
                                      </span>
                                      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                                        Lịch nghỉ quy định
                                      </span>
                                    </div>
                                  )
                                ) : (
                                  <div className="inline-flex flex-col items-center gap-0.5">
                                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold font-mono border ${
                                      row.workCoefficient && row.workCoefficient >= 2
                                        ? "bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200/80 dark:border-purple-800/60"
                                        : row.scheduledShiftCode === "HC"
                                         ? "bg-sky-50/80 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300 border-sky-200/80 dark:border-sky-800/60"
                                         : "bg-blue-50/80 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60"
                                    }`}>
                                      <span>Ca {row.actualShiftCode || row.scheduledShiftCode}</span>
                                      <span className="text-[10px] opacity-75 font-normal">[{row.actualTimeRange || row.scheduledTimeRange}]</span>
                                    </span>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                                      {row.workCoefficient && row.workCoefficient >= 2 ? "Hưởng 200% lương" : (row.actualShiftName || row.scheduledShiftName)}
                                    </span>
                                  </div>
                                )}
                              </td>
                              {/* CỘT THỜI GIAN VÀO: Xanh lá Emerald */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.pairs && row.pairs.length > 1 ? (
                                  <div className="inline-flex flex-col items-center gap-1">
                                    {row.pairs.map((pr, pIdx) =>
                                      pr.inTime ? (
                                        <span
                                          key={`${row.id}_in_${pIdx}`}
                                          title={`Giờ vào lượt ${pIdx + 1}: ${pr.inTime}`}
                                          className="inline-flex items-center gap-1 font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs"
                                        >
                                          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                          {pr.inTime}
                                        </span>
                                      ) : (
                                        <span key={`${row.id}_in_${pIdx}`} title={row.missedMorningStartStr ? `Quên chấm vào đầu ca lúc ${row.missedMorningStartStr}` : `Thiếu giờ vào lượt ${pIdx + 1}`} className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                      )
                                    )}
                                    {row.lateMinutes > 0 && (
                                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5" title={`Đi muộn ${row.lateMinutes} phút so với giờ bắt đầu ca`}>
                                        Muộn {row.lateMinutes}p
                                      </span>
                                    )}
                                  </div>
                                ) : row.inTime ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 px-2 py-0.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs">
                                      <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                      {row.inTime}
                                    </span>
                                    {row.lateMinutes > 0 && (
                                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5" title={`Đi muộn ${row.lateMinutes} phút so với giờ bắt đầu ca`}>
                                        Muộn {row.lateMinutes}p
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT THỜI GIAN RA: Xanh dương Blue */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.pairs && row.pairs.length > 1 ? (
                                  <div className="inline-flex flex-col items-center gap-1">
                                    {row.pairs.map((pr, pIdx) =>
                                      pr.outTime ? (
                                        <span
                                          key={`${row.id}_out_${pIdx}`}
                                          title={`Giờ ra lượt ${pIdx + 1}: ${pr.outTime}`}
                                          className="inline-flex items-center gap-1 font-mono font-bold text-xs text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/60 shadow-2xs"
                                        >
                                          <span className="size-1.5 rounded-full bg-blue-500"></span>
                                          {pr.outTime}
                                        </span>
                                      ) : (
                                        <span key={`${row.id}_out_${pIdx}`} className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                      )
                                    )}
                                    {row.earlyMinutes > 0 && (
                                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5" title={`Về sớm ${row.earlyMinutes} phút so với giờ kết thúc ca`}>
                                        Sớm {row.earlyMinutes}p
                                      </span>
                                    )}
                                  </div>
                                ) : row.outTime ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/60 shadow-2xs">
                                      <span className="size-1.5 rounded-full bg-blue-500"></span>
                                      {row.outTime}
                                    </span>
                                    {row.inTime && row.outTime < row.inTime && (
                                      <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 mt-0.5" title="Giờ ra ca đêm ngày hôm sau">
                                        +1 ngày
                                      </span>
                                    )}
                                    {row.earlyMinutes > 0 && (
                                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5" title={`Về sớm ${row.earlyMinutes} phút so với giờ kết thúc ca`}>
                                        Sớm {row.earlyMinutes}p
                                      </span>
                                    )}
                                  </div>
                                ) : row.autoLeaveOutTime ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span
                                      className="inline-flex items-center gap-1 font-mono font-bold text-xs text-blue-700 dark:text-blue-300 bg-blue-50/80 dark:bg-blue-950/40 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/60 shadow-2xs"
                                      title={`Tự động chốt giờ ra theo mốc kết thúc ca sáng (${row.autoLeaveOutTime}) do đã có đơn nghỉ phép buổi chiều`}
                                    >
                                      <span className="size-1.5 rounded-full bg-blue-500"></span>
                                      {row.autoLeaveOutTime}
                                    </span>
                                    <span className="text-[10px] font-medium text-teal-600 dark:text-teal-400 mt-0.5">
                                      Chốt theo đơn phép
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT GIỜ LÀM VIỆC CHUẨN */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.standardMinutes > 0 ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="font-mono font-bold text-xs text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 px-2 py-0.5 rounded-lg border border-indigo-200/70 dark:border-indigo-800/60 shadow-2xs tabular-nums" title={`Thời gian làm việc thực tế trong ca: ${row.standardHoursText}`}>
                                      {row.standardHoursText}
                                    </span>
                                    {row.workCoefficient && row.workCoefficient > 1 ? (
                                      <span
                                        className="text-[10.5px] font-bold text-purple-600 dark:text-purple-400 mt-0.5 font-mono"
                                        title={`Ca làm thêm ngày nghỉ/lễ: ${row.standardHoursText} làm việc thực tế x Hệ số ${row.workCoefficient * 100}% = ${Math.round((row.standardMinutes / 60) * row.workCoefficient)} giờ lương quy đổi (${row.workDay ?? (row.workCoefficient * (row.standardMinutes >= 450 ? 1 : 0.5))} công tính lương)`}
                                      >
                                        x{row.workCoefficient} ({row.workDay ?? (row.workCoefficient * (row.standardMinutes >= 450 ? 1 : 0.5))} công)
                                      </span>
                                    ) : null}
                                  </div>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT LÀM THÊM GIỜ (OT) */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.otMinutes > 0 ? (
                                  <div className="inline-flex flex-col items-center">
                                    <span className="font-mono font-bold text-xs text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/40 px-2 py-0.5 rounded-lg border border-amber-200/80 dark:border-amber-800/60 shadow-2xs tabular-nums" title={`Số phút tăng ca ngoài ca: ${row.otMinutes} phút`}>
                                      +{row.otHoursText}
                                    </span>
                                    {row.isNightWork && (
                                      <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 mt-0.5" title="Tăng ca đêm / sau ca đêm theo Điều 98 BLLĐ">
                                        OT Đêm
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span
                                    className="font-mono text-slate-300 dark:text-slate-600 font-semibold cursor-help"
                                    title={row.workCoefficient && row.workCoefficient > 1 ? `Đã tính trọn vào ca ${row.scheduledShiftCode} (hưởng hệ số ${row.workCoefficient * 100}%). Không phát sinh làm thêm giờ sau giờ kết thúc ca (${row.outTime}).` : "Không phát sinh giờ làm thêm ngoài ca"}
                                  >
                                    -
                                  </span>
                                )}
                              </td>
                              {/* CỘT THIẾT BỊ / ĐỊA ĐIỂM */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                {row.device && row.device !== "-" && !row.device.startsWith("Chưa") && !row.device.startsWith("Lịch") ? (
                                  <span className={`font-medium text-xs truncate max-w-[200px] inline-flex items-center gap-1 ${
                                    row.device === "Lệnh điều động công tác" ? "text-sky-600 dark:text-sky-400 font-semibold" :
                                    row.device.startsWith("Đơn") ? "text-teal-600 dark:text-teal-400 font-semibold" :
                                    "text-slate-700 dark:text-slate-300"
                                  }`} title={row.device}>
                                    {row.device === "Lệnh điều động công tác" && <Briefcase size={12} className="shrink-0" />}
                                    {row.device.startsWith("Đơn") && <FileText size={12} className="shrink-0" />}
                                    {row.device}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold text-center block">-</span>
                                )}
                              </td>
                              {/* CỘT TRẠNG THÁI CA */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.shiftStatusKey === "da_vao_ca" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs font-semibold">
                                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>Đã vào ca</span>
                                  </span>
                                ) : row.shiftStatusKey === "quen_quet_ra" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold shadow-2xs" title={row.shiftNote || "Thiếu giờ quẹt thẻ ra. Cần gửi giải trình bổ sung giờ chấm công."}>
                                    <WarningCircle size={12} weight="fill" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>{row.shiftStatusLabel || "Quên quẹt ra"}</span>
                                  </span>
                                ) : row.shiftStatusKey === "quen_quet_vao" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold shadow-2xs" title={row.shiftNote || "Thiếu giờ quẹt thẻ vào đầu ca. Cần gửi giải trình bổ sung giờ chấm công."}>
                                    <WarningCircle size={12} weight="fill" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>{row.shiftStatusLabel || "Quên quẹt vào"}</span>
                                  </span>
                                ) : row.shiftStatusKey === "thieu_gio" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold shadow-2xs" title={`Thời gian làm việc (${row.durationText}) ít hơn thời lượng chuẩn ca`}>
                                    <WarningCircle size={12} weight="fill" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>Thiếu giờ ca</span>
                                  </span>
                                ) : row.shiftStatusKey === "da_ket_thuc_ca" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs font-semibold">
                                    <CheckCircle size={12} weight="fill" className="text-blue-600 dark:text-blue-400 shrink-0" />
                                    <span>Đã kết thúc ca</span>
                                  </span>
                                ) : row.shiftStatusKey === "gio_lam_them" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs font-semibold">
                                    <Clock size={12} weight="fill" className="text-slate-500 dark:text-slate-400 shrink-0" />
                                    <span>Giờ làm thêm</span>
                                  </span>
                                ) : row.shiftStatusKey === "cong_tac" || row.device === "Lệnh điều động công tác" || row.absenceTypeCode === "CT" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs font-semibold" title={row.shiftNote || "Lệnh điều động công tác hưởng 100% lương"}>
                                    <Briefcase size={12} weight="fill" className="text-slate-500 dark:text-slate-400 shrink-0" />
                                    <span>Công tác</span>
                                  </span>
                                ) : row.shiftStatusKey === "khong_luong" || row.absenceTypeCode === "KL" || row.absenceTypeCode === "RO" || row.absenceTypeCode === "R0" || (!row.isPaidAbsence && row.isAbsence) ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs" title={row.shiftNote || "Nghỉ việc riêng không hưởng lương (Khoản 3 Điều 115 BLLĐ)"}>
                                    <span className="size-2 rounded-full bg-slate-500" />
                                    <span>Nghỉ không lương (KL)</span>
                                  </span>
                                ) : row.shiftStatusKey === "nghi_phep" || row.absenceTypeCode === "P" || row.absenceTypeCode === "R" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs font-semibold" title={row.shiftNote || "Nghỉ phép hưởng 100% lương"}>
                                    <CalendarCheck size={12} weight="fill" className="text-slate-500 dark:text-slate-400 shrink-0" />
                                    <span>{row.absenceTypeCode === "R" ? "Việc riêng" : "Nghỉ phép (P)"}</span>
                                  </span>
                                ) : row.shiftStatusKey === "che_do" || row.absenceTypeCode === "OM" || row.absenceTypeCode === "CO" || row.absenceTypeCode === "TS" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold shadow-2xs" title={row.shiftNote || "Nghỉ chế độ BHXH"}>
                                    <ShieldCheck size={12} weight="fill" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>Nghỉ chế độ</span>
                                  </span>
                                ) : row.shiftStatusKey === "nghi_tuan" || row.isDayOff || row.scheduledShiftCode === "OFF" ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-300 dark:border-slate-700 shadow-2xs">
                                    <House size={12} weight="bold" className="text-slate-500 shrink-0" />
                                    <span>Nghỉ tuần</span>
                                  </span>
                                ) : row.shiftStatusKey === "vang" || row.isUnexcusedAbsence || (!row.inTime && !row.outTime && !row.isAbsence && !row.isDayOff && row.date < todayStr) ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shadow-2xs font-semibold">
                                    <span className="size-2 rounded-full bg-rose-500" />
                                    <span>Vắng</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700 shadow-2xs">
                                    <span className="size-2 rounded-full bg-slate-400 dark:bg-slate-500" />
                                    <span>Chưa vào ca</span>
                                  </span>
                                )}
                              </td>
                              {/* CỘT THAO TÁC */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <div className="inline-flex items-center justify-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const isRowAbsent = !row.inTime && !row.outTime;
                                      const targetLog: ErpRawPunchLog =
                                        row.inLog ||
                                        row.outLog ||
                                        (row.allPunches && row.allPunches[0]) ||
                                        {
                                          id: `row-${row.id}`,
                                          employeeId: row.employeeId,
                                          employeeCode: row.employeeCode,
                                          employeeName: row.employeeName,
                                          department: row.department,
                                          date: row.date,
                                          time: row.inTime || row.outTime || "--:--",
                                          machineStatus: row.inTime ? "Vào" : "Chưa quẹt",
                                          device: row.device && row.device !== "-" ? row.device : (isRowAbsent ? "—" : "QR Chấm Công"),
                                          verifyType: isRowAbsent ? "—" : "Mã QR Động",
                                          source: isRowAbsent ? "machine" : "manual",
                                          note: isRowAbsent ? "" : (row.shiftNote || ""),
                                        };
                                      setRawLogDetailModal(targetLog);
                                      setSelectedRowForDetail(row);
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors cursor-pointer inline-flex items-center justify-center"
                                    title="Xem chi tiết ngày công"
                                    aria-label="Xem chi tiết ngày công"
                                  >
                                    <Eye size={16} weight="bold" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                </table>
              </div>
            </div>

              </div>
            </div>

            {/* MODAL XỬ LÝ NHANH NGOẠI LỆ CHẤM CÔNG TẠI DÒNG (INLINE QUICK ACTION MODAL) */}
            {inlineActionModal.open && inlineActionModal.row && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
                <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-750 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans">
                  {/* HEADER */}
                  <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                    <div className="flex items-center gap-2.5">
                      <div className={`size-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                        inlineActionModal.actionType === "add_punch"
                          ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                          : inlineActionModal.actionType === "convert_leave"
                          ? "bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800"
                          : "bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800"
                      }`}>
                        {inlineActionModal.actionType === "add_punch" && <Plus size={18} weight="bold" />}
                        {inlineActionModal.actionType === "convert_leave" && <CalendarCheck size={18} weight="bold" />}
                        {inlineActionModal.actionType === "discipline" && <ShieldAlert className="w-5 h-5 text-red-600" />}
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {inlineActionModal.actionType === "add_punch" && "Bổ sung quẹt thẻ thủ công (Quên chấm công)"}
                          {inlineActionModal.actionType === "convert_leave" && "Ghi nhận Nghỉ phép / Chế độ công tác"}
                          {inlineActionModal.actionType === "discipline" && "Biên Bản Vi Phạm Lao Động (Đ.36 BLLĐ 2019)"}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          [{inlineActionModal.row.employeeCode}] {inlineActionModal.row.employeeName} • Ngày {inlineActionModal.row.date}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInlineActionModal((prev) => ({ ...prev, open: false }))}
                      className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                    >
                      <X size={15} />
                    </button>
                  </div>

                  {/* BODY - TÙY THEO LOẠI HÀNH ĐỘNG */}
                  {inlineActionModal.actionType === "add_punch" && (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                        <div className="flex items-center justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                          <span>Ca làm việc phân công:</span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{inlineActionModal.row.scheduledShiftName} [{inlineActionModal.row.scheduledShiftCode}]</span>
                        </div>
                        <div className="flex items-center justify-between text-slate-600 dark:text-slate-400 text-[11px]">
                          <span>Khung giờ chuẩn:</span>
                          <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">{inlineActionModal.row.scheduledTimeRange || "08:00 - 17:00"}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Giờ vào ca (Time In):
                          </label>
                          <input
                            type="time"
                            value={inlineActionModal.timeIn}
                            onChange={(e) => setInlineActionModal((prev) => ({ ...prev, timeIn: e.target.value }))}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Giờ ra ca (Time Out):
                          </label>
                          <input
                            type="time"
                            value={inlineActionModal.timeOut}
                            onChange={(e) => setInlineActionModal((prev) => ({ ...prev, timeOut: e.target.value }))}
                            className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Lý do / Căn cứ giải trình (kèm phê duyệt cấp trên):
                        </label>
                        <input
                          type="text"
                          placeholder="Ví dụ: Quên quét thẻ, có xác nhận từ Trưởng phòng..."
                          value={inlineActionModal.reason}
                          onChange={(e) => setInlineActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {inlineActionModal.actionType === "convert_leave" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Loại nghỉ phép / Chế độ áp dụng:
                        </label>
                        <select
                          value={inlineActionModal.leaveType}
                          onChange={(e) => setInlineActionModal((prev) => ({ ...prev, leaveType: e.target.value }))}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs cursor-pointer"
                        >
                          <option value="P">[P] Nghỉ phép năm (Hưởng 100% lương cơ bản)</option>
                          <option value="CT">[CT] Đi công tác ngoài doanh nghiệp (Hưởng 100% lương)</option>
                          <option value="R">[R] Nghỉ việc riêng có hưởng lương (Kết hôn, tang chế)</option>
                          <option value="OM">[OM] Nghỉ ốm đau có xác nhận BV (Trợ cấp BHXH 75%)</option>
                          <option value="CO">[CO] Nghỉ chăm sóc con ốm (Trợ cấp BHXH)</option>
                          <option value="RO">[RO] Nghỉ việc riêng không hưởng lương (Thỏa thuận)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Ghi chú phê duyệt bổ sung:
                        </label>
                        <input
                          type="text"
                          placeholder="Ví dụ: Đã nhận đơn giấy và được Giám đốc ký duyệt..."
                          value={inlineActionModal.reason}
                          onChange={(e) => setInlineActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {inlineActionModal.actionType === "discipline" && (
                    <div className="space-y-3">
                      <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 space-y-1.5 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center gap-1.5 text-red-700 dark:text-red-400 font-bold text-xs uppercase">
                          <WarningCircle size={15} weight="fill" />
                          <span>Hồ Sơ Xử Lý Kỷ Luật Lao Động</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">
                          Nhân sự <strong className="text-slate-900 dark:text-white">[{inlineActionModal.row.employeeCode}] {inlineActionModal.row.employeeName}</strong> ({inlineActionModal.row.department}) đã tự ý nghỉ việc liên tục <strong className="text-red-600 dark:text-red-400 font-bold">{inlineActionModal.row.consecutiveAbsentCount || 5} ngày làm việc</strong> tính đến ngày {inlineActionModal.row.date}.
                        </p>
                        <p className="text-[10.5px] text-slate-500 dark:text-slate-400 italic">
                          Căn cứ pháp lý: Điểm e Khoản 1 Điều 36 &amp; Khoản 4 Điều 125 Bộ luật Lao động 2019. Người sử dụng lao động có toàn quyền đơn phương chấm dứt HĐLĐ mà không cần thời hạn báo trước.
                        </p>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Nội dung ghi chú biên bản kỷ luật:
                        </label>
                        <input
                          type="text"
                          value={inlineActionModal.reason}
                          onChange={(e) => setInlineActionModal((prev) => ({ ...prev, reason: e.target.value }))}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {/* FOOTER */}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setInlineActionModal((prev) => ({ ...prev, open: false }))}
                      className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Hủy bỏ
                    </button>

                    {inlineActionModal.actionType === "add_punch" && (
                      <button
                        type="button"
                        onClick={handleQuickAddPunch}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        <CheckCircle size={14} weight="bold" />
                        <span>Lưu &amp; Cập Nhật Giờ Quẹt</span>
                      </button>
                    )}

                    {inlineActionModal.actionType === "convert_leave" && (
                      <button
                        type="button"
                        onClick={handleQuickConvertLeave}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        <CalendarCheck size={14} weight="bold" />
                        <span>Xác Nhận Chuyển Đổi</span>
                      </button>
                    )}

                    {inlineActionModal.actionType === "discipline" && (
                      <button
                        type="button"
                        onClick={handleQuickConfirmDiscipline}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        <FileText size={14} weight="bold" />
                        <span>Lập &amp; In Biên Bản (Đ.36 BLLĐ)</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: TỔNG HỢP BÁO CÁO (Chuẩn 100% media_1790770109033.png)          */}
        {/* ===================================================================== */}
        {activeTab === "tong-hop-bao-cao" && (
          <div className="space-y-3.5">
            {/* Bố cục 2 cột: Cây nhân sự bên trái + Bảng Tổng hợp Báo cáo bên phải */}
            <div className="flex flex-col xl:flex-row gap-4 items-start">
              {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) - CHỈ CHO ADMIN */}
              {isAdmin && (
                <div className={`hidden xl:block ${isTreeCollapsed ? "w-12" : "w-full xl:w-72 2xl:w-80"} shrink-0 transition-all duration-200`}>
                  <AttendanceEmployeeTree
                    employees={validEmployees}
                    departments={apiDepartments}
                    selectedEmployeeId={treeSelectedEmpId}
                    selectedDept={treeSelectedDept}
                    onSelectEmployee={handleSelectTreeEmployee}
                    onSelectDepartment={handleSelectTreeDepartment}
                    onSelectAll={handleSelectAllTree}
                    onRefresh={onRefreshData}
                    isRefreshing={actionLoading}
                    isAdmin={isAdmin}
                    employeeAlertMap={employeeAlertMap}
                    isCollapsible={true}
                    isCollapsed={isTreeCollapsed}
                    onToggleCollapse={() => setIsTreeCollapsed(!isTreeCollapsed)}
                  />
                </div>
              )}

              {/* CỘT PHẢI: BANNER THÔNG BÁO LỌC + BẢNG TỔNG HỢP BÁO CÁO */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* Banner phạm vi báo cáo khi xem Toàn bộ nhân sự hoặc theo Phòng ban */}
                {isAdmin && !treeSelectedEmp && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                      <span className="p-1 rounded-lg bg-slate-800 dark:bg-slate-700 text-white shrink-0">
                        <Folder size={13} weight="bold" />
                      </span>
                      <span>
                        {treeSelectedDept ? (
                          <>
                            Đang xem báo cáo phòng ban: <strong className="font-bold">{treeSelectedDept}</strong> ({reportEmployees.length} nhân sự)
                          </>
                        ) : (
                          <>
                            Đang xem báo cáo: <strong className="font-bold">Toàn bộ nhân sự công ty</strong> ({reportEmployees.length} nhân sự)
                          </>
                        )}
                        <span className="hidden sm:inline text-slate-500 dark:text-slate-400 ml-1.5">
                          • Nhấn vào từng nhân viên để xem chi tiết từng ngày
                        </span>
                      </span>
                    </div>
                    {treeSelectedDept && (
                      <button
                        type="button"
                        onClick={handleSelectAllTree}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer transition-colors"
                      >
                        <span>Xem toàn bộ công ty ✕</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-col border border-slate-200/90 dark:border-slate-800 rounded-2xl bg-white dark:bg-slate-850 overflow-hidden shadow-2xs font-sans select-none">
                  {/* 1. THANH ĐIỀU KHIỂN TRÊN CÙNG: CHỌN THỜI GIAN & BỘ LỌC DÀN NGANG TINH GIẢN */}
                  <div className="px-3.5 py-2.5 bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs select-none">
                    {/* Nhóm chọn thời gian (Tháng, Năm, Từ ngày, Đến ngày) + Nút Lọc */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Tháng */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-slate-700 dark:text-slate-300 font-semibold text-xs whitespace-nowrap">Tháng</label>
                        <select
                          value={reportMonth}
                          onChange={(e) => handleMonthChange(Number(e.target.value))}
                          className="w-16 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 dark:focus:border-slate-400 cursor-pointer shadow-2xs transition-all"
                        >
                          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Năm */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-slate-700 dark:text-slate-300 font-semibold text-xs whitespace-nowrap">Năm</label>
                        <input
                          type="number"
                          value={reportYear}
                          onChange={(e) => handleYearChange(Number(e.target.value))}
                          className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2.5 py-1 text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 dark:focus:border-slate-400 shadow-2xs transition-all"
                        />
                      </div>

                      {/* Vạch phân cách */}
                      <span className="text-slate-300 dark:text-slate-600 select-none">|</span>

                      {/* Từ ngày */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-slate-700 dark:text-slate-300 font-semibold text-xs whitespace-nowrap">Từ ngày</label>
                        <input
                          type="date"
                          value={reportFromDate}
                          onChange={(e) => setReportFromDate(e.target.value)}
                          className="w-32 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 dark:focus:border-slate-400 shadow-2xs transition-all cursor-pointer"
                        />
                      </div>

                      <span className="text-slate-400 dark:text-slate-500 text-xs select-none">→</span>

                      {/* Đến ngày */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-slate-700 dark:text-slate-300 font-semibold text-xs whitespace-nowrap">Đến ngày</label>
                        <input
                          type="date"
                          value={reportToDate}
                          onChange={(e) => setReportToDate(e.target.value)}
                          className="w-32 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 dark:focus:border-slate-400 shadow-2xs transition-all cursor-pointer"
                        />
                      </div>

                      {/* Nút Lọc dữ liệu */}
                      <button
                        type="button"
                        onClick={handleFilterReport}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border border-slate-900 dark:border-white rounded-xl font-semibold text-xs shadow-xs transition-all cursor-pointer select-none"
                        title="Lọc dữ liệu báo cáo"
                      >
                        <Funnel size={14} weight="bold" />
                        <span>Lọc</span>
                      </button>
                    </div>

                    {/* Dàn ngang 2 tùy chọn cạnh nút Lọc: Nhóm theo bộ phận & Xuất báo cáo ra Excel */}
                    <div className="flex items-center gap-3">
                      <label className={`inline-flex items-center gap-1.5 select-none font-semibold text-slate-700 dark:text-slate-200 transition-colors ${singleSelectedEmployee ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:text-slate-900 dark:hover:text-white"}`}
                        title={singleSelectedEmployee ? "Đang chọn xem riêng 1 nhân sự, tùy chọn này áp dụng khi xem theo phòng ban hoặc toàn công ty" : "Nhóm báo cáo theo bộ phận"}
                      >
                        <input
                          type="checkbox"
                          disabled={Boolean(singleSelectedEmployee)}
                          checked={reportGroupByDept}
                          onChange={(e) => setReportGroupByDept(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-slate-900 dark:text-white border-slate-300 dark:border-slate-700 focus:ring-0 cursor-pointer disabled:cursor-not-allowed"
                        />
                        <span>Nhóm báo cáo theo bộ phận</span>
                      </label>
                    </div>
                  </div>



            {/* 2. THANH THAO TÁC & BỘ CHỌN CHẾ ĐỘ XEM (ViewModeSelector - Chuẩn Stripe / Linear) */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-850 px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 select-none">
              {/* Bên trái: DROPDOWN CHỌN CHẾ ĐỘ XEM (ViewModeSelector) */}
              <div className="flex items-center gap-2">
                <label htmlFor="ViewModeSelector" className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                  <Funnel size={14} className="text-slate-500 dark:text-slate-400" />
                  <span>Chế độ xem:</span>
                </label>
                <div className="relative">
                  <select
                    id="ViewModeSelector"
                    value={
                      reportFilterAction === "summary"
                        ? "bc-tong-hop"
                        : reportFilterAction === "shift_error"
                        ? "shift-error"
                        : "bc-chi-tiet"
                    }
                    onChange={(e) => {
                      const mode = e.target.value;
                      isManualReportViewModeRef.current = true;
                      if (mode === "bc-chi-tiet") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("detail");
                      } else if (mode === "bc-tong-hop") {
                        setReportFilterAction("summary");
                      } else if (mode === "shift-error") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("shift_error");
                      }
                    }}
                    className="pl-3 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 cursor-pointer appearance-none"
                  >
                    <option value="bc-tong-hop">BC Tổng hợp</option>
                    <option value="bc-chi-tiet">BC Chi tiết</option>
                    <option value="shift-error">
                      Báo lỗi giờ ca {singleSelectedEmployee ? (scopeShiftErrors > 0 ? `(${scopeShiftErrors} lỗi)` : "") : (shiftErrorStats.totalErrors > 0 ? `(${shiftErrorStats.totalErrors} lỗi)` : "")}
                    </option>
                  </select>
                  <CaretDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                </div>

                {/* Nút bật/tắt bộ lọc lỗi ca nhanh - Chỉ hiện khi phạm vi xem thực sự có lỗi ca */}
                {((singleSelectedEmployee && scopeShiftErrors > 0) || (!singleSelectedEmployee && shiftErrorStats.totalErrors > 0)) && (
                  <button
                    type="button"
                    onClick={() => {
                      if (reportFilterAction === "shift_error") {
                        isManualReportViewModeRef.current = false;
                        setReportFilterAction(isAdmin && !treeSelectedEmpId ? "summary" : "detail");
                      } else {
                        isManualReportViewModeRef.current = true;
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("shift_error");
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-2xs select-none ${
                      reportFilterAction === "shift_error"
                        ? "bg-slate-900 text-white border border-slate-900 dark:bg-white dark:text-slate-900 dark:border-white shadow-xs"
                        : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-900/60"
                    }`}
                    title={
                      `Cảnh báo: Phát hiện ${singleSelectedEmployee ? `${scopeShiftErrors} lỗi ca của ${singleSelectedEmployee.full_name}` : `${shiftErrorStats.totalErrors} trường hợp`} chấm công không khớp ca:\n` +
                      (shiftErrorStats.wrongShift > 0 ? `• Sai ca xếp lịch: ${shiftErrorStats.wrongShift} lượt\n` : "") +
                      (shiftErrorStats.severeLateEarly > 0 ? `• Vào trễ / về sớm nghiêm trọng: ${shiftErrorStats.severeLateEarly} lượt\n` : "") +
                      (shiftErrorStats.missingPunch > 0 ? `• Quên quẹt giờ vào hoặc ra: ${shiftErrorStats.missingPunch} lượt\n` : "") +
                      (shiftErrorStats.unscheduled > 0 ? `• Quẹt thẻ ngày nghỉ (chưa xếp ca): ${shiftErrorStats.unscheduled} lượt\n` : "") +
                      (reportFilterAction === "shift_error" ? "👉 Bấm để TẮT bộ lọc lỗi (Hiển thị tất cả)" : "👉 Bấm để BẬT bộ lọc xem riêng các dòng lỗi ca")
                    }
                  >
                    <WarningCircle
                      size={13}
                      weight="fill"
                      className={reportFilterAction === "shift_error" ? "text-white dark:text-slate-900" : "text-rose-500"}
                    />
                    <span>
                      {reportFilterAction === "shift_error"
                        ? `Đang lọc ${singleSelectedEmployee ? `${scopeShiftErrors} lỗi ca` : `${shiftErrorStats.totalErrors} lỗi ca`}`
                        : (singleSelectedEmployee
                            ? `${scopeShiftErrors} lỗi ca`
                            : `${shiftErrorStats.totalErrors} lỗi ca`)}
                    </span>
                    {reportFilterAction === "shift_error" && (
                      <span className="text-[10px] ml-1 px-1.5 py-0.5 rounded bg-white/20 dark:bg-slate-800 font-semibold">✕ Hủy lọc</span>
                    )}
                  </button>
                )}
              </div>

              {/* Bên phải: NÚT XUẤT EXCEL, NÚT TÍNH LẠI CÔNG & NÚT KHÓA KỲ CHẤM CÔNG */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleExportReportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs shrink-0"
                  title="Xuất bảng báo cáo chấm công hiện tại ra file Excel"
                >
                  <FileArrowDown size={14} weight="bold" className="text-slate-600 dark:text-slate-400 shrink-0" />
                  <span>Xuất Excel</span>
                </button>

                <button
                  type="button"
                  onClick={handleCalculateMonthlyAttendance}
                  disabled={isCalculating}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs border border-slate-900 dark:border-white shadow-xs transition-all cursor-pointer disabled:opacity-50 shrink-0"
                  title="Tính toán lại toàn bộ công thức theo ca làm việc, lịch trình và dữ liệu vào/ra mới nhất (Recalculate)"
                >
                  <ArrowsClockwise size={14} weight="bold" className={isCalculating ? "animate-spin" : ""} />
                  <span>{isCalculating ? "Đang tính..." : "Tính lại công"}</span>
                </button>

              </div>
            </div>

            {/* TIÊU ĐỀ BẢNG KHI ĐÃ CHỌN NHÂN SỰ CỤ THỂ TỪ CÂY THƯ MỤC HOẶC TÀI KHOẢN NHÂN VIÊN */}
            {singleSelectedEmployee && (
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs shadow-2xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">Nhân viên:</span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold font-mono text-xs border border-slate-300 dark:border-slate-700">
                    {singleSelectedEmployee.employee_code || "NV"}
                  </span>
                  <span className="text-slate-900 dark:text-white font-bold text-sm tracking-tight">
                    {singleSelectedEmployee.full_name}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    {singleSelectedEmployee.department || "Phòng Kỹ Thuật"}
                  </span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="text-slate-700 dark:text-slate-300 font-semibold">
                    Kỳ công Tháng {String(reportMonth).padStart(2, "0")}/{reportYear}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {/* Cụm nút chuyển nhanh nhân viên trước / sau */}
                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handlePrevRawLogEmployee}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-medium shadow-2xs transition-all cursor-pointer"
                        aria-label="Xem nhân viên kế trước"
                        title="Xem nhân viên kế trước"
                      >
                        <CaretLeft size={13} weight="bold" />
                        <span className="hidden sm:inline">Trước</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleNextRawLogEmployee}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-medium shadow-2xs transition-all cursor-pointer"
                        aria-label="Xem nhân viên kế tiếp"
                        title="Xem nhân viên kế tiếp"
                      >
                        <span className="hidden sm:inline">Sau</span>
                        <CaretRight size={13} weight="bold" />
                      </button>
                    </div>
                  )}
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 font-normal bg-white dark:bg-slate-800 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                    {filteredReportRows.length} {reportFilterAction === "shift_error" ? "ngày lỗi" : "ngày"}
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleSelectAllTree}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-all active:scale-95 whitespace-nowrap shrink-0"
                      title="Quay lại xem tất cả nhân sự"
                    >
                      <span>Xem tất cả nhân sự ✕</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 3. EXECUTIVE KPI SUMMARY BANNER (TỔNG HỢP NHANH CÔNG & THUẾ CHO KẾ TOÁN) - Slate Neutral */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {/* Card 1: Công chuẩn */}
              <div className="bg-slate-50/80 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-[11px] font-semibold">
                  <span>Công chuẩn kỳ</span>
                  <Calendar size={15} className="text-slate-400" />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {reportKpiStats.standardDays}
                  </span>
                  <span className="text-[10px] text-slate-500">công ({reportKpiStats.empCount} NV)</span>
                </div>
              </div>

              {/* Card 2: Công tính lương */}
              <div className="bg-slate-50/80 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                  <span>Công tính lương</span>
                  <CheckCircle size={15} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {reportKpiStats.actualDays}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {singleSelectedEmployee
                      ? `công (${reportKpiStats.workedDays} đi làm + ${reportKpiStats.paidLeaveDays} phép/bù)`
                      : `ngày công (${reportKpiStats.workedDays} đi làm + ${reportKpiStats.paidLeaveDays} phép)`}
                  </span>
                </div>
              </div>

              {/* Card 3: Chưa có dữ liệu */}
              <div className="bg-slate-50/80 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                  <span>Chưa có dữ liệu</span>
                  <CalendarX size={15} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {reportKpiStats.unexcusedAbsences}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">ngày chưa quẹt (đã bù trừ đơn)</span>
                </div>
              </div>

              {/* Card 4: Nghỉ phép / Chế độ */}
              <div className="bg-slate-50/80 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                  <span>Nghỉ phép / Chế độ</span>
                  <CalendarCheck size={15} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {reportKpiStats.approvedLeaves}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {singleSelectedEmployee && reportKpiStats.approvedLeaves > 0 && reportKpiStats.paidLeaveDays === 0
                      ? "ngày (nghỉ không lương / KL)"
                      : singleSelectedEmployee && reportKpiStats.paidLeaveDays > 0
                      ? `ngày (${reportKpiStats.paidLeaveDays} phép hưởng lương)`
                      : "ngày có đơn"}
                  </span>
                </div>
              </div>

              {/* Card 5: Giờ tăng ca (OT) */}
              <div className="bg-slate-50/80 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 text-[11px] font-semibold">
                  <span>Tổng giờ OT</span>
                  <TrendUp size={15} weight="bold" className="text-slate-500 dark:text-slate-400" />
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                    {reportKpiStats.otHours > 0 ? `+${reportKpiStats.otHours}` : "0"}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">giờ làm thêm</span>
                </div>
              </div>
            </div>

            {/* 4. BẢNG DỮ LIỆU CHÍNH */}
            <div className="bg-white dark:bg-slate-900 overflow-x-auto min-h-[420px] max-h-[600px] 2xl:max-h-[740px] 3xl:max-h-[860px] overflow-y-auto">
              
              {/* CHẾ ĐỘ 1: BÁO CÁO TỔNG HỢP CÔNG THÁNG (TOÀN BỘ / THEO PHÒNG BAN -> NHẤN VÀO NHÂN VIÊN ĐỂ XEM CHI TIẾT) */}
              {reportFilterAction === "summary" ? (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-10 backdrop-blur-md shadow-2xs">
                    <tr className="divide-x divide-slate-200 dark:divide-slate-800">
                      <th className="py-2 px-3 text-center w-10">STT</th>
                      <th className="py-2 px-3 whitespace-nowrap">Mã NV</th>
                      <th className="py-2 px-3 whitespace-nowrap">Họ và Tên</th>
                      <th className="py-2 px-3 whitespace-nowrap">Bộ Phận</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Công Chuẩn</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Công Thực Tế</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Phép &amp; Chế Độ (P)</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Công Tác (CT)</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Nghỉ Ốm (Ô)</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Không Lương (KL)</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Đi Muộn</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Giờ OT</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Lỗi Ca Làm</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap font-bold text-slate-900 dark:text-white">Tổng Công Tính Lương</th>
                      <th className="py-2 px-2.5 text-center whitespace-nowrap">Chi tiết</th>
                    </tr>
                  </thead>
                  {(() => {
                    let runningIdx = 0;
                    const totStd = employeeSummaryRows.reduce((s, x) => s + x.standardWorkDays, 0);
                    const totActual = employeeSummaryRows.reduce((s, x) => s.plus(x.actualDays), new Decimal(0)).toNumber();
                    const totP = employeeSummaryRows.reduce((s, x) => s.plus(x.pDays), new Decimal(0)).toNumber();
                    const totCt = employeeSummaryRows.reduce((s, x) => s.plus(x.ctDays), new Decimal(0)).toNumber();
                    const totOm = employeeSummaryRows.reduce((s, x) => s.plus(x.omDays), new Decimal(0)).toNumber();
                    const totKl = employeeSummaryRows.reduce((s, x) => s.plus(x.r0Days), new Decimal(0)).toNumber();
                    const totLate = employeeSummaryRows.reduce((s, x) => s + x.lateCount, 0);
                    const totOt = employeeSummaryRows.reduce((s, x) => s.plus(x.otHours), new Decimal(0)).toNumber();
                    const totErr = employeeSummaryRows.reduce((s, x) => s + x.empErrorCount, 0);
                    const totPayable = employeeSummaryRows.reduce((s, x) => s.plus(x.totalPayableDays), new Decimal(0)).toNumber();

                    return (
                      <>
                        {groupedSummaryData.map((deptGroup) => (
                          <tbody key={deptGroup.department} className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                            {reportGroupByDept && !singleSelectedEmployee && (
                              <tr className="bg-slate-100/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-[11px] select-none border-y border-slate-200 dark:border-slate-700">
                                <td colSpan={15} className="py-1.5 px-3 font-bold tracking-wide">
                                  <CaretDown size={12} className="inline mr-1.5 text-slate-600 dark:text-slate-400" />
                                  Bộ phận: <span className="text-slate-900 dark:text-white font-bold">{deptGroup.department}</span> ({deptGroup.items.length} nhân sự)
                                </td>
                              </tr>
                            )}
                            {deptGroup.items.map((item) => {
                              runningIdx++;
                              const { emp, standardWorkDays, actualDays, pDays, ctDays, omDays, r0Days, otHours, lateCount, empErrorCount, totalPayableDays } = item;
                              return (
                                <tr
                                  key={emp.id}
                                  onClick={() => handleSelectTreeEmployee(emp)}
                                  title={`Nhấn để xem báo cáo chấm công chi tiết của [${emp.employee_code || "NV"}] ${emp.full_name}`}
                                  className="hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors divide-x divide-slate-100 dark:divide-slate-800 cursor-pointer group"
                                >
                                  <td className="py-2 px-3 text-center font-mono text-slate-400">{runningIdx}</td>
                                  <td className="py-2 px-3 font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">{emp.employee_code || "NV"}</td>
                                  <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap group-hover:underline">{emp.full_name}</td>
                                  <td className="py-2 px-3 whitespace-nowrap text-slate-600 dark:text-slate-400">{emp.department}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-500">{standardWorkDays}</td>
                                  <td className="py-2 px-3 text-center font-mono font-bold text-slate-900 dark:text-white">{actualDays}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-700 dark:text-slate-300">{pDays > 0 ? pDays : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-700 dark:text-slate-300">{ctDays > 0 ? ctDays : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-700 dark:text-slate-300">{omDays > 0 ? omDays : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-700 dark:text-slate-300">{r0Days > 0 ? r0Days : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-600">{lateCount > 0 ? lateCount : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono text-slate-900 dark:text-white font-bold">{otHours > 0 ? `${otHours}h` : "-"}</td>
                                  <td className="py-2 px-3 text-center font-mono" onClick={(e) => e.stopPropagation()}>
                                    {empErrorCount > 0 ? (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setReportFilterAction("shift_error");
                                          setTreeSelectedEmpId(emp.id);
                                          setReportSubTab("chi-tiet-2-cot");
                                        }}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 transition-colors cursor-pointer"
                                        title="Bấm để lọc các ngày lỗi ca của nhân viên này"
                                      >
                                        <WarningCircle size={12} weight="fill" className="text-rose-500" />
                                        <span>{empErrorCount} lỗi</span>
                                      </button>
                                    ) : (
                                      <span className="text-slate-300 dark:text-slate-600">-</span>
                                    )}
                                  </td>
                                  <td className="py-2 px-3 text-center font-mono font-bold text-xs text-slate-900 dark:text-white">
                                    <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                                      {totalPayableDays} công
                                    </span>
                                  </td>
                                  <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleSelectTreeEmployee(emp);
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-900 hover:text-white dark:hover:bg-white dark:hover:text-slate-900 transition-colors cursor-pointer shadow-2xs"
                                      title="Xem bảng chi tiết từng ngày"
                                    >
                                      <Eye size={12} weight="bold" />
                                      <span>Chi tiết</span>
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        ))}
                        {employeeSummaryRows.length > 0 && (
                          <tfoot className="bg-slate-100/95 dark:bg-slate-800/95 border-t-2 border-slate-200 dark:border-slate-700 font-bold text-xs text-slate-900 dark:text-white">
                            <tr className="divide-x divide-slate-200 dark:divide-slate-700">
                              <td colSpan={4} className="py-2 px-3 text-right uppercase text-[11px] tracking-wider text-slate-600 dark:text-slate-300">
                                Tổng cộng ({employeeSummaryRows.length} nhân sự):
                              </td>
                              <td className="py-2 px-3 text-center font-mono text-slate-600 dark:text-slate-300">{totStd}</td>
                              <td className="py-2 px-3 text-center font-mono">{totActual}</td>
                              <td className="py-2 px-3 text-center font-mono">{totP > 0 ? totP : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totCt > 0 ? totCt : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totOm > 0 ? totOm : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totKl > 0 ? totKl : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totLate > 0 ? totLate : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totOt > 0 ? `${totOt}h` : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totErr > 0 ? `${totErr} lỗi` : "-"}</td>
                              <td className="py-2 px-3 text-center font-mono">{totPayable} công</td>
                              <td className="py-2 px-2.5 text-center">-</td>
                            </tr>
                          </tfoot>
                        )}
                      </>
                    );
                  })()}
                </table>
              ) : reportSubTab === "gio-nguon" ? (
                /* CHẾ ĐỘ GIỜ NGUỒN: HIỂN THỊ DỮ LIỆU THÔ BAN ĐẦU (RAW LOGS) ĐƯỢC GOM TÍNH */
                <div className="p-3 bg-slate-50 dark:bg-slate-900 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-xs gap-2">
                    <div className="flex items-center gap-2.5">
                      <Clock size={20} weight="duotone" className="text-blue-600 shrink-0" />
                      <div>
                        <strong className="text-blue-900 dark:text-blue-200 block font-bold text-xs">
                          Dữ liệu Giờ Nguồn thô ban đầu (Raw Punch Logs)
                        </strong>
                        <span className="text-blue-700 dark:text-blue-300 text-[11px]">
                          Phần mềm gom các lần quẹt thô bên dưới, ghép theo quy tắc &ldquo;Vào đầu - Ra cuối&rdquo; và so khớp với ca làm việc để tính ra công & đi muộn ở tab &ldquo;Chi tiết 2 cột&rdquo;.
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleOpenTab("du-lieu-vao-ra")}
                      className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer shadow-xs"
                    >
                      Mở Màn Hình Dữ Liệu Vào/Ra
                    </button>
                  </div>

                  <table className="w-full text-left text-xs border-collapse bg-white dark:bg-slate-850 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px] border-b border-slate-200 dark:border-slate-700 select-none">
                      <tr>
                        <th className="py-2 px-3 text-center w-12 border-r border-slate-200 dark:border-slate-700">STT</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">Mã NV / Số ID</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">Họ và Tên</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">Phòng Ban</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">Ngày Quẹt</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 text-center whitespace-nowrap text-emerald-600 font-extrabold">
                          Thời Gian (hh:mm:ss)
                        </th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap">Đầu Đọc / Máy</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">Trạng Thái</th>
                        <th className="py-2 px-3 border-r border-slate-200 dark:border-slate-700 text-center whitespace-nowrap">Xác Thực</th>
                        <th className="py-2 px-3 whitespace-nowrap">Ghi Chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                      {rawPunchLogs
                        .filter((p) => (!reportFromDate || p.date >= reportFromDate) && (!reportToDate || p.date <= reportToDate))
                        .filter((p) => {
                          if (!isAdmin && user) {
                            return doesEmployeeMatchPunch(
                              { id: user.id, employee_code: user.employee_code, username: user.username },
                              { employee_id: p.employeeId, employee_code: p.employeeCode, employee_name: p.employeeName }
                            );
                          }
                          if (treeSelectedEmpId) {
                            return p.employeeId === treeSelectedEmpId || p.employeeCode === treeSelectedEmpId;
                          }
                          if (treeSelectedDept) {
                            return (p.department || "").trim() === treeSelectedDept.trim();
                          }
                          return true;
                        })
                        .slice(0, 100)
                        .map((p, idx) => (
                          <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                            <td className="py-2 px-3 text-center font-mono text-slate-400 border-r border-slate-100 dark:border-slate-800">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono font-bold text-blue-600 dark:text-blue-400 border-r border-slate-100 dark:border-slate-800">{p.employeeCode}</td>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white border-r border-slate-100 dark:border-slate-800">{p.employeeName}</td>
                            <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800">{p.department}</td>
                            <td className="py-2 px-3 text-center font-mono border-r border-slate-100 dark:border-slate-800">{p.date}</td>
                            <td className="py-2 px-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400 border-r border-slate-100 dark:border-slate-800">{p.time}</td>
                            <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800">{p.device && (p.device.includes("QR") || p.device.includes("Kiosk")) ? "QR Chấm Công" : (p.device || "QR Chấm Công")}</td>
                            <td className="py-2 px-3 text-center border-r border-slate-100 dark:border-slate-800">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.machineStatus === "Vào" ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-blue-700"}`}>
                                {p.machineStatus}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-center border-r border-slate-100 dark:border-slate-800">{p.verifyType}</td>
                            <td className="py-2 px-3 whitespace-nowrap">{renderAttendanceNoteBadge(p.note, p.date)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* CHẾ ĐỘ 2: BẢNG CHI TIẾT 2 CỘT CHUẨN MEDIA_1790770109033.PNG (16 CỘT + CỘT KHÔNG CC MÀU CAM) - Slate Neutral */
                <table className="w-full table-fixed min-w-[960px] text-left text-xs border-collapse font-sans">
                  <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 text-[11px] font-bold select-none border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10 backdrop-blur-xs">
                    <tr className="divide-x divide-slate-200/80 dark:divide-slate-750">
                      <th className={`${singleSelectedEmployee ? "w-[2.5%]" : "w-[2.5%]"} py-2 px-1 text-center bg-slate-200/60 dark:bg-slate-800`}>▲</th>
                      <th className={`${singleSelectedEmployee ? "w-[3.5%]" : "w-[3%]"} py-2 px-1 text-center whitespace-nowrap`}>STT</th>
                      {!singleSelectedEmployee && (
                        <>
                          <th className="w-[6.5%] py-2 px-1.5 text-center whitespace-nowrap">Mã NV</th>
                          <th className="w-[11%] py-2 px-2 text-left whitespace-nowrap">Họ tên</th>
                        </>
                      )}
                      <th className={`${singleSelectedEmployee ? "w-[8.5%]" : "w-[7.5%]"} py-2 px-1.5 text-center whitespace-nowrap`}>Ngày</th>
                      <th className={`${singleSelectedEmployee ? "w-[4.5%]" : "w-[4%]"} py-2 px-1 text-center whitespace-nowrap`}>Thứ</th>
                      <th className={`${singleSelectedEmployee ? "w-[5.5%]" : "w-[4.5%]"} py-2 px-1.5 text-center whitespace-nowrap`}>Ca LV</th>
                      <th className={`${singleSelectedEmployee ? "w-[7.5%]" : "w-[6.5%]"} py-2 px-1.5 text-center whitespace-nowrap text-slate-700 dark:text-slate-200 font-bold`}>Giờ vào</th>
                      <th className={`${singleSelectedEmployee ? "w-[7.5%]" : "w-[6.5%]"} py-2 px-1.5 text-center whitespace-nowrap text-slate-700 dark:text-slate-200 font-bold`}>Giờ ra</th>
                      <th className={`${singleSelectedEmployee ? "w-[6%]" : "w-[4.5%]"} py-2 px-1 text-center whitespace-nowrap`}>Giờ OT</th>
                      <th className={`${singleSelectedEmployee ? "w-[6%]" : "w-[5%]"} py-2 px-1 text-center whitespace-nowrap`}>Đi muộn</th>
                      <th className={`${singleSelectedEmployee ? "w-[6%]" : "w-[5%]"} py-2 px-1 text-center whitespace-nowrap`}>Về sớm</th>
                      <th className={`${singleSelectedEmployee ? "w-[6.5%]" : "w-[5%]"} py-2 px-1 text-center whitespace-nowrap`}>Giờ làm</th>
                      <th className={`${singleSelectedEmployee ? "w-[5%]" : "w-[4.5%]"} py-2 px-1 text-center whitespace-nowrap`}>Công</th>
                      <th className={`${singleSelectedEmployee ? "w-[11%]" : "w-[9.5%]"} py-2 px-2 text-left whitespace-nowrap`}>
                        Tình trạng
                      </th>
                      {/* CỘT BÁO LỖI GIỜ CA & XỬ LÝ QUẢN LÝ */}
                      <th className={`${singleSelectedEmployee ? "w-[20%]" : "w-[14.5%]"} py-1.5 px-2 text-center whitespace-nowrap bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 font-bold border-l border-slate-200 dark:border-slate-700`}>
                        Báo lỗi Giờ ca &amp; Xử lý
                      </th>
                    </tr>
                  </thead>

                  {groupedReportData.map((deptGroup) => (
                    <tbody key={deptGroup.department} className="border-b border-slate-200 dark:border-slate-700">
                      {/* Dòng phân nhóm phòng ban khi xem nhiều nhân sự */}
                      {reportGroupByDept && !singleSelectedEmployee ? (
                        <tr className="bg-slate-100/90 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-[11px] select-none border-y border-slate-200 dark:border-slate-700">
                          <td className="py-1.5 px-1 text-center bg-slate-200/50 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700">
                            <CaretDown size={12} className="inline text-slate-600 dark:text-slate-400" />
                          </td>
                          <td colSpan={15} className="py-1.5 px-2.5 font-bold tracking-wide">
                            Bộ phận: <span className="text-slate-900 dark:text-white font-bold">{deptGroup.department}</span> ({deptGroup.rows.length} dòng dữ liệu)
                          </td>
                        </tr>
                      ) : null}

                      {/* Các dòng dữ liệu chi tiết của bộ phận */}
                      {deptGroup.rows.map((row, rowIdx) => {
                        const isSelected = selectedReportRowId === row.id;
                        return (
                          <tr
                            key={row.id}
                            onClick={() => setSelectedReportRowId(row.id)}
                            className={`cursor-pointer transition-colors border-b border-slate-100 dark:border-slate-800/80 divide-x divide-slate-100 dark:divide-slate-800/60 text-[11px] ${
                              isSelected
                                ? "bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white font-semibold border-l-2 border-l-slate-900 dark:border-l-white border-slate-200 dark:border-slate-700"
                                : "even:bg-white odd:bg-slate-50/40 dark:even:bg-slate-900 dark:odd:bg-slate-850 hover:bg-slate-100/60 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {/* Ô chỉ báo dòng đang chọn */}
                            <td className={`py-1.5 px-1 text-center font-bold text-[10px] ${isSelected ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900" : "bg-slate-100/60 dark:bg-slate-800/80 text-slate-400"}`}>
                              {isSelected ? "▶" : ""}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono text-slate-500 dark:text-slate-400">
                              {singleSelectedEmployee ? rowIdx + 1 : row.stt}
                            </td>
                            {!singleSelectedEmployee && (
                              <>
                                <td className="py-1.5 px-1.5 text-center font-mono font-bold text-slate-800 dark:text-slate-200">{row.employeeCode}</td>
                                <td className="py-1.5 px-2 text-left font-medium truncate">{row.employeeName}</td>
                              </>
                            )}
                            <td className="py-1.5 px-1 text-center font-mono">{row.dateDisplay}</td>
                            <td className={`py-1.5 px-1 text-center font-medium ${row.dayOfWeek === "CN" ? "text-rose-600 font-bold" : ""}`}>{row.dayOfWeek}</td>
                            <td className="py-1.5 px-1 text-center font-bold text-slate-600 dark:text-slate-300">{row.shiftCode}</td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.pairs && row.pairs.length > 1 ? (
                                <div className="inline-flex flex-col items-center leading-tight gap-0.5">
                                  {row.pairs.map((pr, pIdx) =>
                                    pr.inTime ? (
                                      <span key={`${row.id}_rep_in_${pIdx}`} className="font-bold text-slate-900 dark:text-white">
                                        {pr.inTime}
                                      </span>
                                    ) : (
                                      <span key={`${row.id}_rep_in_${pIdx}`} className="text-slate-400 dark:text-slate-500 font-normal font-mono">
                                        --:--
                                      </span>
                                    )
                                  )}
                                </div>
                              ) : row.timeIn ? (
                                <span className="font-bold text-slate-900 dark:text-white">{row.timeIn}</span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500 font-normal font-mono">--:--</span>
                              )}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.pairs && row.pairs.length > 1 ? (
                                <div className="inline-flex flex-col items-center leading-tight gap-0.5">
                                  {row.pairs.map((pr, pIdx) =>
                                    pr.outTime ? (
                                      <span key={`${row.id}_rep_out_${pIdx}`} className="font-bold text-slate-900 dark:text-white">
                                        {pr.outTime}
                                      </span>
                                    ) : (
                                      <span key={`${row.id}_rep_out_${pIdx}`} className="text-slate-400 dark:text-slate-500 font-normal font-mono">
                                        --:--
                                      </span>
                                    )
                                  )}
                                </div>
                              ) : row.timeOut ? (
                                <span className="font-bold text-slate-900 dark:text-white">{row.timeOut}</span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500 font-normal font-mono">--:--</span>
                              )}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.ovtHours > 0 ? <span className="text-slate-900 dark:text-white font-bold">+{row.ovtHours}</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.lateMinutes > 0 ? <span className="text-amber-700 dark:text-amber-400 font-semibold">{row.lateMinutes}p</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.earlyMinutes > 0 ? <span className="text-amber-700 dark:text-amber-400 font-semibold">{row.earlyMinutes}p</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono font-medium" title={row.workMinutes > 0 ? `${row.workMinutes} phút làm việc` : ""}>
                              {row.workHours > 0 ? `${row.workHours}h` : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono font-bold">
                              {row.workDay > 0 ? (
                                <span className={row.workDay > 1 ? "text-slate-900 dark:text-white font-black" : "text-slate-900 dark:text-white"}>
                                  {row.workDay}
                                </span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500">-</span>
                              )}
                            </td>
                            {/* CỘT TÌNH TRẠNG */}
                            <td className="py-1.5 px-2 text-left whitespace-nowrap overflow-hidden">
                              <div className="flex items-center gap-1.5">
                                {renderAttendanceNoteBadge(row.note, row.date)}
                              </div>
                            </td>
                            {/* CỘT BÁO LỖI GIỜ CA & QUẢN LÝ XỬ LÝ (SỬA ĐỔI / NHẮC NHỞ) */}
                            <td className="py-1 px-1.5 text-center whitespace-nowrap overflow-hidden">
                              {row.hasShiftError ? (
                                <div className="flex items-center justify-center gap-1 flex-nowrap">
                                  {/* Nhãn lỗi hoặc đã sửa */}
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 max-w-[210px] truncate ${
                                      row.isResolvedByManager
                                        ? "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                                        : row.mismatchError?.severity === "error"
                                        ? "bg-rose-50 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900"
                                        : "bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900"
                                    }`}
                                    title={
                                      (row.note && row.note !== "-" ? `${row.note} • ` : "") +
                                      (row.mismatchError?.message || "") +
                                      (row.isResolvedByManager ? ` (Quản lý ${row.managerNote ? `đã ghi chú: ${row.managerNote}` : "đã sửa đổi"})` : "")
                                    }
                                  >
                                    <WarningCircle size={10} weight="fill" className="shrink-0 text-slate-500 dark:text-slate-400" />
                                    <span className="truncate">
                                      {(() => {
                                        if (row.isResolvedByManager) return "Đã sửa ca";
                                        const mErr = row.mismatchError;
                                        if (mErr?.type === "wrong_shift") {
                                          return mErr.actualShiftCode
                                            ? `Sai ca [→ ${mErr.actualShiftCode}]`
                                            : `Ngoài giờ ca [${row.shiftCode}]`;
                                        }
                                        if (mErr?.type === "unscheduled_work") {
                                          return "Chấm ngày nghỉ";
                                        }
                                        const errParts: string[] = [];
                                        if (mErr?.type === "missing_punch") {
                                          if (row.khongCC && (row.khongCC.startsWith("Quên vào lúc") || row.khongCC.startsWith("Quên ra lúc") || row.khongCC.startsWith("Chưa ra lúc"))) {
                                            errParts.push(row.khongCC);
                                          } else if (mErr.title === "Quên quẹt ra") {
                                            errParts.push("Quên quẹt ra");
                                          } else if (mErr.title === "Quên quẹt vào") {
                                            errParts.push("Quên quẹt vào");
                                          } else if (mErr.title) {
                                            errParts.push(mErr.title);
                                          }
                                        }
                                        if (row.lateMinutes > 0) errParts.push(`Muộn ${row.lateMinutes}p`);
                                        if (row.earlyMinutes > 0) errParts.push(`Sớm ${row.earlyMinutes}p`);
                                        if (errParts.length > 0) return errParts.join(", ");
                                        return mErr?.title || "Lỗi ca";
                                      })()}
                                    </span>
                                  </span>

                                  {/* Nút Nhắc nhở */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenRemindModal(row);
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0 transition-colors cursor-pointer shadow-2xs ${
                                      row.isReminded
                                        ? "bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600"
                                        : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700"
                                    }`}
                                    title={row.isReminded ? `Đã nhắc nhở lúc: ${row.remindedAt}` : "Gửi thông báo nhắc nhở đến nhân viên"}
                                  >
                                    <Bell size={11} weight={row.isReminded ? "fill" : "regular"} />
                                    <span className="hidden xl:inline">{row.isReminded ? "Đã nhắc" : "Nhắc"}</span>
                                  </button>

                                  {/* Nút Sửa đổi ca / giờ */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenEditShiftModal(row);
                                    }}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-colors cursor-pointer shadow-2xs"
                                    title="Quản lý sửa đổi ca hoặc giờ vào ra để tính lại công chuẩn xác"
                                  >
                                    <PencilSimple size={11} />
                                    <span className="hidden xl:inline">Sửa</span>
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600 font-mono text-xs select-none" title="Không phát sinh lỗi ca làm việc">
                                  -
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}

                  {/* CÁC DÒNG LƯỚI TRỐNG XEN KẼ PHÍA DƯỚI (CHUẨN GIAO DIỆN BẢNG TÍNH ERP) */}
                  <tbody>
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <tr key={`empty-${idx}`} className="even:bg-white odd:bg-slate-50/50 dark:even:bg-slate-900 dark:odd:bg-slate-850/50 border-b border-slate-100 dark:border-slate-800 divide-x divide-slate-100 dark:divide-slate-800 text-[11px] h-6 select-none">
                        <td className="py-1 px-1 bg-slate-100/70 dark:bg-slate-800/80"></td>
                        <td className="py-1 px-1"></td>
                        {!singleSelectedEmployee && (
                          <>
                            <td className="py-1 px-1.5"></td>
                            <td className="py-1 px-2"></td>
                          </>
                        )}
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-1"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}

              {/* THANH TỔNG HỢP CHÂN BẢNG (TABLE FOOTER STATUS BAR) */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 select-none">
                <div className="flex items-center gap-3">
                  <span>
                    Hiển thị: <strong className="font-mono text-slate-900 dark:text-white font-bold">{reportFilterAction === "summary" ? reportEmployees.length : filteredReportRows.length}</strong> {reportFilterAction === "summary" ? "nhân sự" : "dòng"}
                    {singleSelectedEmployee ? (
                      <span className="text-blue-600 dark:text-blue-400 font-medium ml-1">
                        (Nhân viên [{singleSelectedEmployee.employee_code || "NV"}] {formatFullName(singleSelectedEmployee.full_name)})
                      </span>
                    ) : (
                      <span className="text-slate-500 ml-1">({reportEmployees.length} nhân sự)</span>
                    )}
                  </span>
                  {isCurrentPeriodLocked && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 font-bold border border-rose-300 text-[10px]">
                      <LockKey size={12} weight="fill" />
                      <span>Kỳ công {currentAttendanceMonthLabel} đã khóa (Read-only)</span>
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400 text-[10px]">
                    Dữ liệu được đối soát theo ca và giờ vào/ra thực tế
                  </span>
                </div>
              </div>
            </div>

          </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: KHAI BÁO LỊCH TRÌNH LÀM VIỆC (Chuẩn Mockup media_1791862310795.png) */}
        {/* ===================================================================== */}
        {(isAdmin || viewScope === "system") && activeTab === "khai-bao-lich-trinh" && (() => {
          // Tập hợp danh sách các mã ca để hiển thị trong ma trận phân bổ tuần:
          // NGUYÊN TẮC LIÊN KẾT & ĐỒNG BỘ DỮ LIỆU (Single Source of Truth):
          // Chỉ hiển thị các ca ĐANG THỰC SỰ TỒN TẠI trong danh mục Ca làm việc (shifts state).
          // Ca nào đã bị xóa khỏi Tab Khai báo ca TUYỆT ĐỐI KHÔNG xuất hiện tại đây!
          const validShiftCodes = new Set(
            (shifts || [])
              .filter((s) => s.code && s.code.trim() && s.category !== "LEAVE")
              .map((s) => s.code.trim().toUpperCase())
          );

          const rosterCodes = new Set<string>();
          validShiftCodes.forEach((c) => rosterCodes.add(c));

          // Đảm bảo các ca chuẩn nếu chúng đang tồn tại trong danh mục ca
          ["C1", "HC", "C2", "C3", "CD"].forEach((c) => {
            if (validShiftCodes.has(c)) {
              rosterCodes.add(c);
            }
          });

          // 4. Sắp xếp thứ tự ca: Ca sáng (C1) -> Hành chính (HC) -> Ca chiều (C2) -> Ca tối (C3) -> Ca đêm (CD) -> C4, C5, C6...
          const SHIFT_CANONICAL_ORDER: Record<string, number> = {
            C1: 1, // 07:30 - 11:30 (Sáng)
            HC: 2, // 07:30 - 17:00 (Hành chính)
            C2: 3, // 13:00 - 17:00 (Chiều)
            C3: 4, // 17:00 - 20:00 (Tối)
            CD: 5, // 22:00 - 06:00 (Đêm)
          };

          const getShiftSortPriority = (code: string): number => {
            const upper = code.trim().toUpperCase();
            if (SHIFT_CANONICAL_ORDER[upper] !== undefined) {
              return SHIFT_CANONICAL_ORDER[upper];
            }
            const matchC = upper.match(/^C(\d+)$/);
            if (matchC && matchC[1]) {
              return 10 + parseInt(matchC[1], 10);
            }
            return 50;
          };

          const candidateShifts = Array.from(rosterCodes).filter((c) => validShiftCodes.has(c)).sort((a, b) => {
            const prioA = getShiftSortPriority(a);
            const prioB = getShiftSortPriority(b);
            if (prioA !== prioB) return prioA - prioB;
            return a.localeCompare(b, undefined, { numeric: true });
          });

          return (
            <div className="flex flex-col bg-slate-50/70 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 shadow-xs font-sans text-xs space-y-4">
              {/* 1. HEADER: KHAI BÁO LỊCH TRÌNH LÀM VIỆC & CÁC NÚT HÀNH ĐỘNG */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800 flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shadow-2xs border border-slate-200/80 dark:border-slate-700/80">
                    <CalendarCheck size={20} weight="bold" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span>Khai báo Lịch trình làm việc</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        {schedules.length} lịch trình
                      </span>
                    </h3>
                  </div>
                </div>

                {/* Hàng nút hành động header: [+ Tạo lịch trình] [💾 Lưu thay đổi] */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSchedNew}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title="Tạo thêm một kịch bản lịch trình làm việc mới"
                  >
                    <Plus size={14} weight="bold" className="text-blue-600 dark:text-blue-400" />
                    <span>Tạo lịch trình</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSchedSave}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title="Lưu các thay đổi của lịch trình hiện tại"
                  >
                    <FloppyDisk size={15} weight="bold" />
                    <span>Lưu thay đổi</span>
                  </button>

                  {selectedSchedule && schedules.length > 1 && (
                    <button
                      type="button"
                      disabled={selectedSchedule.code === "LT1"}
                      onClick={() => {
                        if (selectedSchedule.code === "LT1") {
                          showToast("Lịch trình hệ thống mặc định [LT1] không thể xóa để bảo toàn tính toàn vẹn dữ liệu!", "error");
                          return;
                        }
                        setShowDeleteSchedModal(true);
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold text-xs shadow-2xs transition-all ${
                        selectedSchedule.code === "LT1"
                          ? "border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                          : "border-rose-200 dark:border-rose-900/60 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 active:scale-95 cursor-pointer"
                      }`}
                      title={
                        selectedSchedule.code === "LT1"
                          ? "Lịch trình hệ thống mặc định [LT1], không thể xóa để bảo toàn tính toàn vẹn dữ liệu"
                          : `Xóa lịch trình [${selectedSchedule.code}]`
                      }
                    >
                      <Trash size={14} weight="bold" />
                      <span>Xóa lịch trình</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 2. DANH SÁCH LỊCH TRÌNH: CÁC CARD LỊCH TRÌNH NẰM NGANG */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  <div className="flex items-center gap-1.5">
                    <span className="w-1.5 h-3 bg-amber-500 rounded-full inline-block"></span>
                    <span>DANH SÁCH LỊCH TRÌNH:</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {schedules.map((sch) => {
                    const isSelected = sch.id === selectedSchedule?.id;
                    const hasSun = (sch.shifts || []).some((r) => r.sun && r.sun !== "OFF");
                    const hasSat = (sch.shifts || []).some((r) => r.sat && r.sat !== "OFF");
                    let scheduleDaysText = "T2 ➔ T6 (Nghỉ T7, CN)";
                    if (hasSun && hasSat) {
                      scheduleDaysText = "T2 ➔ CN (Áp dụng 7 ngày)";
                    } else if (hasSat && !hasSun) {
                      scheduleDaysText = "T2 ➔ T7 (Nghỉ Chủ Nhật)";
                    } else if (!hasSat && !hasSun) {
                      scheduleDaysText = "T2 ➔ T6 (Nghỉ T7, Chủ Nhật)";
                    }

                    // Đếm chính xác số lượng ca duy nhất đang thực tế áp dụng trong tuần
                    const activeShiftCodes = new Set<string>();
                    (sch.shifts || []).forEach((r) => {
                      (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).forEach((d) => {
                        const val = r[d];
                        if (val && val.trim() && val.trim() !== "OFF" && val.trim() !== "CN") {
                          activeShiftCodes.add(val.trim());
                        }
                      });
                    });
                    const activeShiftCount = activeShiftCodes.size;

                    return (
                      <div
                        key={sch.id}
                        onClick={() => setSelectedScheduleId(sch.id)}
                        className={`p-3 rounded-xl border transition-all cursor-pointer select-none relative flex flex-col justify-between gap-2 shadow-2xs ${
                          isSelected
                            ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-500 dark:border-amber-500 ring-2 ring-amber-400/30 dark:ring-amber-500/20 shadow-xs"
                            : "bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 hover:border-amber-300 dark:hover:border-amber-700/60 hover:bg-slate-50/80 dark:hover:bg-slate-800"
                        }`}
                      >
                        {/* Hàng 1: Mã & Tên lịch trình kèm badge số ca thực tế */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`font-mono font-bold text-xs ${
                                isSelected
                                  ? "text-amber-900 dark:text-amber-200"
                                  : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {sch.code}:
                            </span>
                            <span
                              className={`font-semibold text-xs truncate ${
                                isSelected
                                  ? "text-amber-950 dark:text-white"
                                  : "text-slate-800 dark:text-slate-200"
                              }`}
                            >
                              {cleanScheduleDisplayName(sch.name)}
                            </span>
                          </div>
                          {activeShiftCount > 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono shrink-0">
                              {activeShiftCount} ca
                            </span>
                          )}
                        </div>

                        {/* Hàng 2: Tóm tắt lịch tuần & Ngày nghỉ */}
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                          <span className="truncate">
                            Lịch tuần:{" "}
                            <strong className="font-medium text-slate-700 dark:text-slate-300">
                              {scheduleDaysText}
                            </strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3. CẤU HÌNH: LỊCH TRÌNH ĐANG CHỌN */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 sm:p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-3.5 bg-amber-500 rounded-full inline-block"></span>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800 dark:text-slate-200">
                      CẤU HÌNH: {schedFormName || selectedSchedule?.name || "LỊCH TRÌNH"}
                    </h4>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      [{schedFormCode}]
                    </span>
                  </div>
                </div>

                {/* Hàng các ô nhập liệu: Mã, Tên, Cơ chế quét */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                  {/* Mã: [ LT1 ] */}
                  <div className="md:col-span-3 lg:col-span-2 flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                      Mã:
                    </label>
                    <input
                      type="text"
                      value={schedFormCode}
                      onChange={(e) => {
                        const val = e.target.value.replace(/\s+/g, "").toUpperCase();
                        setSchedFormCode(val);
                        setSchedules((prev) =>
                          prev.map((s) => (s.id === selectedSchedule?.id ? { ...s, code: val } : s))
                        );
                      }}
                      className="w-full h-8 px-2.5 text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      placeholder="VD: LT1"
                    />
                  </div>

                  {/* Tên: [ Lịch trình 1 (Tự động nhận diện ca) ] */}
                  <div className="md:col-span-5 lg:col-span-5 flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                      Tên:
                    </label>
                    <input
                      type="text"
                      value={schedFormName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchedFormName(val);
                        setSchedules((prev) =>
                          prev.map((s) => (s.id === selectedSchedule?.id ? { ...s, name: val } : s))
                        );
                      }}
                      className="w-full h-8 px-2.5 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                      placeholder="VD: Lịch trình 1 (Tự động nhận diện ca)"
                    />
                  </div>

                  {/* Cơ chế quét: [ Tự động nhận diện theo giờ quẹt (Hỗ trợ qua đêm) ▼ ] */}
                  <div className="md:col-span-4 lg:col-span-5 flex items-center gap-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0">
                      Cơ chế quét:
                    </label>
                    <select
                      value={schedFormInOutMode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSchedFormInOutMode(val);
                        setSchedules((prev) =>
                          prev.map((s) => (s.id === selectedSchedule?.id ? { ...s, inOutMode: val } : s))
                        );
                      }}
                      className="w-full h-8 px-2.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer"
                    >
                      <option value="Chọn giờ tự động - Đi qua đêm">
                        Tự động nhận diện theo giờ quẹt (Hỗ trợ qua đêm)
                      </option>
                      <option value="Theo giờ quy định ca">Theo giờ quy định ca</option>
                      <option value="Vào đầu - Ra cuối">Vào đầu - Ra cuối</option>
                      <option value="Theo ca cố định">Theo ca cố định</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 4. PHÂN BỔ CA THEO TUẦN */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 sm:p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-3.5 bg-blue-600 rounded-full inline-block"></span>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800 dark:text-slate-200">
                      Phân bổ ca theo tuần (Thứ 2 ➔ Chủ Nhật)
                    </h4>
                  </div>
                </div>

                {/* Lưới 7 Cột: Thứ 2 đến Chủ Nhật */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5 sm:gap-3">
                  {DAYS_OF_WEEK.map((day) => {
                    const activeCount = candidateShifts.filter((c) =>
                      (selectedSchedule?.shifts || []).some((r) => r[day.key] === c)
                    ).length;

                    return (
                      <div
                        key={`col-${day.key}`}
                        className="bg-slate-50/70 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700/80 p-2.5 sm:p-3 flex flex-col justify-between gap-2.5 shadow-2xs min-w-0"
                      >
                        <div className="space-y-2">
                          {/* Header cột ngày */}
                          <div className={`${day.headerBg} p-2 rounded-lg border ${day.headerBorder} flex items-center justify-between`}>
                            <span className={`font-bold text-xs ${day.headerText}`}>
                              {day.label}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                activeCount > 0
                                  ? `${day.badgeBg} ${day.badgeText}`
                                  : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              {activeCount > 0 ? `${activeCount} ca` : "Nghỉ"}
                            </span>
                          </div>

                          {/* Danh sách các ca trong ngày này */}
                          <div className="space-y-1.5 min-h-[140px]">
                            {candidateShifts.map((code) => {
                              const sInfo =
                                shifts.find((s) => s.code === code) ||
                                workShifts.find((s) => s.code === code) ||
                                DEFAULT_SHIFTS.find((s) => s.code === code);
                              const isDayActive = (selectedSchedule?.shifts || []).some(
                                (r) => r[day.key] === code
                              );
                              const startH = sInfo?.firstHalfStart?.slice(0, 5);
                              const endH = sInfo?.secondHalfEnd?.slice(0, 5);
                              const timeRange =
                                startH && endH
                                  ? `${startH} - ${endH}`
                                  : "";
                              const shiftDisplayName = sInfo?.name || code;

                              return (
                                <div
                                  key={`${day.key}-${code}`}
                                  className={`group p-2 rounded-lg border transition-all flex items-center justify-between gap-1.5 shadow-2xs ${
                                    isDayActive
                                      ? `bg-white dark:bg-slate-800 ${day.borderActive} text-slate-900 dark:text-slate-100 ${day.ringActive}`
                                      : "bg-slate-100/60 dark:bg-slate-850/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-60 hover:opacity-100"
                                  }`}
                                >
                                  <label className="flex items-center gap-2 cursor-pointer select-none min-w-0 flex-1">
                                    <input
                                      type="checkbox"
                                      checked={isDayActive}
                                      onChange={() => handleToggleDayShift(day.key, code)}
                                      className={`size-4 rounded border-slate-300 dark:border-slate-600 cursor-pointer shrink-0 ${day.checkboxAccent}`}
                                    />
                                    <div className="min-w-0 flex-1 leading-snug">
                                      <div className="flex items-center gap-1">
                                        <strong className={`font-mono text-xs shrink-0 ${day.textCode}`}>
                                          {code}
                                        </strong>
                                        <span className="font-semibold text-xs truncate text-slate-800 dark:text-slate-200">
                                          ({shiftDisplayName})
                                        </span>
                                      </div>
                                      {timeRange && (
                                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                                          {timeRange}
                                        </div>
                                      )}
                                    </div>
                                  </label>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveShiftFromSchedule(code)}
                                    className="opacity-0 group-hover:opacity-100 hover:opacity-100 text-slate-300 hover:text-rose-500 p-0.5 rounded transition-all cursor-pointer shrink-0"
                                    title={`Gỡ ca ${code} khỏi lịch trình`}
                                  >
                                    <X size={12} weight="bold" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ===================================================================== */}
        {/* TAB 5: SẮP XẾP LỊCH TRÌNH CHO NHÂN VIÊN                              */}
        {/* ===================================================================== */}
        {isAdmin && activeTab === "sap-xep-lich-trinh" && (() => {
          // Helper tóm tắt khung giờ làm việc của từng lịch trình (Kèm chỉ dẫn rõ ràng ca ngày Chủ Nhật)
          const getScheduleSummary = (sched: ErpSchedule | undefined): string => {
            if (!sched) return "";
            const shiftRows = sched.shifts || [];
            const sunShifts = Array.from(new Set(shiftRows.map((r) => r.sun).filter((s) => s && s.trim() && s !== "OFF")));
            const sunText = sunShifts.length > 0 ? `CN: Ca ${sunShifts.join(",")}` : "CN Nghỉ";

            if (sched.code === "CD-HC" || sched.mondayShift === "HC") {
              return `08:00 - 17:00 • ${sunText}`;
            }
            if (sched.code === "CD-C1" || sched.mondayShift === "C1") {
              return `06:00 - 14:00 • ${sunText}`;
            }
            if (sched.code === "CD-C2" || sched.mondayShift === "C2") {
              return `14:00 - 22:00 • ${sunText}`;
            }
            if (sched.code === "CD-C3" || sched.mondayShift === "C3") {
              return `22:00 - 06:00 • ${sunText}`;
            }
            if (sched.code === "LT1" || sched.inOutMode?.toLowerCase().includes("tự động")) {
              return `08:00 - 17:00 • ${sunText}`;
            }
            return `${sched.inOutMode || "Theo ca quy định"} • ${sunText}`;
          };

          // Helper kiểm tra định mức giờ làm việc theo Bộ luật Lao động 2019 (tối đa 48h/tuần)
          const getScheduleLaborCompliance = (sched: ErpSchedule | undefined): { standardHours: number; isCompliant: boolean; note: string } => {
            if (!sched) return { standardHours: 0, isCompliant: true, note: "" };
            if (sched.code === "CD-HC" || sched.mondayShift === "HC") {
              return { standardHours: 48, isCompliant: true, note: "48h/tuần (Đạt chuẩn trần BLLĐ)" };
            }
            if (sched.code === "CD-C1" || sched.mondayShift === "C1" || sched.code === "CD-C2" || sched.mondayShift === "C2") {
              return { standardHours: 48, isCompliant: true, note: "48h/tuần (Chuẩn ca kíp BLLĐ)" };
            }
            if (sched.code === "CD-C3" || sched.mondayShift === "C3") {
              return { standardHours: 48, isCompliant: true, note: "Ca đêm (Phụ cấp 30% lương theo Điều 98 BLLĐ)" };
            }
            return { standardHours: 44, isCompliant: true, note: "44h/tuần (Chuẩn khuyến khích BLLĐ)" };
          };

          // Kiểm tra tính duy nhất của Mã nhân viên (Data Integrity Check)
          const codeFrequencyMap = new Map<string, number>();
          validEmployees.forEach((emp) => {
            const code = (emp.employee_code || "").trim().toUpperCase();
            if (code) {
              codeFrequencyMap.set(code, (codeFrequencyMap.get(code) || 0) + 1);
            }
          });
          const hasAnyDuplicateCode = Array.from(codeFrequencyMap.values()).some((count) => count > 1);

          // Đồng bộ danh sách phân công với danh sách nhân sự thực tế
          const synchronizedAssignments = validEmployees.map((emp) => {
            const existing = assignments.find((a) => a.employeeId === emp.id || a.employeeCode === emp.employee_code);
            const sched = schedules.find((s) => s.id === existing?.scheduleId) || schedules[0];
            return {
              employeeId: emp.id,
              employeeCode: emp.employee_code || "NV",
              employeeName: emp.full_name,
              position: emp.position || (emp.employee_code?.startsWith("TP") ? "Trưởng Phòng" : "Nhân Viên"),
              department: emp.department || "Phòng Kỹ Thuật",
              scheduleId: existing?.scheduleId || sched?.id || "sched-lt1",
              scheduleName: sched?.name || existing?.scheduleName || "Lịch trình 1",
              effectiveDate: existing?.effectiveDate || "2026-10-01",
            };
          });

          // Lọc danh sách: Cây nhân sự bên trái đóng vai trò bộ lọc trực tiếp
          // Chọn nhân viên -> chỉ hiện 1 NV; Chọn phòng ban -> hiện các NV trong phòng; Chọn tất cả -> hiện toàn bộ công ty
          const filteredAssignments = synchronizedAssignments.filter((a) => {
            if (treeSelectedEmpId) {
              if (a.employeeId !== treeSelectedEmpId && a.employeeCode !== treeSelectedEmpId) return false;
            } else if (treeSelectedDept) {
              if ((a.department || "").trim().toLowerCase() !== treeSelectedDept.trim().toLowerCase()) return false;
            }

            if (assignTableSearch.trim()) {
              const q = assignTableSearch.trim().toLowerCase();
              return (
                a.employeeName.toLowerCase().includes(q) ||
                a.employeeCode.toLowerCase().includes(q) ||
                a.department.toLowerCase().includes(q) ||
                a.position.toLowerCase().includes(q) ||
                a.scheduleName.toLowerCase().includes(q)
              );
            }
            return true;
          });

          const isAllFilteredSelected =
            filteredAssignments.length > 0 &&
            filteredAssignments.every((a) => selectedAssignEmpIds.includes(a.employeeId));

          const totalEmployees = synchronizedAssignments.length;
          const totalFiltered = filteredAssignments.length;
          const totalPages = Math.max(1, Math.ceil(totalFiltered / assignPageSize));
          const paginatedAssignments = filteredAssignments.slice(
            (assignPage - 1) * assignPageSize,
            assignPage * assignPageSize
          );

          const assignedCount = filteredAssignments.filter(
            (a) => a.scheduleId && schedules.some((s) => s.id === a.scheduleId)
          ).length;
          const unassignedCount = totalFiltered - assignedCount;

          const handleToggleSelectAll = () => {
            if (isAllFilteredSelected) {
              const filteredIds = new Set(filteredAssignments.map((a) => a.employeeId));
              setSelectedAssignEmpIds((prev) => prev.filter((id) => !filteredIds.has(id)));
            } else {
              const allFilteredIds = filteredAssignments.map((a) => a.employeeId);
              setSelectedAssignEmpIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
            }
          };

          const handleToggleRow = (empId: string) => {
            setSelectedAssignEmpIds((prev) =>
              prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
            );
          };

          const handleBulkAssign = () => {
            const targetSched = schedules.find((s) => s.id === bulkScheduleId) || schedules[0];
            if (!targetSched) {
              showToast("Vui lòng chọn lịch trình!", "error");
              return;
            }

            let targetEmpIds: string[] = [];
            let scopeLabel = "";

            if (selectedAssignEmpIds.length > 0) {
              targetEmpIds = selectedAssignEmpIds;
              scopeLabel = `${selectedAssignEmpIds.length} nhân viên đã tích chọn`;
            } else if (treeSelectedEmpId) {
              targetEmpIds = [treeSelectedEmpId];
              const emp = validEmployees.find((e) => e.id === treeSelectedEmpId);
              scopeLabel = `nhân viên [${emp?.employee_code || "NV"}] ${emp?.full_name || treeSelectedEmpId}`;
            } else if (treeSelectedDept) {
              targetEmpIds = validEmployees
                .filter((e) => (e.department || "").trim().toLowerCase() === treeSelectedDept.trim().toLowerCase())
                .map((e) => e.id);
              scopeLabel = `cả phòng "${treeSelectedDept}" (${targetEmpIds.length} nhân viên)`;
            } else {
              targetEmpIds = filteredAssignments.map((a) => a.employeeId);
              scopeLabel = `tất cả ${targetEmpIds.length} nhân sự`;
            }

            if (targetEmpIds.length === 0) {
              showToast("Không tìm thấy nhân viên nào để gán lịch trình!", "error");
              return;
            }

            const nextAssignments = synchronizedAssignments.map((item) => {
              if (targetEmpIds.includes(item.employeeId) || targetEmpIds.includes(item.employeeCode)) {
                return {
                  ...item,
                  scheduleId: targetSched.id,
                  scheduleName: targetSched.name,
                  effectiveDate: bulkEffectiveDate || item.effectiveDate || "2026-10-01",
                };
              }
              return item;
            });

            setAssignments(nextAssignments);
            assignmentsRef.current = nextAssignments;
            try {
              localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
            } catch {}
            setSelectedAssignEmpIds([]);
            const bulkDateFormatted = bulkEffectiveDate.split("-").reverse().join("/");
            const schedName = targetSched.name;
            void persistShiftConfigToServer({ assignments: nextAssignments }).then((ok) => {
              if (ok) {
                showToast(`Đã gán lịch trình [${schedName}] áp dụng từ ${bulkDateFormatted} cho ${scopeLabel} thành công!`);
              } else if (onRefreshData) {
                onRefreshData();
              }
            });
          };


          const handleExportScheduleExcel = () => {
            try {
              const headers = [
                "STT",
                "Mã Nhân Viên",
                "Họ và Tên",
                "Chức Vụ",
                "Phòng Ban",
                "Lịch Trình Đang Áp Dụng",
                "Khung Giờ Ca",
                "Định Mức Giờ (BLLĐ)",
                "Ngày Bắt Đầu Áp Dụng",
                "Trạng Thái"
              ];
              const rows = filteredAssignments.map((as, idx) => {
                const sched = schedules.find((s) => s.id === as.scheduleId);
                const summary = getScheduleSummary(sched);
                const comp = getScheduleLaborCompliance(sched);
                return [
                  idx + 1,
                  as.employeeCode,
                  as.employeeName,
                  as.position,
                  as.department,
                  as.scheduleName,
                  summary,
                  comp.note,
                  (as.effectiveDate || "2026-10-01").split("-").reverse().join("/"),
                  sched ? "Đang áp dụng" : "Chưa xếp lịch"
                ];
              });

              const csvContent =
                "\uFEFF" +
                [headers.join(","), ...rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))].join("\r\n");

              const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
              const url = URL.createObjectURL(blob);
              const link = document.createElement("a");
              const deptSlug = (treeSelectedDept || "Toan_Cong_Ty").replace(/[^a-zA-Z0-9]/g, "_");
              link.setAttribute("href", url);
              link.setAttribute("download", `Bang_Phan_Cong_Lich_Trinh_${deptSlug}_${new Date().toISOString().slice(0, 10)}.csv`);
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);
              URL.revokeObjectURL(url);
              showToast("Đã xuất tệp Excel Phân công Lịch trình làm việc thành công!");
            } catch (err) {
              showToast("Lỗi xuất tệp Excel: " + String(err), "error");
            }
          };

          const handleIndividualChange = (empId: string, schedId: string) => {
            const targetSched = schedules.find((s) => s.id === schedId);
            const nextAssignments = synchronizedAssignments.map((item) => {
              if (item.employeeId === empId) {
                return {
                  ...item,
                  scheduleId: schedId,
                  scheduleName: targetSched?.name || item.scheduleName,
                };
              }
              return item;
            });

            setAssignments(nextAssignments);
            assignmentsRef.current = nextAssignments;
            try {
              localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
            } catch {}
            const emp = validEmployees.find((e) => e.id === empId);
            const assignedSchedName = targetSched?.name || schedId;
            void persistShiftConfigToServer({ assignments: nextAssignments }).then((ok) => {
              if (ok) {
                showToast(`Đã gán [${assignedSchedName}] cho ${emp?.full_name || "nhân viên"}!`);
              } else if (onRefreshData) {
                onRefreshData();
              }
            });
          };

          const handleDateChange = (empId: string, newDate: string) => {
            const nextAssignments = synchronizedAssignments.map((item) => {
              if (item.employeeId === empId) {
                return {
                  ...item,
                  effectiveDate: newDate,
                };
              }
              return item;
            });

            setAssignments(nextAssignments);
            assignmentsRef.current = nextAssignments;
            try {
              localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
            } catch {}
            const emp = validEmployees.find((e) => e.id === empId);
            const formattedEffDate = newDate.split("-").reverse().join("/");
            void persistShiftConfigToServer({ assignments: nextAssignments }).then((ok) => {
              if (ok) {
                showToast(`Đã cập nhật ngày áp dụng cho ${emp?.full_name || "nhân viên"}: ${formattedEffDate}`);
              } else if (onRefreshData) {
                onRefreshData();
              }
            });
          };

          return (
            <div className="space-y-3.5">
              {/* Bố cục 2 cột: Cây nhân sự bên trái + Bảng sắp xếp lịch trình bên phải */}
              <div className="flex flex-col xl:flex-row gap-4 items-stretch">
                
                {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) */}
                <div className={`${isTreeCollapsed ? "w-12" : "w-full xl:w-72 2xl:w-80"} shrink-0 flex flex-col transition-all duration-200`}>
                  <AttendanceEmployeeTree
                    employees={validEmployees}
                    departments={apiDepartments}
                    selectedEmployeeId={treeSelectedEmpId}
                    selectedDept={treeSelectedDept}
                    onSelectEmployee={(emp) => {
                      handleSelectTreeEmployee(emp);
                    }}
                    onSelectDepartment={(deptName) => {
                      handleSelectTreeDepartment(deptName);
                    }}
                    onSelectAll={() => {
                      handleSelectAllTree();
                    }}
                    onRefresh={onRefreshData}
                    isRefreshing={actionLoading}
                    title="Cơ Cấu Phòng Ban"
                    isAdmin={isAdmin}
                    className="h-full"
                    isCollapsible={true}
                    isCollapsed={isTreeCollapsed}
                    onToggleCollapse={() => setIsTreeCollapsed(!isTreeCollapsed)}
                  />
                </div>

                {/* CỘT PHẢI: BẢNG SẮP XẾP LỊCH TRÌNH & THANH CÔNG CỤ GÁN NHANH */}
                <div className="flex-1 min-w-0 space-y-3.5 w-full flex flex-col justify-between">
                  
                  {/* 1. Header Card với chỉ báo Auto-save */}
                  <div className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <CalendarCheck size={18} weight="duotone" className="text-slate-700 dark:text-slate-300" />
                          <span>Sắp Xếp &amp; Phân Công Lịch Trình Làm Việc</span>
                        </h3>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          <CheckCircle size={11} weight="fill" className="text-slate-500 dark:text-slate-400" />
                          <span>Tự động lưu thời gian thực</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleExportScheduleExcel}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-2xs active:scale-95 transition-all cursor-pointer"
                        title="Xuất danh sách phân công lịch trình ra file Excel / CSV"
                      >
                        <FileArrowDown size={14} weight="bold" />
                        <span>Xuất Excel</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowPrintScheduleModal(true)}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl shadow-2xs active:scale-95 transition-all cursor-pointer"
                        title="In Bảng phân công ca làm việc niêm yết tại văn phòng / phân xưởng"
                      >
                        <Printer size={14} weight="bold" />
                        <span>In Bảng Phân Ca</span>
                      </button>
                    </div>
                  </div>

                  {/* Cảnh báo toàn vẹn dữ liệu nếu có mã trùng lặp */}
                  {hasAnyDuplicateCode && (
                    <div className="p-3 rounded-xl border border-rose-200/90 bg-rose-50/70 dark:bg-rose-950/30 dark:border-rose-900/50 text-rose-800 dark:text-rose-300 text-xs flex items-center justify-between gap-2 shadow-2xs animate-in fade-in">
                      <div className="flex items-center gap-2">
                        <WarningCircle size={16} weight="fill" className="text-rose-600 shrink-0" />
                        <span>
                          <strong>Cảnh báo Toàn vẹn Dữ liệu:</strong> Phát hiện có mã nhân viên bị trùng lặp trong hệ thống (hiển thị nhãn đỏ TRÙNG MÃ bên dưới). Vui lòng chuẩn hóa mã định danh để tránh sai lệch máy chấm công và thuế TNCN!
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 2. Thanh công cụ GÁN LỊCH TRÌNH NHANH (Quick Bulk Assign Toolbar) */}
                  <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/60 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <CalendarPlus size={16} weight="duotone" className="text-slate-600 dark:text-slate-400" />
                        <span>Gán lịch trình nhanh:</span>
                      </div>

                      <select
                        value={bulkScheduleId}
                        onChange={(e) => setBulkScheduleId(e.target.value)}
                        className="text-xs font-medium px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer max-w-xs sm:max-w-md truncate"
                      >
                        {schedules.map((sch) => (
                          <option key={sch.id} value={sch.id}>
                            [{sch.code}] {cleanScheduleDisplayName(sch.name)}
                          </option>
                        ))}
                      </select>

                      {/* Ô chọn ngày bắt đầu áp dụng cho đợt gán hàng loạt */}
                      <div className="flex items-center gap-1.5 text-xs bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs">
                        <span className="text-slate-500 dark:text-slate-400 font-medium whitespace-nowrap">Áp dụng từ:</span>
                        <input
                          type="date"
                          value={bulkEffectiveDate}
                          onChange={(e) => setBulkEffectiveDate(e.target.value)}
                          className="text-xs font-mono font-medium bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                          title="Chọn ngày bắt đầu áp dụng lịch trình mới cho đợt gán này"
                        />
                      </div>

                      {/* Nút Gán Lịch Trình - Enterprise Dark Solid Button */}
                      <button
                        type="button"
                        onClick={handleBulkAssign}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 active:scale-95 text-white dark:text-slate-900 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer border border-slate-900 dark:border-white"
                      >
                        <CheckCircle size={14} weight="bold" className="shrink-0" />
                        <span>
                          {selectedAssignEmpIds.length > 0
                            ? `Gán cho ${selectedAssignEmpIds.length} NV đã chọn`
                            : treeSelectedEmp
                            ? `Gán cho [${treeSelectedEmp.employee_code || "NV"}] ${formatFullName(treeSelectedEmp.full_name)}`
                            : treeSelectedDept
                            ? `Gán cho cả ${treeSelectedDept} (${filteredAssignments.length} NV)`
                            : `Gán cho tất cả ${filteredAssignments.length} NV`}
                        </span>
                      </button>

                      {/* Nút bỏ chọn nếu đang tick chọn */}
                      {selectedAssignEmpIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedAssignEmpIds([])}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 hover:text-rose-800 dark:text-rose-400 hover:underline cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                          <span>Bỏ chọn ({selectedAssignEmpIds.length})</span>
                        </button>
                      )}
                    </div>

                    <div className="relative min-w-[220px]">
                      <MagnifyingGlass size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Tìm theo Tên, Mã NV, Chức vụ..."
                        value={assignTableSearch}
                        onChange={(e) => setAssignTableSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* 3. BẢNG DANH SÁCH PHÂN CÔNG LỊCH TRÌNH */}
                  <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
                    <div className="overflow-x-auto min-h-[380px] max-h-[580px] 2xl:max-h-[740px] 3xl:max-h-[860px] overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-10 backdrop-blur-xs">
                          <tr>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-10">
                              <input
                                type="checkbox"
                                checked={isAllFilteredSelected}
                                onChange={handleToggleSelectAll}
                                className="size-3.5 accent-slate-900 dark:accent-white rounded cursor-pointer"
                                title="Chọn tất cả nhân viên trong bảng"
                              />
                            </th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-12">STT</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Chức Vụ</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Lịch Trình Đang Áp Dụng</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center min-w-[150px]">
                              <span>Ngày Bắt Đầu Áp Dụng</span>
                            </th>
                            <th className="py-2.5 px-3 whitespace-nowrap text-center">Trạng Thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                          {filteredAssignments.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="py-12 text-center text-slate-400">
                                <UsersThree size={32} weight="duotone" className="mx-auto mb-2 opacity-50 text-slate-400" />
                                <span>Không tìm thấy nhân viên nào phù hợp với bộ lọc hiện tại.</span>
                              </td>
                            </tr>
                          ) : (
                            paginatedAssignments.map((as, idx) => {
                              const isChecked = selectedAssignEmpIds.includes(as.employeeId);
                              const isTreeTarget = treeSelectedEmpId === as.employeeId || (treeSelectedEmp?.employee_code && as.employeeCode === treeSelectedEmp.employee_code);
                              const isAssigned = !!as.scheduleId && schedules.some((s) => s.id === as.scheduleId);
                              const rowIndex = (assignPage - 1) * assignPageSize + idx + 1;
                              const isDuplicateCode = (codeFrequencyMap.get((as.employeeCode || "").trim().toUpperCase()) || 0) > 1;

                              return (
                                <tr
                                  key={as.employeeId}
                                  className={`transition-colors ${
                                    isTreeTarget
                                      ? "bg-slate-100/90 dark:bg-slate-800/80 border-l-2 border-l-slate-900 dark:border-l-white"
                                      : isChecked
                                      ? "bg-slate-50/90 dark:bg-slate-800/40"
                                      : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                                  }`}
                                >
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => handleToggleRow(as.employeeId)}
                                      className="size-3.5 accent-slate-900 dark:accent-white rounded cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400 tabular-nums">
                                    {rowIndex}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold whitespace-nowrap tabular-nums">
                                    <div className="flex items-center gap-1.5">
                                      <span className={isDuplicateCode ? "text-rose-600 dark:text-rose-400" : "text-slate-900 dark:text-white"}>
                                        {as.employeeCode}
                                      </span>
                                      {isDuplicateCode && (
                                        <span
                                          title="Cảnh báo: Mã nhân viên này bị trùng lặp trong hệ thống! Vui lòng chuẩn hóa lại mã."
                                          className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-rose-600 text-white animate-pulse"
                                        >
                                          TRÙNG MÃ
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                    <div className="flex items-center gap-1.5">
                                      <span>{as.employeeName}</span>
                                      {isTreeTarget && (
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900 shadow-2xs shrink-0">
                                          Đang chọn
                                        </span>
                                      )}
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                      as.position?.toLowerCase().includes("trưởng") || as.position?.toLowerCase().includes("quản lý")
                                        ? "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                                        : "bg-slate-50 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400 border border-slate-200/60 dark:border-slate-750 font-normal"
                                    }`}>
                                      {as.position}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                    <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                                      {as.department}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                    <select
                                      value={as.scheduleId}
                                      onChange={(e) => handleIndividualChange(as.employeeId, e.target.value)}
                                      className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer text-xs"
                                    >
                                      {schedules.map((sch) => (
                                        <option key={sch.id} value={sch.id}>
                                          [{sch.code}] {cleanScheduleDisplayName(sch.name)}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap text-center">
                                    <input
                                      type="date"
                                      value={as.effectiveDate || "2026-10-01"}
                                      onChange={(e) => handleDateChange(as.employeeId, e.target.value)}
                                      className="px-2 py-1 rounded-lg text-xs font-mono font-medium bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer shadow-2xs"
                                      title="Chọn ngày bắt đầu áp dụng ca làm việc này"
                                    />
                                  </td>
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    {isAssigned ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-700 dark:text-slate-300 font-semibold">
                                        <CheckCircle size={13} weight="fill" className="text-slate-500 dark:text-slate-400" />
                                        <span>Đang áp dụng</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 dark:text-amber-400 font-semibold">
                                        <WarningCircle size={13} weight="fill" className="text-amber-500 dark:text-amber-400" />
                                        <span>Chưa xếp lịch</span>
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Footer tóm tắt & Phân trang đáy bảng */}
                    <div className="p-3 bg-slate-50/90 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs select-none">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          Hiển thị <strong className="font-bold text-slate-900 dark:text-white font-mono">{totalFiltered}</strong> / <strong className="font-bold text-slate-900 dark:text-white font-mono">{totalEmployees}</strong> nhân sự
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                          <CheckCircle size={12} weight="fill" className="text-slate-500 dark:text-slate-400" />
                          Đã phân công: <strong className="font-mono font-bold text-slate-900 dark:text-white">{assignedCount}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-amber-50/80 text-amber-800 border border-amber-200/80 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/80">
                          <WarningCircle size={12} weight="fill" className="text-amber-500" />
                          Chưa phân công: <strong className="font-mono font-bold">{unassignedCount}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                          <span>Số dòng:</span>
                          <select
                            value={assignPageSize}
                            onChange={(e) => {
                              setAssignPageSize(Number(e.target.value));
                              setAssignPage(1);
                            }}
                            className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                          >
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setAssignPage((p) => Math.max(1, p - 1))}
                            disabled={assignPage <= 1}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="Trang trước"
                          >
                            <CaretLeft size={13} weight="bold" />
                          </button>
                          <span className="px-1.5 text-slate-600 dark:text-slate-400 font-medium">
                            Trang <strong className="text-slate-900 dark:text-white font-mono">{assignPage}</strong> / <strong className="font-mono">{totalPages}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setAssignPage((p) => Math.min(totalPages, p + 1))}
                            disabled={assignPage >= totalPages}
                            className="p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            title="Trang sau"
                          >
                            <CaretRight size={13} weight="bold" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ===================================================================== */}
        {/* TAB 4: DANH MỤC LOẠI NGHỈ VẮNG & CHẾ ĐỘ CÔNG (Modern SaaS Centralized Table) */}
        {/* ===================================================================== */}
        {(isAdmin || viewScope === "system") && activeTab === "khai-bao-nghi-vang" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
              {/* Header của bảng cấu hình trung tâm */}
              <div className="bg-slate-50/80 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400 border border-slate-200/80 dark:border-slate-700/80">
                    <Suitcase size={20} weight="bold" className="text-teal-600 dark:text-teal-400" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      Danh mục Loại Nghỉ Vắng &amp; Chế Độ Công
                      <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 font-mono">
                        {absenceTypes.length} loại
                      </span>
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {/* Nút Khởi tạo (Create Action) - Viền tối giản đồng bộ */}
                  <button
                    type="button"
                    onClick={handleOpenCreateAbsModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title="Tạo thêm một loại nghỉ vắng mới"
                  >
                    <Plus size={14} weight="bold" className="text-blue-600 dark:text-blue-400" />
                    <span>Thêm loại nghỉ</span>
                  </button>

                  {/* Nút Chốt trạng thái (Save Action) - Nút chính màu xanh lá đậm đồng bộ */}
                  <button
                    type="button"
                    onClick={handleSaveAllAbsenceTypes}
                    title="Lưu toàn bộ danh mục và cấu hình loại nghỉ vắng"
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <FloppyDisk size={15} weight="bold" />
                    <span>Lưu tất cả</span>
                  </button>
                </div>
              </div>

              {/* Bảng dữ liệu trung tâm */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider select-none">
                      <th className="w-28 py-2.5 px-4 text-center border-r border-slate-200/80 dark:border-slate-800">
                        MÃ / KÝ HIỆU
                      </th>
                      <th className="py-2.5 px-4 border-r border-slate-200/80 dark:border-slate-800">
                        TÊN LOẠI NGHỈ VẮNG
                      </th>
                      <th className="w-36 py-2.5 px-4 text-center border-r border-slate-200/80 dark:border-slate-800">
                        HẠN MỨC / NĂM
                      </th>
                      <th className="w-44 py-2.5 px-4 text-center border-r border-slate-200/80 dark:border-slate-800">
                        HƯỞNG LƯƠNG DN
                      </th>
                      <th className="w-40 py-2.5 px-4 text-center border-r border-slate-200/80 dark:border-slate-800">
                        CHẾ ĐỘ BHXH
                      </th>
                      <th className="w-28 py-2.5 px-4 text-center">
                        THAO TÁC
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {absenceTypes.map((t) => {
                      const isCompanyPaid = Boolean(t.addToTotalWork);
                      const isBhxh = Boolean(t.hasSocialInsurance);

                      return (
                        <tr
                          key={t.id}
                          className="hover:bg-slate-50/80 dark:hover:bg-slate-850/50 transition-colors"
                        >
                          {/* MÃ / KÝ HIỆU */}
                          <td className="py-2.5 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center justify-center font-mono font-bold text-xs px-2.5 py-1 rounded-lg border shadow-2xs ${
                                t.color ||
                                (isCompanyPaid
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                                  : isBhxh
                                  ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800")
                              }`}
                            >
                              [ {t.code} ]
                            </span>
                          </td>

                          {/* TÊN LOẠI NGHỈ VẮNG */}
                          <td className="py-2.5 px-4 border-r border-slate-100 dark:border-slate-800/80">
                            <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                              {t.code === "P" && (t.name === "Nghỉ phép" || t.name === "Nghỉ phép năm") ? "Nghỉ phép năm" : t.name}
                            </span>
                          </td>

                          {/* HẠN MỨC / NĂM */}
                          <td className="py-2.5 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                            <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                              {t.maxDaysPerYear !== null && t.maxDaysPerYear !== undefined ? `${t.maxDaysPerYear} ngày` : "Không giới hạn"}
                            </span>
                          </td>

                          {/* HƯỞNG LƯƠNG DN */}
                          <td className="py-2.5 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isCompanyPaid}
                              onClick={() => handleToggleAddToTotalWork(t.id)}
                              className="inline-flex items-center gap-2.5 px-2.5 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group select-none"
                            >
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  isCompanyPaid ? "bg-emerald-600" : "bg-slate-200 dark:bg-slate-700"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                    isCompanyPaid ? "translate-x-4" : "translate-x-0"
                                  }`}
                                />
                              </span>
                              {isCompanyPaid ? (
                                <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 min-w-[72px] text-left">
                                  Hưởng {t.salaryRate ? `${t.salaryRate}%` : "100%"}
                                </span>
                              ) : (
                                <span className="text-xs font-mono font-medium text-slate-300 dark:text-slate-600 min-w-[72px] text-left group-hover:text-slate-400">
                                  —
                                </span>
                              )}
                            </button>
                          </td>

                          {/* CHẾ ĐỘ BHXH */}
                          <td className="py-2.5 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={isBhxh}
                              onClick={() => handleToggleSocialInsurance(t.id)}
                              className="inline-flex items-center gap-2.5 px-2.5 py-1 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer group select-none"
                            >
                              <span
                                className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                  isBhxh ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                                }`}
                              >
                                <span
                                  className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                    isBhxh ? "translate-x-4" : "translate-x-0"
                                  }`}
                                />
                              </span>
                              {isBhxh ? (
                                <span className="text-xs font-semibold text-blue-700 dark:text-blue-400 min-w-[72px] text-left">
                                  Hưởng BHXH
                                </span>
                              ) : (
                                <span className="text-xs font-mono font-medium text-slate-300 dark:text-slate-600 min-w-[72px] text-left group-hover:text-slate-400">
                                  —
                                </span>
                              )}
                            </button>
                          </td>

                          {/* THAO TÁC */}
                          <td className="py-2.5 px-4 text-center whitespace-nowrap">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                title="Chỉnh sửa loại nghỉ"
                                aria-label={`Chỉnh sửa loại nghỉ ${t.name}`}
                                onClick={() => handleOpenEditAbsModal(t)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/60 transition-colors cursor-pointer active:scale-95"
                              >
                                <PencilSimple size={16} weight="bold" />
                              </button>
                              {(() => {
                                const isCoreAbsence = ["P", "CT", "CO", "OM", "TS", "R", "RO"].includes(t.code.toUpperCase());
                                return (
                                  <button
                                    type="button"
                                    disabled={isCoreAbsence}
                                    title={
                                      isCoreAbsence
                                        ? `Loại nghỉ [${t.code}] là chế độ theo Luật Lao Động & BHXH, không thể xóa để bảo toàn dữ liệu`
                                        : "Xóa loại nghỉ"
                                    }
                                    aria-label={`Xóa loại nghỉ ${t.name}`}
                                    onClick={() => {
                                      if (isCoreAbsence) {
                                        showToast(`Loại nghỉ [${t.code}] là chế độ theo luật định, không thể xóa!`, "error");
                                        return;
                                      }
                                      handleOpenDeleteAbsModal(t);
                                    }}
                                    className={`h-8 w-8 inline-flex items-center justify-center rounded-xl transition-colors ${
                                      isCoreAbsence
                                        ? "text-slate-300 dark:text-slate-600 cursor-not-allowed opacity-40"
                                        : "text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/60 cursor-pointer active:scale-95"
                                    }`}
                                  >
                                    <Trash size={16} weight="bold" />
                                  </button>
                                );
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

            </div>

            {/* MODAL THÊM / SỬA LOẠI NGHỈ VẮNG */}
            {/* MODAL THÊM / SỬA LOẠI NGHỈ VẮNG */}
            {isAbsModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
                  {/* Modal Header */}
                  <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        {absModalMode === "create" ? <Plus size={18} weight="bold" /> : <PencilSimple size={18} weight="bold" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {absModalMode === "create" ? "Thêm Loại Nghỉ Vắng Mới" : "Chỉnh Sửa Loại Nghỉ"}
                          </h4>
                          {absModalMode === "edit" && editingAbsenceType?.code && (
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-xs bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs tracking-wide"
                            >
                              {editingAbsenceType.code}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAbsModalOpen(false)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <X size={16} weight="bold" />
                    </button>
                  </div>

                  {/* Modal Form Body */}
                  <form onSubmit={handleSaveAbsModal} className="p-5 space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      {(() => {
                        const isCoreCode = absModalMode === "edit" && editingAbsenceType && ["P", "CT", "CO", "OM", "TS", "R", "RO"].includes(editingAbsenceType.code.toUpperCase());
                        return (
                          <div className="col-span-1">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                              Mã / Ký hiệu <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                              <input
                                type="text"
                                required
                                maxLength={6}
                                placeholder="VD: KH, P"
                                disabled={Boolean(isCoreCode)}
                                readOnly={Boolean(isCoreCode)}
                                title={isCoreCode ? "Mã danh mục hệ thống cốt lõi không thể thay đổi để bảo toàn dữ liệu lịch sử" : undefined}
                                value={absModalCode}
                                onChange={(e) => setAbsModalCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                                className={`w-full px-3 py-2 ${isCoreCode ? "pr-8" : ""} rounded-xl border font-mono font-bold text-xs shadow-2xs transition-colors ${
                                  isCoreCode
                                    ? "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 cursor-not-allowed select-none"
                                    : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500"
                                }`}
                              />
                              {isCoreCode && (
                                <span
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                                  title="Mã danh mục hệ thống cốt lõi không thể thay đổi"
                                >
                                  <LockKey size={14} weight="bold" />
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                      <div className="col-span-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Tên loại nghỉ vắng <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="VD: Nghỉ kết hôn"
                          value={absModalName}
                          onChange={(e) => setAbsModalName(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 shadow-2xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Mô tả quy chế / Pháp lý
                      </label>
                      <textarea
                        rows={2}
                        placeholder="VD: Nghỉ 3 ngày kết hôn hưởng 100% lương theo Điều 115 Bộ luật Lao động"
                        value={absModalDesc}
                        onChange={(e) => setAbsModalDesc(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 shadow-2xs resize-none"
                      />
                    </div>

                    {/* HẠN MỨC & QUY TẮC ĐĂNG KÝ NGHỈ */}
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-750 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Hạn mức &amp; Quy tắc đăng ký nghỉ
                        </span>
                        {absModalCode === "P" && (
                          <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                            Chuẩn BLLĐ: 12 ngày/năm
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        {/* 1. Số ngày hưởng tối đa trong năm */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              Số ngày tối đa / năm
                            </label>
                            <button
                              type="button"
                              onClick={() => setAbsModalMaxDays(absModalMaxDays === "" ? 12 : "")}
                              className="text-[10px] font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline cursor-pointer"
                            >
                              {absModalMaxDays === "" ? "Đặt hạn mức" : "Không áp trần"}
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="365"
                              step="0.5"
                              placeholder="Không giới hạn"
                              value={absModalMaxDays}
                              onChange={(e) => setAbsModalMaxDays(e.target.value)}
                              className="w-full px-3 py-2 pr-20 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 shadow-2xs"
                            />
                            {absModalMaxDays !== "" && (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 pointer-events-none">
                                ngày / năm
                              </span>
                            )}
                          </div>
                        </div>

                        {/* 2. Cho phép nghỉ nửa ngày (0.5 công) */}
                        <div
                          role="switch"
                          aria-checked={absModalAllowHalfDay}
                          tabIndex={0}
                          onClick={() => setAbsModalAllowHalfDay(!absModalAllowHalfDay)}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                              setAbsModalAllowHalfDay(!absModalAllowHalfDay);
                            }
                          }}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer select-none transition-all h-[38px] ${
                            absModalAllowHalfDay
                              ? "bg-white dark:bg-slate-850 border-slate-400 dark:border-slate-600 shadow-2xs"
                              : "bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            Cho phép nghỉ nửa ngày
                          </span>
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                              absModalAllowHalfDay ? "bg-slate-900 dark:bg-white" : "bg-slate-300 dark:bg-slate-700"
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white dark:bg-slate-900 shadow-xs ring-0 transition duration-200 ease-in-out ${
                                absModalAllowHalfDay ? "translate-x-4" : "translate-x-0"
                              }`}
                            />
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* CƠ CHẾ CHI TRẢ & CHẾ ĐỘ CÔNG (RADIO CARD GROUP - MUTUAL EXCLUSION) */}
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Cơ chế chi trả &amp; Chế độ tính công <span className="text-rose-500">*</span>
                      </label>

                      <div className="space-y-2" role="radiogroup" aria-label="Cơ chế chi trả loại nghỉ">
                        {/* 1. Doanh nghiệp trả lương */}
                        <div
                          role="radio"
                          aria-checked={absModalAddToTotal && !absModalHasBhxh}
                          tabIndex={0}
                          onClick={() => {
                            setAbsModalAddToTotal(true);
                            setAbsModalHasBhxh(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                              setAbsModalAddToTotal(true);
                              setAbsModalHasBhxh(false);
                            }
                          }}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            absModalAddToTotal && !absModalHasBhxh
                              ? "bg-slate-50/90 dark:bg-slate-800/60 border-slate-900 dark:border-white shadow-2xs"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                absModalAddToTotal && !absModalHasBhxh
                                  ? "border-slate-900 bg-slate-900 dark:border-white dark:bg-white"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {absModalAddToTotal && !absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white dark:bg-slate-900" />
                              )}
                            </div>
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                              Doanh nghiệp trả lương
                            </span>
                          </div>
                          <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                            {absModalAddToTotal && !absModalHasBhxh && (
                              <div className="flex items-center gap-1 bg-white dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs">
                                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Tỷ lệ:</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="100"
                                  step="5"
                                  value={absModalSalaryRate}
                                  onChange={(e) => setAbsModalSalaryRate(Math.max(1, Math.min(100, Number(e.target.value) || 100)))}
                                  className="w-10 text-center font-mono font-bold text-xs text-slate-900 dark:text-white focus:outline-none bg-transparent"
                                />
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">%</span>
                              </div>
                            )}
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 whitespace-nowrap">
                              + Cộng vào tổng công
                            </span>
                          </div>
                        </div>

                        {/* 2. Bảo hiểm Xã hội (BHXH) chi trả */}
                        <div
                          role="radio"
                          aria-checked={!absModalAddToTotal && absModalHasBhxh}
                          tabIndex={0}
                          onClick={() => {
                            setAbsModalAddToTotal(false);
                            setAbsModalHasBhxh(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                              setAbsModalAddToTotal(false);
                              setAbsModalHasBhxh(true);
                            }
                          }}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            !absModalAddToTotal && absModalHasBhxh
                              ? "bg-slate-50/90 dark:bg-slate-800/60 border-slate-900 dark:border-white shadow-2xs"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                !absModalAddToTotal && absModalHasBhxh
                                  ? "border-slate-900 bg-slate-900 dark:border-white dark:bg-white"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {!absModalAddToTotal && absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white dark:bg-slate-900" />
                              )}
                            </div>
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                              Bảo hiểm Xã hội (BHXH) chi trả
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/60 whitespace-nowrap">
                            Trợ cấp từ Quỹ BHXH
                          </span>
                        </div>

                        {/* 3. Doanh nghiệp không trả lương */}
                        <div
                          role="radio"
                          aria-checked={!absModalAddToTotal && !absModalHasBhxh}
                          tabIndex={0}
                          onClick={() => {
                            setAbsModalAddToTotal(false);
                            setAbsModalHasBhxh(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Enter") {
                              setAbsModalAddToTotal(false);
                              setAbsModalHasBhxh(false);
                            }
                          }}
                          className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            !absModalAddToTotal && !absModalHasBhxh
                              ? "bg-slate-50/90 dark:bg-slate-800/60 border-slate-900 dark:border-white shadow-2xs"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                !absModalAddToTotal && !absModalHasBhxh
                                  ? "border-slate-900 bg-slate-900 dark:border-white dark:bg-white"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {!absModalAddToTotal && !absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white dark:bg-slate-900" />
                              )}
                            </div>
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100">
                              Doanh nghiệp không trả lương
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-900/60 whitespace-nowrap">
                            Trừ ngày công
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Modal Footer */}
                    <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setIsAbsModalOpen(false)}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold shadow-xs cursor-pointer active:scale-95 transition-all border border-slate-900 dark:border-white"
                      >
                        {absModalMode === "create" ? "Thêm loại nghỉ" : "Cập nhật thay đổi"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}

            {/* MODAL XÁC NHẬN XÓA LOẠI NGHỈ (AlertDialog) */}
            {isAbsDeleteModalOpen && absenceToDelete && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
                role="dialog"
                aria-modal="true"
              >
                <div
                  role="alertdialog"
                  aria-labelledby="delete-absence-title"
                  aria-describedby="delete-absence-desc"
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-md overflow-hidden p-5 space-y-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 shrink-0">
                      <Trash size={22} weight="bold" />
                    </div>
                    <div>
                      <h4 id="delete-absence-title" className="text-sm font-bold text-slate-900 dark:text-white">
                        Xác nhận xóa loại nghỉ [{absenceToDelete.code}]?
                      </h4>
                      <p id="delete-absence-desc" className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                        Bạn có chắc chắn muốn xóa loại nghỉ <strong className="text-slate-900 dark:text-slate-200">{absenceToDelete.name}</strong>?
                      </p>
                      <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-lg border border-amber-200 dark:border-amber-900">
                        Lưu ý: Các đơn nghỉ đã đăng ký trước đó sẽ giữ nguyên mã lịch sử tham chiếu.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setIsAbsDeleteModalOpen(false);
                        setAbsenceToDelete(null);
                      }}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmDeleteAbsence}
                      className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-xs font-semibold text-white shadow-2xs cursor-pointer active:scale-95"
                    >
                      Xác nhận xóa
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 8: KHAI BÁO NGÀY LỄ & NGHỈ BÙ 2026 (Di chuyển vào Phân hệ Hệ Thống) */}
        {/* ===================================================================== */}
        {(isAdmin || viewScope === "system") && activeTab === "khai-bao-ngay-le" && (
          <TabKhaiBaoNgayLe onShowToast={showToast} />
        )}

        {/* ===================================================================== */}
        {/* TAB 9: NGUỒN DỮ LIỆU HỆ THỐNG & CHẤM CÔNG LIVE ERP                   */}
        {/* ===================================================================== */}
        {(isAdmin || viewScope === "system") && activeTab === "nguon-du-lieu" && (
          <TabNguonDuLieu onShowToast={showToast} />
        )}

        {/* ===================================================================== */}
        {/* TAB 7: CHẤM CÔNG VẮNG (Đăng ký & Duyệt nghỉ)                          */}
        {/* ===================================================================== */}
        {activeTab === "cham-cong-vang" && (
          <div className="space-y-3.5">
            {/* Bố cục 2 cột: Cây nhân sự bên trái + Danh sách & Form đăng ký bên phải */}
            <div className="flex flex-col xl:flex-row gap-4 items-start">
              {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) - CHỈ CHO ADMIN */}
              {isAdmin && (
                <div className={`hidden xl:block ${isTreeCollapsed ? "w-12" : "w-full xl:w-72 2xl:w-80"} shrink-0 xl:sticky xl:top-3.5 xl:self-start transition-all duration-200`}>
                  <AttendanceEmployeeTree
                    employees={validEmployees}
                    departments={apiDepartments}
                    selectedEmployeeId={treeSelectedEmpId}
                    selectedDept={treeSelectedDept}
                    onSelectEmployee={handleSelectTreeEmployee}
                    onSelectDepartment={handleSelectTreeDepartment}
                    onSelectAll={handleSelectAllTree}
                    onRefresh={onRefreshData}
                    isRefreshing={actionLoading}
                    isAdmin={isAdmin}
                    isCollapsible={true}
                    isCollapsed={isTreeCollapsed}
                    onToggleCollapse={() => setIsTreeCollapsed(!isTreeCollapsed)}
                  />
                </div>
              )}

              {/* CỘT PHẢI: GRID DANH SÁCH & FORM ĐĂNG KÝ */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* GRID BỐ CỤC DANH SÁCH & FORM (Khi ẩn form thì danh sách full 100%, khi mở thì sổ ra y như hình) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className={`${isLeaveDrawerOpen ? "lg:col-span-7 xl:col-span-8 2xl:col-span-8" : "col-span-12"} bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs transition-all duration-300 flex flex-col`}>
                    {/* Header danh sách */}
                    <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <CalendarCheck size={18} weight="bold" className="text-slate-700 dark:text-slate-300" />
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {isAdmin ? "Danh Sách Chấm Công Vắng & Phê Duyệt Nghỉ" : "Đơn Xin Nghỉ & Giải Trình"}
                          </span>
                          {isAdmin && totalActionRequiredCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-850 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                              {totalActionRequiredCount} cần duyệt
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {filteredAbsenceRecords.length + (isAdmin ? unpunchedAbsenceDays.length : 0)} mục
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const currentEmp = !isAdmin && user
                                ? validEmployees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
                                : (treeSelectedEmpId ? validEmployees.find((e) => e.id === treeSelectedEmpId) : null) ||
                                  validEmployees.find((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin");
                              setLeaveEmpId(currentEmp?.id || "");
                              setLeaveFromDate(todayStr);
                              setLeaveToDate(todayStr);
                              setLeaveAbsCode("P");
                              setLeaveIsPaid(true);
                              setLeaveSession("Cả ngày");
                              setLeaveReason("");
                              setActiveAbsenceItemId(null);
                              setIsLeaveDrawerOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold border border-slate-900 dark:border-white shadow-xs transition-all active:scale-95 cursor-pointer shrink-0"
                            title={isAdmin ? "Mở form đăng ký chấm công vắng mới" : "Mở form tạo đơn xin nghỉ phép hoặc giải trình công mới"}
                          >
                            <PlusCircle size={14} weight="bold" />
                            <span>{isAdmin ? "Đăng ký vắng" : "Tạo đơn xin nghỉ"}</span>
                          </button>
                        </div>
                      </div>

                      {/* Filter Tabs dành cho Quản lý / Admin */}
                      {isAdmin && (
                        <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] pt-1">
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("all")}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                              absenceTabFilter === "all"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-2xs"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
                            }`}
                          >
                            Tất cả ({filteredAbsenceRecords.length + unpunchedAbsenceDays.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("pending")}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                              absenceTabFilter === "pending"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-2xs"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            <span>Cần duyệt</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                              absenceTabFilter === "pending"
                                ? "bg-amber-400 text-slate-900"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            }`}>
                              {totalActionRequiredCount}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("records")}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                              absenceTabFilter === "records"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-2xs"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
                            }`}
                          >
                            Đơn xin nghỉ ({filteredAbsenceRecords.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("unpunched")}
                            className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer flex items-center gap-1.5 ${
                              absenceTabFilter === "unpunched"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold shadow-2xs"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium border border-slate-200 dark:border-slate-700"
                            }`}
                          >
                            <span>Vắng chưa giải trình</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                              absenceTabFilter === "unpunched"
                                ? "bg-rose-400 text-slate-900"
                                : "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            }`}>
                              {unpunchedAbsenceDays.length}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* THANH CÔNG CỤ DUYỆT HÀNG LOẠT (Batch Action Toolbar) - Dành riêng cho Admin/Quản lý */}
                    {isAdmin && visibleUnpunchedItems.length > 0 && (
                      <div
                        className={`px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                          selectedUnpunchedIds.length > 0
                            ? "bg-slate-100/90 dark:bg-slate-800/80 border-slate-300 dark:border-slate-700"
                            : "bg-slate-50/80 dark:bg-slate-800/50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none min-h-[44px] py-1">
                            <input
                              type="checkbox"
                              checked={
                                selectedUnpunchedIds.length > 0 &&
                                selectedUnpunchedIds.length === visibleUnpunchedItems.length
                              }
                              ref={(el) => {
                                if (el) {
                                  el.indeterminate =
                                    selectedUnpunchedIds.length > 0 &&
                                    selectedUnpunchedIds.length < visibleUnpunchedItems.length;
                                }
                              }}
                              onChange={handleSelectAllVisibleUnpunched}
                              className="size-4 text-slate-900 rounded border-slate-300 dark:border-slate-700 focus:ring-slate-500 cursor-pointer"
                            />
                            <span>
                              {selectedUnpunchedIds.length > 0 ? (
                                <>
                                  Đã chọn{" "}
                                  <strong className="text-slate-900 dark:text-white font-mono">
                                    {selectedUnpunchedIds.length}
                                  </strong>{" "}
                                  / {visibleUnpunchedItems.length} đơn
                                </>
                              ) : (
                                <>
                                  Chọn tất cả{" "}
                                  <strong className="font-mono">{visibleUnpunchedItems.length}</strong> đơn vắng
                                </>
                              )}
                            </span>
                          </label>

                          {selectedUnpunchedIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setSelectedUnpunchedIds([])}
                              className="text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer p-1 min-h-[36px] inline-flex items-center"
                            >
                              Bỏ chọn
                            </button>
                          )}
                        </div>

                        {/* Nhóm nút duyệt nhanh hàng loạt chỉ trong 1 cú click */}
                        {selectedUnpunchedIds.length > 0 ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("P", true)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Nghỉ phép (P) hưởng 100% lương`}
                            >
                              {isBatchApproving ? (
                                <CircleNotch size={13} className="animate-spin" />
                              ) : (
                                <Check size={13} weight="bold" />
                              )}
                              <span>{isBatchApproving ? "Đang duyệt..." : "Duyệt nhanh thành Phép (P)"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("CT", true)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Công tác (CT)`}
                            >
                              {isBatchApproving ? (
                                <CircleNotch size={13} className="animate-spin" />
                              ) : (
                                <Briefcase size={13} weight="bold" />
                              )}
                              <span>{isBatchApproving ? "Đang duyệt..." : "Công tác (CT)"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("OM", false)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-xl bg-slate-700 hover:bg-slate-600 text-white dark:bg-slate-300 dark:text-slate-900 dark:hover:bg-slate-200 font-semibold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Nghỉ ốm BHXH (Ô)`}
                            >
                              {isBatchApproving ? (
                                <CircleNotch size={13} className="animate-spin" />
                              ) : (
                                <FirstAid size={13} weight="bold" />
                              )}
                              <span>{isBatchApproving ? "Đang duyệt..." : "Ốm (Ô)"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("RO", false)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 font-semibold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Không lương (KL)`}
                            >
                              {isBatchApproving ? (
                                <CircleNotch size={13} className="animate-spin" />
                              ) : (
                                <X size={13} weight="bold" />
                              )}
                              <span>{isBatchApproving ? "Đang duyệt..." : "Không lương (KL)"}</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                            Tích chọn ô vuông để kích hoạt thanh duyệt hàng loạt
                          </span>
                        )}
                      </div>
                    )}

                    {/* Thẻ Quỹ Phép Năm & Tình Trạng Đơn Dành Cho Nhân Viên */}
                    {!isAdmin && (
                      <div className="grid grid-cols-3 gap-2 p-2 sm:p-3 sm:gap-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40">
                        <div className="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between shadow-2xs min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">Quỹ phép</span>
                            <div className="size-6 sm:size-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                              <CalendarCheck size={14} weight="bold" />
                            </div>
                          </div>
                          <div className="flex items-baseline gap-0.5 sm:gap-1 mt-1">
                            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">{employeeLeaveBalance.totalQuota}</span>
                            <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium truncate">ngày/năm</span>
                          </div>
                          <span className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5 hidden min-[360px]:block">
                            {employeeLeaveBalance.seniorityBonus > 0
                              ? `Đ.113+114 (+${employeeLeaveBalance.seniorityBonus} thâm niên)`
                              : "Theo Đ.113 BLLĐ"}
                          </span>
                        </div>

                        <div className="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between shadow-2xs min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">Đã dùng</span>
                            <div className="size-6 sm:size-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                              <CalendarMinus size={14} weight="bold" />
                            </div>
                          </div>
                          <div className="flex items-baseline gap-0.5 sm:gap-1 mt-1">
                            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">{employeeLeaveBalance.usedAnnualLeaveYearToDate}</span>
                            <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium truncate">ngày</span>
                          </div>
                          <span className="text-[9px] sm:text-[10px] text-slate-400 dark:text-slate-500 truncate mt-0.5 hidden min-[360px]:block">Tháng này: {employeeLeaveBalance.usedAnnualLeaveThisMonth}</span>
                        </div>

                        <div className="p-2 sm:p-2.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between shadow-2xs min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] sm:text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">Khả dụng</span>
                            <div className="size-6 sm:size-7 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center shrink-0">
                              <CheckCircle size={14} weight="bold" />
                            </div>
                          </div>
                          <div className="flex items-baseline gap-0.5 sm:gap-1 mt-1">
                            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">{employeeLeaveBalance.remainingQuota}</span>
                            <span className="text-[9px] sm:text-[10px] text-slate-400 font-medium truncate">còn lại</span>
                          </div>
                          <span className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5 hidden min-[360px]:block">
                            {employeeLeaveBalance.pendingCount > 0
                              ? `${employeeLeaveBalance.pendingCount} chờ duyệt`
                              : "Có thể nộp đơn"}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Danh sách bản ghi: Vùng cuộn độc lập, khi cuộn chuột chỉ có danh sách lướt xuống */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto max-h-[calc(100vh-270px)] min-h-[280px] sm:min-h-[380px] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overscroll-contain scroll-pt-2 pt-1">
                      {/* 1. HIỂN THỊ CÁC NGÀY VẮNG KHÔNG CHẤM CÔNG (Dành cho Quản lý phê duyệt) */}
                      {isAdmin &&
                        (absenceTabFilter === "all" || absenceTabFilter === "pending" || absenceTabFilter === "unpunched") &&
                        unpunchedAbsenceDays.map((item) => {
                          const isSelected = selectedUnpunchedIds.includes(item.id);
                          const isEditingThisItem =
                            isLeaveDrawerOpen &&
                            (activeAbsenceItemId === item.id ||
                              (!activeAbsenceItemId &&
                                item.employeeId === leaveEmpId &&
                                item.date >= leaveFromDate &&
                                item.date <= leaveToDate));
                          return (
                            <div
                              key={item.id}
                              className={`group p-3.5 flex items-center justify-between gap-3 transition-all border-l-4 relative ${
                                isEditingThisItem
                                  ? "bg-slate-100/90 dark:bg-slate-800/80 border-l-slate-900 dark:border-l-white ring-1 ring-slate-400/30 shadow-xs z-10"
                                  : isSelected
                                  ? "bg-slate-100/60 dark:bg-slate-800/60 border-l-slate-700"
                                  : "border-l-slate-300 dark:border-l-slate-700 hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                              }`}
                            >
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                {/* Ô checkbox chọn từng card */}
                                <div className="shrink-0 flex items-center justify-center min-w-[44px] min-h-[44px] -m-2 p-2">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleToggleSelectUnpunched(item.id)}
                                    aria-label={`Chọn đơn vắng ${formatFullName(item.employeeName)} ngày ${item.dateDisplay}`}
                                    className="size-4 text-slate-900 rounded border-slate-300 dark:border-slate-700 focus:ring-slate-500 cursor-pointer"
                                  />
                                </div>

                                <div
                                  onClick={() => handleOpenLeaveDrawerForUnpunched(item)}
                                  className="flex-1 min-w-0 cursor-pointer"
                                  title="Bấm để xem hoặc xử lý ngày vắng này"
                                >
                                  {isSingleEmployee ? (
                                    <>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                          <Calendar size={14} weight="bold" className="text-slate-500 shrink-0" />
                                          <span>{item.dayOfWeek === "CN" ? "Chủ Nhật" : `Thứ ${item.dayOfWeek}`}, {item.dateDisplay}</span>
                                        </div>
                                        {isEditingThisItem && (
                                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs shrink-0">
                                            <PencilSimple size={11} weight="bold" />
                                            <span>Đang chọn</span>
                                          </span>
                                        )}
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium border border-slate-200 dark:border-slate-700">
                                          Chưa chấm công ({item.shiftCode})
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                                          <Clock size={11} weight="bold" />
                                          <span>Chờ duyệt vắng</span>
                                        </span>
                                      </div>
                                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                        {item.employeeReason ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                                            <ChatText size={13} weight="bold" className="text-slate-500 shrink-0" />
                                            <span>Lý do nhân viên gửi: <span className="font-semibold text-slate-900 dark:text-white">{item.employeeReason}</span></span>
                                          </span>
                                        ) : (
                                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                                            <WarningCircle size={13} weight="bold" className="text-slate-400 shrink-0" />
                                            <span>{item.reason || "Không có quẹt thẻ vào/ra cả ngày (Hệ thống phát hiện tự động)"}</span>
                                          </span>
                                        )}
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                                          {item.employeeCode}
                                        </span>
                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                          {formatFullName(item.employeeName)}
                                        </h4>
                                        {item.department ? (
                                          <span className="text-[10px] text-slate-400 dark:text-slate-500">
                                            • {item.department}
                                          </span>
                                        ) : null}
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium border border-slate-200 dark:border-slate-700">
                                          Chưa chấm công ({item.shiftCode})
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                                          <Clock size={11} weight="bold" />
                                          <span>Chờ duyệt vắng</span>
                                        </span>
                                        {isEditingThisItem && (
                                          <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs shrink-0">
                                            <PencilSimple size={11} weight="bold" />
                                            <span>Đang chọn</span>
                                          </span>
                                        )}
                                      </div>
                                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                          Ngày vắng: <strong className="font-mono text-slate-800 dark:text-slate-200">{item.dayOfWeek === "CN" ? "Chủ Nhật" : `Thứ ${item.dayOfWeek}`}, {item.dateDisplay}</strong>
                                        </span>
                                        {item.employeeReason ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 text-[11px] font-medium border border-slate-200 dark:border-slate-700">
                                            <ChatText size={13} weight="bold" className="text-slate-500 shrink-0" />
                                            <span>Lý do nhân viên gửi: <span className="font-semibold text-slate-900 dark:text-white">{item.employeeReason}</span></span>
                                          </span>
                                        ) : (
                                          <span className="text-[11px] text-slate-400 dark:text-slate-500">• <span className="font-medium text-slate-600 dark:text-slate-300">{item.reason || "Không quẹt thẻ vào/ra"}</span></span>
                                        )}
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Cụm nút duyệt nhanh: Ẩn mặc định trên desktop, hiện mượt mà khi rê chuột (Reveal on Hover) */}
                              <div className={`text-right shrink-0 flex items-center gap-1.5 flex-wrap justify-end transition-opacity duration-150 ${
                                isEditingThisItem ? "opacity-100" : "sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100"
                              }`}>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "P", true)}
                                  className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 font-semibold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt nghỉ phép năm hưởng 100% lương (1 công)"
                                >
                                  <Check size={12} weight="bold" />
                                  <span>Phép (P)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "CT", true)}
                                  className="px-2.5 py-1.5 min-h-[36px] rounded-lg bg-slate-800 hover:bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900 font-semibold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt đi công tác hưởng 100% lương (1 công)"
                                >
                                  <Briefcase size={12} weight="bold" />
                                  <span>Công tác (CT)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "OM", false)}
                                  className="px-2 py-1.5 min-h-[36px] rounded-lg bg-slate-700 hover:bg-slate-600 text-white dark:bg-slate-300 dark:text-slate-900 font-semibold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt nghỉ ốm theo chế độ BHXH (Doanh nghiệp không trả lương)"
                                >
                                  <FirstAid size={12} weight="bold" />
                                  <span>Ốm (Ô)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "RO", false)}
                                  className="px-2 py-1.5 min-h-[36px] rounded-lg border border-slate-300 dark:border-slate-600 bg-white hover:bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-semibold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt việc riêng không lương (0 công)"
                                >
                                  <X size={12} weight="bold" />
                                  <span>Không lương (KL)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenLeaveDrawerForUnpunched(item)}
                                  className={`p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-all cursor-pointer ${
                                    isEditingThisItem
                                      ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
                                      : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                  }`}
                                  title={isEditingThisItem ? "Đang mở bảng trượt xử lý ngày này" : "Mở bảng trượt bên phải để xem & xử lý chi tiết"}
                                >
                                  <PencilSimple size={13} weight={isEditingThisItem ? "bold" : "regular"} />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                      {/* 2. HIỂN THỊ CÁC ĐƠN XIN NGHỈ (TỪ NHÂN VIÊN HOẶC ADMIN ĐĂNG KÝ) */}
                      {filteredAbsenceRecords
                        .filter((ar) => {
                          const normStatus = normalizeAbsenceStatus(ar.status);
                          if (!isAdmin) return true;
                          if (absenceTabFilter === "all" || absenceTabFilter === "records") return true;
                          if (absenceTabFilter === "pending") return normStatus === "Chờ duyệt";
                          if (absenceTabFilter === "approved") return normStatus === "Đã duyệt";
                          return false; // when "unpunched", don't show regular absence records
                        })
                        .map((ar) => {
                          const normStatus = normalizeAbsenceStatus(ar.status);
                          const isPending = normStatus === "Chờ duyệt";
                          const isRejected = normStatus === "Từ chối";
                          const isEditingThisRecord =
                            isLeaveDrawerOpen &&
                            (activeAbsenceItemId === ar.id ||
                              (!activeAbsenceItemId &&
                                ar.employeeId === leaveEmpId &&
                                ar.fromDate === leaveFromDate &&
                                ar.toDate === leaveToDate));

                          // Chuẩn hóa tên loại nghỉ hiển thị tránh gây hiểu lầm hành chính
                          const displayAbsenceTypeName =
                            ar.absenceTypeCode === "CT"
                              ? "Công tác"
                              : ar.absenceTypeCode === "R"
                              ? "Nghỉ việc riêng"
                              : ar.absenceTypeCode === "RO" || ar.absenceTypeCode === "R0" || ar.absenceTypeCode === "KL"
                              ? "Nghỉ không lương"
                              : ar.absenceTypeName.replace(/^Nghỉ công tác$/i, "Công tác").replace(/^Nghỉ việc$/i, "Nghỉ việc riêng");
                          const arDateParts = (ar.fromDate || "").split("-").map(Number);
                          const arDateObj =
                            arDateParts.length === 3
                              ? new Date(arDateParts[0], arDateParts[1] - 1, arDateParts[2])
                              : new Date();
                          const arShiftObj = getEmployeeShiftForDate(
                            ar.employeeId,
                            arDateObj,
                            null,
                            null,
                            ar.employeeCode
                          ).scheduledShiftObj;
                          const displayArSession = formatLeaveSessionForShift(ar.session, arShiftObj).label;

                          return (
                          <div
                            key={ar.id}
                            className={`group p-3.5 flex items-center justify-between gap-3 transition-all relative ${
                              isEditingThisRecord
                                ? "bg-slate-100/90 dark:bg-slate-800/80 border-l-4 border-l-slate-900 dark:border-l-white ring-1 ring-slate-400/30 shadow-xs z-10"
                                : isPending
                                ? "border-l-4 border-l-amber-500 bg-amber-50/15 dark:bg-amber-950/10 hover:bg-amber-50/30"
                                : isRejected
                                ? "border-l-4 border-l-rose-400 bg-rose-50/15 dark:bg-rose-950/10 hover:bg-rose-50/30"
                                : "border-l-4 border-l-slate-200 dark:border-l-slate-750 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <div
                              onClick={() => handleOpenLeaveDrawerForRecord(ar)}
                              className="flex-1 min-w-0 cursor-pointer"
                              title="Bấm để xem hoặc chỉnh sửa đơn nghỉ này"
                            >
                              {isSingleEmployee ? (
                                <>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                      <Calendar size={14} weight="bold" className="text-slate-500 shrink-0" />
                                      <span>
                                        {ar.fromDate === ar.toDate ? `Ngày ${formatDateVN(ar.fromDate)}` : `Từ ${formatDateVN(ar.fromDate)} đến ${formatDateVN(ar.toDate)}`} ({displayArSession})
                                      </span>
                                    </div>
                                    {isEditingThisRecord && (
                                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs shrink-0">
                                        <PencilSimple size={11} weight="bold" />
                                        <span>Đang chọn</span>
                                      </span>
                                    )}
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium border border-slate-200 dark:border-slate-700">
                                      {displayAbsenceTypeName} ({ar.absenceTypeCode})
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                                        ar.isPaidLeave !== false
                                          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                                      }`}
                                    >
                                      {ar.isPaidLeave !== false
                                        ? `✓ Hưởng lương (${ar.daysCount} công)`
                                        : `✕ Không lương (${ar.daysCount} ngày)`}
                                    </span>
                                    {ar.reason && (ar.reason.includes("Duyệt bù") || ar.reason.includes("Không quẹt thẻ") || ar.reason.includes("phát hiện tự động")) ? (
                                      <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                        HR duyệt bù
                                      </span>
                                    ) : (
                                      <span className="text-[10px] px-2 py-0.5 rounded font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                                        Tự nộp đơn
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <FileText size={13} weight="duotone" className="text-slate-400 dark:text-slate-500 shrink-0" />
                                    <span>
                                      <strong className="text-slate-700 dark:text-slate-300 font-medium">Lý do:</strong>{" "}
                                      <span className="italic">
                                        {(ar.reason || "Không ghi rõ")
                                          .replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => formatDateVN(d))
                                          .replace(/\s*\(Không quẹt thẻ\)/gi, "")}
                                      </span>
                                    </span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                                      {ar.employeeCode}
                                    </span>
                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                      {formatFullName(ar.employeeName)}
                                    </h4>
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 font-medium border border-slate-200 dark:border-slate-700">
                                      {displayAbsenceTypeName} ({ar.absenceTypeCode})
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded font-medium ${
                                        ar.isPaidLeave !== false
                                          ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700"
                                      }`}
                                    >
                                      {ar.isPaidLeave !== false
                                        ? `✓ Hưởng lương (${ar.daysCount} công)`
                                        : `✕ Không lương (${ar.daysCount} ngày)`}
                                    </span>
                                    {isEditingThisRecord && (
                                      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs shrink-0">
                                        <PencilSimple size={11} weight="bold" />
                                        <span>Đang chọn</span>
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                    Từ ngày <strong className="font-mono text-slate-700 dark:text-slate-300">{formatDateVN(ar.fromDate)}</strong> đến <strong className="font-mono text-slate-700 dark:text-slate-300">{formatDateVN(ar.toDate)}</strong> ({displayArSession})
                                  </p>
                                  <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                    <FileText size={13} weight="duotone" className="text-slate-400 dark:text-slate-500 shrink-0" />
                                    <span>
                                      <strong className="text-slate-700 dark:text-slate-300 font-medium">Lý do:</strong>{" "}
                                      <span className="italic">
                                        {(ar.reason || "Không ghi rõ")
                                          .replace(/\b\d{4}-\d{2}-\d{2}\b/g, (d) => formatDateVN(d))
                                          .replace(/\s*\(Không quẹt thẻ\)/gi, "")}
                                      </span>
                                    </span>
                                  </div>
                                </>
                              )}
                            </div>

                            <div className="text-right shrink-0 flex items-center gap-2">
                              <div className="flex flex-col items-end justify-center">
                                <div className="flex items-center gap-1.5 justify-end">
                                  {/* Hành động phê duyệt dành cho Quản lý / Admin */}
                                  {isAdmin && isPending && (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleApproveAbsenceRecord(ar.id)}
                                        className="px-3 py-1 min-h-[32px] rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 font-semibold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                        title="Duyệt đơn xin nghỉ"
                                      >
                                        <Check size={11} weight="bold" />
                                        <span>Duyệt</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRejectAbsenceRecord(ar.id)}
                                        className="px-2.5 py-1 min-h-[32px] rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-semibold text-[11px] flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                                        title="Từ chối đơn xin nghỉ"
                                      >
                                        <X size={11} weight="bold" />
                                        <span>Từ chối</span>
                                      </button>
                                    </div>
                                  )}

                                  {/* Hành động thu hồi đơn dành cho Nhân viên khi đơn đang chờ duyệt */}
                                  {!isAdmin && isPending && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (window.confirm("Bạn có chắc chắn muốn thu hồi đơn này không?")) {
                                          handleDeleteAbsenceRecord(ar.id);
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[32px] rounded-lg font-semibold text-[11px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors shadow-2xs cursor-pointer active:scale-95"
                                      title="Thu hồi / Hủy đơn đang chờ duyệt này"
                                    >
                                      <ArrowUUpLeft size={11} weight="bold" />
                                      <span>Thu hồi</span>
                                    </button>
                                  )}

                                  {/* Badge trạng thái */}
                                  {isPending ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                      <Clock size={10} weight="bold" />
                                      <span>Chờ duyệt</span>
                                    </span>
                                  ) : isRejected ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                      <XCircle size={10} weight="bold" />
                                      <span>Đã bị từ chối</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-semibold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                      <CheckCircle size={10} weight="bold" />
                                      <span>Đã duyệt</span>
                                    </span>
                                  )}
                                </div>

                                <div className="mt-0.5 flex items-center justify-end gap-1.5 text-right">
                                  {isRejected && ar.rejectReason && (
                                    <span className="text-[10px] text-rose-600 dark:text-rose-400 font-medium max-w-[160px] truncate" title={ar.rejectReason}>
                                      Lý do: {ar.rejectReason}
                                    </span>
                                  )}
                                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 font-mono">
                                    {ar.daysCount} ngày
                                  </span>
                                </div>
                              </div>

                              {/* Hành động sửa/xóa dành cho Quản lý / Admin */}
                              {isAdmin && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenLeaveDrawerForRecord(ar)}
                                    className={`p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border transition-all cursor-pointer ${
                                      isEditingThisRecord
                                        ? "bg-slate-900 border-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
                                        : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                    }`}
                                    title={isEditingThisRecord ? "Đang mở bảng trượt xử lý đơn này" : "Mở bảng trượt bên phải để xem & xử lý chi tiết"}
                                  >
                                    <PencilSimple size={13} weight={isEditingThisRecord ? "bold" : "regular"} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAbsenceRecord(ar.id)}
                                    className="p-2 min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                                    title="Xóa đợt nghỉ"
                                  >
                                    <Trash size={14} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Trạng thái lỗi tải dữ liệu */}
                      {absenceRecordsError && (
                        <div className="p-6 m-3 text-center text-xs text-rose-600 dark:text-rose-400 space-y-3 bg-rose-50/40 dark:bg-rose-950/20 rounded-xl border border-rose-200/80 dark:border-rose-800/60">
                          <WarningCircle size={36} className="mx-auto text-rose-500" />
                          <p className="max-w-xs mx-auto font-medium">
                            {absenceRecordsError}
                          </p>
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setAbsenceRecordsError(null);
                                onRefreshData?.();
                              }}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
                            >
                              <ArrowsClockwise size={14} weight="bold" />
                              <span>Thử lại</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {/* Trạng thái rỗng */}
                      {!absenceRecordsError && filteredAbsenceRecords.length === 0 && (!isAdmin || unpunchedAbsenceDays.length === 0) && (
                        <div className="p-8 text-center text-xs text-slate-500 space-y-3">
                          {isAdmin ? (
                            <CalendarX size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
                          ) : (
                            <FileText size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
                          )}
                          <p className="max-w-xs mx-auto text-slate-500 dark:text-slate-400">
                            {isAdmin
                              ? "Chưa có đợt chấm công vắng hay ngày vắng nào cần xử lý."
                              : "Bạn chưa có đơn xin nghỉ nào trong tháng này."}
                          </p>
                          {!isAdmin && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const currentEmp = !isAdmin && user
                                    ? validEmployees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
                                    : (treeSelectedEmpId ? validEmployees.find((e) => e.id === treeSelectedEmpId) : null) ||
                                      validEmployees.find((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin");
                                  setLeaveEmpId(currentEmp?.id || "");
                                  setLeaveFromDate(todayStr);
                                  setLeaveToDate(todayStr);
                                  setLeaveAbsCode("P");
                                  setLeaveIsPaid(true);
                                  setLeaveSession("Cả ngày");
                                  setLeaveReason("");
                                  setActiveAbsenceItemId(null);
                                  setIsLeaveDrawerOpen(true);
                                }}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                              >
                                <PlusCircle size={16} weight="bold" />
                                <span>+ Tạo đơn xin nghỉ mới</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CỘT PHẢI: FORM ĐĂNG KÝ CHẤM CÔNG VẮNG (CỐ ĐỊNH KHI CUỘN CHUỘT TRÊN DESKTOP, BOTTOM SHEET TRÊN MOBILE) */}
                  {isLeaveDrawerOpen && (
                    <div
                      onClick={(e) => {
                        if (e.target === e.currentTarget) {
                          setIsLeaveDrawerOpen(false);
                          setActiveAbsenceItemId(null);
                        }
                      }}
                      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs lg:relative lg:inset-auto lg:z-auto lg:p-0 lg:bg-transparent lg:backdrop-blur-none lg:block lg:col-span-5 xl:col-span-4 2xl:col-span-4 lg:sticky lg:top-3.5 lg:self-start"
                    >
                      <div className="w-full sm:max-w-lg lg:max-w-none bg-white dark:bg-slate-850 rounded-t-2xl sm:rounded-2xl lg:rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xl lg:shadow-2xs animate-in fade-in slide-in-from-bottom-5 lg:slide-in-from-right-3 duration-200 max-h-[85vh] sm:max-h-[90vh] lg:max-h-[calc(100vh-140px)] flex flex-col">
                        {/* Thanh gạt nhẹ (Drag handle) trên mobile */}
                        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto my-2 sm:hidden shrink-0" />
                      {/* Header Card Form - Đồng bộ chỉ báo ngày đang chọn */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2 shrink-0">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                              {isAdmin
                                ? activeAbsenceItemId
                                  ? "Duyệt & Xử lý Chấm công vắng"
                                  : "Đăng ký Chấm công vắng"
                                : leaveAbsCode === "CT"
                                ? "Đề Xuất Lệnh Điều Động Công Tác"
                                : leaveAbsCode === "P"
                                ? "Tạo Đơn Xin Nghỉ Phép Năm"
                                : leaveAbsCode === "OM"
                                ? "Tạo Đơn Nghỉ Hưởng BHXH Ốm Đau"
                                : leaveAbsCode === "TS"
                                ? "Tạo Đơn Nghỉ Thai Sản"
                                : leaveAbsCode === "KL"
                                ? "Tạo Đơn Xin Nghỉ Không Lương"
                                : "Tạo Đơn Từ & Giải Trình"}
                            </h4>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[10px] font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              <Calendar size={11} weight="bold" />
                              <span>{leaveFromDate === leaveToDate ? `Ngày ${formatDateVN(leaveFromDate)}` : `${formatDateVN(leaveFromDate)} ➔ ${formatDateVN(leaveToDate)}`}</span>
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {!isAdmin ? (
                              <span>
                                Người làm đơn: <strong className="text-slate-800 dark:text-slate-200 font-semibold">[{user?.employee_code || "NV004"}] {user?.full_name || "Nguyễn Thành Trung"}</strong> • <span className="text-slate-600 dark:text-slate-300 font-medium">Người duyệt: Quản lý trực tiếp</span>
                              </span>
                            ) : leaveEmpId ? (
                              (() => {
                                const editingEmp = employees.find((e) => e.id === leaveEmpId);
                                return (
                                  <span>
                                    Đang xử lý: <strong className="text-slate-800 dark:text-slate-200 font-semibold">[{editingEmp?.employee_code || "NV"}] {editingEmp?.full_name || ""}</strong> ({leaveFromDate === leaveToDate ? `ngày ${formatDateVN(leaveFromDate)}` : `từ ${formatDateVN(leaveFromDate)} đến ${formatDateVN(leaveToDate)}`})
                                  </span>
                                );
                              })()
                            ) : (
                              "Ghi nhận nghỉ phép, công tác, việc riêng để tự động bù công vào bảng tổng hợp."
                            )}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setIsLeaveDrawerOpen(false);
                            setActiveAbsenceItemId(null);
                          }}
                          className="p-1.5 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
                          title="Đóng form (Esc)"
                          aria-label="Đóng form"
                        >
                          <X size={16} weight="bold" />
                        </button>
                      </div>

                      {/* Nội dung form */}
                      <div className="p-3.5 sm:p-4 pb-28 sm:pb-8 space-y-2.5 sm:space-y-3 text-xs overflow-y-auto overscroll-contain flex-1">
                        {isAdmin && (
                          <div>
                            <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                              Chọn nhân viên:
                            </label>
                            <select
                              value={leaveEmpId || (employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")[0]?.id || "")}
                              onChange={(e) => setLeaveEmpId(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 shadow-2xs transition-all cursor-pointer"
                            >
                              {employees
                                .filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")
                                .map((emp) => (
                                  <option key={emp.id} value={emp.id}>
                                    [{emp.employee_code || "NV"}] {emp.full_name} - {emp.department}
                                  </option>
                                ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Loại nghỉ vắng:</label>
                          <select
                            value={leaveAbsCode}
                            onChange={(e) => handleAbsCodeChange(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 shadow-2xs transition-all cursor-pointer"
                          >
                            {absenceTypes.map((t) => (
                              <option key={t.code} value={t.code}>
                                [{t.code}] {t.name} {t.addToTotalWork ? "(Hưởng 100% lương DN)" : t.hasSocialInsurance ? "(Hưởng chế độ BHXH)" : "(Không hưởng lương)"}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* WIDGET QUỸ PHÉP NĂM & HẠN MỨC (SMART LEAVE CONTEXT WIDGET) */}
                        {(() => {
                          const currentAbs = absenceTypes.find((a) => a.code === leaveAbsCode);
                          if (!currentAbs) return null;

                          const currentEmp = !isAdmin && user
                            ? employees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
                            : employees.find((e) => e.id === leaveEmpId) || employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")[0];

                          const currentYear = new Date().getFullYear();

                          // 1. Trường hợp Nghỉ phép năm (P)
                          if (leaveAbsCode === "P") {
                            const empLeaveRecords = absenceRecords.filter((r) => {
                              const isEmp = r.employeeId === currentEmp?.id || (currentEmp?.employee_code && r.employeeCode === currentEmp.employee_code);
                              const isType = r.absenceTypeCode === "P";
                              const isYear = r.fromDate?.startsWith(String(currentYear));
                              return isEmp && isType && isYear;
                            });

                            const approvedDays = empLeaveRecords
                              .filter((r) => r.status === "Đã duyệt")
                              .reduce((sum, r) => sum + (Number(r.daysCount) || 1), 0);

                            const pendingDays = empLeaveRecords
                              .filter((r) => r.status === "Chờ duyệt")
                              .reduce((sum, r) => sum + (Number(r.daysCount) || 1), 0);

                            const rawJoin = currentEmp?.joinDate || currentEmp?.join_date;
                            let seniorityBonus = 0;
                            if (rawJoin) {
                              const j = new Date(rawJoin);
                              if (!isNaN(j.getTime())) {
                                const now = new Date();
                                let years = now.getFullYear() - j.getFullYear();
                                const mDiff = now.getMonth() - j.getMonth();
                                if (mDiff < 0 || (mDiff === 0 && now.getDate() < j.getDate())) {
                                  years--;
                                }
                                if (years >= 5) seniorityBonus = Math.floor(years / 5);
                              }
                            }
                            const maxDays = (currentAbs.maxDaysPerYear || 12) + seniorityBonus;
                            const remaining = Math.max(0, maxDays - approvedDays);
                            const afterApprovalRemaining = Math.max(0, remaining - pendingDays);

                            return (
                              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs">
                                <div className="flex items-center justify-between gap-1.5 flex-wrap">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <CalendarCheck size={15} weight="bold" className="text-slate-600 dark:text-slate-400 shrink-0" />
                                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                      Quỹ phép {currentYear}: <strong className="text-slate-900 dark:text-white font-mono font-bold">{remaining} ngày khả dụng</strong>
                                      {seniorityBonus > 0 && (
                                        <span className="text-[10px] text-slate-500 font-normal"> (+{seniorityBonus} thâm niên)</span>
                                      )}
                                    </span>
                                  </div>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0">
                                    (Đã duyệt: {approvedDays}{pendingDays > 0 ? `, Chờ: ${pendingDays}` : ""})
                                  </span>
                                </div>
                                {remaining <= 0 && (
                                  <div className="text-[10px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-200 dark:border-rose-800/60 mt-1.5 flex flex-col gap-1">
                                    <span>⚠️ Đã dùng hết {maxDays} ngày phép năm{seniorityBonus > 0 ? ` (bao gồm ${seniorityBonus} ngày thâm niên)` : ""}. Vui lòng chuyển sang Nghỉ không lương (KL).</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setLeaveAbsCode("KL");
                                        setLeaveIsPaid(false);
                                      }}
                                      className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-800 dark:text-slate-200 hover:underline cursor-pointer self-start"
                                    >
                                      Chuyển nhanh sang Nghỉ không lương (KL) ➔
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          }

                          // 2. Trường hợp Nghỉ ốm đau BHXH (OM / Ô)
                          if (leaveAbsCode === "OM") {
                            const usedSickDays = absenceRecords
                              .filter((r) => {
                                const isEmp = r.employeeId === currentEmp?.id || (currentEmp?.employee_code && r.employeeCode === currentEmp.employee_code);
                                const isType = r.absenceTypeCode === "OM";
                                const isYear = r.fromDate?.startsWith(String(currentYear));
                                return isEmp && isType && isYear && (r.status === "Đã duyệt" || r.status === "Chờ duyệt");
                              })
                              .reduce((sum, r) => sum + (Number(r.daysCount) || 1), 0);

                            const maxSick = 30; // Chuẩn Điều 26 Luật BHXH
                            return (
                              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    Chế độ Ốm đau theo Luật BHXH [{currentYear}]
                                  </span>
                                  <span className="px-2 py-0.5 rounded font-mono font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    Đã hưởng: {usedSickDays}/{maxSick} ngày
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Cơ quan BHXH chi trả trợ cấp 75% mức tiền lương đóng BHXH (kèm Mẫu C65-HD). Không trừ vào quỹ phép năm.
                                </div>
                              </div>
                            );
                          }

                          // 3. Trường hợp Công tác (CT)
                          if (leaveAbsCode === "CT") {
                            return (
                              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    Chế độ Công tác (CT)
                                  </span>
                                  <span className="px-2 py-0.5 rounded font-mono font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    100% lương DN
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Ghi nhận đủ ngày công thực tế + phụ cấp công tác theo quy chế. Không trừ vào quỹ phép năm.
                                </div>
                              </div>
                            );
                          }

                          // 4. Trường hợp Nghỉ không lương (RO / KL)
                          if (leaveAbsCode === "RO" || leaveAbsCode === "KL") {
                            return (
                              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1 text-xs">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                                    Việc riêng không hưởng lương (KL)
                                  </span>
                                  <span className="px-2 py-0.5 rounded font-mono font-semibold text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    0 công lương
                                  </span>
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Thỏa thuận nghỉ không lương theo Khoản 3 Điều 115 BLLĐ 2019. Không trừ vào quỹ phép năm.
                                </div>
                              </div>
                            );
                          }

                          return (
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                              Áp dụng chế độ theo quy chế nhân sự: <strong>{currentAbs.addToTotalWork ? "Có hưởng lương" : "Không hưởng lương"}</strong>.
                            </div>
                          );
                        })()}

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Từ ngày:</label>
                            <input
                              type="date"
                              value={leaveFromDate}
                              onChange={(e) => {
                                const nextFrom = e.target.value;
                                setLeaveFromDate(nextFrom);
                                if (nextFrom && leaveToDate && nextFrom !== leaveToDate) {
                                  setLeaveSession("Cả ngày");
                                }
                              }}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 shadow-2xs transition-all cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Đến ngày:</label>
                            <input
                              type="date"
                              value={leaveToDate}
                              onChange={(e) => {
                                const nextTo = e.target.value;
                                setLeaveToDate(nextTo);
                                if (leaveFromDate && nextTo && leaveFromDate !== nextTo) {
                                  setLeaveSession("Cả ngày");
                                }
                              }}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 shadow-2xs transition-all cursor-pointer"
                            />
                          </div>
                        </div>

                        <div>
                          {(() => {
                            const abs = absenceTypes.find((a) => a.code === leaveAbsCode);
                            const isMultiDayRange = Boolean(leaveFromDate && leaveToDate && leaveFromDate !== leaveToDate);
                            const disableHalfDay = abs?.allowHalfDay === false || isMultiDayRange;
                            const targetEmpForLeave = !isAdmin && user
                              ? employees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
                              : employees.find((e) => e.id === leaveEmpId) || employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")[0];
                            const refDateParts = (leaveFromDate || getVnDateString()).split("-").map(Number);
                            const refDateObj =
                              refDateParts.length === 3
                                ? new Date(refDateParts[0], refDateParts[1] - 1, refDateParts[2])
                                : new Date();
                            const leaveSchedShift = getEmployeeShiftForDate(
                              targetEmpForLeave?.id || "",
                              refDateObj,
                              null,
                              null,
                              targetEmpForLeave?.employee_code
                            ).scheduledShiftObj;
                            const isNightLeaveShift = isOvernightSplitShift(leaveSchedShift);
                            const s1 = (leaveSchedShift?.firstHalfStart || "22:00").slice(0, 5);
                            const e1 = (leaveSchedShift?.firstHalfEnd || "02:00").slice(0, 5);
                            const s2 = (leaveSchedShift?.secondHalfStart || "02:00").slice(0, 5);
                            const e2 = (leaveSchedShift?.secondHalfEnd || "06:00").slice(0, 5);
                            const activeSessionInfo = formatLeaveSessionForShift(
                              disableHalfDay ? "Cả ngày" : leaveSession,
                              leaveSchedShift
                            );

                            return (
                              <>
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <label className="font-semibold block text-slate-700 dark:text-slate-200">Buổi nghỉ:</label>
                                  {isNightLeaveShift && leaveSchedShift && (
                                    <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                      Ca [{leaveSchedShift.code}] {s1} - {e2}
                                    </span>
                                  )}
                                </div>
                                <select
                                  value={disableHalfDay ? "Cả ngày" : leaveSession}
                                  disabled={disableHalfDay}
                                  onChange={(e) => setLeaveSession(e.target.value as "Cả ngày" | "Buổi sáng" | "Buổi chiều")}
                                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 shadow-2xs transition-all cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
                                >
                                  <option value="Cả ngày">
                                    {isNightLeaveShift ? `Cả ca đêm (${s1} - ${e2} • 1.0 ngày)` : "Cả ngày (1.0 ngày)"}
                                  </option>
                                  {!disableHalfDay && (
                                    <>
                                      <option value="Buổi sáng">
                                        {isNightLeaveShift ? `Nửa ca đầu (${s1} - ${e1} • 0.5 ngày)` : "Buổi sáng (0.5 ngày)"}
                                      </option>
                                      <option value="Buổi chiều">
                                        {isNightLeaveShift ? `Nửa ca sau (${s2} - ${e2} • 0.5 ngày)` : "Buổi chiều (0.5 ngày)"}
                                      </option>
                                    </>
                                  )}
                                </select>
                                {isMultiDayRange ? (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block">
                                    * Nghỉ nhiều ngày liên tiếp chỉ áp dụng Cả ngày (1.0 công/ngày làm việc).
                                  </span>
                                ) : abs?.allowHalfDay === false ? (
                                  <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block">
                                    * Loại nghỉ này quy định chỉ áp dụng cho nguyên ngày (không hỗ trợ 0.5 công).
                                  </span>
                                ) : isNightLeaveShift && activeSessionInfo.workHalfHint ? (
                                  <span className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 block">
                                    * {activeSessionInfo.workHalfHint} (vẫn tính đủ phụ cấp ca đêm trên giờ thực làm).
                                  </span>
                                ) : null}
                              </>
                            );
                          })()}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold block text-slate-700 dark:text-slate-200">Chế độ lương &amp; tính công:</label>
                            <span className="text-[10px] text-slate-400 font-medium">Tự động gắn theo loại nghỉ</span>
                          </div>
                          <div className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-between shadow-2xs">
                            <div className="flex items-center gap-1.5">
                              <CheckCircle size={15} weight="bold" className="text-slate-500 shrink-0" />
                              <span>
                                {leaveIsPaid
                                  ? "Hưởng 100% lương DN (Ghi nhận đủ công hưởng lương)"
                                  : leaveAbsCode === "OM"
                                  ? "Hưởng trợ cấp BHXH (Doanh nghiệp không chi trả lương)"
                                  : "Không hưởng lương DN (Ghi nhận 0 công tính lương)"}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white shrink-0 font-bold tabular-nums">
                              {leaveIsPaid ? `+${leaveDayCount} công` : "0 công"}
                            </span>
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold block text-slate-700 dark:text-slate-200">Lý do nghỉ vắng:</label>
                            <span className="text-[10px] text-slate-400">Gợi ý lý do chuẩn:</span>
                          </div>
                          {/* Gợi ý lý do chuẩn mực hành chính (Quick tags cuộn ngang 1 dòng) */}
                          <div className="flex items-center gap-1.5 overflow-x-auto py-1 mb-1.5 no-scrollbar whitespace-nowrap">
                            {leaveAbsCode === "P" && (
                              <>
                                {["Việc gia đình", "Nghỉ ngơi tái tạo sức lao động", "Giải quyết việc cá nhân", "Khám sức khỏe"].map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setLeaveReason(tag)}
                                    className="text-[11px] px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0 inline-flex items-center"
                                  >
                                    + {tag}
                                  </button>
                                ))}
                              </>
                            )}
                            {leaveAbsCode === "CT" && (
                              <>
                                {["Làm việc với khách hàng", "Khảo sát dự án", "Tham dự đào tạo / hội thảo"].map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setLeaveReason(tag)}
                                    className="text-[11px] px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0 inline-flex items-center"
                                  >
                                    + {tag}
                                  </button>
                                ))}
                              </>
                            )}
                            {leaveAbsCode !== "P" && leaveAbsCode !== "CT" && (
                              <>
                                {["Việc gia đình", "Khám chữa bệnh", "Việc cá nhân đột xuất"].map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setLeaveReason(tag)}
                                    className="text-[11px] px-3 py-1.5 min-h-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0 inline-flex items-center"
                                  >
                                    + {tag}
                                  </button>
                                ))}
                              </>
                            )}
                          </div>
                          <textarea
                            rows={2}
                            value={leaveReason}
                            onChange={(e) => setLeaveReason(e.target.value)}
                            placeholder={
                              leaveAbsCode === "CT"
                                ? "Mục đích công tác, địa điểm, lịch trình làm việc với khách hàng/đối tác..."
                                : leaveAbsCode === "P"
                                ? "Lý do xin nghỉ phép năm (việc gia đình, nghỉ ngơi, việc cá nhân...)"
                                : leaveAbsCode === "OM"
                                ? "Tình trạng sức khỏe, thông tin giấy khám hoặc chứng từ nghỉ hưởng BHXH..."
                                : "Nhập lý do chi tiết..."
                            }
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium text-xs focus:ring-2 focus:ring-slate-400/20 focus:border-slate-600 transition-all resize-none"
                          />
                          {/* Chỉ dẫn chứng từ theo chuẩn Luật BHXH khi nghỉ ốm đau/thai sản */}
                          {(leaveAbsCode === "OM" || leaveAbsCode === "TS") && (
                            <div className="mt-1 text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 rounded-lg flex items-center justify-between gap-1.5">
                              <span className="truncate">
                                📋 <strong>Hồ sơ BHXH:</strong> Nộp Mẫu C65-HD hoặc Giấy ra viện cho Kế toán
                              </span>
                              <span className="font-mono text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 shrink-0 font-bold">
                                Luật BHXH
                              </span>
                            </div>
                          )}
                          {/* Gợi ý lý do nhân viên gửi nếu có */}
                          {(() => {
                            const targetEmp = employees.find((e) => e.id === leaveEmpId);
                            const activeAbs = absenceRecords.find(
                              (a) =>
                                (a.employeeId === leaveEmpId ||
                                  (targetEmp?.employee_code && (a.employeeCode || "").trim().toLowerCase() === targetEmp.employee_code.trim().toLowerCase())) &&
                                a.fromDate <= leaveToDate &&
                                a.toDate >= leaveFromDate &&
                                a.reason &&
                                !a.reason.includes("Hệ thống phát hiện tự động") &&
                                a.reason !== leaveReason
                            );
                            if (activeAbs?.reason) {
                              return (
                                <button
                                  type="button"
                                  onClick={() => setLeaveReason(activeAbs.reason)}
                                  className="mt-1.5 text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer w-full text-left hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                                  title="Bấm để điền lại lý do nhân viên đã gửi"
                                >
                                  <ChatText size={13} weight="bold" className="text-slate-500 shrink-0" />
                                  <span className="truncate">Lý do nhân viên gửi: <strong className="underline decoration-slate-400 underline-offset-2">&ldquo;{activeAbs.reason}&rdquo;</strong></span>
                                </button>
                              );
                            }
                            if (activeAbsenceItemId && activeAbsenceItemId.startsWith("unpunched_")) {
                              return (
                                <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1.5 rounded-lg flex items-center gap-1.5">
                                  <Info size={13} className="text-slate-400 shrink-0" />
                                  <span>Chưa có giải trình từ nhân viên (Vắng máy phát hiện tự động)</span>
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        {/* TỔNG KẾT SỐ NGÀY DUYỆT & TRỪ PHÉP (EXECUTIVE LEAVE SUMMARY - CHUẨN ĐIỀU 113 BLLĐ 2019) */}
                        {(() => {
                          let dayCount = 1;
                          if (leaveFromDate && leaveToDate) {
                            const d1 = new Date(leaveFromDate);
                            const d2 = new Date(leaveToDate);
                            if (!isNaN(d1.getTime()) && !isNaN(d2.getTime()) && d2 >= d1) {
                              const cur = new Date(d1);
                              const end = new Date(d2);
                              cur.setHours(0, 0, 0, 0);
                              end.setHours(0, 0, 0, 0);
                              let workDays = 0;
                              while (cur <= end) {
                                const dayOfWeek = cur.getDay(); // 0: Chủ Nhật
                                // Theo Điều 113 BLLĐ 2019, ngày phép năm loại trừ ngày nghỉ hàng tuần (Chủ Nhật)
                                if (leaveAbsCode === "P") {
                                  if (dayOfWeek !== 0) workDays++;
                                } else {
                                  workDays++;
                                }
                                cur.setDate(cur.getDate() + 1);
                              }
                              dayCount = Math.max(1, workDays) * (leaveSession === "Cả ngày" ? 1 : 0.5);
                            }
                          }
                          return (
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-xs flex items-center justify-between gap-2 shadow-2xs">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <Info size={15} weight="bold" className="text-slate-500 shrink-0" />
                                <span className="text-slate-700 dark:text-slate-300 truncate">
                                  Tổng thời gian: <strong className="font-mono text-slate-900 dark:text-white font-bold">{dayCount} ngày</strong>
                                  {leaveAbsCode === "P" && (
                                    <span className="text-slate-500 font-normal"> (Trừ {dayCount} ngày phép)</span>
                                  )}
                                  {leaveAbsCode !== "P" && (
                                    <span className="text-slate-400 dark:text-slate-500 font-normal"> (Không trừ phép)</span>
                                  )}
                                </span>
                              </div>
                              <span className="font-bold text-[11px] px-2 py-0.5 rounded-md font-mono shrink-0 border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
                                {leaveIsPaid ? `+${dayCount} công lương` : "0 công lương"}
                              </span>
                            </div>
                          );
                        })()}

                      </div>

                      {/* Sticky Footer: Thanh hành động cố định ở đáy modal/drawer với đệm an toàn Safe-Area */}
                      <div className="p-3 sm:p-4 pb-6 sm:pb-4 border-t border-slate-100 dark:border-slate-800 bg-white/95 dark:bg-slate-850/95 backdrop-blur-xs flex items-center justify-end gap-2.5 shrink-0 safe-area-bottom">
                        <button
                          type="button"
                          onClick={() => {
                            setIsLeaveDrawerOpen(false);
                            setActiveAbsenceItemId(null);
                          }}
                          className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all active:scale-95 cursor-pointer"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateAbsenceRecord}
                          disabled={isSubmittingLeave}
                          className="flex-1 sm:flex-initial px-5 py-2.5 min-h-[44px] rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-xs flex items-center justify-center gap-2 active:scale-95 bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border border-slate-900 dark:border-white disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          <CheckCircle size={16} weight="bold" />
                          <span>
                            {isSubmittingLeave
                              ? "Đang lưu..."
                              : isAdmin
                              ? "Duyệt & Chấm Công Vắng"
                              : leaveAbsCode === "CT"
                              ? "Gửi Đề Xuất Công Tác"
                              : leaveAbsCode === "P"
                              ? "Gửi Đơn Xin Nghỉ Phép"
                              : leaveAbsCode === "OM"
                              ? "Gửi Đơn Nghỉ Hưởng BHXH"
                              : "Gửi Đơn Xin Nghỉ"}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL 1: QUẢN LÝ SỬA ĐỔI CA LÀM VIỆC & GIỜ CHẤM CÔNG (Manager Shift Override) */}
        {/* ===================================================================== */}
        {editingShiftRow && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 to-indigo-50/50 dark:from-slate-800 dark:to-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
                    <PencilSimple size={18} weight="bold" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Điều Chỉnh Ca & Giờ Chấm Công
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Sửa ca hoặc thời gian vào/ra để hệ thống tính lại công chuẩn xác
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingShiftRow(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Thông tin nhân viên & ngày */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Nhân viên:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      [{editingShiftRow.employeeCode}] {editingShiftRow.employeeName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Phòng ban:</span>
                    <span className="text-slate-700 dark:text-slate-300">{editingShiftRow.department}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Ngày chấm công:</span>
                    <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                      {editingShiftRow.dateDisplay} ({editingShiftRow.dayOfWeek})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Ca được xếp lịch:</span>
                    <span className="font-semibold text-purple-700 dark:text-purple-300">
                      {editingShiftRow.scheduledShiftCode} ({editingShiftRow.scheduledShiftTime || "Không có"})
                    </span>
                  </div>
                </div>

                {/* Cảnh báo lỗi hiện tại (nếu có) */}
                {editingShiftRow.mismatchError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-start gap-2.5">
                    <WarningCircle size={18} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block text-rose-900 dark:text-rose-200 font-bold">
                        {editingShiftRow.mismatchError.title}
                      </strong>
                      <span className="text-rose-700 dark:text-rose-300 text-[11px]">
                        {editingShiftRow.mismatchError.message}
                      </span>
                    </div>
                  </div>
                )}

                {/* Form chỉnh sửa */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                      Ca làm việc áp dụng mới:
                    </label>
                    <select
                      value={editShiftCode}
                      onChange={(e) => setEditShiftCode(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500 outline-hidden"
                    >
                      {shifts.map((s) => (
                        <option key={s.id} value={s.code}>
                          [{s.code}] {s.name} ({s.firstHalfStart.slice(0, 5)} - {s.secondHalfEnd.slice(0, 5)}) - {s.workHours}h công
                        </option>
                      ))}
                      <option value="OFF">[OFF] Ngày nghỉ tuần / Nghỉ lễ</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                        Giờ vào thực tế (hh:mm):
                      </label>
                      <input
                        type="time"
                        value={editTimeIn}
                        onChange={(e) => setEditTimeIn(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-emerald-700 dark:text-emerald-400 font-bold focus:ring-2 focus:ring-blue-500 outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                        Giờ ra thực tế (hh:mm):
                      </label>
                      <input
                        type="time"
                        value={editTimeOut}
                        onChange={(e) => setEditTimeOut(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-blue-700 dark:text-blue-400 font-bold focus:ring-2 focus:ring-blue-500 outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                      Ghi chú / Lý do điều chỉnh của Quản lý:
                    </label>
                    <textarea
                      rows={2}
                      value={editManagerNote}
                      onChange={(e) => setEditManagerNote(e.target.value)}
                      placeholder="Ví dụ: Đổi ca theo sự đồng ý của quản lý, nhân viên quên quẹt thẻ ra..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={() => setEditingShiftRow(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditShift}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer hover:shadow-md"
                >
                  <FloppyDisk size={14} weight="bold" />
                  <span>Lưu Sửa Đổi & Tính Lại Công</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* MODAL 2: GỬI NHẮC NHỞ NHÂN VIÊN VỀ LỖI GIỜ CA (Manager Send Reminder) */}
        {/* ===================================================================== */}
        {remindingRow && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-purple-50/50 to-pink-50/50 dark:from-slate-800 dark:to-slate-800/80">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-600 text-white shadow-xs">
                    <Bell size={18} weight="bold" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      Gửi Nhắc Nhở Lỗi Giờ Ca
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Gửi thông báo đến nhân viên về sự cố chấm công không đúng ca
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRemindingRow(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Thông tin nhân viên & ngày */}
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Gửi đến:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      [{remindingRow.employeeCode}] {remindingRow.employeeName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Ngày vi phạm:</span>
                    <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                      {remindingRow.dateDisplay} ({remindingRow.dayOfWeek})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-500 dark:text-slate-400">Sự cố ghi nhận:</span>
                    <span className="font-semibold text-rose-700 dark:text-rose-300">
                      {remindingRow.mismatchError?.title || "Không khớp ca làm việc"}
                    </span>
                  </div>
                </div>

                {/* Nội dung tin nhắn nhắc nhở */}
                <div className="space-y-2">
                  <label className="font-semibold block text-slate-700 dark:text-slate-200">
                    Nội dung thông báo gửi nhân viên:
                  </label>
                  <textarea
                    rows={6}
                    value={remindMessage}
                    onChange={(e) => setRemindMessage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-sans text-xs focus:ring-2 focus:ring-purple-500 outline-hidden leading-relaxed"
                  />
                </div>

                {/* Checkbox đăng bảng tin thông báo nội bộ */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900/50 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remindPostAnnouncement}
                    onChange={(e) => setRemindPostAnnouncement(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-purple-600 border-slate-300 focus:ring-0 cursor-pointer"
                  />
                  <div className="text-[11px]">
                    <strong className="block text-purple-950 dark:text-purple-200 font-bold">
                      Đồng thời đẩy vào Bảng Thông Báo Nội Bộ
                    </strong>
                    <span className="text-purple-700 dark:text-purple-300">
                      Nhân viên mở app trên điện thoại tại mục Thông Báo sẽ thấy ngay tin nhắn này để kịp thời phản hồi.
                    </span>
                  </div>
                </label>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
                <button
                  type="button"
                  onClick={() => setRemindingRow(null)}
                  disabled={isSendingReminder}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={handleSendReminder}
                  disabled={isSendingReminder}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer hover:shadow-md disabled:opacity-50"
                >
                  <PaperPlaneTilt size={14} weight="bold" />
                  <span>{isSendingReminder ? "Đang gửi..." : "Gửi Nhắc Nhở"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: XÁC NHẬN XÓA BẢN GHI CHẤM CÔNG THÔ (Audit Trail Protection) */}
        {rawLogToDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Xác nhận xóa bản ghi chấm công thô
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bảo toàn chuẩn mực kiểm toán nhân sự (System of Record Integrity)
                  </p>
                </div>
              </div>

              {/* Hộp cảnh báo nguyên tắc an toàn dữ liệu */}
              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                <p className="font-semibold mb-1">⚠️ Lưu ý kiểm toán pháp lý:</p>
                <p>
                  Đây là Dữ liệu thô từ máy chấm công. Mọi thao tác xóa đều được hệ thống ghi nhận vào{" "}
                  <strong>Nhật ký kiểm toán (Audit Trail)</strong> kèm tài khoản Admin thực hiện và lý do giải trình.
                </p>
              </div>

              {/* Thông tin bản ghi cần xóa */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Nhân viên:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    [{rawLogToDelete.employeeCode}] {rawLogToDelete.employeeName} ({rawLogToDelete.department})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Thời gian quẹt:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {rawLogToDelete.date} lúc {rawLogToDelete.time}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Trạng thái / Thiết bị:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {rawLogToDelete.machineStatus} • {rawLogToDelete.device || "QR Chấm Công"}
                  </span>
                </div>
              </div>

              {/* Ô nhập lý do kiểm toán */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Lý do xóa bản ghi <span className="text-rose-500">* (Bắt buộc)</span>:
                </label>
                <textarea
                  rows={3}
                  value={deleteRawReason}
                  onChange={(e) => {
                    setDeleteRawReason(e.target.value);
                    setDeleteRawReasonError(null);
                  }}
                  placeholder="Ví dụ: Nhân viên vô tình quẹt đúp 2 lần lúc vào ca; Thiết bị bị lỗi gửi lặp bản ghi; Đối soát biên bản vi phạm..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-slate-900 dark:text-white placeholder:text-slate-400"
                />
                {deleteRawReasonError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {deleteRawReasonError}
                  </p>
                )}
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setRawLogToDelete(null);
                    setDeleteRawReason("");
                    setDeleteRawReasonError(null);
                  }}
                  disabled={isDeletingRawLog}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteRawLog}
                  disabled={isDeletingRawLog}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  <Trash size={14} weight="bold" />
                  <span>{isDeletingRawLog ? "Đang xử lý..." : "Xác nhận xóa & Ghi nhật ký"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 4: XEM CHI TIẾT KIỂM TOÁN BẢN GHI THÔ (Audit Metadata Detail) */}
        {rawLogDetailModal && (() => {
          const isAbsentDay = Boolean(
            selectedRowForDetail?.isUnexcusedAbsence ||
            (selectedRowForDetail && !selectedRowForDetail.inTime && !selectedRowForDetail.outTime && !selectedRowForDetail.isDayOff) ||
            (!selectedRowForDetail?.inTime && !selectedRowForDetail?.outTime && rawLogDetailModal.time === "--:--")
          );

          let dayName = "";
          try {
            const d = new Date(rawLogDetailModal.date + "T00:00:00");
            const days = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
            dayName = days[d.getDay()] || "";
          } catch {
            dayName = "";
          }

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
              role="dialog"
              aria-modal="true"
            >
              <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      <CalendarCheck size={18} weight="bold" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Chi tiết bản ghi chấm công
                      </h3>
                      <p className="text-[11px] text-slate-500">Thông tin quẹt thẻ & dữ liệu kiểm toán</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setRawLogDetailModal(null);
                      setSelectedRowForDetail(null);
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <X size={14} weight="bold" />
                  </button>
                </div>

                <div className="space-y-2 text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-500">Ngày:</span>
                    <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
                      <span>{dayName ? `${dayName}, ${formatDateVN(rawLogDetailModal.date)}` : formatDateVN(rawLogDetailModal.date)}</span>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">ID Bản ghi (System ID):</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 select-all font-semibold">
                        {rawLogDetailModal.id}
                      </span>
                    </div>
                  )}
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Nhân viên:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    [{rawLogDetailModal.employeeCode}] {rawLogDetailModal.employeeName}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Phòng ban:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {rawLogDetailModal.department}
                  </span>
                </div>
                {selectedRowForDetail && (
                  <>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Giờ vào hiện tại:</span>
                      {selectedRowForDetail.inTime ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {selectedRowForDetail.inTime}
                        </span>
                      ) : (
                        <span className="font-sans italic text-slate-400 dark:text-slate-500 font-normal">
                          — (Chưa có)
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Giờ ra hiện tại:</span>
                      {selectedRowForDetail.outTime ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {selectedRowForDetail.outTime}
                        </span>
                      ) : (
                        <span className="font-sans italic text-slate-400 dark:text-slate-500 font-normal">
                          — (Chưa có)
                        </span>
                      )}
                    </div>
                    {selectedRowForDetail.pairs && selectedRowForDetail.pairs.length > 1 && (
                      <div className="flex justify-between items-start py-1.5">
                        <span className="text-slate-500">Chi tiết các cặp Vào - Ra:</span>
                        <div className="flex flex-col items-end gap-1 font-mono text-xs text-slate-800 dark:text-slate-200">
                          {selectedRowForDetail.pairs.map((pr, idx) => (
                            <span key={`modal_pair_${idx}`} className="tabular-nums">
                              Lượt {idx + 1}: <strong>{pr.inTime}</strong> → <strong>{pr.outTime || "Chưa ra"}</strong>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Tổng khoảng thời gian (Vào → Ra):</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {selectedRowForDetail.durationText}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Ca phân công theo lịch:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                        [{selectedRowForDetail.scheduledShiftCode || "HC"}] {selectedRowForDetail.scheduledShiftName || "Hành chính"} [{selectedRowForDetail.scheduledTimeRange || "08:00 - 17:00"}]
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Ca nhận diện thực tế:</span>
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                        {isAbsentDay ? (
                          <span className="font-sans italic text-slate-400 dark:text-slate-500 font-normal">
                            Không phát sinh (Chưa vào ca)
                          </span>
                        ) : selectedRowForDetail.isUnscheduledOt ? (
                          <span className="text-slate-800 dark:text-slate-200 font-semibold">
                            {selectedRowForDetail.isNightWork ? "Tăng ca ban đêm (Ngoài ca)" : "Làm việc ngoài ca phân công"}
                          </span>
                        ) : (
                          `[${selectedRowForDetail.actualShiftCode || selectedRowForDetail.shiftCode || "HC"}] ${selectedRowForDetail.actualShiftName || "Hành chính"} [${selectedRowForDetail.actualTimeRange || "08:00 - 17:00"}]`
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Giờ công chuẩn (đã trừ nghỉ trưa):</span>
                      {isAbsentDay ? (
                        <span className="font-mono font-semibold text-rose-600 dark:text-rose-400">
                          0h (Vắng chưa có đơn)
                        </span>
                      ) : selectedRowForDetail.standardMinutes > 0 ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                          {selectedRowForDetail.standardHoursText}{" "}
                          <span className="font-normal text-[11px] text-slate-500">
                            {selectedRowForDetail.standardMinutes >= 450 ? "(1.0 công chuẩn)" : ""}
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono font-medium text-slate-500 tabular-nums">
                          {selectedRowForDetail.standardHoursText || "0h"}
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Làm thêm giờ (OT):</span>
                      {selectedRowForDetail.otMinutes > 0 ? (
                        <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums text-right">
                          {selectedRowForDetail.otHoursText}{" "}
                          <span className="font-normal text-[11px] text-slate-500">
                            ({selectedRowForDetail.isNightWork ? "OT Đêm ≥ 210% theo Điều 98 BLLĐ" : "OT Ngày 150%"}) - Miễn thuế TNCN phụ trội
                          </span>
                        </span>
                      ) : (
                        <span className="font-mono font-medium text-slate-500 tabular-nums">0h</span>
                      )}
                    </div>
                    {selectedRowForDetail.shiftNote && (
                      <div className="flex justify-between py-1.5 gap-2">
                        <span className="text-slate-500 shrink-0">Ghi chú đối soát ca:</span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium text-right max-w-[260px] break-words leading-tight" title={selectedRowForDetail.shiftNote}>
                          {selectedRowForDetail.shiftNote}
                        </span>
                      </div>
                    )}
                    {selectedRowForDetail.isOverLimit12h && (
                      <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/50 text-rose-800 dark:text-rose-200 text-xs my-1.5">
                        <div className="flex items-start gap-1.5 font-bold mb-1 text-rose-700 dark:text-rose-300">
                          <WarningCircle size={15} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                          <span>Cảnh báo vi phạm Điều 107 Bộ luật Lao động 2019:</span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-rose-600 dark:text-rose-400">
                          {selectedRowForDetail.legalWarning || "Tổng số giờ làm việc trong ngày vượt quá trần tối đa 12 giờ/ngày. Rủi ro bị xử phạt từ 20 đến 75 triệu đồng theo Nghị định 12/2022/NĐ-CP."}
                        </p>
                      </div>
                    )}
                  </>
                )}
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Thiết bị ghi nhận:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {isAbsentDay
                      ? "— (Chưa ghi nhận thiết bị)"
                      : rawLogDetailModal.device && rawLogDetailModal.device !== "-"
                      ? rawLogDetailModal.device
                      : "QR Chấm Công"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Phương thức xác thực:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {isAbsentDay ? "— (Chưa xác thực)" : rawLogDetailModal.verifyType || "Mã QR Động"}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-slate-500">Nguồn dữ liệu:</span>
                  {isAbsentDay ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      <Cpu size={12} className="text-slate-500 shrink-0" />
                      <span>Hệ thống tự động phát hiện</span>
                    </span>
                  ) : rawLogDetailModal.source === "manual" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      <Pencil size={11} className="text-slate-600 dark:text-slate-400 shrink-0" />
                      <span>Hiệu chỉnh thủ công (Manual)</span>
                    </span>
                  ) : rawLogDetailModal.source === "web" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      <MonitorIcon className="w-3 h-3 text-slate-600 dark:text-slate-400 shrink-0" />
                      <span>Cổng Web (Portal)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      <Cpu size={12} className="text-slate-500 shrink-0" />
                      <span>Thiết bị phần cứng (Machine)</span>
                    </span>
                  )}
                </div>
                {rawLogDetailModal.note && rawLogDetailModal.note.trim() !== selectedRowForDetail?.shiftNote?.trim() && (
                  <div className="flex justify-between items-center py-1.5 gap-2">
                    <span className="text-slate-500 shrink-0">Ghi chú nghiệp vụ:</span>
                    <span className="text-slate-700 dark:text-slate-300 font-medium text-right max-w-[240px] break-words leading-tight" title={rawLogDetailModal.note}>
                      {rawLogDetailModal.note}
                    </span>
                  </div>
                )}

                {/* Chỉ báo nghiệp vụ ngày vắng cho người lao động */}
                {!isAdmin && isAbsentDay && (
                  <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs flex items-center gap-2">
                    <NotePencil size={16} weight="bold" className="text-slate-500 shrink-0" />
                    <span className="text-[11px] font-medium leading-tight">
                      Ngày này chưa phát sinh dữ liệu chấm công. Bạn có thể bấm nút bên dưới để tạo đơn xin nghỉ hoặc giải trình công.
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                {isAdmin ? (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedRowForDetail) {
                          handleOpenAdjustPunchModal(selectedRowForDetail);
                        } else {
                          handleOpenAdjustPunchModalFromLog(rawLogDetailModal);
                        }
                        setRawLogDetailModal(null);
                        setSelectedRowForDetail(null);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border border-slate-900 dark:border-white shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      <Pencil size={13} className="shrink-0" />
                      <span>Điều chỉnh giờ vào / ra</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRawLogDetailModal(null);
                        setSelectedRowForDetail(null);
                      }}
                      className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                ) : isAbsentDay ? (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const targetDate = rawLogDetailModal.date;
                        const targetEmpId = rawLogDetailModal.employeeId || selectedRowForDetail?.employeeId || "";

                        // Đóng modal chi tiết
                        setRawLogDetailModal(null);
                        setSelectedRowForDetail(null);

                        // Chuyển sang Tab "cham-cong-vang" (Đơn từ & Giải trình)
                        setActiveTab("cham-cong-vang");

                        // Nạp thông tin ngày và nhân viên vào Form Drawer
                        setLeaveFromDate(targetDate);
                        setLeaveToDate(targetDate);
                        setLeaveSession("Cả ngày");
                        if (targetEmpId) setLeaveEmpId(targetEmpId);

                        // Gợi ý loại đơn và lý do theo trạng thái thực tế
                        setLeaveAbsCode("P");
                        setLeaveIsPaid(true);
                        setLeaveReason(`Xin nghỉ phép ngày ${formatDateVN(targetDate)}`);

                        // Mở Drawer biểu mẫu
                        setActiveAbsenceItemId(null);
                        setIsLeaveDrawerOpen(true);

                        showToast(`Đã mở biểu mẫu đơn cho ngày ${formatDateVN(targetDate)}!`);
                      }}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5 border border-slate-900 dark:border-white shadow-xs cursor-pointer transition-all active:scale-95"
                    >
                      <NotePencil size={15} weight="bold" />
                      <span>Tạo Đơn Xin Nghỉ / Giải Trình</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRawLogDetailModal(null);
                        setSelectedRowForDetail(null);
                      }}
                      className="py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRawLogDetailModal(null);
                      setSelectedRowForDetail(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

        {/* MODAL ĐIỀU CHỈNH GIỜ VÀO / RA (ADMIN OVERRIDE) */}
        {adjustPunchModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
              {/* HEADER */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    <Pencil size={18} className="text-slate-700 dark:text-slate-300" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Điều chỉnh giờ chấm công Vào / Ra
                    </h3>
                    <p className="text-[11px] text-slate-500">Bổ sung hoặc sửa giờ khi nhân viên quên chấm công</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAdjustPunchModal((prev) => ({ ...prev, isOpen: false }))}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>

              {/* THÔNG TIN NHÂN SỰ & NGÀY CÔNG */}
              <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl p-3 border border-slate-200/80 dark:border-slate-800 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Nhân viên:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    [{adjustPunchModal.employeeCode}] {adjustPunchModal.employeeName}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Phòng ban:</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {adjustPunchModal.department || "Toàn công ty"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Ngày làm việc:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                    {adjustPunchModal.dayOfWeek ? `${adjustPunchModal.dayOfWeek}, ` : ""}{adjustPunchModal.date}
                  </span>
                </div>
              </div>

              {/* TỰ ĐỘNG XÁC ĐỊNH CA THEO NGỮ CẢNH & GỢI Ý GIỜ THÍCH ỨNG (CONTEXT-AWARE SHIFT RESOLUTION & PRESETS) */}
              {(() => {
                const empDateObj = adjustPunchModal.date
                  ? new Date(adjustPunchModal.date + "T00:00:00")
                  : new Date();
                const modalApprovedAbs = absenceRecords.find((ar) => {
                  if (ar.status !== "Đã duyệt") return false;
                  const matchEmp = doesEmployeeMatchPunch(
                    { id: adjustPunchModal.employeeId, employee_code: adjustPunchModal.employeeCode },
                    { employee_id: ar.employeeId, employee_code: ar.employeeCode }
                  );
                  return matchEmp && ar.fromDate <= adjustPunchModal.date && adjustPunchModal.date <= ar.toDate;
                });
                const empShiftRes = getEmployeeShiftForDate(
                  adjustPunchModal.employeeId,
                  empDateObj,
                  adjustPunchModal.inTime,
                  adjustPunchModal.outTime,
                  adjustPunchModal.employeeCode,
                  modalApprovedAbs
                    ? {
                        session: modalApprovedAbs.session || "Cả ngày",
                        workWeight: modalApprovedAbs.session === "Buổi sáng" || modalApprovedAbs.session === "Buổi chiều" ? 0.5 : 1.0,
                        isPaidLeave: modalApprovedAbs.isPaidLeave !== false,
                      }
                    : null
                );

                const autoShift = empShiftRes?.shiftObj || empShiftRes?.scheduledShiftObj || shifts.find((s) => s.code === "HC") || shifts[0];
                const previewSuppStart = sanitizeTime24hOnBlur(adjustSuppStartTime) || "14:00:00";
                const previewSuppEnd = sanitizeTime24hOnBlur(adjustSuppEndTime) || "18:00:00";
                const customSuppRaw =
                  adjustIsSupplemental && adjustSuppStartTime && adjustSuppEndTime
                    ? buildSupplementalShiftInfo({
                        id: "preview-cbs",
                        employeeId: adjustPunchModal.employeeId,
                        employeeCode: adjustPunchModal.employeeCode,
                        date: adjustPunchModal.date,
                        startTime: previewSuppStart,
                        endTime: previewSuppEnd,
                        shiftCode: "CBS",
                        shiftName: "Ca bổ sung",
                      })
                    : null;
                const customSuppErpShift: ErpShift | null = customSuppRaw
                  ? {
                      ...autoShift,
                      id: customSuppRaw.id,
                      code: customSuppRaw.code,
                      name: customSuppRaw.name,
                      firstHalfStart: customSuppRaw.firstHalfStart,
                      firstHalfEnd: customSuppRaw.firstHalfEnd,
                      firstHalfMinutes: Math.round(((customSuppRaw.workHours || 4) * 60) / 2),
                      secondHalfStart: customSuppRaw.secondHalfStart,
                      secondHalfEnd: customSuppRaw.secondHalfEnd,
                      secondHalfMinutes: Math.round(((customSuppRaw.workHours || 4) * 60) / 2),
                      workHours: customSuppRaw.workHours,
                      allowLateMinutes: customSuppRaw.allowLateMinutes ?? 5,
                      allowEarlyMinutes: customSuppRaw.allowEarlyMinutes ?? 5,
                      minOtBeforeShift: customSuppRaw.minOtBeforeShift ?? 60,
                      minOtAfterShift: customSuppRaw.minOtAfterShift ?? 30,
                      otStartTimeBeforeShift: customSuppRaw.otStartTimeBeforeShift || customSuppRaw.firstHalfStart,
                      otStartTimeAfterShift: customSuppRaw.otStartTimeAfterShift || customSuppRaw.secondHalfEnd,
                      detectStart: customSuppRaw.detectStart || customSuppRaw.firstHalfStart,
                      detectEnd: customSuppRaw.detectEnd || customSuppRaw.secondHalfEnd,
                      breakTotalMinutes: 0,
                    }
                  : null;
                const activeShift =
                  customSuppErpShift ||
                  (adjustSelectedShiftCode && shifts.find((s) => s.code === adjustSelectedShiftCode)) ||
                  autoShift;

                const start = activeShift.firstHalfStart || "08:00:00";
                const end = activeShift.secondHalfEnd || "17:00:00";

                // Chip gợi ý thông minh cho Giờ Vào (Check-in) theo ca làm việc
                const inPresets = [
                  addMinutesToTime(start, -30),
                  start,
                  addMinutesToTime(start, 30),
                ];

                // Chip gợi ý thông minh cho Giờ Ra (Check-out) theo ca làm việc (chuẩn hóa 3 mốc đối xứng)
                const outPresets = [
                  addMinutesToTime(end, -30),
                  end,
                  addMinutesToTime(end, 30),
                ];

                const modalPairs =
                  adjustPunchModal.pairs && adjustPunchModal.pairs.length > 0
                    ? adjustPunchModal.pairs
                    : [{ inTime: adjustPunchModal.inTime, outTime: adjustPunchModal.outTime }];
                const isMultiPairModal = modalPairs.length > 1;
                const firstHalfEnd = activeShift.firstHalfEnd || "11:30:00";
                const secondHalfStart = activeShift.secondHalfStart || "13:00:00";

                const updatePairField = (pairIdx: number, field: "inTime" | "outTime", value: string) => {
                  setAdjustPunchModal((prev) => {
                    const base = prev.pairs.length > 0 ? [...prev.pairs] : [{ inTime: prev.inTime, outTime: prev.outTime }];
                    base[pairIdx] = { ...base[pairIdx], [field]: value };
                    return {
                      ...prev,
                      pairs: base,
                      inTime: base[0]?.inTime || "",
                      outTime: base[base.length - 1]?.outTime || "",
                    };
                  });
                };

                // Tính tổng thời lượng dự kiến (cộng dồn nhiều cặp nếu có >= 2 cặp)
                let duration: ReturnType<typeof calculateAdjustDuration> = null;
                const standardShiftMinutes =
                  ((activeShift?.firstHalfMinutes || 0) + (activeShift?.secondHalfMinutes || 0)) ||
                  ((activeShift?.workHours || 8) * 60) ||
                  480;
                const halfShiftMinutes = Math.round(standardShiftMinutes / 2);

                const missingTurnWarnings: string[] = [];
                if (isMultiPairModal) {
                  let sumMins = 0;
                  let hasValidPair = false;
                  let hasInvalidPair = false;
                  modalPairs.forEach((pr, idx) => {
                    if (pr.inTime && pr.outTime) {
                      const dPr = calculateAdjustDuration(pr.inTime, pr.outTime);
                      if (dPr && !dPr.isValid) {
                        hasInvalidPair = true;
                      } else if (dPr?.isValid) {
                        sumMins += dPr.diffMinutes;
                        hasValidPair = true;
                      }
                    } else if (!pr.inTime && pr.outTime) {
                      missingTurnWarnings.push(`Thiếu giờ Vào (Lượt ${idx + 1})`);
                      if (activeShift?.singlePunchCounted) {
                        sumMins += halfShiftMinutes;
                      }
                    } else if (pr.inTime && !pr.outTime) {
                      missingTurnWarnings.push(`Thiếu giờ Ra (Lượt ${idx + 1})`);
                      if (activeShift?.singlePunchCounted) {
                        sumMins += halfShiftMinutes;
                      }
                    }
                  });
                  if (hasInvalidPair) {
                    duration = { isValid: false, text: "Giờ ra sớm hơn giờ vào!" };
                  } else if (hasValidPair) {
                    const h = Math.floor(sumMins / 60);
                    const m = sumMins % 60;
                    duration = {
                      isValid: true,
                      diffMinutes: sumMins,
                      text: `${h}h ${m.toString().padStart(2, "0")}m`,
                    };
                  }
                } else {
                  duration = calculateAdjustDuration(modalPairs[0].inTime, modalPairs[0].outTime);
                }

                const hasIn = Boolean(modalPairs[0]?.inTime);
                const hasOut = Boolean(modalPairs[modalPairs.length - 1]?.outTime);
                const hasBoth = isMultiPairModal
                  ? modalPairs.some((pr) => Boolean(pr.inTime && pr.outTime))
                  : hasIn && hasOut;

                // 1. Trạng thái quẹt thẻ (Đủ 2 mốc hay thiếu mốc)
                let punchBadge: React.ReactNode = null;
                if (isMultiPairModal && missingTurnWarnings.length > 0 && duration?.isValid) {
                  punchBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                      <WarningCircle size={11} weight="fill" className="text-amber-500" />
                      {missingTurnWarnings[0]}
                    </span>
                  );
                } else if (hasBoth) {
                  if (duration?.isValid) {
                    punchBadge = (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        <Check size={11} weight="bold" className="text-blue-600 dark:text-blue-400" />
                        Đủ 2 mốc Vào/Ra
                      </span>
                    );
                  } else {
                    punchBadge = (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300">
                        <XCircle size={11} weight="fill" className="text-rose-500" />
                        Giờ không hợp lệ
                      </span>
                    );
                  }
                } else if (hasIn) {
                  punchBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                      <WarningCircle size={11} weight="fill" className="text-amber-500" />
                      Thiếu giờ Ra
                    </span>
                  );
                } else if (hasOut) {
                  punchBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300">
                      <WarningCircle size={11} weight="fill" className="text-amber-500" />
                      Thiếu giờ Vào
                    </span>
                  );
                } else {
                  punchBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                      Chưa có giờ vào / ra
                    </span>
                  );
                }

                // 2. Trạng thái công (Đánh giá thời lượng làm việc so với ca tiêu chuẩn)
                let workBadge: React.ReactNode = null;
                if (hasBoth) {
                  if (!duration?.isValid) {
                    workBadge = (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300">
                        <XCircle size={11} weight="fill" className="text-rose-500" />
                        Không thể tính công
                      </span>
                    );
                  } else {
                    const diffMin = duration.diffMinutes ?? 0;
                    if (diffMin >= standardShiftMinutes) {
                      const otMin = diffMin - standardShiftMinutes;
                      const otH = Math.floor(otMin / 60);
                      const otM = otMin % 60;
                      const otText = otMin > 0 ? ` (+${otH > 0 ? `${otH}h` : ""}${otH > 0 && otM > 0 ? " " : ""}${otM > 0 ? `${otM}m` : ""} OT)` : " (1.0 công)";
                      workBadge = (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          <CheckCircle size={11} weight="fill" className="text-emerald-600 dark:text-emerald-400" />
                          ✓ Đủ công{otText}
                        </span>
                      );
                    } else {
                      const missingMin = standardShiftMinutes - diffMin;
                      const missingH = Math.floor(missingMin / 60);
                      const missingM = missingMin % 60;
                      const missingText = `-${missingH > 0 ? `${missingH}h` : ""}${missingH > 0 && missingM > 0 ? " " : ""}${missingM > 0 || missingH === 0 ? `${missingM}m` : ""}`;

                      if (diffMin >= halfShiftMinutes) {
                        workBadge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            <WarningCircle size={11} weight="fill" className="text-amber-600 dark:text-amber-400" />
                            Nửa công (Thiếu {missingText})
                          </span>
                        );
                      } else {
                        workBadge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            <WarningCircle size={11} weight="fill" className="text-amber-600 dark:text-amber-400" />
                            Thiếu giờ làm ({missingText})
                          </span>
                        );
                      }
                    }
                  }
                } else if (hasIn) {
                  workBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                      <Info size={11} weight="bold" className="text-amber-500" />
                      Chờ bổ sung giờ Ra
                    </span>
                  );
                } else if (hasOut) {
                  workBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-900">
                      <Info size={11} weight="bold" className="text-amber-500" />
                      Chờ bổ sung giờ Vào
                    </span>
                  );
                } else {
                  workBadge = (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                      Chưa đủ dữ liệu tính công
                    </span>
                  );
                }

                const stdHoursStr = `${Math.round((standardShiftMinutes / 60) * 10) / 10}h`;

                return (
                  <>
                    {/* KHỐI NGỮ CẢNH CA & CHUYỂN ĐỔI CA GỢI Ý + CA BỔ SUNG */}
                    <div className="p-2.5 rounded-xl bg-slate-100/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-500 font-medium text-[11px]">Ngữ cảnh ca gợi ý:</span>
                          <span className="font-bold text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                            [{activeShift.code}] {activeShift.name} ({activeShift.firstHalfStart.slice(0, 5)} - {activeShift.secondHalfEnd.slice(0, 5)})
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          {shifts.filter((s) => s.category !== "LEAVE").map((s) => (
                            <button
                              key={s.code}
                              type="button"
                              onClick={() => {
                                setAdjustIsSupplemental(false);
                                setAdjustSelectedShiftCode(s.code);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold font-mono transition-all cursor-pointer ${
                                !adjustIsSupplemental && activeShift.code === s.code
                                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
                                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700"
                              }`}
                              title={`${s.name} (${s.firstHalfStart.slice(0, 5)} - ${s.secondHalfEnd.slice(0, 5)})`}
                            >
                              {s.code}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* MỤC TÍCH CHỌN CA BỔ SUNG (ĐIỀU PHỐI CA RIÊNG NGOÀI CA ĐÃ ĐĂNG KÝ) */}
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                        <label
                          htmlFor="adjust-supplemental-shift-checkbox"
                          className="inline-flex items-center gap-2 cursor-pointer select-none"
                        >
                          <input
                            id="adjust-supplemental-shift-checkbox"
                            type="checkbox"
                            checked={adjustIsSupplemental}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setAdjustIsSupplemental(checked);
                              if (checked) {
                                setAdjustSelectedShiftCode("");
                                if (!adjustHadSupplemental) {
                                  setAdjustSuppStartTime("");
                                  setAdjustSuppEndTime("");
                                }
                                setAdjustPunchModal((prev) => ({
                                  ...prev,
                                  note:
                                    !prev.note || prev.note === "Nhân viên quên chấm công ra cuối ca"
                                      ? "Cấp trên điều phối làm Ca bổ sung"
                                      : prev.note,
                                }));
                              } else {
                                setAdjustSuppStartTime("");
                                setAdjustSuppEndTime("");
                              }
                            }}
                            className="size-4 rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer accent-emerald-600"
                          />
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                            Ca bổ sung
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            (Điều phối ca riêng ngoài ca đã đăng ký)
                          </span>
                        </label>

                        {adjustIsSupplemental && (
                          <div className="p-2.5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 space-y-2">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div className="space-y-1">
                                <div className="h-5 flex items-center justify-between gap-1">
                                  <label
                                    htmlFor="adjust-supp-start"
                                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300"
                                  >
                                    Giờ bắt đầu ca:
                                  </label>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {adjustSuppStartTime && (
                                      <button
                                        type="button"
                                        onClick={() => setAdjustSuppStartTime("")}
                                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-1.5 py-0.5 rounded border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-all cursor-pointer whitespace-nowrap"
                                        title="Xóa giờ bắt đầu ca bổ sung"
                                      >
                                        <Trash size={12} weight="bold" />
                                        <span>Xóa</span>
                                      </button>
                                    )}
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                      24h
                                    </span>
                                  </div>
                                </div>
                                <div className="relative">
                                  <input
                                    id="adjust-supp-start"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={8}
                                    value={adjustSuppStartTime}
                                    onChange={(e) => setAdjustSuppStartTime(formatTime24hInput(e.target.value))}
                                    onBlur={(e) => setAdjustSuppStartTime(sanitizeTime24hOnBlur(e.target.value))}
                                    placeholder="HH:mm:ss (vd: 07:00:00)"
                                    className="w-full h-10 pl-3 pr-10 font-mono font-bold text-sm tracking-normal tabular-nums bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-slate-900 dark:focus:border-white rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400/20 text-slate-900 dark:text-white transition-all placeholder:font-normal placeholder:text-xs placeholder:text-slate-400"
                                  />
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <Timer size={16} weight="bold" />
                                  </div>
                                </div>
                              </div>
                              <div className="space-y-1">
                                <div className="h-5 flex items-center justify-between gap-1">
                                  <label
                                    htmlFor="adjust-supp-end"
                                    className="block text-[11px] font-bold text-slate-700 dark:text-slate-300"
                                  >
                                    Giờ kết thúc ca:
                                  </label>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {adjustSuppEndTime && (
                                      <button
                                        type="button"
                                        onClick={() => setAdjustSuppEndTime("")}
                                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-1.5 py-0.5 rounded border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-all cursor-pointer whitespace-nowrap"
                                        title="Xóa giờ kết thúc ca bổ sung"
                                      >
                                        <Trash size={12} weight="bold" />
                                        <span>Xóa</span>
                                      </button>
                                    )}
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                      24h
                                    </span>
                                  </div>
                                </div>
                                <div className="relative">
                                  <input
                                    id="adjust-supp-end"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={8}
                                    value={adjustSuppEndTime}
                                    onChange={(e) => setAdjustSuppEndTime(formatTime24hInput(e.target.value))}
                                    onBlur={(e) => setAdjustSuppEndTime(sanitizeTime24hOnBlur(e.target.value))}
                                    placeholder="HH:mm:ss (vd: 17:00:00)"
                                    className="w-full h-10 pl-3 pr-10 font-mono font-bold text-sm tracking-normal tabular-nums bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-slate-900 dark:focus:border-white rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400/20 text-slate-900 dark:text-white transition-all placeholder:font-normal placeholder:text-xs placeholder:text-slate-400"
                                  />
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <Timer size={16} weight="bold" />
                                  </div>
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                                Áp dụng đi muộn / về sớm &amp; tăng ca giống các ca khác.
                              </span>
                              <span className="font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                                {(() => {
                                  const dSupp = calculateAdjustDuration(
                                    sanitizeTime24hOnBlur(adjustSuppStartTime),
                                    sanitizeTime24hOnBlur(adjustSuppEndTime)
                                  );
                                  return dSupp?.isValid ? `Thời lượng: ${dSupp.text}` : "";
                                })()}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* CÁC Ô NHẬP GIỜ VÀO VÀ GIỜ RA (HỖ TRỢ 1 CẶP HOẶC 2 CẶP SÁNG/CHIỀU - 24H) */}
                    <div className="space-y-3">
                      {modalPairs.map((pairItem, pairIdx) => {
                        const pairInPresets =
                          pairIdx === 0
                            ? inPresets
                            : [addMinutesToTime(secondHalfStart, -15), secondHalfStart, addMinutesToTime(secondHalfStart, 15)];
                        const pairOutPresets =
                          isMultiPairModal && pairIdx === 0
                            ? [addMinutesToTime(firstHalfEnd, -15), firstHalfEnd, addMinutesToTime(firstHalfEnd, 15)]
                            : outPresets;

                        return (
                          <div
                            key={`adj_pair_${pairIdx}`}
                            className={
                              isMultiPairModal
                                ? "p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 space-y-2.5"
                                : "space-y-2"
                            }
                          >
                            {isMultiPairModal && (
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                                  {pairIdx === 0 ? "Lượt 1 (Ca sáng)" : pairIdx === 1 ? "Lượt 2 (Ca chiều)" : `Lượt ${pairIdx + 1}`}
                                </span>
                                {pairIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAdjustPunchModal((prev) => {
                                        const nextPairs = prev.pairs.filter((_, idx) => idx !== pairIdx);
                                        return {
                                          ...prev,
                                          pairs: nextPairs,
                                          inTime: nextPairs[0]?.inTime || "",
                                          outTime: nextPairs[nextPairs.length - 1]?.outTime || "",
                                        };
                                      })
                                    }
                                    className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 px-1.5 py-0.5 rounded hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                                  >
                                    <Trash size={11} weight="bold" />
                                    <span>Xóa lượt {pairIdx + 1}</span>
                                  </button>
                                )}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {/* GIỜ VÀO */}
                              <div className="space-y-1.5">
                                <div className="h-6 flex items-center justify-between gap-1">
                                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap truncate">
                                    {isMultiPairModal ? `Giờ Vào (Lượt ${pairIdx + 1}):` : "Giờ Vào (Check-in):"}
                                  </label>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {pairItem.inTime && (
                                      <button
                                        type="button"
                                        onClick={() => updatePairField(pairIdx, "inTime", "")}
                                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-1.5 py-0.5 rounded border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-all cursor-pointer whitespace-nowrap"
                                        title="Xóa mốc giờ vào"
                                      >
                                        <Trash size={12} weight="bold" />
                                        <span>Xóa</span>
                                      </button>
                                    )}
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
                                      24h
                                    </span>
                                  </div>
                                </div>
                                <div className="relative">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={8}
                                    value={pairItem.inTime}
                                    onChange={(e) => updatePairField(pairIdx, "inTime", formatTime24hInput(e.target.value))}
                                    onBlur={(e) => updatePairField(pairIdx, "inTime", sanitizeTime24hOnBlur(e.target.value))}
                                    placeholder={pairIdx === 0 ? "HH:mm:ss (vd: 07:30:00)" : "HH:mm:ss (vd: 13:00:00)"}
                                    className="w-full h-10 pl-3 pr-10 font-mono font-bold text-sm tracking-normal tabular-nums bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-slate-900 dark:focus:border-white rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400/20 text-slate-900 dark:text-white transition-all placeholder:font-normal placeholder:text-xs placeholder:text-slate-400"
                                  />
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <Timer size={16} weight="bold" />
                                  </div>
                                </div>
                                <div className="min-h-[26px] flex flex-wrap items-center gap-1 pt-1">
                                  <span className="text-[10px] text-slate-400">Gợi ý:</span>
                                  {pairInPresets.map((t) => (
                                    <button
                                      key={`${pairIdx}_in_${t}`}
                                      type="button"
                                      onClick={() => updatePairField(pairIdx, "inTime", t)}
                                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* GIỜ RA */}
                              <div className="space-y-1.5">
                                <div className="h-6 flex items-center justify-between gap-1">
                                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap truncate">
                                    {isMultiPairModal ? `Giờ Ra (Lượt ${pairIdx + 1}):` : "Giờ Ra (Check-out):"}
                                  </label>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {pairItem.outTime && (
                                      <button
                                        type="button"
                                        onClick={() => updatePairField(pairIdx, "outTime", "")}
                                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 px-1.5 py-0.5 rounded border border-transparent hover:border-rose-200 dark:hover:border-rose-800 transition-all cursor-pointer whitespace-nowrap"
                                        title="Xóa mốc giờ ra"
                                      >
                                        <Trash size={12} weight="bold" />
                                        <span>Xóa</span>
                                      </button>
                                    )}
                                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap shrink-0">
                                      24h
                                    </span>
                                  </div>
                                </div>
                                <div className="relative">
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={8}
                                    value={pairItem.outTime}
                                    onChange={(e) => updatePairField(pairIdx, "outTime", formatTime24hInput(e.target.value))}
                                    onBlur={(e) => updatePairField(pairIdx, "outTime", sanitizeTime24hOnBlur(e.target.value))}
                                    placeholder={isMultiPairModal && pairIdx === 0 ? "HH:mm:ss (vd: 11:30:00)" : "HH:mm:ss (vd: 17:00:00)"}
                                    className="w-full h-10 pl-3 pr-10 font-mono font-bold text-sm tracking-normal tabular-nums bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 focus:border-slate-900 dark:focus:border-white rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-400/20 text-slate-900 dark:text-white transition-all placeholder:font-normal placeholder:text-xs placeholder:text-slate-400"
                                  />
                                  <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                    <Timer size={16} weight="bold" />
                                  </div>
                                </div>
                                <div className="min-h-[26px] flex flex-wrap items-center gap-1 pt-1">
                                  <span className="text-[10px] text-slate-400">Gợi ý:</span>
                                  {pairOutPresets.map((t) => (
                                    <button
                                      key={`${pairIdx}_out_${t}`}
                                      type="button"
                                      onClick={() => updatePairField(pairIdx, "outTime", t)}
                                      className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors"
                                    >
                                      {t}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {modalPairs.length < 3 && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setAdjustPunchModal((prev) => ({
                                ...prev,
                                pairs: [
                                  ...(prev.pairs.length > 0 ? prev.pairs : [{ inTime: prev.inTime, outTime: prev.outTime }]),
                                  { inTime: "", outTime: "" },
                                ],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 px-2.5 py-1 rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 transition-colors cursor-pointer"
                          >
                            <Plus size={12} weight="bold" />
                            <span>Thêm cặp Vào / Ra (Lượt {modalPairs.length + 1})</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* DỰ TOÁN THỜI LƯỢNG & TÁCH BẠCH TRẠNG THÁI QUẸT THẺ / TRẠNG THÁI CÔNG */}
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                      {/* Hàng 1: Thời lượng thực tế */}
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">
                          Dự kiến kết quả tính công:
                        </span>
                        <div className="flex items-center gap-2">
                          {duration?.isValid ? (
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              {duration.text}
                            </span>
                          ) : (
                            <span className="font-mono text-slate-400 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              --:--
                            </span>
                          )}
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            (Tiêu chuẩn ca: {activeShift?.code ? `${activeShift.code} - ` : ""}{stdHoursStr})
                          </span>
                        </div>
                      </div>

                      {/* Hàng 2: Tách biệt rõ ràng Trạng thái quẹt thẻ & Trạng thái công */}
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="flex items-center justify-between sm:justify-start gap-1.5">
                          <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Trạng thái quẹt thẻ:</span>
                          {punchBadge}
                        </div>
                        <div className="flex items-center justify-between sm:justify-start gap-1.5">
                          <span className="text-slate-500 dark:text-slate-400 whitespace-nowrap">Trạng thái công:</span>
                          {workBadge}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}

              {/* LÝ DO ĐIỀU CHỈNH / KIỂM TOÁN */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Lý do điều chỉnh (Audit Trail Note):
                </label>
                <input
                  type="text"
                  value={adjustPunchModal.note}
                  onChange={(e) => setAdjustPunchModal((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Ví dụ: Nhân viên quên chấm công ra cuối ca..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:outline-none text-slate-800 dark:text-slate-200 transition-all"
                />
                {/* Chip gợi ý lý do */}
                <div className="flex flex-wrap gap-1 pt-1">
                  {[
                    "Nhân viên quên chấm công ra",
                    "Nhân viên quên chấm công vào",
                    "Đi công tác ngoài",
                    "Lỗi thiết bị QR",
                    "Làm thêm giờ có phê duyệt",
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setAdjustPunchModal((prev) => ({ ...prev, note: r }))}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const modalMonthKey = (adjustPunchModal.date || "").slice(0, 7) || currentAttendanceMonthKey;
                const isModalLocked = isDateLocked(adjustPunchModal.date) || lockedAttendancePeriods.includes(modalMonthKey);
                return (
                  <>
                    {isModalLocked && (
                      <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] font-semibold flex items-center gap-2">
                        <LockKey size={15} weight="fill" className="shrink-0" />
                        <span>Ngày/kỳ chấm công ({adjustPunchModal.date || modalMonthKey}) đã khóa. Vui lòng mở khóa trước khi lưu chỉnh sửa.</span>
                      </div>
                    )}
                    {/* FOOTER ACTIONS */}
                    <div className="flex justify-end items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setAdjustPunchModal((prev) => ({ ...prev, isOpen: false }))}
                        disabled={adjustPunchModal.isSaving}
                        className="min-h-[44px] md:min-h-0 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        Hủy
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveAdjustPunch}
                        disabled={adjustPunchModal.isSaving || isModalLocked}
                        className="min-h-[44px] md:min-h-0 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 border border-slate-900 dark:border-white shadow-xs cursor-pointer disabled:opacity-50 transition-all active:scale-95"
                      >
                        {adjustPunchModal.isSaving ? (
                          <>
                            <div className="size-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            <span>Đang lưu...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle size={14} weight="bold" />
                            <span>Lưu điều chỉnh</span>
                          </>
                        )}
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        )}


        {/* MODAL 1: XÁC NHẬN CHỐT & KHÓA CÔNG (THEO THÁNG HOẶC THEO NGÀY) */}
        {showLockConfirmModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold border border-amber-200 dark:border-amber-900 shrink-0">
                    <LockKey size={20} weight="fill" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Chốt &amp; Khóa công {lockModalScope === "month" ? currentAttendanceMonthLabel : "theo ngày"}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Chọn chốt toàn bộ tháng hoặc chốt khóa dữ liệu theo ngày cụ thể
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLockConfirmModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {/* CHỌN PHẠM VI CHỐT CÔNG: THEO THÁNG / THEO NGÀY */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setLockModalScope("month");
                    setLockModalError("");
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    lockModalScope === "month"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Chốt theo tháng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLockModalScope("day");
                    setLockModalError("");
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    lockModalScope === "day"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Chốt theo ngày
                </button>
              </div>

              <div className="space-y-3">
                {lockModalScope === "day" && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Chọn ngày cần chốt &amp; khóa:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const today = getVnDateString();
                          setLockFromDate(today);
                          setLockToDate(today);
                        }}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer"
                      >
                        Hôm nay
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Từ ngày</label>
                        <input
                          type="date"
                          value={lockFromDate}
                          onChange={(e) => {
                            const v = e.target.value;
                            setLockFromDate(v);
                            if (!lockToDate || lockToDate < v) setLockToDate(v);
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Đến ngày</label>
                        <input
                          type="date"
                          value={lockToDate}
                          onChange={(e) => setLockToDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lockFromDate === lockToDate
                        ? `Chốt riêng ngày ${lockFromDate.split("-").reverse().join("/")}.`
                        : `Chốt ${expandLockDateRange(lockFromDate, lockToDate).length} ngày từ ${lockFromDate.split("-").reverse().join("/")} đến ${lockToDate.split("-").reverse().join("/")}.`}
                    </p>
                  </div>
                )}

                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs leading-relaxed space-y-2">
                  <div className="flex items-start gap-2">
                    <ShieldCheck size={18} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="block font-bold">Cơ chế Kiểm soát Nội bộ (Audit Control):</strong>
                      <span>
                        {lockModalScope === "month" ? (
                          <>
                            Khi khóa theo tháng, toàn bộ dữ liệu quẹt thẻ, giờ chuẩn, làm thêm OT và đơn nghỉ vắng của <strong>{currentAttendanceMonthLabel}</strong> sẽ chuyển sang trạng thái <strong>CHỈ ĐỌC (Read-Only)</strong>.
                          </>
                        ) : (
                          <>
                            Khi khóa theo ngày, dữ liệu chấm công trong ngày đã chọn sẽ chuyển sang <strong>CHỈ ĐỌC (Read-Only)</strong>; các ngày khác trong tháng vẫn mở bình thường.
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lý do chốt công (Audit Note):
                  </label>
                  <input
                    type="text"
                    value={lockReasonInput}
                    onChange={(e) => {
                      setLockReasonInput(e.target.value);
                      if (lockModalError) setLockModalError("");
                    }}
                    placeholder="Ví dụ: Chốt công ngày/tháng phục vụ đối soát lương..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 focus:outline-none text-slate-800 dark:text-slate-200"
                  />
                  {lockModalError && (
                    <p className="text-[11px] text-rose-600 font-semibold">{lockModalError}</p>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px] space-y-1">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Phạm vi chốt:</span>
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {lockModalScope === "month"
                        ? `${currentAttendanceMonthLabel} (${currentAttendanceMonthKey})`
                        : lockFromDate === lockToDate
                        ? `Ngày ${lockFromDate.split("-").reverse().join("/")}`
                        : `${lockFromDate.split("-").reverse().join("/")} → ${lockToDate.split("-").reverse().join("/")}`}
                    </strong>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Người thực hiện:</span>
                    <strong className="text-slate-800 dark:text-slate-200">{user?.full_name ? formatFullName(user.full_name) : "Kế toán trưởng / Admin"}</strong>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLockConfirmModal(false)}
                  disabled={isLockSubmitting}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmLockPeriod}
                  disabled={isLockSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  <LockKey size={14} weight="bold" />
                  <span>{isLockSubmitting ? "Đang chốt..." : "Xác nhận Chốt & Khóa"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 2: MỞ KHÓA KỲ / NGÀY CHẤM CÔNG (YÊU CẦU NHẬP LÝ DO & GHI AUDIT TRAIL) */}
        {showUnlockModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold border border-rose-200 dark:border-rose-900 shrink-0">
                    <LockKeyOpen size={20} weight="bold" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Mở khóa dữ liệu chấm công {unlockModalScope === "month" ? currentAttendanceMonthLabel : ""}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Bắt buộc nhập lý do mở khóa để lưu vào Nhật ký kiểm toán
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowUnlockModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {(isCurrentPeriodLocked && lockedAttendanceDates.length > 0) && (
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockModalScope("month");
                      setUnlockError("");
                    }}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      unlockModalScope === "month"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Mở khóa theo tháng
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockModalScope("day");
                      if (!unlockTargetDate && lockedAttendanceDates.length > 0) {
                        setUnlockTargetDate(lockedAttendanceDates[0]);
                      }
                      setUnlockError("");
                    }}
                    className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      unlockModalScope === "day"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    Mở khóa theo ngày
                  </button>
                </div>
              )}

              <div className="space-y-3">
                {unlockModalScope === "day" && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Chọn ngày đang khóa cần mở:
                    </label>
                    <select
                      value={unlockTargetDate}
                      onChange={(e) => setUnlockTargetDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-mono text-slate-800 dark:text-slate-200"
                    >
                      {lockedAttendanceDates.map((d) => (
                        <option key={d} value={d}>
                          Ngày {d.split("-").reverse().join("/")} ({d})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs">
                  <strong>⚠️ Lưu ý kiểm soát tài chính:</strong> Mở khóa có thể làm thay đổi kết quả tính lương của nhân sự. Thao tác này chỉ dành riêng cho Kế toán trưởng hoặc Ban Giám đốc và được giám sát kiểm toán nghiêm ngặt.
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Lý do mở khóa <span className="text-rose-600">*</span>:
                  </label>
                  <textarea
                    rows={3}
                    value={unlockReason}
                    onChange={(e) => {
                      setUnlockReason(e.target.value);
                      if (unlockError) setUnlockError("");
                    }}
                    placeholder="Ví dụ: Bổ sung công tác cho NV Nguyễn Thành Trung theo phê duyệt của Ban Giám đốc..."
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-850 border border-slate-300 dark:border-slate-700 rounded-xl text-xs focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 focus:outline-none text-slate-800 dark:text-slate-200"
                  />
                  {unlockError && (
                    <p className="text-[11px] text-rose-600 font-semibold">{unlockError}</p>
                  )}
                </div>

                {/* Gợi ý lý do nhanh */}
                <div className="flex flex-wrap gap-1">
                  {[
                    "Bổ sung công tác phát sinh",
                    "Điều chỉnh ca do lỗi hệ thống",
                    "Duyệt bù phép năm có lý do chính đáng",
                  ].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setUnlockReason(r);
                        if (unlockError) setUnlockError("");
                      }}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUnlockModal(false)}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  onClick={handleConfirmUnlockPeriod}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs active:scale-95 transition-all cursor-pointer"
                >
                  <LockKeyOpen size={14} weight="bold" />
                  <span>Xác nhận Mở khóa &amp; Ghi Log</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 3: NHẬT KÝ KIỂM TOÁN KHÓA / MỞ KHÓA KỲ CHẤM CÔNG (AUDIT TRAIL) */}
        {showAuditTrailModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs font-sans max-h-[85vh]">
              <div className="flex items-start justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold border border-blue-200 dark:border-blue-900 shrink-0">
                    <ShieldCheck size={20} weight="fill" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Nhật ký kiểm toán Chốt &amp; Khóa kỳ công (Audit Trail)
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Lịch sử toàn bộ các lần khóa và mở khóa kỳ chấm công trong doanh nghiệp
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAuditTrailModal(false)}
                  className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {/* THANH TRẠNG THÁI HIỆN TẠI CỦA KỲ CÔNG */}
              <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                isCurrentPeriodLocked
                  ? "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200"
                  : "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200"
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className={`p-1.5 rounded-lg shrink-0 ${
                    isCurrentPeriodLocked ? "bg-rose-600 text-white" : "bg-emerald-600 text-white"
                  }`}>
                    {isCurrentPeriodLocked ? <LockKey size={16} weight="fill" /> : <LockKeyOpen size={16} weight="bold" />}
                  </div>
                  <div>
                    <div className="font-bold flex items-center gap-2 flex-wrap">
                      <span>Kỳ công: Tháng {String(reportMonth).padStart(2, "0")}/{reportYear}</span>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide ${
                        isCurrentPeriodLocked
                          ? "bg-rose-200/80 dark:bg-rose-900 text-rose-800 dark:text-rose-200"
                          : "bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                      }`}>
                        {isCurrentPeriodLocked ? "ĐÃ KHÓA SỔ (ĐÓNG BĂNG)" : "ĐANG MỞ (CHO PHÉP CẬP NHẬT)"}
                      </span>
                    </div>
                    <p className="text-[11px] opacity-80 mt-0.5">
                      {isCurrentPeriodLocked
                        ? "Dữ liệu quẹt thẻ và công tháng này đã được khóa an toàn. Không thể chỉnh sửa trừ khi mở khóa."
                        : "Kỳ công đang mở. Dữ liệu quẹt thẻ và công thức vẫn đang được cập nhật tự động theo thời gian thực."}
                    </p>
                  </div>
                </div>
                {isAdmin && !isCurrentPeriodLocked && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuditTrailModal(false);
                      setShowLockConfirmModal(true);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shrink-0 cursor-pointer shadow-xs transition-all active:scale-95 self-start sm:self-auto"
                  >
                    Khóa kỳ này ngay
                  </button>
                )}
              </div>

              <div className="overflow-y-auto max-h-[50vh] scrollbar-thin">
                {attendanceAuditLogs.length === 0 ? (
                  <div className="py-8 px-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50">
                    <ShieldCheck size={36} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <h5 className="font-bold text-slate-700 dark:text-slate-300 text-xs">
                      Chưa phát sinh nhật ký thao tác khóa / mở khóa kỳ công
                    </h5>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto leading-relaxed">
                      Kỳ chấm công Tháng {String(reportMonth).padStart(2, "0")}/{reportYear} hiện đang ở trạng thái mở. Khi Kế toán trưởng hoặc Quản trị viên thực hiện Chốt &amp; Khóa kỳ, mọi dấu vết (Thời gian, Tài khoản, Vai trò, Ghi chú lý do) sẽ được lưu lại toàn vẹn tại đây để phục vụ kiểm soát nội bộ và thanh kiểm tra Thuế / BHXH.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {attendanceAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-850 flex flex-col gap-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                log.action === "LOCK_PERIOD" || log.action === "LOCK_DAY"
                                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold"
                                  : log.action === "UNLOCK_PERIOD" || log.action === "UNLOCK_DAY"
                                  ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800"
                                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              {log.action === "LOCK_PERIOD"
                                ? "Khóa kỳ tháng"
                                : log.action === "LOCK_DAY"
                                ? "Chốt khóa ngày"
                                : log.action === "UNLOCK_DAY"
                                ? "Mở khóa ngày"
                                : log.action === "UNLOCK_PERIOD"
                                ? "Mở khóa kỳ tháng"
                                : "Kiểm toán công"}
                            </span>
                            <strong className="text-slate-800 dark:text-slate-200 text-xs">
                              {log.monthLabel} ({log.monthKey})
                            </strong>
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {new Date(log.timestamp).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2">
                          <span>Người thực hiện: <strong className="text-slate-800 dark:text-slate-200">{log.performedBy}</strong> ({log.role})</span>
                        </div>
                        {log.reason && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                            <strong>Lý do / Ghi chú:</strong> {log.reason}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAuditTrailModal(false)}
                  className="px-4 py-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL 4: IN BẢNG PHÂN CÔNG LỊCH TRÌNH LÀM VIỆC (PRINT MATRIX) */}
        {showPrintScheduleModal && (() => {
          const printableList = validEmployees
            .filter((e) => !treeSelectedDept || (e.department || "").trim().toLowerCase() === treeSelectedDept.trim().toLowerCase())
            .map((emp) => {
              const existing = assignments.find((a) => a.employeeId === emp.id || a.employeeCode === emp.employee_code);
              const sched = schedules.find((s) => s.id === existing?.scheduleId) || schedules[0];
              let shiftLabel = "08:00 - 17:00 (T2-T7)";
              let weeklyHours = 48;
              if (sched?.code === "CD-C1" || sched?.mondayShift === "C1") {
                shiftLabel = "06:00 - 14:00 (T2-T7)";
                weeklyHours = 48;
              } else if (sched?.code === "CD-C2" || sched?.mondayShift === "C2") {
                shiftLabel = "14:00 - 22:00 (T2-T7)";
                weeklyHours = 48;
              } else if (sched?.code === "CD-C3" || sched?.mondayShift === "C3") {
                shiftLabel = "22:00 - 06:00 (Ca đêm)";
                weeklyHours = 48;
              } else if (sched?.code === "LT1" || sched?.inOutMode?.toLowerCase().includes("tự động")) {
                shiftLabel = "Tự động: HC (08-17h) | C1 (06-14h) | C2 (14-22h)";
                weeklyHours = 44;
              }

              return {
                id: emp.id,
                code: emp.employee_code || "NV",
                name: emp.full_name,
                pos: emp.position || "Nhân viên",
                dept: emp.department || "Phòng Kỹ Thuật",
                schedName: sched?.name || "Lịch trình 1",
                shiftLabel,
                weeklyHours,
                date: (existing?.effectiveDate || "2026-10-01").split("-").reverse().join("/"),
              };
            });

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
              <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl p-6 flex flex-col gap-4 text-xs font-sans max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold border border-slate-200 dark:border-slate-700 shrink-0">
                      <Printer size={20} weight="bold" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Bản In Bảng Phân Công Lịch Trình Làm Việc (Chuẩn Niêm Yết Doanh Nghiệp)
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Bản in phục vụ niêm yết tại bảng tin công ty, phân xưởng và lưu hồ sơ thanh kiểm tra Lao động - Thuế
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold text-xs shadow-xs active:scale-95 transition-all cursor-pointer border border-slate-900 dark:border-white"
                    >
                      <Printer size={14} weight="bold" />
                      <span>In Ngay</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPrintScheduleModal(false)}
                      className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 cursor-pointer"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* KHU VỰC NỘI DUNG IN CHUẨN A4 */}
                <div className="p-6 bg-white text-slate-900 border border-slate-200 rounded-xl space-y-4">
                  <div className="flex items-start justify-between border-b border-slate-300 pb-3">
                    <div>
                      <h5 className="font-bold text-xs uppercase tracking-wide text-slate-800">VIETTAXHELPER ERP ENTERPRISE</h5>
                      <p className="text-[11px] text-slate-600">Hệ thống Quản trị Nhân sự, Chấm công &amp; Quyết toán Tiền lương 2026</p>
                    </div>
                    <div className="text-right text-[11px] text-slate-600">
                      <p className="font-semibold">Mẫu số: 03/LTLĐ-ERP</p>
                      <p>Ngày in: {new Date().toLocaleDateString("vi-VN")}</p>
                    </div>
                  </div>

                  <div className="text-center py-2">
                    <h3 className="text-base font-extrabold uppercase tracking-wide text-slate-950">
                      BẢNG PHÂN CÔNG LỊCH TRÌNH LÀM VIỆC &amp; CA KÍP
                    </h3>
                    <p className="text-xs text-slate-700 mt-1">
                      Bộ phận: <strong className="text-slate-950">{treeSelectedDept || "Toàn bộ nhân sự doanh nghiệp"}</strong>
                      {" • "}
                      Tổng số nhân sự: <strong className="text-slate-950 font-mono">{printableList.length}</strong>
                    </p>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border border-slate-300 border-collapse">
                      <thead className="bg-slate-100 font-bold text-[11px] border-b border-slate-300 text-slate-800">
                        <tr>
                          <th className="p-2 border border-slate-300 text-center w-10">STT</th>
                          <th className="p-2 border border-slate-300 w-20">Mã NV</th>
                          <th className="p-2 border border-slate-300">Họ và Tên</th>
                          <th className="p-2 border border-slate-300">Chức Vụ</th>
                          <th className="p-2 border border-slate-300">Phòng Ban</th>
                          <th className="p-2 border border-slate-300">Lịch Trình &amp; Khung Giờ</th>
                          <th className="p-2 border border-slate-300 text-center">Ngày Bắt Đầu</th>
                          <th className="p-2 border border-slate-300 text-center w-28">Ký Nhận</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-300">
                        {printableList.map((item, idx) => (
                          <tr key={item.id} className="border-b border-slate-300">
                            <td className="p-2 border border-slate-300 text-center font-mono">{idx + 1}</td>
                            <td className="p-2 border border-slate-300 font-mono font-bold text-slate-900">{item.code}</td>
                            <td className="p-2 border border-slate-300 font-semibold">{item.name}</td>
                            <td className="p-2 border border-slate-300">{item.pos}</td>
                            <td className="p-2 border border-slate-300">{item.dept}</td>
                            <td className="p-2 border border-slate-300">
                              <span className="font-semibold">{item.schedName}</span>
                              <span className="block text-[10px] text-slate-600 font-mono">{item.shiftLabel} ({item.weeklyHours}h/tuần)</span>
                            </td>
                            <td className="p-2 border border-slate-300 text-center font-mono">{item.date}</td>
                            <td className="p-2 border border-slate-300"></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="pt-6 grid grid-cols-3 text-center text-xs">
                    <div>
                      <p className="font-bold text-slate-900">Người lập bảng</p>
                      <p className="text-[11px] text-slate-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
                      <div className="h-16"></div>
                      <p className="font-semibold text-slate-800">{user?.full_name || "Kế toán viên"}</p>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">Trưởng bộ phận</p>
                      <p className="text-[11px] text-slate-500 italic mt-0.5">(Ký, ghi rõ họ tên)</p>
                      <div className="h-16"></div>
                      <p className="font-semibold text-slate-800">Xác nhận lịch trực ca</p>
                    </div>
                    <div>
                      <p className="font-bold text-slate-900">Giám đốc / Kế toán trưởng</p>
                      <p className="text-[11px] text-slate-500 italic mt-0.5">(Ký, đóng dấu duyệt)</p>
                      <div className="h-16"></div>
                      <p className="font-semibold text-slate-800">Đã phê duyệt áp dụng</p>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setShowPrintScheduleModal(false)}
                    className="px-4 py-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* MODAL QUÉT MÃ QR CHẤM CÔNG (DYNAMIC QR KIOSK) */}
        <QrScannerModal
          isOpen={isQrScannerOpen}
          onClose={() => setIsQrScannerOpen(false)}
          currentUser={user}
          employees={validEmployees}
          onAttendanceSuccess={() => {
            handleReloadRawLogs();
            if (onRefreshData) onRefreshData();
          }}
        />

      </div>
    </div>
  );
}
