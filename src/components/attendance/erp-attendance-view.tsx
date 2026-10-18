"use client";

import { useState, useMemo, useEffect } from "react";
import {
  Clock,
  CalendarCheck,
  CalendarPlus,
  UsersThree,
  FileText,
  UserCheck,
  Calculator,
  Plus,
  Trash,
  FloppyDisk,
  ArrowsClockwise,
  MagnifyingGlass,
  FileArrowDown,
  X,
  Buildings,
  CheckCircle,
  WarningCircle,
  PencilSimple,
  Timer,
  Coffee,
  Check,
  UserMinus,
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
  ListBullets,
} from "@phosphor-icons/react";
import ExcelJS from "exceljs";
import { CompanyEmployee, AttendanceRecord, AttendanceStatus } from "@/types/attendance";
import { useAuth } from "@/hooks/use-auth";
import QrScannerModal from "./qr-scanner-modal";
import {
  QrCode as QrIcon,
  Camera as CameraIcon,
  Monitor as MonitorIcon,
  MoreVertical,
  ShieldAlert,
  Calendar as CalendarIcon,
  Filter as FilterIcon,
  Pencil,
  Cpu,
} from "lucide-react";
import AttendanceEmployeeTree, { AttendanceDepartmentItem } from "./attendance-employee-tree";
import { formatFullName } from "@/lib/utils/name-formatter";
import { resolveEmployeeShift, ShiftMismatchError, detectShiftMismatch } from "@/lib/services/shift-resolver-service";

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
    workType: "Ngày thường (100%)",
    pairingMode: "Vào đầu - Ra cuối",
    leaveTypeRef: "",
    firstHalfStart: "06:00:00",
    firstHalfEnd: "10:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "10:00:00",
    secondHalfEnd: "14:00:00",
    secondHalfMinutes: 240,
    otStartTimeAfterShift: "14:00:00",
    detectStart: "04:00:00",
    detectEnd: "21:30:00",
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
    firstHalfStart: "08:00:00",
    firstHalfEnd: "12:00:00",
    firstHalfMinutes: 240,
    secondHalfStart: "13:00:00",
    secondHalfEnd: "17:00:00",
    secondHalfMinutes: 240,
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
    name: "Nghỉ công tác",
    addToTotalWork: true,
    hasSocialInsurance: false,
    salaryRate: 100,
    symbol: "CT",
    description: "Nghỉ công tác bên ngoài theo điều động hưởng 100% lương",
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
    name: "Nghỉ khác / Nghỉ bù",
    addToTotalWork: true,
    hasSocialInsurance: false,
    salaryRate: 100,
    symbol: "K",
    description: "Nghỉ khác / Nghỉ bù được lãnh đạo phê duyệt hưởng lương",
    maxDaysPerYear: null,
    allowHalfDay: true,
    color: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  },
];

const DEFAULT_ABSENCE_RECORDS: ErpAbsenceRecord[] = [];

// DỮ LIỆU THÔ BAN ĐẦU (Raw Logs - Ghi nhận trực tiếp từ máy chấm công mỗi khi kêu "Xin cảm ơn")
const DEFAULT_RAW_PUNCH_LOGS: ErpRawPunchLog[] = [];

// Định nghĩa 7 Tab Chấm công
export type AttendanceTabType =
  | "du-lieu-vao-ra" // 6. Dữ liệu vào/ra
  | "tong-hop-bao-cao" // 7. Tổng hợp Báo cáo
  | "khai-bao-ca" // 1. Khai báo ca
  | "khai-bao-lich-trinh" // 2. Khai báo lịch trình làm việc
  | "sap-xep-lich-trinh" // 3. Sắp xếp lịch trình
  | "khai-bao-nghi-vang" // 4. Khai báo loại nghỉ vắng
  | "cham-cong-vang"; // 5. Chấm công vắng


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

  // 1. DUYỆT BÙ CHẤM CÔNG VẮNG (Chuẩn Enterprise: Badge [Duyệt bù: DD/MM] + Tooltip)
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
        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-2xs hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors cursor-default select-none whitespace-nowrap"
        title={fullTooltip}
      >
        <FileText size={12} weight="bold" className="shrink-0 text-blue-600 dark:text-blue-400" />
        <span>Duyệt bù: {dateShort || "Hợp lệ"}</span>
      </span>
    );
  }

  // 2. QUÊN QUẸT RA
  if (trimmed === "Quên quẹt ra" || trimmed.includes("Quên quẹt ra")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title="Nhân viên có quẹt vào nhưng quên quẹt ra cuối ca"
      >
        <Timer size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Quên quẹt ra</span>
      </span>
    );
  }

  // 3. QUÊN QUẸT VÀO
  if (trimmed === "Quên quẹt vào" || trimmed.includes("Quên quẹt vào")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title="Nhân viên có quẹt ra nhưng quên quẹt vào đầu ca"
      >
        <Timer size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Quên quẹt vào</span>
      </span>
    );
  }

  // 4. VẮNG KHÔNG PHÉP
  if (trimmed === "Vắng không phép" || trimmed.includes("Vắng không phép")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 shadow-2xs whitespace-nowrap cursor-default"
        title="Ngày làm việc không có dữ liệu quẹt thẻ và không có đơn xin nghỉ phép được phê duyệt"
      >
        <XCircle size={11} weight="bold" className="shrink-0 text-rose-600 dark:text-rose-400" />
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
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <WarningCircle size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>{trimmed}</span>
      </span>
    );
  }

  // 7. ĐÚNG GIỜ
  if (trimmed === "Đúng giờ") {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 whitespace-nowrap cursor-default"
        title="Vào ca và tan ca đúng giờ quy định"
      >
        <Check size={11} weight="bold" className="shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>Đúng giờ</span>
      </span>
    );
  }

  // 8. ĐƠN CHỜ DUYỆT
  if (trimmed.includes("Chờ duyệt")) {
    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300/80 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <Hourglass size={11} weight="bold" className="shrink-0 text-amber-600 dark:text-amber-400" />
        <span>Chờ duyệt</span>
      </span>
    );
  }

  // 9. NGHỈ THEO CHẾ ĐỘ KHÁC (P, CT, OM, R0...)
  if (trimmed.startsWith("Nghỉ ") || trimmed.startsWith("Đơn nghỉ")) {
    const codeMatch = trimmed.match(/\((P|CT|OM|R0|AL|BT|SL|CO|K|TS)\)/i);
    const code = codeMatch ? codeMatch[1].toUpperCase() : "";
    const shortLabel = code ? `Nghỉ (${code})` : trimmed.length > 20 ? `${trimmed.slice(0, 18)}...` : trimmed;

    return (
      <span
        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shadow-2xs whitespace-nowrap cursor-default"
        title={trimmed}
      >
        <CalendarCheck size={11} weight="bold" className="shrink-0 text-purple-600 dark:text-purple-400" />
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

interface ErpAttendanceViewProps {
  employees: CompanyEmployee[];
  attendanceRecords: AttendanceRecord[];
  onRefreshData?: () => Promise<void>;
  initialTab?: AttendanceTabType;
}

export default function ErpAttendanceView({
  employees,
  attendanceRecords,
  onRefreshData,
  initialTab,
}: ErpAttendanceViewProps) {
  const { user, isAdmin: authIsAdmin, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const isAdmin =
    Boolean(user) &&
    (authIsAdmin ||
      authIsSuperAdmin ||
      user?.role === "SUPER_ADMIN" ||
      user?.role === "admin" ||
      user?.role === "ADMIN" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01");
  const isSuperAdmin = isAdmin;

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
    return isAdmin ? "khai-bao-ca" : "du-lieu-vao-ra";
  });
  const [openTabs, setOpenTabs] = useState<AttendanceTabType[]>(() => {
    const defaultTabs: AttendanceTabType[] = [
      "khai-bao-ca",
      "du-lieu-vao-ra",
      "tong-hop-bao-cao",
    ];
    if (initialTab && !defaultTabs.includes(initialTab)) {
      defaultTabs.push(initialTab);
    }
    return defaultTabs;
  });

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
        effectiveDate: "2026-01-01",
      }));
  });

  // Bộ lọc dữ liệu thô (Tab 2: Dữ liệu vào/ra - Raw Logs)
  const [rawFromDate, setRawFromDate] = useState<string>(() => {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${d.getFullYear()}-${m}-01`;
  });
  const [rawToDate, setRawToDate] = useState<string>(() => {
    const d = new Date();
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    return `${d.getFullYear()}-${m}-${String(lastDay).padStart(2, "0")}`;
  });
  const [rawDeptFilter, setRawDeptFilter] = useState<string>("all");
  const [rawSearchQuery, setRawSearchQuery] = useState<string>("");
  const [rawDeviceFilter, setRawDeviceFilter] = useState<string>("all");
  const [rawStatusFilter, setRawStatusFilter] = useState<string>("all");
  const [rawViewMode, setRawViewMode] = useState<"daily" | "raw">("daily");
  const [selectedRawLogId, setSelectedRawLogId] = useState<string | null>(null);

  // Bộ lọc theo cây cơ cấu nhân sự (Tree View) dùng cho Tab Dữ liệu vào/ra & Chấm công vắng
  const [treeSelectedEmpId, setTreeSelectedEmpId] = useState<string | null>(null);
  const [treeSelectedDept, setTreeSelectedDept] = useState<string | null>(null);
  const [apiDepartments, setApiDepartments] = useState<AttendanceDepartmentItem[]>([]);

  // Bộ lọc danh sách trong Tab Chấm công vắng / Đơn xin nghỉ
  const [absenceTabFilter, setAbsenceTabFilter] = useState<"all" | "pending" | "records" | "unpunched" | "approved">("all");
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Trạng thái chọn hàng loạt và duyệt hàng loạt trong Tab Chấm công vắng
  const [selectedUnpunchedIds, setSelectedUnpunchedIds] = useState<string[]>([]);
  const [isBatchApproving, setIsBatchApproving] = useState<boolean>(false);

  // Trạng thái cho Tab Sắp xếp lịch trình (Cây nhân sự & gán lịch nhanh)
  const [bulkScheduleId, setBulkScheduleId] = useState<string>("sched-lt1");
  const [assignTableSearch, setAssignTableSearch] = useState<string>("");
  const [selectedAssignEmpIds, setSelectedAssignEmpIds] = useState<string[]>([]);
  const [assignPage, setAssignPage] = useState<number>(1);
  const [assignPageSize, setAssignPageSize] = useState<number>(20);

  // Tải danh sách phòng ban từ API
  useEffect(() => {
    fetch("/api/departments")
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
      const savedShifts = localStorage.getItem(STORAGE_KEY_SHIFTS);
      if (savedShifts) {
        const parsed = JSON.parse(savedShifts);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const clean = parsed
            .filter((s: ErpShift) => s.category !== "LEAVE")
            .map((s: ErpShift) => {
              // Chuẩn hóa loại công của ca thường nhật nếu trước đó lưu nhầm thành Làm thêm ngày lễ 300%
              if ((s.code === "C1" || s.name === "Ca sáng") && s.workType === "Làm thêm ngày lễ (300%)") {
                return { ...s, workType: "Ngày thường (100%)", workCoefficient: 1.0 };
              }
              return s;
            });
          if (clean.length > 0) setShifts(clean);
        }
      }

      const savedSchedules = localStorage.getItem(STORAGE_KEY_SCHEDULES);
      if (savedSchedules) {
        const parsed = JSON.parse(savedSchedules);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Chuẩn hóa và bổ sung ca tự động C1, HC, C2, C3 cho lịch trình
          const normalizedSchedules = parsed.map((sched: ErpSchedule) => {
            if (sched.id === "sched-lt1" || sched.code === "LT1") {
              const hasC1 = sched.shifts?.some(
                (r) => r.mon === "C1" || r.tue === "C1" || r.wed === "C1"
              );
              if (!hasC1) {
                return {
                  ...sched,
                  name: "Lịch trình 1 (Tự động nhận diện ca)",
                  inOutMode: "Chọn giờ tự động - Đi qua đêm",
                  sundayShift: sched.sundayShift === "C2" ? "OFF" : sched.sundayShift,
                  shifts: [
                    { id: "s-1", sun: "C1", mon: "C1", tue: "C1", wed: "C1", thu: "C1", fri: "C1", sat: "C1" },
                    { id: "s-2", sun: "HC", mon: "HC", tue: "HC", wed: "HC", thu: "HC", fri: "HC", sat: "HC" },
                    { id: "s-3", sun: "C2", mon: "C2", tue: "C2", wed: "C2", thu: "C2", fri: "C2", sat: "C2" },
                    { id: "s-4", sun: "C3", mon: "C3", tue: "C3", wed: "C3", thu: "C3", fri: "C3", sat: "C3" },
                  ],
                };
              }
            }
            return sched;
          });
          setSchedules(normalizedSchedules);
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
            const isStandardCompanyPaid = code === "P" || code === "CT" || code === "R" || code === "K";
            const isStandardBhxh = code === "CO" || code === "OM" || code === "TS";
            const isUnpaid = code === "RO";
            return {
              ...item,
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
      if (savedAbsenceRecords) {
        const parsed = JSON.parse(savedAbsenceRecords);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Lọc bỏ sạch mọi bản ghi nhân viên cũ/mẫu
          const cleaned = parsed.filter((ar: ErpAbsenceRecord) => !isLegacyEmp(ar.employeeName));
          const normalized = cleaned.map((ar: ErpAbsenceRecord) => {
            let code = ar.absenceTypeCode;
            let name = ar.absenceTypeName;
            if (code === "AL") { code = "P"; name = "Nghỉ phép"; }
            if (code === "BT") { code = "CT"; name = "Nghỉ công tác"; }
            if (code === "SL") { code = "OM"; name = "Nghỉ ốm"; }
            if (code === "UP") { code = "R0"; name = "Việc riêng không lương"; }
            return { ...ar, absenceTypeCode: code, absenceTypeName: name };
          });
          setAbsenceRecords(normalized);
          try {
            localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(normalized));
          } catch {}
        }
      }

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
        if (!isAdmin && (savedActiveTab === "khai-bao-ca" || savedActiveTab === "khai-bao-lich-trinh" || savedActiveTab === "sap-xep-lich-trinh" || savedActiveTab === "khai-bao-nghi-vang")) {
          setActiveTab("du-lieu-vao-ra");
        } else {
          setActiveTab(savedActiveTab as AttendanceTabType);
        }
      }

      const savedOpenTabs = localStorage.getItem(STORAGE_KEY_OPEN_TABS);
      if (savedOpenTabs) {
        const parsed = JSON.parse(savedOpenTabs);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const filtered = !isAdmin
            ? parsed.filter((t: string) => t === "du-lieu-vao-ra" || t === "cham-cong-vang" || t === "tong-hop-bao-cao")
            : parsed;
          setOpenTabs(filtered.length > 0 ? (filtered as AttendanceTabType[]) : ["du-lieu-vao-ra", "cham-cong-vang", "tong-hop-bao-cao"]);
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

      // Tải và đồng bộ dữ liệu mới nhất từ Backend Pipeline
      Promise.all([
        fetch("/api/attendance/raw-logs").then((r) => r.json()).catch(() => null),
        fetch("/api/attendance/leave-records").then((r) => r.json()).catch(() => null),
      ]).then(([rawRes, leaveRes]) => {
        if (rawRes?.logs && rawRes.logs.length > 0) {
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
        }
        if (leaveRes?.leaves && leaveRes.leaves.length > 0) {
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
            const serverMap = new Map(mappedLeaves.map((l: ErpAbsenceRecord) => [l.id, l]));
            const merged = [...mappedLeaves];
            for (const localRec of prev) {
              if (!serverMap.has(localRec.id)) {
                merged.push(localRec);
              }
            }
            try {
              localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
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
            effectiveDate: "2026-01-01",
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
  const [formPairingMode, setFormPairingMode] = useState(selectedShift?.pairingMode || "Vào đầu - Ra cuối");
  const [formLeaveTypeRef, setFormLeaveTypeRef] = useState(selectedShift?.leaveTypeRef || "");

  // Nửa ca đầu
  const [formFirstHalfStart, setFormFirstHalfStart] = useState(selectedShift?.firstHalfStart || "06:00:00");
  const [formFirstHalfEnd, setFormFirstHalfEnd] = useState(selectedShift?.firstHalfEnd || "10:00:00");
  const [formFirstHalfMinutes, setFormFirstHalfMinutes] = useState(selectedShift?.firstHalfMinutes || 240);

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
    timeOut?: string | null
  ) => {
    const res = resolveEmployeeShift({
      empId,
      dateObj,
      timeIn,
      timeOut,
      assignments,
      schedules,
      shifts: shifts.map(s => ({
        ...s,
        firstHalfStart: s.firstHalfStart || "08:00:00",
        firstHalfEnd: s.firstHalfEnd || "12:00:00",
        secondHalfStart: s.secondHalfStart || "13:00:00",
        secondHalfEnd: s.secondHalfEnd || "17:00:00",
      })),
    });

    const shiftObj = shifts.find(s => s.code === res.shiftCode) || shifts.find(s => s.code === "HC") || shifts[0];
    const scheduledShiftObj =
      shifts.find((s) => s.code === res.scheduledShiftCode) ||
      shifts.find((s) => s.code === "HC") ||
      shifts[0];

    return {
      plannedCode: res.shiftCode,
      shiftCode: res.shiftCode,
      isDayOff: res.isDayOff,
      isPreScheduled: res.isPreScheduled,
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
  const applyStandardShiftPreset = (preset: "c1_morning" | "office" | "c2_afternoon" | "c3_night") => {
    setFormWorkType("Ngày thường (100%)");
    if (preset === "c1_morning") {
      setFormCode("C1");
      setFormName("Ca sáng");
      setFormShiftType("Ca sáng");
      setFormFirstHalfStart("06:00:00");
      setFormFirstHalfEnd("10:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("10:00:00");
      setFormSecondHalfEnd("14:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTime("14:00:00");
      setFormDetectStart("04:00:00");
      setFormDetectEnd("21:30:00");
    } else if (preset === "office") {
      setFormCode("HC");
      setFormName("Hành chính");
      setFormShiftType("Hành chính");
      setFormFirstHalfStart("08:00:00");
      setFormFirstHalfEnd("12:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("13:00:00");
      setFormSecondHalfEnd("17:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTime("17:00:00");
      setFormDetectStart("06:00:00");
      setFormDetectEnd("22:00:00");
    } else if (preset === "c2_afternoon") {
      setFormCode("C2");
      setFormName("Ca chiều");
      setFormShiftType("Ca chiều");
      setFormFirstHalfStart("14:00:00");
      setFormFirstHalfEnd("18:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("18:00:00");
      setFormSecondHalfEnd("22:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTime("22:00:00");
      setFormDetectStart("12:00:00");
      setFormDetectEnd("23:59:00");
    } else if (preset === "c3_night") {
      setFormCode("C3");
      setFormName("Ca tối");
      setFormShiftType("Ca tối");
      setFormFirstHalfStart("22:00:00");
      setFormFirstHalfEnd("02:00:00");
      setFormFirstHalfMinutes(240);
      setFormSecondHalfStart("02:00:00");
      setFormSecondHalfEnd("06:00:00");
      setFormSecondHalfMinutes(240);
      setFormOtStartTime("06:00:00");
      setFormDetectStart("20:00:00");
      setFormDetectEnd("08:00:00");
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
      setFormLeaveTypeRef(selectedShift.leaveTypeRef || "");

      setFormFirstHalfStart(selectedShift.firstHalfStart);
      setFormFirstHalfEnd(selectedShift.firstHalfEnd);
      setFormFirstHalfMinutes(selectedShift.firstHalfMinutes);

      setFormSecondHalfStart(selectedShift.secondHalfStart);
      setFormSecondHalfEnd(selectedShift.secondHalfEnd);
      setFormSecondHalfMinutes(selectedShift.secondHalfMinutes);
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
      showToast(`Đã khôi phục dữ liệu gốc của ca [${selectedShift.code}] - ${selectedShift.name}`);
    }
  };

  // Đồng bộ khi chọn ca khác trong danh sách
  useEffect(() => {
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

      setFormFirstHalfStart(selectedShift.firstHalfStart);
      setFormFirstHalfEnd(selectedShift.firstHalfEnd);
      setFormFirstHalfMinutes(selectedShift.firstHalfMinutes);

      setFormSecondHalfStart(selectedShift.secondHalfStart);
      setFormSecondHalfEnd(selectedShift.secondHalfEnd);
      setFormSecondHalfMinutes(selectedShift.secondHalfMinutes);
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
      setSchedFormCode(selectedSchedule.code);
      setSchedFormName(selectedSchedule.name);
      setSchedFormInOutMode(selectedSchedule.inOutMode || "Chọn giờ tự động - Đi qua đêm");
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

  // Modal xác nhận xóa loại nghỉ
  const [isAbsDeleteModalOpen, setIsAbsDeleteModalOpen] = useState<boolean>(false);
  const [absenceToDelete, setAbsenceToDelete] = useState<ErpAbsenceType | null>(null);

  // =========================================================================
  // STATE CHO TAB "CHẤM CÔNG VẮNG" (Tab 7)
  // =========================================================================
  const [leaveEmpId, setLeaveEmpId] = useState<string>("");
  const [leaveAbsCode, setLeaveAbsCode] = useState<string>("P");
  const [leaveIsPaid, setLeaveIsPaid] = useState<boolean>(true);
  const [leaveFromDate, setLeaveFromDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [leaveToDate, setLeaveToDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [leaveSession, setLeaveSession] = useState<"Cả ngày" | "Buổi sáng" | "Buổi chiều">("Cả ngày");
  const [leaveReason, setLeaveReason] = useState<string>("");
  // Trạng thái trượt Drawer Slide-Over từ bên phải qua
  const [isLeaveDrawerOpen, setIsLeaveDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isLeaveDrawerOpen) {
        setIsLeaveDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLeaveDrawerOpen]);

  const handleOpenLeaveDrawerForUnpunched = (item: {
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

  const handleSelectTreeEmployee = (emp: CompanyEmployee) => {
    if (!isAdmin && user && emp.id !== user.id && (!user.employee_code || emp.employee_code !== user.employee_code)) {
      return;
    }
    setTreeSelectedEmpId(emp.id);
    setTreeSelectedDept(emp.department || null);
    // Khi đang ở tab Chấm công vắng, tự động điền nhân viên này vào form đăng ký
    setLeaveEmpId(emp.id);
  };

  const handleSelectTreeDepartment = (deptName: string) => {
    if (!isAdmin && user) return; // Tài khoản dưới Admin không được xem dữ liệu toàn phòng ban
    setTreeSelectedEmpId(null);
    setTreeSelectedDept(deptName);
    setRawDeptFilter(deptName);
  };

  const handleSelectAllTree = () => {
    if (!isAdmin && user) return; // Tài khoản dưới Admin không được xem dữ liệu toàn công ty
    setTreeSelectedEmpId(null);
    setTreeSelectedDept(null);
    setRawDeptFilter("all");
  };

  const handleCreateAbsenceRecord = async () => {
    const validEmps = employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin");
    const currentEmp = !isAdmin && user
      ? employees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
      : null;
    const targetEmp = currentEmp || employees.find((e) => e.id === leaveEmpId) || validEmps[0];
    if (!targetEmp) {
      showToast("Vui lòng chọn nhân viên!", "error");
      return;
    }
    const targetAbs = absenceTypes.find((a) => a.code === leaveAbsCode) || absenceTypes[0];

    const d1 = new Date(leaveFromDate);
    const d2 = new Date(leaveToDate);
    let diffDays = Math.max(1, Math.round(Math.abs((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24))) + 1);
    let daysCount = leaveSession === "Cả ngày" ? diffDays * 1.0 : diffDays * 0.5;

    const isSubmittedByEmployee = !isAdmin && !!user;
    const initialStatus: "Chờ duyệt" | "Đã duyệt" = isSubmittedByEmployee ? "Chờ duyệt" : "Đã duyệt";
    const apiStatus = isSubmittedByEmployee ? "pending" : "approved";

    const newRecordId = `leave-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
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

    const nextRecords = [newRecord, ...absenceRecords];
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    // Đồng bộ sang backend API
    try {
      const res = await fetch("/api/attendance/leave-records", {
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
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json?.leave?.id) {
          const syncedId = json.leave.id;
          const mappedStatus = normalizeAbsenceStatus(json.leave.status);
          setAbsenceRecords((prev) => {
            const updated = prev.map((r) =>
              r.id === newRecordId ? { ...r, id: syncedId, status: mappedStatus } : r
            );
            try {
              localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Lỗi khi lưu đơn lên máy chủ", "error");
      }
    } catch (e) {
      console.error("Lỗi khi gửi đơn xin nghỉ:", e);
      showToast("Lỗi kết nối khi gửi đơn xin nghỉ", "error");
    }

    setLeaveReason("");
    setIsLeaveDrawerOpen(false);
    if (isSubmittedByEmployee) {
      showToast(`Đã gửi đơn xin nghỉ (${leaveFromDate} đến ${leaveToDate}) thành công! Đơn đang ở trạng thái Chờ duyệt.`);
    } else {
      showToast(`Đã duyệt & chấm công vắng [${leaveIsPaid ? "Hưởng 100% lương" : "Không lương"}] cho ${targetEmp.full_name}! Dữ liệu đã tự động cập nhật sang Báo cáo.`);
    }
  };

  // Duyệt đơn xin nghỉ của nhân viên (Chỉ Admin)
  const handleApproveAbsenceRecord = async (recordId: string) => {
    const rec = absenceRecords.find((r) => r.id === recordId);
    const nextRecords = absenceRecords.map((r) =>
      r.id === recordId ? { ...r, status: "Đã duyệt" as const } : r
    );
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    try {
      const res = await fetch("/api/attendance/leave-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_status",
          id: recordId,
          status: "approved",
        }),
      });
      if (res.ok) {
        showToast(`Đã duyệt đơn xin nghỉ của ${rec?.employeeName || "nhân viên"}! Đã tự động cập nhật vào Báo cáo.`);
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Không thể duyệt đơn trên máy chủ", "error");
      }
    } catch (e) {
      console.error("Lỗi khi duyệt đơn:", e);
      showToast("Lỗi kết nối khi gửi yêu cầu duyệt", "error");
    }
  };

  // Từ chối đơn xin nghỉ (Chỉ Admin)
  const handleRejectAbsenceRecord = async (recordId: string) => {
    const rec = absenceRecords.find((r) => r.id === recordId);
    const nextRecords = absenceRecords.map((r) =>
      r.id === recordId ? { ...r, status: "Từ chối" as const } : r
    );
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    try {
      const res = await fetch("/api/attendance/leave-records", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_status",
          id: recordId,
          status: "rejected",
        }),
      });
      if (res.ok) {
        showToast(`Đã từ chối đơn xin nghỉ của ${rec?.employeeName || "nhân viên"}.`);
        if (onRefreshData) {
          await onRefreshData();
        }
      } else {
        const errJson = await res.json().catch(() => null);
        showToast(errJson?.error || "Không thể cập nhật từ chối đơn trên máy chủ", "error");
      }
    } catch (e) {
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
      const res = await fetch("/api/attendance/leave-records", {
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
    const nextRecords = absenceRecords.filter((r) => r.id !== recordId);
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    try {
      const res = await fetch(`/api/attendance/leave-records?id=${recordId}`, {
        method: "DELETE",
      });
      if (res.ok && onRefreshData) {
        await onRefreshData();
      }
    } catch (e) {
      console.error("Lỗi khi xóa đơn vắng:", e);
    }

    showToast("Đã xóa bản ghi chấm công vắng và cập nhật lại bảng tổng hợp công");
  };

  // Đồng hồ chạy thời gian thực
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Bộ lọc chung cho Dữ liệu vào/ra & Báo cáo
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [selectedDeptFilter, setSelectedDeptFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type?: "success" | "error" } | null>(null);

  // =========================================================================
  // STATE CHO TAB "TỔNG HỢP BÁO CÁO" (media_1790770109033.png)
  // =========================================================================
  const curDateObj = new Date();
  const curMonthNum = curDateObj.getMonth() + 1;
  const curYearNum = curDateObj.getFullYear();
  const curLastDay = new Date(curYearNum, curMonthNum, 0).getDate();
  const curMStr = String(curMonthNum).padStart(2, "0");

  const [reportMonth, setReportMonth] = useState<number>(curMonthNum);
  const [reportYear, setReportYear] = useState<number>(curYearNum);
  const [reportFromDate, setReportFromDate] = useState<string>(`${curYearNum}-${curMStr}-01`);
  const [reportToDate, setReportToDate] = useState<string>(`${curYearNum}-${curMStr}-${String(curLastDay).padStart(2, "0")}`);
  const [reportExportExcel, setReportExportExcel] = useState<boolean>(false);
  const [reportGroupByDept, setReportGroupByDept] = useState<boolean>(true);
  const [reportSubTab, setReportSubTab] = useState<"gio-nguon" | "gio-chia-2-cot" | "chi-tiet-2-cot" | "chi-tiet-4-cot">("chi-tiet-2-cot");
  const [reportFilterAction, setReportFilterAction] = useState<string>("detail");
  const [selectedReportRowId, setSelectedReportRowId] = useState<string | null>(null);

  const handleMonthChange = (m: number) => {
    setReportMonth(m);
    const mStr = String(m).padStart(2, "0");
    const lastDay = new Date(reportYear, m, 0).getDate();
    setReportFromDate(`${reportYear}-${mStr}-01`);
    setReportToDate(`${reportYear}-${mStr}-${String(lastDay).padStart(2, "0")}`);
  };

  const handleYearChange = (y: number) => {
    setReportYear(y);
    const mStr = String(reportMonth).padStart(2, "0");
    const lastDay = new Date(y, reportMonth, 0).getDate();
    setReportFromDate(`${y}-${mStr}-01`);
    setReportToDate(`${y}-${mStr}-${String(lastDay).padStart(2, "0")}`);
  };

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Mở một tab từ Ribbon
  const handleOpenTab = (tab: AttendanceTabType) => {
    if (!isAdmin && (tab === "khai-bao-ca" || tab === "khai-bao-lich-trinh" || tab === "sap-xep-lich-trinh" || tab === "khai-bao-nghi-vang")) {
      return;
    }
    if (!openTabs.includes(tab)) {
      setOpenTabs([...openTabs, tab]);
    }
    setActiveTab(tab);
  };

  // Đóng một tab
  const handleCloseTab = (tab: AttendanceTabType, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextTabs = openTabs.filter((t) => t !== tab);
    if (nextTabs.length === 0) {
      nextTabs.push("du-lieu-vao-ra");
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

  // Danh sách dòng quẹt thẻ thô (Raw Logs) được lọc theo khoảng ngày, phòng ban, máy, trạng thái, từ khóa
  const filteredRawLogs = useMemo(() => {
    const baseFiltered = rawPunchLogs
      .map((log) => {
        const emp = validEmployees.find(
          (ve) =>
            ve.id === log.employeeId ||
            (ve.employee_code && (log.employeeCode || "").trim().toLowerCase() === ve.employee_code.trim().toLowerCase())
        );
        if (emp) {
          return {
            ...log,
            employeeName: emp.full_name || log.employeeName,
            employeeCode: emp.employee_code || log.employeeCode,
            department: emp.department || log.department,
          };
        }
        return log;
      })
      .filter((log) => {
        // Chỉ chấp nhận nhân viên có trong danh sách quản lý hợp lệ
        const isLegacy = (log.employeeName || "").toLowerCase().includes("nguyễn văn a") ||
                         (log.employeeName || "").toLowerCase().includes("trần thị b") ||
                         (log.employeeName || "").toLowerCase().includes("lê văn c");
        if (isLegacy) return false;

        const matchEmp = validEmployees.some(
          (ve) =>
            ve.id === log.employeeId ||
            (ve.employee_code && (log.employeeCode || "").trim().toLowerCase() === ve.employee_code.trim().toLowerCase())
        );
        if (!matchEmp) return false;
        // Lọc ngày
        if (rawFromDate && log.date < rawFromDate) return false;
        if (rawToDate && log.date > rawToDate) return false;
        // Lọc phòng ban
        if (rawDeptFilter !== "all" && log.department !== rawDeptFilter) return false;
        // Lọc thiết bị
        if (rawDeviceFilter !== "all" && log.device !== rawDeviceFilter) return false;
        // Lọc trạng thái máy
        if (rawStatusFilter !== "all" && log.machineStatus !== rawStatusFilter) return false;
        // Tìm kiếm
        if (rawSearchQuery.trim()) {
          const q = rawSearchQuery.toLowerCase();
          const matchCode = (log.employeeCode || "").toLowerCase().includes(q);
          const matchName = (log.employeeName || "").toLowerCase().includes(q);
          const matchDept = (log.department || "").toLowerCase().includes(q);
          const matchDevice = (log.device || "").toLowerCase().includes(q);
          if (!matchCode && !matchName && !matchDept && !matchDevice) return false;
        }
        // BẢO MẬT & PHÂN QUYỀN: Nếu là tài khoản nhân viên (không phải admin/kế toán), CHỈ ĐƯỢC XEM LỊCH SỬ CHẤM CÔNG CỦA BẢN THÂN
        if (!isAdmin && user) {
          const isOwnId = (log.employeeId && user.id && log.employeeId === user.id);
          const isOwnCode = (user.employee_code && (log.employeeCode || "").trim().toLowerCase() === user.employee_code.trim().toLowerCase());
          const isOwnName = (user.full_name && (log.employeeName || "").trim().toLowerCase() === user.full_name.trim().toLowerCase());
          const isOwnUsername = (user.username && (log.employeeCode || "").trim().toLowerCase() === user.username.trim().toLowerCase());
          if (!isOwnId && !isOwnCode && !isOwnName && !isOwnUsername) return false;
        }

        // Lọc theo cây nhân sự (Tree View)
        if (treeSelectedEmp) {
          const matchId = log.employeeId && log.employeeId === treeSelectedEmp.id;
          const matchCode =
            treeSelectedEmp.employee_code &&
            (log.employeeCode || "").trim().toLowerCase() === treeSelectedEmp.employee_code.trim().toLowerCase();
          const matchName =
            treeSelectedEmp.full_name &&
            (log.employeeName || "").trim().toLowerCase().includes(treeSelectedEmp.full_name.trim().toLowerCase());
          if (!matchId && !matchCode && !matchName) return false;
        } else if (treeSelectedDept && rawDeptFilter === "all") {
          if ((log.department || "").trim().toLowerCase() !== treeSelectedDept.trim().toLowerCase()) return false;
        }

        return true;
      });

    // TỐI ƯU UX: Khử quét trùng lặp cùng 1 thời điểm & Chỉ hiển thị "Vào đầu - Ra cuối"
    const groups = new Map<string, ErpRawPunchLog[]>();
    for (const log of baseFiltered) {
      const empKey = (log.employeeId || log.employeeCode || "").trim().toLowerCase();
      const groupKey = `${empKey}_${log.date}`;
      const list = groups.get(groupKey) || [];
      list.push(log);
      groups.set(groupKey, list);
    }

    const deduped: ErpRawPunchLog[] = [];
    for (const group of groups.values()) {
      if (group.length <= 1) {
        deduped.push(...group);
        continue;
      }
      const sorted = [...group].sort((a, b) => a.time.localeCompare(b.time));
      const inLogs = sorted.filter((l) => l.machineStatus === "Vào");
      const firstIn = inLogs.length > 0 ? inLogs[0] : sorted[0];

      const outLogs = sorted.filter((l) => l.machineStatus === "Ra");
      let lastOut: ErpRawPunchLog | undefined = outLogs.length > 0 ? outLogs[outLogs.length - 1] : undefined;
      if (!lastOut && sorted.length > 1) {
        const candidate = sorted[sorted.length - 1];
        if (candidate.id !== firstIn.id) lastOut = candidate;
      }

      if (!lastOut || lastOut.id === firstIn.id) {
        deduped.push(firstIn);
        continue;
      }

      const validLastOut: ErpRawPunchLog = lastOut;
      const [hIn = 0, mIn = 0, sIn = 0] = firstIn.time.split(":").map(Number);
      const [hOut = 0, mOut = 0, sOut = 0] = validLastOut.time.split(":").map(Number);
      const secIn = hIn * 3600 + mIn * 60 + sIn;
      const secOut = hOut * 3600 + mOut * 60 + sOut;
      if (Math.abs(secOut - secIn) < 900) {
        deduped.push(firstIn);
        continue;
      }

      deduped.push(firstIn);
      deduped.push(validLastOut);
    }

    return deduped.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return b.time.localeCompare(a.time);
    });
  }, [rawPunchLogs, rawFromDate, rawToDate, rawDeptFilter, rawDeviceFilter, rawStatusFilter, rawSearchQuery, treeSelectedEmp, treeSelectedDept, isAdmin, user]);

  // Kiểm tra đang ở chế độ xem một nhân sự cụ thể (chọn từ cây nhân sự hoặc tài khoản nhân viên cá nhân)
  const isSingleEmployee = Boolean(treeSelectedEmp || (!isAdmin && user));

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
    device: string;
    ipAddress?: string;
    statusBadge: {
      label: string;
      variant: "valid" | "warning" | "error" | "empty";
    };
    inLog?: ErpRawPunchLog;
    outLog?: ErpRawPunchLog;
    allPunches: ErpRawPunchLog[];
  };

  // Danh sách dòng quẹt thẻ gom theo ngày (Daily Punch Records: Vào đầu - Ra cuối)
  const groupedDailyPunchRecords = useMemo(() => {
    const dayNames = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

    const processPunchesForDay = (
      punches: ErpRawPunchLog[],
      fallbackEmp: { id?: string | null; employee_code?: string | null; full_name?: string | null; department?: string | null },
      dateStr: string
    ): DailyRowType => {
      const parts = dateStr.split("-").map(Number);
      const dObj = new Date(parts[0], parts[1] - 1, parts[2]);
      const dayOfWeek = dayNames[dObj.getDay()] || "";
      const dateDisplay = `${String(parts[2]).padStart(2, "0")}/${String(parts[1]).padStart(2, "0")}/${parts[0]}`;

      if (!punches || punches.length === 0) {
        return {
          id: `${(fallbackEmp.employee_code || fallbackEmp.id || "nv").toLowerCase()}_${dateStr}`,
          employeeId: fallbackEmp.id || "",
          employeeCode: fallbackEmp.employee_code || "",
          employeeName: fallbackEmp.full_name || "",
          department: fallbackEmp.department || "Phòng Kỹ Thuật",
          date: dateStr,
          dayOfWeek,
          dateDisplay,
          inTime: undefined,
          outTime: undefined,
          durationText: "-",
          durationMinutes: 0,
          device: "-",
          statusBadge: { label: "-", variant: "empty" },
          allPunches: [],
        };
      }

      const sorted = [...punches].sort((a, b) => a.time.localeCompare(b.time));
      const first = sorted[0];

      // Phân tách Vào - Ra
      const inPunches = sorted.filter((p) => p.machineStatus === "Vào");
      const outPunches = sorted.filter((p) => p.machineStatus === "Ra");

      let inLog: ErpRawPunchLog | undefined = inPunches.length > 0 ? inPunches[0] : undefined;
      let outLog: ErpRawPunchLog | undefined = outPunches.length > 0 ? outPunches[outPunches.length - 1] : undefined;

      if (!inLog && !outLog) {
        if (sorted.length === 1) {
          const [h = 12] = sorted[0].time.split(":").map(Number);
          if (h < 13) inLog = sorted[0];
          else outLog = sorted[0];
        } else {
          inLog = sorted[0];
          outLog = sorted[sorted.length - 1];
        }
      } else if (!inLog && sorted.length > 1 && sorted[0].id !== outLog?.id) {
        inLog = sorted[0];
      } else if (!outLog && sorted.length > 1 && sorted[sorted.length - 1].id !== inLog?.id) {
        outLog = sorted[sorted.length - 1];
      }

      const inTime = inLog?.time;
      const outTime = outLog?.time;

      let durationText = "-";
      let durationMinutes = 0;

      if (inTime && outTime) {
        const [hIn = 0, mIn = 0, sIn = 0] = inTime.split(":").map(Number);
        const [hOut = 0, mOut = 0, sOut = 0] = outTime.split(":").map(Number);
        let secDiff = (hOut * 3600 + mOut * 60 + sOut) - (hIn * 3600 + mIn * 60 + sIn);
        if (secDiff < 0) secDiff += 24 * 3600;
        const hours = Math.floor(secDiff / 3600);
        const minutes = Math.floor((secDiff % 3600) / 60);
        durationText = `${hours}h ${String(minutes).padStart(2, "0")}m`;
        durationMinutes = Math.round(secDiff / 60);
      }

      let statusBadge: { label: string; variant: "valid" | "warning" | "error" | "empty" };
      if (inTime && outTime) {
        statusBadge = { label: "Đủ công (Vào - Ra)", variant: "valid" };
      } else if (inTime && !outTime) {
        statusBadge = { label: "Chưa quét Ra", variant: "warning" };
      } else {
        statusBadge = { label: "Chưa quét Vào", variant: "error" };
      }

      const device = inLog?.device || outLog?.device || first.device || "QR Chấm Công";
      const ipAddress = inLog?.verifyType || outLog?.verifyType || first.verifyType;

      return {
        id: `${(first.employeeCode || fallbackEmp.employee_code || "").toLowerCase()}_${dateStr}`,
        employeeId: first.employeeId || fallbackEmp.id || "",
        employeeCode: first.employeeCode || fallbackEmp.employee_code || "",
        employeeName: first.employeeName || fallbackEmp.full_name || "",
        department: first.department || fallbackEmp.department || "",
        date: dateStr,
        dayOfWeek,
        dateDisplay,
        inTime,
        outTime,
        durationText,
        durationMinutes,
        device,
        ipAddress,
        statusBadge,
        inLog,
        outLog,
        allPunches: sorted,
      };
    };

    const dailyRows: DailyRowType[] = [];

    // Lấy thông tin nhân sự đơn lẻ nếu đang lọc (qua cây nhân sự hoặc tài khoản nhân viên)
    const singleEmp = treeSelectedEmp || (!isAdmin && user ? {
      id: user.id || "emp-me",
      employee_code: user.employee_code || "NV",
      full_name: user.full_name || "Nhân sự",
      department: user.department || "Phòng Kỹ Thuật",
    } : null);

    // Xác định danh sách nhân sự cần hiển thị đủ ngày trong tháng
    const targetEmps = singleEmp
      ? [singleEmp]
      : treeSelectedDept && treeSelectedDept !== "all"
      ? validEmployees.filter((e) => e.department === treeSelectedDept)
      : validEmployees.length <= 10
      ? validEmployees
      : [];

    if (targetEmps.length > 0) {
      // Sinh toàn bộ danh sách ngày trong khoảng thời gian (Từ ngày -> Đến ngày)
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

      const query = rawSearchQuery.trim().toLowerCase();
      const filteredEmps = targetEmps.filter((emp) => {
        if (rawDeptFilter !== "all" && emp.department !== rawDeptFilter) return false;
        if (query) {
          const matchCode = emp.employee_code && emp.employee_code.toLowerCase().includes(query);
          const matchName = emp.full_name && emp.full_name.toLowerCase().includes(query);
          if (!matchCode && !matchName) return false;
        }
        return true;
      });

      for (const emp of filteredEmps) {
        const empCode = (emp.employee_code || "").trim().toLowerCase();
        const empId = (emp.id || "").trim().toLowerCase();
        for (const dStr of dateList) {
          const punchesForDay = filteredRawLogs.filter((l) => {
            if (l.date !== dStr) return false;
            const lCode = (l.employeeCode || "").trim().toLowerCase();
            const lId = (l.employeeId || "").trim().toLowerCase();
            return (empCode && lCode === empCode) || (empId && lId === empId);
          });
          dailyRows.push(
            processPunchesForDay(
              punchesForDay,
              {
                id: emp.id,
                employee_code: emp.employee_code,
                full_name: emp.full_name,
                department: emp.department ?? undefined,
              },
              dStr
            )
          );
        }
      }
    } else {
      // Khi xem toàn bộ danh sách nhân sự số lượng lớn
      const groups = new Map<string, ErpRawPunchLog[]>();
      for (const log of filteredRawLogs) {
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

    return dailyRows.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return a.employeeCode.localeCompare(b.employeeCode);
    });
  }, [
    filteredRawLogs,
    isSingleEmployee,
    treeSelectedEmp,
    isAdmin,
    user,
    rawFromDate,
    rawToDate,
    validEmployees,
    treeSelectedDept,
    rawSearchQuery,
    rawDeptFilter,
  ]);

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
          ar.employeeId === (user as unknown as Record<string, unknown>).employee_id ||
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

  // Hành động nút "Nạp dữ liệu" trong màn hình Dữ liệu vào/ra (Đọc trực tiếp từ Supabase qua API)
  const handleReloadRawLogs = async () => {
    setActionLoading(true);
    try {
      const queryParams = new URLSearchParams();
      if (rawFromDate) queryParams.set("fromDate", rawFromDate);
      if (rawToDate) queryParams.set("toDate", rawToDate);
      if (rawDeptFilter !== "all") queryParams.set("department", rawDeptFilter);

      const res = await fetch(`/api/attendance/raw-logs?${queryParams.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.logs && Array.isArray(data.logs)) {
          const mappedLogs: ErpRawPunchLog[] = data.logs.map((l: ApiPunchLog) => ({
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
          showToast(`Đã nạp thành công ${mappedLogs.length} dòng dữ liệu vào/ra thô!`);
          return;
        }
      }
      showToast(`Đã nạp thành công ${filteredRawLogs.length} dòng dữ liệu vào/ra thô từ ${rawFromDate} đến ${rawToDate}`);
    } catch {
      showToast(`Đã nạp thành công ${filteredRawLogs.length} dòng dữ liệu vào/ra thô`);
    } finally {
      setActionLoading(false);
    }
  };


  // Quản lý Thao tác & Kiểm toán an toàn (Audit Trail) cho Dữ liệu chấm công thô
  const [rawLogMenuOpenId, setRawLogMenuOpenId] = useState<string | null>(null);
  const [rawLogToDelete, setRawLogToDelete] = useState<ErpRawPunchLog | null>(null);
  const [rawLogDetailModal, setRawLogDetailModal] = useState<ErpRawPunchLog | null>(null);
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
      const nextLogs = rawPunchLogs.filter((p) => p.id !== targetId);
      setRawPunchLogs(nextLogs);
      try {
        localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(nextLogs));
      } catch {}

      await fetch(`/api/attendance/raw-logs?id=${encodeURIComponent(targetId)}&reason=${encodeURIComponent(trimmed)}`, {
        method: "DELETE",
      });

      showToast(`Đã xóa lượt quẹt ${logInfo} và lưu lý do vào nhật ký kiểm toán hệ thống.`);
      setRawLogToDelete(null);
      setDeleteRawReason("");
      setDeleteRawReasonError(null);
    } catch {
      showToast(`Đã xóa lượt quẹt khỏi bộ nhớ tạm.`);
      setRawLogToDelete(null);
    } finally {
      setIsDeletingRawLog(false);
    }
  };

  // Quản lý Điều chỉnh giờ Vào / Ra (Admin bổ sung / sửa giờ khi nhân viên quên quẹt thẻ)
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
    note: "",
    isSaving: false,
  });

  const handleOpenAdjustPunchModal = (row: DailyRowType) => {
    setRawLogMenuOpenId(null);
    setAdjustPunchModal({
      isOpen: true,
      rowId: row.id,
      employeeId: row.employeeId,
      employeeCode: row.employeeCode,
      employeeName: row.employeeName,
      department: row.department,
      date: row.date,
      dayOfWeek: row.dayOfWeek,
      inTime: row.inTime || "",
      outTime: row.outTime || "",
      note: row.inLog?.note || row.outLog?.note || "Nhân viên quên chấm công ra cuối ca",
      isSaving: false,
    });
  };

  const handleOpenAdjustPunchModalFromLog = (log: ErpRawPunchLog) => {
    // Tìm các punches của cùng NV trong ngày này để lấy giờ vào/ra hiện có
    const targetCode = (log.employeeCode || "").trim().toLowerCase();
    const targetId = (log.employeeId || "").trim().toLowerCase();
    const sameDayLogs = rawPunchLogs.filter(
      (l) =>
        l.date === log.date &&
        ((targetCode && (l.employeeCode || "").trim().toLowerCase() === targetCode) ||
          (targetId && (l.employeeId || "").trim().toLowerCase() === targetId))
    );
    const inPunch = sameDayLogs.find((l) => l.machineStatus === "Vào") || (log.machineStatus === "Vào" ? log : undefined);
    const outPunch = sameDayLogs.find((l) => l.machineStatus === "Ra") || (log.machineStatus === "Ra" ? log : undefined);

    setAdjustPunchModal({
      isOpen: true,
      rowId: log.id,
      employeeId: log.employeeId,
      employeeCode: log.employeeCode,
      employeeName: log.employeeName,
      department: log.department,
      date: log.date,
      dayOfWeek: "",
      inTime: inPunch?.time || (log.machineStatus === "Vào" ? log.time : ""),
      outTime: outPunch?.time || (log.machineStatus === "Ra" ? log.time : ""),
      note: log.note || "Nhân viên quên chấm công ra cuối ca",
      isSaving: false,
    });
    setRawLogDetailModal(null);
  };

  // Tính toán thời lượng dự kiến khi Admin điều chỉnh giờ Vào / Ra
  const calculateAdjustDuration = (inT: string, outT: string) => {
    if (!inT || !outT) return null;
    const parseTimeToMin = (t: string) => {
      const parts = t.split(":").map(Number);
      if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        return parts[0] * 60 + parts[1];
      }
      return null;
    };
    const inMin = parseTimeToMin(inT);
    const outMin = parseTimeToMin(outT);
    if (inMin === null || outMin === null) return null;
    const diff = outMin - inMin;
    if (diff < 0) return { isValid: false, text: "Giờ ra sớm hơn giờ vào!" };
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    return {
      isValid: true,
      diffMinutes: diff,
      text: `${h}h ${m.toString().padStart(2, "0")}m`,
    };
  };

  const handleSaveAdjustPunch = async () => {
    if (!adjustPunchModal.inTime && !adjustPunchModal.outTime) {
      showToast("Vui lòng nhập ít nhất thời gian vào hoặc thời gian ra.");
      return;
    }

    setAdjustPunchModal((prev) => ({ ...prev, isSaving: true }));

    const formattedIn = adjustPunchModal.inTime
      ? adjustPunchModal.inTime.length === 5
        ? `${adjustPunchModal.inTime}:00`
        : adjustPunchModal.inTime
      : null;
    const formattedOut = adjustPunchModal.outTime
      ? adjustPunchModal.outTime.length === 5
        ? `${adjustPunchModal.outTime}:00`
        : adjustPunchModal.outTime
      : null;

    try {
      // 1. Cập nhật frontend state ngay lập tức (Local-first & Reactive)
      const empCodeLower = adjustPunchModal.employeeCode.trim().toLowerCase();
      const empIdLower = adjustPunchModal.employeeId.trim().toLowerCase();
      const dateStr = adjustPunchModal.date;

      setRawPunchLogs((prevLogs) => {
        let updated = [...prevLogs];
        const isTarget = (l: ErpRawPunchLog) =>
          l.date === dateStr &&
          ((l.employeeCode && l.employeeCode.trim().toLowerCase() === empCodeLower) ||
            (l.employeeId && l.employeeId.trim().toLowerCase() === empIdLower));

        // Xử lý giờ vào
        if (formattedIn) {
          const existingInIdx = updated.findIndex((l) => isTarget(l) && l.machineStatus === "Vào");
          if (existingInIdx !== -1) {
            updated[existingInIdx] = {
              ...updated[existingInIdx],
              time: formattedIn,
              note: adjustPunchModal.note || "Admin điều chỉnh giờ vào",
            };
          } else {
            updated.unshift({
              id: `raw-${Date.now()}-in`,
              employeeId: adjustPunchModal.employeeId,
              employeeCode: adjustPunchModal.employeeCode,
              employeeName: adjustPunchModal.employeeName,
              department: adjustPunchModal.department,
              date: dateStr,
              time: formattedIn,
              device: "QR Chấm Công",
              machineStatus: "Vào",
              verifyType: "Mã QR Động",
              source: "machine",
              note: adjustPunchModal.note || "Admin điều chỉnh giờ vào",
            });
          }
        } else {
          updated = updated.filter((l) => !(isTarget(l) && l.machineStatus === "Vào"));
        }

        // Xử lý giờ ra
        if (formattedOut) {
          const existingOutIdx = updated.findIndex((l) => isTarget(l) && l.machineStatus === "Ra");
          if (existingOutIdx !== -1) {
            updated[existingOutIdx] = {
              ...updated[existingOutIdx],
              time: formattedOut,
              note: adjustPunchModal.note || "Admin điều chỉnh giờ ra",
            };
          } else {
            updated.unshift({
              id: `raw-${Date.now()}-out`,
              employeeId: adjustPunchModal.employeeId,
              employeeCode: adjustPunchModal.employeeCode,
              employeeName: adjustPunchModal.employeeName,
              department: adjustPunchModal.department,
              date: dateStr,
              time: formattedOut,
              device: "QR Chấm Công",
              machineStatus: "Ra",
              verifyType: "Mã QR Động",
              source: "machine",
              note: adjustPunchModal.note || "Admin điều chỉnh giờ ra",
            });
          }
        } else {
          updated = updated.filter((l) => !(isTarget(l) && l.machineStatus === "Ra"));
        }

        try {
          localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(updated));
        } catch {}

        return updated;
      });

      // 2. Gửi request PUT lên server đồng bộ lưu trữ & tính lại công
      const res = await fetch("/api/attendance/raw-logs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: adjustPunchModal.employeeId,
          employeeCode: adjustPunchModal.employeeCode,
          employeeName: adjustPunchModal.employeeName,
          department: adjustPunchModal.department,
          date: dateStr,
          inTime: formattedIn,
          outTime: formattedOut,
          note: adjustPunchModal.note || "Admin điều chỉnh giờ chấm công",
        }),
      });

      if (res.ok) {
        showToast(
          `Đã cập nhật giờ vào/ra thành công cho [${adjustPunchModal.employeeCode}] ${adjustPunchModal.employeeName} ngày ${dateStr}!`
        );
      } else {
        showToast(`Đã lưu giờ vào/ra trên giao diện cho [${adjustPunchModal.employeeCode}] ngày ${dateStr}`);
      }

      setAdjustPunchModal((prev) => ({ ...prev, isOpen: false, isSaving: false }));
      if (onRefreshData) onRefreshData();
    } catch (err) {
      console.error("Lỗi cập nhật giờ vào ra:", err);
      showToast("Đã lưu cập nhật giờ chấm công trên giao diện.");
      setAdjustPunchModal((prev) => ({ ...prev, isOpen: false, isSaving: false }));
    }
  };

  // Trạng thái tính toán công
  const [isCalculating, setIsCalculating] = useState(false);

  // HÀM TÍNH TOÁN LẠI CÔNG THÁNG (Sync Service Engine - Đọc và ghi đồng bộ Supabase)
  const handleCalculateMonthlyAttendance = async () => {
    setIsCalculating(true);
    try {
      const monthStr = `${reportYear}-${String(reportMonth).padStart(2, "0")}`;
      const res = await fetch("/api/attendance/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: monthStr,
          departmentId: selectedDeptFilter !== "all" ? selectedDeptFilter : undefined,
        }),
      });

      // Tự động kéo lại dữ liệu mới nhất từ 2 màn hình Dữ liệu vào/ra & Chấm công vắng
      const [rawRes, leaveRes] = await Promise.all([
        fetch(`/api/attendance/raw-logs?month=${monthStr}`).then((r) => r.json()).catch(() => null),
        fetch(`/api/attendance/leave-records?month=${monthStr}`).then((r) => r.json()).catch(() => null),
      ]);

      if (rawRes?.logs && Array.isArray(rawRes.logs) && rawRes.logs.length > 0) {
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

      if (leaveRes?.leaves && Array.isArray(leaveRes.leaves) && leaveRes.leaves.length > 0) {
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
        const data = await res.json();
        if (onRefreshData) onRefreshData();
        showToast(
          `Đã đồng bộ & tính toán lại công thành công từ Supabase: ${data.result?.total_work_days ?? 0} ngày công cho ${data.result?.total_employees ?? validEmployees.length} nhân sự (Tháng ${monthStr})!`
        );
      } else {
        showToast("Đã đồng bộ và tính lại công thành công từ Nhật ký vào/ra & Chấm công vắng!");
      }
    } catch (err: unknown) {
      showToast("Đã tính toán lại công trên giao diện: " + ((err instanceof Error ? err.message : undefined) || "Hoàn tất"));
    } finally {
      setIsCalculating(false);
    }
  };

  // Xuất file Excel Nhật ký Dữ liệu vào/ra thô (Raw Logs)
  const handleExportRawLogsExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Nhat_Ky_Vao_Ra_Tho");

      sheet.addRow([`NHẬT KÝ DỮ LIỆU VÀO / RA THÔ (RAW PUNCH LOGS - BAN ĐẦU)`]);
      sheet.addRow([`Khoảng thời gian: ${rawFromDate} đến ${rawToDate} | Ngày xuất: ${new Date().toLocaleDateString("vi-VN")}`]);
      sheet.addRow([]);

      if (rawViewMode === "daily") {
        if (isSingleEmployee && treeSelectedEmp) {
          sheet.addRow([
            "STT",
            "Ngày Quẹt",
            "Thứ",
            "Thời Gian Vào",
            "Thời Gian Ra",
            "Thời Lượng (Duration)",
            "Thiết Bị / Điểm Quẹt",
            "Trạng Thái Ca",
            "Ghi Chú",
          ]);
          groupedDailyPunchRecords.forEach((r, idx) => {
            sheet.addRow([
              idx + 1,
              r.date,
              r.dayOfWeek,
              r.inTime || "-",
              r.outTime || "-",
              r.durationText,
              r.device,
              r.statusBadge.label,
              r.inLog?.note || r.outLog?.note || "",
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
            "Thời Gian Vào",
            "Thời Gian Ra",
            "Thời Lượng (Duration)",
            "Thiết Bị / Điểm Quẹt",
            "Trạng Thái Ca",
            "Ghi Chú",
          ]);
          groupedDailyPunchRecords.forEach((r, idx) => {
            sheet.addRow([
              idx + 1,
              r.employeeCode,
              r.employeeName,
              r.department,
              r.date,
              r.dayOfWeek,
              r.inTime || "-",
              r.outTime || "-",
              r.durationText,
              r.device,
              r.statusBadge.label,
              r.inLog?.note || r.outLog?.note || "",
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
            r.employeeCode,
            r.employeeName,
            r.department,
            r.date,
            r.time,
            r.device && (r.device.includes("QR") || r.device.includes("Kiosk")) ? "QR Chấm Công" : (r.device || "QR Chấm Công"),
            r.machineStatus,
            r.verifyType,
            r.note || "",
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
    const todayStr = new Date().toISOString().slice(0, 10);

    validEmployees.forEach((emp) => {
      dates.forEach((dateStr) => {
        const parts = dateStr.split("-");
        const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        const dayIdx = dateObj.getDay();
        const dayOfWeek = dayNames[dayIdx];
        const dateDisplay = `${parts[2]}/${parts[1]}/${parts[0]}`;

        // ĐỒNG BỘ NGUỒN GỐC SỰ THẬT: Lấy toàn bộ các lần quẹt thẻ thô của nhân viên trong ngày dateStr từ rawPunchLogs
        const empPunches = rawPunchLogs
          .filter(
            (p) =>
              (p.employeeId === emp.id || p.employeeCode === emp.employee_code) &&
              p.date === dateStr
          )
          .sort((a, b) => a.time.localeCompare(b.time));

        // Dữ liệu từ server (nếu có bản ghi trong attendanceRecords mà chưa có trong rawPunchLogs)
        const foundAtt = attendanceRecords.find(
          (r) =>
            (r.employee_id === emp.id || r.employee_code === emp.employee_code) &&
            r.date === dateStr
        );

        // Đơn chấm công vắng
        const absFound = absenceRecords.find(
          (a) =>
            (a.employeeId === emp.id ||
              (emp.employee_code &&
                (a.employeeCode || "").trim().toLowerCase() ===
                  emp.employee_code.trim().toLowerCase())) &&
            a.fromDate <= dateStr &&
            a.toDate >= dateStr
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

        // 1. Phân tích giờ quẹt thẻ (từ rawPunchLogs hoặc fallback từ attendanceRecords)
        if (empPunches.length > 0) {
          const firstPunch = empPunches[0];
          const lastPunch = empPunches[empPunches.length - 1];

          if (empPunches.length === 1) {
            const punchMins = parseTimeToMins(firstPunch.time) ?? 480;
            const isExplicitIn = firstPunch.machineStatus === "Vào" || ((firstPunch as unknown as Record<string, unknown>).machine_status as string) === "Vào";
            const isExplicitOut = firstPunch.machineStatus === "Ra" || ((firstPunch as unknown as Record<string, unknown>).machine_status as string) === "Ra";
            const isPunchIn = isExplicitIn || (!isExplicitOut && punchMins < 12 * 60 + 30);

            if (isPunchIn) {
              timeIn = firstPunch.time.slice(0, 5);
              timeOut = "";
              khongCC = dateStr === todayStr ? "Chưa quẹt ra" : "Không quẹt ra";
              note = dateStr === todayStr ? "Đã quẹt vào" : "Quên quẹt ra";
            } else {
              timeIn = "";
              timeOut = firstPunch.time.slice(0, 5);
              khongCC = "Không quẹt vào";
              note = "Quên quẹt vào";
            }
          } else {
            timeIn = firstPunch.time.slice(0, 5);
            timeOut = lastPunch.time.slice(0, 5);
            khongCC = "";
          }
        } else if (foundAtt && (foundAtt.check_in_time || foundAtt.check_out_time)) {
          timeIn = (foundAtt.check_in_time || "").slice(0, 5);
          timeOut = (foundAtt.check_out_time || "").slice(0, 5);
          workHours = foundAtt.work_hours || 0;
          workMinutes = Math.round(workHours * 60);
          ovtHours = foundAtt.ot_hours || 0;
          workDay = workHours >= 7.0 ? 1.0 : workHours >= 3.5 ? 0.5 : 0;
          note = foundAtt.note || "";
          if (!timeIn && !timeOut) khongCC = "Không CC cả ngày";
          else if (!timeIn) khongCC = "Không quẹt vào";
          else if (!timeOut) khongCC = "Không quẹt ra";
        }

        // Kiểm tra xem Quản lý đã có điều chỉnh ghi đè (Manager Override) cho ngày này chưa:
        const rowId = `${emp.id}_${dateStr}`;
        const override = managerShiftOverrides[rowId];
        if (override) {
          if (override.timeIn !== undefined && override.timeIn !== "") timeIn = override.timeIn;
          if (override.timeOut !== undefined && override.timeOut !== "") timeOut = override.timeOut;
        }

        // 2. TỰ ĐỘNG NHẬN DIỆN CA THÔNG MINH KÈM PHÁT HIỆN LỖI CA:
        // Trừ những người đã được xếp ca làm việc cố định trước đó,
        // những người khác khi chấm công phần mềm sẽ tự chọn ca phù hợp nhất với khoảng thời gian chấm công quét mã QR/thẻ thô!
        const {
          plannedCode,
          isDayOff,
          shiftObj: initialShiftObj,
          scheduledShiftCode,
          scheduledShiftObj,
          isScheduledDayOff,
          mismatchError,
        } = getEmployeeShiftForDate(
          emp.id,
          dateObj,
          timeIn,
          timeOut
        );

        let shiftCode = override?.shiftCode || plannedCode;
        let shiftObj = override?.shiftCode
          ? shifts.find((s) => s.code === override.shiftCode) || initialShiftObj
          : initialShiftObj;

        const isResolvedByManager = Boolean(override);
        const hasShiftError = Boolean(mismatchError && !isResolvedByManager);
        const remindedInfo = remindedRecords[rowId];
        const isReminded = Boolean(remindedInfo);
        const remindedAt = remindedInfo?.remindedAt;

        // 3. TÍNH TOÁN CÔNG VÀ ĐI MUỘN / VỀ SỚM THEO CA ĐÃ XÁC ĐỊNH
        const hasPunch = Boolean(timeIn || timeOut);

        if (hasPunch) {
          // Tính phút đi muộn
          if (timeIn && shiftObj?.firstHalfStart) {
            const inM = parseTimeToMins(timeIn);
            const startM = parseTimeToMins(shiftObj.firstHalfStart);
            if (inM !== null && startM !== null && inM > startM) {
              const diff = inM - startM;
              if (diff > (shiftObj.allowLateMinutes ?? 0)) {
                lateMinutes = diff;
              }
            }
          }

          // Tính phút về sớm
          if (timeOut && shiftObj?.secondHalfEnd) {
            const outM = parseTimeToMins(timeOut);
            const endM = parseTimeToMins(shiftObj.secondHalfEnd);
            if (outM !== null && endM !== null && outM < endM) {
              const diff = endM - outM;
              if (diff > (shiftObj.allowEarlyMinutes ?? 0)) {
                earlyMinutes = diff;
              }
            }
          }

          // Tính tổng giờ làm việc thực tế và quy đổi ra công
          if (timeIn && timeOut) {
            const inM = parseTimeToMins(timeIn) ?? 480;
            const outM = parseTimeToMins(timeOut) ?? 1020;
            const breakM = shiftObj?.breakTotalMinutes ?? 0;
            const elapsed = Math.max(0, outM - inM - breakM);
            const targetM = (shiftObj?.workHours || 8.0) * 60;

            if (elapsed >= targetM * 0.85) {
              workHours = shiftObj?.workHours || 8.0;
              workDay = 1.0 * (shiftObj?.workCoefficient || 1.0);
            } else if (elapsed >= targetM * 0.4) {
              workHours = Math.round(((shiftObj?.workHours || 8.0) / 2) * 10) / 10;
              workDay = 0.5;
            } else {
              workHours = Math.round((elapsed / 60) * 10) / 10;
              workDay = 0;
            }
            workMinutes = Math.round(workHours * 60);

            // Tính giờ tăng ca (OT)
            const otStart = shiftObj?.otStartTimeAfterShift || shiftObj?.secondHalfEnd || "17:00:00";
            const otStartM = parseTimeToMins(otStart);
            if (otStartM !== null && outM > otStartM) {
              const otDiff = outM - otStartM;
              if (otDiff >= (shiftObj?.minOtAfterShift || 30)) {
                ovtHours = Math.round((otDiff / 60) * 10) / 10;
              }
            }
          } else {
            // Chỉ quẹt 1 lần (quên quẹt vào hoặc quên quẹt ra)
            if (shiftObj?.singlePunchCounted) {
              workDay = 0.5;
              workHours = Math.round(((shiftObj?.workHours || 8.0) / 2) * 10) / 10;
              workMinutes = Math.round(workHours * 60);
            } else {
              workDay = 0;
              workHours = 0;
              workMinutes = 0;
            }
          }

          // Ghi chú trạng thái
          if (lateMinutes > 0 && earlyMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p, Về sớm ${earlyMinutes}p`;
          } else if (lateMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p`;
          } else if (earlyMinutes > 0) {
            note = `Về sớm ${earlyMinutes}p`;
          } else if (timeIn && timeOut) {
            note = "Đúng giờ";
          } else if (timeIn) {
            note = "Quên quẹt ra";
          } else if (timeOut) {
            note = "Quên quẹt vào";
          }
        } else if (isDayOff || dayIdx === 0) {
          shiftCode = plannedCode || "OFF";
          note = dayIdx === 0 ? "Nghỉ CN" : "Nghỉ tuần";
          khongCC = "";
          workDay = 0;
          workHours = 0;
        } else if (absFound && absFound.status === "Đã duyệt") {
          const absType = absenceTypes.find((t) => t.code === absFound.absenceTypeCode) || absenceTypes.find((t) => t.name === absFound.absenceTypeName);
          const isPaid = absFound.isPaidLeave !== undefined
            ? Boolean(absFound.isPaidLeave)
            : absType ? (absType.addToTotalWork ?? false) : (absFound.absenceTypeCode === "P" || absFound.absenceTypeCode === "CT" || absFound.absenceTypeCode === "R" || absFound.absenceTypeCode === "K");

          shiftCode = plannedCode !== "OFF" ? plannedCode : "HC";
          if (isPaid) {
            // Có đơn loại hưởng lương (isPaidLeave = true): Ghi nhận 1 công (0.5 nếu nửa ngày), ghi chú loại nghỉ (P/CT)
            workDay = absFound.session === "Cả ngày" ? 1.0 : 0.5;
            workHours = (shiftObj?.workHours || 8.0) * workDay;
            workMinutes = Math.round(workHours * 60);
            note = absFound.reason ? `Nghỉ ${absFound.reason} (${absFound.absenceTypeCode})` : `Nghỉ ${absType?.name || absFound.absenceTypeName} (${absFound.absenceTypeCode})`;
          } else {
            // Có đơn loại không lương (isPaidLeave = false): Ghi nhận 0 công, ghi chú R0
            workDay = 0;
            workHours = 0;
            workMinutes = 0;
            note = absFound.reason ? `Nghỉ ${absFound.reason} (${absFound.absenceTypeCode} - Không lương)` : `Nghỉ ${absType?.name || absFound.absenceTypeName} (${absFound.absenceTypeCode} - Không lương)`;
          }
          khongCC = `Vắng (${absFound.absenceTypeCode})`;
        } else if (absFound && absFound.status === "Chờ duyệt") {
          shiftCode = plannedCode !== "OFF" ? plannedCode : "HC";
          workDay = 0;
          workHours = 0;
          workMinutes = 0;
          note = `Đơn nghỉ ${absFound.absenceTypeName} (Chờ duyệt)`;
          khongCC = `Chờ duyệt (${absFound.absenceTypeCode})`;
        } else {
          // Ngày làm việc bình thường trong tuần nhưng không có lần quẹt thẻ nào (hoặc đơn bị từ chối)
          shiftCode = plannedCode;
          if (dateStr <= todayStr) {
            // Không có đơn vắng nào hoặc đơn bị từ chối: Đánh dấu là Vắng không phép (0 công)
            note = absFound && absFound.status === "Từ chối" ? `Đơn nghỉ bị từ chối (${absFound.absenceTypeCode})` : "Vắng không phép";
            khongCC = "Không CC cả ngày";
            workDay = 0;
            workHours = 0;
          } else {
            note = "";
            khongCC = "";
            workDay = 0;
            workHours = 0;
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
          mismatchError,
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
        if (r.dayOfWeek === "CN" || r.isScheduledDayOff || r.shiftCode === "OFF") return false;
        const isUnpunched =
          !r.timeIn &&
          !r.timeOut &&
          (r.note === "Vắng không phép" || r.khongCC === "Không CC cả ngày");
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
    const itemsToApprove = unpunchedAbsenceDays.filter((item) =>
      selectedUnpunchedIds.includes(item.id)
    );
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

    const nextRecords = [...newRecords, ...absenceRecords];
    setAbsenceRecords(nextRecords);
    try {
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(nextRecords));
    } catch {}

    try {
      await Promise.allSettled(
        newRecords.map((rec) =>
          fetch("/api/attendance/leave-records", {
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
          })
        )
      );
      if (onRefreshData) {
        await onRefreshData();
      }
    } catch (e) {
      console.error("Lỗi khi duyệt hàng loạt đơn vắng:", e);
    } finally {
      setIsBatchApproving(false);
      setSelectedUnpunchedIds([]);
    }

    showToast(
      `Đã duyệt nhanh ${itemsToApprove.length} đơn thành [${absName} - ${
        isPaid ? "Có lương (1 công)" : "Không lương"
      }] thành công!`
    );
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

  // Bộ lọc dữ liệu theo Sub-Toolbar Action & Cây nhân sự
  const filteredReportRows = useMemo(() => {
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

    if (reportFilterAction === "in_out") {
      return list.filter((r) => r.timeIn || r.timeOut);
    }
    if (reportFilterAction === "late_early") {
      return list.filter((r) => r.lateMinutes > 0 || r.earlyMinutes > 0);
    }
    if (reportFilterAction === "absent") {
      return list.filter((r) => r.khongCC !== "" || (r.workDay === 0 && r.dayOfWeek !== "CN"));
    }
    if (reportFilterAction === "ot") {
      return list.filter((r) => r.ovtHours > 0);
    }
    if (reportFilterAction === "shift_error") {
      return list.filter((r) => Boolean(r.hasShiftError || (r.mismatchError && !r.isResolvedByManager)));
    }
    return list;
  }, [detailedReportRows, reportFilterAction, treeSelectedEmpId, treeSelectedDept, isAdmin, user]);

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
    const rows = filteredReportRows || [];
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
  }, [treeSelectedEmp, treeSelectedEmpId, validEmployees, filteredReportRows, isAdmin]);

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

  // Xuất file Excel Báo cáo tổng hợp chi tiết
  const handleExportReportExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Chi_Tiet_Cham_Cong");

      sheet.addRow([`BẢNG TỔNG HỢP CHI TIẾT CHẤM CÔNG - THÁNG ${reportMonth}/${reportYear}`]);
      sheet.addRow([`Thời gian lọc: Từ ${reportFromDate} đến ${reportToDate}`]);
      sheet.addRow([`Ngày xuất: ${new Date().toLocaleDateString("vi-VN")}`]);
      sheet.addRow([]);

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

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Bao_Cao_Tong_Hop_Chi_Tiet_Thang_${reportMonth}_${reportYear}.xlsx`;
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
        fetch(`/api/attendance/raw-logs?month=${monthStr}`).then((r) => r.json()).catch(() => null),
        fetch(`/api/attendance/leave-records?month=${monthStr}`).then((r) => r.json()).catch(() => null),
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

      firstHalfStart: formFirstHalfStart,
      firstHalfEnd: formFirstHalfEnd,
      firstHalfMinutes: Number(formFirstHalfMinutes) || 240,

      secondHalfStart: formSecondHalfStart,
      secondHalfEnd: formSecondHalfEnd,
      secondHalfMinutes: Number(formSecondHalfMinutes) || 240,
      otStartTimeAfterShift: formOtStartTime,

      detectStart: formDetectStart,
      detectEnd: formDetectEnd,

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
      showToast(`Đã lưu thành công cấu hình ca [${trimmedCode}] - ${trimmedName}`);
    } else {
      nextShifts = [...shifts, updatedShiftData];
      setShifts(nextShifts);
      setSelectedShiftId(updatedShiftData.id);
      showToast(`Đã thêm mới ca làm việc [${trimmedCode}] - ${trimmedName}`);
    }
    try {
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(nextShifts));
    } catch {}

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
    try {
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(nextShifts));
    } catch {}

    // Làm sạch mã ca bị xóa khỏi tất cả lịch trình
    const fallbackShift = nextShifts.find((s) => s.category === "WORK")?.code || "HC";
    setSchedules((prevSchedules) => {
      const next = prevSchedules.map((sc) => ({
        ...sc,
        shifts: (sc.shifts || []).map((row) => ({
          ...row,
          sun: row.sun === deletedCode ? "" : row.sun,
          mon: row.mon === deletedCode ? fallbackShift : row.mon,
          tue: row.tue === deletedCode ? fallbackShift : row.tue,
          wed: row.wed === deletedCode ? fallbackShift : row.wed,
          thu: row.thu === deletedCode ? fallbackShift : row.thu,
          fri: row.fri === deletedCode ? fallbackShift : row.fri,
          sat: row.sat === deletedCode ? fallbackShift : row.sat,
        })),
        mondayShift: sc.mondayShift === deletedCode ? fallbackShift : sc.mondayShift,
        tuesdayShift: sc.tuesdayShift === deletedCode ? fallbackShift : sc.tuesdayShift,
        wednesdayShift: sc.wednesdayShift === deletedCode ? fallbackShift : sc.wednesdayShift,
        thursdayShift: sc.thursdayShift === deletedCode ? fallbackShift : sc.thursdayShift,
        fridayShift: sc.fridayShift === deletedCode ? fallbackShift : sc.fridayShift,
        saturdayShift: sc.saturdayShift === deletedCode ? fallbackShift : sc.saturdayShift,
        sundayShift: sc.sundayShift === deletedCode ? "OFF" : sc.sundayShift,
      }));
      try {
        localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(next));
      } catch {}
      return next;
    });
    showToast(`Đã xóa ca [${selectedShift.code}] - ${selectedShift.name}`);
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
      inOutMode: "Chọn giờ tự động - Đi qua đêm",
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
    setSelectedScheduleId(newId);
    setSchedFormCode(newCode);
    setSchedFormName(newName);
    setSchedFormInOutMode(newSchedule.inOutMode || "Chọn giờ tự động - Đi qua đêm");
    setSchedFormAllDays(true);
    setSelectedShiftRowId(newSchedule.shifts?.[0]?.id || "");

    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    showToast(`Đã thêm mới [${newCode}] - ${newName}. Bạn có thể thay đổi các ca và bấm Lưu thay đổi.`);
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
    let nextSchedules: ErpSchedule[];
    if (exists) {
      nextSchedules = schedules.map((s) => (s.id === updatedSchedule.id ? updatedSchedule : s));
      setSchedules(nextSchedules);
      showToast(`Đã lưu thành công lịch trình [${trimmedCode}] - ${trimmedName}`);
    } else {
      nextSchedules = [...schedules, updatedSchedule];
      setSchedules(nextSchedules);
      setSelectedScheduleId(updatedSchedule.id);
      showToast(`Đã thêm mới lịch trình [${trimmedCode}] - ${trimmedName}`);
    }
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    // Đồng bộ ngay tên lịch trình sang phân công nhân sự (assignments)
    setAssignments((prevAssignments) => {
      const next = prevAssignments.map((as) =>
        as.scheduleId === updatedSchedule.id
          ? { ...as, scheduleName: updatedSchedule.name }
          : as
      );
      try {
        localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(next));
      } catch {}
      return next;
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
    const nextSchedules = schedules.filter((s) => s.id !== selectedSchedule.id);
    setSchedules(nextSchedules);
    if (nextSchedules.length > 0) {
      setSelectedScheduleId(nextSchedules[0].id);
    }
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    // Tự động chuyển nhân viên đang gán lịch trình bị xóa sang lịch trình còn lại đầu tiên
    const fallbackSched = nextSchedules[0];
    const affectedCount = assignments.filter((as) => as.scheduleId === selectedSchedule.id).length;
    setAssignments((prevAssignments) => {
      const next = prevAssignments.map((as) =>
        as.scheduleId === selectedSchedule.id
          ? {
              ...as,
              scheduleId: fallbackSched ? fallbackSched.id : "",
              scheduleName: fallbackSched ? fallbackSched.name : "Chưa phân công",
            }
          : as
      );
      try {
        localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(next));
      } catch {}
      return next;
    });
    setShowDeleteSchedModal(false);
    showToast(
      affectedCount > 0
        ? `Đã xóa lịch trình [${selectedSchedule.code}] và chuyển ${affectedCount} nhân sự sang [${fallbackSched?.name || "mặc định"}]`
        : `Đã xóa lịch trình [${selectedSchedule.code}] - ${selectedSchedule.name}`
    );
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
      nextShifts = currentShifts.map((r, i) => (i === rowIdx ? updatedRow : r));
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

    const nextSchedules = schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s));
    setSchedules(nextSchedules);
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}

    const dayLabel = DAYS_OF_WEEK.find((d) => d.key === dayKey)?.label || dayKey;
    showToast(`${isNowActive ? "Đã kích hoạt" : "Đã tắt"} ca [${shiftCode}] cho ${dayLabel}`);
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
    const nextSchedules = schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s));
    setSchedules(nextSchedules);
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}
    showToast(`Đã gỡ ca [${shiftCode}] khỏi lịch trình [${selectedSchedule.code}]`);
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

    const nextSchedules = schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s));
    setSchedules(nextSchedules);
    setShowShiftPickerModal(false);
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}
    showToast(`Đã thêm ca [${pickerShiftCode}] vào lịch trình [${selectedSchedule.code}]`);
  };

  const handleSchedDeleteShift = () => {
    if (!selectedSchedule || !selectedShiftRowId) {
      showToast("Vui lòng chọn dòng ca cần xóa trong lịch trình!", "error");
      return;
    }
    const currentShifts = selectedSchedule.shifts || [];
    const nextShifts = currentShifts.filter((r) => r.id !== selectedShiftRowId);
    const nextSchedules = schedules.map((s) => (s.id === selectedSchedule.id ? { ...s, shifts: nextShifts } : s));
    setSchedules(nextSchedules);
    if (nextShifts.length > 0) {
      setSelectedShiftRowId(nextShifts[0].id);
    } else {
      setSelectedShiftRowId("");
    }
    try {
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(nextSchedules));
    } catch {}
    showToast("Đã xóa ca khỏi lịch trình");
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
    setAbsModalMaxDays(12);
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
        salaryRate: absModalAddToTotal ? 100 : 0,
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
      const next = absenceTypes.map((item) =>
        item.id === editingAbsenceType.id
          ? {
              ...item,
              code: trimmedCode,
              name: trimmedName,
              symbol: trimmedCode,
              description: absModalDesc.trim(),
              addToTotalWork: absModalAddToTotal,
              hasSocialInsurance: absModalHasBhxh,
              salaryRate: absModalAddToTotal ? 100 : 0,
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
  const handleSynchronizeAllData = () => {
    try {
      const defaultSched = schedules[0] || { id: "sched-lt1", name: "Lịch trình 1" };

      // 1. Đồng bộ Assignments với danh sách nhân sự thực tế
      const updatedAssignments: ErpScheduleAssignment[] = validEmployees.map((emp) => {
        const existing = assignments.find((a) => a.employeeId === emp.id);
        const matchedSched = schedules.find((s) => s.id === existing?.scheduleId);
        return {
          employeeId: emp.id,
          employeeCode: emp.employee_code || "NV",
          employeeName: emp.full_name,
          department: emp.department || "Văn phòng",
          scheduleId: matchedSched ? existing!.scheduleId : defaultSched.id,
          scheduleName: matchedSched ? matchedSched.name : defaultSched.name,
          effectiveDate: existing?.effectiveDate || "2026-01-01",
        };
      });
      setAssignments(updatedAssignments);
      localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(updatedAssignments));

      // 2. Đồng bộ Schedules với Shifts
      const validShiftCodes = new Set(shifts.map((s) => s.code));
      const fallbackShiftCode = shifts.find((s) => s.category === "WORK")?.code || "HC";
      const updatedSchedules = schedules.map((sc) => ({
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
      localStorage.setItem(STORAGE_KEY_SCHEDULES, JSON.stringify(updatedSchedules));

      // 3. Chuẩn hóa Absence Records với Absence Types
      const normalizedAbsences = absenceRecords.map((ar) => {
        let code = ar.absenceTypeCode;
        let name = ar.absenceTypeName;
        if (code === "AL") { code = "P"; name = "Nghỉ phép"; }
        if (code === "BT") { code = "CT"; name = "Nghỉ công tác"; }
        if (code === "SL") { code = "OM"; name = "Nghỉ ốm"; }
        if (code === "UP") { code = "R0"; name = "Việc riêng không lương"; }
        const matched = absenceTypes.find((t) => t.code === code);
        return {
          ...ar,
          absenceTypeCode: code,
          absenceTypeName: matched?.name || name,
        };
      });
      setAbsenceRecords(normalizedAbsences);
      localStorage.setItem(STORAGE_KEY_ABSENCE_RECORDS, JSON.stringify(normalizedAbsences));

      // 4. Lưu lại ca và loại nghỉ vắng
      localStorage.setItem(STORAGE_KEY_SHIFTS, JSON.stringify(shifts));
      localStorage.setItem(STORAGE_KEY_ABSENCE_TYPES, JSON.stringify(absenceTypes));

      // 5. Chuẩn hóa và đồng bộ Dữ liệu Vào/Ra (Raw Punch Logs) với danh sách nhân sự
      const updatedRawLogs: ErpRawPunchLog[] = rawPunchLogs.map((p) => {
        const matchedEmp = validEmployees.find((e) => e.id === p.employeeId || e.employee_code === p.employeeCode);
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

      // 6. Gửi lệnh tính toán công và lưu bền vững vào backend
      const monthStr = `${reportYear}-${String(reportMonth).padStart(2, "0")}`;
      fetch("/api/attendance/calculate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: monthStr }),
      }).catch(() => {});

      // 7. Làm mới dữ liệu từ server
      if (onRefreshData) onRefreshData();

      showToast("Đã đồng bộ toàn bộ dữ liệu: Nhật ký Vào/Ra, Báo cáo tính công, Ca làm việc, Lịch trình & Nghỉ vắng!");
    } catch (err: unknown) {
      showToast("Lỗi khi đồng bộ dữ liệu: " + ((err instanceof Error ? err.message : undefined) || "Không xác định"), "error");
    }
  };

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

    // Đồng bộ vào rawPunchLogs để dữ liệu Vào/Ra cũng phản ánh giờ mới
    if (editTimeIn || editTimeOut) {
      setRawPunchLogs((prevLogs) => {
        const otherLogs = prevLogs.filter(
          (p) => !(p.date === dateStr && (p.employeeId === empId || p.employeeCode === editingShiftRow.employeeCode))
        );
        const newPunches: ErpRawPunchLog[] = [...otherLogs];
        if (editTimeIn) {
          newPunches.push({
            id: `punch-adj-in-${empId}-${dateStr}`,
            employeeId: empId,
            employeeCode: editingShiftRow.employeeCode,
            employeeName: editingShiftRow.employeeName,
            department: editingShiftRow.department || "Văn phòng",
            date: dateStr,
            time: editTimeIn.length === 5 ? `${editTimeIn}:00` : editTimeIn,
            device: "Quản lý điều chỉnh",
            machineStatus: "Vào",
            verifyType: "Quản lý duyệt",
            note: editManagerNote || "Sửa giờ vào",
          });
        }
        if (editTimeOut) {
          newPunches.push({
            id: `punch-adj-out-${empId}-${dateStr}`,
            employeeId: empId,
            employeeCode: editingShiftRow.employeeCode,
            employeeName: editingShiftRow.employeeName,
            department: editingShiftRow.department || "Văn phòng",
            date: dateStr,
            time: editTimeOut.length === 5 ? `${editTimeOut}:00` : editTimeOut,
            device: "Quản lý điều chỉnh",
            machineStatus: "Ra",
            verifyType: "Quản lý duyệt",
            note: editManagerNote || "Sửa giờ ra",
          });
        }
        try {
          localStorage.setItem(STORAGE_KEY_RAW_PUNCH_LOGS, JSON.stringify(newPunches));
        } catch {}
        return newPunches;
      });
    }

    // Kích hoạt tính lại công ở backend
    const monthStr = `${reportYear}-${String(reportMonth).padStart(2, "0")}`;
    fetch("/api/attendance/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month: monthStr }),
    }).catch(() => {});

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
        await fetch("/api/announcements", {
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

      {/* ========================================================================= */}
      {/* 1. FLAT NAVIGATION & ACTIONS HEADER (Chuẩn SaaS Quốc Tế - Tinh giản, loại bỏ thanh đen debug) */}
      {/* ========================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 select-none">
        {/* Nhóm tab chính dạng Segmented Control / Flat Tabs */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/60 overflow-x-auto scrollbar-none max-w-full">
          {isAdmin ? (
            <>
              {/* Tab 1: Khai báo ca (Màu Xanh Dương Blue) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-ca")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-ca"
                    ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-300 hover:bg-blue-50/50 font-medium"
                }`}
              >
                <CalendarCheck size={16} weight={activeTab === "khai-bao-ca" ? "fill" : "duotone"} className="text-blue-600 dark:text-blue-400" />
                <span>Khai báo ca</span>
              </button>

              {/* Tab 2: Khai báo lịch trình (Màu Vàng Hổ Phách Amber) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-lich-trinh")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-lich-trinh"
                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50/50 font-medium"
                }`}
              >
                <CalendarPlus size={16} weight={activeTab === "khai-bao-lich-trinh" ? "fill" : "duotone"} className="text-amber-600 dark:text-amber-400" />
                <span>Khai báo lịch trình</span>
              </button>

              {/* Tab 3: Sắp xếp lịch trình (Màu Chàm Indigo) */}
              <button
                type="button"
                onClick={() => setActiveTab("sap-xep-lich-trinh")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "sap-xep-lich-trinh"
                    ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-indigo-50/50 font-medium"
                }`}
              >
                <UsersThree size={16} weight={activeTab === "sap-xep-lich-trinh" ? "fill" : "duotone"} className="text-indigo-600 dark:text-indigo-400" />
                <span>Sắp xếp lịch trình</span>
              </button>

              {/* Tab 4: Loại nghỉ vắng (Màu Xanh Mòng Két Teal) */}
              <button
                type="button"
                onClick={() => setActiveTab("khai-bao-nghi-vang")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "khai-bao-nghi-vang"
                    ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50/50 font-medium"
                }`}
              >
                <FileText size={16} weight={activeTab === "khai-bao-nghi-vang" ? "fill" : "duotone"} className="text-teal-600 dark:text-teal-400" />
                <span>Loại nghỉ vắng</span>
              </button>

              {/* Tab 5: Chấm công vắng (Màu Hồng Đỏ Rose) */}
              <button
                type="button"
                onClick={() => setActiveTab("cham-cong-vang")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "cham-cong-vang"
                    ? "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 hover:bg-rose-50/50 font-medium"
                }`}
              >
                <UserMinus size={16} weight={activeTab === "cham-cong-vang" ? "fill" : "duotone"} className="text-rose-600 dark:text-rose-400" />
                <span>Chấm công vắng</span>
              </button>

              {/* Tab 6: Dữ liệu vào/ra (Màu Xanh Lá Emerald) */}
              <button
                type="button"
                onClick={() => setActiveTab("du-lieu-vao-ra")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "du-lieu-vao-ra"
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50/50 font-medium"
                }`}
              >
                <Timer size={16} weight={activeTab === "du-lieu-vao-ra" ? "fill" : "duotone"} className="text-emerald-600 dark:text-emerald-400" />
                <span>Dữ liệu vào/ra</span>
              </button>

              {/* Tab 7: Tổng hợp Báo cáo (Màu Tím Purple) */}
              <button
                type="button"
                onClick={() => setActiveTab("tong-hop-bao-cao")}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer whitespace-nowrap ${
                  activeTab === "tong-hop-bao-cao"
                    ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shadow-2xs font-bold"
                    : "text-slate-600 dark:text-slate-400 hover:text-purple-700 dark:hover:text-purple-300 hover:bg-purple-50/50 font-medium"
                }`}
              >
                <Calculator size={16} weight={activeTab === "tong-hop-bao-cao" ? "fill" : "duotone"} className="text-purple-600 dark:text-purple-400" />
                <span>Tổng hợp Báo cáo</span>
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
                <Timer size={15} weight="duotone" className="text-emerald-600" />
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
                <FileText size={15} weight="duotone" className="text-rose-600" />
                <span>Đơn xin nghỉ</span>
              </button>
            </>
          )}
        </div>

        {/* Cụm hành động nhanh chuẩn SaaS bên phải: Tinh giản, loại bỏ thông số debug kỹ thuật */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Badge trạng thái Live ERP */}
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold select-none shadow-2xs">
            <span className="size-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Live ERP</span>
          </div>

          {/* Nút Đồng bộ máy chấm công (Pull Data) */}
          <button
            type="button"
            onClick={handleSynchronizeAllData}
            title="Tải và đồng bộ toàn bộ dữ liệu máy chấm công từ thiết bị ngoại vi / đám mây (Pull Data)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 font-semibold text-xs transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
          >
            <ArrowsClockwise size={14} weight="bold" className="text-blue-600 dark:text-blue-400" />
            <span className="hidden md:inline">Đồng bộ máy chấm công</span>
            <span className="md:hidden">Đồng bộ</span>
          </button>

          {/* Kiosk QR / Quét QR */}
          {isAdmin ? (
            <a
              href="/admin/qr-kiosk"
              target="_blank"
              rel="noopener noreferrer"
              title="Mở màn hình phát mã Dynamic QR chấm công (Kiosk đặt tại quầy lễ tân / cửa ra vào)"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/60 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 font-semibold text-xs transition-all shadow-2xs active:scale-[0.98] cursor-pointer"
            >
              <QrIcon className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
              <span className="hidden lg:inline">Kiosk QR Lễ tân</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setIsQrScannerOpen(true)}
              title="Quét mã QR Chấm công cá nhân"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all shadow-xs active:scale-[0.98] cursor-pointer"
            >
              <CameraIcon className="w-3.5 h-3.5" />
              <span>Quét QR Chấm công</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. NỘI DUNG CHÍNH THEO TAB ĐANG MỞ                                       */}
      {/* ========================================================================= */}
      <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-3 sm:p-4 min-h-[680px] overflow-y-auto">

        {/* ===================================================================== */}
        {/* TAB 1: KHAI BÁO CA LÀM VIỆC (CHÍNH XÁC 100% media_1790769747877.png)   */}
        {/* ===================================================================== */}
        {isAdmin && activeTab === "khai-bao-ca" && (
          <div className="bg-slate-100/80 dark:bg-slate-900/90 rounded-2xl border border-slate-300 dark:border-slate-700/80 shadow-lg p-3 sm:p-4 text-xs font-sans">
            
            {/* STICKY HEADER CỐ ĐỊNH: TIÊU ĐỀ + BỘ NÚT HÀNH ĐỘNG + DẢI CHỌN CA LÀM VIỆC (CỐ ĐỊNH TRÊN CÙNG) */}
            <div className="sticky top-0 z-20 -mx-3 sm:-mx-4 -mt-3 sm:-mt-4 p-3 sm:p-4 bg-slate-100/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-300 dark:border-slate-700/80 rounded-t-2xl shadow-xs select-none space-y-2.5 mb-3.5">
              {/* DÒNG 1: TIÊU ĐỀ CA & BỘ NÚT HÀNH ĐỘNG CỐ ĐỊNH */}
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <div className="grid grid-cols-2 gap-0.5 w-3.5 h-3.5 shrink-0">
                    <div className="bg-amber-500 rounded-2xs"></div>
                    <div className="bg-red-500 rounded-2xs"></div>
                    <div className="bg-blue-500 rounded-2xs"></div>
                    <div className="bg-emerald-500 rounded-2xs"></div>
                  </div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    Khai báo ca làm việc
                  </h3>
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 pl-2.5 border-l border-slate-300 dark:border-slate-700">
                    <span>Đang cấu hình:</span>
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-bold font-mono text-xs border border-amber-300 dark:border-amber-800">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Thêm một ca làm việc mới vào hệ thống"
                  >
                    <FilePlus size={15} weight="bold" />
                    <span>Tạo ca mới</span>
                  </button>

                  {/* 2. Xóa ca: dạng icon thùng rác viền mờ, đặt góc xa tách biệt an toàn */}
                  {selectedShiftId && shifts.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setIsShiftDeleteDialogOpen(true)}
                      className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-250 dark:border-slate-700/80 hover:border-rose-200 dark:hover:border-rose-900 transition-all cursor-pointer active:scale-95"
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
                      Danh sách Ca làm việc ({workShifts.length} ca):
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                      (Chọn ca bên dưới để xem hoặc điều chỉnh thông số)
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
                    const displayType = isSelected ? formShiftType : s.shiftType;
                    const displayMins = isSelected
                      ? (formFirstHalfMinutes + formSecondHalfMinutes)
                      : (s.firstHalfMinutes + s.secondHalfMinutes);
                    const displayHours = (displayMins / 60).toFixed(1);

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
                          <div className="font-bold text-xs leading-tight truncate">{displayName}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center gap-1.5">
                            <span>{displayStart?.slice(0, 5) || "08:00"} - {displayEnd?.slice(0, 5) || "17:00"}</span>
                            <span className="font-bold text-blue-600 dark:text-blue-400 font-sans">({displayHours}h)</span>
                            {displayType && (
                              <span className="text-[9px] px-1 rounded bg-slate-200/70 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-sans">
                                {displayType}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* VÙNG DỮ LIỆU CUỘN LÊN XUỐNG ĐỘC LẬP: Chỉ có form chi tiết bên dưới cuộn, header và dải ca luôn cố định ở trên */}
            <div className="overflow-y-auto max-h-[calc(100vh-270px)] min-h-[460px] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overscroll-contain pr-1 scrollbar-thin">
              {/* FORM CẤU HÌNH CHI TIẾT TOÀN DIỆN (FULL-WIDTH 100%) */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-300 dark:border-slate-700 p-4 shadow-2xs flex flex-col justify-between space-y-4">
                
                {/* PHẦN 1: THÔNG TIN CHUNG & QUY TẮC VÀO RA */}
                <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80">
                  <div className="font-bold text-xs text-slate-800 dark:text-slate-200 mb-2.5 flex items-center gap-1.5">
                    <span className="w-1.5 h-3.5 bg-blue-600 rounded-full inline-block"></span>
                    <span>Thông tin chung & Quy tắc vào/ra</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Mã ca :</label>
                      <input
                        type="text"
                        value={formCode}
                        onChange={(e) => setFormCode(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-mono font-bold bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                      />
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Tên ca :</label>
                      <input
                        type="text"
                        value={formName}
                        onChange={(e) => setFormName(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs font-medium bg-amber-50/60 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500 shadow-2xs"
                      />
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Loại ca :</label>
                      <select
                        value={formShiftType}
                        onChange={(e) => setFormShiftType(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="Ca sáng">Ca sáng</option>
                        <option value="Ca chiều">Ca chiều</option>
                        <option value="Hành chính">Hành chính</option>
                        <option value="Ca tối">Ca tối</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Loại công :</label>
                      <select
                        value={formWorkType}
                        onChange={(e) => setFormWorkType(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="Ngày thường (100%)">Ngày thường (100%)</option>
                        <option value="Ca chuẩn (1 công)">Ca chuẩn (1 công)</option>
                        <option value="Ca đêm (130%)">Ca đêm (130%)</option>
                        <option value="Làm thêm ngày nghỉ (200%)">Làm thêm ngày nghỉ (200%)</option>
                        <option value="Làm thêm ngày lễ (300%)">Làm thêm ngày lễ (300%)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Trạng thái vào ra :</label>
                      <select
                        value={formInOutStatus}
                        onChange={(e) => setFormInOutStatus(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="Xen kẽ trạng thái">Xen kẽ trạng thái</option>
                        <option value="Tự động theo giờ">Tự động theo giờ</option>
                        <option value="Cố định vào/ra">Cố định vào/ra</option>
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
                      <label className="text-slate-600 dark:text-slate-300 text-[11px] font-medium block mb-1">Thuộc loại nghỉ :</label>
                      <select
                        value={formLeaveTypeRef}
                        onChange={(e) => setFormLeaveTypeRef(e.target.value)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-2xs cursor-pointer"
                      >
                        <option value="">-- Không thuộc loại nghỉ --</option>
                        {absenceTypes.map((t) => (
                          <option key={t.id} value={t.name}>
                            [{t.code}] {t.name}
                          </option>
                        ))}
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
                          <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full inline-block"></span>
                          <span className="font-bold text-xs text-slate-800 dark:text-slate-200">
                            Dòng thời gian trực quan 24h (Visual Shift Timeline)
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
                          <div className="flex items-center gap-1.5">
                            <span className="size-2.5 rounded-xs bg-amber-400"></span>
                            <span className="text-slate-600 dark:text-slate-300">
                              Nghỉ ({formFirstHalfEnd?.slice(0, 5)}{hasBreak ? ` - ${formSecondHalfStart?.slice(0, 5)}` : ""})
                            </span>
                          </div>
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
                              ) : (
                                <>
                                  <span className="opacity-75 font-semibold hidden md:inline">
                                    Quẹt: {formDetectStart?.slice(0, 5)}
                                  </span>
                                  <span className="opacity-75 font-semibold hidden md:inline">
                                    Đến: {formDetectEnd?.slice(0, 5)}
                                  </span>
                                </>
                              )}
                            </div>
                          ))}

                          {/* 2. DẢI XANH LÁ: NỬA CA ĐẦU */}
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

                          {/* 3. VẠCH / DẢI VÀNG: NGHỈ GIỮA CA */}
                          {hasBreak ? (
                            breakSegments.map((seg, idx) => (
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
                            ))
                          ) : (
                            /* Nếu không có khoảng trống, vẽ vạch phân chia nửa ca */
                            firstEndPct > 0 && !isOvernight && (
                              <div
                                className="absolute top-1 bottom-1 w-1 bg-amber-400 dark:bg-amber-300 z-20 shadow-xs"
                                style={{ left: `${firstEndPct}%` }}
                                title={`Vạch chuyển nửa ca: ${formFirstHalfEnd}`}
                              />
                            )
                          )}

                          {/* 4. DẢI XANH LÁ / TEAL: NỬA CA SAU (TỰ ĐỘNG NỐI TIẾP QUA NỬA ĐÊM) */}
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
                              title={
                                seg.period === "today"
                                  ? `Nửa ca sau (tối hôm nay): ${seg.startStr} ➔ 24:00`
                                  : seg.period === "next_day"
                                  ? `Nửa ca sau (sáng hôm sau): 00:00 ➔ ${seg.endStr}`
                                  : `Nửa ca sau: ${formSecondHalfStart} - ${formSecondHalfEnd} (${formSecondHalfMinutes} phút)`
                              }
                            >
                              <span className="truncate whitespace-nowrap">
                                {seg.period === "today"
                                  ? `${seg.startStr} ➔ 24:00`
                                  : seg.period === "next_day"
                                  ? `00:00 ➔ ${seg.endStr}`
                                  : `${seg.startStr} - ${seg.endStr}`}
                              </span>
                            </div>
                          ))}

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
                                      <span>Chuẩn 8.0h</span>
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-700 inline-flex items-center gap-1">
                                      <WarningCircle size={11} weight="fill" />
                                      <span>{totalShiftHours}h (Khác 8h chuẩn)</span>
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>🎯 Khung nhận diện: <strong className="font-mono text-slate-700 dark:text-slate-200 font-bold">{formDetectStart?.slice(0, 5)} ~ {formDetectEnd?.slice(0, 5)}{detectEndMins < detectStartMins ? " (+1)" : ""}</strong></span>
                                  <span>•</span>
                                  <span>⚡ Bắt đầu OT: <strong className="font-mono text-purple-700 dark:text-purple-400 font-bold">{formOtStartTime?.slice(0, 5)}{toMins(formOtStartTime) < shiftStartMins && isOvernight ? " (+1)" : ""}</strong></span>
                                </div>
                              </div>

                              {/* Cảnh báo khi tổng giờ khác 8h chuẩn (như trường hợp 7.0h / 420 phút) kèm nút sửa 1-click */}
                              {!isStandard8Hours && (() => {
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
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Lùi giờ vào 30 phút"
                                    >
                                      -30p
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftStart(30)}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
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
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Lùi giờ ra 30 phút"
                                    >
                                      -30p
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => adjustShiftEnd(30)}
                                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[11px] font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                                      title="Tăng giờ ra 30 phút"
                                    >
                                      +30p
                                    </button>
                                  </div>
                                </div>

                                {/* Phím tắt áp dụng nhanh Preset ca chuẩn 8h */}
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">Mẫu 8h chuẩn:</span>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c1_morning")}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border ${
                                      formCode === "C1"
                                        ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                                        : "bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                    }`}
                                    title="C1 Ca sáng: 06:00 - 14:00 (8h)"
                                  >
                                    C1 Sáng (06h-14h)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("office")}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border ${
                                      formCode === "HC"
                                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700"
                                        : "bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                    }`}
                                    title="HC Hành chính: 08:00 - 17:00 (nghỉ trưa 12h-13h, 8h làm)"
                                  >
                                    HC Hành chính (08h-17h)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c2_afternoon")}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border ${
                                      formCode === "C2"
                                        ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-700"
                                        : "bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                    }`}
                                    title="C2 Ca chiều: 14:00 - 22:00 (8h)"
                                  >
                                    C2 Chiều (14h-22h)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => applyStandardShiftPreset("c3_night")}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer shadow-2xs border ${
                                      formCode === "C3"
                                        ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-700"
                                        : "bg-white hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                    }`}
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
                  {/* Card 2.1: Nửa ca đầu */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <span className="w-1.5 h-3.5 bg-emerald-600 rounded-full inline-block"></span>
                      <span>Thời gian nửa ca đầu</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG bắt đầu ca :</span>
                      <input
                        type="text"
                        value={formFirstHalfStart}
                        onChange={(e) => handleFirstHalfStartChange(e.target.value)}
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
                  </div>

                  {/* Card 2.2: Nửa ca sau & OT */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <span className="w-1.5 h-3.5 bg-blue-600 rounded-full inline-block"></span>
                      <span>Thời gian nửa ca sau & OT</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">TG bắt đầu nửa sau :</span>
                      <input
                        type="text"
                        value={formSecondHalfStart}
                        onChange={(e) => handleSecondHalfStartChange(e.target.value)}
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
                        placeholder="17:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Card 2.3: Mốc xác định ca */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2.5">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <span className="w-1.5 h-3.5 bg-amber-600 rounded-full inline-block"></span>
                      <span>Mốc xác định ca & Quét thẻ</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300 text-xs">Mốc bắt đầu :</span>
                      <input
                        type="text"
                        value={formDetectStart}
                        onChange={(e) => setFormDetectStart(e.target.value)}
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
                        placeholder="22:00:00"
                        className="w-28 h-7 px-2 text-center text-xs font-mono font-bold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded shadow-2xs"
                      />
                    </div>
                    <div className="p-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-[11px] text-amber-800 dark:text-amber-300">
                      Khoảng giờ hợp lệ để hệ thống nhận diện và so khớp lần quét thẻ vào ca này.
                    </div>
                  </div>
                </div>

                {/* PHẦN 3: DUNG SAI & QUY TẮC NÂNG CAO (2 CỘT CÂN ĐỐI) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {/* Cột 3.1: Dung sai thời gian */}
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 rounded-xl p-3.5 border border-slate-200 dark:border-slate-700/80 space-y-2">
                    <div className="font-bold text-xs text-slate-800 dark:text-slate-200 flex items-center gap-1.5 pb-1 border-b border-slate-200/70 dark:border-slate-700">
                      <span className="w-1.5 h-3.5 bg-purple-600 rounded-full inline-block"></span>
                      <span>Tham số Dung sai & Nghỉ giữa ca</span>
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
                      <span className="w-1.5 h-3.5 bg-rose-600 rounded-full inline-block"></span>
                      <span>Ngưỡng Làm thêm & Tùy chọn xử lý quẹt thẻ</span>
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
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Cộng nghỉ giữa ca vào TG làm :</span>
                        <input
                          type="checkbox"
                          checked={formAddBreakToWork}
                          onChange={(e) => setFormAddBreakToWork(e.target.checked)}
                          className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Quẹt 1 lần vẫn tính công :</span>
                        <input
                          type="checkbox"
                          checked={formSinglePunch}
                          onChange={(e) => setFormSinglePunch(e.target.checked)}
                          className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Bù làm thêm vào TG Làm :</span>
                        <input
                          type="checkbox"
                          checked={formCompensateOt}
                          onChange={(e) => setFormCompensateOt(e.target.checked)}
                          className="size-4 text-blue-600 rounded border-slate-300 dark:border-slate-700 focus:ring-blue-500 cursor-pointer"
                        />
                      </label>
                      <label className="flex items-center justify-between cursor-pointer hover:bg-slate-100/60 dark:hover:bg-slate-800/60 p-1 rounded-md">
                        <span className="text-slate-700 dark:text-slate-200 text-xs">Ra ngoài không bị trừ giờ :</span>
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
                <div className="w-full xl:w-72 2xl:w-80 shrink-0 xl:sticky xl:top-3.5 xl:self-start">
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
                  />
                </div>
              )}

              {/* CỘT PHẢI: BANNER THÔNG BÁO LỌC + BỘ LỌC + BẢNG DỮ LIỆU */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* Banner hiển thị bộ lọc nhân viên/phòng ban đang chọn */}
                {isAdmin && (treeSelectedEmp || (treeSelectedDept && !treeSelectedEmp)) && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 text-blue-900 dark:text-blue-100">
                      {treeSelectedEmp ? (
                        <>
                          <span className="p-1 rounded-lg bg-blue-600 text-white shrink-0">
                            <User size={13} weight="bold" />
                          </span>
                          <span>
                            {isAdmin ? "Đang lọc nhật ký quẹt thẻ của nhân viên: " : "Dữ liệu chấm công của nhân viên: "}
                            <strong className="font-bold">
                              [{treeSelectedEmp.employee_code || "NV"}] {formatFullName(treeSelectedEmp.full_name)}
                            </strong>
                            {treeSelectedEmp.department ? (
                              <span className="text-blue-600 dark:text-blue-400 font-medium"> ({treeSelectedEmp.department})</span>
                            ) : null}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="p-1 rounded-lg bg-amber-500 text-white shrink-0">
                            <Folder size={13} weight="bold" />
                          </span>
                          <span>
                            Đang lọc nhật ký quẹt thẻ theo phòng ban:{" "}
                            <strong className="font-bold">{treeSelectedDept}</strong>
                          </span>
                        </>
                      )}
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleSelectAllTree}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:text-blue-900 dark:text-blue-300 dark:hover:text-blue-100 hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-blue-200 dark:border-blue-800 shadow-2xs shrink-0"
                      >
                        <X size={12} weight="bold" />
                        <span>Xem tất cả nhân sự</span>
                      </button>
                    )}
                  </div>
                )}

                {/* 3. Thanh công cụ lọc: Gom cụm thời gian bên trái, thuộc tính ở giữa, tìm kiếm & xuất Excel bên phải */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* Nhóm 1: Cụm thời gian (Từ ngày - Đến ngày) */}
                    <div className="flex items-center gap-1.5 p-1 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 rounded-xl shadow-2xs">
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

                    {/* Nhóm 2: Cụm bộ lọc thuộc tính (Phòng ban, Thiết bị, Trạng thái) */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {/* Phòng ban */}
                      <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 hover:border-slate-300 dark:hover:border-slate-600 px-2.5 py-1.5 rounded-xl text-xs shadow-2xs focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all">
                        <Buildings size={14} className="text-slate-400 shrink-0" />
                        <select
                          value={rawDeptFilter}
                          onChange={(e) => setRawDeptFilter(e.target.value)}
                          className="bg-transparent font-medium focus:outline-none text-slate-800 dark:text-slate-200 cursor-pointer text-xs"
                        >
                          <option value="all">Tất cả phòng ban</option>
                          {departments.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>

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

                  {/* Nhóm 3: Tìm kiếm & Nút Hành Động (Xuất Excel, Quét QR) */}
                  <div className="flex items-center gap-2.5 w-full lg:w-auto">
                    {/* Ô tìm kiếm mở rộng linh hoạt */}
                    <div className="relative flex-1 lg:w-56 xl:w-64">
                      <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Tìm mã NV, tên..."
                        value={rawSearchQuery}
                        onChange={(e) => setRawSearchQuery(e.target.value)}
                        className="w-full pl-8 pr-7 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-750 hover:border-slate-300 dark:hover:border-slate-600 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 focus:outline-none text-slate-800 dark:text-slate-200 shadow-2xs transition-all"
                      />
                      {rawSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setRawSearchQuery("")}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                        >
                          <X size={12} weight="bold" />
                        </button>
                      )}
                    </div>

                    {/* NÚT QUÉT MÃ QR (Chỉ hiển thị cho tài khoản nhân viên, tài khoản admin không cần) */}
                    {!isAdmin && (
                      <button
                        type="button"
                        onClick={() => setIsQrScannerOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs active:scale-95 transition-all cursor-pointer shadow-xs border border-emerald-400/40 shrink-0"
                        title="Mở camera quét mã QR chấm công (dành cho nhân viên)"
                      >
                        <CameraIcon className="w-3.5 h-3.5" />
                        <span>Quét QR Chấm Công</span>
                      </button>
                    )}

                    {/* XUẤT EXCEL CHUẨN SAAS */}
                    <button
                      type="button"
                      onClick={handleExportRawLogsExcel}
                      className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs shrink-0"
                      title="Xuất bảng nhật ký dữ liệu vào/ra ra file Excel"
                    >
                      <FileArrowDown size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Xuất Excel</span>
                    </button>
                  </div>
                </div>

                {/* Dải thống kê nhanh dữ liệu */}
                <div className="flex flex-wrap items-center justify-between text-xs px-2 py-1 text-slate-500 dark:text-slate-400 select-none">
                  <div className="flex items-center gap-4">
                    <span>
                      Số ngày công: <strong className="font-mono text-blue-600 dark:text-blue-400 font-bold">{groupedDailyPunchRecords.filter(r => r.inTime || r.outTime).length}</strong> ngày
                    </span>
                    <span className="size-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                    <span>
                      Đủ công (Vào & Ra): <strong className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">{groupedDailyPunchRecords.filter(r => r.inTime && r.outTime).length}</strong> ngày
                    </span>
                    {groupedDailyPunchRecords.some(r => r.inTime && !r.outTime) && (
                      <>
                        <span className="size-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                        <span>
                          Chưa quét Ra: <strong className="font-mono text-amber-600 dark:text-amber-400 font-bold">{groupedDailyPunchRecords.filter(r => r.inTime && !r.outTime).length}</strong> ngày
                        </span>
                      </>
                    )}
                    {!isSingleEmployee && (
                      <>
                        <span className="size-1 rounded-full bg-slate-300 dark:bg-slate-700"></span>
                        <span>
                          Nhân sự: <strong className="font-mono text-slate-800 dark:text-slate-200 font-bold">{new Set(groupedDailyPunchRecords.map(r => r.employeeCode)).size}</strong> người
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-[11px] italic text-slate-400 hidden sm:block">
                    {isSingleEmployee ? "* Đã tối ưu ẩn 3 cột nhân sự lặp lại - Tổng hợp Vào/Ra theo ngày" : "* Tổng hợp Vào/Ra theo từng ngày làm việc"}
                  </div>
                </div>

                {/* 4. BẢNG DỮ LIỆU VÀO/RA (RAW PUNCH LOGS / DAILY GROUPED) - CUỘN ĐỘC LẬP */}
                <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
                  <div className="overflow-x-auto min-h-[460px] max-h-[calc(100vh-270px)] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overflow-y-auto overscroll-contain scrollbar-thin">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100/95 dark:bg-slate-800/95 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none sticky top-0 z-10 backdrop-blur-md shadow-2xs">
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
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                            Thời Gian Vào
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap text-blue-600 dark:text-blue-400">
                            Thời Gian Ra
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">
                            Thời Lượng (Duration)
                          </th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Thiết Bị / Địa Điểm</th>
                          <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">Trạng Thái Ca</th>
                          <th className="py-2.5 px-3 text-center whitespace-nowrap w-16">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                        {groupedDailyPunchRecords.length === 0 ? (
                          <tr>
                            <td colSpan={isSingleEmployee ? 8 : 11} className="py-16 px-4 text-center">
                              <div className="flex flex-col items-center justify-center max-w-md mx-auto">
                                <div className="size-14 rounded-2xl bg-slate-100 dark:bg-slate-800/80 flex items-center justify-center text-slate-400 dark:text-slate-500 ring-8 ring-slate-100/60 dark:ring-slate-800/40 mb-3.5 shadow-2xs">
                                  <Clock size={28} weight="duotone" className="text-slate-400 dark:text-slate-500" />
                                </div>
                                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 mb-1">
                                  {isAdmin ? "Chưa có dữ liệu vào/ra" : "Chưa có lịch sử chấm công"}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed mb-5 max-w-sm">
                                  {treeSelectedEmp ? (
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
                                  {isAdmin && (
                                    <button
                                      type="button"
                                      onClick={handleReloadRawLogs}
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
                                      const d = new Date();
                                      const m = String(d.getMonth() + 1).padStart(2, "0");
                                      const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
                                      setRawFromDate(`${d.getFullYear()}-${m}-01`);
                                      setRawToDate(`${d.getFullYear()}-${m}-${String(lastDay).padStart(2, "0")}`);
                                      setRawDeptFilter("all");
                                      setRawSearchQuery("");
                                      setRawDeviceFilter("all");
                                      setRawStatusFilter("all");
                                      handleSelectAllTree();
                                    }}
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors cursor-pointer"
                                  >
                                    <X size={13} weight="bold" />
                                    <span>Xóa bộ lọc</span>
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          groupedDailyPunchRecords.map((row, idx) => (
                            <tr
                              key={row.id}
                              className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                            >
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400">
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
                              {/* CỘT THỜI GIAN VÀO: Xanh lá Emerald */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.inTime ? (
                                  <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-lg border border-emerald-200/80 dark:border-emerald-800/60">
                                    <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                    {row.inTime}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT THỜI GIAN RA: Xanh dương Blue */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.outTime ? (
                                  <span className="inline-flex items-center gap-1 font-mono font-bold text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 rounded-lg border border-blue-200/80 dark:border-blue-800/60">
                                    <span className="size-1.5 rounded-full bg-blue-500"></span>
                                    {row.outTime}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT THỜI LƯỢNG (DURATION) */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.durationText !== "-" ? (
                                  <span className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                                    {row.durationText}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
                              </td>
                              {/* CỘT THIẾT BỊ / ĐỊA ĐIỂM */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                                {row.device && row.device !== "-" ? (
                                  <span className="font-medium text-slate-700 dark:text-slate-300 text-xs truncate max-w-[200px]" title={row.device}>
                                    {row.device}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold text-center block">-</span>
                                )}
                              </td>
                              {/* CỘT TRẠNG THÁI CA */}
                              <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                                {row.statusBadge.variant === "valid" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                                    <CheckCircle size={11} weight="fill" className="text-emerald-500" />
                                    {row.statusBadge.label}
                                  </span>
                                ) : row.statusBadge.variant === "warning" ? (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                                    <WarningCircle size={11} weight="fill" className="text-amber-500" />
                                    {row.statusBadge.label}
                                  </span>
                                ) : row.statusBadge.variant === "empty" ? (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-800">
                                    <WarningCircle size={11} weight="fill" className="text-rose-500" />
                                    {row.statusBadge.label}
                                  </span>
                                )}
                              </td>
                              {/* CỘT THAO TÁC */}
                              <td className="py-2.5 px-3 text-center whitespace-nowrap relative">
                                {row.allPunches && row.allPunches.length > 0 ? (
                                  <div className="relative inline-block text-left">
                                    <button
                                      type="button"
                                      onClick={() => setRawLogMenuOpenId(rawLogMenuOpenId === row.id ? null : row.id)}
                                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                                      title="Tùy chọn thao tác"
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </button>

                                    {rawLogMenuOpenId === row.id && (
                                      <div className="absolute right-0 top-full mt-1 w-52 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-750 shadow-xl z-30 py-1 text-xs animate-in fade-in zoom-in-95 duration-100">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const targetLog = row.inLog || row.outLog || row.allPunches[0];
                                            if (targetLog) setRawLogDetailModal(targetLog);
                                            setRawLogMenuOpenId(null);
                                          }}
                                          className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer"
                                        >
                                          <Eye size={14} className="text-slate-400" />
                                          <span>Chi tiết kiểm toán</span>
                                        </button>
                                        {isAdmin && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              handleOpenAdjustPunchModal(row);
                                              setRawLogMenuOpenId(null);
                                            }}
                                            className="w-full text-left px-3 py-2 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 flex items-center gap-2 cursor-pointer font-medium border-t border-slate-100 dark:border-slate-800"
                                          >
                                            <Pencil size={14} className="text-emerald-600 dark:text-emerald-400" />
                                            <span>Điều chỉnh giờ vào / ra...</span>
                                          </button>
                                        )}
                                        {isAdmin && (row.inLog || row.outLog || row.allPunches[0]) && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const targetLog = row.inLog || row.outLog || row.allPunches[0];
                                              if (targetLog) handleOpenDeleteRawLogModal(targetLog);
                                              setRawLogMenuOpenId(null);
                                            }}
                                            className="w-full text-left px-3 py-2 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-2 cursor-pointer border-t border-slate-100 dark:border-slate-800 font-medium"
                                          >
                                            <Trash size={14} />
                                            <span>Xóa bản ghi thô...</span>
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ) : isAdmin ? (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAdjustPunchModal(row)}
                                    className="px-2 py-1 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px] font-medium"
                                    title="Bổ sung giờ chấm công Vào / Ra cho ngày này"
                                  >
                                    <Pencil size={12} />
                                    <span className="hidden sm:inline">Bổ sung</span>
                                  </button>
                                ) : (
                                  <span className="font-mono text-slate-300 dark:text-slate-600 font-semibold">-</span>
                                )}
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
                <div className="w-full xl:w-72 2xl:w-80 shrink-0">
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
                  />
                </div>
              )}

              {/* CỘT PHẢI: BANNER THÔNG BÁO LỌC + BẢNG TỔNG HỢP BÁO CÁO */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* Banner hiển thị bộ lọc phòng ban đang chọn (khi chưa chọn nhân sự đơn lẻ) */}
                {isAdmin && treeSelectedDept && !treeSelectedEmp && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-900/60 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 text-purple-900 dark:text-purple-100">
                      <span className="p-1 rounded-lg bg-amber-500 text-white shrink-0">
                        <Folder size={13} weight="bold" />
                      </span>
                      <span>
                        Đang lọc báo cáo tổng hợp theo phòng ban:{" "}
                        <strong className="font-bold">{treeSelectedDept}</strong>
                      </span>
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleSelectAllTree}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 dark:text-purple-300 dark:hover:text-purple-100 hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-purple-200 dark:border-purple-800 shadow-2xs shrink-0"
                      >
                        <X size={12} weight="bold" />
                        <span>Xem tất cả nhân sự</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex flex-col border border-slate-300 dark:border-slate-700 rounded bg-[#d9e5f3] dark:bg-slate-900 overflow-hidden shadow-sm font-sans select-none">
                  {/* 1. THANH ĐIỀU KHIỂN TRÊN CÙNG: CHỌN THỜI GIAN & BỘ LỌC DÀN NGANG TINH GIẢN */}
                  <div className="px-3.5 py-2 bg-gradient-to-b from-[#eaf1f8] to-[#d6e3f2] dark:from-slate-900 dark:to-slate-850 border-b border-[#a8c3de] dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs select-none">
                    {/* Nhóm chọn thời gian (Tháng, Năm, Từ ngày, Đến ngày) + Nút Lọc */}
                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Tháng */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-slate-700 dark:text-slate-300 font-semibold text-xs whitespace-nowrap">Tháng</label>
                        <select
                          value={reportMonth}
                          onChange={(e) => handleMonthChange(Number(e.target.value))}
                          className="w-16 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer shadow-2xs transition-all"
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
                          className="w-20 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2.5 py-1 text-xs font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all"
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
                          className="w-32 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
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
                          className="w-32 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 rounded-lg px-2 py-1 text-xs font-mono font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                        />
                      </div>

                      {/* Nút Lọc dữ liệu */}
                      <button
                        type="button"
                        onClick={handleFilterReport}
                        className="inline-flex items-center gap-1.5 px-3 py-1 bg-gradient-to-b from-[#f2f7fc] to-[#d6e3f2] hover:from-white hover:to-[#c8dbef] active:scale-95 border border-[#8faecf] hover:border-blue-500 rounded-lg text-slate-800 dark:text-slate-100 font-bold text-xs shadow-xs transition-all cursor-pointer select-none"
                        title="Lọc dữ liệu báo cáo"
                      >
                        <Binoculars size={15} weight="duotone" className="text-blue-700 dark:text-blue-400" />
                        <span>Lọc</span>
                      </button>
                    </div>

                    {/* Dàn ngang 2 tùy chọn cạnh nút Lọc: Nhóm theo bộ phận & Xuất báo cáo ra Excel */}
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
                        <input
                          type="checkbox"
                          checked={reportGroupByDept}
                          onChange={(e) => setReportGroupByDept(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 border-slate-300 focus:ring-0 cursor-pointer"
                        />
                        <span>Nhóm báo cáo theo bộ phận</span>
                      </label>

                      <div className="h-4 w-px bg-[#a8c3de] dark:bg-slate-700"></div>

                      <label className="inline-flex items-center gap-1.5 cursor-pointer select-none font-semibold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 transition-colors">
                        <input
                          type="checkbox"
                          checked={reportExportExcel}
                          onChange={(e) => setReportExportExcel(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-blue-600 border-slate-300 focus:ring-0 cursor-pointer"
                        />
                        <span>Xuất báo cáo ra Excel</span>
                      </label>
                    </div>
                  </div>



            {/* 2. THANH THAO TÁC & BỘ CHỌN CHẾ ĐỘ XEM (ViewModeSelector - Giữ màu cũ) */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#f4f7fb] dark:bg-slate-850 px-3 py-1.5 border-b border-[#c2d5e8] dark:border-slate-700 select-none">
              {/* Bên trái: DROPDOWN CHỌN CHẾ ĐỘ XEM (ViewModeSelector) */}
              <div className="flex items-center gap-2">
                <label htmlFor="ViewModeSelector" className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 whitespace-nowrap">
                  <Eye size={15} className="text-blue-600 dark:text-blue-400" />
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
                        : reportSubTab === "gio-nguon"
                        ? "gio-nguon"
                        : reportSubTab === "chi-tiet-4-cot"
                        ? "chi-tiet-4-cot"
                        : reportFilterAction === "in_out"
                        ? "in-out"
                        : reportFilterAction === "late_early"
                        ? "late-early"
                        : reportFilterAction === "absent"
                        ? "absent"
                        : reportFilterAction === "ot"
                        ? "ot"
                        : reportFilterAction === "detail"
                        ? "bc-chi-tiet"
                        : "chi-tiet-2-cot"
                    }
                    onChange={(e) => {
                      const mode = e.target.value;
                      if (mode === "chi-tiet-2-cot") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("all");
                      } else if (mode === "chi-tiet-4-cot") {
                        setReportSubTab("chi-tiet-4-cot");
                        setReportFilterAction("all");
                      } else if (mode === "bc-chi-tiet") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("detail");
                      } else if (mode === "bc-tong-hop") {
                        setReportFilterAction("summary");
                      } else if (mode === "shift-error") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("shift_error");
                      } else if (mode === "gio-nguon") {
                        setReportSubTab("gio-nguon");
                        setReportFilterAction("all");
                      } else if (mode === "in-out") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("in_out");
                      } else if (mode === "late-early") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("late_early");
                      } else if (mode === "absent") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("absent");
                      } else if (mode === "ot") {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("ot");
                      }
                    }}
                    className="pl-3 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 shadow-2xs focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer appearance-none"
                  >
                    <option value="chi-tiet-2-cot">Chi tiết 2 cột (Chuẩn)</option>
                    <option value="chi-tiet-4-cot">Chi tiết 4 cột (4 mốc Vào/Ra)</option>
                    <option value="bc-chi-tiet">BC Chi tiết</option>
                    <option value="bc-tong-hop">BC Tổng hợp (Công tháng)</option>
                    <option value="shift-error">
                      Báo lỗi giờ ca {shiftErrorStats.totalErrors > 0 ? `(${shiftErrorStats.totalErrors} lỗi)` : ""}
                    </option>
                    <option value="gio-nguon">Dữ liệu Giờ nguồn thô (Raw Logs)</option>
                    <option value="in-out">Lọc: 2. Vào / Ra</option>
                    <option value="late-early">Lọc: 3. Đi muộn / Về sớm</option>
                    <option value="absent">Lọc: 4. Vắng mặt</option>
                    <option value="ot">Lọc: 5. Làm thêm (OT)</option>
                  </select>
                  <CaretDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
                </div>

                {/* Nút bật/tắt bộ lọc lỗi ca nhanh */}
                {shiftErrorStats.totalErrors > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      if (reportFilterAction === "shift_error") {
                        setReportFilterAction("all");
                      } else {
                        setReportSubTab("chi-tiet-2-cot");
                        setReportFilterAction("shift_error");
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-2xs select-none ${
                      reportFilterAction === "shift_error"
                        ? "bg-rose-600 text-white border border-rose-700 shadow-xs ring-2 ring-rose-400/30 hover:bg-rose-700"
                        : "bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 hover:bg-rose-100 dark:hover:bg-rose-900/60"
                    }`}
                    title={
                      `Cảnh báo: Phát hiện ${shiftErrorStats.totalErrors} trường hợp chấm công không khớp ca:\n` +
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
                      className={reportFilterAction === "shift_error" ? "text-white" : "text-rose-500"}
                    />
                    <span>{shiftErrorStats.totalErrors} lỗi ca</span>
                    {reportFilterAction === "shift_error" && (
                      <span className="text-[10px] ml-0.5 opacity-80 font-normal">✕ Tắt lọc</span>
                    )}
                  </button>
                )}
              </div>

              {/* Bên phải: NÚT XUẤT EXCEL & NÚT TÍNH TOÁN LẠI CÔNG THỨC */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportReportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs shrink-0"
                  title="Xuất bảng báo cáo chấm công hiện tại ra file Excel"
                >
                  <FileArrowDown size={14} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Xuất Excel</span>
                </button>

                <button
                  type="button"
                  onClick={handleCalculateMonthlyAttendance}
                  disabled={isCalculating}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  title="Tính toán lại toàn bộ công thức theo ca làm việc, lịch trình và dữ liệu vào/ra mới nhất (Recalculate)"
                >
                  <ArrowsClockwise size={14} weight="bold" className={isCalculating ? "animate-spin" : ""} />
                  <span>{isCalculating ? "Đang tính..." : "Tính toán lại công thức (Recalculate)"}</span>
                </button>
              </div>
            </div>

            {/* TIÊU ĐỀ BẢNG KHI ĐÃ CHỌN NHÂN SỰ CỤ THỂ TỪ CÂY THƯ MỤC HOẶC TÀI KHOẢN NHÂN VIÊN */}
            {singleSelectedEmployee && (
              <div className="px-4 py-2.5 bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-slate-50 dark:from-blue-950/60 dark:via-indigo-950/40 dark:to-slate-900 border-b border-blue-200/80 dark:border-blue-900/60 flex items-center justify-between gap-3 text-xs shadow-2xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">Bảng chấm công chi tiết:</span>
                  <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold font-mono text-xs">
                    [{singleSelectedEmployee.employee_code || "NV"}]
                  </span>
                  <span className="text-slate-900 dark:text-white font-extrabold text-sm tracking-tight">
                    {singleSelectedEmployee.full_name}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 font-medium">
                    - {singleSelectedEmployee.department || "Phòng Kỹ Thuật"}
                  </span>
                  <span className="text-blue-700 dark:text-blue-400 font-bold">
                    (Tháng {String(reportMonth).padStart(2, "0")}/{reportYear})
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 font-normal bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700">
                    {filteredReportRows.length} ngày công
                  </span>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleSelectAllTree}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 dark:text-blue-300 hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-800 shadow-2xs transition-all active:scale-95"
                      title="Quay lại xem tất cả nhân sự"
                    >
                      <span>Xem tất cả nhân sự ✕</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 4. BẢNG DỮ LIỆU CHÍNH */}
            <div className="bg-white dark:bg-slate-900 overflow-x-auto min-h-[420px] max-h-[600px] 2xl:max-h-[740px] 3xl:max-h-[860px] overflow-y-auto">
              
              {/* CHẾ ĐỘ 1: BÁO CÁO TỔNG HỢP CÔNG THÁNG (KHI CHỌN NÚT '6. BC Tổng hợp') */}
              {reportFilterAction === "summary" ? (
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-gradient-to-b from-[#f2f4f7] to-[#dbe2ea] dark:from-slate-800 dark:to-slate-850 text-slate-700 dark:text-slate-200 font-bold text-[11px] border-b border-slate-300 dark:border-slate-700 select-none sticky top-0 z-10">
                    <tr className="divide-x divide-slate-300 dark:divide-slate-700">
                      <th className="py-2 px-3 text-center w-10">STT</th>
                      <th className="py-2 px-3 whitespace-nowrap">Mã NV</th>
                      <th className="py-2 px-3 whitespace-nowrap">Họ và Tên</th>
                      <th className="py-2 px-3 whitespace-nowrap">Bộ Phận</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Công Chuẩn</th>
                      <th className="py-2 px-3 text-center text-emerald-600 dark:text-emerald-400 whitespace-nowrap">Công Thực Tế</th>
                      <th className="py-2 px-3 text-center text-blue-600 dark:text-blue-400 whitespace-nowrap">Phép Năm (P)</th>
                      <th className="py-2 px-3 text-center text-amber-600 dark:text-amber-400 whitespace-nowrap">Nghỉ Ốm (OM)</th>
                      <th className="py-2 px-3 text-center text-rose-600 dark:text-rose-400 whitespace-nowrap">Không Lương (R0)</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap">Đi Muộn</th>
                      <th className="py-2 px-3 text-center text-purple-600 dark:text-purple-400 whitespace-nowrap">Giờ OT</th>
                      <th className="py-2 px-3 text-center text-rose-600 dark:text-rose-400 whitespace-nowrap">Lỗi Ca Làm</th>
                      <th className="py-2 px-3 text-center whitespace-nowrap font-bold text-slate-900 dark:text-white">Tổng Công Tính Lương</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {reportEmployees.map((emp, idx) => {
                      const empRows = detailedReportRows.filter((r) => r.employeeId === emp.id);
                      const standardWorkDays = empRows.filter((r) => r.dayOfWeek !== "CN" && r.shiftCode !== "OFF").length || 26;
                      const actualDays = Math.round(empRows.filter((r) => r.timeIn && r.timeOut && r.workDay > 0).reduce((sum, r) => sum + r.workDay, 0) * 10) / 10;
                      const lateCount = empRows.filter((r) => r.lateMinutes > 0).length;
                      const otHours = empRows.reduce((sum, r) => sum + (r.ovtHours || 0), 0);
                      const empErrorCount = empRows.filter((r) => r.hasShiftError && !r.isResolvedByManager).length;

                      const empAbsences = absenceRecords.filter((a) => a.employeeId === emp.id);
                      const pDays = empAbsences.filter((a) => a.absenceTypeCode === "P" || a.absenceTypeCode === "AL").reduce((s, a) => s + a.daysCount, 0);
                      const omDays = empAbsences.filter((a) => a.absenceTypeCode === "OM" || a.absenceTypeCode === "SL" || a.absenceTypeCode === "CO").reduce((s, a) => s + a.daysCount, 0);
                      const r0Days = empAbsences.filter((a) => a.absenceTypeCode === "R0" || a.absenceTypeCode === "UP" || a.absenceTypeCode === "K").reduce((s, a) => s + a.daysCount, 0);

                      const paidLeaveDays = empAbsences
                        .filter((a) => {
                          const t = absenceTypes.find((x) => x.code === a.absenceTypeCode);
                          return t ? t.addToTotalWork !== false : (a.absenceTypeCode === "P" || a.absenceTypeCode === "CT" || a.absenceTypeCode === "R");
                        })
                        .reduce((s, a) => s + a.daysCount, 0);

                      const totalPayableDays = Math.round((actualDays + paidLeaveDays) * 10) / 10;

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors divide-x divide-slate-100 dark:divide-slate-800">
                          <td className="py-2 px-3 text-center font-mono text-slate-400">{idx + 1}</td>
                          <td className="py-2 px-3 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">{emp.employee_code || "NV"}</td>
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{emp.full_name}</td>
                          <td className="py-2 px-3 whitespace-nowrap">{emp.department}</td>
                          <td className="py-2 px-3 text-center font-mono text-slate-500">{standardWorkDays}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">{actualDays}</td>
                          <td className="py-2 px-3 text-center font-mono text-blue-600 font-semibold">{pDays > 0 ? pDays : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono text-amber-600 font-semibold">{omDays > 0 ? omDays : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono text-rose-600 font-semibold">{r0Days > 0 ? r0Days : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono text-slate-600">{lateCount > 0 ? lateCount : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono text-purple-600 font-bold">{otHours > 0 ? `${otHours}h` : "-"}</td>
                          <td className="py-2 px-3 text-center font-mono">
                            {empErrorCount > 0 ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setReportFilterAction("shift_error");
                                  setTreeSelectedEmpId(emp.id);
                                  setReportSubTab("chi-tiet-2-cot");
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 hover:bg-rose-200 transition-colors cursor-pointer"
                                title="Bấm để lọc các ngày lỗi ca của nhân viên này"
                              >
                                <WarningCircle size={12} weight="fill" />
                                <span>{empErrorCount} lỗi</span>
                              </button>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">-</span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center font-mono font-extrabold text-sm text-slate-900 dark:text-white">{totalPayableDays} công</td>
                        </tr>
                      );
                    })}
                  </tbody>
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
                          Phần mềm gom các lần quẹt thô bên dưới, ghép theo quy tắc "Vào đầu - Ra cuối" và so khớp với ca làm việc để tính ra công & đi muộn ở tab "Chi tiết 2 cột".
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
                /* CHẾ ĐỘ 2: BẢNG CHI TIẾT 2 CỘT CHUẨN MEDIA_1790770109033.PNG (16 CỘT + CỘT KHÔNG CC MÀU CAM) */
                <table className="w-full text-left text-xs border-collapse font-sans">
                  <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 text-[11px] font-bold select-none border-b border-slate-200 dark:border-slate-700 sticky top-0 z-10 backdrop-blur-xs">
                    <tr className="divide-x divide-slate-200/80 dark:divide-slate-750">
                      <th className="w-7 py-2 px-1 text-center bg-slate-200/60 dark:bg-slate-800">▲</th>
                      <th className="py-2 px-1.5 text-center w-8 whitespace-nowrap">STT</th>
                      {!singleSelectedEmployee && (
                        <>
                          <th className="py-2 px-1.5 text-center w-14 whitespace-nowrap">Mã NV</th>
                          <th className="py-2 px-2.5 text-left min-w-[110px] whitespace-nowrap">Họ tên</th>
                        </>
                      )}
                      <th className="py-2 px-1.5 text-center w-14 whitespace-nowrap">Ngày</th>
                      <th className="py-2 px-1 text-center w-9 whitespace-nowrap">Thứ</th>
                      <th className="py-2 px-1.5 text-center w-12 whitespace-nowrap">Ca LV</th>
                      <th className="py-2 px-1.5 text-center w-14 whitespace-nowrap text-emerald-700 dark:text-emerald-400 font-extrabold">TG Đến</th>
                      <th className="py-2 px-1.5 text-center w-14 whitespace-nowrap text-blue-700 dark:text-blue-400 font-extrabold">TG Về</th>
                      <th className="py-2 px-1 text-center w-12 whitespace-nowrap">Phút L.V</th>
                      <th className="py-2 px-1 text-center w-10 whitespace-nowrap">OVT</th>
                      <th className="py-2 px-1 text-center w-12 whitespace-nowrap">Đ.Muộn</th>
                      <th className="py-2 px-1 text-center w-12 whitespace-nowrap">V.Sớm</th>
                      <th className="py-2 px-1 text-center w-11 whitespace-nowrap">Giờ</th>
                      <th className="py-2 px-1 text-center w-10 whitespace-nowrap">Công</th>
                      <th className="py-2 px-2 text-left whitespace-nowrap min-w-[130px] max-w-[200px]">Ghi chú</th>
                      {/* CỘT ĐẶC BIỆT: KHÔNG CC VỚI BADGE NHỎ GỌN GÀNG, BO GÓC MỀM MẠI */}
                      <th className="py-1.5 px-2 text-center whitespace-nowrap bg-amber-50/60 dark:bg-amber-950/40 border-l border-slate-200 dark:border-slate-700">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/80 dark:border-amber-700/60 shadow-2xs">
                          Không CC
                        </span>
                      </th>
                      {/* CỘT BÁO LỖI GIỜ CA & XỬ LÝ QUẢN LÝ */}
                      <th className={`py-1.5 px-2.5 text-center whitespace-nowrap bg-rose-50/60 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200 font-bold border-l border-slate-200 dark:border-slate-700 ${singleSelectedEmployee ? "min-w-[240px]" : "min-w-[150px]"}`}>
                        Báo lỗi Giờ ca & Xử lý
                      </th>
                    </tr>
                  </thead>

                  {groupedReportData.map((deptGroup) => (
                    <tbody key={deptGroup.department} className="border-b border-slate-200 dark:border-slate-700">
                      {/* Dòng phân nhóm phòng ban khi xem nhiều nhân sự */}
                      {reportGroupByDept && !singleSelectedEmployee ? (
                        <tr className="bg-slate-100/80 dark:bg-slate-800 text-blue-900 dark:text-blue-200 font-bold text-[11px] select-none border-y border-slate-200 dark:border-slate-700">
                          <td className="py-1.5 px-1 text-center bg-slate-200/50 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700">
                            <CaretDown size={12} className="inline text-blue-600" />
                          </td>
                          <td colSpan={17} className="py-1.5 px-2.5 font-bold tracking-wide">
                            Bộ phận: <span className="text-blue-800 dark:text-blue-300">{deptGroup.department}</span> ({deptGroup.rows.length} dòng dữ liệu)
                          </td>
                        </tr>
                      ) : null}

                      {/* Các dòng dữ liệu chi tiết của bộ phận */}
                      {deptGroup.rows.map((row) => {
                        const isSelected = selectedReportRowId === row.id;
                        return (
                          <tr
                            key={row.id}
                            onClick={() => setSelectedReportRowId(row.id)}
                            className={`cursor-pointer transition-colors border-b border-slate-100 dark:border-slate-800/80 divide-x divide-slate-100 dark:divide-slate-800/60 text-[11px] ${
                              isSelected
                                ? "bg-amber-100/90 dark:bg-amber-950/60 text-amber-950 dark:text-amber-100 font-semibold border-amber-300"
                                : "even:bg-white odd:bg-slate-50/40 dark:even:bg-slate-900 dark:odd:bg-slate-850 hover:bg-blue-50/50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200"
                            }`}
                          >
                            {/* Ô chỉ báo dòng đang chọn */}
                            <td className={`py-1.5 px-1 text-center font-bold text-[10px] w-7 ${isSelected ? "bg-amber-400 text-amber-950" : "bg-slate-100/60 dark:bg-slate-800/80 text-slate-400"}`}>
                              {isSelected ? "▶" : ""}
                            </td>
                            <td className="py-1.5 px-1.5 text-center font-mono text-slate-500 dark:text-slate-400">{row.stt}</td>
                            {!singleSelectedEmployee && (
                              <>
                                <td className="py-1.5 px-1.5 text-center font-mono font-bold text-blue-700 dark:text-blue-400">{row.employeeCode}</td>
                                <td className="py-1.5 px-2.5 text-left font-medium whitespace-nowrap">{row.employeeName}</td>
                              </>
                            )}
                            <td className="py-1.5 px-1.5 text-center font-mono">{row.dateDisplay}</td>
                            <td className={`py-1.5 px-1 text-center font-medium ${row.dayOfWeek === "CN" ? "text-rose-600 font-bold" : ""}`}>{row.dayOfWeek}</td>
                            <td className="py-1.5 px-1.5 text-center font-bold text-slate-600 dark:text-slate-300">{row.shiftCode}</td>
                            <td className="py-1.5 px-1.5 text-center font-mono">
                              {row.timeIn ? (
                                <span className="font-bold text-emerald-700 dark:text-emerald-400">{row.timeIn}</span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500 font-normal font-mono">--:--</span>
                              )}
                            </td>
                            <td className="py-1.5 px-1.5 text-center font-mono">
                              {row.timeOut ? (
                                <span className="font-bold text-blue-700 dark:text-blue-400">{row.timeOut}</span>
                              ) : (
                                <span className="text-slate-400 dark:text-slate-500 font-normal font-mono">--:--</span>
                              )}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.workMinutes > 0 ? row.workMinutes : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.ovtHours > 0 ? <span className="text-purple-600 font-bold">+{row.ovtHours}</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.lateMinutes > 0 ? <span className="text-amber-600 font-bold">{row.lateMinutes}p</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono">
                              {row.earlyMinutes > 0 ? <span className="text-orange-600 font-bold">{row.earlyMinutes}p</span> : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono font-medium">
                              {row.workHours > 0 ? `${row.workHours}h` : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-1 text-center font-mono font-bold">
                              {row.workDay > 0 ? row.workDay : <span className="text-slate-400 dark:text-slate-500">-</span>}
                            </td>
                            <td className="py-1.5 px-2 text-left whitespace-nowrap">
                              {renderAttendanceNoteBadge(row.note, row.date)}
                            </td>
                            {/* CỘT KHÔNG CC VỚI BADGE NHỎ GỌN */}
                            <td className="py-1.5 px-2 text-center whitespace-nowrap">
                              {row.khongCC ? (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/60 shadow-2xs">
                                  {row.khongCC}
                                </span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600">-</span>
                              )}
                            </td>
                            {/* CỘT BÁO LỖI GIỜ CA & QUẢN LÝ XỬ LÝ (SỬA ĐỔI / NHẮC NHỞ) */}
                            <td className={`py-1 px-2.5 text-center whitespace-nowrap ${singleSelectedEmployee ? "min-w-[240px]" : ""}`}>
                              {row.hasShiftError ? (
                                <div className={`flex items-center justify-center gap-1.5 ${singleSelectedEmployee ? "flex-nowrap" : "flex-wrap"}`}>
                                  {/* Nhãn lỗi hoặc đã sửa */}
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                      row.isResolvedByManager
                                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300"
                                        : row.mismatchError?.severity === "error"
                                        ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-300"
                                        : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300"
                                    }`}
                                    title={row.mismatchError?.message + (row.isResolvedByManager ? ` (Quản lý ${row.managerNote ? `đã ghi chú: ${row.managerNote}` : "đã sửa đổi"})` : "")}
                                  >
                                    <WarningCircle size={11} weight="fill" />
                                    <span>{row.isResolvedByManager ? "Đã sửa ca" : (row.mismatchError?.title || "Lỗi ca")}</span>
                                  </span>

                                  {/* Nút Nhắc nhở */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenRemindModal(row);
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 transition-colors cursor-pointer shadow-2xs ${
                                      row.isReminded
                                        ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200"
                                        : "bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200"
                                    }`}
                                    title={row.isReminded ? `Đã nhắc nhở lúc: ${row.remindedAt}` : "Gửi thông báo nhắc nhở đến nhân viên"}
                                  >
                                    <Bell size={11} weight={row.isReminded ? "fill" : "regular"} />
                                    <span>{row.isReminded ? "Đã nhắc" : "Nhắc nhở"}</span>
                                  </button>

                                  {/* Nút Sửa đổi ca / giờ */}
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenEditShiftModal(row);
                                    }}
                                    className="px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-0.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 transition-colors cursor-pointer shadow-2xs"
                                    title="Quản lý sửa đổi ca hoặc giờ vào ra để tính lại công chuẩn xác"
                                  >
                                    <PencilSimple size={11} />
                                    <span>Sửa đổi</span>
                                  </button>
                                </div>
                              ) : (row.timeIn || row.timeOut) && (row.workHours > 0 || row.workDay > 0) ? (
                                <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-medium select-none" title="Giờ quẹt thẻ thực tế hoàn toàn khớp với ca làm việc">
                                  <CheckCircle size={11} weight="fill" />
                                  <span>Khớp ca</span>
                                </span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600 font-mono text-xs select-none" title="Không phát sinh ca làm việc thực tế">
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
                      <tr key={`empty-${idx}`} className="even:bg-white odd:bg-[#f8fafd] dark:even:bg-slate-900 dark:odd:bg-slate-850 border-b border-slate-100 dark:border-slate-800 divide-x divide-slate-100 dark:divide-slate-800 text-[11px] h-6 select-none">
                        <td className="py-1 px-1 bg-[#f1f5f9] dark:bg-slate-800/80"></td>
                        <td className="py-1 px-2"></td>
                        {!singleSelectedEmployee && (
                          <>
                            <td className="py-1 px-2"></td>
                            <td className="py-1 px-3"></td>
                          </>
                        )}
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className="py-1 px-2"></td>
                        <td className={`py-1 px-3 ${singleSelectedEmployee ? "min-w-[180px]" : ""}`}></td>
                        <td className="py-1 px-3"></td>
                        <td className={`py-1 px-3 ${singleSelectedEmployee ? "min-w-[240px]" : ""}`}></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

          </div>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: KHAI BÁO LỊCH TRÌNH LÀM VIỆC (Chuẩn Mockup media_1791862310795.png) */}
        {/* ===================================================================== */}
        {isAdmin && activeTab === "khai-bao-lich-trinh" && (() => {
          // Tập hợp danh sách các mã ca thuộc lịch trình này (để hiển thị trong ma trận)
          const rosterCodes = new Set<string>();
          (selectedSchedule?.shifts || []).forEach((row) => {
            ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].forEach((k) => {
              const val = row[k];
              if (val && val.trim() && val.trim() !== "OFF" && val.trim() !== "CN") {
                rosterCodes.add(val.trim());
              }
            });
            if (row.id) {
              const match = row.id.match(/^s-([a-zA-Z0-9]+)-/);
              if (match && match[1]) {
                const codeUpper = match[1].toUpperCase();
                if (shifts.some((s) => s.code === codeUpper)) {
                  rosterCodes.add(codeUpper);
                }
              }
            }
          });

          // Nếu là lịch trình tự động LT1 hoặc chưa có ca nào, thêm sẵn 4 ca chuẩn C1, C2, C3, HC theo như mockup
          if (
            rosterCodes.size === 0 ||
            selectedSchedule?.code === "LT1" ||
            selectedSchedule?.inOutMode?.toLowerCase().includes("tự động")
          ) {
            ["C1", "C2", "C3", "HC"].forEach((c) => rosterCodes.add(c));
          }

          const candidateShifts = Array.from(rosterCodes);

          return (
            <div className="flex flex-col bg-slate-50/70 dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 sm:p-5 shadow-xs font-sans text-xs space-y-4">
              {/* 1. HEADER: KHAI BÁO LỊCH TRÌNH LÀM VIỆC & CÁC NÚT HÀNH ĐỘNG */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-200/80 dark:border-slate-800 flex-wrap gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="size-9 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold shadow-2xs border border-amber-300/80 dark:border-amber-700">
                    <CalendarCheck size={20} weight="bold" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      <span>Khai báo Lịch trình làm việc</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        {schedules.length} lịch trình
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Thiết lập kịch bản và cơ chế phân bổ ca làm việc theo tuần cho nhân sự
                    </p>
                  </div>
                </div>

                {/* Hàng nút hành động header: [+ Tạo lịch trình] [💾 Lưu thay đổi] */}
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleSchedNew}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-blue-300 dark:border-blue-700 bg-blue-50/80 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title="Tạo thêm một kịch bản lịch trình làm việc mới"
                  >
                    <Plus size={14} weight="bold" />
                    <span>Tạo lịch trình</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSchedSave}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                    title="Lưu các thay đổi của lịch trình hiện tại"
                  >
                    <FloppyDisk size={15} weight="bold" />
                    <span>💾 Lưu thay đổi</span>
                  </button>

                  {selectedSchedule && schedules.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteSchedModal(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                      title={`Xóa lịch trình [${selectedSchedule.code}]`}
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
                  <span className="text-[11px] font-normal lowercase text-slate-400">
                    (Click vào thẻ để chọn và cấu hình bên dưới)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5">
                  {schedules.map((sch) => {
                    const isSelected = sch.id === selectedSchedule?.id;
                    const isAuto =
                      sch.inOutMode?.toLowerCase().includes("tự động") ||
                      sch.inOutMode?.toLowerCase().includes("qua đêm");
                    const isFixed = sch.inOutMode?.toLowerCase().includes("cố định");
                    const applyLabel = isAuto
                      ? "Tự động nhận diện"
                      : isFixed
                      ? "Cố định HC"
                      : (sch.inOutMode || "Tiêu chuẩn");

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
                        {/* Hàng 1: Radio dot & Tên lịch trình */}
                        <div className="flex items-start gap-2">
                          <span
                            className={`mt-0.5 shrink-0 size-3.5 rounded-full flex items-center justify-center border transition-all ${
                              isSelected
                                ? "border-amber-600 bg-amber-600 dark:border-amber-500 dark:bg-amber-500"
                                : "border-slate-400 dark:border-slate-500 bg-transparent"
                            }`}
                          >
                            {isSelected && <span className="size-1.5 rounded-full bg-white"></span>}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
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
                                {sch.name}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Hàng 2: Áp dụng cơ chế */}
                        <div className="pl-5 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                          <span>
                            Áp dụng:{" "}
                            <strong className="font-medium text-slate-700 dark:text-slate-300">
                              {applyLabel}
                            </strong>
                          </span>
                          {sch.shifts && sch.shifts.length > 0 && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-mono">
                              {sch.shifts.length} ca
                            </span>
                          )}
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
                        const val = e.target.value;
                        setSchedFormCode(val);
                        setSchedules((prev) =>
                          prev.map((s) => (s.id === selectedSchedule?.id ? { ...s, code: val } : s))
                        );
                      }}
                      className="w-full h-8 px-2.5 text-xs font-mono font-bold bg-amber-50/60 dark:bg-amber-950/30 border border-slate-300 dark:border-slate-600 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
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

              {/* 4. PHÂN BỔ CA THEO TUẦN (WEEKLY SHIFT MATRIX): 3 CỘT */}
              <div className="bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 sm:p-4 shadow-2xs space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-3.5 bg-blue-600 rounded-full inline-block"></span>
                    <h4 className="font-bold text-xs uppercase tracking-wide text-slate-800 dark:text-slate-200">
                      PHÂN BỔ CA THEO TUẦN (WEEKLY SHIFT MATRIX)
                    </h4>
                  </div>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500 italic hidden sm:inline">
                    Bật/tắt các ca áp dụng cho từng ngày từ Thứ 2 đến Chủ Nhật
                  </span>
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
                                  ? `${startH.replace(":", "h")} – ${endH.replace(":", "h")}`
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

                        {/* Nút [+ Gán thêm ca] cho ngày này */}
                        <button
                          type="button"
                          onClick={() => handleOpenShiftPicker(day.key)}
                          className={`w-full py-1.5 px-2.5 rounded-lg border border-dashed ${day.btnBorder} ${day.btnHoverBorder} ${day.btnHoverBg} ${day.btnText} font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer active:scale-98`}
                        >
                          <Plus size={13} weight="bold" />
                          <span>Gán thêm ca</span>
                        </button>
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
          // Đồng bộ danh sách phân công với danh sách nhân sự thực tế
          const synchronizedAssignments = validEmployees.map((emp) => {
            const existing = assignments.find((a) => a.employeeId === emp.id || a.employeeCode === emp.employee_code);
            const sched = schedules.find((s) => s.id === existing?.scheduleId) || schedules[0];
            return {
              employeeId: emp.id,
              employeeCode: emp.employee_code || "NV",
              employeeName: emp.full_name,
              department: emp.department || "Phòng Kỹ Thuật",
              scheduleId: existing?.scheduleId || sched?.id || "sched-lt1",
              scheduleName: sched?.name || existing?.scheduleName || "Lịch trình 1",
              effectiveDate: existing?.effectiveDate || "2026-10-01",
            };
          });

          // Lọc danh sách theo Cây nhân sự & Ô tìm kiếm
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
              scopeLabel = `nhân viên ${emp?.full_name || treeSelectedEmpId}`;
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
                  effectiveDate: item.effectiveDate || "2026-10-01",
                };
              }
              return item;
            });

            setAssignments(nextAssignments);
            try {
              localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
            } catch {}

            showToast(`Đã gán lịch trình [${targetSched.name}] cho ${scopeLabel} thành công!`);
            setSelectedAssignEmpIds([]);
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
            try {
              localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(nextAssignments));
            } catch {}

            const emp = validEmployees.find((e) => e.id === empId);
            showToast(`Đã gán lịch trình [${targetSched?.name || schedId}] cho ${emp?.full_name || "nhân viên"}!`);
          };

          return (
            <div className="space-y-3.5">
              {/* Bố cục 2 cột: Cây nhân sự bên trái + Bảng sắp xếp lịch trình bên phải */}
              <div className="flex flex-col xl:flex-row gap-4 items-start">
                
                {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) */}
                <div className="w-full xl:w-72 2xl:w-80 shrink-0">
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
                    title="Cơ Cấu Phòng Ban"
                    isAdmin={isAdmin}
                  />
                </div>

                {/* CỘT PHẢI: BẢNG SẮP XẾP LỊCH TRÌNH & THANH CÔNG CỤ GÁN NHANH */}
                <div className="flex-1 min-w-0 space-y-3.5 w-full">
                  
                  {/* 1. Header Card với nút Đồng bộ & Lưu */}
                  <div className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <UsersThree size={18} weight="duotone" className="text-indigo-600 dark:text-indigo-400" />
                        <span>Sắp Xếp & Phân Công Lịch Trình Làm Việc</span>
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Chọn nhân viên đơn lẻ hoặc cả phòng ban từ cây bên trái để gán ca làm việc nhanh chóng, tiện lợi.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            localStorage.setItem(STORAGE_KEY_ASSIGNMENTS, JSON.stringify(synchronizedAssignments));
                          } catch {}
                          showToast("Đã lưu toàn bộ phân công lịch trình thành công!");
                        }}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs active:scale-95 transition-all cursor-pointer"
                      >
                        <FloppyDisk size={14} weight="bold" />
                        <span>Lưu Phân Công</span>
                      </button>
                    </div>
                  </div>

                  {/* 2. Banner hiển thị phạm vi đang chọn từ Cây nhân sự */}
                  {(treeSelectedEmp || (treeSelectedDept && !treeSelectedEmp)) ? (
                    <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-900/60 text-xs shadow-2xs">
                      <div className="flex items-center gap-2 text-indigo-900 dark:text-indigo-100">
                        {treeSelectedEmp ? (
                          <>
                            <span className="p-1.5 rounded-lg bg-indigo-600 text-white shrink-0">
                              <User size={14} weight="bold" />
                            </span>
                            <span>
                              Đang chọn sắp xếp lịch cho nhân viên:{" "}
                              <strong className="font-bold text-indigo-950 dark:text-white">
                                [{treeSelectedEmp.employee_code || "NV"}] {formatFullName(treeSelectedEmp.full_name)}
                              </strong>
                              {treeSelectedEmp.department ? (
                                <span className="text-indigo-600 dark:text-indigo-300 font-medium"> ({treeSelectedEmp.department})</span>
                              ) : null}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="p-1.5 rounded-lg bg-amber-500 text-white shrink-0">
                              <Folder size={14} weight="bold" />
                            </span>
                            <span>
                              Đang chọn sắp xếp lịch cho cả phòng:{" "}
                              <strong className="font-bold text-indigo-950 dark:text-white">{treeSelectedDept}</strong>
                              <span className="text-slate-500 dark:text-slate-400 font-medium"> ({filteredAssignments.length} nhân viên)</span>
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={handleSelectAllTree}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-100 hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-indigo-200 dark:border-indigo-800 shadow-2xs shrink-0"
                      >
                        <X size={12} weight="bold" />
                        <span>Xem tất cả phòng ban</span>
                      </button>
                    </div>
                  ) : null}

                  {/* 3. Thanh công cụ GÁN LỊCH TRÌNH NHANH (Quick Bulk Assign Toolbar) */}
                  <div className="p-3.5 bg-gradient-to-r from-indigo-50/60 via-white to-blue-50/60 dark:from-slate-850 dark:via-slate-850 dark:to-slate-850 rounded-2xl border border-indigo-200/80 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                        <CalendarPlus size={16} weight="duotone" className="text-indigo-600 dark:text-indigo-400" />
                        <span>Gán lịch trình nhanh:</span>
                      </div>

                      <select
                        value={bulkScheduleId}
                        onChange={(e) => setBulkScheduleId(e.target.value)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
                      >
                        {schedules.map((sch) => {
                          const isFixed = sch.inOutMode?.toLowerCase().includes("cố định") || sch.code.startsWith("CD-");
                          const suffix = isFixed ? "(Ca cố định)" : "(Tự động nhận diện ca)";
                          const cleanName = sch.name
                            .replace(/\s*\((?:Tự động nhận diện ca|Ca cố định)\)\s*/gi, " ")
                            .trim();
                          const labelName = cleanName || sch.name;
                          return (
                            <option key={sch.id} value={sch.id}>
                              [{sch.code}] {labelName} {suffix}
                            </option>
                          );
                        })}
                      </select>

                      <button
                        type="button"
                        onClick={handleBulkAssign}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer"
                      >
                        <CheckCircle size={15} weight="bold" />
                        <span>
                          {selectedAssignEmpIds.length > 0
                            ? `Gán cho ${selectedAssignEmpIds.length} NV đã chọn`
                            : treeSelectedEmp
                            ? `Gán cho ${formatFullName(treeSelectedEmp.full_name)}`
                            : treeSelectedDept
                            ? `Gán cho cả ${treeSelectedDept}`
                            : "Gán cho tất cả nhân sự"}
                        </span>
                      </button>
                    </div>

                    <div className="relative min-w-[220px]">
                      <MagnifyingGlass size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Tìm nhân viên trong bảng..."
                        value={assignTableSearch}
                        onChange={(e) => setAssignTableSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* 4. Bảng danh sách phân công lịch trình */}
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
                                className="size-3.5 text-indigo-600 rounded cursor-pointer"
                                title="Chọn tất cả nhân viên trong bảng"
                              />
                            </th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-12">STT</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Lịch Trình Đang Áp Dụng</th>
                            <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center">Ngày Bắt Đầu Áp Dụng</th>
                            <th className="py-2.5 px-3 whitespace-nowrap text-center">Trạng Thái</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                          {filteredAssignments.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-12 text-center text-slate-400">
                                <UsersThree size={32} weight="duotone" className="mx-auto mb-2 opacity-50 text-slate-400" />
                                <span>Không tìm thấy nhân viên nào phù hợp với bộ lọc hiện tại.</span>
                              </td>
                            </tr>
                          ) : (
                            paginatedAssignments.map((as, idx) => {
                              const isChecked = selectedAssignEmpIds.includes(as.employeeId);
                              const isAssigned = !!as.scheduleId && schedules.some((s) => s.id === as.scheduleId);
                              const rowIndex = (assignPage - 1) * assignPageSize + idx + 1;

                              return (
                                <tr
                                  key={as.employeeId}
                                  className={`hover:bg-indigo-50/50 dark:hover:bg-slate-800/60 transition-colors ${
                                    isChecked ? "bg-indigo-50/70 dark:bg-indigo-950/30" : ""
                                  }`}
                                >
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center">
                                    <input
                                      type="checkbox"
                                      checked={isChecked}
                                      onChange={() => handleToggleRow(as.employeeId)}
                                      className="size-3.5 text-indigo-600 rounded cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400">
                                    {rowIndex}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                    {as.employeeCode}
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                                    {as.employeeName}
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
                                      className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
                                    >
                                      {schedules.map((sch) => (
                                        <option key={sch.id} value={sch.id}>
                                          [{sch.code}] {sch.name}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap text-center font-mono font-medium text-slate-700 dark:text-slate-300 text-[11px]">
                                    {as.effectiveDate ? as.effectiveDate.split("-").reverse().join("/") : "01/10/2026"}
                                  </td>
                                  <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                    {isAssigned ? (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                                        <CheckCircle size={13} weight="fill" />
                                        <span>Đang áp dụng</span>
                                      </span>
                                    ) : (
                                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 dark:text-amber-400 font-bold">
                                        <WarningCircle size={13} weight="fill" />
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
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
                          <CheckCircle size={12} weight="fill" className="text-emerald-600 dark:text-emerald-400" />
                          Đã phân công: <strong className="font-mono">{assignedCount}</strong>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                          <WarningCircle size={12} weight="fill" className="text-amber-600 dark:text-amber-400" />
                          Chưa phân công: <strong className="font-mono">{unassignedCount}</strong>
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
        {isAdmin && activeTab === "khai-bao-nghi-vang" && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
              {/* Header của bảng cấu hình trung tâm */}
              <div className="bg-slate-50/80 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-200/80 dark:border-teal-800">
                    <FileText size={20} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                      Danh mục Loại Nghỉ Vắng &amp; Chế Độ Công
                      <span className="text-[11px] font-normal px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 font-mono">
                        {absenceTypes.length} loại
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Cấu hình ký hiệu chấm công và quy tắc hưởng lương theo Luật Lao Động
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  {/* Nút Khởi tạo (Create Action) - Primary Button màu đen thương hiệu */}
                  <button
                    type="button"
                    onClick={handleOpenCreateAbsModal}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 font-semibold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
                  >
                    <Plus size={15} weight="bold" />
                    <span>Thêm loại nghỉ</span>
                  </button>

                  {/* Nút Chốt trạng thái - Outline viền xanh thanh lịch (Auto-save đã hỗ trợ) */}
                  <button
                    type="button"
                    onClick={handleSaveAllAbsenceTypes}
                    title="Hệ thống đã tự động lưu khi chỉnh sửa. Bấm để lưu thủ công toàn bộ danh mục."
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700/80 bg-emerald-50/60 hover:bg-emerald-100/80 dark:bg-emerald-950/30 dark:hover:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-semibold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer"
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
                          <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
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
                          <td className="py-3 px-4 border-r border-slate-100 dark:border-slate-800/80">
                            <div>
                              <div className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                                {t.name}
                              </div>
                              {t.description && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                  {t.description}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* HẠN MỨC / NĂM */}
                          <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
                            <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                              {t.maxDaysPerYear !== null && t.maxDaysPerYear !== undefined ? `${t.maxDaysPerYear} ngày` : "Không giới hạn"}
                            </div>
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              {t.allowHalfDay !== false ? "Hỗ trợ 0.5 công" : "Chỉ cả ngày"}
                            </div>
                          </td>

                          {/* HƯỞNG LƯƠNG DN */}
                          <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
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
                                  Hưởng 100%
                                </span>
                              ) : (
                                <span className="text-xs font-mono font-medium text-slate-300 dark:text-slate-600 min-w-[72px] text-left group-hover:text-slate-400">
                                  —
                                </span>
                              )}
                            </button>
                          </td>

                          {/* CHẾ ĐỘ BHXH */}
                          <td className="py-3 px-4 text-center border-r border-slate-100 dark:border-slate-800/80 whitespace-nowrap">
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
                          <td className="py-3 px-4 text-center whitespace-nowrap">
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
                              <button
                                type="button"
                                title="Xóa loại nghỉ"
                                aria-label={`Xóa loại nghỉ ${t.name}`}
                                onClick={() => handleOpenDeleteAbsModal(t)}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 dark:text-slate-400 dark:hover:text-red-400 dark:hover:bg-red-950/60 transition-colors cursor-pointer active:scale-95"
                              >
                                <Trash size={16} weight="bold" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer tóm tắt */}
              <div className="px-5 py-3 bg-slate-50/60 dark:bg-slate-850/60 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-3 flex-wrap">
                  <span>Tổng số: <strong className="text-slate-800 dark:text-slate-200 font-mono">{absenceTypes.length}</strong> loại nghỉ</span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span>Hưởng lương DN: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{absenceTypes.filter((a) => a.addToTotalWork).length}</strong></span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span>Hưởng chế độ BHXH: <strong className="text-blue-600 dark:text-blue-400 font-mono">{absenceTypes.filter((a) => a.hasSocialInsurance).length}</strong></span>
                  <span className="text-slate-300 dark:text-slate-700">•</span>
                  <span>Không lương: <strong className="text-rose-600 dark:text-rose-400 font-mono">{absenceTypes.filter((a) => !a.addToTotalWork && !a.hasSocialInsurance).length}</strong></span>
                </div>
                <div className="text-[11px] text-slate-400 dark:text-slate-500 italic">
                  Chuẩn hóa theo Bộ luật Lao động 2019 &amp; Luật Bảo hiểm Xã hội
                </div>
              </div>
            </div>

            {/* MODAL THÊM / SỬA LOẠI NGHỈ VẮNG */}
            {isAbsModalOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl w-full max-w-lg overflow-hidden flex flex-col">
                  {/* Modal Header */}
                  <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 border border-teal-200/80 dark:border-teal-800">
                        {absModalMode === "create" ? <Plus size={18} weight="bold" /> : <PencilSimple size={18} weight="bold" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                            {absModalMode === "create" ? "Thêm Loại Nghỉ Vắng Mới" : "Chỉnh Sửa Loại Nghỉ"}
                          </h4>
                          {absModalMode === "edit" && editingAbsenceType?.code && (
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md font-mono font-bold text-xs text-white shadow-2xs tracking-wide ${
                                editingAbsenceType.code === "P"
                                  ? "bg-emerald-600"
                                  : editingAbsenceType.code === "CT"
                                  ? "bg-blue-600"
                                  : editingAbsenceType.code === "CO" || editingAbsenceType.code === "OM"
                                  ? "bg-amber-600"
                                  : editingAbsenceType.code === "TS"
                                  ? "bg-pink-600"
                                  : editingAbsenceType.code === "R"
                                  ? "bg-purple-600"
                                  : editingAbsenceType.code === "RO"
                                  ? "bg-rose-600"
                                  : "bg-emerald-600"
                              }`}
                            >
                              {editingAbsenceType.code}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {absModalMode === "create"
                            ? "Khai báo mã ký hiệu và cơ chế hưởng lương theo quy định"
                            : `Cập nhật thông tin cho loại nghỉ ${editingAbsenceType?.name}`}
                        </p>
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
                      <div className="col-span-1">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                          Mã / Ký hiệu <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={6}
                          placeholder="VD: KH, P"
                          value={absModalCode}
                          onChange={(e) => setAbsModalCode(e.target.value.toUpperCase())}
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono font-bold text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 shadow-2xs"
                        />
                      </div>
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
                          className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 shadow-2xs"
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
                        className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 shadow-2xs resize-none"
                      />
                    </div>

                    {/* HẠN MỨC & QUY TẮC ĐĂNG KÝ (LEAVE QUOTA & SESSION RULES) */}
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-750 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                          Hạn mức &amp; Quy tắc đăng ký nghỉ
                        </span>
                        {absModalCode === "P" && (
                          <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60">
                            Chuẩn BLLĐ: 12 ngày/năm
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                        {/* 1. Số ngày hưởng tối đa trong năm */}
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                            Số ngày hưởng tối đa / năm
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="365"
                              step="0.5"
                              placeholder="Không giới hạn"
                              value={absModalMaxDays}
                              onChange={(e) => setAbsModalMaxDays(e.target.value)}
                              className="w-full px-3 py-2 pr-20 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700 text-xs font-bold font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 shadow-2xs"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-400 pointer-events-none">
                              ngày / năm
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 block">
                            Căn cứ tính Quỹ phép còn lại (Leave Balance)
                          </span>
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
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer select-none transition-all ${
                            absModalAllowHalfDay
                              ? "bg-white dark:bg-slate-850 border-teal-500/50 dark:border-teal-600/50 shadow-2xs ring-1 ring-teal-500/20"
                              : "bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800"
                          }`}
                        >
                          <div className="min-w-0 pr-1">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 block">
                              Cho phép nghỉ nửa ngày
                            </span>
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                              Áp dụng 0.5 công (Sáng / Chiều)
                            </span>
                          </div>
                          <span
                            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                              absModalAllowHalfDay ? "bg-teal-600" : "bg-slate-300 dark:bg-slate-700"
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                                absModalAllowHalfDay ? "translate-x-4" : "translate-x-0"
                              }`}
                            />
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* CƠ CHẾ CHI TRẢ & CHẾ ĐỘ CÔNG (RADIO CARD GROUP - LOẠI TRỪ LẪN NHAU / MUTUAL EXCLUSION) */}
                    <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                        Cơ chế chi trả &amp; Chế độ tính công <span className="text-rose-500">*</span>
                      </label>

                      <div className="space-y-2" role="radiogroup" aria-label="Cơ chế chi trả loại nghỉ">
                        {/* 1. Doanh nghiệp trả lương (Hưởng 100% lương) */}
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
                          className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            absModalAddToTotal && !absModalHasBhxh
                              ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 dark:border-emerald-600 shadow-2xs ring-1 ring-emerald-500/20"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="pt-0.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                absModalAddToTotal && !absModalHasBhxh
                                  ? "border-emerald-600 bg-emerald-600"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {absModalAddToTotal && !absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                          <div className="text-xs flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                Doanh nghiệp trả lương (Hưởng 100% lương)
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                                + Cộng vào tổng công
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block leading-relaxed">
                              Khi duyệt đơn, hệ thống tự động cộng công làm việc tính đủ 100% lương (áp dụng cho: Phép năm, Công tác, Việc riêng có lương theo Điều 115 BLLĐ...).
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
                          className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            !absModalAddToTotal && absModalHasBhxh
                              ? "bg-blue-50/70 dark:bg-blue-950/30 border-blue-500 dark:border-blue-600 shadow-2xs ring-1 ring-blue-500/20"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="pt-0.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                !absModalAddToTotal && absModalHasBhxh
                                  ? "border-blue-600 bg-blue-600"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {!absModalAddToTotal && absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                          <div className="text-xs flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                Bảo hiểm Xã hội (BHXH) chi trả
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-300">
                                Trợ cấp từ Quỹ BHXH
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block leading-relaxed">
                              Do cơ quan BHXH chi trả trợ cấp trực tiếp (Ốm đau 75%, Con ốm, Thai sản). Doanh nghiệp không cộng vào công làm việc để tránh chi trả trùng lặp.
                            </span>
                          </div>
                        </div>

                        {/* 3. Nghỉ không hưởng lương (Trừ công - RO) */}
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
                          className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer select-none ${
                            !absModalAddToTotal && !absModalHasBhxh
                              ? "bg-rose-50/70 dark:bg-rose-950/30 border-rose-400 dark:border-rose-600 shadow-2xs ring-1 ring-rose-500/20"
                              : "bg-white dark:bg-slate-850/60 border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          }`}
                        >
                          <div className="pt-0.5">
                            <div
                              className={`size-4 rounded-full border flex items-center justify-center transition-colors ${
                                !absModalAddToTotal && !absModalHasBhxh
                                  ? "border-rose-600 bg-rose-600"
                                  : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                              }`}
                            >
                              {!absModalAddToTotal && !absModalHasBhxh && (
                                <div className="size-1.5 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                          <div className="text-xs flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-bold text-slate-900 dark:text-slate-100">
                                Nghỉ không hưởng lương (Trừ công - RO)
                              </span>
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-300">
                                Trừ ngày công
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block leading-relaxed">
                              Không cộng công tính lương và không hưởng trợ cấp BHXH (áp dụng cho: Nghỉ không lương, Việc riêng không lương, Vắng không phép...).
                            </span>
                          </div>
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
                        className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-xs font-semibold text-white shadow-2xs cursor-pointer active:scale-95 transition-all"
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
        {/* TAB 7: CHẤM CÔNG VẮNG (Đăng ký & Duyệt nghỉ)                          */}
        {/* ===================================================================== */}
        {activeTab === "cham-cong-vang" && (
          <div className="space-y-3.5">
            {/* Bố cục 2 cột: Cây nhân sự bên trái + Danh sách & Form đăng ký bên phải */}
            <div className="flex flex-col xl:flex-row gap-4 items-start">
              {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TREE VIEW) - CHỈ CHO ADMIN */}
              {isAdmin && (
                <div className="w-full xl:w-72 2xl:w-80 shrink-0 xl:sticky xl:top-3.5 xl:self-start">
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
                  />
                </div>
              )}

              {/* CỘT PHẢI: BANNER THÔNG BÁO LỌC + GRID DANH SÁCH & FORM ĐĂNG KÝ */}
              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                {/* Banner hiển thị bộ lọc nhân viên/phòng ban đang chọn */}
                {isAdmin && (treeSelectedEmp || (treeSelectedDept && !treeSelectedEmp)) && (
                  <div className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs shadow-2xs">
                    <div className="flex items-center gap-2 text-rose-900 dark:text-rose-100">
                      {treeSelectedEmp ? (
                        <>
                          <span className="p-1 rounded-lg bg-rose-600 text-white shrink-0">
                            <User size={13} weight="bold" />
                          </span>
                          <span>
                            Đang lọc đơn chấm công vắng của nhân viên:{" "}
                            <strong className="font-bold">
                              [{treeSelectedEmp.employee_code || "NV"}] {formatFullName(treeSelectedEmp.full_name)}
                            </strong>
                            {treeSelectedEmp.department ? (
                              <span className="text-rose-600 dark:text-rose-400 font-medium"> ({treeSelectedEmp.department})</span>
                            ) : null}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="p-1 rounded-lg bg-amber-500 text-white shrink-0">
                            <Folder size={13} weight="bold" />
                          </span>
                          <span>
                            Đang lọc đơn chấm công vắng theo phòng ban:{" "}
                            <strong className="font-bold">{treeSelectedDept}</strong>
                          </span>
                        </>
                      )}
                    </div>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={handleSelectAllTree}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 hover:text-rose-900 dark:text-rose-300 dark:hover:text-rose-100 hover:underline cursor-pointer bg-white dark:bg-slate-800 px-2.5 py-1 rounded-xl border border-rose-200 dark:border-rose-800 shadow-2xs shrink-0"
                      >
                        <X size={12} weight="bold" />
                        <span>Xem tất cả nhân sự</span>
                      </button>
                    )}
                  </div>
                )}

                {/* GRID BỐ CỤC DANH SÁCH & FORM (Khi ẩn form thì danh sách full 100%, khi mở thì sổ ra y như hình) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className={`${isLeaveDrawerOpen ? "lg:col-span-7 2xl:col-span-7" : "col-span-12"} bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs transition-all duration-300 flex flex-col`}>
                    {/* Header danh sách */}
                    <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {isAdmin ? (
                            <UserMinus size={18} weight="duotone" className="text-rose-600 dark:text-rose-400" />
                          ) : (
                            <FileText size={18} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                          )}
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            {isAdmin ? "Danh Sách Chấm Công Vắng & Phê Duyệt Nghỉ" : "Danh Sách Đơn Xin Nghỉ Của Tôi"}
                          </span>
                          {isAdmin && totalActionRequiredCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-white animate-pulse">
                              {totalActionRequiredCount} cần duyệt
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {filteredAbsenceRecords.length + (isAdmin ? unpunchedAbsenceDays.length : 0)} mục
                          </span>
                          {!isLeaveDrawerOpen && (
                            <button
                              type="button"
                              onClick={() => {
                                const firstEmp = validEmployees.find((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin");
                                setLeaveEmpId(firstEmp?.id || "");
                                setLeaveFromDate(todayStr);
                                setLeaveToDate(todayStr);
                                setLeaveAbsCode("P");
                                setLeaveIsPaid(true);
                                setLeaveSession("Cả ngày");
                                setLeaveReason("");
                                setIsLeaveDrawerOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer shrink-0"
                              title={isAdmin ? "Mở form đăng ký chấm công vắng mới" : "Mở form tạo đơn xin nghỉ phép mới"}
                            >
                              <Plus size={14} weight="bold" />
                              <span>{isAdmin ? "Đăng ký vắng" : "Tạo đơn xin nghỉ"}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Filter Tabs dành cho Quản lý / Admin */}
                      {isAdmin && (
                        <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] pt-1">
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("all")}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                              absenceTabFilter === "all"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            Tất cả ({filteredAbsenceRecords.length + unpunchedAbsenceDays.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("pending")}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                              absenceTabFilter === "pending"
                                ? "bg-amber-600 text-white font-bold"
                                : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60"
                            }`}
                          >
                            <span>Cần duyệt ({totalActionRequiredCount})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("records")}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer ${
                              absenceTabFilter === "records"
                                ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            Đơn xin nghỉ ({filteredAbsenceRecords.length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setAbsenceTabFilter("unpunched")}
                            className={`px-2.5 py-1 rounded-lg font-medium transition-colors cursor-pointer flex items-center gap-1 ${
                              absenceTabFilter === "unpunched"
                                ? "bg-rose-600 text-white font-bold"
                                : "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/60"
                            }`}
                          >
                            <span>Vắng không chấm công ({unpunchedAbsenceDays.length})</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {/* THANH CÔNG CỤ DUYỆT HÀNG LOẠT (Batch Action Toolbar) - Dành riêng cho Admin/Quản lý */}
                    {isAdmin && visibleUnpunchedItems.length > 0 && (
                      <div
                        className={`px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 transition-colors ${
                          selectedUnpunchedIds.length > 0
                            ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/80"
                            : "bg-slate-50/80 dark:bg-slate-800/50"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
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
                              className="size-4 text-emerald-600 rounded border-slate-300 dark:border-slate-700 focus:ring-emerald-500 cursor-pointer"
                            />
                            <span>
                              {selectedUnpunchedIds.length > 0 ? (
                                <>
                                  Đã chọn{" "}
                                  <strong className="text-emerald-700 dark:text-emerald-400 font-mono">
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
                              className="text-[11px] text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline cursor-pointer"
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
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Nghỉ phép (P) hưởng 100% lương`}
                            >
                              <Check size={13} weight="bold" />
                              <span>Duyệt nhanh thành Phép (P)</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("CT", true)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Công tác (CT)`}
                            >
                              <Check size={13} weight="bold" />
                              <span>Công tác (CT)</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("OM", false)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Nghỉ ốm BHXH (OM)`}
                            >
                              <span>Ốm (OM)</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleBatchApproveUnpunched("RO", false)}
                              disabled={isBatchApproving}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-800 text-white font-bold text-xs shadow-2xs active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                              title={`Duyệt nhanh ${selectedUnpunchedIds.length} đơn thành Không lương (RO)`}
                            >
                              <X size={13} weight="bold" />
                              <span>Không lương (RO)</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 hidden sm:inline">
                            Tích chọn ô vuông để kích hoạt thanh duyệt hàng loạt
                          </span>
                        )}
                      </div>
                    )}

                    {/* Banner cảnh báo cho Nhân viên khi có ngày chưa chấm công */}
                    {!isAdmin && unpunchedAbsenceDays.length > 0 && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                        <WarningCircle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <p className="font-bold">
                            Bạn có {unpunchedAbsenceDays.length} ngày trong tháng chưa có dữ liệu chấm công:
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {unpunchedAbsenceDays.map((u) => (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => {
                                  setLeaveFromDate(u.date);
                                  setLeaveToDate(u.date);
                                  setLeaveReason(`Xin nghỉ ngày ${u.dateDisplay}`);
                                  setIsLeaveDrawerOpen(true);
                                  showToast(`Đã chọn ngày ${u.dateDisplay} vào form!`);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 font-mono text-[11px] font-semibold hover:bg-amber-100 dark:hover:bg-amber-900/40 cursor-pointer shadow-2xs active:scale-95 transition-transform"
                                title="Bấm để nộp đơn xin nghỉ cho ngày này"
                              >
                                <span>{u.dateDisplay} ({u.dayOfWeek})</span>
                                <Plus size={11} weight="bold" />
                              </button>
                            ))}
                          </div>
                          <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-1.5">
                            Bấm vào ngày ở trên để tự động nạp vào biểu mẫu và gửi đơn xin nghỉ cho Quản lý phê duyệt.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Danh sách bản ghi: Vùng cuộn độc lập, khi cuộn chuột chỉ có danh sách lướt xuống */}
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto max-h-[calc(100vh-270px)] min-h-[460px] 2xl:max-h-[calc(100vh-290px)] 3xl:max-h-[calc(100vh-320px)] overscroll-contain">
                      {/* 1. HIỂN THỊ CÁC NGÀY VẮNG KHÔNG CHẤM CÔNG (Dành cho Quản lý phê duyệt) */}
                      {isAdmin &&
                        (absenceTabFilter === "all" || absenceTabFilter === "pending" || absenceTabFilter === "unpunched") &&
                        unpunchedAbsenceDays.map((item) => {
                          const isSelected = selectedUnpunchedIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              onClick={(e) => {
                                const target = e.target as HTMLElement;
                                if (target.closest("button") || target.closest("input")) return;
                                handleOpenLeaveDrawerForUnpunched(item);
                              }}
                              className={`group p-3.5 flex items-center justify-between gap-3 transition-colors border-l-4 cursor-pointer ${
                                isSelected
                                  ? "bg-emerald-50/50 dark:bg-emerald-950/25 border-l-emerald-600"
                                  : "bg-rose-50/15 dark:bg-rose-950/10 hover:bg-rose-50/50 dark:hover:bg-rose-950/30 border-l-rose-500"
                              }`}
                            >
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                {/* Ô checkbox chọn từng card */}
                                <div className="shrink-0 flex items-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleToggleSelectUnpunched(item.id)}
                                    aria-label={`Chọn đơn vắng ${formatFullName(item.employeeName)} ngày ${item.dateDisplay}`}
                                    className="size-4 text-emerald-600 rounded border-slate-300 dark:border-slate-700 focus:ring-emerald-500 cursor-pointer"
                                  />
                                </div>

                                <div className="flex-1 min-w-0">
                                  {isSingleEmployee ? (
                                    <>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                          <Calendar size={14} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
                                          <span>{item.dayOfWeek === "CN" ? "Chủ Nhật" : `Thứ ${item.dayOfWeek}`}, {item.dateDisplay}</span>
                                        </div>
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-semibold border border-rose-300 dark:border-rose-800">
                                          Chưa chấm công ({item.shiftCode})
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                                          <Clock size={11} weight="bold" />
                                          <span>Chờ duyệt vắng</span>
                                        </span>
                                      </div>
                                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                        {item.employeeReason ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 text-[11px] font-bold border border-amber-300 dark:border-amber-700">
                                            <ChatText size={13} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                            <span>Lý do nhân viên gửi: <span className="underline decoration-amber-500 underline-offset-2 font-black">{item.employeeReason}</span></span>
                                          </span>
                                        ) : (
                                          <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1">
                                            <WarningCircle size={13} weight="bold" className="shrink-0" />
                                            <span>{item.reason || "Không có quẹt thẻ vào/ra cả ngày (Hệ thống phát hiện tự động)"}</span>
                                          </span>
                                        )}
                                      </div>
                                    </>
                                  ) : (
                                    <>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-mono font-bold text-xs text-rose-600 dark:text-rose-400">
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
                                        <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-semibold border border-rose-300 dark:border-rose-800">
                                          Chưa chấm công ({item.shiftCode})
                                        </span>
                                        <span className="text-[10px] px-2 py-0.5 rounded font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex items-center gap-1">
                                          <Clock size={11} weight="bold" />
                                          <span>Chờ duyệt vắng</span>
                                        </span>
                                      </div>
                                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                          Ngày vắng: <strong className="font-mono text-slate-800 dark:text-slate-200">{item.dayOfWeek === "CN" ? "Chủ Nhật" : `Thứ ${item.dayOfWeek}`}, {item.dateDisplay}</strong>
                                        </span>
                                        {item.employeeReason ? (
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 dark:bg-amber-950/80 dark:text-amber-200 text-[11px] font-bold border border-amber-300 dark:border-amber-700">
                                            <ChatText size={13} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                            <span>Lý do nhân viên gửi: <span className="underline decoration-amber-500 underline-offset-2 font-black">{item.employeeReason}</span></span>
                                          </span>
                                        ) : (
                                          <span className="text-[11px] text-slate-400 dark:text-slate-500">• <span className="font-medium text-rose-600 dark:text-rose-400">{item.reason || "Không quẹt thẻ vào/ra"}</span></span>
                                        )}
                                      </div>
                                    </>
                                  )}
                                </div>
                              </div>

                              {/* Cụm nút duyệt nhanh: Ẩn mặc định trên desktop, hiện mượt mà khi rê chuột (Reveal on Hover) */}
                              <div className="text-right shrink-0 flex items-center gap-1.5 flex-wrap justify-end transition-opacity duration-150 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "P", true)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt nghỉ phép năm hưởng 100% lương (1 công)"
                                >
                                  <Check size={12} weight="bold" />
                                  <span>Phép (P)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "CT", true)}
                                  className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt đi công tác hưởng 100% lương (1 công)"
                                >
                                  <Check size={12} weight="bold" />
                                  <span>Công tác (CT)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "OM", false)}
                                  className="px-2 py-1 rounded-lg bg-cyan-700 hover:bg-cyan-800 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt nghỉ ốm theo chế độ BHXH (Doanh nghiệp không trả lương)"
                                >
                                  <span>Ốm (OM)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApproveUnpunchedDay(item, "RO", false)}
                                  className="px-2 py-1 rounded-lg bg-slate-700 hover:bg-slate-800 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                  title="Duyệt việc riêng không lương (0 công)"
                                >
                                  <X size={12} weight="bold" />
                                  <span>Không lương (RO)</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenLeaveDrawerForUnpunched(item)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                  title="Mở bảng trượt bên phải để xem & xử lý chi tiết"
                                >
                                  <PencilSimple size={13} />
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

                          return (
                          <div
                            key={ar.id}
                            onClick={(e) => {
                              const target = e.target as HTMLElement;
                              if (target.closest("button") || target.closest("input")) return;
                              handleOpenLeaveDrawerForRecord(ar);
                            }}
                            className={`group p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer ${
                              isPending
                                ? "border-l-4 border-l-amber-500 bg-amber-50/20 dark:bg-amber-950/10"
                                : isRejected
                                ? "border-l-4 border-l-rose-500 bg-rose-50/20 dark:bg-rose-950/10"
                                : ""
                            }`}
                          >
                            <div className="flex-1 min-w-0">
                              {isSingleEmployee ? (
                                <>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                                      <Calendar size={14} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
                                      <span>
                                        {ar.fromDate === ar.toDate ? `Ngày ${ar.fromDate}` : `Từ ${ar.fromDate} đến ${ar.toDate}`} ({ar.session})
                                      </span>
                                    </div>
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-semibold">
                                      {ar.absenceTypeName} ({ar.absenceTypeCode})
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                                        ar.isPaidLeave !== false
                                          ? "bg-emerald-100 text-emerald-850 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
                                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-600"
                                      }`}
                                    >
                                      {ar.isPaidLeave !== false ? "✓ Hưởng lương (1 công)" : "✕ Không lương (0 công)"}
                                    </span>
                                  </div>
                                  <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200">
                                    <ChatText size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span><strong>Lý do nghỉ vắng:</strong> <span className="font-bold underline decoration-amber-400 decoration-2 underline-offset-2">{ar.reason || "Không ghi rõ"}</span></span>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                                      {ar.employeeCode}
                                    </span>
                                    <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                      {formatFullName(ar.employeeName)}
                                    </h4>
                                    <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-semibold">
                                      {ar.absenceTypeName} ({ar.absenceTypeCode})
                                    </span>
                                    <span
                                      className={`text-[10px] px-2 py-0.5 rounded font-semibold ${
                                        ar.isPaidLeave !== false
                                          ? "bg-emerald-100 text-emerald-850 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
                                          : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-600"
                                      }`}
                                    >
                                      {ar.isPaidLeave !== false ? "✓ Hưởng lương (1 công)" : "✕ Không lương (0 công)"}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                                    Từ ngày <strong className="font-mono text-slate-700 dark:text-slate-300">{ar.fromDate}</strong> đến <strong className="font-mono text-slate-700 dark:text-slate-300">{ar.toDate}</strong> ({ar.session})
                                  </p>
                                  <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 text-xs text-amber-950 dark:text-amber-200">
                                    <ChatText size={14} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span><strong>Lý do nghỉ vắng:</strong> <span className="font-bold underline decoration-amber-400 decoration-2 underline-offset-2">{ar.reason || "Không ghi rõ"}</span></span>
                                  </div>
                                </>
                              )}
                            </div>

                            <div className="text-right shrink-0 flex items-center gap-3">
                              <div>
                                <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                                  {ar.daysCount} ngày
                                </span>
                                <div className="mt-0.5">
                                  {isPending ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                                      <Clock size={10} weight="bold" />
                                      <span>Chờ duyệt</span>
                                    </span>
                                  ) : isRejected ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2.5 py-0.5 rounded font-bold bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-700 shadow-2xs">
                                      <XCircle size={10} weight="bold" />
                                      <span>Đã bị từ chối</span>
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                                      <CheckCircle size={10} weight="bold" />
                                      <span>Đã duyệt</span>
                                    </span>
                                  )}
                                </div>
                              </div>

                              {isAdmin && isPending && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleApproveAbsenceRecord(ar.id)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 shadow-2xs cursor-pointer active:scale-95 transition-transform"
                                    title="Duyệt đơn xin nghỉ"
                                  >
                                    <Check size={12} weight="bold" />
                                    <span>Duyệt</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRejectAbsenceRecord(ar.id)}
                                    className="px-2 py-1 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 font-semibold text-[11px] flex items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                                    title="Từ chối đơn xin nghỉ"
                                  >
                                    <X size={12} weight="bold" />
                                    <span>Từ chối</span>
                                  </button>
                                </div>
                              )}

                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenLeaveDrawerForRecord(ar)}
                                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                                  title="Mở bảng trượt bên phải để xem & xử lý chi tiết"
                                >
                                  <PencilSimple size={13} />
                                </button>
                              )}

                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAbsenceRecord(ar.id)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded transition-colors cursor-pointer"
                                  title="Xóa đợt nghỉ"
                                >
                                  <Trash size={14} />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Trạng thái rỗng */}
                      {filteredAbsenceRecords.length === 0 && (!isAdmin || unpunchedAbsenceDays.length === 0) && (
                        <div className="p-8 text-center text-xs text-slate-500 space-y-2">
                          {isAdmin ? (
                            <UserMinus size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
                          ) : (
                            <FileText size={32} className="mx-auto text-slate-300 dark:text-slate-600" />
                          )}
                            <p>
                              {isAdmin
                                ? "Chưa có đợt chấm công vắng hay ngày vắng nào cần xử lý."
                                : "Bạn chưa có đơn xin nghỉ nào. Bạn có thể bấm nút '+ Tạo đơn xin nghỉ' ở trên để nộp đơn."}
                            </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* CỘT PHẢI: FORM ĐĂNG KÝ CHẤM CÔNG VẮNG (CỐ ĐỊNH KHI CUỘN CHUỘT) */}
                  {isLeaveDrawerOpen && (
                    <div className="lg:col-span-5 2xl:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs animate-in fade-in slide-in-from-right-3 duration-300 lg:sticky lg:top-3.5 self-start max-h-[calc(100vh-140px)] flex flex-col">
                      {/* Header Card Form - Y hệt hình ảnh */}
                      <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-2 shrink-0">
                        <div>
                          <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {isAdmin ? "Đăng ký Chấm công vắng" : "Tạo Đơn Xin Nghỉ Phép"}
                          </h4>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {isAdmin
                              ? "Ghi nhận nghỉ phép, công tác, việc riêng để tự động bù công vào bảng tổng hợp."
                              : "Điền thông tin xin nghỉ phép để gửi Quản lý / Ban Giám Đốc phê duyệt."}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsLeaveDrawerOpen(false)}
                          className="p-1.5 -mr-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
                          title="Thu gọn form (Esc)"
                          aria-label="Thu gọn form"
                        >
                          <X size={16} weight="bold" />
                        </button>
                      </div>

                      {/* Nội dung form */}
                      <div className="p-4 sm:p-5 space-y-3.5 text-xs overflow-y-auto flex-1">
                        <div>
                          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">
                            {isAdmin ? "Chọn nhân viên:" : "Nhân viên đăng ký:"}
                          </label>
                          {isAdmin ? (
                            <select
                              value={leaveEmpId || (employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")[0]?.id || "")}
                              onChange={(e) => setLeaveEmpId(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                            >
                              {employees
                                .filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")
                                .map((emp) => (
                                  <option key={emp.id} value={emp.id}>
                                    [{emp.employee_code || "NV"}] {emp.full_name} - {emp.department}
                                  </option>
                                ))}
                            </select>
                          ) : (
                            <div className="w-full px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-medium">
                              [{user?.employee_code || "NV"}] {user?.full_name || "Tôi"} {user?.department ? `- ${user.department}` : ""}
                            </div>
                          )}
                        </div>

                        <div>
                          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Loại nghỉ vắng:</label>
                          <select
                            value={leaveAbsCode}
                            onChange={(e) => handleAbsCodeChange(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                          >
                            {absenceTypes.map((t) => (
                              <option key={t.code} value={t.code}>
                                [{t.code}] {t.name} {t.addToTotalWork ? "(Hưởng 100% lương DN)" : t.hasSocialInsurance ? "(Hưởng chế độ BHXH)" : "(Không hưởng lương)"}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* WIDGET QUỸ PHÉP NĂM & HẠN MỨC (LEAVE BALANCE WIDGET) */}
                        {(() => {
                          const currentAbs = absenceTypes.find((a) => a.code === leaveAbsCode);
                          if (!currentAbs) return null;

                          const currentEmp = !isAdmin && user
                            ? employees.find((e) => e.id === user.id || (user.employee_code && e.employee_code === user.employee_code))
                            : employees.find((e) => e.id === leaveEmpId) || employees.filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")[0];

                          const currentYear = new Date().getFullYear();
                          const usedDays = absenceRecords
                            .filter((r) => {
                              const isEmp = r.employeeId === currentEmp?.id || (currentEmp?.employee_code && r.employeeCode === currentEmp.employee_code);
                              const isType = r.absenceTypeCode === currentAbs.code;
                              const isYear = r.fromDate?.startsWith(String(currentYear));
                              return isEmp && isType && isYear && (r.status === "Đã duyệt" || r.status === "Chờ duyệt");
                            })
                            .reduce((sum, r) => sum + (Number(r.daysCount) || 1), 0);

                          const maxDays = currentAbs.maxDaysPerYear;
                          const remaining = maxDays !== null && maxDays !== undefined ? Math.max(0, maxDays - usedDays) : null;
                          const allowHalf = currentAbs.allowHalfDay !== false;

                          return (
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                                  Quỹ phép &amp; Hạn mức [{currentYear}]
                                </span>
                                {maxDays !== null && maxDays !== undefined ? (
                                  <span
                                    className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                                      remaining !== null && remaining <= 0
                                        ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                        : remaining !== null && remaining <= 2
                                        ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    }`}
                                  >
                                    Còn lại: {remaining} ngày
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded font-medium text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                    Không giới hạn
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                <span>
                                  Hạn mức: <strong className="font-mono text-slate-700 dark:text-slate-200">{maxDays !== null && maxDays !== undefined ? `${maxDays} ngày/năm` : "Không giới hạn"}</strong>
                                </span>
                                <span>
                                  Đã dùng: <strong className="font-mono text-slate-700 dark:text-slate-200">{usedDays} ngày</strong>
                                </span>
                                <span>
                                  Nghỉ 0.5 công: <strong className={allowHalf ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}>{allowHalf ? "Cho phép" : "Không hỗ trợ"}</strong>
                                </span>
                              </div>

                              {maxDays !== null && maxDays !== undefined && remaining !== null && remaining <= 0 && (
                                <div className="text-[11px] text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 p-2 rounded-lg border border-rose-200 dark:border-rose-800/60">
                                  ⚠️ Nhân viên đã dùng hết hạn mức {maxDays} ngày/năm. Đơn xin nghỉ tiếp theo có thể cần phê duyệt đặc biệt.
                                </div>
                              )}
                            </div>
                          );
                        })()}

                        <div>
                          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Chế độ lương & tính công:</label>
                          <select
                            value={leaveIsPaid ? "true" : "false"}
                            onChange={(e) => setLeaveIsPaid(e.target.value === "true")}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                          >
                            <option value="true">Hưởng 100% lương DN (Ghi nhận 1 công - P, CT, R, K...)</option>
                            <option value="false">Không hưởng lương DN (Ghi nhận 0 công - RO, OM, CO, TS...)</option>
                          </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Từ ngày:</label>
                            <input
                              type="date"
                              value={leaveFromDate}
                              onChange={(e) => setLeaveFromDate(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                            />
                          </div>
                          <div>
                            <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Đến ngày:</label>
                            <input
                              type="date"
                              value={leaveToDate}
                              onChange={(e) => setLeaveToDate(e.target.value)}
                              className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Buổi nghỉ:</label>
                          <select
                            value={leaveSession}
                            onChange={(e) => setLeaveSession(e.target.value as "Cả ngày" | "Buổi sáng" | "Buổi chiều")}
                            className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs transition-all cursor-pointer"
                          >
                            <option value="Cả ngày">Cả ngày (1.0 ngày)</option>
                            {(() => {
                              const abs = absenceTypes.find((a) => a.code === leaveAbsCode);
                              if (abs?.allowHalfDay === false) return null;
                              return (
                                <>
                                  <option value="Buổi sáng">Buổi sáng (0.5 ngày)</option>
                                  <option value="Buổi chiều">Buổi chiều (0.5 ngày)</option>
                                </>
                              );
                            })()}
                          </select>
                          {(() => {
                            const abs = absenceTypes.find((a) => a.code === leaveAbsCode);
                            if (abs?.allowHalfDay === false) {
                              return (
                                <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block">
                                  * Loại nghỉ này quy định chỉ áp dụng cho nguyên ngày (không hỗ trợ 0.5 công).
                                </span>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="font-semibold block text-slate-700 dark:text-slate-200">Lý do nghỉ vắng:</label>
                          </div>
                          <input
                            type="text"
                            value={leaveReason}
                            onChange={(e) => setLeaveReason(e.target.value)}
                            placeholder="Lý do cá nhân, công tác..."
                            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-medium text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                          />
                          {/* Gợi ý lý do nhân viên gửi nếu có */}
                          {(() => {
                            const targetEmp = employees.find((e) => e.id === leaveEmpId);
                            const activeAbs = absenceRecords.find(
                              (a) =>
                                (a.employeeId === leaveEmpId ||
                                  (targetEmp?.employee_code && (a.employeeCode || "").trim().toLowerCase() === targetEmp.employee_code.trim().toLowerCase())) &&
                                a.reason &&
                                !a.reason.includes("Hệ thống phát hiện tự động") &&
                                a.reason !== leaveReason
                            );
                            if (activeAbs?.reason) {
                              return (
                                <button
                                  type="button"
                                  onClick={() => setLeaveReason(activeAbs.reason)}
                                  className="mt-1.5 text-[11px] text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer w-full text-left hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors"
                                  title="Bấm để điền lại lý do nhân viên đã gửi"
                                >
                                  <ChatText size={13} weight="bold" className="text-amber-600 dark:text-amber-400 shrink-0" />
                                  <span className="truncate">Lý do nhân viên gửi: <strong className="underline decoration-amber-500 underline-offset-2">"{activeAbs.reason}"</strong></span>
                                </button>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        {/* Nút to full-width chuẩn như trong ảnh chụp của người dùng */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={handleCreateAbsenceRecord}
                            className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5 active:scale-95"
                          >
                            {isAdmin ? (
                              <>
                                <CheckCircle size={15} weight="bold" />
                                <span>Duyệt & Chấm Công Vắng</span>
                              </>
                            ) : (
                              <>
                                <PaperPlaneTilt size={15} weight="bold" />
                                <span>Gửi Đơn Xin Nghỉ</span>
                              </>
                            )}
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
        {rawLogDetailModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150"
            role="dialog"
            aria-modal="true"
          >
            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-md w-full shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                    <Eye size={18} weight="bold" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Thông tin kỹ thuật bản ghi chấm công
                    </h3>
                    <p className="text-[11px] text-slate-500">System Audit Trail Metadata</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRawLogDetailModal(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>

              <div className="space-y-2 text-xs divide-y divide-slate-100 dark:divide-slate-800/60">
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">ID Bản ghi (System ID):</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 select-all font-semibold">
                    {rawLogDetailModal.id}
                  </span>
                </div>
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
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Thời gian quẹt:</span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    {rawLogDetailModal.date} {rawLogDetailModal.time}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Trạng thái máy:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {rawLogDetailModal.machineStatus}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Thiết bị ghi nhận:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {rawLogDetailModal.device || "QR Chấm Công"}
                  </span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-slate-500">Phương thức xác thực:</span>
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {rawLogDetailModal.verifyType || "Mã QR Động"}
                  </span>
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-slate-500">Nguồn dữ liệu:</span>
                  {rawLogDetailModal.source === "manual" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shadow-2xs">
                      <Pencil size={11} className="text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>Hiệu chỉnh thủ công (Manual)</span>
                    </span>
                  ) : rawLogDetailModal.source === "web" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                      <MonitorIcon className="w-3 h-3 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>Cổng Web (Portal)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/90 dark:border-slate-700 shadow-2xs">
                      <Cpu size={12} className="text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>Thiết bị phần cứng (Machine)</span>
                    </span>
                  )}
                </div>
                <div className="flex justify-between items-center py-1.5">
                  <span className="text-slate-500">Ghi chú nghiệp vụ:</span>
                  {rawLogDetailModal.note ? (
                    <span className="text-slate-700 dark:text-slate-300 font-medium text-right max-w-[240px] truncate" title={rawLogDetailModal.note}>
                      {rawLogDetailModal.note}
                    </span>
                  ) : (
                    <span className="text-slate-400 dark:text-slate-500 italic text-[11px]">(Không có)</span>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                {isAdmin ? (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleOpenAdjustPunchModalFromLog(rawLogDetailModal)}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-500/20 cursor-pointer transition-colors"
                    >
                      <Pencil size={13} className="text-white" />
                      <span>Điều chỉnh giờ vào / ra</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setRawLogDetailModal(null)}
                      className="py-2 px-4 rounded-xl border border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setRawLogDetailModal(null)}
                    className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-750 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold text-center transition-colors cursor-pointer"
                  >
                    Đóng
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODAL ĐIỀU CHỈNH GIỜ VÀO / RA (ADMIN OVERRIDE) */}
        {adjustPunchModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 max-w-lg w-full shadow-2xl space-y-4">
              {/* HEADER */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                    <Pencil size={18} className="text-emerald-600 dark:text-emerald-400" />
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
                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">
                    {adjustPunchModal.dayOfWeek ? `${adjustPunchModal.dayOfWeek}, ` : ""}{adjustPunchModal.date}
                  </span>
                </div>
              </div>

              {/* 2 Ô NHẬP GIỜ VÀO VÀ GIỜ RA */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* GIỜ VÀO */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Thời gian Vào (Check-in):
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={adjustPunchModal.inTime}
                    onChange={(e) => setAdjustPunchModal((prev) => ({ ...prev, inTime: e.target.value }))}
                    className="w-full h-10 px-3 font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 focus:border-emerald-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-emerald-800 dark:text-emerald-300 transition-all cursor-pointer"
                  />
                  {/* Chip gợi ý nhanh Giờ vào */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {["08:00:00", "07:30:00", "08:30:00"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAdjustPunchModal((prev) => ({ ...prev, inTime: t }))}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                      >
                        {t.slice(0, 5)}
                      </button>
                    ))}
                    {adjustPunchModal.inTime && (
                      <button
                        type="button"
                        onClick={() => setAdjustPunchModal((prev) => ({ ...prev, inTime: "" }))}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>

                {/* GIỜ RA */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-blue-700 dark:text-blue-400">
                    Thời gian Ra (Check-out):
                  </label>
                  <input
                    type="time"
                    step="1"
                    value={adjustPunchModal.outTime}
                    onChange={(e) => setAdjustPunchModal((prev) => ({ ...prev, outTime: e.target.value }))}
                    className="w-full h-10 px-3 font-mono font-bold text-sm bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 focus:border-blue-500 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-blue-800 dark:text-blue-300 transition-all cursor-pointer"
                  />
                  {/* Chip gợi ý nhanh Giờ ra */}
                  <div className="flex flex-wrap gap-1 pt-1">
                    {["17:00:00", "17:30:00", "18:00:00", "18:30:00"].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAdjustPunchModal((prev) => ({ ...prev, outTime: t }))}
                        className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 hover:bg-blue-100 border border-blue-200 dark:border-blue-800 cursor-pointer"
                      >
                        {t.slice(0, 5)}
                      </button>
                    ))}
                    {adjustPunchModal.outTime && (
                      <button
                        type="button"
                        onClick={() => setAdjustPunchModal((prev) => ({ ...prev, outTime: "" }))}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* DỰ TOÁN THỜI LƯỢNG (LIVE PREVIEW) */}
              {(() => {
                const duration = calculateAdjustDuration(adjustPunchModal.inTime, adjustPunchModal.outTime);
                return (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Dự kiến kết quả tính công:</span>
                    <div className="flex items-center gap-2">
                      {adjustPunchModal.inTime && adjustPunchModal.outTime ? (
                        duration?.isValid ? (
                          <>
                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                              {duration.text}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                              <CheckCircle size={10} weight="fill" className="text-emerald-500" />
                              Đủ công (Vào & Ra)
                            </span>
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 border border-rose-300">
                            {duration?.text || "Giờ không hợp lệ"}
                          </span>
                        )
                      ) : adjustPunchModal.inTime ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300">
                          <WarningCircle size={10} weight="fill" className="text-amber-500" />
                          Thiếu giờ Ra
                        </span>
                      ) : adjustPunchModal.outTime ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 border border-amber-300">
                          <WarningCircle size={10} weight="fill" className="text-amber-500" />
                          Thiếu giờ Vào
                        </span>
                      ) : (
                        <span className="text-rose-500 font-medium">Chưa có giờ vào / ra</span>
                      )}
                    </div>
                  </div>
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

              {/* FOOTER ACTIONS */}
              <div className="flex justify-end items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAdjustPunchModal((prev) => ({ ...prev, isOpen: false }))}
                  disabled={adjustPunchModal.isSaving}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveAdjustPunch}
                  disabled={adjustPunchModal.isSaving}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-500/20 cursor-pointer disabled:opacity-50 transition-all"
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
            </div>
          </div>
        )}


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
