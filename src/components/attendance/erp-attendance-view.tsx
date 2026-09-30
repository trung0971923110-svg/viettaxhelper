"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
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
  CaretDown,
} from "@phosphor-icons/react";
import ExcelJS from "exceljs";
import { CompanyEmployee, AttendanceRecord, AttendanceStatus } from "@/types/attendance";
import { useAuth } from "@/hooks/use-auth";

// =============================================================================
// CÁC ĐỊNH NGHĨA DỮ LIỆU CHUẨN ERP CHẤM CÔNG (media_1790769572933.png)
// =============================================================================

// 1. Ca làm việc (Khai báo ca)
export interface ErpShift {
  id: string;
  code: string; // HC, SANG, CHIEU, OT, DEM
  name: string; // Ca Hành Chính, Ca Sáng...
  startTime: string; // 08:00
  endTime: string; // 17:00
  breakStart?: string; // 12:00
  breakEnd?: string; // 13:00
  workHours: number; // 8.0
  workCoefficient: number; // 1.0
  allowLateMinutes: number; // 15
  allowEarlyMinutes: number; // 15
}

// 2. Lịch trình làm việc (Khai báo lịch trình)
export interface ErpSchedule {
  id: string;
  code: string;
  name: string;
  mondayShift: string;
  tuesdayShift: string;
  wednesdayShift: string;
  thursdayShift: string;
  fridayShift: string;
  saturdayShift: string;
  sundayShift: string; // "OFF" hoặc mã ca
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

// 4. Loại nghỉ vắng (Khai báo loại nghỉ vắng)
export interface ErpAbsenceType {
  id: string;
  code: string; // AL, SL, ML, UP, CL, BT, WFH
  name: string;
  salaryRate: number; // % hưởng lương: 100, 75, 0...
  symbol: string; // Ký hiệu chấm công
  description: string;
  color: string;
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
}

// Dữ liệu mặc định mẫu
const DEFAULT_SHIFTS: ErpShift[] = [
  {
    id: "shift-hc",
    code: "HC",
    name: "Ca Hành Chính Chuẩn",
    startTime: "08:00",
    endTime: "17:00",
    breakStart: "12:00",
    breakEnd: "13:00",
    workHours: 8.0,
    workCoefficient: 1.0,
    allowLateMinutes: 15,
    allowEarlyMinutes: 15,
  },
  {
    id: "shift-sang",
    code: "SANG",
    name: "Ca Sáng (Nửa ngày)",
    startTime: "08:00",
    endTime: "12:00",
    workHours: 4.0,
    workCoefficient: 0.5,
    allowLateMinutes: 15,
    allowEarlyMinutes: 10,
  },
  {
    id: "shift-chieu",
    code: "CHIEU",
    name: "Ca Chiều",
    startTime: "13:00",
    endTime: "17:00",
    workHours: 4.0,
    workCoefficient: 0.5,
    allowLateMinutes: 15,
    allowEarlyMinutes: 10,
  },
  {
    id: "shift-ot",
    code: "OT",
    name: "Ca Tăng Ca Tối (OT)",
    startTime: "17:30",
    endTime: "21:00",
    workHours: 3.5,
    workCoefficient: 1.5,
    allowLateMinutes: 10,
    allowEarlyMinutes: 10,
  },
  {
    id: "shift-dem",
    code: "DEM",
    name: "Ca Đêm Luân Phiên",
    startTime: "22:00",
    endTime: "06:00",
    breakStart: "01:30",
    breakEnd: "02:30",
    workHours: 7.0,
    workCoefficient: 1.3,
    allowLateMinutes: 10,
    allowEarlyMinutes: 10,
  },
];

const DEFAULT_SCHEDULES: ErpSchedule[] = [
  {
    id: "sched-hc",
    code: "LICH_HC",
    name: "Lịch Hành Chính Chuẩn (T2-T6 full, T7 sáng, CN nghỉ)",
    mondayShift: "HC",
    tuesdayShift: "HC",
    wednesdayShift: "HC",
    thursdayShift: "HC",
    fridayShift: "HC",
    saturdayShift: "SANG",
    sundayShift: "OFF",
  },
  {
    id: "sched-kt",
    code: "LICH_KY_THUAT",
    name: "Lịch Kỹ Thuật Dự Án (T2-T7 full ca)",
    mondayShift: "HC",
    tuesdayShift: "HC",
    wednesdayShift: "HC",
    thursdayShift: "HC",
    fridayShift: "HC",
    saturdayShift: "HC",
    sundayShift: "OFF",
  },
  {
    id: "sched-shift",
    code: "LICH_XOAY_CA",
    name: "Lịch Xoay Ca Tuần Hoàn",
    mondayShift: "SANG",
    tuesdayShift: "CHIEU",
    wednesdayShift: "SANG",
    thursdayShift: "CHIEU",
    fridayShift: "HC",
    saturdayShift: "SANG",
    sundayShift: "OFF",
  },
];

const DEFAULT_ABSENCE_TYPES: ErpAbsenceType[] = [
  {
    id: "abs-al",
    code: "AL",
    name: "Nghỉ phép năm (Annual Leave)",
    salaryRate: 100,
    symbol: "P",
    description: "Nghỉ theo hạn mức ngày phép năm, hưởng 100% lương theo Luật Lao Động",
    color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  },
  {
    id: "abs-sl",
    code: "SL",
    name: "Nghỉ ốm đau (Sick Leave - BHXH)",
    salaryRate: 75,
    symbol: "Ô",
    description: "Có giấy ra viện/xác nhận y tế, trợ cấp BHXH chi trả 75% mức lương đóng",
    color: "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300",
  },
  {
    id: "abs-cl",
    code: "CL",
    name: "Nghỉ việc riêng hưởng lương (Hiếu, Hỉ)",
    salaryRate: 100,
    symbol: "VR",
    description: "Kết hôn (3 ngày), con kết hôn (1 ngày), tang gia người thân (3 ngày) hưởng 100% lương",
    color: "bg-purple-100 text-purple-800 dark:bg-purple-950/70 dark:text-purple-300",
  },
  {
    id: "abs-up",
    code: "UP",
    name: "Nghỉ không hưởng lương (Unpaid Leave)",
    salaryRate: 0,
    symbol: "KL",
    description: "Nghỉ việc riêng thỏa thuận giữa người lao động và doanh nghiệp",
    color: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  {
    id: "abs-bt",
    code: "BT",
    name: "Đi công tác ngoài (Business Trip)",
    salaryRate: 100,
    symbol: "CT",
    description: "Thực hiện nhiệm vụ được giao ngoài văn phòng công ty, tính 100% công + công tác phí",
    color: "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
  },
  {
    id: "abs-wfh",
    code: "WFH",
    name: "Làm việc từ xa (Work From Home)",
    salaryRate: 100,
    symbol: "WFH",
    description: "Làm việc trực tuyến từ xa đã được người phụ trách phê duyệt, hưởng 100% lương",
    color: "bg-teal-100 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300",
  },
];

const DEFAULT_ABSENCE_RECORDS: ErpAbsenceRecord[] = [
  {
    id: "ar-1",
    employeeId: "emp-2",
    employeeCode: "TP001",
    employeeName: "Nguyễn Văn Trưởng Phòng",
    department: "Phòng Kỹ thuật",
    absenceTypeCode: "AL",
    absenceTypeName: "Nghỉ phép năm (Annual Leave)",
    fromDate: "2026-09-18",
    toDate: "2026-09-18",
    session: "Cả ngày",
    daysCount: 1,
    reason: "Giải quyết việc cá nhân gia đình",
    status: "Đã duyệt",
  },
  {
    id: "ar-2",
    employeeId: "emp-3",
    employeeCode: "NV001",
    employeeName: "Lê Văn Nhân Viên",
    department: "Phòng Kỹ thuật",
    absenceTypeCode: "BT",
    absenceTypeName: "Đi công tác ngoài (Business Trip)",
    fromDate: "2026-09-22",
    toDate: "2026-09-23",
    session: "Cả ngày",
    daysCount: 2,
    reason: "Hỗ trợ triển khai hệ thống chi nhánh Hải Phòng",
    status: "Đã duyệt",
  },
];

// Định nghĩa 7 Tab Chấm công
export type AttendanceTabType =
  | "du-lieu-vao-ra" // 6. Dữ liệu vào/ra
  | "tong-hop-bao-cao" // 7. Tổng hợp Báo cáo
  | "khai-bao-ca" // 1. Khai báo ca
  | "khai-bao-lich-trinh" // 2. Khai báo lịch trình làm việc
  | "sap-xep-lich-trinh" // 3. Sắp xếp lịch trình
  | "khai-bao-nghi-vang" // 4. Khai báo loại nghỉ vắng
  | "cham-cong-vang"; // 5. Chấm công vắng

interface ErpAttendanceViewProps {
  employees: CompanyEmployee[];
  attendanceRecords: AttendanceRecord[];
  onRefreshData?: () => Promise<void>;
}

export default function ErpAttendanceView({
  employees,
  attendanceRecords,
  onRefreshData,
}: ErpAttendanceViewProps) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN" || user?.role === "admin";

  // Tab đang kích hoạt & danh sách Tab đang mở trên thanh MDI
  const [activeTab, setActiveTab] = useState<AttendanceTabType>("du-lieu-vao-ra");
  const [openTabs, setOpenTabs] = useState<AttendanceTabType[]>([
    "du-lieu-vao-ra",
    "tong-hop-bao-cao",
  ]);

  // Bộ dữ liệu cấu hình
  const [shifts, setShifts] = useState<ErpShift[]>(DEFAULT_SHIFTS);
  const [schedules, setSchedules] = useState<ErpSchedule[]>(DEFAULT_SCHEDULES);
  const [absenceTypes, setAbsenceTypes] = useState<ErpAbsenceType[]>(DEFAULT_ABSENCE_TYPES);
  const [absenceRecords, setAbsenceRecords] = useState<ErpAbsenceRecord[]>(DEFAULT_ABSENCE_RECORDS);

  // Lịch trình đã phân công
  const [assignments, setAssignments] = useState<ErpScheduleAssignment[]>(() => {
    return employees
      .filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")
      .map((e) => ({
        employeeId: e.id,
        employeeCode: e.employee_code || "NV",
        employeeName: e.full_name,
        department: e.department || "Văn phòng",
        scheduleId: "sched-hc",
        scheduleName: "Lịch Hành Chính Chuẩn (T2-T6 full, T7 sáng, CN nghỉ)",
        effectiveDate: "2026-01-01",
      }));
  });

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

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Mở một tab từ Ribbon
  const handleOpenTab = (tab: AttendanceTabType) => {
    if (!openTabs.includes(tab)) {
      setOpenTabs([...openTabs, tab]);
    }
    setActiveTab(tab);
  };

  // Đóng một tab
  const handleCloseTab = (tab: AttendanceTabType, e: React.MouseEvent) => {
    e.stopPropagation();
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

  // Danh sách chấm công được lọc
  const filteredRecords = useMemo(() => {
    return attendanceRecords.filter((r) => {
      if (r.employee_code === "ADMIN01" || String(r.employee_name || "").includes("Super Admin")) {
        return false;
      }
      const matchMonth = !selectedMonth || r.date.startsWith(selectedMonth);
      const matchDept = selectedDeptFilter === "all" || r.department === selectedDeptFilter;
      const matchSearch =
        !searchQuery.trim() ||
        (r.employee_name && r.employee_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.employee_code && r.employee_code.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchMonth && matchDept && matchSearch;
    });
  }, [attendanceRecords, selectedMonth, selectedDeptFilter, searchQuery]);

  // Hành động Chấm công Vào / Ra nhanh (trên web)
  const handleCheckInNow = async () => {
    if (isSuperAdmin) {
      showToast("Tài khoản Quản trị viên (Super Admin) không nằm trong danh sách chấm công.", "error");
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check_in", note: "Chấm công trực tiếp qua hệ thống Web ERP" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi chấm công vào");
      showToast(data.message || "Chấm công vào thành công!");
      if (onRefreshData) await onRefreshData();
    } catch (err: any) {
      showToast(err.message || "Lỗi khi chấm công vào", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCheckOutNow = async () => {
    if (isSuperAdmin) {
      showToast("Tài khoản Quản trị viên (Super Admin) không nằm trong danh sách chấm công.", "error");
      return;
    }
    setActionLoading(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check_out", note: "Chấm công trực tiếp qua hệ thống Web ERP" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lỗi chấm công ra");
      showToast(data.message || "Chấm công ra thành công!");
      if (onRefreshData) await onRefreshData();
    } catch (err: any) {
      showToast(err.message || "Lỗi khi chấm công ra", "error");
    } finally {
      setActionLoading(false);
    }
  };

  // Xuất file Excel Dữ liệu vào/ra
  const handleExportInOutExcel = async () => {
    try {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Du_Lieu_Vao_Ra");

      sheet.addRow([`BẢNG DỮ LIỆU CHẤM CÔNG VÀO / RA - THÁNG ${selectedMonth}`]);
      sheet.addRow([`Ngày xuất: ${new Date().toLocaleDateString("vi-VN")}`]);
      sheet.addRow([]);

      sheet.addRow([
        "STT",
        "Ngày",
        "Mã NV",
        "Họ và Tên",
        "Phòng Ban",
        "Giờ Vào",
        "Giờ Ra",
        "Số Giờ Làm",
        "Tăng Ca OT (h)",
        "Trạng Thái",
        "Ghi Chú",
      ]);

      filteredRecords.forEach((r, idx) => {
        sheet.addRow([
          idx + 1,
          r.date,
          r.employee_code || "NV",
          r.employee_name || "Nhân viên",
          r.department || "Chưa phân bổ",
          r.check_in_time || "--:--",
          r.check_out_time || "--:--",
          r.work_hours || 0,
          r.ot_hours || 0,
          r.status === "on_time" ? "Đúng giờ" : r.status === "late" ? "Đi muộn" : r.status === "early_leave" ? "Về sớm" : r.status,
          r.note || "",
        ]);
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Du_Lieu_Cham_Cong_Vao_Ra_${selectedMonth}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã xuất báo cáo Dữ liệu vào/ra thành công!");
    } catch (err) {
      showToast("Lỗi khi xuất file Excel!", "error");
    }
  };

  // State form Khai báo ca
  const [editingShift, setEditingShift] = useState<ErpShift | null>(null);
  const [shiftCodeInput, setShiftCodeInput] = useState("");
  const [shiftNameInput, setShiftNameInput] = useState("");
  const [shiftStartInput, setShiftStartInput] = useState("08:00");
  const [shiftEndInput, setShiftEndInput] = useState("17:00");
  const [shiftBreakStart, setShiftBreakStart] = useState("12:00");
  const [shiftBreakEnd, setShiftBreakEnd] = useState("13:00");
  const [shiftCoeffInput, setShiftCoeffInput] = useState("1.0");

  const handleEditShift = (s: ErpShift) => {
    setEditingShift(s);
    setShiftCodeInput(s.code);
    setShiftNameInput(s.name);
    setShiftStartInput(s.startTime);
    setShiftEndInput(s.endTime);
    setShiftBreakStart(s.breakStart || "");
    setShiftBreakEnd(s.breakEnd || "");
    setShiftCoeffInput(String(s.workCoefficient));
  };

  const handleNewShift = () => {
    setEditingShift(null);
    setShiftCodeInput(`CA_${shifts.length + 1}`);
    setShiftNameInput(`Ca làm việc mới ${shifts.length + 1}`);
    setShiftStartInput("08:30");
    setShiftEndInput("17:30");
    setShiftBreakStart("12:00");
    setShiftBreakEnd("13:00");
    setShiftCoeffInput("1.0");
  };

  const handleSaveShift = () => {
    if (!shiftNameInput.trim() || !shiftCodeInput.trim()) {
      showToast("Vui lòng điền mã ca và tên ca!", "error");
      return;
    }
    if (editingShift) {
      setShifts(
        shifts.map((s) =>
          s.id === editingShift.id
            ? {
                ...s,
                code: shiftCodeInput.trim().toUpperCase(),
                name: shiftNameInput.trim(),
                startTime: shiftStartInput,
                endTime: shiftEndInput,
                breakStart: shiftBreakStart || undefined,
                breakEnd: shiftBreakEnd || undefined,
                workCoefficient: parseFloat(shiftCoeffInput) || 1.0,
              }
            : s
        )
      );
      showToast(`Đã cập nhật thành công ca ${shiftNameInput}`);
    } else {
      const newShift: ErpShift = {
        id: `shift-${Date.now()}`,
        code: shiftCodeInput.trim().toUpperCase(),
        name: shiftNameInput.trim(),
        startTime: shiftStartInput,
        endTime: shiftEndInput,
        breakStart: shiftBreakStart || undefined,
        breakEnd: shiftBreakEnd || undefined,
        workHours: 8.0,
        workCoefficient: parseFloat(shiftCoeffInput) || 1.0,
        allowLateMinutes: 15,
        allowEarlyMinutes: 15,
      };
      setShifts([...shifts, newShift]);
      showToast(`Đã thêm mới ca làm việc ${shiftNameInput}`);
    }
  };

  // State form Khai báo loại nghỉ vắng
  const [newAbsCode, setNewAbsCode] = useState("");
  const [newAbsName, setNewAbsName] = useState("");
  const [newAbsRate, setNewAbsRate] = useState("100");
  const [newAbsDesc, setNewAbsDesc] = useState("");

  const handleAddAbsenceType = () => {
    if (!newAbsCode.trim() || !newAbsName.trim()) {
      showToast("Vui lòng nhập mã và tên loại nghỉ vắng!", "error");
      return;
    }
    const newType: ErpAbsenceType = {
      id: `abs-${Date.now()}`,
      code: newAbsCode.trim().toUpperCase(),
      name: newAbsName.trim(),
      salaryRate: parseFloat(newAbsRate) || 0,
      symbol: newAbsCode.trim().toUpperCase(),
      description: newAbsDesc.trim() || "Chế độ nghỉ quy định theo chính sách doanh nghiệp",
      color: "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300",
    };
    setAbsenceTypes([...absenceTypes, newType]);
    setNewAbsCode("");
    setNewAbsName("");
    setNewAbsDesc("");
    showToast(`Đã thêm mới loại nghỉ vắng: ${newType.name}`);
  };

  // State Đăng ký chấm công vắng
  const [selectedEmpForAbsence, setSelectedEmpForAbsence] = useState(employees[0]?.id || "");
  const [selectedAbsType, setSelectedAbsType] = useState(absenceTypes[0]?.code || "AL");
  const [absFromDate, setAbsFromDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absToDate, setAbsToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [absSession, setAbsSession] = useState<"Cả ngày" | "Buổi sáng" | "Buổi chiều">("Cả ngày");
  const [absReason, setAbsReason] = useState("");

  const handleAddAbsenceRecord = () => {
    const emp = employees.find((e) => e.id === selectedEmpForAbsence);
    const typeObj = absenceTypes.find((t) => t.code === selectedAbsType);
    if (!emp) {
      showToast("Vui lòng chọn nhân viên!", "error");
      return;
    }
    const newRec: ErpAbsenceRecord = {
      id: `ar-${Date.now()}`,
      employeeId: emp.id,
      employeeCode: emp.employee_code || "NV",
      employeeName: emp.full_name,
      department: emp.department || "Văn phòng",
      absenceTypeCode: selectedAbsType,
      absenceTypeName: typeObj?.name || "Nghỉ phép",
      fromDate: absFromDate,
      toDate: absToDate,
      session: absSession,
      daysCount: absSession === "Cả ngày" ? 1 : 0.5,
      reason: absReason || "Đăng ký nghỉ phép theo quy định",
      status: "Đã duyệt",
    };
    setAbsenceRecords([newRec, ...absenceRecords]);
    setAbsReason("");
    showToast(`Đã chấm công vắng cho nhân viên [${emp.employee_code}] ${emp.full_name}`);
  };

  return (
    <div className="w-full flex flex-col rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden font-sans text-slate-800 dark:text-slate-100 transition-colors">
      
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
      {/* 1. TOP WINDOW BAR (Chuẩn Cửa Sổ Ứng Dụng Quản Trị)                         */}
      {/* ========================================================================= */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900 text-white border-b border-slate-800 text-xs select-none">
        <div className="flex items-center gap-2.5">
          <div className="size-6 rounded-lg bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
            <Clock size={14} weight="duotone" />
          </div>
          <div>
            <h2 className="font-bold text-slate-100 tracking-tight flex items-center gap-2 text-xs">
              <span>Hệ thống Quản lý Chấm công Doanh nghiệp 2026</span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-950/80 text-emerald-400 border border-emerald-800/80">
                Trực tuyến
              </span>
            </h2>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-slate-400 text-[11px]">
          <span>Cơ sở dữ liệu: <strong className="text-slate-200">Supabase Cloud</strong></span>
          <span className="size-1 rounded-full bg-slate-700"></span>
          <span>{shifts.length} ca làm việc</span>
          <span className="size-1 rounded-full bg-slate-700"></span>
          <span>{schedules.length} lịch trình</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. COMMAND RIBBON TOOLBAR (Chuẩn 7 Chức Năng media_1790769572933.png)     */}
      {/* ========================================================================= */}
      <div className="flex items-stretch bg-white dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800 overflow-x-auto select-none scrollbar-none p-1.5 gap-2">
        
        {/* CỤM 1: LỊCH TRÌNH & CA LÀM VIỆC */}
        <div className="flex items-center gap-1 pr-2.5 border-r border-slate-200 dark:border-slate-800">
          {/* Nút 1: Khai báo ca */}
          <button
            type="button"
            onClick={() => handleOpenTab("khai-bao-ca")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[76px] ${
              activeTab === "khai-bao-ca"
                ? "bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-blue-100/80 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <CalendarCheck size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight whitespace-nowrap">Khai báo ca</span>
          </button>

          {/* Nút 2: Khai báo lịch trình làm việc */}
          <button
            type="button"
            onClick={() => handleOpenTab("khai-bao-lich-trinh")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[88px] ${
              activeTab === "khai-bao-lich-trinh"
                ? "bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-amber-100/80 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <CalendarPlus size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight text-center max-w-[80px]">Khai báo lịch trình</span>
          </button>

          {/* Nút 3: Sắp xếp lịch trình */}
          <button
            type="button"
            onClick={() => handleOpenTab("sap-xep-lich-trinh")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[80px] ${
              activeTab === "sap-xep-lich-trinh"
                ? "bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800/80 text-indigo-700 dark:text-indigo-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-indigo-100/80 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <UsersThree size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight text-center max-w-[76px]">Sắp xếp lịch trình</span>
          </button>
        </div>

        {/* CỤM 2: NGHỈ VẮNG & PHÉP */}
        <div className="flex items-center gap-1 pr-2.5 border-r border-slate-200 dark:border-slate-800">
          {/* Nút 4: Khai báo loại nghỉ vắng */}
          <button
            type="button"
            onClick={() => handleOpenTab("khai-bao-nghi-vang")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[86px] ${
              activeTab === "khai-bao-nghi-vang"
                ? "bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 text-teal-700 dark:text-teal-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-teal-100/80 dark:bg-teal-900/40 text-teal-600 dark:text-teal-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <FileText size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight text-center max-w-[80px]">Loại nghỉ vắng</span>
          </button>

          {/* Nút 5: Chấm công vắng */}
          <button
            type="button"
            onClick={() => handleOpenTab("cham-cong-vang")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[80px] ${
              activeTab === "cham-cong-vang"
                ? "bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/80 text-rose-700 dark:text-rose-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-rose-100/80 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <UserMinus size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight whitespace-nowrap">Chấm công vắng</span>
          </button>
        </div>

        {/* CỤM 3: NHẬT KÝ VÀO / RA */}
        <div className="flex items-center gap-1 pr-2.5 border-r border-slate-200 dark:border-slate-800">
          {/* Nút 6: Dữ liệu vào/ra */}
          <button
            type="button"
            onClick={() => handleOpenTab("du-lieu-vao-ra")}
            className={`group flex flex-col items-center justify-center px-3 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[84px] ${
              activeTab === "du-lieu-vao-ra"
                ? "bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <Timer size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight whitespace-nowrap">Dữ liệu vào/ra</span>
          </button>
        </div>

        {/* CỤM 4: BÁO CÁO & TỔNG HỢP */}
        <div className="flex items-center gap-1">
          {/* Nút 7: Tổng hợp Báo cáo */}
          <button
            type="button"
            onClick={() => handleOpenTab("tong-hop-bao-cao")}
            className={`group flex flex-col items-center justify-center px-3.5 py-2 rounded-xl text-center transition-all cursor-pointer min-w-[88px] ${
              activeTab === "tong-hop-bao-cao"
                ? "bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800/80 text-purple-700 dark:text-purple-300 shadow-2xs font-bold"
                : "hover:bg-slate-100/80 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-medium"
            }`}
          >
            <div className="size-9 rounded-xl bg-purple-100/80 dark:bg-purple-900/40 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-1 group-hover:scale-105 transition-transform shadow-2xs">
              <Calculator size={20} weight="duotone" />
            </div>
            <span className="text-[11px] leading-tight whitespace-nowrap">Tổng hợp Báo cáo</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2.5. MODERN MDI TAB BAR (Chuyển Đổi Tab Đang Làm Việc)                     */}
      {/* ========================================================================= */}
      <div className="flex items-center px-3 pt-1.5 bg-slate-100/70 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 select-none overflow-x-auto gap-1">
        {openTabs.map((tab) => {
          let title = "Dữ liệu vào/ra";
          let Icon = Timer;
          if (tab === "tong-hop-bao-cao") {
            title = "Tổng hợp Báo cáo";
            Icon = Calculator;
          } else if (tab === "khai-bao-ca") {
            title = "Khai báo ca";
            Icon = CalendarCheck;
          } else if (tab === "khai-bao-lich-trinh") {
            title = "Khai báo lịch trình";
            Icon = CalendarPlus;
          } else if (tab === "sap-xep-lich-trinh") {
            title = "Sắp xếp lịch trình";
            Icon = UsersThree;
          } else if (tab === "khai-bao-nghi-vang") {
            title = "Loại nghỉ vắng";
            Icon = FileText;
          } else if (tab === "cham-cong-vang") {
            title = "Chấm công vắng";
            Icon = UserMinus;
          }

          const isCurrent = activeTab === tab;
          return (
            <div
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-xs transition-all cursor-pointer select-none -mb-px ${
                isCurrent
                  ? "bg-white dark:bg-slate-900 border-t-2 border-t-slate-900 dark:border-t-white border-x border-slate-200 dark:border-slate-800 font-semibold text-slate-900 dark:text-white shadow-2xs"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-900/40 font-medium"
              }`}
            >
              <Icon size={14} weight={isCurrent ? "fill" : "duotone"} className={isCurrent ? "text-slate-900 dark:text-white" : "text-slate-400"} />
              <span>{title}</span>
              {openTabs.length > 1 && (
                <button
                  type="button"
                  title="Đóng tab"
                  onClick={(e) => handleCloseTab(tab, e)}
                  className="p-0.5 hover:bg-slate-200/80 dark:hover:bg-slate-800 rounded-md text-slate-400 hover:text-rose-600 ml-1 transition-colors"
                >
                  <X size={11} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* ========================================================================= */}
      {/* 3. NỘI DUNG CHÍNH THEO TAB ĐANG MỞ                                       */}
      {/* ========================================================================= */}
      <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-4 sm:p-5 min-h-[640px] overflow-y-auto">

        {/* ===================================================================== */}
        {/* TAB 1: DỮ LIỆU VÀO / RA (Chấm công thực tế, quẹt thẻ)                 */}
        {/* ===================================================================== */}
        {activeTab === "du-lieu-vao-ra" && (
          <div className="space-y-4">
            {/* Widget Chấm công thời gian thực (cho tài khoản cá nhân) */}
            {!isSuperAdmin && (
              <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="size-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-mono font-bold text-lg shadow-2xs">
                    <Clock size={24} weight="duotone" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Chấm công trực tuyến hôm nay
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        {currentTime ? currentTime.toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" }) : ""}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Giờ hệ thống: <strong className="font-mono text-slate-800 dark:text-slate-200">{currentTime ? currentTime.toLocaleTimeString("vi-VN") : "--:--"}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCheckInNow}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs active:scale-[0.98] transition-all cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <CheckCircle size={15} weight="bold" />
                    <span>Chấm Vào Ca (IN)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckOutNow}
                    disabled={actionLoading}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs active:scale-[0.98] transition-all cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    <Clock size={15} weight="bold" />
                    <span>Chấm Ra Ca (OUT)</span>
                  </button>
                </div>
              </div>
            )}

            {/* Thanh công cụ lọc & tìm kiếm */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                {/* Chọn tháng */}
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 px-2.5 py-1.5 rounded-xl">
                  <Calendar size={14} className="text-slate-400" />
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="bg-transparent font-medium focus:outline-none text-slate-800 dark:text-slate-200"
                  />
                </div>

                {/* Chọn phòng ban */}
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 px-2.5 py-1.5 rounded-xl">
                  <Buildings size={14} className="text-slate-400" />
                  <select
                    value={selectedDeptFilter}
                    onChange={(e) => setSelectedDeptFilter(e.target.value)}
                    className="bg-transparent font-medium focus:outline-none text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    <option value="all">Tất cả phòng ban</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Tìm kiếm */}
                <div className="relative">
                  <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo tên, mã NV..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs focus:ring-2 focus:ring-emerald-500/20 focus:outline-none w-48 text-slate-800 dark:text-slate-200"
                  />
                </div>
              </div>

              {/* Xuất Excel */}
              <button
                type="button"
                onClick={handleExportInOutExcel}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
              >
                <FileArrowDown size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
                <span>Xuất Excel</span>
              </button>
            </div>

            {/* Bảng dữ liệu quẹt thẻ vào / ra */}
            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none">
                    <tr>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-10">STT</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Ngày</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center text-emerald-600 dark:text-emerald-400">Giờ Vào</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center text-blue-600 dark:text-blue-400">Giờ Ra</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center">Số giờ</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center">Trạng thái</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {filteredRecords.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-400">
                          Chưa có bản ghi chấm công vào/ra nào trong tháng {selectedMonth}.
                        </td>
                      </tr>
                    ) : (
                      filteredRecords.map((r, idx) => (
                        <tr key={r.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                            {r.date}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {r.employee_code || "NV"}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                            {r.employee_name}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                              {r.department}
                            </span>
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {r.check_in_time || "--:--"}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                            {r.check_out_time || "--:--"}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-medium whitespace-nowrap">
                            {r.work_hours}h {r.ot_hours > 0 && <span className="text-purple-600 font-bold">(+{r.ot_hours} OT)</span>}
                          </td>
                          <td className="py-2 px-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                            {r.status === "on_time" && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                Đúng giờ
                              </span>
                            )}
                            {r.status === "late" && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                Đi muộn
                              </span>
                            )}
                            {r.status === "early_leave" && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300">
                                Về sớm
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-slate-500 truncate max-w-[200px]">
                            {r.note || "-"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: TỔNG HỢP BÁO CÁO CÔNG THÁNG (Sigma Báo cáo)                    */}
        {/* ===================================================================== */}
        {activeTab === "tong-hop-bao-cao" && (
          <div className="space-y-4">
            <div className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Calculator size={18} weight="duotone" className="text-purple-600 dark:text-purple-400" />
                  <span>Bảng Tổng Hợp Công & Báo Cáo Chấm Công Tháng {selectedMonth}</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tự động tổng hợp ngày công thực tế, ngày phép năm (AL), nghỉ ốm (SL), đi muộn/về sớm và giờ làm thêm OT.
                </p>
              </div>

              <button
                type="button"
                onClick={handleExportInOutExcel}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-xs"
              >
                <FileArrowDown size={15} weight="duotone" />
                <span>Xuất Bảng Tổng Hợp Excel</span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none">
                    <tr>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-10">STT</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">Công Chuẩn</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center text-emerald-600 whitespace-nowrap">Công Thực Tế</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center text-blue-600 whitespace-nowrap">Phép Năm (AL)</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center text-amber-600 whitespace-nowrap">Nghỉ Ốm (SL)</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center text-rose-600 whitespace-nowrap">Không Lương (UP)</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center whitespace-nowrap">Đi Muộn</th>
                      <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center text-purple-600 whitespace-nowrap">Giờ OT</th>
                      <th className="py-2.5 px-3 text-center whitespace-nowrap font-bold text-slate-900 dark:text-white">Tổng Công Tính Lương</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                    {employees
                      .filter((e) => e.role !== "SUPER_ADMIN" && e.username !== "admin")
                      .map((emp, idx) => {
                        // Tính toán công thực tế
                        const empRecords = attendanceRecords.filter(
                          (r) => (r.employee_id === emp.id || r.employee_code === emp.employee_code) && (!selectedMonth || r.date.startsWith(selectedMonth))
                        );
                        const actualDays = empRecords.filter((r) => r.check_in_time).length;
                        const lateCount = empRecords.filter((r) => r.status === "late").length;
                        const otHours = empRecords.reduce((sum, r) => sum + (r.ot_hours || 0), 0);

                        // Nghỉ vắng
                        const empAbsences = absenceRecords.filter((a) => a.employeeId === emp.id);
                        const alDays = empAbsences.filter((a) => a.absenceTypeCode === "AL").reduce((s, a) => s + a.daysCount, 0);
                        const slDays = empAbsences.filter((a) => a.absenceTypeCode === "SL").reduce((s, a) => s + a.daysCount, 0);
                        const upDays = empAbsences.filter((a) => a.absenceTypeCode === "UP").reduce((s, a) => s + a.daysCount, 0);

                        const totalPayableDays = actualDays + alDays;

                        return (
                          <tr key={emp.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                              {emp.employee_code || "NV"}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              {emp.full_name}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                              {emp.department}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-500">
                              26
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono font-bold text-emerald-600 dark:text-emerald-400">
                              {actualDays}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-blue-600">
                              {alDays}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-amber-600">
                              {slDays}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-rose-600">
                              {upDays}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-600">
                              {lateCount}
                            </td>
                            <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-purple-600 font-bold">
                              {otHours}h
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                              {totalPayableDays} công
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 3: KHAI BÁO CA (Cấu hình ca làm việc)                              */}
        {/* ===================================================================== */}
        {activeTab === "khai-bao-ca" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Cột trái: Danh sách ca (7 cột) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs flex flex-col">
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarCheck size={18} weight="duotone" className="text-blue-600 dark:text-blue-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Danh sách các Ca làm việc</span>
                </div>
                <button
                  type="button"
                  onClick={handleNewShift}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                >
                  <Plus size={13} weight="bold" />
                  <span>Thêm ca mới</span>
                </button>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 overflow-y-auto">
                {shifts.map((s) => (
                  <div
                    key={s.id}
                    onClick={() => handleEditShift(s)}
                    className={`p-3.5 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      editingShift?.id === s.id
                        ? "bg-blue-50/80 dark:bg-blue-950/40 border-l-4 border-blue-600"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {s.code}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{s.name}</h4>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        <span>Giờ làm: <strong className="text-slate-800 dark:text-slate-200 font-mono">{s.startTime} - {s.endTime}</strong></span>
                        {s.breakStart && <span>Nghỉ trưa: <strong className="font-mono">{s.breakStart} - {s.breakEnd}</strong></span>}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold font-mono text-emerald-600 dark:text-emerald-400">
                        {s.workHours}h (hệ số {s.workCoefficient})
                      </span>
                      <p className="text-[10px] text-slate-400 mt-0.5">Muộn: ±{s.allowLateMinutes}p</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột phải: Form chỉnh sửa / thêm ca (5 cột) */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs space-y-3.5">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {editingShift ? `Chỉnh sửa: [${editingShift.code}]` : "Khai báo ca làm việc mới"}
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cấu hình thời gian bắt đầu, kết thúc ca và các mốc nghỉ trưa.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Mã ca:</label>
                  <input
                    type="text"
                    value={shiftCodeInput}
                    onChange={(e) => setShiftCodeInput(e.target.value)}
                    placeholder="HC, SANG, CHIEU..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Tên ca làm việc:</label>
                  <input
                    type="text"
                    value={shiftNameInput}
                    onChange={(e) => setShiftNameInput(e.target.value)}
                    placeholder="Ca Hành Chính Chuẩn..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Giờ vào ca:</label>
                    <input
                      type="time"
                      value={shiftStartInput}
                      onChange={(e) => setShiftStartInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Giờ ra ca:</label>
                    <input
                      type="time"
                      value={shiftEndInput}
                      onChange={(e) => setShiftEndInput(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Bắt đầu nghỉ:</label>
                    <input
                      type="time"
                      value={shiftBreakStart}
                      onChange={(e) => setShiftBreakStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Kết thúc nghỉ:</label>
                    <input
                      type="time"
                      value={shiftBreakEnd}
                      onChange={(e) => setShiftBreakEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Hệ số tính công:</label>
                  <input
                    type="number"
                    step="0.1"
                    value={shiftCoeffInput}
                    onChange={(e) => setShiftCoeffInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleSaveShift}
                  className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
                >
                  <FloppyDisk size={15} weight="duotone" />
                  <span>Lưu Cấu Hình Ca</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: KHAI BÁO LỊCH TRÌNH LÀM VIỆC                                  */}
        {/* ===================================================================== */}
        {activeTab === "khai-bao-lich-trinh" && (
          <div className="space-y-4">
            <div className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarPlus size={18} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                  <span>Danh Mục Lịch Trình Làm Việc Theo Tuần</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Thiết lập các ca làm việc cho từng thứ trong tuần từ Thứ Hai đến Chủ Nhật.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {schedules.map((sch) => (
                <div key={sch.id} className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-3">
                  <div className="pb-2.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {sch.code}
                    </span>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1.5 leading-snug">{sch.name}</h4>
                  </div>

                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                      <span className="text-slate-500">Thứ 2 - Thứ 6:</span>
                      <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{sch.mondayShift} (8h)</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/60">
                      <span className="text-slate-500">Thứ 7:</span>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400">{sch.saturdayShift}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-slate-500">Chủ nhật:</span>
                      <span className="font-mono text-slate-400">{sch.sundayShift === "OFF" ? "Nghỉ tuần" : sch.sundayShift}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 5: SẮP XẾP LỊCH TRÌNH CHO NHÂN VIÊN                              */}
        {/* ===================================================================== */}
        {activeTab === "sap-xep-lich-trinh" && (
          <div className="space-y-4">
            <div className="p-4 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UsersThree size={18} weight="duotone" className="text-indigo-600 dark:text-indigo-400" />
                  <span>Phân Công Lịch Trình Làm Việc Cho Nhân Sự</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Gán lịch trình chuẩn cho từng nhân viên hoặc toàn bộ phòng ban trong công ty.
                </p>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200 dark:border-slate-800 select-none">
                  <tr>
                    <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 text-center w-10">STT</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Mã NV</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Họ và Tên</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Phòng Ban</th>
                    <th className="py-2.5 px-3 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">Lịch Trình Đang Áp Dụng</th>
                    <th className="py-2.5 px-3 whitespace-nowrap text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-slate-700 dark:text-slate-300">
                  {assignments.map((as, idx) => (
                    <tr key={as.employeeId} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 text-center font-mono text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-mono font-bold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {as.employeeCode}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {as.employeeName}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        {as.department}
                      </td>
                      <td className="py-2.5 px-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                        <select
                          value={as.scheduleId}
                          onChange={(e) => {
                            const newSched = schedules.find((s) => s.id === e.target.value);
                            setAssignments(
                              assignments.map((item) =>
                                item.employeeId === as.employeeId
                                  ? { ...item, scheduleId: e.target.value, scheduleName: newSched?.name || item.scheduleName }
                                  : item
                              )
                            );
                            showToast(`Đã cập nhật lịch trình cho ${as.employeeName}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-medium text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
                        >
                          {schedules.map((sch) => (
                            <option key={sch.id} value={sch.id}>
                              {sch.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                          Đang hoạt động
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 6: KHAI BÁO LOẠI NGHỈ VẮNG                                       */}
        {/* ===================================================================== */}
        {activeTab === "khai-bao-nghi-vang" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Cột trái: Danh mục loại vắng (7 cột) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText size={18} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Danh Mục Loại Nghỉ Vắng Chuẩn 2026</span>
                </div>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {absenceTypes.map((t) => (
                  <div key={t.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${t.color}`}>
                          {t.code}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t.name}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t.description}</p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {t.salaryRate}% lương
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột phải: Thêm mới loại vắng (5 cột) */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs space-y-3.5">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Khai báo loại nghỉ vắng mới</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tạo mã ký hiệu và tỷ lệ phần trăm hưởng lương theo chính sách công ty.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Mã ký hiệu:</label>
                  <input
                    type="text"
                    value={newAbsCode}
                    onChange={(e) => setNewAbsCode(e.target.value)}
                    placeholder="VD: KH, TN, DT..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Tên loại nghỉ vắng:</label>
                  <input
                    type="text"
                    value={newAbsName}
                    onChange={(e) => setNewAbsName(e.target.value)}
                    placeholder="VD: Nghỉ học tập, đào tạo nội bộ..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Tỷ lệ hưởng lương (%):</label>
                  <input
                    type="number"
                    value={newAbsRate}
                    onChange={(e) => setNewAbsRate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Mô tả chi tiết:</label>
                  <textarea
                    rows={2}
                    value={newAbsDesc}
                    onChange={(e) => setNewAbsDesc(e.target.value)}
                    placeholder="Căn cứ áp dụng và điều kiện hưởng..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddAbsenceType}
                className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <Plus size={15} weight="bold" />
                <span>Thêm Loại Nghỉ Vắng</span>
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 7: CHẤM CÔNG VẮNG (Đăng ký & Duyệt nghỉ)                          */}
        {/* ===================================================================== */}
        {activeTab === "cham-cong-vang" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Cột trái: Danh sách đã chấm vắng (7 cột) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 overflow-hidden shadow-2xs">
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <UserMinus size={18} weight="duotone" className="text-rose-600 dark:text-rose-400" />
                  <span className="text-xs font-bold text-slate-900 dark:text-white">Danh Sách Nhân Sự Chấm Công Vắng</span>
                </div>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600">
                  {absenceRecords.length} đợt nghỉ
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {absenceRecords.map((ar) => (
                  <div key={ar.id} className="p-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {ar.employeeCode}
                        </span>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">{ar.employeeName}</h4>
                        <span className="text-[10px] px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 font-semibold">
                          {ar.absenceTypeName}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        Từ ngày <strong className="font-mono">{ar.fromDate}</strong> đến <strong className="font-mono">{ar.toDate}</strong> ({ar.session}) - Lý do: {ar.reason}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                        {ar.daysCount} ngày
                      </span>
                      <p className="text-[10px] text-emerald-600 font-bold mt-0.5">{ar.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Cột phải: Form Đăng ký chấm công vắng (5 cột) */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 shadow-2xs space-y-3.5">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">Đăng ký Chấm công vắng</h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ghi nhận nghỉ phép, công tác, việc riêng để tự động bù công vào bảng tổng hợp.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Chọn nhân viên:</label>
                  <select
                    value={selectedEmpForAbsence}
                    onChange={(e) => setSelectedEmpForAbsence(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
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

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Loại nghỉ vắng:</label>
                  <select
                    value={selectedAbsType}
                    onChange={(e) => setSelectedAbsType(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    {absenceTypes.map((t) => (
                      <option key={t.code} value={t.code}>
                        [{t.code}] {t.name} ({t.salaryRate}% lương)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Từ ngày:</label>
                    <input
                      type="date"
                      value={absFromDate}
                      onChange={(e) => setAbsFromDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Đến ngày:</label>
                    <input
                      type="date"
                      value={absToDate}
                      onChange={(e) => setAbsToDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Buổi nghỉ:</label>
                  <select
                    value={absSession}
                    onChange={(e) => setAbsSession(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  >
                    <option value="Cả ngày">Cả ngày (1.0 ngày)</option>
                    <option value="Buổi sáng">Buổi sáng (0.5 ngày)</option>
                    <option value="Buổi chiều">Buổi chiều (0.5 ngày)</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Lý do nghỉ vắng:</label>
                  <input
                    type="text"
                    value={absReason}
                    onChange={(e) => setAbsReason(e.target.value)}
                    placeholder="Lý do cá nhân, công tác..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddAbsenceRecord}
                className="w-full py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-100 transition-all cursor-pointer shadow-xs flex items-center justify-center gap-1.5"
              >
                <CheckCircle size={15} weight="bold" />
                <span>Duyệt & Chấm Công Vắng</span>
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
