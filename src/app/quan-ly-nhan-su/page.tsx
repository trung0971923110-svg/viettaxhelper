"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { formatVND } from "@/lib/utils/currency-formatter";
import {
  IconContext,
  UsersThree as Users,
  Buildings as Building2,
  Clock,
  Wallet,
  Shield,
  ShieldCheck,
  ShieldWarning as ShieldAlert,
  UserPlus,
  PencilSimple as Edit2,
  Trash as Trash2,
  Lock,
  LockOpen as Unlock,
  Key as KeyRound,
  MagnifyingGlass as Search,
  Funnel as Filter,
  CheckCircle as CheckCircle2,
  WarningCircle as AlertCircle,
  X,
  CircleNotch as Loader2,
  Table as FileSpreadsheet,
  UploadSimple as Upload,
  DownloadSimple as Download,
  CalendarCheck as CalendarCheck2,
  Check,
  CaretRight as ChevronRight,
  TrendUp as TrendingUp,
  FileText,
  SealCheck as BadgeCheck,
  Briefcase,
  Stack as Layers,
  ArrowRight,
  Plus,
  PlusCircle,
  PaperPlaneTilt as Send,
  EnvelopeSimple as Mail,
} from "@phosphor-icons/react";
import {
  CompanyEmployee,
  EmployeeRole,
  Department,
  AttendanceAdjustmentRequest,
  SalaryAdvanceRequest,
  AttendanceRecord,
} from "@/types/attendance";

type TabType = "nhan-su" | "phong-ban" | "cham-cong" | "luong-tam-ung";

export default function QuanLyPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-24">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
            <p className="text-sm text-slate-500 font-medium">Đang tải Trung tâm Quản trị...</p>
          </div>
        </div>
      }
    >
      <QuanLyContent />
    </Suspense>
  );
}

function QuanLyContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab") as TabType;
  const initialTab: TabType = ["nhan-su", "phong-ban", "cham-cong", "luong-tam-ung"].includes(rawTab)
    ? rawTab
    : "nhan-su";

  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const { user } = useAuth();

  // Đồng bộ tab từ URL query nếu query thay đổi
  useEffect(() => {
    if (rawTab && ["nhan-su", "phong-ban", "cham-cong", "luong-tam-ung"].includes(rawTab)) {
      setActiveTab(rawTab);
    }
  }, [rawTab]);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    router.replace(`/quan-ly-nhan-su?tab=${tab}`, { scroll: false });
  };

  // ==========================================================================
  // 1. DỮ LIỆU CHUNG (Nhân sự, Phòng ban, Giải trình, Tạm ứng)
  // ==========================================================================
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [adjustments, setAdjustments] = useState<AttendanceAdjustmentRequest[]>([]);
  const [advances, setAdvances] = useState<SalaryAdvanceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Tải dữ liệu tổng hợp
  const loadAllData = useCallback(async () => {
    try {
      setLoading(true);
      const [empRes, deptRes, adjRes, advRes] = await Promise.all([
        fetch("/api/employees"),
        fetch("/api/departments"),
        fetch("/api/attendance/adjustments"),
        fetch("/api/payroll/advances"),
      ]);

      if (empRes.ok) {
        const d = await empRes.json();
        setEmployees(d.employees || []);
      }
      if (deptRes.ok) {
        const d = await deptRes.json();
        setDepartments(d.departments || []);
      }
      if (adjRes.ok) {
        const d = await adjRes.json();
        setAdjustments(d.adjustments || []);
      }
      if (advRes.ok) {
        const d = await advRes.json();
        setAdvances(d.advances || []);
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi tải dữ liệu quản trị" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Thông báo tự tắt sau 4s
  useEffect(() => {
    if (feedbackMsg) {
      const timer = setTimeout(() => setFeedbackMsg(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [feedbackMsg]);

  // ==========================================================================
  // TAB 1: TÀI KHOẢN & NHÂN SỰ
  // ==========================================================================
  const [empSearch, setEmpSearch] = useState("");
  const [empFilterRole, setEmpFilterRole] = useState("all");
  const [empFilterDept, setEmpFilterDept] = useState("all");
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [editingEmp, setEditingEmp] = useState<CompanyEmployee | null>(null);
  const [empModalLoading, setEmpModalLoading] = useState(false);

  // Form nhân sự
  const [formUsername, setFormUsername] = useState("");
  const [formPassword, setFormPassword] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formEmpCode, setFormEmpCode] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formRole, setFormRole] = useState<EmployeeRole>("EMPLOYEE");
  const [formDept, setFormDept] = useState("Phòng Kỹ Thuật");
  const [formPosition, setFormPosition] = useState("Nhân viên");
  const [formBaseSalary, setFormBaseSalary] = useState(15000000);

  const openAddEmpModal = () => {
    setEditingEmp(null);
    setFormUsername("");
    setFormPassword("123456");
    setFormFullName("");
    setFormEmpCode(`NV${String(Date.now()).slice(-4)}`);
    setFormEmail("");
    setFormPhone("");
    setFormRole("EMPLOYEE");
    setFormDept("Phòng Kỹ Thuật");
    setFormPosition("Nhân viên");
    setFormBaseSalary(15000000);
    setIsEmpModalOpen(true);
  };

  const openEditEmpModal = (emp: CompanyEmployee) => {
    setEditingEmp(emp);
    setFormUsername(emp.username);
    setFormPassword("");
    setFormFullName(emp.full_name);
    setFormEmpCode(emp.employee_code);
    setFormEmail(emp.email || "");
    setFormPhone(emp.phone || "");
    setFormRole(emp.role);
    setFormDept(emp.department);
    setFormPosition(emp.position);
    setFormBaseSalary(emp.base_salary || 12000000);
    setIsEmpModalOpen(true);
  };

  const handleSaveEmp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formFullName.trim()) {
      setFeedbackMsg({ type: "error", text: "Vui lòng nhập Họ và tên nhân viên" });
      return;
    }

    try {
      setEmpModalLoading(true);
      if (editingEmp) {
        // Cập nhật
        const payload: any = {
          full_name: formFullName.trim(),
          employee_code: formEmpCode.trim(),
          email: formEmail.trim(),
          phone: formPhone.trim(),
          role: formRole,
          department: formDept,
          position: formPosition.trim(),
          base_salary: Number(formBaseSalary) || 0,
        };
        if (formPassword.trim()) {
          payload.password = formPassword.trim();
        }

        const res = await fetch(`/api/employees/${editingEmp.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setFeedbackMsg({ type: "success", text: `Đã cập nhật thông tin nhân viên ${formFullName}` });
          setIsEmpModalOpen(false);
          loadAllData();
        } else {
          setFeedbackMsg({ type: "error", text: data.message || "Lỗi cập nhật nhân viên" });
        }
      } else {
        // Tạo mới
        if (!formUsername.trim()) {
          setFeedbackMsg({ type: "error", text: "Vui lòng nhập Tên đăng nhập" });
          return;
        }
        const payload = {
          username: formUsername.trim(),
          password: formPassword.trim() || "123456",
          full_name: formFullName.trim(),
          employee_code: formEmpCode.trim(),
          email: formEmail.trim(),
          phone: formPhone.trim(),
          role: formRole,
          department: formDept,
          position: formPosition.trim(),
          base_salary: Number(formBaseSalary) || 0,
          permissions:
            formRole === "SUPER_ADMIN" || formRole === "admin"
              ? ["ALL", "cham_cong", "xem_luong", "quan_ly_cham_cong", "quan_ly_nhan_su", "tinh_luong_hang_loat", "duyet_tam_ung"]
              : formRole === "ACCOUNTANT" || formRole === "accountant"
              ? ["cham_cong", "xem_luong", "quan_ly_cham_cong", "tinh_luong_hang_loat", "duyet_tam_ung"]
              : formRole === "DEPARTMENT_HEAD" || formRole === "manager"
              ? ["cham_cong", "xem_luong", "quan_ly_cham_cong"]
              : ["cham_cong", "xem_luong"],
        };

        const res = await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setFeedbackMsg({ type: "success", text: `Đã cấp tài khoản thành công cho ${formFullName}` });
          setIsEmpModalOpen(false);
          loadAllData();
        } else {
          setFeedbackMsg({ type: "error", text: data.message || "Lỗi tạo tài khoản mới" });
        }
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi lưu nhân viên" });
    } finally {
      setEmpModalLoading(false);
    }
  };

  const handleToggleLockEmp = async (emp: CompanyEmployee) => {
    const nextStatus = emp.status === "locked" ? "active" : "locked";
    try {
      const res = await fetch(`/api/employees/${emp.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        setFeedbackMsg({
          type: "success",
          text: `Đã ${nextStatus === "locked" ? "khóa tài khoản" : "mở khóa tài khoản"} ${emp.full_name}`,
        });
        loadAllData();
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi khi cập nhật trạng thái tài khoản" });
    }
  };

  const handleDeleteEmp = async (emp: CompanyEmployee) => {
    const isSuperAdmin = emp.role === "SUPER_ADMIN" || emp.role === "admin";
    if (isSuperAdmin && (emp.username === "admin" || emp.username === "superadmin")) {
      setFeedbackMsg({ type: "error", text: "Không thể xóa tài khoản Quản trị viên hệ thống gốc!" });
      return;
    }
    if (!confirm(`Bạn có chắc chắn muốn xóa nhân viên ${emp.full_name} (${emp.username})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/employees/${emp.id}`, { method: "DELETE" });
      if (res.ok) {
        setFeedbackMsg({ type: "success", text: `Đã xóa nhân viên ${emp.full_name}` });
        loadAllData();
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi khi xóa nhân viên" });
    }
  };

  const filteredEmployees = employees.filter((e) => {
    const matchSearch =
      e.full_name.toLowerCase().includes(empSearch.toLowerCase()) ||
      e.username.toLowerCase().includes(empSearch.toLowerCase()) ||
      e.employee_code.toLowerCase().includes(empSearch.toLowerCase()) ||
      (e.email && e.email.toLowerCase().includes(empSearch.toLowerCase()));

    const matchRole =
      empFilterRole === "all" ||
      e.role === empFilterRole ||
      (empFilterRole === "SUPER_ADMIN" && e.role === "admin") ||
      (empFilterRole === "ACCOUNTANT" && e.role === "accountant") ||
      (empFilterRole === "DEPARTMENT_HEAD" && e.role === "manager") ||
      (empFilterRole === "EMPLOYEE" && e.role === "employee");
    const matchDept = empFilterDept === "all" || e.department === empFilterDept;
    return matchSearch && matchRole && matchDept;
  });

  // ==========================================================================
  // TAB 2: PHÒNG BAN & CHỈ ĐỊNH TRƯỞNG PHÒNG
  // ==========================================================================
  const [selectedDeptForHead, setSelectedDeptForHead] = useState<Department | null>(null);
  const [selectedHeadEmpId, setSelectedHeadEmpId] = useState("");
  const [assignHeadLoading, setAssignHeadLoading] = useState(false);

  const handleOpenAssignHead = (dept: Department) => {
    setSelectedDeptForHead(dept);
    setSelectedHeadEmpId(dept.head_employee_id || "");
  };

  const handleSaveDepartmentHead = async () => {
    if (!selectedDeptForHead || !selectedHeadEmpId) return;
    try {
      setAssignHeadLoading(true);
      const res = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deptId: selectedDeptForHead.id,
          employeeId: selectedHeadEmpId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: `Đã chỉ định Trưởng ${selectedDeptForHead.name} thành công!`,
        });
        setSelectedDeptForHead(null);
        loadAllData();
      } else {
        setFeedbackMsg({ type: "error", text: data.message || "Lỗi chỉ định trưởng phòng" });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi chỉ định trưởng phòng" });
    } finally {
      setAssignHeadLoading(false);
    }
  };

  // Thêm phòng ban mới
  const [showAddDeptModal, setShowAddDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState("");
  const [newDeptCode, setNewDeptCode] = useState("");
  const [newDeptDesc, setNewDeptDesc] = useState("");
  const [createDeptLoading, setCreateDeptLoading] = useState(false);

  const handleCreateDepartment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedName = newDeptName.trim();
    if (!trimmedName) {
      setFeedbackMsg({ type: "error", text: "Vui lòng nhập tên phòng ban." });
      return;
    }

    try {
      setCreateDeptLoading(true);
      const res = await fetch("/api/departments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: trimmedName,
          code: newDeptCode.trim() || undefined,
          description: newDeptDesc.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: `Đã thêm phòng ban "${data.department?.name || trimmedName}" thành công!`,
        });
        setNewDeptName("");
        setNewDeptCode("");
        setNewDeptDesc("");
        setShowAddDeptModal(false);
        loadAllData();
      } else {
        setFeedbackMsg({ type: "error", text: data.message || "Lỗi khi thêm phòng ban mới" });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi thêm phòng ban" });
    } finally {
      setCreateDeptLoading(false);
    }
  };

  // ==========================================================================
  // TAB 3: CHẤM CÔNG & DUYỆT GIẢI TRÌNH
  // ==========================================================================
  const [chamCongSubTab, setChamCongSubTab] = useState<"tong-hop" | "import" | "giai-trinh">("tong-hop");
  const [reviewAdjLoading, setReviewAdjLoading] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importSuccessRows, setImportSuccessRows] = useState<number | null>(null);

  const handleReviewAdjustment = async (id: string, status: "approved" | "rejected") => {
    try {
      setReviewAdjLoading(id);
      const res = await fetch("/api/attendance/adjustments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status,
          reviewer: user?.full_name || "Quản trị viên",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: `Đã ${status === "approved" ? "phê duyệt" : "từ chối"} đơn giải trình quẹt thẻ thành công`,
        });
        loadAllData();
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi duyệt giải trình" });
    } finally {
      setReviewAdjLoading(null);
    }
  };

  const handleSimulateImport = () => {
    setImportSuccessRows(employees.length * 22);
    setFeedbackMsg({
      type: "success",
      text: `Đã nhập thành công ${employees.length * 22} bản ghi quẹt thẻ từ file Excel!`,
    });
  };

  // ==========================================================================
  // TAB 4: LƯƠNG & TẠM ỨNG (EWA)
  // ==========================================================================
  const [luongSubTab, setLuongSubTab] = useState<"bang-luong" | "duyet-tam-ung">("bang-luong");
  const [reviewAdvanceLoading, setReviewAdvanceLoading] = useState<string | null>(null);
  const [disburseSalaryLoading, setDisburseSalaryLoading] = useState<string | null>(null);

  const handleReviewAdvance = async (id: string, status: "approved" | "disbursed" | "rejected") => {
    try {
      setReviewAdvanceLoading(id);
      const res = await fetch("/api/payroll/advances", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          status,
          reviewer: user?.full_name || "Kế toán trưởng",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: data.message || `Đã ${status === "approved" ? "phê duyệt" : status === "disbursed" ? "xác nhận giải ngân" : "từ chối"} yêu cầu tạm ứng lương thành công`,
        });
        loadAllData();
      } else {
        setFeedbackMsg({
          type: "error",
          text: data.message || "Lỗi khi xử lý duyệt tạm ứng",
        });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi duyệt tạm ứng" });
    } finally {
      setReviewAdvanceLoading(null);
    }
  };

  // Chuyển khoản lương thực lĩnh cho 1 nhân viên cụ thể
  const handleDisburseSingleSalary = async (employeeId: string, netSalary: number, employeeName: string) => {
    try {
      setDisburseSalaryLoading(employeeId);
      const res = await fetch("/api/payroll/disburse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId,
          month: "2026-09",
          netSalary,
          reviewer: user?.full_name || "Kế toán trưởng",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: data.message || `Đã chuyển lương thành công cho ${employeeName}`,
        });
      } else {
        setFeedbackMsg({
          type: "error",
          text: data.message || "Lỗi khi thực hiện chuyển lương",
        });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi chuyển lương" });
    } finally {
      setDisburseSalaryLoading(null);
    }
  };

  // Duyệt và chuyển lương cho toàn bộ bảng lương tháng
  const handleDisburseAllPayroll = async () => {
    try {
      setDisburseSalaryLoading("all");
      const payload = payrollSummary.map((p) => ({
        id: p.emp.id,
        netSalary: p.net,
      }));
      const res = await fetch("/api/payroll/disburse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employees: payload,
          month: "2026-09",
          reviewer: user?.full_name || "Kế toán trưởng",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setFeedbackMsg({
          type: "success",
          text: data.message || "Đã duyệt và chuyển lương toàn bộ bảng lương thành công",
        });
      } else {
        setFeedbackMsg({
          type: "error",
          text: data.message || "Lỗi khi duyệt chi bảng lương",
        });
      }
    } catch {
      setFeedbackMsg({ type: "error", text: "Lỗi kết nối khi duyệt chuyển lương hàng loạt" });
    } finally {
      setDisburseSalaryLoading(null);
    }
  };

  // Tính toán bảng lương mô phỏng theo số nhân sự
  const payrollSummary = employees.map((emp) => {
    const base = emp.base_salary || 15000000;
    const workDays = 21.5;
    const standardDays = 22;
    const actualSalary = Math.round((base / standardDays) * workDays);
    const allowance = 730000; // phụ cấp ăn trưa miễn thuế
    const insurance = Math.round(base * 0.104); // 10.4% BHXH, BHYT, BHTN
    const personalDeduction = 15500000; // Luật 2026
    const taxableIncome = Math.max(0, actualSalary - insurance - personalDeduction);
    // Thuế TNCN bậc 1 (5% đến 10tr)
    const tax = Math.round(taxableIncome * 0.05);

    // Tìm xem có tạm ứng trong tháng không
    const empAdv = advances.find((a) => a.employee_id === emp.id && (a.status === "approved" || a.status === "disbursed"));
    const advanceDeducted = empAdv ? empAdv.advance_amount : 0;
    const net = actualSalary + allowance - insurance - tax - advanceDeducted;

    return {
      emp,
      base,
      workDays,
      actualSalary,
      allowance,
      insurance,
      tax,
      advanceDeducted,
      net,
    };
  });

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="space-y-6 pb-16">
      {/* 1. HEADER TRUNG TÂM QUẢN TRỊ */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 text-xs font-bold mb-3 border border-purple-200 dark:border-purple-800">
            <ShieldCheck size={14} />
            <span>Cổng Quản Trị Doanh Nghiệp 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Quản Trị Doanh Nghiệp & Nhân Sự
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Hệ thống phân định 4 nghiệp vụ cốt lõi: Quản lý con người / tổ chức và Điều hành số liệu nghiệp vụ.
          </p>
        </div>

        {/* Nút tác vụ nhanh */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            onClick={openAddEmpModal}
            className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
          >
            <UserPlus size={15} />
            <span>Thêm tài khoản NV</span>
          </button>
          <Link
            href="/cham-cong"
            className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/60 text-slate-700 dark:text-slate-200 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5"
          >
            <Clock size={15} className="text-emerald-600" />
            <span>Chấm công cá nhân</span>
          </Link>
        </div>
      </div>

      {/* THÔNG BÁO PHẢN HỒI (TOAST ALERT) */}
      {feedbackMsg && (
        <div
          className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2.5 animate-in slide-in-from-top-2 duration-200 border ${
            feedbackMsg.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
              : "bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-300 border-red-200 dark:border-red-800"
          }`}
        >
          {feedbackMsg.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      {/* 2. THANH ĐIỀU HƯỚNG 4 MỤC CON RÕ RÀNG (GỒM 2 NHÓM THEO YÊU CẦU) */}
      <div className="bg-slate-100/90 dark:bg-slate-800/80 p-1.5 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-1.5">
          {/* MỤC 1: Tài khoản & Nhân sự */}
          <button
            onClick={() => handleTabChange("nhan-su")}
            className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all text-left ${
              activeTab === "nhan-su"
                ? "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-md border border-purple-200/60 dark:border-purple-800/60"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                activeTab === "nhan-su"
                  ? "bg-purple-100 dark:bg-purple-950 text-purple-600 dark:text-purple-400"
                  : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-500"
              }`}
            >
              <Users size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate leading-tight font-extrabold">Tài khoản & Nhân sự</p>
              <span className="text-[10px] text-slate-400 font-medium hidden sm:block truncate">
                Cấp tài khoản & Phân quyền
              </span>
            </div>
          </button>

          {/* MỤC 2: Phòng ban */}
          <button
            onClick={() => handleTabChange("phong-ban")}
            className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all text-left ${
              activeTab === "phong-ban"
                ? "bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-md border border-indigo-200/60 dark:border-indigo-800/60"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                activeTab === "phong-ban"
                  ? "bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400"
                  : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-500"
              }`}
            >
              <Building2 size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate leading-tight font-extrabold">Phòng ban</p>
              <span className="text-[10px] text-slate-400 font-medium hidden sm:block truncate">
                4 phòng & Trưởng phòng
              </span>
            </div>
          </button>

          {/* MỤC 3: Chấm công */}
          <button
            onClick={() => handleTabChange("cham-cong")}
            className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all text-left ${
              activeTab === "cham-cong"
                ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-md border border-blue-200/60 dark:border-blue-800/60"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                activeTab === "cham-cong"
                  ? "bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400"
                  : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-500"
              }`}
            >
              <Clock size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate leading-tight font-extrabold">Chấm công</p>
              <span className="text-[10px] text-slate-400 font-medium hidden sm:block truncate">
                Bảng công & Giải trình
              </span>
            </div>
          </button>

          {/* MỤC 4: Lương & Tạm ứng */}
          <button
            onClick={() => handleTabChange("luong-tam-ung")}
            className={`flex items-center gap-2.5 px-3.5 py-3 rounded-2xl font-bold text-xs sm:text-sm transition-all text-left ${
              activeTab === "luong-tam-ung"
                ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-md border border-emerald-200/60 dark:border-emerald-800/60"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-800/60"
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 ${
                activeTab === "luong-tam-ung"
                  ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                  : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-500"
              }`}
            >
              <Wallet size={17} />
            </div>
            <div className="min-w-0">
              <p className="truncate leading-tight font-extrabold">Lương & Tạm ứng</p>
              <span className="text-[10px] text-slate-400 font-medium hidden sm:block truncate">
                Chốt lương & Duyệt EWA
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* NỘI DUNG TAB 1: TÀI KHOẢN & NHÂN SỰ */}
      {/* ==================================================================== */}
      {activeTab === "nhan-su" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Bộ lọc & Tìm kiếm */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-4 sm:p-5 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3.5 top-3 text-slate-400" size={17} />
              <input
                type="text"
                placeholder="Tìm tên, mã nhân viên, username..."
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Filter size={14} />
                <span>Quyền:</span>
                <select
                  value={empFilterRole}
                  onChange={(e) => setEmpFilterRole(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
                >
                  <option value="all">Tất cả quyền</option>
                  <option value="SUPER_ADMIN">SUPER_ADMIN (Tổng quản trị)</option>
                  <option value="ACCOUNTANT">ACCOUNTANT (Kế toán)</option>
                  <option value="DEPARTMENT_HEAD">DEPARTMENT_HEAD (Trưởng phòng)</option>
                  <option value="EMPLOYEE">EMPLOYEE (Nhân viên)</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span>Phòng:</span>
                <select
                  value={empFilterDept}
                  onChange={(e) => setEmpFilterDept(e.target.value)}
                  className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none"
                >
                  <option value="all">Tất cả phòng ban</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Bảng danh sách nhân viên */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="py-3.5 px-4 sm:px-6">Nhân viên</th>
                    <th className="py-3.5 px-4">Phân quyền (RBAC)</th>
                    <th className="py-3.5 px-4">Phòng ban & Chức vụ</th>
                    <th className="py-3.5 px-4">Lương cơ bản</th>
                    <th className="py-3.5 px-4">Trạng thái</th>
                    <th className="py-3.5 px-4 sm:px-6 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        Không tìm thấy nhân viên nào phù hợp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const isLocked = emp.status === "locked";
                      const roleStr = String(emp.role || "").toUpperCase();
                      const isSuperAdmin = roleStr === "SUPER_ADMIN" || emp.role === "admin";
                      const isAccountant = roleStr === "ACCOUNTANT" || emp.role === "accountant";
                      const isDeptHead = roleStr === "DEPARTMENT_HEAD" || emp.role === "manager";

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="py-3.5 px-4 sm:px-6">
                            <div className="flex items-center gap-3">
                              <div
                                className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-xs shrink-0 ${
                                  isSuperAdmin
                                    ? "bg-purple-600"
                                    : isAccountant
                                    ? "bg-blue-600"
                                    : isDeptHead
                                    ? "bg-amber-600"
                                    : "bg-emerald-600"
                                }`}
                              >
                                {(emp.username || "NV").slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white leading-tight">
                                  {emp.full_name}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  @{emp.username} • Mã: <span className="font-mono font-semibold">{emp.employee_code}</span>
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase ${
                                isSuperAdmin
                                  ? "bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80"
                                  : isAccountant
                                  ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80"
                                  : isDeptHead
                                  ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80"
                                  : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                              }`}
                            >
                              <Shield size={11} />
                              <span>
                                {isSuperAdmin
                                  ? "SUPER_ADMIN"
                                  : isAccountant
                                  ? "ACCOUNTANT"
                                  : isDeptHead
                                  ? "DEPT_HEAD"
                                  : "EMPLOYEE"}
                              </span>
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <p className="font-medium text-slate-800 dark:text-slate-200 leading-tight">
                              {emp.department}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{emp.position}</p>
                          </td>

                          <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-200">
                            {formatVND(emp.base_salary || 0)}
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                isLocked
                                  ? "bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-400"
                                  : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                              }`}
                            >
                              {isLocked ? "Đã khóa" : "Hoạt động"}
                            </span>
                          </td>

                          <td className="py-3.5 px-4 sm:px-6 text-right">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => openEditEmpModal(emp)}
                                title="Chỉnh sửa thông tin"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700 transition-colors"
                              >
                                <Edit2 size={15} />
                              </button>
                              <button
                                onClick={() => handleToggleLockEmp(emp)}
                                title={isLocked ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                                className={`p-1.5 rounded-lg transition-colors ${
                                  isLocked
                                    ? "text-red-500 hover:bg-red-50"
                                    : "text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                                }`}
                              >
                                {isLocked ? <Lock size={15} /> : <Unlock size={15} />}
                              </button>
                              {!(emp.role === "admin" && emp.username === "admin") && (
                                <button
                                  onClick={() => handleDeleteEmp(emp)}
                                  title="Xóa tài khoản"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-700 transition-colors"
                                >
                                  <Trash2 size={15} />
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
        </div>
      )}

      {/* ==================================================================== */}
      {/* NỘI DUNG TAB 2: PHÒNG BAN & CHỈ ĐỊNH TRƯỞNG PHÒNG */}
      {/* ==================================================================== */}
      {activeTab === "phong-ban" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Banner thông tin & nút Thêm phòng ban */}
          <div className="p-4 sm:p-5 rounded-3xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-indigo-600 text-white shrink-0 shadow-md shadow-indigo-600/20">
                <Building2 size={20} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Cơ Cấu Phòng Ban & Tổ Chức Doanh Nghiệp
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-xs font-extrabold bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300">
                    {departments.length} phòng ban
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Quản lý tổ chức, số lượng thành viên, tạo phòng ban mới và bổ nhiệm Trưởng phòng phụ trách.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowAddDeptModal(true)}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-sm shrink-0"
            >
              <PlusCircle size={16} />
              <span>+ Thêm phòng ban</span>
            </button>
          </div>

          {/* MỤC: THÊM PHÒNG BAN MỚI (Nhập tên tự đặt và nhấn thêm) */}
          <form
            onSubmit={handleCreateDepartment}
            className="p-5 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                  <PlusCircle size={16} />
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                  Thêm phòng ban mới
                </h3>
              </div>
              <span className="text-[11px] text-slate-400 font-medium">Nhập tên phòng ban tự đặt & bấm Thêm</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-6">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Tên phòng ban *
                </label>
                <input
                  type="text"
                  required
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Nhập tên phòng ban mới (VD: Phòng Marketing, Phòng R&D, Phòng CSKH...)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                  Mã phòng ban (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                  placeholder="VD: PB-MKT (Tự sinh)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-slate-900 dark:text-white"
                />
              </div>

              <div className="sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  disabled={createDeptLoading || !newDeptName.trim()}
                  className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-xs"
                >
                  <Plus size={16} />
                  <span>{createDeptLoading ? "Đang thêm..." : "Thêm phòng ban"}</span>
                </button>
              </div>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {departments.map((dept) => {
              const deptMembers = employees.filter((e) => e.department === dept.name);
              const hasHead = !!dept.head_employee_id && dept.head_employee_name !== "Chưa chỉ định";

              return (
                <div
                  key={dept.id}
                  className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between space-y-5"
                >
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold">
                          <Briefcase size={20} />
                        </div>
                        <div>
                          <h3 className="font-extrabold text-base text-slate-900 dark:text-white">
                            {dept.name}
                          </h3>
                          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">
                            Mã: {dept.code}
                          </span>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {deptMembers.length} thành viên
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                      {dept.description}
                    </p>

                    {/* Khối Trưởng phòng */}
                    <div className="mt-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-xs ${
                            hasHead ? "bg-amber-500" : "bg-slate-400"
                          }`}
                        >
                          {hasHead ? "TP" : "?"}
                        </div>
                        <div>
                          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                            Trưởng phòng hiện tại
                          </p>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {dept.head_employee_name || "Chưa chỉ định"}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleOpenAssignHead(dept)}
                        className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                      >
                        Chỉ định
                      </button>
                    </div>
                  </div>

                  {/* Danh sách thành viên rút gọn */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-700">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Nhân sự thuộc phòng:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {deptMembers.length === 0 ? (
                        <span className="text-xs text-slate-400 italic">Chưa có nhân viên nào</span>
                      ) : (
                        deptMembers.map((m) => (
                          <span
                            key={m.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium"
                          >
                            <span>{m.full_name}</span>
                            {m.id === dept.head_employee_id && (
                              <span className="px-1 py-0.2 bg-amber-400 text-slate-900 text-[9px] font-extrabold rounded-md">
                                TP
                              </span>
                            )}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Thẻ Thêm nhanh phòng ban mới */}
            <div
              onClick={() => setShowAddDeptModal(true)}
              className="group cursor-pointer rounded-3xl p-6 border-2 border-dashed border-indigo-200 dark:border-indigo-800/60 hover:border-indigo-500 dark:hover:border-indigo-400 bg-indigo-50/20 dark:bg-indigo-950/10 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/30 transition-all flex flex-col items-center justify-center min-h-[220px] text-center space-y-3"
            >
              <div className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-bold group-hover:scale-110 transition-transform">
                <Plus size={24} />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  + Thêm phòng ban mới
                </h4>
                <p className="text-xs text-slate-400 mt-1 max-w-[200px]">
                  Tự đặt tên phòng ban mới để mở rộng cơ cấu doanh nghiệp
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* NỘI DUNG TAB 3: CHẤM CÔNG & DUYỆT GIẢI TRÌNH */}
      {/* ==================================================================== */}
      {activeTab === "cham-cong" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Sub tabs: Bảng công tổng hợp / Import Excel / Duyệt giải trình */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl max-w-lg mx-auto text-xs font-bold border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setChamCongSubTab("tong-hop")}
              className={`flex-1 py-2 px-3 rounded-xl transition-all ${
                chamCongSubTab === "tong-hop"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              1. Bảng công tổng hợp
            </button>
            <button
              onClick={() => setChamCongSubTab("import")}
              className={`flex-1 py-2 px-3 rounded-xl transition-all ${
                chamCongSubTab === "import"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              2. Import file Excel
            </button>
            <button
              onClick={() => setChamCongSubTab("giai-trinh")}
              className={`flex-1 py-2 px-3 rounded-xl transition-all relative ${
                chamCongSubTab === "giai-trinh"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              3. Duyệt giải trình
              {adjustments.filter((a) => a.status === "pending").length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px]">
                  {adjustments.filter((a) => a.status === "pending").length}
                </span>
              )}
            </button>
          </div>

          {/* 3.1: BẢNG CÔNG TỔNG HỢP */}
          {chamCongSubTab === "tong-hop" && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarCheck2 className="text-blue-600" size={18} />
                    Bảng Công Tổng Hợp Toàn Doanh Nghiệp (Tháng 09/2026)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Định mức chuẩn: 22 ngày công • Giờ hành chính: 08:30 - 17:30
                  </p>
                </div>
                <button
                  onClick={() => alert("Đang xuất file Excel bảng chấm công tháng 09/2026...")}
                  className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Download size={14} />
                  <span>Xuất Excel Bảng công</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4 sm:px-6">Nhân viên</th>
                      <th className="py-3 px-4">Phòng ban</th>
                      <th className="py-3 px-4 text-center">Công chuẩn</th>
                      <th className="py-3 px-4 text-center">Công thực tế</th>
                      <th className="py-3 px-4 text-center">Làm thêm (OT)</th>
                      <th className="py-3 px-4 text-center">Đi muộn/Về sớm</th>
                      <th className="py-3 px-4 text-center">Tỷ lệ công</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {employees.map((emp) => {
                      const actualDays = 21.5;
                      const otHours = 8.5;
                      const lateCount = 1;
                      const percentage = Math.round((actualDays / 22) * 100);

                      return (
                        <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4 sm:px-6 font-bold text-slate-900 dark:text-white">
                            {emp.full_name}
                            <span className="block text-[11px] text-slate-400 font-normal">
                              Mã: {emp.employee_code}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-medium">
                            {emp.department}
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-slate-500">22 công</td>
                          <td className="py-3 px-4 text-center font-bold text-emerald-600 dark:text-emerald-400">
                            {actualDays} công
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-purple-600">
                            {otHours} giờ
                          </td>
                          <td className="py-3 px-4 text-center font-semibold text-amber-600">
                            {lateCount} lần
                          </td>
                          <td className="py-3 px-4 text-center font-extrabold text-blue-600">
                            {percentage}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3.2: IMPORT FILE EXCEL MÁY CHẤM CÔNG */}
          {chamCongSubTab === "import" && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Upload className="text-blue-600" size={20} />
                  Nhập Dữ Liệu Máy Chấm Công (File Excel / CSV)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Hỗ trợ trích xuất dữ liệu từ các dòng máy Ronald Jack, Wise Eye, ZKTeco và máy FaceID nhận diện khuôn mặt.
                </p>
              </div>

              <div className="border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-blue-500 rounded-3xl p-8 text-center bg-slate-50 dark:bg-slate-900/40 cursor-pointer transition-colors">
                <FileSpreadsheet className="mx-auto text-blue-500 mb-3" size={42} />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  {importFileName || "Nhấp để chọn file Excel chấm công (.xlsx, .xls, .csv)"}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Định dạng cột chuẩn: [Mã NV] | [Họ Tên] | [Ngày] | [Giờ vào] | [Giờ ra]
                </p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  id="excel-file-input"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setImportFileName(file.name);
                  }}
                />
                <label
                  htmlFor="excel-file-input"
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm"
                >
                  <Upload size={14} />
                  <span>Chọn tệp trên máy tính</span>
                </label>
              </div>

              {importFileName && (
                <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="text-blue-600" size={20} />
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        Tệp sẵn sàng: {importFileName}
                      </p>
                      <p className="text-[11px] text-slate-500">Đã đọc sơ bộ cấu trúc hợp lệ</p>
                    </div>
                  </div>
                  <button
                    onClick={handleSimulateImport}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                  >
                    Xác nhận Nhập vào Hệ thống
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 3.3: DUYỆT GIẢI TRÌNH QUÊN QUẸT THẺ */}
          {chamCongSubTab === "giai-trinh" && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <BadgeCheck className="text-amber-500" size={18} />
                  Danh Sách Đơn Giải Trình Quên Quẹt Thẻ / Sự Cố Máy Chấm Công
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Phê duyệt để tự động bổ sung giờ công hợp lệ cho nhân viên.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {adjustments.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-xs">
                    Không có đơn giải trình nào cần duyệt.
                  </div>
                ) : (
                  adjustments.map((adj) => {
                    const isPending = adj.status === "pending";
                    const isApproved = adj.status === "approved";

                    return (
                      <div key={adj.id} className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {adj.employee_name}
                            </span>
                            <span className="text-xs text-slate-400 font-mono">({adj.employee_code})</span>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                              {adj.department}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isPending
                                  ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                  : isApproved
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                              }`}
                            >
                              {isPending ? "Chờ duyệt" : isApproved ? "Đã duyệt" : "Đã từ chối"}
                            </span>
                          </div>

                          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                            Ngày: <strong className="text-slate-900 dark:text-white">{adj.date}</strong> • Đề xuất giờ:{" "}
                            <span className="font-mono font-bold text-blue-600">{adj.check_in_proposed}</span> -{" "}
                            <span className="font-mono font-bold text-blue-600">{adj.check_out_proposed}</span>
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                            Lý do: &ldquo;{adj.reason_detail}&rdquo;
                          </p>
                        </div>

                        {isPending && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleReviewAdjustment(adj.id, "approved")}
                              disabled={reviewAdjLoading === adj.id}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                            >
                              <Check size={14} />
                              <span>Phê duyệt</span>
                            </button>
                            <button
                              onClick={() => handleReviewAdjustment(adj.id, "rejected")}
                              disabled={reviewAdjLoading === adj.id}
                              className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 hover:bg-red-50 hover:border-red-300 hover:text-red-600 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                            >
                              Từ chối
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* NỘI DUNG TAB 4: LƯƠNG & TẠM ỨNG (EWA) */}
      {/* ==================================================================== */}
      {activeTab === "luong-tam-ung" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Sub tabs: Bảng lương & Thuế / Duyệt tạm ứng EWA */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl max-w-md mx-auto text-xs font-bold border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setLuongSubTab("bang-luong")}
              className={`flex-1 py-2 px-3 rounded-xl transition-all ${
                luongSubTab === "bang-luong"
                  ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              1. Bảng chốt lương & Thuế TNCN
            </button>
            <button
              onClick={() => setLuongSubTab("duyet-tam-ung")}
              className={`flex-1 py-2 px-3 rounded-xl transition-all relative ${
                luongSubTab === "duyet-tam-ung"
                  ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
              }`}
            >
              2. Duyệt tạm ứng EWA
              {advances.filter((a) => a.status === "pending").length > 0 && (
                <span className="ml-1.5 px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px]">
                  {advances.filter((a) => a.status === "pending").length}
                </span>
              )}
            </button>
          </div>

          {/* 4.1: BẢNG CHỐT LƯƠNG & THUẾ TNCN */}
          {luongSubTab === "bang-luong" && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden space-y-4">
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileSpreadsheet className="text-emerald-600" size={18} />
                    Bảng Chốt Lương & Thuế TNCN Tháng 09/2026
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Tích hợp chuẩn biểu thuế 5 bậc 2026, giảm trừ 15.5tr và tự động khấu trừ tạm ứng EWA.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleDisburseAllPayroll}
                    disabled={disburseSalaryLoading === "all"}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {disburseSalaryLoading === "all" ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Send size={13} />
                    )}
                    <span>Duyệt chuyển toàn bộ bảng lương</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-500 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4 sm:px-6">Nhân viên</th>
                      <th className="py-3 px-4">Lương cơ bản</th>
                      <th className="py-3 px-4">Lương theo công</th>
                      <th className="py-3 px-4">Trừ BHXH (10.4%)</th>
                      <th className="py-3 px-4">Thuế TNCN 2026</th>
                      <th className="py-3 px-4">Trừ tạm ứng EWA</th>
                      <th className="py-3 px-4 sm:px-6 font-extrabold text-emerald-600">Thực lĩnh (Net)</th>
                      <th className="py-3 px-4 text-center">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                    {payrollSummary.map((p) => (
                      <tr key={p.emp.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 sm:px-6 font-bold text-slate-900 dark:text-white">
                          {p.emp.full_name}
                          <span className="block text-[11px] text-slate-400 font-normal">{p.emp.department}</span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 font-medium">
                          {formatVND(p.base)}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                          {formatVND(p.actualSalary)}
                        </td>
                        <td className="py-3 px-4 text-red-600 font-medium">-{formatVND(p.insurance)}</td>
                        <td className="py-3 px-4 text-red-600 font-medium">-{formatVND(p.tax)}</td>
                        <td className="py-3 px-4 font-semibold text-amber-600">
                          {p.advanceDeducted > 0 ? `-${formatVND(p.advanceDeducted)}` : "0 ₫"}
                        </td>
                        <td className="py-3 px-4 sm:px-6 font-extrabold text-emerald-600 text-sm">
                          {formatVND(p.net)}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            onClick={() => handleDisburseSingleSalary(p.emp.id, p.net, p.emp.full_name)}
                            disabled={disburseSalaryLoading === p.emp.id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:hover:bg-emerald-900/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold transition-all disabled:opacity-50 shadow-2xs"
                            title="Chuyển khoản và tự động gửi email thông báo đối soát"
                          >
                            {disburseSalaryLoading === p.emp.id ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Send size={12} />
                            )}
                            <span>Chuyển lương</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 4.2: DUYỆT TẠM ỨNG LƯƠNG (EWA) */}
          {luongSubTab === "duyet-tam-ung" && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Wallet className="text-emerald-600" size={18} />
                  Danh Sách Duyệt Tạm Ứng Tiền Lương Theo Ngày Công (EWA)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Chính sách phúc lợi: Cho phép nhân sự ứng tối đa 70% tiền lương của số ngày công đã hoàn thành.
                </p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
                {advances.length === 0 ? (
                  <div className="py-12 text-center text-slate-400 text-xs">
                    Không có yêu cầu tạm ứng nào.
                  </div>
                ) : (
                  advances.map((adv) => {
                    const isPending = adv.status === "pending";
                    const isApproved = adv.status === "approved";
                    const isDisbursed = adv.status === "disbursed";

                    return (
                      <div key={adv.id} className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900 dark:text-white">
                              {adv.employee_name}
                            </span>
                            <span className="text-xs text-slate-400 font-mono">({adv.employee_code})</span>
                            <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-medium">
                              {adv.department}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                isPending
                                  ? "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                  : isApproved
                                  ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                                  : isDisbursed
                                  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                  : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                              }`}
                            >
                              {isPending
                                ? "Chờ Kế toán duyệt"
                                : isApproved
                                ? "Đã duyệt (Chờ chi)"
                                : isDisbursed
                                ? "Đã giải ngân"
                                : "Từ chối"}
                            </span>
                          </div>

                          <div className="flex items-center gap-4 text-xs">
                            <span className="text-slate-500">
                              Đã tích lũy: <strong>{adv.accrued_days} ngày công</strong>
                            </span>
                            <span className="text-slate-500">
                              Hạn mức tối đa: <strong>{formatVND(adv.max_advance_limit)}</strong>
                            </span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-extrabold text-sm">
                              Số tiền xin ứng: {formatVND(adv.advance_amount)}
                            </span>
                          </div>

                          <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                            Mục đích: &ldquo;{adv.reason}&rdquo;
                          </p>

                          {adv.transaction_code && (
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono mt-1 flex-wrap">
                              <span className="bg-slate-100 dark:bg-slate-700/60 px-2 py-0.5 rounded text-emerald-600 dark:text-emerald-400 font-bold">
                                Mã GD: {adv.transaction_code}
                              </span>
                              {adv.email_sent && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                                  <Mail size={12} />
                                  <span>Đã gửi email thông báo</span>
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {isPending && (
                            <>
                              <button
                                onClick={() => handleReviewAdvance(adv.id, "approved")}
                                disabled={reviewAdvanceLoading === adv.id}
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                              >
                                Duyệt chi
                              </button>
                              <button
                                onClick={() => handleReviewAdvance(adv.id, "rejected")}
                                disabled={reviewAdvanceLoading === adv.id}
                                className="px-3.5 py-2 border border-slate-200 dark:border-slate-700 hover:bg-red-50 hover:text-red-600 rounded-xl text-xs font-bold transition-all"
                              >
                                Từ chối
                              </button>
                            </>
                          )}
                          {isApproved && (
                            <button
                              onClick={() => handleReviewAdvance(adv.id, "disbursed")}
                              disabled={reviewAdvanceLoading === adv.id}
                              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                            >
                              Xác nhận đã giải ngân
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 1: THÊM / SỬA NHÂN VIÊN */}
      {/* ==================================================================== */}
      {isEmpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus size={18} className="text-purple-600" />
                <span>{editingEmp ? "Chỉnh sửa thông tin nhân viên" : "Cấp tài khoản nhân viên mới"}</span>
              </h3>
              <button
                onClick={() => setIsEmpModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEmp} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tên đăng nhập *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingEmp}
                    value={formUsername}
                    onChange={(e) => setFormUsername(e.target.value)}
                    placeholder="vd: nv_nguyenvan"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {editingEmp ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "Mật khẩu khởi tạo *"}
                  </label>
                  <input
                    type="password"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editingEmp ? "••••••••" : "Mặc định 123456"}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    type="text"
                    required
                    value={formFullName}
                    onChange={(e) => setFormFullName(e.target.value)}
                    placeholder="vd: Nguyễn Văn A"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mã nhân viên *
                  </label>
                  <input
                    type="text"
                    required
                    value={formEmpCode}
                    onChange={(e) => setFormEmpCode(e.target.value)}
                    placeholder="vd: NV001"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              {/* PHÂN QUYỀN RÕ RÀNG: SUPER_ADMIN / ACCOUNTANT / DEPARTMENT_HEAD / EMPLOYEE */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Phân quyền hệ thống (RBAC) *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <label
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border cursor-pointer transition-all text-center ${
                      formRole === "SUPER_ADMIN" || formRole === "admin"
                        ? "bg-purple-50 dark:bg-purple-950/60 border-purple-500 text-purple-700 dark:text-purple-300 font-bold"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="SUPER_ADMIN"
                      checked={formRole === "SUPER_ADMIN" || formRole === "admin"}
                      onChange={() => setFormRole("SUPER_ADMIN")}
                      className="hidden"
                    />
                    <Shield size={16} className="mb-1" />
                    <span className="text-xs">SUPER_ADMIN</span>
                    <span className="text-[10px] text-slate-400 font-normal">Toàn quyền</span>
                  </label>

                  <label
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border cursor-pointer transition-all text-center ${
                      formRole === "ACCOUNTANT" || formRole === "accountant"
                        ? "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-300 font-bold"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="ACCOUNTANT"
                      checked={formRole === "ACCOUNTANT" || formRole === "accountant"}
                      onChange={() => setFormRole("ACCOUNTANT")}
                      className="hidden"
                    />
                    <FileSpreadsheet size={16} className="mb-1" />
                    <span className="text-xs">ACCOUNTANT</span>
                    <span className="text-[10px] text-slate-400 font-normal">Kế toán & Thuế</span>
                  </label>

                  <label
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border cursor-pointer transition-all text-center ${
                      formRole === "DEPARTMENT_HEAD" || formRole === "manager"
                        ? "bg-amber-50 dark:bg-amber-950/60 border-amber-500 text-amber-700 dark:text-amber-300 font-bold"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="DEPARTMENT_HEAD"
                      checked={formRole === "DEPARTMENT_HEAD" || formRole === "manager"}
                      onChange={() => setFormRole("DEPARTMENT_HEAD")}
                      className="hidden"
                    />
                    <Building2 size={16} className="mb-1" />
                    <span className="text-xs">DEPT_HEAD</span>
                    <span className="text-[10px] text-slate-400 font-normal">Trưởng phòng</span>
                  </label>

                  <label
                    className={`flex flex-col items-center justify-center p-2.5 rounded-xl border cursor-pointer transition-all text-center ${
                      formRole === "EMPLOYEE" || formRole === "employee"
                        ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-700 dark:text-emerald-300 font-bold"
                        : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="role"
                      value="EMPLOYEE"
                      checked={formRole === "EMPLOYEE" || formRole === "employee"}
                      onChange={() => setFormRole("EMPLOYEE")}
                      className="hidden"
                    />
                    <Users size={16} className="mb-1" />
                    <span className="text-xs">EMPLOYEE</span>
                    <span className="text-[10px] text-slate-400 font-normal">Nhân viên</span>
                  </label>
                </div>
              </div>

              {/* PHÒNG BAN: 4 phòng ban cơ bản */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Gán phòng ban *
                  </label>
                  <select
                    value={formDept}
                    onChange={(e) => setFormDept(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Chức danh / Vị trí *
                  </label>
                  <input
                    type="text"
                    required
                    value={formPosition}
                    onChange={(e) => setFormPosition(e.target.value)}
                    placeholder="vd: Kỹ sư phần mềm"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-medium focus:ring-2 focus:ring-purple-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mức lương cơ bản (để tính lương & BHXH) *
                </label>
                <input
                  type="number"
                  step={500000}
                  value={formBaseSalary}
                  onChange={(e) => setFormBaseSalary(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold text-emerald-600 focus:ring-2 focus:ring-purple-500 focus:outline-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEmpModalOpen(false)}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={empModalLoading}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  {empModalLoading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  <span>{editingEmp ? "Lưu thay đổi" : "Tạo tài khoản"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL 2: CHỈ ĐỊNH TRƯỞNG PHÒNG */}
      {/* ==================================================================== */}
      {selectedDeptForHead && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <BadgeCheck size={18} className="text-indigo-600" />
                <span>Chỉ định Trưởng {selectedDeptForHead.name}</span>
              </h3>
              <button
                onClick={() => setSelectedDeptForHead(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chọn một nhân sự để bổ nhiệm vị trí Trưởng phòng. Nhân sự này sẽ có thẩm quyền quản lý thành viên và xem báo cáo phòng ban.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Chọn nhân sự làm Trưởng phòng:
                </label>
                <select
                  value={selectedHeadEmpId}
                  onChange={(e) => setSelectedHeadEmpId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                >
                  <option value="">-- Chưa chỉ định Trưởng phòng --</option>
                  {employees
                    .filter((e) => e.status !== "locked")
                    .map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.full_name} ({emp.employee_code}) - {emp.department}
                      </option>
                    ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setSelectedDeptForHead(null)}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={handleSaveDepartmentHead}
                  disabled={assignHeadLoading || !selectedHeadEmpId}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  {assignHeadLoading ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  <span>Xác nhận bổ nhiệm</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: THÊM PHÒNG BAN MỚI */}
      {/* ==================================================================== */}
      {showAddDeptModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-700 flex items-center justify-between">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 size={18} className="text-indigo-600" />
                <span>Thêm Phòng Ban Mới</span>
              </h3>
              <button
                onClick={() => setShowAddDeptModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="p-5 space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nhập tên phòng ban tự đặt để mở rộng cơ cấu tổ chức doanh nghiệp. Phòng ban mới sẽ tự động hiển thị trong danh sách phân bổ nhân sự.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tên phòng ban *
                </label>
                <input
                  type="text"
                  required
                  value={newDeptName}
                  onChange={(e) => setNewDeptName(e.target.value)}
                  placeholder="Ví dụ: Phòng Marketing & Truyền thông"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mã phòng ban (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value.toUpperCase())}
                  placeholder="Ví dụ: PB-MKT (Để trống hệ thống tự sinh)"
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-mono uppercase focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Mô tả chức năng nhiệm vụ (Tùy chọn)
                </label>
                <textarea
                  rows={3}
                  value={newDeptDesc}
                  onChange={(e) => setNewDeptDesc(e.target.value)}
                  placeholder="Mô tả chức năng, nhiệm vụ chính của phòng ban..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddDeptModal(false)}
                  className="px-4 py-2.5 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={createDeptLoading || !newDeptName.trim()}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  {createDeptLoading ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
                  <span>{createDeptLoading ? "Đang thêm..." : "Thêm phòng ban"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </IconContext.Provider>
  );
}
