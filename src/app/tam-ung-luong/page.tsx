"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Wallet,
  ShieldCheck,
  WarningCircle as AlertCircle,
  Warning as AlertTriangle,
  CheckCircle,
  Clock,
  ArrowsClockwise as RefreshCw,
  Plus,
  Funnel as Filter,
  QrCode,
  CreditCard,
  Bank,
  Check,
  X,
  FileText,
  User,
  CaretRight,
  Info,
  CalendarCheck,
  Receipt,
  DownloadSimple as Download,
  Building,
  Copy,
  ArrowSquareOut,
  Sliders,
  ListBullets,
  PencilSimple,
  Trash,
  Eye,
  MagnifyingGlass,
} from "@phosphor-icons/react";
import { Decimal } from "decimal.js";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { SalaryAdvanceRequest, SalaryAdvanceAuditLog, CompanyEmployee } from "@/types/cham-cong";
import Link from "next/link";

// Lý do từ chối mẫu theo chuẩn nghiệp vụ
const QUICK_REJECTION_REASONS = [
  "Chưa đủ công tích lũy trong tháng",
  "Đang trong thời gian thử việc",
  "Đã chạm hạn mức tạm ứng tối đa trong kỳ",
  "Tài khoản thụ hưởng chưa xác thực chính chủ",
  "Chưa hoàn ứng kỳ lương tháng trước",
];

/**
 * Định dạng số tiền có dấu chấm phân cách hàng nghìn (ví dụ: 4500000 -> 4.500.000)
 */
export function formatDotNumber(amount: number): string {
  if (!amount || amount === 0 || Object.is(amount, -0)) return "0";
  return new Intl.NumberFormat("vi-VN").format(amount);
}

/**
 * Trích xuất giá trị số từ chuỗi nhập liệu có dấu chấm
 */
export function parseDotNumber(val: string): number {
  const clean = val.replace(/\D/g, "");
  return clean ? parseInt(clean, 10) : 0;
}

/**
 * Chuẩn hóa mã đơn / mã giao dịch tạm ứng:
 * Định dạng thống nhất: EWA-YYYYMMDD-MÃNV (ví dụ: EWA-20261004-NV004)
 */
export function formatAdvanceTxnCode(adv: {
  transaction_code?: string;
  created_at?: string;
  employee_code?: string;
  id?: string;
}): string {
  if (adv.created_at) {
    const dateStr = adv.created_at.slice(0, 10).replace(/-/g, "");
    const emp = (adv.employee_code || "NV").trim().toUpperCase();
    return `EWA-${dateStr}-${emp}`;
  }
  if (adv.transaction_code && adv.transaction_code.toUpperCase().startsWith("EWA-")) {
    return adv.transaction_code.toUpperCase();
  }
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const emp = (adv.employee_code || "NV").trim().toUpperCase();
  return `EWA-${dateStr}-${emp}`;
}

/**
 * Chuẩn hóa mã ngân hàng sang chuẩn VietQR NAPAS 247:
 * Tự động nhận diện đầy đủ các ngân hàng tại Việt Nam (Vietcombank, MB, Techcombank, VietinBank, BIDV, VPBank, ACB, TPBank, Sacombank, HDBank, Agribank, VIB, SHB, OCB, MSB, SeABank)
 */
export function resolveVietQrBankCode(rawBankName?: string | null): string {
  if (!rawBankName) return "VCB";
  const s = rawBankName.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

  // 1. Vietcombank (VCB / 970436)
  if (s.includes("vcb") || s.includes("vietcom") || s.includes("ngoai thuong") || s.includes("970436")) {
    return "VCB";
  }
  // 2. MB Bank (MB / 970422)
  if (s.includes("mbbank") || s.includes("mb bank") || (s.includes("mb") && !s.includes("tcb") && !s.includes("vcb")) || s.includes("quan doi") || s.includes("970422")) {
    return "MB";
  }
  // 3. Techcombank (TCB / 970407)
  if (s.includes("tech") || s.includes("tcb") || s.includes("ky thuong") || s.includes("970407")) {
    return "TCB";
  }
  // 4. VietinBank (ICB / CTG / 970415)
  if (s.includes("vietin") || s.includes("ctg") || s.includes("icb") || s.includes("cong thuong") || s.includes("970415")) {
    return "ICB";
  }
  // 5. BIDV (970418)
  if (s.includes("bidv") || s.includes("dau tu va phat trien") || s.includes("970418")) {
    return "BIDV";
  }
  // 6. VPBank (VPB / 970432)
  if (s.includes("vpb") || s.includes("vpbank") || s.includes("thinh vuong") || s.includes("970432")) {
    return "VPB";
  }
  // 7. ACB (970416)
  if (s.includes("acb") || s.includes("a chau") || s.includes("970416")) {
    return "ACB";
  }
  // 8. TPBank (TPB / 970423)
  if (s.includes("tpb") || s.includes("tpbank") || s.includes("tien phong") || s.includes("970423")) {
    return "TPB";
  }
  // 9. Sacombank (STB / 970403)
  if (s.includes("stb") || s.includes("sacom") || s.includes("sai gon thuong tin") || s.includes("970403")) {
    return "STB";
  }
  // 10. HDBank (HDB / 970437)
  if (s.includes("hdb") || s.includes("hdbank") || s.includes("phat trien tp") || s.includes("970437")) {
    return "HDB";
  }
  // 11. Agribank (VBA / 970405)
  if (s.includes("vba") || s.includes("agri") || s.includes("nong nghiep") || s.includes("970405")) {
    return "VBA";
  }
  // 12. VIB (970441)
  if (s.includes("vib") || s.includes("quoc te") || s.includes("970441")) {
    return "VIB";
  }
  // 13. SHB (970443)
  if (s.includes("shb") || s.includes("sai gon - ha noi") || s.includes("970443")) {
    return "SHB";
  }
  // 14. OCB (970448)
  if (s.includes("ocb") || s.includes("phuong dong") || s.includes("970448")) {
    return "OCB";
  }
  // 15. MSB (970426)
  if (s.includes("msb") || s.includes("hang hai") || s.includes("970426")) {
    return "MSB";
  }
  // 16. SeABank (SEAB / 970440)
  if (s.includes("seab") || s.includes("dong nam a") || s.includes("970440")) {
    return "SEAB";
  }

  // Fallback nếu chuỗi là mã ngân hàng viết tắt (2-6 ký tự)
  const clean = rawBankName.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.length >= 2 && clean.length <= 6) return clean;

  return "VCB";
}

export default function SalaryAdvanceManagementPage() {
  const { user, loading: authLoading, isAdmin, isSuperAdmin } = useAuth();
  const roleUpper = String(user?.role || "").toUpperCase();
  const isElevated = Boolean(
    isAdmin ||
    isSuperAdmin ||
    roleUpper === "SUPER_ADMIN" ||
    roleUpper === "ADMIN" ||
    roleUpper === "ACCOUNTANT" ||
    roleUpper === "DEPARTMENT_HEAD" ||
    roleUpper === "MANAGER" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01" ||
    user?.username === "ketoan01" ||
    user?.employee_code === "KT001"
  );

  const [advances, setAdvances] = useState<SalaryAdvanceRequest[]>([]);
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Map<string, number>>(new Map());
  const [selectedCreateEmpId, setSelectedCreateEmpId] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [dateFilter, setDateFilter] = useState<string>("");

  // State cho Modal "Phê duyệt & Chỉnh sửa Đơn Tạm Ứng" (Admin / Kế toán)
  const [editingAdvance, setEditingAdvance] = useState<SalaryAdvanceRequest | null>(null);
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editApprovedAmount, setEditApprovedAmount] = useState<number>(0);
  const [editReason, setEditReason] = useState<string>("");
  const [editNotes, setEditNotes] = useState<string>("");
  const [editRecoveryPeriod, setEditRecoveryPeriod] = useState<"current_month" | "two_months">("current_month");
  const [editPayoutMethod, setEditPayoutMethod] = useState<"bank_transfer" | "cash">("bank_transfer");
  const [editFeeAmount, setEditFeeAmount] = useState<number>(0);
  const [editFeePayer, setEditFeePayer] = useState<"company" | "employee">("company");
  const [editStatus, setEditStatus] = useState<"pending" | "approved" | "disbursed" | "rejected">("pending");
  const [editRejectionReason, setEditRejectionReason] = useState<string>("");
  const [savingEdit, setSavingEdit] = useState<boolean>(false);

  // State cho Xóa Đơn Tạm Ứng
  const [deletingAdvance, setDeletingAdvance] = useState<SalaryAdvanceRequest | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // State cho Floating Toast Notification
  const [toastNotification, setToastNotification] = useState<{
    id: number;
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const showToast = useCallback((type: "success" | "error" | "info", message: string) => {
    const id = Date.now();
    setToastNotification({ id, type, message });
    setTimeout(() => {
      setToastNotification((prev) => (prev?.id === id ? null : prev));
    }, 4000);
  }, []);

  // State cho Modal Xem mã VietQR Chuyển khoản nhanh
  const [qrModalAdvance, setQrModalAdvance] = useState<SalaryAdvanceRequest | null>(null);
  const [isDisbursing, setIsDisbursing] = useState<boolean>(false);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);

  // State cho Modal "Tạo Yêu Cầu Tạm Ứng Mới" (Nhân viên hoặc Admin tạo hộ)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [createAmount, setCreateAmount] = useState<number>(2000000);
  const [createReason, setCreateReason] = useState<string>("Chi phí sinh hoạt phát sinh");
  const [createRecoveryPeriod, setCreateRecoveryPeriod] = useState<"current_month" | "two_months">("current_month");
  const [creating, setCreating] = useState<boolean>(false);
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null);
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(null);

  const currentMonthStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  // Fetch danh sách tạm ứng, nhân sự và bảng chấm công đồng bộ
  const fetchAdvancesAndData = useCallback(async () => {
    try {
      setRefreshing(true);
      const [advRes, empRes, attRes] = await Promise.all([
        fetch("/api/tam-ung", { cache: "no-store" }),
        fetch("/api/nhan-vien", { cache: "no-store" }),
        fetch(`/api/cham-cong/tinh-toan?month=${currentMonthStr}`, { cache: "no-store" }),
      ]);

      const advData = await advRes.json().catch(() => null);
      if (advRes.ok && advData?.success && Array.isArray(advData.advances)) {
        setAdvances(advData.advances);
      }

      if (empRes.ok) {
        const empData = await empRes.json().catch(() => null);
        if (empData?.employees && Array.isArray(empData.employees)) {
          const valid = (empData.employees as CompanyEmployee[]).filter(
            (e) => e.role !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01"
          );
          setEmployees(valid);
          if (valid.length > 0 && !selectedCreateEmpId) {
            setSelectedCreateEmpId(valid[0].id);
          }
        }
      }

      if (attRes.ok) {
        const attData = await attRes.json().catch(() => null);
        if (attData?.result?.records && Array.isArray(attData.result.records)) {
          const map = new Map<string, number>();
          for (const rec of attData.result.records) {
            const empKey = rec.employee_id || rec.employee_code;
            const dayVal = Number(rec.work_day) || 0;
            if (empKey) {
              map.set(empKey, (map.get(empKey) || 0) + dayVal);
            }
            if (rec.employee_code && rec.employee_code !== empKey) {
              map.set(rec.employee_code, (map.get(rec.employee_code) || 0) + dayVal);
            }
          }
          setAttendanceMap(map);
        }
      }
    } catch (err) {
      console.error("Lỗi khi tải dữ liệu đồng bộ tạm ứng:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [currentMonthStr, selectedCreateEmpId]);

  // Tự động đồng bộ liên tục ngầm: khi vào trang, khi chuyển tab, khi có sự kiện chấm công, và định kỳ mỗi 30s
  useEffect(() => {
    fetchAdvancesAndData();

    // 1. Tự động đồng bộ khi người dùng quay lại tab trình duyệt
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchAdvancesAndData();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 2. Tự động đồng bộ khi có phát sinh quẹt thẻ hoặc thay đổi dữ liệu từ tab khác
    const handleStorageUpdate = () => {
      fetchAdvancesAndData();
    };
    window.addEventListener("storage", handleStorageUpdate);
    window.addEventListener("attendance_updated", handleStorageUpdate);
    window.addEventListener("employee_updated", handleStorageUpdate);

    // 3. Polling ngầm định kỳ mỗi 30 giây khi tab đang hiển thị
    const autoSyncInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchAdvancesAndData();
      }
    }, 30000);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorageUpdate);
      window.removeEventListener("attendance_updated", handleStorageUpdate);
      window.removeEventListener("employee_updated", handleStorageUpdate);
      clearInterval(autoSyncInterval);
    };
  }, [fetchAdvancesAndData]);

  // Bộ lọc dữ liệu theo quyền và input
  const filteredAdvances = useMemo(() => {
    return advances.filter((item) => {
      // Loại bỏ nhân viên mẫu/chưa được tạo
      const empName = (item.employee_name || "").toLowerCase().trim();
      if (
        empName.includes("nguyễn văn a") ||
        empName.includes("trần thị b") ||
        empName.includes("lê văn c") ||
        empName.includes("nguyen van a") ||
        empName.includes("tran thi b") ||
        empName.includes("le van c")
      ) {
        return false;
      }

      // 1. Phân quyền: Nếu không phải Admin/Accountant, chỉ xem đơn của chính mình
      if (!isElevated) {
        const isMine =
          item.employee_id === user?.id ||
          item.employee_code === user?.employee_code ||
          (user?.username && item.employee_code === user.username.toUpperCase());
        if (!isMine) return false;
      }

      // 2. Lọc theo trạng thái
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      // 3. Lọc theo phòng ban (dành cho Admin)
      if (isElevated && departmentFilter !== "all" && item.department !== departmentFilter) {
        return false;
      }

      // 4. Lọc theo kỳ tháng
      if (monthFilter !== "all") {
        const itemMonth = item.month || (item.created_at ? item.created_at.slice(0, 7) : "");
        if (itemMonth !== monthFilter) {
          return false;
        }
      }

      // 5. Lọc theo ngày cụ thể (nếu có chọn)
      if (dateFilter) {
        const itemDate = item.created_at ? item.created_at.slice(0, 10) : "";
        if (itemDate !== dateFilter) {
          return false;
        }
      }

      // 6. Lọc theo từ khóa tìm kiếm (Mã đơn, Mã NV, Tên NV, Lý do)
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
          (item.employee_name || "").toLowerCase().includes(q) ||
          (item.employee_code || "").toLowerCase().includes(q) ||
          (item.id || "").toLowerCase().includes(q) ||
          (item.reason || "").toLowerCase().includes(q) ||
          (item.department || "").toLowerCase().includes(q);
        if (!matchesSearch) return false;
      }

      return true;
    });
  }, [advances, isElevated, user, statusFilter, searchQuery, departmentFilter, monthFilter, dateFilter]);

  // Danh sách các phòng ban duy nhất để lọc
  const departments = useMemo(() => {
    const set = new Set<string>();
    advances.forEach((a) => {
      if (a.department) set.add(a.department);
    });
    return Array.from(set);
  }, [advances]);

  // Danh sách các kỳ tháng duy nhất để lọc
  const availableMonths = useMemo(() => {
    const set = new Set<string>();
    advances.forEach((a) => {
      if (a.month) set.add(a.month);
      else if (a.created_at) set.add(a.created_at.slice(0, 7));
    });
    const now = new Date();
    const curM = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    set.add(curM);
    return Array.from(set).sort().reverse();
  }, [advances]);

  // Handler đồng bộ thông minh giữa Tháng và Ngày
  const handleMonthChange = (val: string) => {
    setMonthFilter(val);
    if (dateFilter && val !== "all" && !dateFilter.startsWith(val)) {
      setDateFilter("");
    }
  };

  const handleDateChange = (val: string) => {
    setDateFilter(val);
    if (val) {
      const selectedMonth = val.slice(0, 7);
      if (availableMonths.includes(selectedMonth)) {
        setMonthFilter(selectedMonth);
      } else {
        setMonthFilter("all");
      }
    }
  };

  // Đếm số lượng đơn theo từng trạng thái để hiển thị badge trên các Tabs
  const tabCounts = useMemo(() => {
    const baseList = advances.filter((a) => {
      // Loại bỏ dữ liệu mẫu
      const empName = (a.employee_name || "").toLowerCase().trim();
      if (
        empName.includes("nguyễn văn a") ||
        empName.includes("trần thị b") ||
        empName.includes("lê văn c") ||
        empName.includes("nguyen van a") ||
        empName.includes("tran thi b") ||
        empName.includes("le van c")
      ) {
        return false;
      }
      if (!isElevated) {
        const isMine =
          a.employee_id === user?.id ||
          a.employee_code === user?.employee_code ||
          (user?.username && a.employee_code === user.username.toUpperCase());
        if (!isMine) return false;
      }
      if (isElevated && departmentFilter !== "all" && a.department !== departmentFilter) return false;
      if (monthFilter !== "all") {
        const itemMonth = a.month || (a.created_at ? a.created_at.slice(0, 7) : "");
        if (itemMonth !== monthFilter) return false;
      }
      if (dateFilter) {
        const itemDate = a.created_at ? a.created_at.slice(0, 10) : "";
        if (itemDate !== dateFilter) return false;
      }
      return true;
    });

    return {
      all: baseList.length,
      pending: baseList.filter((a) => a.status === "pending").length,
      approved: baseList.filter((a) => a.status === "approved").length,
      disbursed: baseList.filter((a) => a.status === "disbursed").length,
      rejected: baseList.filter((a) => a.status === "rejected").length,
    };
  }, [advances, isElevated, user, departmentFilter, monthFilter, dateFilter]);

  // Thống kê số liệu KPI (Đồng bộ thời gian thực với Nhân sự & Bảng chấm công)
  const kpiStats = useMemo(() => {
    let totalEligible = new Decimal(0);
    let totalApproved = new Decimal(0);
    let totalDisbursed = new Decimal(0);
    let pendingCount = 0;

    const targetList = isElevated ? advances : filteredAdvances;

    targetList.forEach((a) => {
      const amt = new Decimal(a.approved_amount ?? a.advance_amount ?? 0);
      const limit = new Decimal(a.max_advance_limit ?? 0);

      totalEligible = totalEligible.plus(limit);

      if (a.status === "pending") {
        pendingCount += 1;
      } else if (a.status === "approved") {
        totalApproved = totalApproved.plus(amt);
      } else if (a.status === "disbursed") {
        totalDisbursed = totalDisbursed.plus(amt);
        totalApproved = totalApproved.plus(amt);
      }
    });

    // Nhân sự đang thao tác (Nhân viên tự xem tài khoản mình, hoặc Admin đang chọn nhân sự trên form)
    const activeTargetEmp = !isElevated && user
      ? employees.find(
          (e) =>
            e.id === user.id ||
            (user.employee_code && e.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
            (user.username && e.username?.toLowerCase() === user.username.toLowerCase())
        )
      : employees.find((e) => e.id === selectedCreateEmpId) || employees[0];

    let myAccruedDays = 0;
    let myAccruedSalary = new Decimal(0);
    let myMaxLimit = new Decimal(0);
    let myAlreadyAdvanced = new Decimal(0);

    if (activeTargetEmp) {
      const days =
        attendanceMap.get(activeTargetEmp.id) ||
        (activeTargetEmp.employee_code ? attendanceMap.get(activeTargetEmp.employee_code) : 0) ||
        0;
      myAccruedDays = Math.round(days * 10) / 10;
      const baseSalary = new Decimal(activeTargetEmp.base_salary || activeTargetEmp.salary || 12000000);
      const standardDays = new Decimal(26); // Chuẩn hóa 26 ngày công theo Luật LĐ & Bảng lương ERP
      const accrued = new Decimal(myAccruedDays);
      myAccruedSalary = baseSalary.dividedBy(standardDays).times(accrued).round();
      myMaxLimit = myAccruedSalary.times(0.7).round(); // 70% trần an toàn EWA (ngăn ngừa rủi ro nợ khó đòi)

      // Tính tổng tiền đã tạm ứng trong tháng hiện tại của nhân sự này
      advances.forEach((a) => {
        const isMatchEmp =
          a.employee_id === activeTargetEmp.id ||
          (activeTargetEmp.employee_code && a.employee_code === activeTargetEmp.employee_code);
        const isCurrentMonth = a.month === currentMonthStr || (a.created_at && a.created_at.startsWith(currentMonthStr));
        if (isMatchEmp && isCurrentMonth && (a.status === "approved" || a.status === "disbursed" || a.status === "pending")) {
          myAlreadyAdvanced = myAlreadyAdvanced.plus(new Decimal(a.approved_amount ?? a.advance_amount ?? 0));
        }
      });
    }

    const rawDiff = myMaxLimit.minus(myAlreadyAdvanced);
    const myRemainingAdvance = rawDiff.greaterThanOrEqualTo(10000)
      ? rawDiff.floor()
      : new Decimal(0);

    return {
      totalEligible: totalEligible.toNumber(),
      totalApproved: totalApproved.toNumber(),
      totalDisbursed: totalDisbursed.toNumber(),
      pendingCount,
      activeTargetEmp,
      myAccruedDays,
      myAccruedSalary: myAccruedSalary.toNumber(),
      myMaxLimit: myMaxLimit.toNumber(),
      myAlreadyAdvanced: myAlreadyAdvanced.toNumber(),
      myRemainingAdvance: myRemainingAdvance.toNumber(),
    };
  }, [advances, filteredAdvances, isElevated, user, employees, attendanceMap, selectedCreateEmpId, currentMonthStr]);

  // Xử lý mở Modal Phê duyệt & Sửa đơn
  const handleOpenEditModal = (adv: SalaryAdvanceRequest) => {
    setEditingAdvance(adv);
    setEditAmount(adv.advance_amount || 0);
    setEditApprovedAmount(adv.approved_amount ?? adv.advance_amount ?? 0);
    setEditReason(adv.reason || "");
    setEditNotes(adv.notes || (adv.audit_logs && adv.audit_logs.length > 0 ? adv.audit_logs[adv.audit_logs.length - 1].note : "") || "");
    setEditRecoveryPeriod(adv.recovery_period || "current_month");
    setEditPayoutMethod(adv.payout_method || "bank_transfer");
    setEditFeeAmount(adv.fee_amount || 0);
    setEditFeePayer(adv.fee_payer || "company");
    setEditStatus(adv.status || "pending");
    setEditRejectionReason(adv.rejection_reason || "");
    setActionSuccessMessage(null);
    setActionErrorMessage(null);
  };

  // Tính số tiền thực nhận (Net Disbursed) theo Decimal.js trong Modal Edit
  const computedNetDisbursed = useMemo(() => {
    const approvedDec = new Decimal(editApprovedAmount || 0);
    const feeDec = new Decimal(editFeeAmount || 0);
    if (editFeePayer === "employee" && feeDec.greaterThan(0)) {
      return Decimal.max(0, approvedDec.minus(feeDec)).toNumber();
    }
    return approvedDec.toNumber();
  }, [editApprovedAmount, editFeeAmount, editFeePayer]);

  // Tính cảnh báo vượt hạn mức (Risk Badge)
  const isOverLimit = useMemo(() => {
    if (!editingAdvance) return false;
    const maxLimit = new Decimal(editingAdvance.max_advance_limit || 0);
    const approved = new Decimal(editApprovedAmount || 0);
    return approved.greaterThan(maxLimit);
  }, [editingAdvance, editApprovedAmount]);

  const overLimitAmount = useMemo(() => {
    if (!editingAdvance) return 0;
    const maxLimit = new Decimal(editingAdvance.max_advance_limit || 0);
    const approved = new Decimal(editApprovedAmount || 0);
    return Decimal.max(0, approved.minus(maxLimit)).toNumber();
  }, [editingAdvance, editApprovedAmount]);

  // Lưu cập nhật đơn tạm ứng (Admin / Kế toán)
  const handleSaveEdit = async () => {
    if (!editingAdvance) return;

    if (editAmount <= 0) {
      const msg = "Số tiền tạm ứng phải lớn hơn 0đ.";
      setActionErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    if (!isElevated && !editReason.trim()) {
      const msg = "Vui lòng nhập lý do tạm ứng.";
      setActionErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    if (!isElevated) {
      const maxLimit = new Decimal(editingAdvance.max_advance_limit || 0);
      const reqDec = new Decimal(editAmount || 0);
      if (maxLimit.greaterThan(0) && reqDec.greaterThan(maxLimit)) {
        const msg = `Số tiền tạm ứng (${formatVND(editAmount)}) vượt quá hạn mức cho phép (${formatVND(editingAdvance.max_advance_limit)}).`;
        setActionErrorMessage(msg);
        showToast("error", msg);
        return;
      }
    }

    if (isElevated && (editStatus === "approved" || editStatus === "disbursed") && editApprovedAmount <= 0) {
      const msg = "Số tiền duyệt phải lớn hơn 0đ khi trạng thái là Đã duyệt hoặc Đã giải ngân.";
      setActionErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    // Chặn cứng Admin / Kế toán duyệt vượt quá trần an toàn EWA (70% công tích lũy)
    if (isElevated && (editStatus === "approved" || editStatus === "disbursed")) {
      const maxLimit = new Decimal(editingAdvance.max_advance_limit || 0);
      const approvedDec = new Decimal(editApprovedAmount || 0);
      if (maxLimit.greaterThan(0) && approvedDec.greaterThan(maxLimit)) {
        const msg = `Không thể phê duyệt ${formatVND(editApprovedAmount)} vì vượt trần an toàn EWA (${formatVND(editingAdvance.max_advance_limit)} - tối đa 70% công tích lũy). Rủi ro nợ khó đòi nếu nhân viên nghỉ việc đột xuất!`;
        setActionErrorMessage(msg);
        showToast("error", msg);
        return;
      }
    }

    try {
      setSavingEdit(true);
      setActionErrorMessage(null);

      const payload = {
        action: "update",
        id: editingAdvance.id,
        amount: editAmount,
        advance_amount: editAmount,
        approved_amount: isElevated ? editApprovedAmount : editAmount,
        reason: editReason.trim() || editingAdvance.reason || "Tạm ứng lương",
        notes: isElevated ? editNotes.trim() : undefined,
        status: isElevated ? editStatus : undefined,
        rejection_reason: isElevated && editStatus === "rejected" ? editRejectionReason : undefined,
        recovery_period: editRecoveryPeriod,
        fee_amount: isElevated ? editFeeAmount : undefined,
        fee_payer: isElevated ? editFeePayer : undefined,
        payout_method: isElevated ? editPayoutMethod : undefined,
        reviewer: user?.full_name || user?.username || (isElevated ? "Quản trị viên" : "Nhân viên"),
        audit_note: isElevated
          ? `Cập nhật trạng thái sang ${editStatus.toUpperCase()} • Số tiền: ${formatVND(editAmount)} • Số tiền duyệt: ${formatVND(editApprovedAmount)}`
          : `Nhân viên điều chỉnh số tiền: ${formatVND(editAmount)} • Lý do: ${editReason.trim()}`,
      };

      // Thử gọi endpoint RESTful PATCH /api/payroll/advances/[id]
      let res = await fetch(`/api/tam-ung/${editingAdvance.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Chỉ fallback về /api/tam-ung khi route con không tồn tại (404/405)
      if (res.status === 404 || res.status === 405) {
        res = await fetch("/api/tam-ung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => null);
      if (res.ok && (data?.success || data?.advance)) {
        const msg = data?.message || "Cập nhật đơn tạm ứng thành công.";
        setActionSuccessMessage(msg);
        showToast("success", msg);
        setEditingAdvance(null);
        await fetchAdvancesAndData();
      } else {
        const errMsg = data?.message || "Có lỗi xảy ra khi lưu thay đổi.";
        setActionErrorMessage(errMsg);
        showToast("error", errMsg);
      }
    } catch (err: unknown) {
      const errMsg = (err instanceof Error ? err.message : String(err)) || "Lỗi kết nối máy chủ";
      setActionErrorMessage(errMsg);
      showToast("error", errMsg);
    } finally {
      setSavingEdit(false);
    }
  };

  // Hủy bỏ yêu cầu tạm ứng (Chuyển trạng thái sang rejected/Đã hủy)
  const handleCancelAdvance = async (adv: SalaryAdvanceRequest) => {
    try {
      setIsDeleting(true);
      setActionErrorMessage(null);
      let res = await fetch(`/api/tam-ung/${adv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          id: adv.id,
          status: "rejected",
          rejection_reason: isElevated ? "Quản lý / Kế toán hủy bỏ yêu cầu tạm ứng" : "Nhân viên tự hủy bỏ yêu cầu tạm ứng",
          audit_note: isElevated ? "Admin / Quản lý hủy bỏ yêu cầu tạm ứng" : "Nhân viên tự hủy bỏ yêu cầu tạm ứng",
        }),
      });

      if (res.status === 404 || res.status === 405) {
        res = await fetch("/api/tam-ung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "review",
            id: adv.id,
            status: "rejected",
            rejection_reason: isElevated ? "Quản lý / Kế toán hủy bỏ yêu cầu tạm ứng" : "Nhân viên tự hủy bỏ yêu cầu tạm ứng",
            audit_note: isElevated ? "Admin / Quản lý hủy bỏ yêu cầu tạm ứng" : "Nhân viên tự hủy bỏ yêu cầu tạm ứng",
          }),
        });
      }

      const data = await res.json().catch(() => null);
      if (res.ok && (data?.success || data?.advance)) {
        const msg = `Đã hủy bỏ yêu cầu tạm ứng của ${adv.employee_name} thành công.`;
        setActionSuccessMessage(msg);
        showToast("success", msg);
        setDeletingAdvance(null);
        if (editingAdvance?.id === adv.id) {
          setEditingAdvance(null);
        }
        await fetchAdvancesAndData();
      } else {
        const errMsg = data?.message || "Không thể hủy bỏ yêu cầu tạm ứng.";
        setActionErrorMessage(errMsg);
        showToast("error", errMsg);
      }
    } catch (err: unknown) {
      const errMsg = (err instanceof Error ? err.message : String(err)) || "Lỗi kết nối máy chủ";
      setActionErrorMessage(errMsg);
      showToast("error", errMsg);
    } finally {
      setIsDeleting(false);
    }
  };

  // Xóa đơn tạm ứng vĩnh viễn (Admin / Kế toán / Nhân viên tự xóa đơn pending/rejected)
  const handleConfirmDelete = async () => {
    if (!deletingAdvance) return;
    try {
      setIsDeleting(true);
      setActionErrorMessage(null);

      let res = await fetch(`/api/tam-ung/${deletingAdvance.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        res = await fetch("/api/tam-ung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete", id: deletingAdvance.id }),
        });
      }

      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        const msg = data.message || `Đã xóa đơn tạm ứng của ${deletingAdvance.employee_name}.`;
        setActionSuccessMessage(msg);
        showToast("success", msg);
        setDeletingAdvance(null);
        if (editingAdvance?.id === deletingAdvance.id) {
          setEditingAdvance(null);
        }
        await fetchAdvancesAndData();
      } else {
        const errMsg = data?.message || "Không thể xóa đơn tạm ứng.";
        setActionErrorMessage(errMsg);
        showToast("error", errMsg);
      }
    } catch (err: unknown) {
      const errMsg = (err instanceof Error ? err.message : String(err)) || "Lỗi kết nối máy chủ";
      setActionErrorMessage(errMsg);
      showToast("error", errMsg);
    } finally {
      setIsDeleting(false);
    }
  };

  // Tạo yêu cầu tạm ứng mới (Nhân viên hoặc Admin tạo)
  const handleCreateAdvance = async () => {
    if (createAmount <= 0) {
      setActionErrorMessage("Vui lòng nhập số tiền tạm ứng lớn hơn 0đ.");
      return;
    }

    // Chặn cứng: Kiểm tra ngày công tích lũy thực tế
    if (kpiStats.myAccruedDays <= 0) {
      setActionErrorMessage(
        "Nhân sự chưa có ngày công tích lũy nào được ghi nhận trong kỳ. Không thể tạm ứng theo chính sách EWA!"
      );
      return;
    }

    // Chặn cứng: Kiểm tra trần an toàn tối đa 70% công tích lũy
    if (createAmount > kpiStats.myRemainingAdvance) {
      setActionErrorMessage(
        `Số tiền yêu cầu (${formatVND(createAmount)}) vượt quá hạn mức an toàn còn lại (${formatVND(kpiStats.myRemainingAdvance)} - tối đa 70% lương công tích lũy). Vui lòng điều chỉnh số tiền để ngăn ngừa nợ khó đòi và thâm hụt quỹ lương.`
      );
      return;
    }

    const targetEmp = kpiStats.activeTargetEmp;
    const empId = isElevated && targetEmp ? targetEmp.id : user?.id;
    const empCode = isElevated && targetEmp ? (targetEmp.employee_code || "NV") : (user?.employee_code || "NV");
    const empName = isElevated && targetEmp ? targetEmp.full_name : (user?.full_name || user?.username || "Nhân viên");
    const empDept = isElevated && targetEmp ? (targetEmp.department || "Văn phòng") : (user?.department || "Văn phòng");
    const empBankInfo = getEffectiveEmployeeBank(targetEmp || (user as unknown as CompanyEmployee));

    try {
      setCreating(true);
      setActionErrorMessage(null);

      const res = await fetch("/api/tam-ung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          employee_id: empId,
          employee_code: empCode,
          employee_name: empName,
          department: empDept,
          advance_amount: createAmount,
          reason: createReason,
          recovery_period: createRecoveryPeriod,
          month: currentMonthStr,
          accrued_days: kpiStats.myAccruedDays,
          accrued_salary: kpiStats.myAccruedSalary,
          max_advance_limit: kpiStats.myMaxLimit,
          bank_name: empBankInfo.bankName,
          bank_account_number: empBankInfo.bankAccountNumber,
          bank_account_name: empBankInfo.bankAccountName,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setActionSuccessMessage(data.message || "Đã gửi yêu cầu tạm ứng thành công.");
        setIsCreateModalOpen(false);
        await fetchAdvancesAndData();
      } else {
        setActionErrorMessage(data.message || "Không thể gửi yêu cầu tạm ứng.");
      }
    } catch (err: unknown) {
      setActionErrorMessage((err instanceof Error ? err.message : String(err)) || "Lỗi kết nối máy chủ");
    } finally {
      setCreating(false);
    }
  };

  // Sao chép thông tin vào clipboard
  const handleCopyText = (text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopyFeedback(`Đã sao chép ${label}!`);
      setTimeout(() => setCopyFeedback(null), 2000);
    }
  };

  // Lấy thông tin tài khoản thụ hưởng đồng bộ thời gian thực từ Danh mục nhân viên
  const getEffectiveEmployeeBank = useCallback(
    (advOrEmp: SalaryAdvanceRequest | CompanyEmployee | null | undefined) => {
      if (!advOrEmp) {
        return {
          bankName: "Vietcombank (VCB)",
          bankAccountNumber: "0011001234567",
          bankAccountName: "NHAN VIEN",
          bankCode: "VCB",
        };
      }

      let emp: CompanyEmployee | undefined;
      const rawRec = advOrEmp as unknown as Record<string, unknown>;

      if ("full_name" in rawRec) {
        emp = advOrEmp as CompanyEmployee;
      } else {
        const adv = advOrEmp as SalaryAdvanceRequest;
        emp = employees.find(
          (e) =>
            e.id === adv.employee_id ||
            (e.employee_code &&
              adv.employee_code &&
              e.employee_code.trim().toUpperCase() === adv.employee_code.trim().toUpperCase())
        );
      }

      const empRec = emp as unknown as Record<string, unknown>;

      const bankName =
        emp?.bank_name ||
        emp?.bankName ||
        (empRec?.bank_name as string) ||
        (empRec?.bankName as string) ||
        (rawRec?.bank_name as string) ||
        "Vietcombank (VCB)";

      const bankAccountNumber =
        emp?.bank_account_number ||
        emp?.bankAccountNumber ||
        (empRec?.bank_account_number as string) ||
        (empRec?.bankAccountNumber as string) ||
        (rawRec?.bank_account_number as string) ||
        "0011001234567";

      const bankAccountName =
        emp?.bank_account_name ||
        emp?.bankAccountName ||
        (empRec?.bank_account_name as string) ||
        (empRec?.bankAccountName as string) ||
        (rawRec?.bank_account_name as string) ||
        emp?.full_name?.toUpperCase() ||
        (rawRec?.employee_name as string)?.toUpperCase() ||
        "NHAN VIEN";

      return {
        bankName,
        bankAccountNumber,
        bankAccountName,
        bankCode: resolveVietQrBankCode(bankName),
      };
    },
    [employees]
  );

  // Tạo URL VietQR chuẩn NAPAS 247 đồng bộ với tài khoản ngân hàng nhân viên
  const generateVietQrUrl = (adv: SalaryAdvanceRequest) => {
    const { bankCode, bankAccountNumber, bankAccountName } = getEffectiveEmployeeBank(adv);
    const amt = adv.net_disbursed_amount || adv.approved_amount || adv.advance_amount || 0;
    const memo = `TAMUNG_${adv.employee_code}_T${adv.month.replace("-", "")}`;
    const name = encodeURIComponent(bankAccountName || adv.employee_name || "NHAN VIEN");
    return `https://img.vietqr.io/image/${bankCode}-${bankAccountNumber}-compact2.png?amount=${amt}&addInfo=${memo}&accountName=${name}`;
  };

  // Xác nhận giải ngân thành công (Disbursed / Paid) qua VietQR
  const handleConfirmDisbursement = async (adv: SalaryAdvanceRequest) => {
    if (!isElevated) return;
    try {
      setIsDisbursing(true);
      const amt = adv.approved_amount || adv.advance_amount || 0;
      const payload = {
        action: "update",
        id: adv.id,
        status: "disbursed",
        payout_method: "bank_transfer",
        reviewer: user?.full_name || user?.username || "Quản trị viên",
        audit_note: `Admin giải ngân thành công qua VietQR 24/7 số tiền ${formatVND(amt)}`,
      };

      let res = await fetch(`/api/tam-ung/${adv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        res = await fetch("/api/tam-ung", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      const data = await res.json().catch(() => null);
      if (res.ok && (data?.success || data?.advance)) {
        const msg = `Đã xác nhận giải ngân thành công ${formatVND(amt)} cho ${adv.employee_name}!`;
        setActionSuccessMessage(msg);
        showToast("success", msg);
        setQrModalAdvance(null);
        await fetchAdvancesAndData();
      } else {
        const errMsg = data?.message || "Có lỗi xảy ra khi xác nhận giải ngân.";
        setActionErrorMessage(errMsg);
        showToast("error", errMsg);
      }
    } catch (err: unknown) {
      const errMsg = (err instanceof Error ? err.message : String(err)) || "Lỗi kết nối máy chủ";
      setActionErrorMessage(errMsg);
      showToast("error", errMsg);
    } finally {
      setIsDisbursing(false);
    }
  };

  return (
    <div className="w-full mx-auto px-1 sm:px-2 md:px-3 py-2 space-y-5 min-h-[calc(100vh-140px)] flex flex-col">
      {/* 1. HEADER SECTION (TIÊU ĐỀ & NÚT THAO TÁC CỐT LÕI) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-2xl border border-slate-200 dark:border-slate-700">
              <Wallet size={24} weight="duotone" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>{isElevated ? "Quản Lý Tạm Ứng Tiền Lương (EWA 24/7)" : "Tạm Ứng Tiền Lương (EWA 24/7)"}</span>
                <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {isElevated ? "Quản Trị Doanh Nghiệp" : "Cá Nhân Nhân Viên"}
                </span>
              </h1>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            disabled={!isElevated && kpiStats.myRemainingAdvance <= 0}
            onClick={() => {
              if (!isElevated && kpiStats.myRemainingAdvance <= 0) return;
              setIsCreateModalOpen(true);
              setActionSuccessMessage(null);
              setActionErrorMessage(null);
            }}
            title={
              !isElevated && kpiStats.myRemainingAdvance <= 0
                ? "Bạn đã sử dụng hết hạn mức tạm ứng khả dụng trong kỳ này. Hạn mức sẽ tự động tăng khi bạn tích lũy thêm ngày công."
                : isElevated
                ? "Tạo phiếu tạm ứng mới cho nhân viên"
                : "Tạo yêu cầu tạm ứng lương mới"
            }
            className={
              !isElevated && kpiStats.myRemainingAdvance <= 0
                ? "flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-semibold cursor-not-allowed border border-slate-200 dark:border-slate-700"
                : "flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold shadow-xs transition-all cursor-pointer border border-slate-900 dark:border-white"
            }
          >
            <Plus size={16} weight="bold" />
            <span>{isElevated ? "Tạo phiếu tạm ứng mới" : "Yêu cầu tạm ứng lương"}</span>
          </button>
        </div>
      </div>

      {/* THÔNG BÁO PHẢN HỒI HÀNH ĐỘNG */}
      {actionSuccessMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle size={16} weight="fill" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold">{actionSuccessMessage}</span>
          </div>
          <button onClick={() => setActionSuccessMessage(null)} className="p-1 hover:text-emerald-600 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {actionErrorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{actionErrorMessage}</span>
          </div>
          <button onClick={() => setActionErrorMessage(null)} className="p-1 hover:text-rose-600 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* 2. KHỐI THẺ KPI CHỈ SỐ (KPI GUARDRAIL SUMMARY) */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {isElevated ? (
          <>
            {/* KPI ADMIN 1: Tổng hạn mức an toàn */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Tổng trần hạn mức EWA
                </span>
                <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700">
                  <ShieldCheck size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatVND(kpiStats.totalEligible)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">70% Lương ngày công tích lũy toàn công ty</p>
              </div>
            </div>

            {/* KPI ADMIN 2: Đã duyệt & Giải ngân */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Tổng tiền đã duyệt
                </span>
                <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700">
                  <Receipt size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatVND(kpiStats.totalApproved)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Khấu trừ bảng lương (Chiếm{" "}
                  {(() => {
                    const ratio = kpiStats.totalEligible > 0
                      ? Math.round((kpiStats.totalApproved / kpiStats.totalEligible) * 100)
                      : 0;
                    return (
                      <>
                        <strong className={ratio >= 70 ? "text-amber-700 dark:text-amber-400 font-bold" : "text-slate-700 dark:text-slate-300 font-semibold"}>
                          {ratio}%
                        </strong>{" "}
                        trần quỹ
                        {ratio >= 70 && (
                          <span className="ml-1 text-[9px] px-1.5 py-0.2 rounded bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold inline-flex items-center gap-0.5">
                            <AlertTriangle size={10} weight="fill" className="text-amber-500" />
                            <span>Áp lực cao</span>
                          </span>
                        )}
                      </>
                    );
                  })()}
                  )
                </p>
              </div>
            </div>

            {/* KPI ADMIN 3: Đã giải ngân chuyển khoản */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Đã giải ngân (Paid)
                </span>
                <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700">
                  <Bank size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatVND(kpiStats.totalDisbursed)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Đã chuyển khoản VietQR thành công</p>
              </div>
            </div>

            {/* KPI ADMIN 4: Đơn chờ duyệt */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Đơn chờ phê duyệt
                </span>
                <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700">
                  <Clock size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white tabular-nums flex items-baseline gap-2">
                  <span className={kpiStats.pendingCount > 0 ? "text-amber-700 dark:text-amber-400" : "text-slate-900 dark:text-white"}>
                    {kpiStats.pendingCount}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">yêu cầu</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Cần Kế toán / Admin đối soát</p>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* KPI NHÂN VIÊN 1: Lương tích lũy */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                    Lương công tích lũy
                  </span>
                  <Link
                    href="/cham-cong"
                    className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-semibold hover:underline cursor-pointer py-0.5 px-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title="Chuyển sang phân hệ Chấm công để xem chi tiết ngày công"
                  >
                    <CalendarCheck size={13} weight="bold" />
                    <span>Xem bảng công</span>
                  </Link>
                </div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
                  {formatVND(kpiStats.myAccruedSalary)}
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-2">
                Đã tích lũy: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{kpiStats.myAccruedDays} ngày công</strong>
              </p>
            </div>

            {/* KPI NHÂN VIÊN 2: Hạn mức tối đa 70% */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Hạn mức EWA an toàn (70%)
              </span>
              <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
                {formatVND(kpiStats.myMaxLimit)}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Chống thâm hụt lương cuối tháng</p>
            </div>

            {/* KPI NHÂN VIÊN 3: Đã tạm ứng trong tháng */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Đã tạm ứng trong kỳ
              </span>
              <div className="text-xl sm:text-2xl font-bold font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
                {formatVND(kpiStats.myAlreadyAdvanced)}
              </div>
              {kpiStats.myAlreadyAdvanced > kpiStats.myMaxLimit && kpiStats.myMaxLimit > 0 ? (
                <p className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold mt-0.5 flex items-center gap-1">
                  <AlertTriangle size={12} weight="fill" className="shrink-0 text-amber-500" />
                  <span>Vượt trần an toàn ({formatVND(kpiStats.myMaxLimit)})</span>
                </p>
              ) : (
                <p className="text-[10px] text-slate-400 mt-0.5">Đã giải ngân hoặc đang chờ duyệt</p>
              )}
            </div>

            {/* KPI NHÂN VIÊN 4: Còn có thể ứng ngay - Enterprise Dark Hero Card */}
            {kpiStats.myRemainingAdvance >= 50000 ? (
              <div className="p-4 rounded-3xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 border border-slate-900 dark:border-white shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-300 dark:text-slate-600 uppercase tracking-wider block">
                      Có thể tạm ứng ngay
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCreateModalOpen(true);
                        setActionSuccessMessage(null);
                        setActionErrorMessage(null);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white text-slate-900 hover:bg-slate-100 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800 text-xs font-semibold shadow-2xs active:scale-95 transition-all cursor-pointer"
                      title="Nộp đơn tạm ứng khoản tiền này ngay"
                    >
                      <Plus size={13} weight="bold" />
                      <span>Ứng ngay</span>
                    </button>
                  </div>
                  <div className="text-xl sm:text-2xl font-bold font-mono mt-2 tabular-nums text-white dark:text-slate-900">
                    {formatVND(kpiStats.myRemainingAdvance)}
                  </div>
                </div>
                <p className="text-[10px] text-slate-300 dark:text-slate-600 mt-2">Giải ngân VietQR tự động 24/7</p>
              </div>
            ) : (
              <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Có thể tạm ứng ngay
                </span>
                <div className="text-xl sm:text-2xl font-bold font-mono text-slate-400 dark:text-slate-500 mt-2 tabular-nums">
                  {formatVND(0)}
                </div>
                <p className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold mt-0.5 flex items-center gap-1">
                  <AlertTriangle size={12} weight="fill" className="shrink-0 text-amber-500" />
                  <span>Đã hết hạn mức ứng kỳ này • Phục hồi khi có thêm công</span>
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* 3. BỘ LỌC TÌM KIẾM & PHÒNG BAN */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs">
        {/* TABS TRẠNG THÁI */}
        <div className="flex items-center gap-1 flex-wrap">
          {[
            { id: "all", label: "Tất cả", count: tabCounts.all },
            { id: "pending", label: "Chờ duyệt", count: tabCounts.pending, isPending: true },
            { id: "approved", label: "Đã duyệt", count: tabCounts.approved },
            { id: "disbursed", label: "Đã giải ngân", count: tabCounts.disbursed },
            { id: "rejected", label: "Từ chối", count: tabCounts.rejected },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === "number" && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    tab.isPending && tab.count > 0
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                      : statusFilter === tab.id
                      ? "bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* BỘ LỌC TÌM KIẾM, PHÒNG BAN & NGÀY THÁNG */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Ô TÌM KIẾM THEO TÊN / MÃ NV / MÃ ĐƠN */}
          <div className="relative flex-1 sm:flex-initial min-w-[180px]">
            <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên, mã NV, mã đơn..."
              aria-label="Tìm kiếm đơn tạm ứng"
              className="w-full sm:w-48 pl-7 pr-6 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-rose-500 text-xs font-bold leading-none cursor-pointer"
                title="Xóa từ khóa tìm kiếm"
              >
                ✕
              </button>
            )}
          </div>
          {/* LỌC THEO PHÒNG BAN (DÀNH CHO QUẢN TRỊ) */}
          {isElevated && departments.length > 0 && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer shadow-2xs"
              title="Lọc theo phòng ban"
            >
              <option value="all">Tất cả phòng ban</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          {/* LỌC THEO KỲ THÁNG */}
          <select
            value={monthFilter}
            onChange={(e) => handleMonthChange(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer shadow-2xs"
            title="Lọc theo kỳ lương tháng"
          >
            <option value="all">Tất cả các tháng</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                Tháng {m.split("-")[1]}/{m.split("-")[0]}
              </option>
            ))}
          </select>

          {/* LỌC THEO NGÀY CỤ THỂ (Ẩn trên mobile để tối ưu không gian) */}
          <div className="relative items-center hidden sm:flex">
            <CalendarCheck size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => handleDateChange(e.target.value)}
              className="pl-7 pr-7 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-1 focus:ring-slate-400/30 focus:border-slate-500 cursor-pointer shadow-2xs"
              title="Lọc theo ngày tạo đơn"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter("")}
                className="absolute right-2 text-slate-400 hover:text-rose-500 text-xs font-bold p-0.5 cursor-pointer leading-none"
                title="Xóa lọc theo ngày"
              >
                ✕
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 4. BẢNG DANH SÁCH YÊU CẦU TẠM ỨNG LƯƠNG */}
      <div className="w-full min-w-0 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden min-h-[220px]">
        {/* VIEW 1: TRÊN MÁY TÍNH (Bảng Table đa cột) */}
        <div className="hidden md:block w-full overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-[920px] text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-800/90 text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                <th className="py-3 px-4">Mã Đơn / GD</th>
                <th className="py-3 px-4">{isElevated ? "Nhân Viên" : "Mục Đích / Lý Do Ứng"}</th>
                <th className="py-3 px-4">Công Tích Lũy &amp; Hạn Mức</th>
                <th className="py-3 px-4">Số Tiền Yêu Cầu / Duyệt</th>
                <th className="py-3 px-4">Kỳ Khấu Trừ &amp; Phí</th>
                <th className="py-3 px-4">Tài Khoản Thụ Hưởng</th>
                <th className="py-3 px-4 text-center">Trạng Thái</th>
                <th className="py-3 px-4 text-right">Thao Tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-sans">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <RefreshCw size={24} className="animate-spin mx-auto text-slate-500 mb-2" />
                    <span>Đang nạp danh sách tạm ứng EWA...</span>
                  </td>
                </tr>
              ) : filteredAdvances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Wallet size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="font-semibold text-slate-600 dark:text-slate-300">Không có yêu cầu tạm ứng nào</p>
                    <p className="text-[11px] mt-0.5">
                      {statusFilter !== "all" || (isElevated && departmentFilter !== "all") || monthFilter !== "all" || Boolean(dateFilter)
                        ? "Thử chuyển sang tab trạng thái hoặc điều chỉnh lại bộ lọc ngày tháng."
                        : "Bấm nút bên dưới để tạo yêu cầu tạm ứng mới."}
                    </p>
                    <button
                      type="button"
                      disabled={!isElevated && kpiStats.myRemainingAdvance <= 0}
                      onClick={() => {
                        if (!isElevated && kpiStats.myRemainingAdvance <= 0) return;
                        setIsCreateModalOpen(true);
                      }}
                      title={
                        !isElevated && kpiStats.myRemainingAdvance <= 0
                          ? "Bạn đã sử dụng hết hạn mức tạm ứng khả dụng trong kỳ này. Hạn mức sẽ tự động tăng khi bạn tích lũy thêm ngày công."
                          : isElevated
                          ? "Tạo phiếu tạm ứng mới cho nhân viên"
                          : "Tạo yêu cầu tạm ứng lương mới"
                      }
                      className={
                        !isElevated && kpiStats.myRemainingAdvance <= 0
                          ? "mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-semibold text-xs cursor-not-allowed border border-slate-200 dark:border-slate-700"
                          : "mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs transition-all shadow-xs cursor-pointer border border-slate-900 dark:border-white"
                      }
                    >
                      <Plus size={14} weight="bold" />
                      <span>{isElevated ? "Tạo phiếu tạm ứng mới" : "Nộp đơn tạm ứng lương ngay"}</span>
                    </button>
                  </td>
                </tr>
              ) : (
                filteredAdvances.map((adv) => {
                  const isPending = adv.status === "pending";
                  const isApproved = adv.status === "approved";
                  const isDisbursed = adv.status === "disbursed";
                  const isRejected = adv.status === "rejected";

                  return (
                    <tr
                      key={adv.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Mã đơn & Ngày gửi */}
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-slate-900 dark:text-white block tabular-nums">
                          {formatAdvanceTxnCode(adv)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(adv.created_at).toLocaleDateString("vi-VN")} {new Date(adv.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </td>

                      {/* Thông tin nhân viên (Admin) hoặc Mục đích ứng (Nhân viên) */}
                      <td className="py-3.5 px-4">
                        {isElevated ? (
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs shrink-0 border border-slate-200/80 dark:border-slate-700">
                              {adv.employee_name.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-900 dark:text-white block truncate">
                                {adv.employee_name}
                              </span>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate font-mono">
                                {adv.employee_code} • {adv.department}
                              </span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 italic block truncate mt-0.5" title={adv.reason}>
                                Mục đích: {adv.reason}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="min-w-0 max-w-[240px]">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block truncate text-xs" title={adv.reason}>
                              {adv.reason || "Chi phí sinh hoạt phát sinh"}
                            </span>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 block truncate mt-0.5">
                              Kỳ lương Tháng {adv.month.slice(5)}/{adv.month.slice(0, 4)}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Công tích lũy & Hạn mức */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                          Công: <strong className="text-slate-900 dark:text-white font-mono">{adv.accrued_days} ngày</strong>
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Trần EWA: {formatVND(adv.max_advance_limit)}
                        </span>
                      </td>

                      {/* Số tiền yêu cầu & Số tiền duyệt */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono">
                          <span className="font-bold text-sm text-slate-900 dark:text-white block tabular-nums">
                            {formatVND(adv.approved_amount ?? adv.advance_amount)}
                          </span>
                          {adv.approved_amount !== undefined &&
                          adv.approved_amount !== null &&
                          adv.approved_amount !== adv.advance_amount ? (
                            <span className="text-[10px] text-slate-400 line-through block" title="Số tiền đề xuất ban đầu">
                              Yêu cầu: {formatVND(adv.advance_amount)}
                            </span>
                          ) : null}
                          {adv.max_advance_limit > 0 ? (
                            (adv.approved_amount ?? adv.advance_amount) > adv.max_advance_limit ? (
                              <span
                                className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-1.5 py-0.5 rounded-sm mt-0.5"
                                title="Cảnh báo: Khoản tạm ứng vượt trần 70% công tích lũy, có nguy cơ nợ khó đòi!"
                              >
                                <AlertTriangle size={10} weight="fill" className="shrink-0 text-rose-500" />
                                <span>Vượt trần 70%</span>
                              </span>
                            ) : (adv.approved_amount ?? adv.advance_amount) === adv.max_advance_limit ? (
                              <span
                                className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded-sm mt-0.5"
                                title="Khoản tạm ứng đã chạm trần tối đa 70% của ngày công tích lũy"
                              >
                                <Clock size={10} weight="bold" className="shrink-0 text-amber-500" />
                                <span>Chạm trần (70%)</span>
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded-sm mt-0.5"
                              >
                                <CheckCircle size={10} weight="fill" className="shrink-0 text-slate-500 dark:text-slate-400" />
                                <span>An toàn (&le; 70%)</span>
                              </span>
                            )
                          ) : null}
                        </div>
                      </td>

                      {/* Kỳ khấu trừ & Phí */}
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mb-0.5 border border-slate-200/80 dark:border-slate-700">
                          {adv.recovery_period === "two_months" ? "Chia 2 kỳ liên tiếp" : `Trừ Tháng ${adv.month.slice(5)}/${adv.month.slice(0, 4)}`}
                        </span>
                        <span className="block text-[10px] text-slate-400 font-mono">
                          Phí: {adv.fee_amount ? `${formatVND(adv.fee_amount)} (${adv.fee_payer === "employee" ? "Trừ NV" : "Cty chịu"})` : "Miễn phí"}
                        </span>
                      </td>

                      {/* Tài khoản thụ hưởng (Đồng bộ thời gian thực với Tài khoản nhân viên) */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                          {getEffectiveEmployeeBank(adv).bankName}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 text-[11px] block">
                          {getEffectiveEmployeeBank(adv).bankAccountNumber}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase block truncate">
                          {getEffectiveEmployeeBank(adv).bankAccountName || adv.bank_account_name || adv.employee_name}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border ${
                            isPending
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              : isApproved
                              ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                              : isDisbursed
                              ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 font-bold"
                              : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                          }`}
                        >
                          {isPending && <Clock size={11} weight="bold" className="text-amber-600" />}
                          {isApproved && <Check size={11} weight="bold" className="text-slate-600 dark:text-slate-300" />}
                          {isDisbursed && <CheckCircle size={11} weight="fill" className="text-slate-600 dark:text-slate-300" />}
                          {isRejected && <X size={11} weight="bold" className="text-rose-600" />}
                          <span>
                            {isPending
                              ? "Chờ duyệt"
                              : isApproved
                              ? "Đã duyệt"
                              : isDisbursed
                              ? "Đã giải ngân"
                              : "Từ chối"}
                          </span>
                        </span>
                      </td>

                      {/* Nút thao tác theo ngữ cảnh trạng thái */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                          {/* TRƯỜNG HỢP 1: ĐÃ DUYỆT (Hành động cốt lõi là Chi trả VietQR) */}
                          {isApproved && isElevated ? (
                            <>
                              {/* NÚT HÀNH ĐỘNG ƯU TIÊN SỐ 1: CHI TRẢ VIETQR NỔI BẬT */}
                              <button
                                type="button"
                                onClick={() => setQrModalAdvance(adv)}
                                title="Bắn tiền / Chi trả VietQR 3 giây cho nhân viên"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs shadow-xs transition-all cursor-pointer min-h-[34px] shrink-0 border border-slate-900 dark:border-white"
                              >
                                <QrCode size={15} weight="bold" />
                                <span>Chi trả VietQR</span>
                              </button>

                              {/* Nút Xem chi tiết phụ */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title="Xem chi tiết đơn tạm ứng"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <Eye size={15} weight="bold" />
                              </button>
                            </>
                          ) : isPending ? (
                            /* TRƯỜNG HỢP 2: CHỜ DUYỆT (Admin cần xem xét và duyệt đơn) */
                            <>
                              <button
                                type="button"
                                onClick={() => setQrModalAdvance(adv)}
                                title="Xem trước mã VietQR chuyển khoản"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <QrCode size={16} weight="bold" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title={isElevated ? "Phê duyệt đơn tạm ứng" : "Chỉnh sửa đơn tạm ứng"}
                                className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs transition-all shadow-xs flex items-center gap-1.5 cursor-pointer min-h-[34px] border border-slate-900 dark:border-white"
                              >
                                {isElevated ? <CheckCircle size={15} weight="bold" /> : <PencilSimple size={14} weight="bold" />}
                                <span>{isElevated ? "Duyệt đơn" : "Sửa"}</span>
                              </button>
                            </>
                          ) : isDisbursed ? (
                            /* TRƯỜNG HỢP 3: ĐÃ GIẢI NGÂN (Xem lại QR / Chi tiết) */
                            <>
                              <button
                                type="button"
                                onClick={() => setQrModalAdvance(adv)}
                                title="Xem lại mã VietQR / Hóa đơn đã giải ngân"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-750 transition-all cursor-pointer min-h-[34px] shadow-2xs"
                              >
                                <QrCode size={14} weight="bold" />
                                <span>Xem QR</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title="Xem chi tiết đơn tạm ứng"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <Eye size={15} weight="bold" />
                              </button>
                            </>
                          ) : (
                            /* TRƯỜNG HỢP 4: TỪ CHỐI HOẶC KHÁC */
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(adv)}
                              title="Xem chi tiết đơn tạm ứng"
                              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer min-h-[34px] shadow-2xs"
                            >
                              <Eye size={14} weight="bold" />
                              <span>Chi tiết</span>
                            </button>
                          )}

                          {/* Nút Hủy / Xóa đơn tạm ứng có phân quyền kiểm soát */}
                          {adv.status === "pending" && isElevated ? (
                            <button
                              type="button"
                              onClick={() => {
                                handleOpenEditModal(adv);
                                setEditStatus("rejected");
                              }}
                              title="Từ chối yêu cầu tạm ứng này (Lưu vết kiểm toán)"
                              className="px-2 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 min-h-[34px]"
                            >
                              <X size={14} weight="bold" />
                              <span>Từ chối</span>
                            </button>
                          ) : (
                            (adv.status === "rejected" || (!isElevated && adv.status === "pending")) && (
                              <button
                                type="button"
                                onClick={() => setDeletingAdvance(adv)}
                                title="Xóa bỏ yêu cầu tạm ứng này"
                                className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 hover:text-rose-800 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <Trash size={15} weight="bold" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* VIEW 2: TRÊN DI ĐỘNG (Thẻ Đơn Tạm Ứng EWA thông minh - Không cuộn ngang) */}
        <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800 p-3 space-y-3">
          {loading ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw size={24} className="animate-spin mx-auto text-slate-500 mb-2" />
              <span>Đang nạp danh sách tạm ứng EWA...</span>
            </div>
          ) : filteredAdvances.length === 0 ? (
            <div className="py-10 px-4 text-center text-slate-400">
              <Wallet size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
              <p className="font-semibold text-slate-600 dark:text-slate-300">Không có yêu cầu tạm ứng nào</p>
              <p className="text-[11px] mt-0.5 text-slate-400">
                {statusFilter !== "all" || (isElevated && departmentFilter !== "all") || monthFilter !== "all" || Boolean(dateFilter)
                  ? "Thử chuyển sang tab trạng thái hoặc điều chỉnh lại bộ lọc tháng."
                  : "Bấm nút bên dưới để tạo yêu cầu tạm ứng mới."}
              </p>
              <button
                type="button"
                disabled={!isElevated && kpiStats.myRemainingAdvance <= 0}
                onClick={() => {
                  if (!isElevated && kpiStats.myRemainingAdvance <= 0) return;
                  setIsCreateModalOpen(true);
                }}
                className={
                  !isElevated && kpiStats.myRemainingAdvance <= 0
                    ? "mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 font-semibold text-xs cursor-not-allowed border border-slate-200 dark:border-slate-700"
                    : "mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs transition-all shadow-xs cursor-pointer border border-slate-900 dark:border-white"
                }
              >
                <Plus size={14} weight="bold" />
                <span>Nộp đơn tạm ứng lương ngay</span>
              </button>
            </div>
          ) : (
            filteredAdvances.map((adv) => {
              const isPending = adv.status === "pending";
              const isApproved = adv.status === "approved";
              const isDisbursed = adv.status === "disbursed";
              const isRejected = adv.status === "rejected";
              const bank = getEffectiveEmployeeBank(adv);
              const approvedAmt = adv.approved_amount ?? adv.advance_amount;
              const isOverLimit = adv.max_advance_limit > 0 && approvedAmt > adv.max_advance_limit;

              return (
                <div
                  key={adv.id}
                  onClick={() => handleOpenEditModal(adv)}
                  className="p-3.5 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 shadow-2xs space-y-2.5 active:scale-[0.99] transition-all cursor-pointer"
                >
                  {/* Header thẻ: Ngày tạo + Trạng thái */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate tabular-nums">
                        {formatAdvanceTxnCode(adv)}
                      </span>
                      <span className="text-[10px] text-slate-400 font-medium shrink-0">
                        {new Date(adv.created_at).toLocaleDateString("vi-VN")} {new Date(adv.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold tracking-wide border shrink-0 ${
                        isPending
                          ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                          : isApproved
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                          : isDisbursed
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 font-bold"
                          : "bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                      }`}
                    >
                      {isPending && <Clock size={11} weight="bold" className="text-amber-600" />}
                      {isApproved && <Check size={11} weight="bold" className="text-slate-600 dark:text-slate-300" />}
                      {isDisbursed && <CheckCircle size={11} weight="fill" className="text-slate-600 dark:text-slate-300" />}
                      {isRejected && <X size={11} weight="bold" className="text-rose-600" />}
                      <span>
                        {isPending
                          ? "Chờ duyệt"
                          : isApproved
                          ? "Đã duyệt"
                          : isDisbursed
                          ? "Đã giải ngân"
                          : "Từ chối"}
                      </span>
                    </span>
                  </div>

                  {/* Số tiền duyệt & Hạn mức */}
                  <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                    <div>
                      <span className="text-[10px] text-slate-400 font-medium uppercase tracking-wider block">
                        Số tiền tạm ứng:
                      </span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-bold font-mono text-slate-900 dark:text-white tabular-nums">
                          {formatVND(approvedAmt)}
                        </span>
                        {adv.approved_amount !== undefined &&
                          adv.approved_amount !== null &&
                          adv.approved_amount !== adv.advance_amount && (
                            <span className="text-[11px] text-slate-400 line-through font-mono">
                              {formatVND(adv.advance_amount)}
                            </span>
                          )}
                      </div>
                    </div>

                    <div className="text-right">
                      {isOverLimit ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2 py-0.5 rounded-lg">
                          <AlertTriangle size={11} weight="fill" className="text-rose-500" />
                          <span>Vượt trần 70%</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-lg">
                          <CheckCircle size={11} weight="fill" className="text-slate-500 dark:text-slate-400" />
                          <span>An toàn</span>
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 block font-mono mt-0.5">
                        Công: <strong className="text-slate-700 dark:text-slate-300 font-semibold">{adv.accrued_days} ngày</strong> (Trần: {formatVND(adv.max_advance_limit)})
                      </span>
                    </div>
                  </div>

                  {/* Mục đích & Tài khoản nhận */}
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 text-xs space-y-1.5 border border-slate-100 dark:border-slate-800">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] shrink-0">Lý do:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200 text-right truncate">
                        {adv.reason || "Chi phí sinh hoạt phát sinh"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/50 dark:border-slate-800/50">
                      <span className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1 shrink-0">
                        <Bank size={13} className="text-slate-500 dark:text-slate-400" />
                        <span>Nhận về:</span>
                      </span>
                      <span className="font-mono text-slate-800 dark:text-slate-200 font-bold truncate text-[11px]">
                        {bank.bankName} • {bank.bankAccountNumber}
                      </span>
                    </div>
                  </div>

                  {/* Chân thẻ: Kỳ khấu trừ, phí & Nút thao tác */}
                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {adv.recovery_period === "two_months" ? "Chia 2 kỳ liên tiếp" : `Trừ lương T${adv.month.slice(5)}/${adv.month.slice(0, 4)}`} • {adv.fee_amount ? `${formatVND(adv.fee_amount)}` : "Miễn phí"}
                    </span>
                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                      <span>Xem chi tiết</span>
                      <CaretRight size={12} weight="bold" />
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Thanh ghi chú chân bảng chuẩn nghiệp vụ đối soát */}
        <div className="py-2.5 px-4 bg-slate-50/70 dark:bg-slate-800/40 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck size={14} weight="bold" className="text-slate-500 dark:text-slate-400 shrink-0" />
            <span>Khoản tạm ứng EWA được tự động đối soát và khấu trừ vào kỳ lương Tháng {currentMonthStr.slice(5)}/{currentMonthStr.slice(0, 4)}.</span>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Hệ thống Quản trị &amp; Đối soát TAS-ERP</span>
        </div>
      </div>


      {/* ========================================================================= */}
      {/* 5. MODAL "PHÊ DUYỆT & CHỈNH SỬA ĐƠN TẠM ỨNG" (ĐÚNG NHƯ WIREFRAME USER GỬI) */}
      {/* ========================================================================= */}
      {editingAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* MODAL HEADER */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center border border-slate-200 dark:border-slate-700">
                  <Wallet size={22} weight="bold" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    {isElevated
                      ? `Phê duyệt & Chỉnh sửa Đơn Tạm Ứng – ${editingAdvance.employee_code}`
                      : editingAdvance.status === "pending"
                      ? `Chỉnh sửa Đơn Tạm Ứng Lương – ${formatAdvanceTxnCode(editingAdvance)}`
                      : `Chi tiết Đơn Tạm Ứng Lương – ${formatAdvanceTxnCode(editingAdvance)}`}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {editingAdvance.employee_name} • {editingAdvance.department} • Kỳ lương {editingAdvance.month}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingAdvance(null)}
                className="p-2 sm:p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer min-w-[36px] min-h-[36px] flex items-center justify-center"
                title="Đóng modal"
              >
                <X size={20} />
              </button>
            </div>

            {/* MODAL BODY (CUỘN ĐƯỢC) */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* KHỐI 1: KIỂM SOÁT HẠN MỨC */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70">
                <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-700 gap-2 sm:gap-0 text-slate-800 dark:text-slate-200 font-semibold">
                  <div className="flex items-center justify-center sm:justify-start gap-1.5 sm:pr-4">
                    <CalendarCheck size={16} className="text-slate-600 dark:text-slate-400 shrink-0" />
                    <span>Công tích lũy: <strong>{editingAdvance.accrued_days} ngày</strong></span>
                  </div>
                  <div className="flex items-center justify-center sm:justify-end gap-1.5 sm:pl-4 pt-1 sm:pt-0">
                    <ShieldCheck size={16} className="text-slate-600 dark:text-slate-400 shrink-0" />
                    <span>Hạn mức khả dụng: <strong className="font-mono font-bold text-slate-900 dark:text-white">{formatVND(editingAdvance.max_advance_limit)}</strong></span>
                  </div>
                </div>
              </div>

              {/* KHỐI 2: CHI TIẾT SỐ TIỀN & LÝ DO */}
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  {/* Số tiền yêu cầu */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Số tiền yêu cầu:
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        value={editAmount === 0 ? "0" : formatDotNumber(editAmount)}
                        onChange={(e) => setEditAmount(parseDotNumber(e.target.value))}
                        className="w-full py-2 px-3 pr-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-sm text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                        đ
                      </span>
                    </div>
                  </div>

                  {/* Số tiền Admin duyệt */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        {isElevated ? "Số tiền phê duyệt:" : "Số tiền được duyệt:"}
                      </label>
                      {editingAdvance.max_advance_limit > 0 && (
                        (editApprovedAmount ?? editingAdvance.approved_amount ?? editingAdvance.advance_amount) > editingAdvance.max_advance_limit ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 px-2 py-0.5 rounded-lg">
                            <AlertTriangle size={11} weight="fill" />
                            <span>Vượt trần 70%</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-lg">
                            <CheckCircle size={11} weight="bold" className="text-slate-500 dark:text-slate-400" />
                            <span>An toàn (&le; 70%)</span>
                          </span>
                        )
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        disabled={!isElevated}
                        value={editApprovedAmount === 0 ? "0" : formatDotNumber(editApprovedAmount)}
                        onChange={(e) => setEditApprovedAmount(parseDotNumber(e.target.value))}
                        className="w-full py-2 px-3 pr-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                        đ
                      </span>
                    </div>
                  </div>
                </div>

                {/* Lý do ứng */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Lý do tạm ứng:
                  </label>
                  <input
                    type="text"
                    disabled={isElevated || editingAdvance.status !== "pending"}
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Nhập lý do tạm ứng..."
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500 disabled:bg-slate-100 dark:disabled:bg-slate-800/80 disabled:cursor-not-allowed disabled:text-slate-500"
                  />
                </div>

                {/* Ghi chú nội bộ Admin / Kế toán */}
                {isElevated && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      Ghi chú nội bộ Admin / Kế toán:
                    </label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Ghi chú thêm về điều kiện hoàn ứng, chứng từ đính kèm hoặc đối soát..."
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500 resize-none"
                    />
                  </div>
                )}

                {/* Kỳ khấu trừ */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    Kỳ khấu trừ lương:
                  </label>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 dark:text-slate-200">
                      <input
                        type="radio"
                        name="recovery"
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        checked={editRecoveryPeriod === "current_month"}
                        onChange={() => setEditRecoveryPeriod("current_month")}
                        className="accent-slate-900 text-slate-900 focus:ring-slate-500 cursor-pointer"
                      />
                      <span>Tháng {editingAdvance.month.slice(5)}/{editingAdvance.month.slice(0, 4)} (Toàn bộ)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-800 dark:text-slate-200">
                      <input
                        type="radio"
                        name="recovery"
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        checked={editRecoveryPeriod === "two_months"}
                        onChange={() => setEditRecoveryPeriod("two_months")}
                        className="accent-slate-900 text-slate-900 focus:ring-slate-500 cursor-pointer"
                      />
                      <span>Chia 2 kỳ liên tiếp (Mỗi kỳ 50%)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* KHỐI 3: THÔNG TIN GIẢI NGÂN & VIETQR */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Thông tin giải ngân thụ hưởng:
                    </span>
                    <span className="font-bold text-sm text-slate-900 dark:text-white">
                      {getEffectiveEmployeeBank(editingAdvance).bankName} – {getEffectiveEmployeeBank(editingAdvance).bankAccountNumber}
                    </span>
                    <p className="text-[11px] text-slate-500">
                      Chủ TK: <strong>{getEffectiveEmployeeBank(editingAdvance).bankAccountName}</strong>
                    </p>
                  </div>

                  {isElevated ? (
                    <button
                      type="button"
                      onClick={() => setQrModalAdvance(editingAdvance)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 font-semibold text-xs border border-slate-900 dark:border-white shadow-xs transition-all cursor-pointer"
                    >
                      <QrCode size={16} weight="bold" />
                      <span>Tạo mã VietQR chuyển khoản</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold">
                      {editingAdvance.status === "disbursed" ? (
                        <>
                          <CheckCircle size={15} weight="bold" className="text-slate-600 dark:text-slate-300 shrink-0" />
                          <span>Đã giải ngân VietQR thành công</span>
                        </>
                      ) : editingAdvance.status === "approved" ? (
                        <>
                          <Clock size={15} weight="bold" className="text-slate-600 dark:text-slate-300 shrink-0" />
                          <span>Chờ Kế toán chuyển khoản VietQR 24/7</span>
                        </>
                      ) : editingAdvance.status === "pending" ? (
                        <>
                          <Clock size={15} weight="bold" className="text-amber-700 dark:text-amber-400 shrink-0" />
                          <span className="text-amber-800 dark:text-amber-300">Đang chờ Kế toán / Ban giám đốc duyệt</span>
                        </>
                      ) : (
                        <>
                          <X size={15} weight="bold" className="text-rose-600 dark:text-rose-400 shrink-0" />
                          <span className="text-rose-700 dark:text-rose-300">Đơn không được phê duyệt</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Phí xử lý giao dịch */}
                {isElevated && (
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Phí xử lý giao dịch EWA:
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={editFeeAmount === 0 ? "0" : formatDotNumber(editFeeAmount)}
                        onChange={(e) => setEditFeeAmount(parseDotNumber(e.target.value))}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono text-xs focus:ring-slate-400/30 focus:border-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Bên chịu phí:
                      </label>
                      <select
                        value={editFeePayer}
                        onChange={(e) => setEditFeePayer(e.target.value as "company" | "employee")}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs cursor-pointer focus:ring-slate-400/30 focus:border-slate-500"
                      >
                        <option value="company">Công ty chịu phí</option>
                        <option value="employee">Trừ vào tiền nhận của nhân viên</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-200 pt-1">
                  <span>Số tiền thực chuyển khoản (Net Disbursed):</span>
                  <span className="font-mono text-base font-bold text-slate-900 dark:text-white">
                    {formatVND(computedNetDisbursed)}
                  </span>
                </div>
              </div>

              {/* KHỐI 4: QUY TRÌNH TRẠNG THÁI PHÊ DUYỆT */}
              {isElevated && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Trạng thái phê duyệt:
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as "pending" | "approved" | "disbursed" | "rejected")}
                      className="py-1.5 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-xs text-slate-800 dark:text-slate-100 cursor-pointer focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500"
                    >
                      <option value="pending">Chờ duyệt (Pending)</option>
                      <option value="approved">Đã duyệt (Approved)</option>
                      <option value="disbursed">Đã giải ngân (Disbursed / Paid)</option>
                      <option value="rejected">Từ chối (Rejected)</option>
                    </select>
                  </div>

                  {/* NẾU CHỌN TỪ CHỐI -> HIỆN NÚT CHỌN NHANH LÝ DO MẪU */}
                  {editStatus === "rejected" && (
                    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 space-y-2">
                      <span className="block text-[11px] font-bold text-rose-800 dark:text-rose-300">
                        Chọn lý do từ chối mẫu (bấm nhanh):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_REJECTION_REASONS.map((reason) => (
                          <button
                            key={reason}
                            type="button"
                            onClick={() => setEditRejectionReason(reason)}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-[11px] border border-rose-200 dark:border-rose-800 hover:bg-rose-100 text-rose-700 dark:text-rose-300 cursor-pointer transition-colors"
                          >
                            + {reason}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        placeholder="Hoặc nhập lý do từ chối cụ thể..."
                        value={editRejectionReason}
                        onChange={(e) => setEditRejectionReason(e.target.value)}
                        className="w-full py-1.5 px-3 rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-800 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* KHỐI 5: LỊCH SỬ THAO TÁC & KIỂM TOÁN (AUDIT LOG) */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <ListBullets size={15} />
                  <span>Lịch sử Thao tác &amp; Kiểm toán (Audit Log):</span>
                </span>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 text-[11px]">
                  {editingAdvance.audit_logs && editingAdvance.audit_logs.length > 0 ? (
                    editingAdvance.audit_logs.map((log) => {
                      const roleDisplay =
                        log.role === "EMPLOYEE"
                          ? "Nhân viên"
                          : log.role === "ADMIN"
                          ? "Kế toán / Quản trị"
                          : log.role === "SUPER_ADMIN"
                          ? "Quản trị hệ thống"
                          : log.role;

                      const actionDisplay =
                        log.action === "TẠO ĐƠN"
                          ? "Tạo đơn"
                          : log.action === "ĐỔI TRẠNG THÁI"
                          ? "Đổi trạng thái"
                          : log.action === "ĐIỀU CHỈNH SỐ TIỀN"
                          ? "Điều chỉnh số tiền"
                          : log.action;

                      const formatStatus = (val?: string | number | null) => {
                        if (!val) return "";
                        return String(val)
                          .replace(/PENDING/g, "Chờ duyệt")
                          .replace(/APPROVED/g, "Đã duyệt")
                          .replace(/DISBURSED/g, "Đã giải ngân")
                          .replace(/REJECTED/g, "Từ chối");
                      };

                      return (
                        <div key={log.id} className="pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60 last:border-b-0 last:pb-0">
                          <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                            <span className="font-bold text-slate-900 dark:text-white">
                              [{roleDisplay}] {log.user_name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(log.timestamp).toLocaleString("vi-VN")}
                            </span>
                          </div>
                          <div className="text-slate-700 dark:text-slate-300 mt-0.5">
                            • <strong className="font-semibold">{actionDisplay}:</strong>{" "}
                            {log.old_value ? `${formatStatus(log.old_value)} ➔ ` : ""}
                            {formatStatus(log.new_value || log.note)}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-slate-400 italic">Chưa có lịch sử điều chỉnh nào trước đó.</div>
                  )}
                </div>
              </div>
            </div>

            {/* MODAL FOOTER BUTTONS */}
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900/80">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAdvance(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all cursor-pointer"
                >
                  Đóng
                </button>
                {(editingAdvance.status === "pending" || editingAdvance.status === "rejected") && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingAdvance;
                      setEditingAdvance(null);
                      setDeletingAdvance(target);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash size={14} weight="bold" />
                    <span>Hủy / Xóa đơn này</span>
                  </button>
                )}
              </div>

              {(isElevated || editingAdvance.status === "pending") && (
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold border border-slate-900 dark:border-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {savingEdit ? (
                    <RefreshCw size={14} className="animate-spin" />
                  ) : (
                    <Check size={14} weight="bold" />
                  )}
                  <span>{savingEdit ? "Đang lưu..." : isElevated ? "Lưu & Xác nhận" : "Lưu thay đổi"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL XÁC NHẬN HỦY BỎ HOẶC XÓA ĐƠN TẠM ỨNG (ALERT DIALOG) */}
      {/* ========================================================================= */}
      {deletingAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-200 dark:border-rose-800 shrink-0">
                <Trash size={24} weight="bold" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Hủy bỏ hoặc Xóa đơn tạm ứng
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Chọn hành động bạn muốn thực hiện đối với yêu cầu này:
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200/60 dark:border-rose-800/40 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">Nhân viên:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {deletingAdvance.employee_name} ({deletingAdvance.employee_code})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Số tiền tạm ứng:</span>
                <span className="font-bold font-mono text-rose-600 dark:text-rose-400">
                  {formatVND(deletingAdvance.advance_amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Lý do:</span>
                <span className="font-medium text-slate-700 dark:text-slate-300 text-right line-clamp-1">
                  {deletingAdvance.reason}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Trạng thái hiện tại:</span>
                <span className="font-bold text-amber-700 dark:text-amber-400">
                  {deletingAdvance.status === "pending" ? "Chờ duyệt" : deletingAdvance.status === "approved" ? "Đã duyệt" : deletingAdvance.status === "disbursed" ? "Đã giải ngân" : "Từ chối"}
                </span>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {/* Nút 1: Hủy bỏ yêu cầu tạm ứng (Từ chối) */}
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => handleCancelAdvance(deletingAdvance)}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-300/80 dark:border-amber-800/60 text-amber-800 dark:text-amber-300 font-semibold text-xs shadow-2xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <X size={16} weight="bold" />
                <span>Hủy bỏ yêu cầu này (Chuyển sang Từ chối)</span>
              </button>

              {/* Nút 2: Xóa vĩnh viễn khỏi DB */}
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-semibold text-xs border border-rose-700 shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <RefreshCw size={15} className="animate-spin" />
                ) : (
                  <Trash size={15} weight="bold" />
                )}
                <span>{isDeleting ? "Đang xử lý..." : "Xóa vĩnh viễn khỏi danh sách"}</span>
              </button>
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setDeletingAdvance(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all cursor-pointer"
              >
                Đóng (Quay lại)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. MODAL HIỂN THỊ MÃ VIETQR CHUYỂN KHOẢN NHANH TRONG 3 GIÂY */}
      {/* ========================================================================= */}
      {qrModalAdvance && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 text-center space-y-4">
            <button
              onClick={() => setQrModalAdvance(null)}
              className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X size={18} />
            </button>

            <div className="space-y-1">
              <span className="text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                VietQR Chuẩn NAPAS 247
              </span>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white pt-1">
                Quét Mã Chuyển Tiền Tạm Ứng
              </h3>
              <p className="text-xs text-slate-500">
                Mở app ngân hàng bất kỳ để quét mã giải ngân tự động trong 3 giây
              </p>
            </div>

            {/* HÌNH ẢNH MÃ VIETQR TỰ ĐỘNG SINH */}
            <div className="p-3 bg-white rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex flex-col items-center justify-center max-w-[280px] mx-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={generateVietQrUrl(qrModalAdvance)}
                alt="VietQR Chuyển khoản"
                className="w-full aspect-square object-contain rounded-xl"
              />
            </div>

            {/* THÔNG TIN CHUYỂN KHOẢN KÈM NÚT COPY */}
            <div className="space-y-2 text-xs bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700/60 text-left">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Ngân hàng:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{getEffectiveEmployeeBank(qrModalAdvance).bankName}</span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Số tài khoản:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {getEffectiveEmployeeBank(qrModalAdvance).bankAccountNumber}
                  </span>
                  <button
                    onClick={() => handleCopyText(getEffectiveEmployeeBank(qrModalAdvance).bankAccountNumber, "Số tài khoản")}
                    className="p-1 hover:text-slate-700 dark:hover:text-slate-200 text-slate-400 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Chủ tài khoản:</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 uppercase">
                  {getEffectiveEmployeeBank(qrModalAdvance).bankAccountName}
                </span>
              </div>

              <div className="flex justify-between items-center pt-1 border-t border-slate-200 dark:border-slate-700">
                <span className="text-slate-400">Số tiền chuyển:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono font-bold text-base text-slate-900 dark:text-white">
                    {formatVND(qrModalAdvance.net_disbursed_amount || qrModalAdvance.approved_amount || qrModalAdvance.advance_amount)}
                  </span>
                  <button
                    onClick={() =>
                      handleCopyText(
                        String(qrModalAdvance.net_disbursed_amount || qrModalAdvance.approved_amount || qrModalAdvance.advance_amount),
                        "Số tiền"
                      )
                    }
                    className="p-1 hover:text-slate-700 dark:hover:text-slate-200 text-slate-400 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-slate-400">Nội dung CK:</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    TAMUNG_{qrModalAdvance.employee_code}_T{qrModalAdvance.month.replace("-", "")}
                  </span>
                  <button
                    onClick={() =>
                      handleCopyText(
                        `TAMUNG_${qrModalAdvance.employee_code}_T${qrModalAdvance.month.replace("-", "")}`,
                        "Nội dung chuyển khoản"
                      )
                    }
                    className="p-1 hover:text-slate-700 dark:hover:text-slate-200 text-slate-400 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            </div>

            {copyFeedback && (
              <p className="text-xs text-slate-600 dark:text-slate-400 font-medium animate-in fade-in">
                {copyFeedback}
              </p>
            )}

            {isElevated && qrModalAdvance.status !== "disbursed" ? (
              <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQrModalAdvance(null)}
                  className="w-full sm:w-1/3 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={isDisbursing}
                  onClick={() => handleConfirmDisbursement(qrModalAdvance)}
                  className="w-full sm:w-2/3 py-2.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 rounded-xl text-xs font-semibold border border-slate-900 dark:border-white shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isDisbursing ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang giải ngân...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} weight="bold" />
                      <span>Xác nhận Đã giải ngân (Paid)</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setQrModalAdvance(null)}
                className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl text-xs font-semibold transition-all cursor-pointer"
              >
                Đóng cửa sổ VietQR
              </button>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 7. MODAL "TẠO YÊU CẦU TẠM ỨNG MỚI" (NHÂN VIÊN HOẶC ADMIN TẠO) */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <span className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  <Plus size={20} weight="bold" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isElevated ? "Tạo Phiếu Tạm Ứng Tiền Lương" : "Nộp Đơn Tạm Ứng Tiền Lương (EWA)"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kỳ lương tháng {currentMonthStr.slice(5, 7)}/{currentMonthStr.slice(0, 4)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Chọn nhân sự (Dành cho Admin / Kế toán tạo hộ) */}
            {isElevated && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Chọn nhân sự cần tạm ứng:
                </label>
                <select
                  value={selectedCreateEmpId}
                  onChange={(e) => setSelectedCreateEmpId(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500"
                >
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      [{e.employee_code || "NV"}] {e.full_name} – {e.department || "Văn phòng"}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Hạn mức an toàn tham chiếu (Đồng bộ trực tiếp từ Chấm công & Hồ sơ nhân sự) */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-750 text-xs space-y-1.5">
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Nhân sự:</span>
                <strong className="font-bold text-slate-900 dark:text-white">
                  [{kpiStats.activeTargetEmp?.employee_code || "NV"}] {kpiStats.activeTargetEmp?.full_name || "Nhân viên"}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Lương cơ bản hợp đồng:</span>
                <strong className="font-mono text-slate-800 dark:text-slate-200">
                  {formatVND(kpiStats.activeTargetEmp?.base_salary || kpiStats.activeTargetEmp?.salary || 12000000)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Công tích lũy (Đồng bộ chấm công):</span>
                <strong className="text-slate-900 dark:text-white font-mono font-bold">
                  {kpiStats.myAccruedDays} / 26 ngày
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Lương tích lũy đã làm ra:</span>
                <strong className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatVND(kpiStats.myAccruedSalary)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-700/60 pt-1.5">
                <span>Hạn mức tối đa an toàn EWA (70%):</span>
                <strong className="font-mono font-bold text-slate-900 dark:text-white">
                  {formatVND(kpiStats.myMaxLimit)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Đã tạm ứng trong tháng {currentMonthStr.slice(5)}/{currentMonthStr.slice(0, 4)}:</span>
                <strong className="font-mono font-bold text-amber-700 dark:text-amber-400">
                  {formatVND(kpiStats.myAlreadyAdvanced)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-700 dark:text-slate-200 font-bold border-t border-slate-200 dark:border-slate-700/60 pt-1.5">
                <span>Hạn mức còn lại có thể ứng:</span>
                <strong className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                  {formatVND(kpiStats.myRemainingAdvance)}
                </strong>
              </div>
            </div>

            {/* Nhập số tiền muốn ứng */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Số tiền muốn tạm ứng (VNĐ):
              </label>
              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  value={createAmount === 0 ? "0" : formatDotNumber(createAmount)}
                  onChange={(e) => setCreateAmount(parseDotNumber(e.target.value))}
                  className={`w-full py-2.5 px-3.5 pr-8 rounded-xl border bg-white dark:bg-slate-800 font-mono font-bold text-base focus:outline-hidden focus:ring-2 ${
                    createAmount > kpiStats.myRemainingAdvance
                      ? "border-rose-400 dark:border-rose-700 text-rose-600 focus:ring-rose-500"
                      : "border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:ring-slate-400/30 focus:border-slate-500"
                  }`}
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                  đ
                </span>
              </div>

              {/* Phím bấm nhanh mức an toàn EWA */}
              <div className="flex items-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setCreateAmount(kpiStats.myRemainingAdvance)}
                  disabled={kpiStats.myRemainingAdvance <= 0}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Tối đa 70% công tích lũy ({formatVND(kpiStats.myRemainingAdvance)})
                </button>
                <button
                  type="button"
                  onClick={() => setCreateAmount(Math.min(kpiStats.myRemainingAdvance, Math.round(kpiStats.myAccruedSalary * 0.5)))}
                  disabled={kpiStats.myRemainingAdvance <= 0}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Mức an toàn 50% ({formatVND(Math.round(kpiStats.myAccruedSalary * 0.5))})
                </button>
              </div>

              {createAmount > kpiStats.myRemainingAdvance && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold flex items-center gap-1 pt-0.5">
                  <AlertTriangle size={13} weight="fill" className="shrink-0" />
                  <span>Vượt trần an toàn ({formatVND(kpiStats.myRemainingAdvance)}). Vui lòng điều chỉnh số tiền.</span>
                </p>
              )}
            </div>

            {/* Lý do tạm ứng */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Lý do cần tạm ứng:
              </label>
              <input
                type="text"
                value={createReason}
                onChange={(e) => setCreateReason(e.target.value)}
                placeholder="Ví dụ: Chi phí y tế phát sinh, việc gia đình đột xuất..."
                className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500"
              />
            </div>

            {/* Tùy chọn kỳ khấu trừ */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Kỳ khấu trừ lương:
              </label>
              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="createRecovery"
                    checked={createRecoveryPeriod === "current_month"}
                    onChange={() => setCreateRecoveryPeriod("current_month")}
                    className="accent-slate-900 text-slate-900 focus:ring-slate-500"
                  />
                  <span>Trừ toàn bộ kỳ này</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="createRecovery"
                    checked={createRecoveryPeriod === "two_months"}
                    onChange={() => setCreateRecoveryPeriod("two_months")}
                    className="accent-slate-900 text-slate-900 focus:ring-slate-500"
                  />
                  <span>Chia đều 2 kỳ</span>
                </label>
              </div>
            </div>

            {/* Tài khoản nhận tiền */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
              <span>Tài khoản nhận tiền: </span>
              {(() => {
                const target = isElevated
                  ? kpiStats.activeTargetEmp
                  : (kpiStats.activeTargetEmp || (user as unknown as CompanyEmployee));
                const effectiveBank = getEffectiveEmployeeBank(target);
                return (
                  <strong className="text-slate-800 dark:text-slate-200">
                    {effectiveBank.bankName} – {effectiveBank.bankAccountNumber} ({effectiveBank.bankAccountName})
                  </strong>
                );
              })()}
            </div>

            {/* Nút hành động */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleCreateAdvance}
                disabled={creating || createAmount > kpiStats.myRemainingAdvance || createAmount <= 0 || kpiStats.myRemainingAdvance <= 0}
                className={
                  createAmount > kpiStats.myRemainingAdvance || kpiStats.myRemainingAdvance <= 0
                    ? "px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 text-xs font-semibold cursor-not-allowed flex items-center gap-1.5"
                    : "px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-semibold border border-slate-900 dark:border-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                }
              >
                {creating ? <RefreshCw size={14} className="animate-spin" /> : <Check size={14} weight="bold" />}
                <span>Gửi Yêu Cầu Tạm Ứng</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. FLOATING TOAST NOTIFICATION CONTAINER */}
      {/* ========================================================================= */}
      {toastNotification && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl shadow-2xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 animate-in slide-in-from-bottom-5 duration-300">
          {toastNotification.type === "success" && (
            <CheckCircle size={22} weight="fill" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          {toastNotification.type === "error" && (
            <AlertTriangle size={22} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          {toastNotification.type === "info" && (
            <Info size={22} weight="fill" className="text-slate-600 dark:text-slate-400 shrink-0" />
          )}
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 pr-2">
            {toastNotification.message}
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
