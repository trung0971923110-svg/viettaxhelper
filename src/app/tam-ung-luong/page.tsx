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
  MagnifyingGlass as Search,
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
} from "@phosphor-icons/react";
import { Decimal } from "decimal.js";
import { formatVND } from "@/lib/utils/currency-formatter";
import { useAuth } from "@/hooks/use-auth";
import TermHelp from "@/components/shared/term-help";
import { SalaryAdvanceRequest, SalaryAdvanceAuditLog, CompanyEmployee } from "@/types/attendance";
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
 * Chuẩn hóa mã đơn / mã giao dịch tạm ứng:
 * Định dạng thống nhất: EWA-YYYYMMDD-MÃNV (ví dụ: EWA-20261004-NV004)
 */
export function formatAdvanceTxnCode(adv: {
  transaction_code?: string;
  created_at?: string;
  employee_code?: string;
  id?: string;
}): string {
  if (adv.transaction_code && adv.transaction_code.toUpperCase().startsWith("EWA-")) {
    return adv.transaction_code.toUpperCase();
  }
  const dateStr = (adv.created_at || new Date().toISOString()).slice(0, 10).replace(/-/g, "");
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
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");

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
        fetch("/api/payroll/advances", { cache: "no-store" }),
        fetch("/api/employees", { cache: "no-store" }),
        fetch(`/api/attendance/calculate?month=${currentMonthStr}`, { cache: "no-store" }),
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
            const currentDays = map.get(empKey) || 0;
            const dayVal = Number(rec.work_day) || 0;
            map.set(empKey, currentDays + dayVal);
            if (rec.employee_code) {
              const codeKey = rec.employee_code;
              map.set(codeKey, (map.get(codeKey) || 0) + dayVal);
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

  useEffect(() => {
    fetchAdvancesAndData();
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

      // 4. Lọc theo từ khóa tìm kiếm
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const matchName = item.employee_name.toLowerCase().includes(term);
        const matchCode = item.employee_code.toLowerCase().includes(term);
        const matchReason = (item.reason || "").toLowerCase().includes(term);
        const txnCode = (item.transaction_code || formatAdvanceTxnCode(item)).toLowerCase();
        const matchTxn = txnCode.includes(term) || (item.id || "").toLowerCase().includes(term);
        if (!matchName && !matchCode && !matchReason && !matchTxn) return false;
      }

      return true;
    });
  }, [advances, isElevated, user, statusFilter, departmentFilter, searchTerm]);

  // Danh sách các phòng ban duy nhất để lọc
  const departments = useMemo(() => {
    const set = new Set<string>();
    advances.forEach((a) => {
      if (a.department) set.add(a.department);
    });
    return Array.from(set);
  }, [advances]);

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
      const standardDays = new Decimal(22);
      const accrued = new Decimal(myAccruedDays);
      myAccruedSalary = baseSalary.dividedBy(standardDays).times(accrued).round();
      myMaxLimit = myAccruedSalary.times(0.7).round(); // 70% trần an toàn EWA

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

    const myRemainingAdvance = Decimal.max(0, myMaxLimit.minus(myAlreadyAdvanced));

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

    if (!editReason.trim()) {
      const msg = "Vui lòng nhập lý do tạm ứng.";
      setActionErrorMessage(msg);
      showToast("error", msg);
      return;
    }

    if (isElevated && (editStatus === "approved" || editStatus === "disbursed") && editApprovedAmount <= 0) {
      const msg = "Số tiền duyệt phải lớn hơn 0đ khi trạng thái là Đã duyệt hoặc Đã giải ngân.";
      setActionErrorMessage(msg);
      showToast("error", msg);
      return;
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
        reason: editReason.trim(),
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
      let res = await fetch(`/api/payroll/advances/${editingAdvance.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Fallback về /api/payroll/advances nếu endpoint con lỗi
      if (!res.ok) {
        res = await fetch("/api/payroll/advances", {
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
      let res = await fetch(`/api/payroll/advances/${adv.id}`, {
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

      if (!res.ok) {
        res = await fetch("/api/payroll/advances", {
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

      let res = await fetch(`/api/payroll/advances/${deletingAdvance.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        res = await fetch("/api/payroll/advances", {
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

    const targetEmp = kpiStats.activeTargetEmp;
    const empId = isElevated && targetEmp ? targetEmp.id : user?.id;
    const empCode = isElevated && targetEmp ? (targetEmp.employee_code || "NV") : (user?.employee_code || "NV");
    const empName = isElevated && targetEmp ? targetEmp.full_name : (user?.full_name || user?.username || "Nhân viên");
    const empDept = isElevated && targetEmp ? (targetEmp.department || "Văn phòng") : (user?.department || "Văn phòng");

    try {
      setCreating(true);
      setActionErrorMessage(null);

      const res = await fetch("/api/payroll/advances", {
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
          bank_name: (targetEmp ? (targetEmp.bank_name || targetEmp.bankName || (targetEmp as unknown as Record<string, unknown>).bank_name as string || (targetEmp as unknown as Record<string, unknown>).bankName as string) : undefined) || user?.bankName || "Vietcombank (VCB)",
          bank_account_number: (targetEmp ? (targetEmp.bank_account_number || targetEmp.bankAccountNumber || (targetEmp as unknown as Record<string, unknown>).bank_account_number as string || (targetEmp as unknown as Record<string, unknown>).bankAccountNumber as string) : undefined) || user?.bankAccountNumber || "0011001234567",
          bank_account_name: (targetEmp ? (targetEmp.bank_account_name || targetEmp.bankAccountName || (targetEmp as unknown as Record<string, unknown>).bank_account_name as string || (targetEmp as unknown as Record<string, unknown>).bankAccountName as string) : undefined) || user?.bankAccountName || empName.toUpperCase(),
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
    (adv: SalaryAdvanceRequest | null | undefined) => {
      if (!adv) {
        return {
          bankName: "Vietcombank (VCB)",
          bankAccountNumber: "0011001234567",
          bankAccountName: "NHAN VIEN",
          bankCode: "VCB",
        };
      }

      const emp = employees.find(
        (e) =>
          e.id === adv.employee_id ||
          (e.employee_code &&
            adv.employee_code &&
            e.employee_code.trim().toUpperCase() === adv.employee_code.trim().toUpperCase())
      );
      const empRec = emp as unknown as Record<string, unknown>;

      const bankName =
        emp?.bank_name ||
        emp?.bankName ||
        (empRec?.bank_name as string) ||
        (empRec?.bankName as string) ||
        adv.bank_name ||
        "Vietcombank (VCB)";

      const bankAccountNumber =
        emp?.bank_account_number ||
        emp?.bankAccountNumber ||
        (empRec?.bank_account_number as string) ||
        (empRec?.bankAccountNumber as string) ||
        adv.bank_account_number ||
        "0011001234567";

      const bankAccountName =
        emp?.bank_account_name ||
        emp?.bankAccountName ||
        (empRec?.bank_account_name as string) ||
        (empRec?.bankAccountName as string) ||
        adv.bank_account_name ||
        adv.employee_name;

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

      let res = await fetch(`/api/payroll/advances/${adv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        res = await fetch("/api/payroll/advances", {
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
            <span className="p-2.5 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-2xl border border-emerald-200 dark:border-emerald-800">
              <Wallet size={26} weight="bold" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Quản Lý Tạm Ứng Tiền Lương (EWA 24/7)</span>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700">
                  {isElevated ? "Quản Trị Doanh Nghiệp" : "Cá Nhân Nhân Viên"}
                </span>
                <TermHelp term="EWA" size="sm" />
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isElevated
                  ? "Hệ thống kiểm soát rủi ro tạm ứng lương tự động theo công tích lũy, chống thâm hụt lương & giải ngân VietQR 3 giây."
                  : "Tra cứu hạn mức tạm ứng an toàn theo ngày công thực tế, nộp đơn ứng lương khẩn cấp và theo dõi lịch sử giải ngân."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={fetchAdvancesAndData}
            disabled={refreshing}
            title="Đồng bộ Chấm công & Tạm ứng"
            aria-label="Đồng bộ Chấm công & Tạm ứng"
            className={
              isElevated
                ? "flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                : "flex items-center justify-center p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 transition-all shadow-2xs cursor-pointer min-w-[38px] min-h-[38px]"
            }
          >
            <RefreshCw
              size={isElevated ? 14 : 17}
              weight={isElevated ? "regular" : "bold"}
              className={refreshing ? "animate-spin text-emerald-600" : "text-slate-600 dark:text-slate-300"}
            />
            {isElevated && <span>Đồng bộ Chấm công &amp; Tạm ứng</span>}
          </button>

          <button
            type="button"
            onClick={() => {
              setIsCreateModalOpen(true);
              setActionSuccessMessage(null);
              setActionErrorMessage(null);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer"
          >
            <Plus size={16} weight="bold" />
            <span>{isElevated ? "Tạo phiếu tạm ứng mới" : "Yêu cầu tạm ứng lương"}</span>
          </button>
        </div>
      </div>

      {/* THÔNG BÁO PHẢN HỒI HÀNH ĐỘNG */}
      {actionSuccessMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-xs flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle size={18} weight="fill" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="font-semibold">{actionSuccessMessage}</span>
          </div>
          <button onClick={() => setActionSuccessMessage(null)} className="p-1 hover:text-emerald-600 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {actionErrorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200 text-xs flex items-center justify-between gap-2 shadow-2xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="font-semibold">{actionErrorMessage}</span>
          </div>
          <button onClick={() => setActionErrorMessage(null)} className="p-1 hover:text-rose-600 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* 2. KHỐI THẺ KPI CHỈ SỐ (KPI GUARDRAIL SUMMARY) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {isElevated ? (
          <>
            {/* KPI ADMIN 1: Tổng hạn mức an toàn */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Tổng trần hạn mức EWA
                </span>
                <span className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
                  <ShieldCheck size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white tabular-nums">
                  {formatVND(kpiStats.totalEligible)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">70% Lương ngày công tích lũy toàn công ty</p>
              </div>
            </div>

            {/* KPI ADMIN 2: Đã duyệt & Giải ngân */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Tổng tiền đã duyệt
                </span>
                <span className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                  <Receipt size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatVND(kpiStats.totalApproved)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Sẽ khấu trừ vào bảng lương cuối tháng</p>
              </div>
            </div>

            {/* KPI ADMIN 3: Đã giải ngân chuyển khoản */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Đã giải ngân (Paid)
                </span>
                <span className="p-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400">
                  <Bank size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-black font-mono text-teal-600 dark:text-teal-400 tabular-nums">
                  {formatVND(kpiStats.totalDisbursed)}
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Đã chuyển khoản VietQR thành công</p>
              </div>
            </div>

            {/* KPI ADMIN 4: Đơn chờ duyệt */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Đơn chờ phê duyệt
                </span>
                <span className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                  <Clock size={18} weight="bold" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400 tabular-nums flex items-baseline gap-2">
                  <span>{kpiStats.pendingCount}</span>
                  <span className="text-xs font-semibold text-slate-400">yêu cầu</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">Cần Kế toán / Admin đối soát</p>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* KPI NHÂN VIÊN 1: Lương tích lũy */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Lương công tích lũy
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white mt-2 tabular-nums">
                {formatVND(kpiStats.myAccruedSalary)}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">
                Đã tích lũy: <strong className="text-emerald-600 dark:text-emerald-400">{kpiStats.myAccruedDays} ngày công</strong>
              </p>
            </div>

            {/* KPI NHÂN VIÊN 2: Hạn mức tối đa 70% */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Hạn mức EWA an toàn (70%)
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-blue-600 dark:text-blue-400 mt-2 tabular-nums">
                {formatVND(kpiStats.myMaxLimit)}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Chống thâm hụt lương cuối tháng</p>
            </div>

            {/* KPI NHÂN VIÊN 3: Đã tạm ứng trong tháng */}
            <div className="p-4 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                Đã tạm ứng trong kỳ
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono text-amber-600 dark:text-amber-400 mt-2 tabular-nums">
                {formatVND(kpiStats.myAlreadyAdvanced)}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Đã giải ngân hoặc đang chờ duyệt</p>
            </div>

            {/* KPI NHÂN VIÊN 4: Còn có thể ứng ngay */}
            <div className="p-4 rounded-3xl bg-emerald-600 text-white shadow-md shadow-emerald-600/25">
              <span className="text-[11px] font-bold text-emerald-100 uppercase tracking-wider block">
                Có thể tạm ứng ngay
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono mt-2 tabular-nums">
                {formatVND(kpiStats.myRemainingAdvance)}
              </div>
              <p className="text-[10px] text-emerald-100/90 mt-0.5">Giải ngân VietQR tự động 24/7</p>
            </div>
          </>
        )}
      </div>

      {/* 3. BỘ LỌC TÌM KIẾM & PHÒNG BAN */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs">
        {/* TABS TRẠNG THÁI */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: "all", label: "Tất cả" },
            { id: "pending", label: "Chờ duyệt", badge: kpiStats.pendingCount },
            { id: "approved", label: "Đã duyệt" },
            { id: "disbursed", label: "Đã giải ngân" },
            { id: "rejected", label: "Từ chối" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-1.5 cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && tab.badge > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-rose-500 text-white font-extrabold">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* INPUT TÌM KIẾM & PHÒNG BAN */}
        <div className="flex items-center gap-2">
          {isElevated && departments.length > 0 && (
            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="all">Tất cả phòng ban</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          )}

          <div className="relative flex-1 sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm mã NV, họ tên, lý do..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* 4. BẢNG DANH SÁCH YÊU CẦU TẠM ỨNG LƯƠNG */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden min-h-[380px] 2xl:min-h-[520px] 3xl:min-h-[680px]">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-3 px-4">Mã Đơn / GD</th>
                <th className="py-3 px-4">Nhân Viên</th>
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
                    <RefreshCw size={24} className="animate-spin mx-auto text-emerald-600 mb-2" />
                    <span>Đang nạp danh sách tạm ứng EWA...</span>
                  </td>
                </tr>
              ) : filteredAdvances.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Wallet size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="font-semibold text-slate-600 dark:text-slate-300">Không có yêu cầu tạm ứng nào</p>
                    <p className="text-[11px] mt-0.5">
                      {statusFilter !== "all" || searchTerm ? "Thử bỏ bớt bộ lọc để tìm kiếm." : "Bấm nút bên dưới để tạo yêu cầu tạm ứng mới."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(true)}
                      className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-xs cursor-pointer"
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
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200 block">
                          {formatAdvanceTxnCode(adv)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {new Date(adv.created_at).toLocaleDateString("vi-VN")} {new Date(adv.created_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </td>

                      {/* Thông tin nhân viên */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center text-xs">
                            {adv.employee_name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {adv.employee_name}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              {adv.employee_code} • {adv.department}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Công tích lũy & Hạn mức */}
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 block">
                          Công: <strong className="text-emerald-600 dark:text-emerald-400">{adv.accrued_days} ngày</strong>
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono">
                          Trần EWA: {formatVND(adv.max_advance_limit)}
                        </span>
                      </td>

                      {/* Số tiền yêu cầu & Số tiền duyệt */}
                      <td className="py-3.5 px-4">
                        <div className="font-mono">
                          <span className="font-extrabold text-sm text-slate-900 dark:text-white block">
                            {formatVND(adv.approved_amount ?? adv.advance_amount)}
                          </span>
                          {adv.approved_amount && adv.approved_amount !== adv.advance_amount && (
                            <span className="text-[10px] text-slate-400 line-through">
                              Gốc: {formatVND(adv.advance_amount)}
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {adv.reason}
                        </span>
                      </td>

                      {/* Kỳ khấu trừ & Phí */}
                      <td className="py-3.5 px-4">
                        <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 mb-0.5">
                          {adv.recovery_period === "two_months" ? "Chia 2 kỳ liên tiếp" : `Trừ Tháng ${adv.month.slice(5)}/${adv.month.slice(0, 4)}`}
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          Phí: {adv.fee_amount ? `${formatVND(adv.fee_amount)} (${adv.fee_payer === "employee" ? "Trừ NV" : "Cty chịu"})` : "Miễn phí"}
                        </span>
                      </td>

                      {/* Tài khoản thụ hưởng (Đồng bộ thời gian thực với Tài khoản nhân viên) */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800 dark:text-slate-200 block">
                          {getEffectiveEmployeeBank(adv).bankName}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 text-[11px]">
                          {getEffectiveEmployeeBank(adv).bankAccountNumber}
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wide border ${
                            isPending
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              : isApproved
                              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                              : isDisbursed
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                              : "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                          }`}
                        >
                          {isPending && <Clock size={12} weight="bold" />}
                          {isApproved && <Check size={12} weight="bold" />}
                          {isDisbursed && <CheckCircle size={12} weight="fill" />}
                          {isRejected && <X size={12} weight="bold" />}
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
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* TRƯỜNG HỢP 1: ĐÃ DUYỆT (Hành động cốt lõi là Chi trả VietQR) */}
                          {isApproved && isElevated ? (
                            <>
                              {/* NÚT HÀNH ĐỘNG ƯU TIÊN SỐ 1: CHI TRẢ VIETQR NỔI BẬT */}
                              <button
                                type="button"
                                onClick={() => setQrModalAdvance(adv)}
                                title="Bắn tiền / Chi trả VietQR 3 giây cho nhân viên"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white font-bold text-xs shadow-xs shadow-emerald-600/25 transition-all cursor-pointer min-h-[34px] shrink-0"
                              >
                                <QrCode size={15} weight="bold" />
                                <span>Chi trả VietQR</span>
                              </button>

                              {/* Nút Sửa phụ */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title="Chỉnh sửa đơn tạm ứng"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <PencilSimple size={15} weight="bold" />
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
                                <QrCode size={16} />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title={isElevated ? "Duyệt đơn tạm ứng" : "Chỉnh sửa đơn tạm ứng"}
                                className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-xs flex items-center gap-1 cursor-pointer min-h-[34px]"
                              >
                                <PencilSimple size={14} weight="bold" />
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
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 text-xs font-semibold hover:bg-teal-100 dark:hover:bg-teal-900/40 transition-all cursor-pointer min-h-[34px]"
                              >
                                <QrCode size={14} />
                                <span>Xem QR</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(adv)}
                                title="Xem chi tiết đơn tạm ứng"
                                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                              >
                                <PencilSimple size={15} weight="bold" />
                              </button>
                            </>
                          ) : (
                            /* TRƯỜNG HỢP 4: TỪ CHỐI HOẶC KHÁC */
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(adv)}
                              title="Xem chi tiết đơn tạm ứng"
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer min-h-[34px]"
                            >
                              <PencilSimple size={14} weight="bold" />
                              <span>Chi tiết</span>
                            </button>
                          )}

                          {/* Nút Hủy / Xóa đơn tạm ứng */}
                          {(isElevated || adv.status === "pending" || adv.status === "rejected") && (
                            <button
                              type="button"
                              onClick={() => setDeletingAdvance(adv)}
                              title="Hủy bỏ hoặc xóa yêu cầu tạm ứng này"
                              className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 hover:text-rose-700 transition-all cursor-pointer inline-flex items-center justify-center min-w-[34px] min-h-[34px]"
                            >
                              <Trash size={15} weight="bold" />
                            </button>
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
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
                  <Wallet size={22} weight="bold" />
                </div>
                <div>
                  <h2 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                    Phê duyệt &amp; Chỉnh sửa Đơn Tạm Ứng – {editingAdvance.employee_code}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {editingAdvance.employee_name} • {editingAdvance.department} • Kỳ lương {editingAdvance.month}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingAdvance(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* MODAL BODY (CUỘN ĐƯỢC) */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* KHỐI 1: KIỂM SOÁT RỦI RO & HẠN MỨC (RISK GUARDRAILS) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2 text-slate-800 dark:text-slate-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <CalendarCheck size={16} className="text-emerald-600" />
                    <span>Công tích lũy: <strong>{editingAdvance.accrued_days} ngày</strong></span>
                  </span>
                  <span className="text-slate-400">|</span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck size={16} className="text-blue-600" />
                    <span>Hạn mức khả dụng: <strong className="font-mono text-emerald-700 dark:text-emerald-400">{formatVND(editingAdvance.max_advance_limit)}</strong></span>
                  </span>
                </div>

                {/* BADGE CẢNH BÁO VƯỢT TRẦN NẾU ADMIN NHẬP QUÁ CÔNG TÍCH LŨY */}
                {isOverLimit ? (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertTriangle size={16} weight="fill" className="text-rose-600 shrink-0" />
                    <span>
                      <strong>Vượt hạn mức an toàn:</strong> {formatVND(overLimitAmount)} (Nguy cơ thâm hụt lương hoặc âm lương khi nghỉ việc đột xuất).
                    </span>
                  </div>
                ) : (
                  <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                    <CheckCircle size={16} weight="fill" className="text-emerald-600 shrink-0" />
                    <span>Số tiền nằm trong ngưỡng an toàn 70% công tích lũy thực tế.</span>
                  </div>
                )}
              </div>

              {/* KHỐI 2: CHI TIẾT SỐ TIỀN & LÝ DO */}
              <div className="space-y-4">
                <div className="grid sm:grid-cols-2 gap-4">
                  {/* Số tiền yêu cầu */}
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      [ Số tiền yêu cầu ]:
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step={100000}
                        min={0}
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        value={editAmount}
                        onChange={(e) => setEditAmount(Number(e.target.value) || 0)}
                        className="w-full py-2 px-3 pr-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-sm text-slate-800 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                        đ
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 font-medium">
                      Bằng chữ: <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatVND(editAmount)}</span>
                    </div>
                  </div>

                  {/* Số tiền Admin duyệt */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        [ Số tiền Admin duyệt ]:
                      </label>
                      {isElevated && (
                        <button
                          type="button"
                          onClick={() => setEditApprovedAmount(editAmount)}
                          className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                        >
                          Khớp số yêu cầu
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type="number"
                        step={100000}
                        min={0}
                        disabled={!isElevated}
                        value={editApprovedAmount}
                        onChange={(e) => setEditApprovedAmount(Number(e.target.value) || 0)}
                        className="w-full py-2 px-3 pr-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-black text-sm text-emerald-600 dark:text-emerald-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                        đ
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500 font-medium">
                      Bằng chữ: <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatVND(editApprovedAmount)}</span>
                    </div>
                  </div>
                </div>

                {/* Lý do ứng */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    [ Lý do ứng ]:
                  </label>
                  <input
                    type="text"
                    disabled={!isElevated && editingAdvance.status !== "pending"}
                    value={editReason}
                    onChange={(e) => setEditReason(e.target.value)}
                    placeholder="Nhập lý do tạm ứng..."
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Ghi chú nội bộ Admin / Kế toán */}
                {isElevated && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                      [ Ghi chú nội bộ Admin / Kế toán ]:
                    </label>
                    <textarea
                      rows={2}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      placeholder="Ghi chú thêm về điều kiện hoàn ứng, chứng từ đính kèm hoặc đối soát..."
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 resize-none"
                    />
                  </div>
                )}

                {/* Kỳ khấu trừ */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                    [ Kỳ khấu trừ ]:
                  </label>
                  <div className="flex items-center gap-6">
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="radio"
                        name="recovery"
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        checked={editRecoveryPeriod === "current_month"}
                        onChange={() => setEditRecoveryPeriod("current_month")}
                        className="text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span>Tháng {editingAdvance.month.slice(5)}/{editingAdvance.month.slice(0, 4)} (Toàn bộ)</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input
                        type="radio"
                        name="recovery"
                        disabled={!isElevated && editingAdvance.status !== "pending"}
                        checked={editRecoveryPeriod === "two_months"}
                        onChange={() => setEditRecoveryPeriod("two_months")}
                        className="text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span>Chia 2 kỳ liên tiếp (Mỗi kỳ 50%)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* KHỐI 3: THÔNG TIN GIẢI NGÂN & VIETQR */}
              <div className="p-4 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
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

                  <button
                    type="button"
                    onClick={() => setQrModalAdvance(editingAdvance)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-50 shadow-2xs transition-all cursor-pointer"
                  >
                    <QrCode size={16} />
                    <span>[ Tạo mã VietQR chuyển khoản ]</span>
                  </button>
                </div>

                {/* Phí xử lý giao dịch */}
                {isElevated && (
                  <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Phí xử lý giao dịch EWA:
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        value={editFeeAmount}
                        onChange={(e) => setEditFeeAmount(Number(e.target.value) || 0)}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">
                        Bên chịu phí:
                      </label>
                      <select
                        value={editFeePayer}
                        onChange={(e) => setEditFeePayer(e.target.value as "company" | "employee")}
                        className="w-full py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs cursor-pointer"
                      >
                        <option value="company">Công ty chịu phí</option>
                        <option value="employee">Trừ vào tiền nhận của nhân viên</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-200 pt-1">
                  <span>Số tiền thực chuyển khoản (Net Disbursed):</span>
                  <span className="font-mono text-base text-emerald-600 dark:text-emerald-400">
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
                      className="py-1.5 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-bold text-xs text-slate-800 dark:text-slate-100 cursor-pointer focus:ring-2 focus:ring-emerald-500"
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
                <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-800 max-h-36 overflow-y-auto space-y-2 font-mono text-[11px]">
                  {editingAdvance.audit_logs && editingAdvance.audit_logs.length > 0 ? (
                    editingAdvance.audit_logs.map((log) => (
                      <div key={log.id} className="pb-1.5 border-b border-slate-200/60 dark:border-slate-700/60 last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            [{log.role}] {log.user_name}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {new Date(log.timestamp).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className="text-slate-700 dark:text-slate-300 mt-0.5">
                          • {log.action}: {log.old_value ? `${log.old_value} ➔ ` : ""}{log.new_value || log.note}
                        </div>
                      </div>
                    ))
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
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer"
                >
                  Đóng
                </button>
                {(isElevated || editingAdvance.status === "pending" || editingAdvance.status === "rejected") && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = editingAdvance;
                      setEditingAdvance(null);
                      setDeletingAdvance(target);
                    }}
                    className="px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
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
                  className="px-6 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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
              <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center border border-rose-200 dark:border-rose-800 shrink-0">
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
                <span className="font-black font-mono text-rose-600 dark:text-rose-400">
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
                <span className="font-bold text-amber-600 dark:text-amber-400">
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
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <X size={16} weight="bold" />
                <span>Hủy bỏ yêu cầu này (Chuyển sang Từ chối)</span>
              </button>

              {/* Nút 2: Xóa vĩnh viễn khỏi DB */}
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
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
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all cursor-pointer"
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
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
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
            <div className="p-3 bg-white rounded-2xl border-2 border-emerald-500/30 shadow-inner flex flex-col items-center justify-center max-w-[280px] mx-auto">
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
                    className="p-1 hover:text-emerald-600 text-slate-400 cursor-pointer"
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
                  <span className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">
                    {formatVND(qrModalAdvance.net_disbursed_amount || qrModalAdvance.approved_amount || qrModalAdvance.advance_amount)}
                  </span>
                  <button
                    onClick={() =>
                      handleCopyText(
                        String(qrModalAdvance.net_disbursed_amount || qrModalAdvance.approved_amount || qrModalAdvance.advance_amount),
                        "Số tiền"
                      )
                    }
                    className="p-1 hover:text-emerald-600 text-slate-400 cursor-pointer"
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
                    className="p-1 hover:text-emerald-600 text-slate-400 cursor-pointer"
                  >
                    <Copy size={13} />
                  </button>
                </div>
              </div>
            </div>

            {copyFeedback && (
              <p className="text-xs text-emerald-600 font-bold animate-in fade-in">
                {copyFeedback}
              </p>
            )}

            {isElevated && qrModalAdvance.status !== "disbursed" ? (
              <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setQrModalAdvance(null)}
                  className="w-full sm:w-1/3 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={isDisbursing}
                  onClick={() => handleConfirmDisbursement(qrModalAdvance)}
                  className="w-full sm:w-2/3 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {isDisbursing ? (
                    <>
                      <RefreshCw size={15} className="animate-spin" />
                      <span>Đang giải ngân...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} weight="fill" />
                      <span>Xác nhận Đã giải ngân (Paid)</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setQrModalAdvance(null)}
                className="w-full py-2.5 bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 rounded-xl text-xs font-bold transition-all cursor-pointer"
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
                <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600">
                  <Plus size={20} weight="bold" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {isElevated ? "Tạo Phiếu Tạm Ứng Tiền Lương" : "Nộp Đơn Tạm Ứng Tiền Lương (EWA)"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Kỳ lương tháng {new Date().toISOString().slice(5, 7)}/{new Date().getFullYear()}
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
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer focus:ring-2 focus:ring-emerald-500"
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
            <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 text-xs space-y-1.5">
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
                <strong className="text-emerald-700 dark:text-emerald-300 font-bold">
                  {kpiStats.myAccruedDays} / 22 ngày
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Lương tích lũy đã làm ra:</span>
                <strong className="font-mono text-slate-800 dark:text-slate-200">
                  {formatVND(kpiStats.myAccruedSalary)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300 border-t border-emerald-200/60 dark:border-emerald-800/40 pt-1.5">
                <span>Hạn mức tối đa an toàn EWA (70%):</span>
                <strong className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                  {formatVND(kpiStats.myMaxLimit)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-600 dark:text-slate-300">
                <span>Đã tạm ứng trong tháng {currentMonthStr.slice(5)}/{currentMonthStr.slice(0, 4)}:</span>
                <strong className="font-mono text-amber-600 dark:text-amber-400">
                  {formatVND(kpiStats.myAlreadyAdvanced)}
                </strong>
              </div>
              <div className="flex justify-between items-center text-slate-700 dark:text-slate-200 font-bold border-t border-emerald-200/60 dark:border-emerald-800/40 pt-1.5">
                <span>Hạn mức còn lại có thể ứng:</span>
                <strong className="font-mono text-sm text-emerald-600 dark:text-emerald-400">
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
                  type="number"
                  step={500000}
                  min={500000}
                  value={createAmount}
                  onChange={(e) => setCreateAmount(Number(e.target.value) || 0)}
                  className="w-full py-2.5 px-3.5 pr-8 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-mono font-bold text-base text-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 font-mono">
                  đ
                </span>
              </div>
              {createAmount > kpiStats.myRemainingAdvance && (
                <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2 animate-in fade-in">
                  <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-bold">Cảnh báo rủi ro EWA:</strong> Số tiền ({formatVND(createAmount)}) vượt quá hạn mức an toàn còn lại ({formatVND(kpiStats.myRemainingAdvance)}). Có rủi ro thâm hụt lương khi chốt kỳ!
                  </div>
                </div>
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
                className="w-full py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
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
                    className="text-emerald-600"
                  />
                  <span>Trừ toàn bộ kỳ này</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="createRecovery"
                    checked={createRecoveryPeriod === "two_months"}
                    onChange={() => setCreateRecoveryPeriod("two_months")}
                    className="text-emerald-600"
                  />
                  <span>Chia đều 2 kỳ</span>
                </label>
              </div>
            </div>

            {/* Tài khoản nhận tiền */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500">
              <span>Tài khoản nhận tiền: </span>
              <strong className="text-slate-800 dark:text-slate-200">
                {user?.bankName || "MB Bank"} – {user?.bankAccountNumber || "0987654321"} ({user?.bankAccountName || user?.full_name?.toUpperCase() || "NGUYEN THANH TRUNG"})
              </strong>
            </div>

            {/* Nút hành động */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleCreateAdvance}
                disabled={creating}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/25 transition-all flex items-center gap-1.5 cursor-pointer"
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
            <CheckCircle size={22} weight="fill" className="text-emerald-500 shrink-0" />
          )}
          {toastNotification.type === "error" && (
            <AlertTriangle size={22} weight="fill" className="text-rose-500 shrink-0" />
          )}
          {toastNotification.type === "info" && (
            <Info size={22} weight="fill" className="text-blue-500 shrink-0" />
          )}
          <div className="text-xs font-bold text-slate-800 dark:text-slate-100 pr-2">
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
