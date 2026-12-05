"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { Smartphone, UserCheck, Wallet, Eraser, Printer } from "lucide-react";
import {
  ShieldCheck,
  UsersThree as Users,
  CalendarCheck as CalendarCheck2,
  FileText,
  Sparkle as Sparkles,
  ArrowRight,
  ArrowLeft,
  ArrowCounterClockwise,
  TrendDown as TrendingDown,
  CurrencyDollar as DollarSign,
  ForkKnife as Utensils,
  TShirt as Shirt,
  PhoneCall,
  Clock,
  Heart,
  GraduationCap,
  DownloadSimple as Download,
  Copy,
  Check,
  WarningCircle as AlertCircle,
  Question as HelpCircle,
  CaretRight as ChevronRight,
  CaretDown as ChevronDown,
  CaretUp as ChevronUp,
  Buildings as Building,
  Scales as Scale,
  User,
  Gift,
  Warning as AlertTriangle,
  Plus,
  Minus,
  Trash,
  UsersThree,
  CheckCircle,
  TrendUp,
  MagnifyingGlass as Search,
  Funnel as Filter,
  X,
  XCircle,
  Bell,
  Paperclip,
  FilePdf,
  ChartBar,
  Table,
  Briefcase,
  Coins,
  Globe,
  CalendarDots,
  Eye,
  Info,
  Lightning,
  Lightbulb,
  FilePlus,
  PaperPlaneTilt,
  UserMinus,
} from "@phosphor-icons/react";
import Decimal from "decimal.js";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import MonthCalendarPicker from "@/components/dung-chung/chon-thang-lich";
import RegionSelector from "@/components/dung-chung/chon-vung-luong";
import { Region, Period } from "@/types/tien-luong";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { useAuth } from "@/hooks/dung-xac-thuc";
import {
  calculateIncomeRestructure,
  optimizeFamilyTax,
  calculateAnnualEqualizer,
  OFFICIAL_TAX_TEMPLATES,
  IncomeRestructureInput,
  IncomeRestructureResult,
  FamilyOptimizerInput,
  FamilyOptimizerResult,
  AnnualEqualizerInput,
  AnnualEqualizerResult,
} from "@/lib/tinh-thue/dong-co-toi-uu-thue";

export interface DependentItem {
  id: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  dependentName: string;
  relationship: "Con dưới 18 tuổi" | "Con theo học ĐH/CĐ" | "Cha/Mẹ hết tuổi LĐ" | "Thân nhân khuyết tật" | "Khác";
  idNumber: string; // CCCD / Mã định danh
  taxCode?: string;
  birthDate: string;
  startDate: string; // YYYY-MM
  status: "ACTIVE" | "PENDING_DOCS" | "EXPIRED";
  documentsStatus: "SUBMITTED" | "MISSING" | "VERIFIED";
  notes?: string;
  attachedFileName?: string;
  attachedFileSize?: string;
}

const INITIAL_DEPENDENTS: DependentItem[] = [
  {
    id: "npt-001",
    employeeCode: "NV004",
    employeeName: "Nguyễn Thành Trung",
    department: "Phòng Kỹ Thuật",
    dependentName: "Nguyễn Minh An",
    relationship: "Con dưới 18 tuổi",
    idNumber: "001201804567",
    taxCode: "8523419082",
    birthDate: "2018-05-12",
    startDate: "2020-01",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Giấy khai sinh bản sao chứng thực",
    attachedFileName: "GKS_NguyenMinhAn_BanSaoCongChung.pdf",
    attachedFileSize: "1.4 MB",
  },
  {
    id: "npt-002",
    employeeCode: "NV004",
    employeeName: "Nguyễn Thành Trung",
    department: "Phòng Kỹ Thuật",
    dependentName: "Nguyễn Thùy Chi",
    relationship: "Con dưới 18 tuổi",
    idNumber: "001202209876",
    birthDate: "2022-09-20",
    startDate: "2022-10",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Giấy khai sinh bản sao chứng thực",
    attachedFileName: "GKS_NguyenThuyChi_CongChung.pdf",
    attachedFileSize: "1.8 MB",
  },
  {
    id: "npt-003",
    employeeCode: "NV001",
    employeeName: "Trần Thị Lan",
    department: "Phòng Kế Toán",
    dependentName: "Lê Thị Mai",
    relationship: "Cha/Mẹ hết tuổi LĐ",
    idNumber: "036160002134",
    taxCode: "8129038472",
    birthDate: "1960-03-15",
    startDate: "2021-01",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Mẹ đẻ - Hết tuổi lao động, không có thu nhập",
    attachedFileName: "CCCD_LeThiMai_XacNhanCuTru.pdf",
    attachedFileSize: "2.1 MB",
  },
  {
    id: "npt-004",
    employeeCode: "NV005",
    employeeName: "Phạm Hoàng Đức",
    department: "Phòng Marketing",
    dependentName: "Phạm Tuấn Kiệt",
    relationship: "Con theo học ĐH/CĐ",
    idNumber: "001200603412",
    birthDate: "2006-11-04",
    startDate: "2026-09",
    status: "PENDING_DOCS",
    documentsStatus: "MISSING",
    notes: "Sinh viên ĐH Bách Khoa - Cần bổ sung Giấy xác nhận sinh viên",
  },
  {
    id: "npt-005",
    employeeCode: "KT001",
    employeeName: "Vũ Mai Hương",
    department: "Phòng Nhân Sự",
    dependentName: "Vũ Văn Hùng",
    relationship: "Cha/Mẹ hết tuổi LĐ",
    idNumber: "030158004521",
    birthDate: "1958-08-22",
    startDate: "2022-03",
    status: "ACTIVE",
    documentsStatus: "VERIFIED",
    notes: "Cha đẻ - Không có lương hưu/thu nhập",
    attachedFileName: "CCCD_VuVanHung_XacNhanThuNhap.pdf",
    attachedFileSize: "1.2 MB",
  },
];

const COMPANY_EMPLOYEES = [
  { code: "NV004", name: "Nguyễn Thành Trung", department: "Phòng Kỹ Thuật" },
  { code: "NV001", name: "Trần Thị Lan", department: "Phòng Kế Toán" },
  { code: "NV005", name: "Phạm Hoàng Đức", department: "Phòng Marketing" },
  { code: "KT001", name: "Vũ Mai Hương", department: "Phòng Nhân Sự" },
];

export default function TaxOptimizationPage() {
  const { user } = useAuth();
  const isAdminOrAccountant = Boolean(
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN" ||
    user?.role === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  const currentEmpCode = user?.employee_code || "NV004";
  const currentEmpName = user?.full_name || user?.username || "Nguyễn Thành Trung";

  // Tự động tải và áp dụng mức lương thực tế theo tháng của nhân viên từ ERP
  const [actualEmployeeSalary, setActualEmployeeSalary] = useState<number>(12000000);
  const [eqInput, setEqInput] = useState<AnnualEqualizerInput>({
    baseMonthlySalary: 12000000,
    region: "I" as Region,
    dependents: 0,
    period: "H1_2026" as Period,
    thirteenthMonthBonus: 12000000,
    performanceBonus: 0,
    bonusMonth: 12,
    secondaryIncome: 0,
    secondaryTaxWithheld: 0,
  });

  useEffect(() => {
    let isMounted = true;
    async function loadActualEmployeeSalary() {
      try {
        const res = await fetch("/api/nhan-vien", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.employees)) {
            const current = data.employees.find(
              (e: { employee_code?: string; username?: string }) =>
                e.employee_code === currentEmpCode || e.username === user?.username
            );
            if (current && isMounted) {
              const salary = Number(current.base_salary || current.salary || 12000000);
              setActualEmployeeSalary(salary);
              // Tự động áp dụng lương thực tế của nhân viên vào các ô tính toán
              setEqInput((prev) => ({
                ...prev,
                baseMonthlySalary: salary,
                thirteenthMonthBonus: salary,
              }));
            }
          }
        }
      } catch {
        // Fallback default
      }
    }
    loadActualEmployeeSalary();
    return () => {
      isMounted = false;
    };
  }, [currentEmpCode, user?.username]);

  const [activeTab, setActiveTab] = useState<
    "dependents" | "restructure" | "family" | "equalizer"
  >("dependents");

  // Lắng nghe query param tab từ URL (ví dụ: /toi-uu-thue?tab=restructure)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (
        tabParam === "dependents" ||
        tabParam === "restructure" ||
        tabParam === "family" ||
        tabParam === "equalizer"
      ) {
        setActiveTab(tabParam);
      }
    }
  }, []);
  const [isDownloadCenterOpen, setIsDownloadCenterOpen] = useState(false);
  const [downloadModalTab, setDownloadModalTab] = useState<"templates" | "checklist">("templates");

  // ============================================================================
  // STATE CÔNG CỤ 3: QUẢN LÝ NGƯỜI PHỤ THUỘC (NPT) & TỐI ƯU GIẢM TRỪ
  // ============================================================================
  const [dependents, setDependents] = useState<DependentItem[]>(INITIAL_DEPENDENTS);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "ACTIVE" | "PENDING_DOCS" | "EXPIRED">("ALL");
  const [filterDepartment, setFilterDepartment] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isChecklistCollapsed, setIsChecklistCollapsed] = useState(false);

  // Tải danh sách người phụ thuộc từ API dùng chung (đồng bộ cùng Bảng lương)
  useEffect(() => {
    let isMounted = true;
    async function loadDependents() {
      try {
        const res = await fetch("/api/nguoi-phu-thuoc", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.dependents) && isMounted) {
            setDependents(data.dependents);
          }
        }
      } catch (err) {
        console.warn("Lỗi tải NPT từ API:", err);
      }
    }
    loadDependents();
    return () => {
      isMounted = false;
    };
  }, []);

  // Thước đo mức tiết kiệm thuế hàng tháng (Interactive Savings Meter)
  const [selectedBracketIndex, setSelectedBracketIndex] = useState(3); // Bậc 4: 20%
  const [savingsNptCount, setSavingsNptCount] = useState(1);

  // Form đăng ký NPT mới
  const [newDepForm, setNewDepForm] = useState({
    employeeCode: isAdminOrAccountant ? "NV004" : currentEmpCode,
    dependentName: "",
    relationship: "Con dưới 18 tuổi" as DependentItem["relationship"],
    idNumber: "",
    taxCode: "",
    birthDate: "",
    startDate: "2026-10",
    hasDocuments: true,
    notes: "",
    attachedFileName: "",
    attachedFileSize: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [actionSuccessMsg, setActionSuccessMsg] = useState<string | null>(null);
  const [viewingDependent, setViewingDependent] = useState<DependentItem | null>(null);

  // Nhắc nộp bổ sung hồ sơ NPT (khi còn thiếu giấy tờ)
  const handleRemindDocs = (item: DependentItem) => {
    setActionSuccessMsg(
      `🔔 Đã gửi thông báo nhắc nhở nhân sự ${item.employeeName} (${item.employeeCode}) bổ sung hồ sơ chứng minh cho NPT "${item.dependentName}"!`
    );
    setTimeout(() => setActionSuccessMsg(null), 4500);
  };

  // Xác nhận đã nhận đủ giấy tờ (chuyển sang SUBMITTED - Sẵn sàng phê duyệt)
  const handleMarkDocumentsSubmitted = async (id: string) => {
    const current = dependents.find((item) => item.id === id);
    if (!current) return;
    const nextItem: DependentItem = { ...current, documentsStatus: "SUBMITTED" };
    try {
      const res = await fetch("/api/nguoi-phu-thuoc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextItem),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || json.success === false) {
        alert(json.message || json.error || "Không thể cập nhật trạng thái hồ sơ người phụ thuộc.");
        return;
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lỗi kết nối khi lưu trạng thái hồ sơ.");
      return;
    }

    setDependents((prev) => prev.map((item) => (item.id === id ? nextItem : item)));
    setActionSuccessMsg("✓ Đã tiếp nhận đủ hồ sơ giấy tờ! Trạng thái chuyển sang: Sẵn sàng phê duyệt.");
    setTimeout(() => setActionSuccessMsg(null), 4000);
    setViewingDependent((prev) =>
      prev && prev.id === id ? { ...prev, documentsStatus: "SUBMITTED" } : prev
    );
  };

  // Duyệt hồ sơ NPT (Admin / Kế toán - Chỉ duyệt khi đã nộp đủ hồ sơ)
  const handleApproveDocs = async (id: string) => {
    const current = dependents.find((item) => item.id === id);
    if (!current) return;
    const nextItem: DependentItem = { ...current, status: "ACTIVE", documentsStatus: "VERIFIED" };
    try {
      const res = await fetch("/api/nguoi-phu-thuoc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextItem),
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || json.success === false) {
        alert(json.message || json.error || "Không thể phê duyệt hồ sơ người phụ thuộc.");
        return;
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lỗi kết nối khi phê duyệt hồ sơ.");
      return;
    }

    setDependents((prev) => prev.map((item) => (item.id === id ? nextItem : item)));
    setActionSuccessMsg("✓ Đã xác nhận hồ sơ hợp lệ và kích hoạt giảm trừ NPT thành công!");
    setTimeout(() => setActionSuccessMsg(null), 4000);
    setViewingDependent((prev) =>
      prev && prev.id === id ? { ...prev, status: "ACTIVE", documentsStatus: "VERIFIED" } : prev
    );
  };

  // Xóa NPT khỏi danh sách
  const handleDeleteDependent = async (id: string) => {
    if (!confirm("Bạn có chắc chắn muốn xóa người phụ thuộc này khỏi danh sách?")) {
      return;
    }
    try {
      const res = await fetch(`/api/nguoi-phu-thuoc?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = (await res.json().catch(() => ({}))) as { success?: boolean; error?: string; message?: string };
      if (!res.ok || json.success === false) {
        alert(json.message || json.error || "Không thể xóa người phụ thuộc khỏi hệ thống.");
        return;
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Lỗi kết nối khi xóa người phụ thuộc.");
      return;
    }

    setDependents((prev) => prev.filter((item) => item.id !== id));
    setActionSuccessMsg("Đã xóa người phụ thuộc khỏi danh sách!");
    setTimeout(() => setActionSuccessMsg(null), 3000);
    if (viewingDependent?.id === id) {
      setViewingDependent(null);
    }
  };

  // Submit đăng ký NPT mới
  const handleCreateDependent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!newDepForm.dependentName.trim()) {
      setFormError("Vui lòng nhập họ và tên người phụ thuộc.");
      return;
    }
    if (!newDepForm.idNumber.trim()) {
      setFormError("Vui lòng nhập số CCCD hoặc mã định danh cá nhân.");
      return;
    }
    if (newDepForm.idNumber.trim().length !== 12) {
      setFormError("Số CCCD / Mã định danh cá nhân phải có đúng 12 chữ số.");
      return;
    }
    if (newDepForm.taxCode.trim() && newDepForm.taxCode.trim().length !== 10) {
      setFormError("Mã số thuế NPT (nếu có) phải có đúng 10 chữ số.");
      return;
    }
    if (!newDepForm.birthDate) {
      setFormError("Vui lòng chọn ngày tháng năm sinh.");
      return;
    }
    if (!newDepForm.startDate) {
      setFormError("Vui lòng chọn tháng bắt đầu tính giảm trừ.");
      return;
    }

    const emp = COMPANY_EMPLOYEES.find((item) => item.code === newDepForm.employeeCode) || {
      code: currentEmpCode,
      name: currentEmpName,
      department: "Phòng Kỹ Thuật",
    };

    const newDep: DependentItem = {
      id: `npt-${Date.now()}`,
      employeeCode: emp.code,
      employeeName: emp.name,
      department: emp.department,
      dependentName: newDepForm.dependentName.trim(),
      relationship: newDepForm.relationship,
      idNumber: newDepForm.idNumber.trim(),
      taxCode: newDepForm.taxCode.trim() || undefined,
      birthDate: newDepForm.birthDate,
      startDate: newDepForm.startDate,
      status: newDepForm.hasDocuments ? "ACTIVE" : "PENDING_DOCS",
      documentsStatus: newDepForm.hasDocuments ? "VERIFIED" : "MISSING",
      notes: newDepForm.notes.trim() || undefined,
      attachedFileName: newDepForm.attachedFileName || undefined,
      attachedFileSize: newDepForm.attachedFileSize || undefined,
    };

    try {
      const res = await fetch("/api/nguoi-phu-thuoc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newDep),
      });
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        message?: string;
        data?: DependentItem;
        dependent?: DependentItem;
      };
      if (!res.ok || json.success === false) {
        setFormError(json.message || json.error || "Không thể lưu người phụ thuộc lên máy chủ.");
        return;
      }
      const savedItem: DependentItem = json.dependent || json.data || newDep;
      setDependents((prev) => [savedItem, ...prev.filter((item) => item.id !== savedItem.id)]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Lỗi kết nối khi lưu người phụ thuộc.");
      return;
    }

    setIsAddModalOpen(false);
    setNewDepForm({
      employeeCode: isAdminOrAccountant ? "NV004" : currentEmpCode,
      dependentName: "",
      relationship: "Con dưới 18 tuổi",
      idNumber: "",
      taxCode: "",
      birthDate: "",
      startDate: "2026-10",
      hasDocuments: true,
      notes: "",
      attachedFileName: "",
      attachedFileSize: "",
    });
    setActionSuccessMsg(`Đã đăng ký thành công người phụ thuộc "${newDep.dependentName}"!`);
    setTimeout(() => setActionSuccessMsg(null), 4000);
  };

  // Danh sách NPT hiển thị theo RBAC và Bộ lọc
  const filteredDependents = useMemo(() => {
    return dependents.filter((item) => {
      // Phân quyền: Nhân viên thường CHỈ xem NPT của chính mình
      if (!isAdminOrAccountant && item.employeeCode !== currentEmpCode) {
        return false;
      }
      if (filterStatus !== "ALL" && item.status !== filterStatus) {
        return false;
      }
      if (isAdminOrAccountant && filterDepartment !== "ALL" && item.department !== filterDepartment) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.dependentName.toLowerCase().includes(q);
        const matchEmp =
          item.employeeName.toLowerCase().includes(q) ||
          item.employeeCode.toLowerCase().includes(q);
        const matchId = item.idNumber.includes(q);
        if (!matchName && !matchEmp && !matchId) return false;
      }
      return true;
    });
  }, [dependents, isAdminOrAccountant, currentEmpCode, filterStatus, filterDepartment, searchQuery]);

  // Thống kê thẻ KPI
  const statsScopeList = useMemo(() => {
    return isAdminOrAccountant
      ? dependents
      : dependents.filter((d) => d.employeeCode === currentEmpCode);
  }, [dependents, isAdminOrAccountant, currentEmpCode]);

  const totalNpt = statsScopeList.length;
  const activeNpt = statsScopeList.filter((d) => d.status === "ACTIVE").length;
  const pendingNpt = statsScopeList.filter((d) => d.status === "PENDING_DOCS").length;
  const totalMonthlyDeduction = activeNpt * TAX_RULES.DEPENDENT_DEDUCTION;

  // Thước đo mức tiết kiệm thuế hàng tháng (Meter)
  const currentBracket =
    TAX_RULES.DEPENDENT_SAVINGS_BY_BRACKET[selectedBracketIndex] ||
    TAX_RULES.DEPENDENT_SAVINGS_BY_BRACKET[3];
  const meterMonthlySavings =
    savingsNptCount * TAX_RULES.DEPENDENT_DEDUCTION * currentBracket.rate;
  const meterYearlySavings = meterMonthlySavings * 12;
  const maxBracketSavings = savingsNptCount * TAX_RULES.DEPENDENT_DEDUCTION * 0.35;
  const savingsPercentage = Math.round((meterMonthlySavings / maxBracketSavings) * 100);

  // Tự động đồng bộ số lượng NPT trong thước đo với số NPT đang giảm trừ thực tế của nhân sự
  useEffect(() => {
    if (activeNpt > 0) {
      setSavingsNptCount(Math.min(activeNpt, 5));
      setEqInput((prev) => ({ ...prev, dependents: activeNpt }));
    }
  }, [activeNpt]);

  // ============================================================================
  // PRESET BENCHMARKS CHUẨN ĐỂ LOẠI BỎ HOÀN TOÀN BẪY ZERO-STATE CHẾT
  // ============================================================================
  const RESTRUCTURE_PRESETS = useMemo(
    () => ({
      EMPLOYEE_12M: {
        baseSalary: 12000000,
        region: "I" as Region,
        dependents: 2,
        period: "H1_2026" as Period,
        lunchAllowance: 730000,
        isCompanyMeal: false,
        uniformAllowance: 416667,
        telephoneTravelAllowance: 500000,
        otNormalHours: 0,
        otWeekendHours: 0,
        otHolidayHours: 0,
        voluntaryPension: 0,
        charityDonation: 0,
        studyAndResearchFund: 0,
      },
      BASIC_20M: {
        baseSalary: 20000000,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        lunchAllowance: 730000,
        isCompanyMeal: false,
        uniformAllowance: 416667,
        telephoneTravelAllowance: 500000,
        otNormalHours: 4,
        otWeekendHours: 0,
        otHolidayHours: 0,
        voluntaryPension: 0,
        charityDonation: 0,
        studyAndResearchFund: 0,
      },
      POPULAR_35M: {
        baseSalary: 35000000,
        region: "I" as Region,
        dependents: 1,
        period: "H1_2026" as Period,
        lunchAllowance: 730000,
        isCompanyMeal: false,
        uniformAllowance: 416667,
        telephoneTravelAllowance: 1000000,
        otNormalHours: 8,
        otWeekendHours: 0,
        otHolidayHours: 0,
        voluntaryPension: 1000000,
        charityDonation: 0,
        studyAndResearchFund: 0,
      },
      MANAGEMENT_50M: {
        baseSalary: 50000000,
        region: "I" as Region,
        dependents: 2,
        period: "H1_2026" as Period,
        lunchAllowance: 1200000,
        isCompanyMeal: false,
        uniformAllowance: 500000,
        telephoneTravelAllowance: 2500000,
        otNormalHours: 10,
        otWeekendHours: 0,
        otHolidayHours: 0,
        voluntaryPension: 1000000,
        charityDonation: 500000,
        studyAndResearchFund: 500000,
      },
      ZERO: {
        baseSalary: 0,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        lunchAllowance: 0,
        isCompanyMeal: false,
        uniformAllowance: 0,
        telephoneTravelAllowance: 0,
        otNormalHours: 0,
        otWeekendHours: 0,
        otHolidayHours: 0,
        voluntaryPension: 0,
        charityDonation: 0,
        studyAndResearchFund: 0,
      },
    }),
    []
  );

  const FAMILY_PRESETS = useMemo(
    () => ({
      PAIR_12_18: {
        husbandGross: 12000000,
        husbandRegion: "I" as Region,
        wifeGross: 18000000,
        wifeRegion: "I" as Region,
        totalDependents: 2,
        period: "H1_2026" as Period,
      },
      PAIR_15_20: {
        husbandGross: 15000000,
        husbandRegion: "I" as Region,
        wifeGross: 20000000,
        wifeRegion: "I" as Region,
        totalDependents: 1,
        period: "H1_2026" as Period,
      },
      PAIR_20_25: {
        husbandGross: 20000000,
        husbandRegion: "I" as Region,
        wifeGross: 25000000,
        wifeRegion: "I" as Region,
        totalDependents: 2,
        period: "H1_2026" as Period,
      },
      PAIR_30_35: {
        husbandGross: 30000000,
        husbandRegion: "I" as Region,
        wifeGross: 35000000,
        wifeRegion: "I" as Region,
        totalDependents: 2,
        period: "H1_2026" as Period,
      },
      PAIR_30_15: {
        husbandGross: 30000000,
        husbandRegion: "I" as Region,
        wifeGross: 15000000,
        wifeRegion: "I" as Region,
        totalDependents: 1,
        period: "H1_2026" as Period,
      },
      PAIR_45_25: {
        husbandGross: 45000000,
        husbandRegion: "I" as Region,
        wifeGross: 25000000,
        wifeRegion: "I" as Region,
        totalDependents: 2,
        period: "H1_2026" as Period,
      },
      PAIR_60_35: {
        husbandGross: 60000000,
        husbandRegion: "I" as Region,
        wifeGross: 35000000,
        wifeRegion: "I" as Region,
        totalDependents: 3,
        period: "H1_2026" as Period,
      },
      ZERO: {
        husbandGross: 0,
        husbandRegion: "I" as Region,
        wifeGross: 0,
        wifeRegion: "I" as Region,
        totalDependents: 0,
        period: "H1_2026" as Period,
      },
    }),
    []
  );

  const EQUALIZER_PRESETS = useMemo(
    () => ({
      BONUS_1M: {
        baseMonthlySalary: 12000000,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 12000000,
        performanceBonus: 0,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
      BONUS_3M: {
        baseMonthlySalary: 12000000,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 12000000,
        performanceBonus: 24000000,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
      EVEN_12M: {
        baseMonthlySalary: 12000000,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 0,
        performanceBonus: 0,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
      ZERO: {
        baseMonthlySalary: 0,
        region: "I" as Region,
        dependents: 0,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 0,
        performanceBonus: 0,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
    }),
    []
  );

  // ============================================================================
  // STATE 1: TÁI CƠ CẤU THU NHẬP & PHÚC LỢI MIỄN THUẾ
  // ============================================================================
  const [resInput, setResInput] = useState<IncomeRestructureInput>(
    !isAdminOrAccountant ? RESTRUCTURE_PRESETS.EMPLOYEE_12M : RESTRUCTURE_PRESETS.POPULAR_35M
  );
  const [selectedResPreset, setSelectedResPreset] = useState<
    "12M" | "20M" | "35M" | "50M" | "CUSTOM"
  >(!isAdminOrAccountant ? "12M" : "35M");
  const [showAdvancedDeductions, setShowAdvancedDeductions] = useState<boolean>(false);
  const [selectedSimulatedEmpCode, setSelectedSimulatedEmpCode] = useState<string>("");
  const [isPrintProposalModalOpen, setIsPrintProposalModalOpen] = useState<boolean>(false);
  const [restructureMobileTab, setRestructureMobileTab] = useState<"after" | "before" | "both">("after");
  const resResult = useMemo(() => calculateIncomeRestructure(resInput), [resInput]);

  const actualNetGain = useMemo(() => {
    if (!resResult) return 0;
    const after = new Decimal(resResult.netIncomeAfter || 0);
    const before = new Decimal(resResult.netIncomeBefore || 0);
    const diff = after.minus(before);
    return diff.greaterThan(0) ? diff.toNumber() : 0;
  }, [resResult]);

  // Tính chi phí Bảo hiểm Doanh nghiệp trích nộp (21.5%) & Tổng chi phí nhân sự
  const employerCost = useMemo(() => {
    const base = new Decimal(resInput.baseSalary || 0);
    const capBHXH = new Decimal(46800000); // 20 * 2.340.000đ (mức lương cơ sở 2024-2026)
    const capBHTN = new Decimal(106200000); // 20 * 5.310.000đ (lương tối thiểu vùng I)
    const insuredBaseBHXH = Decimal.min(base, capBHXH);
    const insuredBaseBHTN = Decimal.min(base, capBHTN);
    // BHXH 17.5% + BHYT 3% + BHTNLĐ 0.5% = 21%
    // BHTN 1%
    const employerInsurance = insuredBaseBHXH.times(0.21).plus(insuredBaseBHTN.times(0.01)).round();
    const totalCost = new Decimal(resResult.totalGrossIncome).plus(employerInsurance);
    return {
      employerInsurance: employerInsurance.toNumber(),
      totalCost: totalCost.toNumber(),
    };
  }, [resInput.baseSalary, resResult.totalGrossIncome]);

  const handleSelectSimulatedEmployee = (code: string) => {
    setSelectedSimulatedEmpCode(code);
    if (!code) return;
    const emp = COMPANY_EMPLOYEES.find((e) => e.code === code);
    const empDepsCount = dependents.filter((d) => d.employeeCode === code).length;
    let base = 35000000;
    let preset: "12M" | "20M" | "35M" | "50M" | "CUSTOM" = "35M";
    if (code === "NV004") {
      base = 12000000;
      preset = "12M";
    } else if (code === "NV001") {
      base = 25000000;
      preset = "CUSTOM";
    } else if (code === "NV005") {
      base = 45000000;
      preset = "50M";
    }
    setResInput({
      ...resInput,
      baseSalary: base,
      dependents: empDepsCount,
    });
    setSelectedResPreset(preset);
    setActionSuccessMsg(`Đã nạp hồ sơ nhân sự ${emp?.name || code}: Lương ${formatVND(base)} & ${empDepsCount} NPT`);
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const taxSavingsPercent = useMemo(() => {
    if (!resResult || resResult.taxAmountBefore <= 0) return null;
    const before = new Decimal(resResult.taxAmountBefore);
    const after = new Decimal(resResult.taxAmountAfter);
    const diff = before.minus(after);
    if (diff.lessThanOrEqualTo(0)) return null;
    const pct = diff.dividedBy(before).times(100);
    return pct.greaterThanOrEqualTo(99.95) ? "100" : pct.toFixed(1);
  }, [resResult]);

  const hasAdvancedDeductions = useMemo(() => {
    return (
      (resInput.voluntaryPension || 0) > 0 ||
      (resInput.charityDonation || 0) > 0 ||
      (resInput.studyAndResearchFund || 0) > 0
    );
  }, [resInput.voluntaryPension, resInput.charityDonation, resInput.studyAndResearchFund]);

  const totalAdvancedDeductions = useMemo(() => {
    return (
      (resInput.voluntaryPension || 0) +
      (resInput.charityDonation || 0) +
      (resInput.studyAndResearchFund || 0)
    );
  }, [resInput.voluntaryPension, resInput.charityDonation, resInput.studyAndResearchFund]);

  const handleCalculateRestructure = () => {
    setActionSuccessMsg("Đã cập nhật mô phỏng tối ưu hóa cấu trúc lương thành công!");
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handleLoadSampleRestructure = () => {
    setResInput(RESTRUCTURE_PRESETS.POPULAR_35M);
    setSelectedResPreset("35M");
  };

  // ============================================================================
  // STATE 2: TỐI ƯU THUẾ CHO GIA ĐÌNH / CẶP ĐÔI (Mặc định 45Tr & 25Tr, 2 NPT)
  // ============================================================================
  const [famInput, setFamInput] = useState<FamilyOptimizerInput>(
    !isAdminOrAccountant ? FAMILY_PRESETS.PAIR_12_18 : FAMILY_PRESETS.PAIR_45_25
  );
  const [selectedFamPreset, setSelectedFamPreset] = useState<
    "12_18" | "15_20" | "20_25" | "30_35" | "30_15" | "45_25" | "60_35" | "CUSTOM"
  >(!isAdminOrAccountant ? "12_18" : "20_25");
  const famResult = useMemo(() => optimizeFamilyTax(famInput), [famInput]);
  const [showFamilyMatrix, setShowFamilyMatrix] = useState(false);

  const handleCalculateFamily = () => {
    setActionSuccessMsg("Đã tìm phương án phân bổ người phụ thuộc tối ưu nhất cho gia đình!");
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handleLoadSampleFamily = () => {
    if (!isAdminOrAccountant) {
      setFamInput(FAMILY_PRESETS.PAIR_12_18);
      setSelectedFamPreset("12_18");
    } else {
      setFamInput(FAMILY_PRESETS.PAIR_45_25);
      setSelectedFamPreset("45_25");
    }
  };

  // ============================================================================
  // STATE 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (Mặc định 35Tr + Thưởng Tết)
  // ============================================================================
  const [selectedEqPreset, setSelectedEqPreset] = useState<
    "1M" | "3M" | "EVEN" | "CUSTOM"
  >("1M");
  const eqResult = useMemo(() => calculateAnnualEqualizer(eqInput), [eqInput]);
  const [equalizerViewMode, setEqualizerViewMode] = useState<"chart" | "grid">("chart");

  const handleCalculateEqualizer = () => {
    setActionSuccessMsg("Đã tính toán dự phóng quyết toán và dòng tiền 12 tháng!");
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handleLoadSampleEqualizer = () => {
    setEqInput({
      baseMonthlySalary: actualEmployeeSalary,
      region: "I" as Region,
      dependents: activeNpt,
      period: "H1_2026" as Period,
      thirteenthMonthBonus: actualEmployeeSalary,
      performanceBonus: 0,
      bonusMonth: 12,
      secondaryIncome: 0,
      secondaryTaxWithheld: 0,
    });
    setSelectedEqPreset("1M");
  };

  // ============================================================================
  // STATE 4: BIỂU MẪU & SAO CHÉP
  // ============================================================================
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDownloadDoc = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    URL.revokeObjectURL(url);
    document.body.removeChild(link);
  };

  return (
    <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-4 sm:py-6 space-y-6 sm:space-y-8 pb-24 lg:pb-8">
      {/* HEADER DESKTOP (ẨN TRÊN MOBILE ĐỂ TỐI ƯU KHÔNG GIAN) */}
      <div className="hidden lg:block text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
          <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>Hệ Thống Hoạch Định Thuế Chuyên Sâu 2026</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Chiến Lược Tối Ưu Thuế TNCN Hợp Pháp
        </h1>
      </div>

      {/* TABS ĐIỀU HƯỚNG 4 CÔNG CỤ HOẠCH ĐỊNH & THƯ VIỆN BIỂU MẪU */}
      <div className="hidden lg:flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 w-full max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl mx-auto">
        <div className="flex p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 flex-1 overflow-x-auto gap-1.5">
          <button
            onClick={() => setActiveTab("dependents")}
            className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "dependents"
                ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <UsersThree size={16} />
            <span>Người Phụ Thuộc (NPT)</span>
          </button>

          <button
            onClick={() => setActiveTab("restructure")}
            className={`flex-1 min-w-[160px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "restructure"
                ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <ShieldCheck size={16} />
            <span>Thu Nhập Miễn Thuế</span>
          </button>

          <button
            onClick={() => setActiveTab("family")}
            className={`flex-1 min-w-[160px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "family"
                ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Heart size={16} />
            <span>Tối Ưu Cặp Đôi / Gia Đình</span>
          </button>

          <button
            onClick={() => setActiveTab("equalizer")}
            className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === "equalizer"
                ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
            }`}
          >
            <Scale size={16} />
            <span>Dự Tính Quyết Toán Năm</span>
          </button>
        </div>

        {/* Nút mở nhanh Thư Viện Biểu Mẫu (Download Center) */}
        <button
          type="button"
          onClick={() => {
            setDownloadModalTab("templates");
            setIsDownloadCenterOpen(true);
          }}
          className="px-4 py-2.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 border border-slate-200 dark:border-slate-700 hover:border-emerald-300 dark:hover:border-emerald-700 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer shrink-0"
          title="Tải về các biểu mẫu chuẩn và checklist hồ sơ của Tổng cục Thuế"
        >
          <Download size={16} className="text-emerald-600 dark:text-emerald-400" />
          <span>Thư Viện Biểu Mẫu</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-mono font-bold">
            3 Mẫu
          </span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 0: QUẢN LÝ NGƯỜI PHỤ THUỘC (NPT) & TỐI ƯU GIẢM TRỪ GIA CẢNH      */}
      {/* ==================================================================== */}
      {activeTab === "dependents" && (
        <div className="space-y-6 pb-32 sm:pb-8 animate-in fade-in duration-150">
          {/* Thông báo thao tác thành công */}
          {actionSuccessMsg && (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
              <CheckCircle size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-semibold">{actionSuccessMsg}</p>
            </div>
          )}

          {/* Banner phân quyền RBAC */}
          <div className="p-4 sm:p-5 rounded-3xl bg-slate-50 dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="size-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-emerald-500/20">
                <UsersThree size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    {isAdminOrAccountant
                      ? "Quản Lý Người Phụ Thuộc (NPT) Toàn Công Ty"
                      : `Hồ Sơ Giảm Trừ NPT — ${currentEmpName} (${currentEmpCode})`}
                  </h2>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isAdminOrAccountant
                        ? "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800"
                        : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                    }`}
                  >
                    {isAdminOrAccountant ? "Quản trị viên / Kế toán" : "Cá nhân"}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <Plus size={16} />
              <span>Đăng ký NPT mới</span>
            </button>
          </div>

          {/* 4 Thẻ KPI Tổng quan */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tổng Người Phụ Thuộc
                </p>
                <p className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 tabular-nums">
                  {totalNpt} <span className="text-xs font-normal text-slate-500">người</span>
                </p>
              </div>
              <div className="size-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-teal-600 dark:text-teal-400 flex items-center justify-center">
                <UsersThree size={22} />
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Đang Giảm Trừ (Active)
                </p>
                <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
                  {activeNpt} <span className="text-xs font-normal text-slate-500">hồ sơ</span>
                </p>
                <p className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 mt-0.5">
                  Đã nộp đủ chứng từ
                </p>
              </div>
              <div className="size-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle size={22} />
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Chờ Bổ Sung Hồ Sơ
                </p>
                <p className={`text-2xl font-extrabold mt-1 tabular-nums ${
                  pendingNpt > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-slate-800 dark:text-slate-200"
                }`}>
                  {pendingNpt} <span className="text-xs font-normal text-slate-500">hồ sơ</span>
                </p>
                <p className={`text-[11px] mt-0.5 ${
                  pendingNpt > 0
                    ? "text-amber-600/80 dark:text-amber-400/80 font-medium"
                    : "text-slate-500 dark:text-slate-400"
                }`}>
                  {pendingNpt > 0 ? "Cần nộp giấy tờ xác minh" : "Hồ sơ đã đầy đủ"}
                </p>
              </div>
              <div className={`size-11 rounded-2xl flex items-center justify-center border border-slate-200/80 dark:border-slate-700/80 ${
                pendingNpt > 0
                  ? "bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-400"
              }`}>
                {pendingNpt > 0 ? <AlertCircle size={22} /> : <CheckCircle size={22} />}
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Tổng Mức Giảm Trừ/Tháng
                </p>
                <p className="text-xl sm:text-2xl font-extrabold text-blue-600 dark:text-blue-400 mt-1 tabular-nums font-mono">
                  {formatVND(totalMonthlyDeduction)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  4.400.000 đ/người/tháng
                </p>
              </div>
              <div className="size-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <ShieldCheck size={22} weight="bold" />
              </div>
            </div>
          </div>

          {/* Thước Đo Mức Thuế Tiết Kiệm Hàng Tháng (Interactive Savings Meter) */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Coins size={20} className="text-emerald-600" />
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Thước Đo Mức Tiết Kiệm Thuế TNCN
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Mức tiết kiệm thực tế dựa trên Bậc thuế thu nhập chịu thuế cao nhất của người nộp thuế (từ 5% đến 35%).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Số NPT:
                </span>
                <div className="flex bg-slate-100 dark:bg-slate-700 p-1 rounded-xl gap-1">
                  {[1, 2, 3, 4, 5].map((count) => {
                    const isCurrentActual = !isAdminOrAccountant && activeNpt > 0 && activeNpt === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setSavingsNptCount(count)}
                        className={`relative min-w-[34px] h-[32px] sm:min-w-[38px] sm:h-[34px] px-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center justify-center ${
                          savingsNptCount === count
                            ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-sm ring-1 ring-emerald-500/30"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                        title={isCurrentActual ? `Hồ sơ thực tế của bạn (${count} NPT)` : `Mô phỏng ${count} người phụ thuộc`}
                      >
                        <span>{count}</span>
                        {isCurrentActual && (
                          <span
                            className="absolute -top-1 -right-1 size-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-800"
                            title="Số NPT thực tế đang giảm trừ"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bố cục 2 nửa: Bên trái (Tổng tiền tiết kiệm) & Bên phải (Thước đo lũy tiến 7 bậc) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* NỬA TRÁI: Thẻ hiển thị Tổng tiền thuế tiết kiệm (Focal Point: Số to, in đậm, nổi bật) */}
              <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                      <TrendUp size={14} weight="bold" className="text-emerald-600 dark:text-emerald-400" />
                      TỔNG TIỀN THUẾ TIẾT KIỆM
                    </span>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {savingsNptCount} người phụ thuộc
                    </span>
                  </div>

                  {/* Mỗi tháng */}
                  <div className="space-y-1 mb-5">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wide">
                      Tiết kiệm mỗi tháng:
                    </p>
                    <div className="flex items-baseline gap-2">
                      <span className="text-3xl sm:text-4xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums font-mono tracking-tight">
                        {formatVND(meterMonthlySavings)}
                      </span>
                      <span className="text-sm font-bold text-emerald-600/90">/tháng</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Công thức: {savingsNptCount} NPT × 4.400.000đ × {(currentBracket.rate * 100).toFixed(0)}%
                    </p>
                  </div>
                </div>

                {/* Tích lũy cả năm */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      Tích lũy cả năm (12 tháng):
                    </p>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 font-mono">
                      +12 tháng
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tabular-nums font-mono tracking-tight">
                      {formatVND(meterYearlySavings)}
                    </span>
                    <span className="text-xs font-bold text-slate-500">/năm</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    Khoản tiền tích lũy trực tiếp vào thực nhận hàng năm của người lao động.
                  </p>
                </div>
              </div>

              {/* NỬA PHẢI: Thước đo lũy tiến 7 bậc hiển thị trực quan mức biên độ thuế được tối ưu */}
              <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Bậc thuế thu nhập chịu thuế cao nhất của bạn:
                    </label>
                    <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                      Đang chọn: Bậc {currentBracket.bracket} ({(currentBracket.rate * 100).toFixed(0)}%)
                    </span>
                  </div>

                  {/* 7 nút bậc thuế */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-7 gap-2">
                    {TAX_RULES.BRACKETS_7.map((b, idx) => {
                      const isSelected = selectedBracketIndex === idx;
                      return (
                        <button
                          key={b.bracket}
                          type="button"
                          onClick={() => setSelectedBracketIndex(idx)}
                          className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                            idx === 6 ? "col-span-2 sm:col-span-1 xl:col-span-1" : ""
                          } ${
                            isSelected
                              ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 dark:text-emerald-100 shadow-xs"
                              : "bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                              <span>Bậc {b.bracket}</span>
                              {isSelected && <Check size={11} weight="bold" className="text-emerald-600 dark:text-emerald-400" />}
                            </span>
                            <span
                              className={`text-xs font-extrabold ${
                                isSelected
                                  ? "text-emerald-700 dark:text-emerald-400"
                                  : "text-slate-700 dark:text-slate-300"
                              }`}
                            >
                              {(b.rate * 100).toFixed(0)}%
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-1">
                            {b.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Thanh tiến trình & Gợi ý tối ưu gia đình */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-850/80 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                  <div className="flex justify-between items-center text-xs font-bold">
                    <span className="text-slate-700 dark:text-slate-300">
                      Hiệu quả tiết kiệm thuế (so với bậc 7 tối đa)
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                      {savingsPercentage}% tối đa
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="bg-slate-900 dark:bg-slate-100 h-2.5 rounded-full transition-all duration-300"
                      style={{ width: `${savingsPercentage}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    💡 <strong className="text-slate-700 dark:text-slate-300">Mẹo tối ưu gia đình:</strong> Đăng ký NPT vào người có bậc thuế cao nhất (ví dụ vợ bậc 2 10%, chồng bậc 4 20% thì đăng ký cho chồng sẽ tiết kiệm gấp đôi).
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bảng Quản Lý Danh Sách NPT */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4 min-h-[380px] 2xl:min-h-[520px] 3xl:min-h-[660px]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UsersThree size={20} className="text-emerald-600" />
                  <span>Danh Sách Người Phụ Thuộc Đã Đăng Ký</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono">
                    {filteredDependents.length}
                  </span>
                </h3>
              </div>

              {/* Filter toolbar */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder={isAdminOrAccountant ? "Tìm tên NPT, CCCD, Tên NV..." : "Tìm tên người phụ thuộc, CCCD..."}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <div className="relative flex-1 sm:flex-none">
                    <Filter size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                    <select
                      value={filterStatus}
                      onChange={(e) => setFilterStatus(e.target.value as "ALL" | "ACTIVE" | "PENDING_DOCS")}
                      aria-label="Lọc theo trạng thái hồ sơ"
                      className="w-full sm:w-auto py-1.5 pl-7 pr-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none"
                    >
                      <option value="ALL">Tất cả trạng thái</option>
                      <option value="ACTIVE">Đang hiệu lực (Active)</option>
                      <option value="PENDING_DOCS">Chờ bổ sung hồ sơ</option>
                    </select>
                  </div>

                  {isAdminOrAccountant && (
                    <select
                      value={filterDepartment}
                      onChange={(e) => setFilterDepartment(e.target.value)}
                      aria-label="Lọc theo phòng ban"
                      className="flex-1 sm:flex-none py-1.5 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none"
                    >
                      <option value="ALL">Tất cả phòng ban</option>
                      <option value="Phòng Kỹ Thuật">Phòng Kỹ Thuật</option>
                      <option value="Phòng Kế Toán">Phòng Kế Toán</option>
                      <option value="Phòng Marketing">Phòng Marketing</option>
                      <option value="Phòng Nhân Sự">Phòng Nhân Sự</option>
                    </select>
                  )}
                </div>
              </div>
            </div>

            {/* 1. GIAO DIỆN MÁY TÍNH (PC / DESKTOP DATA GRID - BẢN RỘNG CHUẨN KẾ TOÁN) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px] whitespace-nowrap">
                  <tr>
                    {isAdminOrAccountant && <th className="py-3 px-4 min-w-[150px]">Nhân sự</th>}
                    <th className="py-3 px-4 min-w-[160px]">Người phụ thuộc</th>
                    <th className="py-3 px-4 min-w-[130px]">Mối quan hệ</th>
                    <th className="py-3 px-4 min-w-[140px]">Ngày sinh &amp; CCCD</th>
                    <th className="py-3 px-4 min-w-[120px]">Bắt đầu giảm trừ</th>
                    <th className="py-3 px-4 min-w-[150px]">Trạng thái hồ sơ</th>
                    <th className="py-3 px-4 text-right w-[90px] min-w-[90px]">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredDependents.length === 0 ? (
                    <tr>
                      <td
                        colSpan={isAdminOrAccountant ? 7 : 6}
                        className="py-12 text-center text-slate-400"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <UsersThree size={32} className="text-slate-300 dark:text-slate-600" />
                          <p className="font-semibold text-slate-600 dark:text-slate-400">
                            Không tìm thấy người phụ thuộc nào
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Nhấn nút &ldquo;Đăng ký NPT mới&rdquo; để thêm hồ sơ giảm trừ gia cảnh.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredDependents.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors"
                      >
                        {isAdminOrAccountant && (
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900 dark:text-white">
                              {item.employeeName}
                            </p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              {item.employeeCode} • {item.department}
                            </p>
                          </td>
                        )}
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {item.dependentName}
                          </p>
                          {item.notes && (
                            <p className="text-[11px] font-medium text-slate-600 dark:text-slate-300 mt-0.5">{item.notes}</p>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {item.relationship}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">{item.birthDate}</p>
                          <p className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200 mt-0.5 whitespace-nowrap">{item.idNumber}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {item.startDate}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.status === "ACTIVE" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                                  <CheckCircle size={10} /> Đang hiệu lực
                                </span>
                              ) : item.documentsStatus === "SUBMITTED" ? (
                                <>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
                                    <Clock size={10} /> Chờ duyệt
                                  </span>
                                  {isAdminOrAccountant && (
                                    <button
                                      type="button"
                                      onClick={() => handleApproveDocs(item.id)}
                                      className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[10px] font-bold inline-flex items-center gap-1 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                                      title="Đã nộp đủ hồ sơ - Bấm duyệt để kích hoạt giảm trừ"
                                    >
                                      <Check size={11} weight="bold" />
                                      <span>Duyệt</span>
                                    </button>
                                  )}
                                </>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
                                    <AlertCircle size={10} /> Chờ bổ sung
                                  </span>
                                  {isAdminOrAccountant && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemindDocs(item)}
                                      className="px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 text-[10px] font-bold inline-flex items-center gap-1 active:scale-95 transition-all cursor-pointer shadow-2xs whitespace-nowrap"
                                      title="Hồ sơ còn thiếu giấy tờ - Gửi thông báo nhắc nhân sự nộp bổ sung"
                                    >
                                      <Bell size={11} weight="bold" />
                                      <span>Nhắc nộp</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                            <span
                              className={`text-[10px] whitespace-nowrap ${
                                item.documentsStatus === "VERIFIED"
                                  ? "text-emerald-600 dark:text-emerald-400 font-medium"
                                  : item.documentsStatus === "SUBMITTED"
                                  ? "text-blue-600 dark:text-blue-400 font-medium"
                                  : "text-amber-600 dark:text-amber-400 font-medium"
                              }`}
                            >
                              {item.documentsStatus === "VERIFIED"
                                ? "✓ Đã xác thực"
                                : item.documentsStatus === "SUBMITTED"
                                ? "⏳ Đã nộp đủ hồ sơ"
                                : "⚠ Chưa nộp đủ giấy tờ"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right w-[90px] min-w-[90px]">
                          {/* Cụm icon thao tác tiện ích cố định (Xem chi tiết hồ sơ & Xóa) */}
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingDependent(item)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                              title="Xem chi tiết hồ sơ & chứng từ"
                            >
                              <Eye size={15} />
                            </button>

                            {(isAdminOrAccountant || item.status !== "ACTIVE") && (
                              <button
                                type="button"
                                onClick={() => handleDeleteDependent(item.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                                title="Xóa người phụ thuộc"
                              >
                                <Trash size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 2. GIAO DIỆN ĐIỆN THOẠI (MOBILE RESPONSIVE CARDS - KHÔNG BỊ TRÀN CHỮ, DỄ CHẠM) */}
            <div className="md:hidden space-y-3">
              {filteredDependents.length === 0 ? (
                <div className="py-8 text-center text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-2xl p-6">
                  <UsersThree size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                  <p className="font-semibold text-slate-600 dark:text-slate-400">
                    Không tìm thấy người phụ thuộc nào
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Nhấn nút &ldquo;Đăng ký NPT mới&rdquo; để thêm hồ sơ giảm trừ gia cảnh.
                  </p>
                </div>
              ) : (
                filteredDependents.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-850 border border-slate-200/90 dark:border-slate-700 shadow-2xs space-y-3"
                  >
                    {/* Header: Tên NPT + Mối quan hệ + Status Badge */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {item.dependentName}
                          </h4>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 whitespace-nowrap">
                            {item.relationship}
                          </span>
                        </div>
                        {isAdminOrAccountant && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                            {item.employeeName} ({item.employeeCode}) • {item.department}
                          </p>
                        )}
                      </div>

                      {/* Status Badge */}
                      <div className="shrink-0">
                        {item.status === "ACTIVE" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 whitespace-nowrap">
                            <CheckCircle size={11} weight="bold" /> Đang hiệu lực
                          </span>
                        ) : item.documentsStatus === "SUBMITTED" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800 whitespace-nowrap">
                            <Clock size={11} weight="bold" /> Chờ duyệt
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800 whitespace-nowrap">
                            <AlertCircle size={11} weight="bold" /> Chờ bổ sung
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Dữ liệu chi tiết dạng bảng 2 cột */}
                    <div className="grid grid-cols-2 gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-[11px]">
                      <div>
                        <span className="text-slate-400 block text-[10px]">CCCD / Định danh:</span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{item.idNumber}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Ngày sinh:</span>
                        <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{item.birthDate}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Bắt đầu giảm trừ:</span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">Tháng {item.startDate}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">Mức giảm trừ:</span>
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400">4.400.000 đ/th</span>
                      </div>
                    </div>

                    {item.notes && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 font-medium bg-slate-100/70 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-xl border border-slate-200/50 dark:border-slate-700/50">
                        <FileText size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span className="truncate">{item.notes}</span>
                      </div>
                    )}

                    {/* Nút hành động trên điện thoại */}
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setViewingDependent(item)}
                        className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                      >
                        <Eye size={15} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Xem chi tiết &amp; hồ sơ</span>
                      </button>

                      {isAdminOrAccountant && item.status !== "ACTIVE" && item.documentsStatus === "SUBMITTED" && (
                        <button
                          type="button"
                          onClick={() => handleApproveDocs(item.id)}
                          className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                        >
                          <Check size={14} weight="bold" />
                          <span>Duyệt</span>
                        </button>
                      )}

                      {isAdminOrAccountant && item.status !== "ACTIVE" && item.documentsStatus === "MISSING" && (
                        <button
                          type="button"
                          onClick={() => handleRemindDocs(item)}
                          className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer shadow-2xs whitespace-nowrap"
                        >
                          <Bell size={14} weight="bold" />
                          <span>Nhắc nộp</span>
                        </button>
                      )}

                      {(isAdminOrAccountant || item.status !== "ACTIVE") && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDependent(item.id)}
                          className="p-2.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
                          title="Xóa người phụ thuộc"
                        >
                          <Trash size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Checklist Hồ Sơ Cần Chuẩn Bị */}
          <div className={`p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm transition-all duration-200 ${isChecklistCollapsed ? "" : "space-y-4"}`}>
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isChecklistCollapsed ? "" : "border-b border-slate-100 dark:border-slate-700 pb-3"}`}>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <FileText size={20} className="text-emerald-600" />
                  <span>Checklist Hồ Sơ Đăng Ký Người Phụ Thuộc Chuẩn Pháp Lý</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Căn cứ theo Điều 9 Thông tư 111/2013/TT-BTC &amp; Thông tư 79/2022/TT-BTC của Bộ Tài chính.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDownloadModalTab("templates");
                    setIsDownloadCenterOpen(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs min-h-[38px]"
                  title="Mở thư viện tải về các biểu mẫu chuẩn để điền hồ sơ"
                >
                  <Download size={14} />
                  <span>Mẫu hồ sơ (.doc)</span>
                </button>
                <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  4 Nhóm Đối Tượng
                </span>
                <button
                  type="button"
                  onClick={() => setIsChecklistCollapsed(!isChecklistCollapsed)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 min-h-[38px]"
                  title={
                    isChecklistCollapsed
                      ? "Mở rộng 4 nhóm checklist hồ sơ chuẩn pháp lý"
                      : "Thu gọn khối checklist hồ sơ để tập trung duyệt danh sách"
                  }
                >
                  {isChecklistCollapsed ? (
                    <>
                      <ChevronDown size={14} weight="bold" />
                      <span>Mở rộng</span>
                    </>
                  ) : (
                    <>
                      <ChevronUp size={14} weight="bold" />
                      <span>Thu gọn</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {!isChecklistCollapsed && (
              <div className="grid md:grid-cols-2 gap-4 animate-in fade-in-50 duration-200">
                {TAX_RULES.NPT_DOCUMENT_CHECKLIST.map((grp, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2 mb-2">
                        <span className="size-6 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {grp.category}
                        </h4>
                      </div>
                      <ul className="space-y-1.5 pl-6 text-xs text-slate-600 dark:text-slate-300 list-disc">
                        {grp.requiredDocs.map((doc, docIdx) => (
                          <li key={docIdx}>{doc}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/40 p-2.5 rounded-xl flex items-start gap-1.5">
                      <Info size={15} className="shrink-0 mt-0.5 text-amber-700 dark:text-amber-400" />
                      <span>{grp.notes}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL ĐĂNG KÝ NGƯỜI PHỤ THUỘC MỚI */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-7 max-w-xl w-full border border-slate-200 dark:border-slate-700 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <UsersThree size={20} className="text-emerald-600" />
                  <span>Đăng Ký Người Phụ Thuộc Mới</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Mẫu kê khai giảm trừ gia cảnh 4.400.000 đ/tháng theo quy định
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
                <AlertCircle size={16} className="shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleCreateDependent} className="space-y-4">
              {isAdminOrAccountant ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nhân sự nộp hồ sơ *
                  </label>
                  <select
                    value={newDepForm.employeeCode}
                    onChange={(e) =>
                      setNewDepForm({ ...newDepForm, employeeCode: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    {COMPANY_EMPLOYEES.map((emp) => (
                      <option key={emp.code} value={emp.code}>
                        {emp.name} ({emp.code} - {emp.department})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="text-slate-500">Đăng ký cho nhân viên: </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {currentEmpName} ({currentEmpCode})
                  </span>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên người phụ thuộc *
                  </label>
                  <input
                    type="text"
                    placeholder="VD: Nguyễn Minh An"
                    value={newDepForm.dependentName}
                    onChange={(e) =>
                      setNewDepForm({ ...newDepForm, dependentName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Ngày tháng năm sinh *
                  </label>
                  <input
                    type="date"
                    value={newDepForm.birthDate}
                    onChange={(e) =>
                      setNewDepForm({ ...newDepForm, birthDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Số CCCD / Mã định danh cá nhân *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    placeholder="12 chữ số định danh/CCCD"
                    value={newDepForm.idNumber}
                    onChange={(e) => {
                      const numeric = e.target.value.replace(/\D/g, "").slice(0, 12);
                      setNewDepForm({ ...newDepForm, idNumber: numeric });
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 transition-colors ${
                      newDepForm.idNumber.length > 0 && newDepForm.idNumber.length < 12
                        ? "border-rose-400 dark:border-rose-600 focus:border-rose-500 focus:ring-rose-500/20"
                        : newDepForm.idNumber.length === 12
                        ? "border-emerald-400 dark:border-emerald-600 focus:ring-emerald-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:ring-emerald-500/20"
                    }`}
                  />
                  {newDepForm.idNumber.length > 0 && newDepForm.idNumber.length < 12 && (
                    <p className="mt-1 text-[11px] font-medium text-rose-500 flex items-center gap-1">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>Cần nhập đúng 12 chữ số (hiện có {newDepForm.idNumber.length}/12)</span>
                    </p>
                  )}
                  {newDepForm.idNumber.length === 12 && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Đã đủ 12 chữ số CCCD hợp lệ</span>
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mã số thuế NPT (nếu có)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 chữ số MST NPT"
                    value={newDepForm.taxCode}
                    onChange={(e) => {
                      const numeric = e.target.value.replace(/\D/g, "").slice(0, 10);
                      setNewDepForm({ ...newDepForm, taxCode: numeric });
                    }}
                    className={`w-full px-3 py-2 text-xs rounded-xl border bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 transition-colors ${
                      newDepForm.taxCode.length > 0 && newDepForm.taxCode.length < 10
                        ? "border-rose-400 dark:border-rose-600 focus:border-rose-500 focus:ring-rose-500/20"
                        : newDepForm.taxCode.length === 10
                        ? "border-emerald-400 dark:border-emerald-600 focus:ring-emerald-500/20"
                        : "border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:ring-emerald-500/20"
                    }`}
                  />
                  {newDepForm.taxCode.length > 0 && newDepForm.taxCode.length < 10 && (
                    <p className="mt-1 text-[11px] font-medium text-rose-500 flex items-center gap-1">
                      <AlertCircle size={13} className="shrink-0 text-rose-500" />
                      <span>MST phải đủ đúng 10 chữ số (hiện có {newDepForm.taxCode.length}/10)</span>
                    </p>
                  )}
                  {newDepForm.taxCode.length === 10 && (
                    <p className="mt-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Check size={13} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <span>Đã đủ 10 chữ số MST hợp lệ</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mối quan hệ *
                  </label>
                  <select
                    value={newDepForm.relationship}
                    onChange={(e) =>
                      setNewDepForm({
                        ...newDepForm,
                        relationship: e.target.value as DependentItem["relationship"],
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  >
                    <option value="Con dưới 18 tuổi">Con dưới 18 tuổi</option>
                    <option value="Con theo học ĐH/CĐ">Con từ 18t đang theo học ĐH/CĐ</option>
                    <option value="Cha/Mẹ hết tuổi LĐ">Cha/Mẹ ngoài độ tuổi lao động</option>
                    <option value="Thân nhân khuyết tật">Thân nhân khuyết tật / Bệnh hiểm nghèo</option>
                    <option value="Khác">Người thân khác không nơi nương tựa</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tháng bắt đầu tính giảm trừ *
                  </label>
                  <MonthCalendarPicker
                    value={newDepForm.startDate}
                    onChange={(val) =>
                      setNewDepForm({ ...newDepForm, startDate: val })
                    }
                    label=""
                    align="right"
                    className="w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Ghi chú hồ sơ
                </label>
                <input
                  type="text"
                  placeholder="VD: Đã nộp bản sao Giấy khai sinh công chứng..."
                  value={newDepForm.notes}
                  onChange={(e) =>
                    setNewDepForm({ ...newDepForm, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* VÙNG TẢI LÊN CHỨNG TỪ ĐÍNH KÈM (CHUẨN SAAS FINTECH) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chứng từ đính kèm (Bản sao GKS, CCCD, Thẻ SV)
                </label>

                {newDepForm.attachedFileName ? (
                  <div className="flex items-center justify-between p-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs transition-all">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="size-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                        <FilePdf size={18} weight="bold" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white truncate">
                          {newDepForm.attachedFileName}
                        </p>
                        <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                          {newDepForm.attachedFileSize || "1.2 MB"} • Sẵn sàng lưu trữ hồ sơ
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setNewDepForm({
                          ...newDepForm,
                          attachedFileName: "",
                          attachedFileSize: "",
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer shrink-0"
                      title="Gỡ file đính kèm"
                    >
                      <X size={15} weight="bold" />
                    </button>
                  </div>
                ) : (
                  <label
                    htmlFor="nptDocUpload"
                    className="flex flex-col items-center justify-center p-3.5 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 bg-slate-50/70 hover:bg-emerald-50/40 dark:bg-slate-900/40 dark:hover:bg-emerald-950/20 transition-all cursor-pointer group text-center"
                  >
                    <input
                      id="nptDocUpload"
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
                          setNewDepForm({
                            ...newDepForm,
                            attachedFileName: file.name,
                            attachedFileSize: `${sizeMB === "0.0" ? "0.6" : sizeMB} MB`,
                            hasDocuments: true,
                          });
                        }
                      }}
                      className="hidden"
                    />
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 group-hover:text-emerald-800 dark:group-hover:text-emerald-200">
                      <Paperclip size={16} weight="bold" className="text-emerald-600 group-hover:scale-110 transition-transform" />
                      <span>Tải lên chứng từ đính kèm (Bản sao GKS, CCCD)</span>
                    </div>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                      Kéo thả hoặc nhấp để chọn file PDF, JPG, PNG (tối đa 15MB) phục vụ giải trình thanh tra thuế
                    </p>
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <input
                  type="checkbox"
                  id="hasDocsCheck"
                  checked={newDepForm.hasDocuments}
                  onChange={(e) =>
                    setNewDepForm({ ...newDepForm, hasDocuments: e.target.checked })
                  }
                  className="rounded text-emerald-600 focus:ring-emerald-500 size-4 cursor-pointer"
                />
                <label
                  htmlFor="hasDocsCheck"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  Đã có đủ chứng từ hợp lệ (nếu chưa tick, hồ sơ sẽ ở trạng thái Chờ bổ sung)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white transition-all shadow-sm cursor-pointer"
                >
                  Xác nhận đăng ký NPT
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CHI TIẾT HỒ SƠ NGƯỜI PHỤ THUỘC */}
      {viewingDependent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-7 max-w-lg w-full border border-slate-200 dark:border-slate-700 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <FileText size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Chi Tiết Hồ Sơ Người Phụ Thuộc
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Mã hồ sơ: {viewingDependent.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingDependent(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Thông tin chi tiết */}
            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/70 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Họ và tên NPT
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {viewingDependent.dependentName}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    {viewingDependent.relationship}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">CCCD / Định danh:</span>
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {viewingDependent.idNumber}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Ngày sinh:</span>
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {viewingDependent.birthDate}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Mã số thuế NPT:</span>
                    <p className="font-bold text-slate-800 dark:text-slate-200">
                      {viewingDependent.taxCode || "Chưa cấp MST"}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">Bắt đầu giảm trừ:</span>
                    <p className="font-bold text-emerald-600 dark:text-emerald-400">
                      Tháng {viewingDependent.startDate}
                    </p>
                  </div>
                </div>
              </div>

              {/* Nhân sự đăng ký */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nhân sự nộp kê khai:
                  </span>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {viewingDependent.employeeName} ({viewingDependent.employeeCode})
                  </p>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {viewingDependent.department}
                </span>
              </div>

              {/* Chứng từ pháp lý đính kèm */}
              {viewingDependent.attachedFileName ? (
                <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="size-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <FilePdf size={18} weight="bold" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {viewingDependent.attachedFileName}
                      </p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                        {viewingDependent.attachedFileSize || "1.4 MB"} • Chứng từ số hóa lưu trữ
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => alert(`Đang mở xem chứng từ số hóa: ${viewingDependent.attachedFileName}`)}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer shadow-2xs shrink-0 active:scale-95"
                    title="Mở xem bản scan chứng từ số hóa"
                  >
                    <Eye size={13} weight="bold" />
                    <span className="hidden sm:inline">Xem bản scan</span>
                    <span className="sm:hidden">Xem</span>
                  </button>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-amber-50/60 dark:bg-amber-950/30 border border-dashed border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-amber-800 dark:text-amber-300 font-medium">
                    ⚠️ Chưa có bản scan chứng từ đính kèm trong hồ sơ
                  </span>
                </div>
              )}

              {/* Tình trạng pháp lý & ghi chú chứng từ */}
              <div
                className={`p-3.5 rounded-xl border ${
                  viewingDependent.documentsStatus === "VERIFIED"
                    ? "bg-emerald-50/70 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300"
                    : viewingDependent.documentsStatus === "SUBMITTED"
                    ? "bg-blue-50/70 border-blue-200 text-blue-900 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300"
                    : "bg-amber-50/70 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300"
                }`}
              >
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  {viewingDependent.documentsStatus === "VERIFIED" ? (
                    <>
                      <CheckCircle size={15} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Hồ sơ đã được xác thực hợp lệ (Thông tư 111/2013/TT-BTC)</span>
                    </>
                  ) : viewingDependent.documentsStatus === "SUBMITTED" ? (
                    <>
                      <Clock size={15} className="text-blue-600 dark:text-blue-400" />
                      <span>Đã nộp đủ chứng từ — Chờ phê duyệt</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={15} className="text-amber-600 dark:text-amber-400" />
                      <span>Chưa nộp đủ giấy tờ pháp lý hợp lệ</span>
                    </>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed opacity-90">
                  {viewingDependent.notes || "Hồ sơ lưu trữ tại phòng Kế toán / Nhân sự."}
                </p>
                {viewingDependent.status === "ACTIVE" && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <Info size={14} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Lưu ý: Hồ sơ đang áp dụng giảm trừ gia cảnh. Khi thay đổi điều kiện, vui lòng liên hệ phòng Kế toán để làm thủ tục báo giảm theo quy định.</span>
                  </div>
                )}
              </div>
            </div>

            {/* Footer buttons */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewingDependent(null)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-xs sm:text-sm transition-colors cursor-pointer text-center"
              >
                Đóng
              </button>

              <div className="flex items-center gap-2">
                {isAdminOrAccountant && viewingDependent.documentsStatus === "MISSING" && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRemindDocs(viewingDependent)}
                      className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                    >
                      <Bell size={14} weight="bold" />
                      <span>Gửi nhắc nhở</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMarkDocumentsSubmitted(viewingDependent.id)}
                      className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                      title="Xác nhận người lao động đã nộp đủ hồ sơ"
                    >
                      <Check size={14} weight="bold" />
                      <span>Đã nhận đủ hồ sơ</span>
                    </button>
                  </>
                )}

                {isAdminOrAccountant && viewingDependent.documentsStatus === "SUBMITTED" && (
                  <button
                    type="button"
                    onClick={() => handleApproveDocs(viewingDependent.id)}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all cursor-pointer"
                  >
                    <Check size={14} weight="bold" />
                    <span>Phê duyệt NPT</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: THƯ VIỆN BIỂU MẪU & DOWNLOAD CENTER                            */}
      {/* ==================================================================== */}
      {isDownloadCenterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 border-b border-slate-100 dark:border-slate-700 flex items-start justify-between gap-4 shrink-0">
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <Download size={24} weight="bold" />
                </div>
                <div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Thư Viện Biểu Mẫu & Hồ Sơ Pháp Lý</span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-mono font-bold">
                      Chuẩn TCT
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Biểu mẫu đăng ký NPT, cam kết thu nhập, ủy quyền quyết toán và checklist theo TT 111/2013/TT-BTC & TT 80/2021/TT-BTC
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDownloadCenterOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                aria-label="Đóng modal"
              >
                <X size={20} weight="bold" />
              </button>
            </div>

            {/* Sub-tabs switch */}
            <div className="px-5 sm:px-6 pt-4 shrink-0">
              <div className="flex p-1 bg-slate-100 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 w-full sm:w-fit gap-1">
                <button
                  type="button"
                  onClick={() => setDownloadModalTab("templates")}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    downloadModalTab === "templates"
                      ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  <FileText size={15} />
                  <span>3 Biểu Mẫu Tải Về (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDownloadModalTab("checklist")}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    downloadModalTab === "checklist"
                      ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  <CheckCircle size={15} />
                  <span>Checklist Hồ Sơ 4 Nhóm Đối Tượng</span>
                </button>
              </div>
            </div>

            {/* Modal Body (Scrollable) */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {downloadModalTab === "templates" ? (
                <div className="grid md:grid-cols-3 gap-4">
                  {OFFICIAL_TAX_TEMPLATES.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl p-5 border border-slate-200 dark:border-slate-700 flex flex-col justify-between gap-4 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors"
                    >
                      <div>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[10px] font-bold">
                          {tmpl.code}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-2 leading-snug">
                          {tmpl.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                          {tmpl.description}
                        </p>
                      </div>

                      <div className="flex flex-col gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
                        <button
                          type="button"
                          onClick={() => handleDownloadDoc(tmpl.downloadFileName, tmpl.rawText)}
                          className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <Download size={14} />
                          <span>Tải file .doc</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyText(tmpl.id, tmpl.rawText)}
                          className="w-full py-2 bg-white hover:bg-slate-100 active:scale-[0.98] dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === tmpl.id ? (
                            <>
                              <Check size={14} className="text-emerald-500" />
                              <span className="text-emerald-600 dark:text-emerald-400">Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} />
                              <span>Sao chép mẫu</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {/* Con dưới 18 tuổi */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                      <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                        1
                      </span>
                      <span>Con dưới 18 tuổi</span>
                    </div>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
                      <li>Bản sao Giấy khai sinh hoặc CCCD của con</li>
                      <li>Tờ khai mẫu 02/ĐK-NPT-TNCN theo Thông tư 80/2021/TT-BTC</li>
                      <li>Không cần giấy tờ chứng minh thu nhập</li>
                    </ul>
                  </div>

                  {/* Con từ 18 tuổi trở lên */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                      <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                        2
                      </span>
                      <span>Con từ 18 tuổi học ĐH/Cao đẳng</span>
                    </div>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
                      <li>Bản sao Giấy khai sinh/CCCD của con</li>
                      <li>Bản sao Thẻ sinh viên hoặc Giấy xác nhận đang theo học</li>
                      <li>Không có thu nhập hoặc thu nhập bình quân ≤ 1.000.000 đ/tháng</li>
                    </ul>
                  </div>

                  {/* Cha mẹ già */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                      <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                        3
                      </span>
                      <span>Cha mẹ ngoài độ tuổi lao động</span>
                    </div>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
                      <li>Bản sao CCCD của cha/mẹ (Nam ≥ 60 tuổi, Nữ ≥ 55 tuổi)</li>
                      <li>Giấy tờ chứng minh quan hệ (Khai sinh của NNT hoặc Sổ hộ khẩu)</li>
                      <li>Bản cam kết thu nhập mẫu 08/CK-TNCN (thu nhập bình quân ≤ 1.000.000 đ/tháng)</li>
                    </ul>
                  </div>

                  {/* Người tàn tật / Người thân khác */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2.5">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                      <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px] font-bold">
                        4
                      </span>
                      <span>Người thân tàn tật / Trực tiếp nuôi dưỡng</span>
                    </div>
                    <ul className="text-xs text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4 leading-relaxed">
                      <li>Bản sao CCCD người phụ thuộc</li>
                      <li>Giấy xác nhận mức độ khuyết tật hoặc hồ sơ bệnh án của cơ sở y tế</li>
                      <li>Xác nhận nghĩa vụ nuôi dưỡng trực tiếp của UBND cấp xã/phường</li>
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between gap-3 shrink-0">
              <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">
                * Mọi biểu mẫu được cập nhật theo quy định thuế TNCN mới nhất
              </span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => setIsDownloadCenterOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING TOAST NOTIFICATION */}
      {actionSuccessMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-800 dark:text-slate-100 max-w-md animate-in slide-in-from-bottom-5 duration-200">
          <CheckCircle size={22} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-xs font-semibold leading-relaxed">{actionSuccessMsg}</p>
          <button
            type="button"
            onClick={() => setActionSuccessMsg(null)}
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 1: HOẠCH ĐỊNH THU NHẬP MIỄN THUẾ & PHÚC LỢI                         */}
      {/* ==================================================================== */}
      {activeTab === "restructure" && (
        <div className="space-y-8 pb-28 sm:pb-8">
          {/* HÀNG TRÊN: 2 CỘT NHẬP LIỆU NGANG HÀNG NHAU (MỤC 1 & MỤC 2) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* CỘT 1: 1. LƯƠNG THỎA THUẬN & VÙNG LƯƠNG */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between h-full">
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3 gap-2.5">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Wallet size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span>1. Lương Thỏa Thuận & Vùng Lương</span>
                  </h2>
                  <div className="flex items-center gap-2 flex-wrap">
                    {!isAdminOrAccountant && (
                      <button
                        type="button"
                        onClick={() => {
                          setResInput(RESTRUCTURE_PRESETS.EMPLOYEE_12M);
                          setSelectedResPreset("12M");
                          setSelectedSimulatedEmpCode("");
                          setActionSuccessMsg("Đã nạp thành công lương thực tế 12.000.000 đ & 2 NPT của bạn!");
                          setTimeout(() => setActionSuccessMsg(null), 3000);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                        title="Nạp lương hợp đồng 12.000.000 đ và 2 NPT theo hồ sơ của bạn"
                      >
                        <UserCheck size={13} className="shrink-0" />
                        <span>Lương hợp đồng (12Tr)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setResInput(RESTRUCTURE_PRESETS.ZERO);
                        setSelectedResPreset("CUSTOM");
                        setSelectedSimulatedEmpCode("");
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                      title="Đặt lại tất cả các ô về 0 đ để tự điền từ đầu"
                    >
                      <Eraser size={12} className="shrink-0" />
                      <span>Xóa trắng (0 đ)</span>
                    </button>
                  </div>
                </div>

                {/* SELECTOR NẠP NHÂN SỰ CÔNG TY (DÀNH CHO ADMIN / KẾ TOÁN) */}
                {isAdminOrAccountant && (
                  <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Users size={14} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Nạp dữ liệu nhân sự công ty:</span>
                      </span>
                      {selectedSimulatedEmpCode && (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          {dependents.filter((d) => d.employeeCode === selectedSimulatedEmpCode).length} người phụ thuộc
                        </span>
                      )}
                    </div>
                    <select
                      value={selectedSimulatedEmpCode}
                      onChange={(e) => handleSelectSimulatedEmployee(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                    >
                      <option value="">-- Tự do nhập liệu hoặc chọn nhân sự --</option>
                      {COMPANY_EMPLOYEES.map((emp) => {
                        const depCount = dependents.filter((d) => d.employeeCode === emp.code).length;
                        return (
                          <option key={emp.code} value={emp.code}>
                            {emp.name} ({emp.code} - {emp.department} • {depCount} NPT)
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}

                {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS) */}
                <div className="p-2.5 sm:p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-1.5 sm:space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                      <Sparkles size={13} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Mô phỏng cơ cấu thu nhập:</span>
                    </span>
                    <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 hidden sm:inline">
                      Click để nạp ngay cấu trúc lương tối ưu
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResInput(RESTRUCTURE_PRESETS.EMPLOYEE_12M);
                        setSelectedResPreset("12M");
                        setSelectedSimulatedEmpCode("");
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                        selectedResPreset === "12M"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                      }`}
                    >
                      <span>12 Triệu</span>
                      <span className="block text-[10px] font-normal opacity-85 mt-0.5">Hợp đồng lao động (2 NPT)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResInput(RESTRUCTURE_PRESETS.BASIC_20M);
                        setSelectedResPreset("20M");
                        setSelectedSimulatedEmpCode("");
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                        selectedResPreset === "20M"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                      }`}
                    >
                      <span>20 Triệu</span>
                      <span className="block text-[10px] font-normal opacity-85 mt-0.5">Chuyên viên</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResInput(RESTRUCTURE_PRESETS.POPULAR_35M);
                        setSelectedResPreset("35M");
                        setSelectedSimulatedEmpCode("");
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                        selectedResPreset === "35M"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                      }`}
                    >
                      <span>35 Triệu</span>
                      <span className="block text-[10px] font-normal opacity-85 mt-0.5">Trưởng nhóm / Key</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setResInput(RESTRUCTURE_PRESETS.MANAGEMENT_50M);
                        setSelectedResPreset("50M");
                        setSelectedSimulatedEmpCode("");
                      }}
                      className={`py-1.5 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                        selectedResPreset === "50M"
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                      }`}
                    >
                      <span>50 Triệu</span>
                      <span className="block text-[10px] font-normal opacity-85 mt-0.5">Quản lý C-Level</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lương cơ bản đóng BHXH (Hợp đồng lao động)
                    </label>
                    <CurrencyInput
                      value={resInput.baseSalary}
                      onChange={(val) => {
                        setResInput({ ...resInput, baseSalary: val });
                        setSelectedResPreset("CUSTOM");
                      }}
                      className="h-11 text-base font-semibold tracking-wide"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Mức lương dùng làm căn cứ trích đóng BHXH, BHYT, BHTN
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Vùng lương
                      </label>
                      <RegionSelector
                        value={resInput.region}
                        onChange={(reg) => {
                          setResInput({ ...resInput, region: reg });
                          setSelectedResPreset("CUSTOM");
                        }}
                        shortLabel
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Số người phụ thuộc
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResInput({
                              ...resInput,
                              dependents: Math.max(0, resInput.dependents - 1),
                            });
                            setSelectedResPreset("CUSTOM");
                          }}
                          disabled={resInput.dependents <= 0}
                          className="size-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold flex items-center justify-center disabled:opacity-40 cursor-pointer active:scale-95 transition-all shrink-0"
                          title="Giảm người phụ thuộc"
                        >
                          <Minus size={14} weight="bold" />
                        </button>
                        <div className="flex-1 text-center font-mono font-bold text-sm bg-slate-50 dark:bg-slate-900 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                          {resInput.dependents}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setResInput({
                              ...resInput,
                              dependents: Math.min(10, resInput.dependents + 1),
                            });
                            setSelectedResPreset("CUSTOM");
                          }}
                          className="size-9 rounded-xl bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center cursor-pointer active:scale-95 transition-all shrink-0"
                          title="Tăng người phụ thuộc"
                        >
                          <Plus size={14} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* FOOTER CỘT 1 */}
              <div className="pt-4 mt-6 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Tự động tính theo thời gian thực</span>
                </div>
                <span className="text-[11px] font-mono font-semibold text-slate-400">
                  Chuẩn hóa thuế 2026
                </span>
              </div>
            </div>

            {/* CỘT 2: 2. PHÚC LỢI, PHỤ CẤP & THU NHẬP MIỄN THUẾ */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between h-full">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span>2. Phúc Lợi, Phụ Cấp & Thu Nhập Miễn Thuế</span>
                  </h2>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-md border border-slate-200/80 dark:border-slate-700/80">
                    Được trừ trước thuế
                  </span>
                </div>

                <div className="space-y-4">
                  {/* Ăn trưa */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Utensils size={14} className="text-amber-500" />
                        <span>Tiền ăn giữa ca / Ăn trưa</span>
                      </label>
                      <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {resInput.isCompanyMeal ? "Miễn toàn bộ (100%)" : "Miễn tối đa 730k/tháng"}
                      </span>
                    </div>
                    <CurrencyInput
                      value={resInput.lunchAllowance}
                      onChange={(val) => {
                        setResInput({ ...resInput, lunchAllowance: val });
                        setSelectedResPreset("CUSTOM");
                      }}
                    />
                    <label className="inline-flex items-center gap-2 mt-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 select-none">
                      <input
                        type="checkbox"
                        checked={resInput.isCompanyMeal}
                        onChange={(e) => {
                          setResInput({ ...resInput, isCompanyMeal: e.target.checked });
                          setSelectedResPreset("CUSTOM");
                        }}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 size-3.5 cursor-pointer"
                      />
                      <span>Cấp suất ăn trực tiếp (Miễn thuế toàn bộ 100%)</span>
                    </label>
                  </div>

                  {/* Trang phục & Điện thoại, công tác */}
                  <div>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                      {/* Header Cột 1: Trang phục */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-1 self-end">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                          <Shirt size={13} className="text-blue-500 shrink-0" />
                          <span>Trang phục</span>
                        </label>
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">Trần ~416k/tháng</span>
                      </div>

                      {/* Header Cột 2: Điện thoại, công tác */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-1 self-end">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1" title="Khoán chi điện thoại & công tác phí phục vụ hoạt động sản xuất kinh doanh">
                          <PhoneCall size={13} className="text-purple-500 shrink-0" />
                          <span>Điện thoại, công tác</span>
                        </label>
                        <span className="text-[10px] text-slate-400" title="Khoán công tác phí theo quy chế nội bộ">Khoán chi (Quy chế DN)</span>
                      </div>

                      {/* Ô nhập Cột 1: Trang phục */}
                      <div>
                        <CurrencyInput
                          value={resInput.uniformAllowance}
                          onChange={(val) => {
                            setResInput({ ...resInput, uniformAllowance: val });
                            setSelectedResPreset("CUSTOM");
                          }}
                        />
                      </div>

                      {/* Ô nhập Cột 2: Điện thoại, công tác */}
                      <div>
                        <CurrencyInput
                          value={resInput.telephoneTravelAllowance}
                          onChange={(val) => {
                            setResInput({ ...resInput, telephoneTravelAllowance: val });
                            setSelectedResPreset("CUSTOM");
                          }}
                        />
                      </div>
                    </div>
                    {/* Dòng ghi chú trải rộng toàn bộ bên dưới 2 cột, triệt tiêu lỗi lệch chiều cao */}
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1.5 italic leading-tight">
                      * Cần quy định trong Quy chế tài chính nội bộ để được miễn thuế TNCN hợp lệ.
                    </p>
                  </div>

                  {/* Làm thêm giờ OT */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Clock size={14} className="text-amber-500" />
                        <span>Làm thêm giờ (OT)</span>
                      </label>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Chênh lệch phụ trội được miễn thuế
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="flex flex-col justify-between">
                        <span className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 h-7 flex flex-col justify-end mb-1">
                          Ngày thường (150%)
                        </span>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            value={resInput.otNormalHours}
                            onChange={(e) => {
                              setResInput({
                                ...resInput,
                                otNormalHours: Math.max(0, parseFloat(e.target.value) || 0),
                              });
                              setSelectedResPreset("CUSTOM");
                            }}
                            className="w-full pl-2.5 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                            giờ
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col justify-between">
                        <span className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 h-7 flex flex-col justify-end mb-1">
                          Cuối tuần (200%)
                        </span>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            value={resInput.otWeekendHours}
                            onChange={(e) => {
                              setResInput({
                                ...resInput,
                                otWeekendHours: Math.max(0, parseFloat(e.target.value) || 0),
                              });
                              setSelectedResPreset("CUSTOM");
                            }}
                            className="w-full pl-2.5 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                            giờ
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-col justify-between">
                        <span className="text-[10px] leading-tight text-slate-500 dark:text-slate-400 h-7 flex flex-col justify-end mb-1">
                          Ngày lễ (300%)
                        </span>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            value={resInput.otHolidayHours}
                            onChange={(e) => {
                              setResInput({
                                ...resInput,
                                otHolidayHours: Math.max(0, parseFloat(e.target.value) || 0),
                              });
                              setSelectedResPreset("CUSTOM");
                            }}
                            className="w-full pl-2.5 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400 pointer-events-none">
                            giờ
                          </span>
                        </div>
                      </div>
                    </div>
                    {/* Footnote OT */}
                    {(() => {
                      const totalOtHours = resInput.otNormalHours + resInput.otWeekendHours + resInput.otHolidayHours;
                      return (
                        <div className="flex items-center justify-between mt-2 text-[10px] text-slate-400">
                          <span>Mức tính lương (26 ngày x 8h): {resInput.baseSalary > 0 ? formatVND(Math.round(resInput.baseSalary / (26 * 8))) : "0 đ"}/h</span>
                          <span className={totalOtHours > 0 ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-slate-400 font-normal"}>
                            {totalOtHours > 0
                              ? `Tăng ${totalOtHours}h OT = Miễn thuế: ${formatVND(resResult.exemptOT)}`
                              : "Chưa phát sinh giờ làm thêm OT"}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* ACCORDION: BỔ SUNG KHOẢN GIẢM TRỪ NÂNG CAO */}
                <div className="border-t border-slate-100 dark:border-slate-700 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowAdvancedDeductions(!showAdvancedDeductions)}
                    className="w-full flex items-center justify-between p-3 rounded-2xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-900 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer group text-left"
                    aria-expanded={showAdvancedDeductions}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="p-1.5 rounded-lg bg-teal-100 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300">
                        <GraduationCap size={15} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 transition-colors">
                            {showAdvancedDeductions ? "Thu gọn giảm trừ nâng cao" : "Khoản giảm trừ nâng cao (Hưu trí, NCKH)"}
                          </span>
                          {hasAdvancedDeductions && !showAdvancedDeductions && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {formatVND(totalAdvancedDeductions)}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          Hưu trí tự nguyện, Từ thiện nhân đạo, Quỹ NCKH & Khuyến học
                        </p>
                      </div>
                    </div>
                    <ChevronDown
                      size={16}
                      className={`text-slate-400 transition-transform duration-200 shrink-0 ${
                        showAdvancedDeductions ? "rotate-180 text-emerald-600" : ""
                      }`}
                    />
                  </button>

                  {showAdvancedDeductions && (
                    <div className="mt-3 p-4 bg-slate-50/70 dark:bg-slate-900/40 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 space-y-3 animate-in fade-in-50 duration-200">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Bảo hiểm hưu trí tự nguyện
                          </label>
                          <span className="text-[10px] text-slate-400">Tối đa 1tr/tháng</span>
                        </div>
                        <CurrencyInput
                          value={resInput.voluntaryPension}
                          onChange={(val) => {
                            setResInput({ ...resInput, voluntaryPension: val });
                            setSelectedResPreset("CUSTOM");
                          }}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Từ thiện, nhân đạo
                          </label>
                          <CurrencyInput
                            value={resInput.charityDonation}
                            onChange={(val) => {
                              setResInput({ ...resInput, charityDonation: val });
                              setSelectedResPreset("CUSTOM");
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Quỹ khuyến học, NCKH
                          </label>
                          <CurrencyInput
                            value={resInput.studyAndResearchFund}
                            onChange={(val) => {
                              setResInput({ ...resInput, studyAndResearchFund: val });
                              setSelectedResPreset("CUSTOM");
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* FOOTER CỘT 2 */}
              <div className="pt-4 mt-6 border-t border-slate-100 dark:border-slate-700 flex items-center justify-end text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={() => {
                    setResInput((prev) => ({
                      ...prev,
                      lunchAllowance: 730000,
                      uniformAllowance: 416667,
                      telephoneTravelAllowance: 500000,
                      otNormalHours: 0,
                      otWeekendHours: 0,
                      otHolidayHours: 0,
                      voluntaryPension: 0,
                      charityDonation: 0,
                      studyAndResearchFund: 0,
                    }));
                    setActionSuccessMsg("Đã đặt lại các khoản phụ cấp về mức mặc định chuẩn luật!");
                    setTimeout(() => setActionSuccessMsg(null), 3000);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-300 font-semibold transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center gap-1.5"
                  title="Đặt lại các khoản phụ cấp về định mức chuẩn, bảo toàn mức lương hợp đồng thực tế"
                >
                  <ArrowCounterClockwise size={12} className="shrink-0" />
                  <span>Đặt lại phụ cấp mặc định</span>
                </button>
              </div>
            </div>
          </div>

          {/* HÀNG DƯỚI: KHỐI KẾT QUẢ SO SÁNH & BÓC TÁCH PHÚC LỢI (FULL WIDTH) */}
          <div className="flex flex-col gap-6 w-full">
            {/* THẺ TỔNG TIẾT KIỆM NỔI BẬT */}
            <div className="bg-slate-900 dark:bg-slate-950 rounded-3xl p-6 sm:p-8 text-white border border-slate-800 shadow-md relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {resResult.totalGrossIncome === 0 ? (
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-bold mb-2">
                      <Sparkles className="size-3.5 text-slate-300" />
                      <span>SẴN SÀNG MÔ PHỎNG</span>
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-black font-mono">
                      Nhập lương để bắt đầu
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1">
                      Hệ thống sẽ tự động bóc tách các khoản phụ cấp miễn thuế và tính số tiền tiết kiệm được.
                    </p>
                  </div>
                ) : resResult.taxAmountBefore === 0 ? (
                  <div>
                    {actualNetGain > 0 ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-bold mb-2">
                          <TrendUp size={14} weight="bold" className="text-emerald-400" />
                          <span>TĂNG THỰC NHẬN NET +{formatVND(actualNetGain)} / THÁNG</span>
                        </span>
                        <h3 className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
                          Thực nhận tăng +{formatVND(actualNetGain * 12)} / năm
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
                          Dù thuế TNCN = <strong>0 đ</strong> (nhờ {resInput.dependents} NPT), việc bóc tách phụ cấp theo TT 59/2015/TT-BLĐTBXH giúp không phải trích đóng 10.5% BHXH cho phần phụ cấp, đưa số tiền thực nhận hàng tháng từ <strong>{formatVND(resResult.netIncomeBefore)}</strong> lên <strong>{formatVND(resResult.netIncomeAfter)}</strong> (+{formatVND(actualNetGain)}/tháng)!
                        </p>
                      </>
                    ) : (
                      <>
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-bold mb-2">
                          <ShieldCheck className="size-3.5 text-slate-300" />
                          <span>HIỆU QUẢ BẢO HỘ THUẾ 100%</span>
                        </span>
                        <h3 className="text-2xl sm:text-3xl font-black font-mono">
                          Miễn 100% Thuế TNCN Hàng Tháng
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
                          Lương thực tế ({formatVND(resResult.totalGrossIncome)}) sau khi trừ gia cảnh bản thân (11Tr) và {resInput.dependents} NPT ({formatVND(resInput.dependents * 4400000)}) đã đưa thu nhập tính thuế về 0đ. Mô hình bóc tách phúc lợi này sẽ phát huy tối đa hiệu quả bảo vệ thu nhập khi bạn tăng lương hoặc nhận thưởng Tết.
                        </p>
                      </>
                    )}
                  </div>
                ) : (
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-bold mb-2">
                      <Sparkles className="size-3.5 text-slate-300" />
                      <span>KẾT QUẢ TỐI ƯU HÓA</span>
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-emerald-400">
                      Tiết kiệm {formatVND(resResult.annualSavings)} / năm
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300 mt-1">
                      Tương đương bạn giữ lại thêm ~ <span className="font-mono tabular-nums font-semibold text-emerald-400">{formatVND(resResult.monthlySavings)}</span> vào tài khoản mỗi tháng
                    </p>
                  </div>
                )}
                <div className="sm:border-l sm:border-slate-800 sm:pl-6 shrink-0 flex flex-col sm:items-end w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-800">
                  <div className="flex sm:flex-col justify-between items-center sm:items-end w-full">
                    <div>
                      <p className="text-xs text-slate-400 font-medium text-left sm:text-right">Thuế suất thực tế</p>
                      <span className="text-[10px] text-slate-500 block sm:hidden">
                        {resResult.taxAmountBefore === 0 ? "(Tiền thuế / Thu nhập chịu thuế)" : "Thuế suất thực tế giảm"}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl sm:text-3xl font-black mt-0.5 font-mono tabular-nums text-white">
                        {resResult.taxAmountBefore === 0
                          ? "0.00%"
                          : `${resResult.effectiveTaxRateBefore}% → ${resResult.effectiveTaxRateAfter}%`}
                      </p>
                      <span className="text-[10px] text-slate-400 hidden sm:block mb-2">
                        {resResult.taxAmountBefore === 0 ? "(Tiền thuế / Thu nhập chịu thuế)" : "Thuế suất thực tế giảm"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPrintProposalModalOpen(true)}
                    className="mt-3 sm:mt-1 w-full sm:w-auto px-4 py-2.5 sm:py-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white text-xs font-bold transition-all border border-white/30 flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-95"
                    title="Xem trước và in bản đề xuất phương án cơ cấu lương A4"
                  >
                    <FileText size={15} />
                    <span className="hidden sm:inline">In Bản Đề Xuất Lương</span>
                    <span className="sm:hidden font-bold">📄 Xem Tờ Trình Đề Xuất (A4)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* THANH CHUYỂN ĐỔI CHẾ ĐỘ XEM TRÊN MOBILE (GIẢI QUYẾT LỖI CUỘN MẤT SỐ LIỆU ĐỐI CHIẾU) */}
            <div className="sm:hidden flex p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-semibold gap-1">
              <button
                type="button"
                onClick={() => setRestructureMobileTab("after")}
                className={`flex-1 py-2 px-2 rounded-xl text-center transition-all cursor-pointer ${
                  restructureMobileTab === "after"
                    ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 font-bold shadow-xs border border-emerald-200/60 dark:border-emerald-800/60"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <span>Đã tối ưu</span>
                {actualNetGain > 0 && (
                  <span className="block text-[10px] text-emerald-600 font-mono font-bold mt-0.5">
                    (+{formatVND(actualNetGain)})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setRestructureMobileTab("before")}
                className={`flex-1 py-2 px-2 rounded-xl text-center transition-all cursor-pointer ${
                  restructureMobileTab === "before"
                    ? "bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 font-bold shadow-xs border border-rose-200/60 dark:border-rose-800/60"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                <span>Chưa bóc tách</span>
                <span className="block text-[10px] text-rose-500 font-mono mt-0.5">
                  Bị tính thuế 100%
                </span>
              </button>

              <button
                type="button"
                onClick={() => setRestructureMobileTab("both")}
                className={`py-2 px-3 rounded-xl text-center transition-all cursor-pointer ${
                  restructureMobileTab === "both"
                    ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
                title="Hiển thị song song cả 2 bảng cuộn dọc"
              >
                <span>Xem cả 2</span>
                <span className="block text-[10px] text-slate-400 font-mono mt-0.5">So sánh dọc</span>
              </button>
            </div>

            {/* BẢNG SO SÁNH 2 CỘT: TRƯỚC VS SAU */}
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Cột Chưa tối ưu */}
              <div className={`p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex-col justify-between ${
                restructureMobileTab === "after" ? "hidden sm:flex" : "flex"
              }`}>
                <div>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3 mb-3">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                      Chưa bóc tách phúc lợi
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-md">
                      Bị tính thuế 100%
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/80 text-slate-600 dark:text-slate-400">
                      <span>Tổng Gross:</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatVND(resResult.totalGrossIncome)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/80 text-slate-600 dark:text-slate-400">
                      <span>Thu nhập miễn thuế:</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-400">0 VNĐ</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/80 text-slate-600 dark:text-slate-400">
                      <span>Thu nhập tính thuế:</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatVND(resResult.taxableIncomeBefore)}
                      </span>
                    </div>
                    <div className={`flex justify-between items-center py-1.5 px-2.5 rounded-xl ${
                      resResult.taxAmountBefore > 0
                        ? "bg-rose-50/60 dark:bg-rose-950/20 text-slate-800 dark:text-slate-200"
                        : "bg-slate-100 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                    }`}>
                      <span className={`font-bold ${
                        resResult.taxAmountBefore > 0
                          ? "text-rose-700 dark:text-rose-400"
                          : "text-slate-700 dark:text-slate-300"
                      }`}>Thuế TNCN nộp:</span>
                      <span className={`text-sm font-extrabold font-mono tabular-nums ${
                        resResult.taxAmountBefore > 0
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-slate-700 dark:text-slate-300"
                      }`}>
                        {formatVND(resResult.taxAmountBefore)}/tháng
                      </span>
                    </div>
                  </div>
                </div>
                <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-700 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500 font-medium">Thực nhận (Net):</span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.netIncomeBefore)}
                    </span>
                  </div>
                  {/* Phân định Ngân sách Doanh nghiệp chi trả */}
                  <div className="pt-2 mt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1 text-xs">
                    <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block">
                      Ngân sách Doanh nghiệp chi trả
                    </span>
                    <div className="flex justify-between items-center text-[11px] text-slate-500 dark:text-slate-400">
                      <span>BHXH Doanh nghiệp gánh (21.5%):</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                        {formatVND(employerCost.employerInsurance)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-0.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Tổng chi phí DN (Gross + BHXH):</span>
                      <span className="font-mono font-extrabold tabular-nums text-slate-900 dark:text-white">
                        {formatVND(employerCost.totalCost)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Cột Đã tối ưu */}
              <div className={`p-5 bg-emerald-50/50 dark:bg-emerald-950/25 rounded-3xl border border-emerald-300 dark:border-emerald-800 shadow-sm flex-col justify-between ${
                restructureMobileTab === "before" ? "hidden sm:flex" : "flex"
              }`}>
                <div>
                  <div className="flex items-center justify-between border-b border-emerald-200/70 dark:border-emerald-800/60 pb-3 mb-3">
                    <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                      Đã tối ưu cấu trúc lương
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-600 text-white rounded-md">
                      Tối ưu chuẩn luật
                    </span>
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between py-1 border-b border-emerald-100/50 dark:border-emerald-900/40 text-slate-600 dark:text-slate-400">
                      <span>Tổng Gross:</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatVND(resResult.totalGrossIncome)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-emerald-100/50 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <span>Thu nhập miễn thuế:</span>
                      <span className="font-mono tabular-nums">{formatVND(resResult.totalExemptIncome)}</span>
                    </div>
                    {resResult.totalExtraDeductions > 0 && (
                      <div className="flex justify-between py-1 border-b border-emerald-100/50 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-400 font-semibold">
                        <span>Giảm trừ nâng cao:</span>
                        <span className="font-mono tabular-nums">{formatVND(resResult.totalExtraDeductions)}</span>
                      </div>
                    )}
                    <div className="flex justify-between py-1 border-b border-emerald-100/50 dark:border-emerald-900/40 text-slate-600 dark:text-slate-400">
                      <span>Thu nhập tính thuế:</span>
                      <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatVND(resResult.taxableIncomeAfter)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 px-2.5 rounded-xl bg-emerald-100/70 dark:bg-emerald-900/40 text-slate-800 dark:text-slate-200">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-emerald-800 dark:text-emerald-300">Thuế TNCN nộp:</span>
                        {taxSavingsPercent && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-600 text-white shadow-2xs whitespace-nowrap"
                            title={`Tối ưu giảm ${taxSavingsPercent}% tiền thuế TNCN (-${formatVND(resResult.monthlySavings)}/tháng)`}
                          >
                            <TrendingDown size={11} weight="bold" />
                            <span>-{taxSavingsPercent}% tiền thuế</span>
                          </span>
                        )}
                      </div>
                      <span className="text-sm font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 shrink-0">
                        {formatVND(resResult.taxAmountAfter)}/tháng
                      </span>
                    </div>
                  </div>
                </div>
                <div className="pt-3 mt-3 border-t border-emerald-200 dark:border-emerald-800 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="text-emerald-800 dark:text-emerald-300 font-semibold">Thực nhận (Net):</span>
                    <div className="text-right">
                      <span className="text-base font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatVND(resResult.netIncomeAfter)}
                      </span>
                      {(actualNetGain > 0 || resResult.monthlySavings > 0) && (
                        <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          (+ {formatVND(actualNetGain > 0 ? actualNetGain : resResult.monthlySavings)}/tháng)
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Phân định Ngân sách Doanh nghiệp chi trả */}
                  <div className="pt-2 mt-2 border-t border-dashed border-emerald-200 dark:border-emerald-800 space-y-1 text-xs">
                    <span className="text-[10px] font-bold text-emerald-700/80 dark:text-emerald-400/80 uppercase tracking-wider block">
                      Ngân sách Doanh nghiệp chi trả
                    </span>
                    <div className="flex justify-between items-center text-[11px] text-emerald-800 dark:text-emerald-300">
                      <span>BHXH Doanh nghiệp gánh (21.5%):</span>
                      <span className="font-mono font-semibold tabular-nums text-emerald-900 dark:text-emerald-200">
                        {formatVND(employerCost.employerInsurance)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs pt-0.5">
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">Tổng chi phí DN (Gross + BHXH):</span>
                      <span className="font-mono font-extrabold tabular-nums text-emerald-900 dark:text-emerald-100">
                        {formatVND(employerCost.totalCost)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* BẢNG CHI TIẾT CÁC KHOẢN ĐƯỢC MIỄN THUẾ */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Chi tiết các khoản thu nhập được loại trừ khỏi thuế TNCN</span>
                <span className="text-xs font-extrabold text-emerald-600">
                  Tổng loại trừ tính thuế: {formatVND(resResult.totalExemptIncome + resResult.totalExtraDeductions)}/tháng
                </span>
              </h3>

              <div className="space-y-3">
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-emerald-500"></span>
                    <span>1. Phụ Cấp & Thu Nhập Miễn Thuế TNCN (Điều 9 TT 111/2013):</span>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                    <div className="py-2 flex justify-between items-center">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Tiền ăn trưa / ăn giữa ca (Miễn tối đa 730k/tháng hoặc 100% nếu cấp suất ăn)
                      </span>
                      <span className="font-mono font-bold text-emerald-600">
                        {formatVND(resResult.exemptLunch)}
                      </span>
                    </div>

                    <div className="py-2 flex justify-between items-center">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Tiền trang phục công sở (Miễn tối đa 5tr/năm ~ 416.667 đ/tháng)
                      </span>
                      <span className="font-mono font-bold text-emerald-600">
                        {formatVND(resResult.exemptUniform)}
                      </span>
                    </div>

                    <div className="py-2 flex justify-between items-center">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Khoán chi điện thoại & công tác phí phục vụ SXKD
                      </span>
                      <span className="font-mono font-bold text-emerald-600">
                        {formatVND(resResult.exemptTelephoneTravel)}
                      </span>
                    </div>

                    <div className="py-2 flex justify-between items-center">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        Phần chênh lệch tiền làm thêm giờ (OT) trả cao hơn ngày thường
                      </span>
                      <span className={`font-mono font-bold ${resResult.exemptOT > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 font-normal"}`}>
                        {formatVND(resResult.exemptOT)}
                      </span>
                    </div>
                  </div>
                </div>

                {resResult.totalExtraDeductions > 0 && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700">
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-teal-500"></span>
                      <span>2. Các Khoản Giảm Trừ Nâng Cao Hợp Pháp:</span>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                      <div className="py-2 flex justify-between items-center">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          Bảo hiểm hưu trí tự nguyện + Đóng góp từ thiện, nhân đạo + Quỹ NCKH, khuyến học
                        </span>
                        <span className="font-mono font-bold text-teal-600 dark:text-teal-400">
                          {formatVND(resResult.totalExtraDeductions)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* THANH TUÂN THỦ PHÁP LÝ CHI PHÍ HỢP LÝ */}
              <div className="p-3 sm:p-3.5 bg-amber-50/70 dark:bg-amber-950/30 rounded-2xl border border-amber-200/80 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 shrink-0">
                  <div className="p-1 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                    <ShieldCheck size={15} />
                  </div>
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Cơ sở miễn thuế chuẩn luật:
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-stretch sm:items-center gap-2 text-[11px] font-semibold w-full sm:w-auto">
                  <span className="px-2.5 py-1.5 sm:py-1 rounded-xl bg-white/90 dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-slate-700 dark:text-slate-300 flex items-center justify-between sm:justify-start gap-1.5 shadow-2xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Utensils size={13} className="text-amber-600 shrink-0" />
                      <span>Ăn trưa 730k:</span>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Miễn BHXH & TNCN</span>
                  </span>
                  <span className="px-2.5 py-1.5 sm:py-1 rounded-xl bg-white/90 dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-slate-700 dark:text-slate-300 flex items-center justify-between sm:justify-start gap-1.5 shadow-2xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Shirt size={13} className="text-blue-600 shrink-0" />
                      <span>Trang phục 5Tr/năm:</span>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ TT 111/2013</span>
                  </span>
                  <span className="px-2.5 py-1.5 sm:py-1 rounded-xl bg-white/90 dark:bg-slate-800 border border-amber-200 dark:border-amber-800 text-slate-700 dark:text-slate-300 flex items-center justify-between sm:justify-start gap-1.5 shadow-2xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Briefcase size={13} className="text-purple-600 shrink-0" />
                      <span>Khoán công tác & ĐT:</span>
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">✓ Quy chế nội bộ</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XEM TRƯỚC VÀ IN TỜ TRÌNH PHƯƠNG ÁN CƠ CẤU LƯƠNG A4 */}
      {isPrintProposalModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-3xl w-full max-h-[92vh] flex flex-col my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-slate-50/80 dark:bg-slate-850/80">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <FileText size={18} />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Xem Trước Tờ Trình Phương Án Cơ Cấu Lương (Khổ A4)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Chuẩn hóa thể thức văn bản hành chính trình Ban Giám đốc phê duyệt
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPrintProposalModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content - Khổ giấy tờ trình A4 */}
            <div className="p-5 sm:p-7 overflow-y-auto space-y-4 text-xs text-slate-800 dark:text-slate-100 bg-white dark:bg-slate-900 leading-relaxed font-sans">
              {/* Quốc hiệu - Tiêu ngữ & Đơn vị */}
              <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div className="space-y-0.5">
                  <p className="font-bold text-[11px] text-slate-900 dark:text-white uppercase">
                    CÔNG TY CP CÔNG NGHỆ VÀ DỊCH VỤ THUẾ VIỆT
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Phòng Tài chính - Kế toán & Nhân sự
                  </p>
                  <p className="text-[10px] text-slate-400 italic">Số: 18/TTr-KT-2026</p>
                </div>
                <div className="text-center space-y-0.5">
                  <p className="font-bold text-[11px] text-slate-900 dark:text-white uppercase tracking-wider">
                    CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                  </p>
                  <p className="font-semibold text-[10px] text-slate-700 dark:text-slate-300">
                    Độc lập - Tự do - Hạnh phúc
                  </p>
                  <div className="w-24 h-0.5 bg-slate-400 dark:bg-slate-600 mx-auto mt-1" />
                  <p className="text-[10px] text-slate-400 italic pt-1">
                    Hà Nội, ngày 29 tháng 10 năm 2026
                  </p>
                </div>
              </div>

              {/* Tiêu đề Tờ trình */}
              <div className="text-center py-2 space-y-1">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-wide">
                  TỜ TRÌNH PHƯƠNG ÁN TỐI ƯU CƠ CẤU LƯƠNG & CHÍNH SÁCH PHÚC LỢI
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 italic">
                  (V/v: Bóc tách các khoản phụ cấp miễn thuế hợp pháp nhằm gia tăng thực nhận cho người lao động)
                </p>
              </div>

              {/* Kính gửi & Căn cứ */}
              <div className="space-y-1.5 bg-slate-50 dark:bg-slate-850/60 p-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-[11px]">
                <p className="font-bold text-slate-800 dark:text-slate-200">
                  Kính gửi: BAN TỔNG GIÁM ĐỐC CÔNG TY
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  - Căn cứ Luật Thuế Thu nhập cá nhân và các văn bản hướng dẫn thi hành;
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  - Căn cứ Thông tư 111/2013/TT-BTC, Thông tư 96/2015/TT-BTC và Thông tư 26/2015/TT-BLĐTBXH;
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  Bộ phận Kế toán phối hợp cùng Bộ phận Nhân sự xin kính trình Ban Tổng Giám đốc phương án cơ cấu lại các khoản phụ cấp lương của người lao động để tối ưu nghĩa vụ thuế TNCN như sau:
                </p>
              </div>

              {/* Bảng số liệu đối chiếu 4 cột */}
              <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                <table className="w-full text-[11px] text-left">
                  <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="p-2.5">Chỉ tiêu / Khoản mục</th>
                      <th className="p-2.5 text-right">Phương án Hiện tại</th>
                      <th className="p-2.5 text-right">Phương án Tối ưu</th>
                      <th className="p-2.5 text-right">Chênh lệch / Hiệu quả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                    <tr>
                      <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                        1. Tổng thu nhập Gross
                      </td>
                      <td className="p-2 text-right">{formatVND(resResult.totalGrossIncome)}</td>
                      <td className="p-2 text-right">{formatVND(resResult.totalGrossIncome)}</td>
                      <td className="p-2 text-right text-slate-400">0 đ (Giữ nguyên)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                        2. Lương cơ bản đóng BHXH
                      </td>
                      <td className="p-2 text-right">{formatVND(resInput.baseSalary)}</td>
                      <td className="p-2 text-right">{formatVND(resInput.baseSalary)}</td>
                      <td className="p-2 text-right text-slate-400">0 đ (Giữ nguyên)</td>
                    </tr>
                    <tr>
                      <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                        3. Thu nhập được miễn thuế TNCN
                      </td>
                      <td className="p-2 text-right text-slate-400">0 đ</td>
                      <td className="p-2 text-right text-emerald-600 font-semibold">
                        {formatVND(resResult.totalExemptIncome)}
                      </td>
                      <td className="p-2 text-right text-emerald-600 font-bold">
                        +{formatVND(resResult.totalExemptIncome)}
                      </td>
                    </tr>
                    {resResult.totalExtraDeductions > 0 && (
                      <tr>
                        <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                          4. Giảm trừ nâng cao (Hưu trí / Từ thiện)
                        </td>
                        <td className="p-2 text-right text-slate-400">0 đ</td>
                        <td className="p-2 text-right text-emerald-600 font-semibold">
                          {formatVND(resResult.totalExtraDeductions)}
                        </td>
                        <td className="p-2 text-right text-emerald-600 font-bold">
                          +{formatVND(resResult.totalExtraDeductions)}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                        5. Thu nhập tính thuế TNCN
                      </td>
                      <td className="p-2 text-right">{formatVND(resResult.taxableIncomeBefore)}</td>
                      <td className="p-2 text-right text-emerald-600">
                        {formatVND(resResult.taxableIncomeAfter)}
                      </td>
                      <td className="p-2 text-right text-emerald-600 font-bold">
                        -{formatVND(resResult.taxableIncomeBefore - resResult.taxableIncomeAfter)}
                      </td>
                    </tr>
                    <tr className="bg-rose-50/40 dark:bg-rose-950/20">
                      <td className="p-2 font-sans font-bold text-rose-800 dark:text-rose-300">
                        6. Thuế TNCN nộp ngân sách
                      </td>
                      <td className="p-2 text-right text-rose-600 font-bold">
                        {formatVND(resResult.taxAmountBefore)}
                      </td>
                      <td className="p-2 text-right text-emerald-600 font-bold">
                        {formatVND(resResult.taxAmountAfter)}
                      </td>
                      <td className="p-2 text-right text-emerald-600 font-bold">
                        -{formatVND(resResult.monthlySavings)} (-{taxSavingsPercent || "0"}%)
                      </td>
                    </tr>
                    <tr className="bg-emerald-50/70 dark:bg-emerald-950/40 font-bold">
                      <td className="p-2 font-sans text-emerald-900 dark:text-emerald-200">
                        7. Thực nhận người lao động (Net)
                      </td>
                      <td className="p-2 text-right text-slate-900 dark:text-white">
                        {formatVND(resResult.netIncomeBefore)}
                      </td>
                      <td className="p-2 text-right text-emerald-700 dark:text-emerald-300 text-xs">
                        {formatVND(resResult.netIncomeAfter)}
                      </td>
                      <td className="p-2 text-right text-emerald-700 dark:text-emerald-300">
                        +{formatVND(resResult.monthlySavings)}/tháng
                      </td>
                    </tr>
                    <tr>
                      <td className="p-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                        8. Tổng ngân sách DN chi trả
                      </td>
                      <td className="p-2 text-right">{formatVND(employerCost.totalCost)}</td>
                      <td className="p-2 text-right">{formatVND(employerCost.totalCost)}</td>
                      <td className="p-2 text-right text-emerald-600 font-bold">0 đ (KHÔNG ĐỔI)</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Kết luận & Kiến nghị */}
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-800 dark:text-slate-200">
                <span className="font-bold text-emerald-800 dark:text-emerald-400">KẾT LUẬN & KIẾN NGHỊ: </span>
                Phương án tối ưu giúp người lao động gia tăng thu nhập thực nhận thêm <b>+{formatVND(resResult.monthlySavings)}/tháng</b> (+{formatVND(resResult.annualSavings)}/năm, tương đương giảm thuế suất thực tế từ {resResult.effectiveTaxRateBefore}% xuống {resResult.effectiveTaxRateAfter}%) trong khi <b>ngân sách chi trả của Doanh nghiệp hoàn toàn không phát sinh thêm bất kỳ chi phí nào (Chênh lệch: 0 đ)</b>. Kính trình Ban Tổng Giám đốc phê duyệt ban hành Quy chế chi tiêu nội bộ để áp dụng chính thức.
              </div>

              {/* Chữ ký 3 bên */}
              <div className="pt-4 grid grid-cols-3 gap-3 text-center text-[11px]">
                <div className="space-y-1">
                  <div className="font-bold uppercase text-slate-900 dark:text-white">NGƯỜI LẬP BIỂU</div>
                  <div className="text-[10px] text-slate-400 italic">(Ký và ghi rõ họ tên)</div>
                  <div className="h-10 flex items-center justify-center">
                    <span className="text-[10px] text-slate-300 dark:text-slate-600 italic select-none">[Chuyên viên C&B]</span>
                  </div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300">Phòng Nhân sự</div>
                </div>
                <div className="space-y-1">
                  <div className="font-bold uppercase text-slate-900 dark:text-white">KẾ TOÁN TRƯỞNG</div>
                  <div className="text-[10px] text-slate-400 italic">(Ký và ghi rõ họ tên)</div>
                  <div className="h-10 flex items-center justify-center">
                    <span className="text-[10px] text-slate-300 dark:text-slate-600 italic select-none">[Thẩm tra quỹ lương]</span>
                  </div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300">Phòng Tài chính - Kế toán</div>
                </div>
                <div className="space-y-1">
                  <div className="font-bold uppercase text-slate-900 dark:text-white">TỔNG GIÁM ĐỐC</div>
                  <div className="text-[10px] text-slate-400 italic">(Ký duyệt, đóng dấu)</div>
                  <div className="h-10 flex items-center justify-center">
                    <span className="text-[10px] text-slate-300 dark:text-slate-600 italic select-none">[Phê duyệt thực thi]</span>
                  </div>
                  <div className="font-semibold text-slate-700 dark:text-slate-300">Ban Tổng Giám đốc</div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-850/80 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <CheckCircle size={15} className="text-emerald-600 shrink-0" />
                <span>Thể thức văn bản hành chính theo Nghị định 30/2020/NĐ-CP</span>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer size={14} />
                  <span>In Tờ Trình (A4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPrintProposalModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-xs font-bold transition-colors cursor-pointer shadow-xs"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: TỐI ƯU THUẾ CHO CẶP ĐÔI / GIA ĐÌNH (FAMILY TAX OPTIMIZER)        */}
      {/* ==================================================================== */}
      {activeTab === "family" && (
        <div className="space-y-6 sm:space-y-8 pb-36 sm:pb-10">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3 sm:pb-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Scale size={20} className="text-emerald-600 shrink-0" />
                  <span>Chiến Lược Tối Ưu Giảm Trừ Gia Cảnh Vợ Chồng</span>
                </h2>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                {!isAdminOrAccountant ? (
                  <button
                    type="button"
                    onClick={handleLoadSampleFamily}
                    className="px-2.5 py-1 sm:py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] sm:text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Khôi phục mức lương 12Tr & 18Tr và 2 NPT của hồ sơ cá nhân"
                  >
                    <ArrowCounterClockwise size={12} weight="bold" />
                    <span>Đặt lại hồ sơ (12Tr & 18Tr)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setFamInput(FAMILY_PRESETS.ZERO);
                      setSelectedFamPreset("CUSTOM");
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                    title="Đặt lại tất cả các ô về 0 đ để tự điền từ đầu"
                  >
                    <ArrowCounterClockwise size={12} weight="bold" />
                    <span>Xóa trắng (0 đ)</span>
                  </button>
                )}
              </div>
            </div>

            {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS FOR FAMILY) */}
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2 mt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Lightning size={13} className="text-emerald-600 dark:text-emerald-400" weight="fill" />
                  <span>Gợi ý kịch bản gia đình thực tế:</span>
                </span>
                <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 hidden sm:inline">
                  Click để nạp nhanh kịch bản lương 2 vợ chồng & con cái
                </span>
              </div>
              <div className="flex overflow-x-auto pb-1 gap-2 no-scrollbar sm:grid sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_12_18);
                    setSelectedFamPreset("12_18");
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer shrink-0 min-w-[135px] sm:min-w-0 ${
                    selectedFamPreset === "12_18"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>12Tr & 18Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">
                    {!isAdminOrAccountant ? "Hồ sơ của bạn (2 NPT)" : "Mức cơ bản (2 NPT)"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_15_20);
                    setSelectedFamPreset("15_20");
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer shrink-0 min-w-[135px] sm:min-w-0 ${
                    selectedFamPreset === "15_20"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>15Tr & 20Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">Nhân viên (1 NPT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_20_25);
                    setSelectedFamPreset("20_25");
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer shrink-0 min-w-[135px] sm:min-w-0 ${
                    selectedFamPreset === "20_25"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>20Tr & 25Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">Chuyên viên (2 NPT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_30_35);
                    setSelectedFamPreset("30_35");
                  }}
                  className={`py-1.5 px-2.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer shrink-0 min-w-[135px] sm:min-w-0 ${
                    selectedFamPreset === "30_35"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>30Tr & 35Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">Quản lý (2 NPT)</span>
                </button>
              </div>
            </div>

            {/* FORM NHẬP LƯƠNG CHỒNG VÀ VỢ */}
            <div className="grid md:grid-cols-3 gap-6 mt-6">
              {/* Thu nhập Chồng / Bạn */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/90 dark:border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                    {!isAdminOrAccountant ? (
                      <UserCheck size={15} className="text-blue-600 dark:text-blue-400" />
                    ) : (
                      <User size={14} className="text-blue-600 dark:text-blue-400" />
                    )}
                    <span>
                      {!isAdminOrAccountant
                        ? `THU NHẬP CỦA BẠN (${currentEmpName.toUpperCase().split(" ").slice(-1)[0]})`
                        : "THU NHẬP CỦA CHỒNG"}
                    </span>
                  </span>
                  {!isAdminOrAccountant && (
                    <span className="text-[10px] bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-medium">
                      Hồ sơ cá nhân
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                      <Coins size={12} className="text-blue-500 shrink-0" />
                      <span>Lương Gross hàng tháng (VNĐ)</span>
                    </label>
                    <CurrencyInput
                      value={famInput.husbandGross}
                      onChange={(val) => {
                        setFamInput({ ...famInput, husbandGross: val });
                        setSelectedFamPreset("CUSTOM");
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={famInput.husbandRegion}
                      onChange={(reg) => {
                        setFamInput({ ...famInput, husbandRegion: reg });
                        setSelectedFamPreset("CUSTOM");
                      }}
                      shortLabel
                    />
                  </div>
                </div>
              </div>

              {/* Thu nhập Vợ / Phối ngẫu */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5">
                    <UsersThree size={14} className="text-purple-600 dark:text-purple-400" weight="bold" />
                    <span>
                      {!isAdminOrAccountant ? "THU NHẬP VỢ / CHỒNG (PHỐI NGẪU)" : "THU NHẬP CỦA VỢ"}
                    </span>
                  </span>
                  {!isAdminOrAccountant && (
                    <span className="text-[10px] bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 px-2 py-0.5 rounded-full font-medium">
                      Ước tính tham chiếu
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center gap-1.5">
                      <Coins size={12} className="text-purple-500 shrink-0" />
                      <span>Lương Gross hàng tháng (VNĐ)</span>
                    </label>
                    <CurrencyInput
                      value={famInput.wifeGross}
                      onChange={(val) => {
                        setFamInput({ ...famInput, wifeGross: val });
                        setSelectedFamPreset("CUSTOM");
                      }}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={famInput.wifeRegion}
                      onChange={(reg) => {
                        setFamInput({ ...famInput, wifeRegion: reg });
                        setSelectedFamPreset("CUSTOM");
                      }}
                      shortLabel
                    />
                  </div>
                </div>
              </div>

              {/* Số Người phụ thuộc */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Users size={14} className="text-emerald-600 dark:text-emerald-400" />
                      <span>NGƯỜI PHỤ THUỘC (NPT)</span>
                    </span>
                    {!isAdminOrAccountant && (
                      <span className="text-[10px] bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-medium">
                        2 người phụ thuộc
                      </span>
                    )}
                  </div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Tổng số NPT gia đình cần đăng ký
                    <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                      (Con chung, con riêng, cha mẹ già hết tuổi lao động...)
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Giảm số người phụ thuộc"
                      disabled={famInput.totalDependents <= 1}
                      onClick={() => {
                        const newVal = Math.max(1, famInput.totalDependents - 1);
                        setFamInput({
                          ...famInput,
                          totalDependents: newVal,
                        });
                        setSelectedFamPreset("CUSTOM");
                      }}
                      className="w-10 h-10 sm:w-11 sm:h-11 flex-shrink-0 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-100 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100 transition-all shadow-xs cursor-pointer"
                      title="Giảm 1 người phụ thuộc"
                    >
                      <Minus size={18} weight="bold" />
                    </button>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={famInput.totalDependents}
                      onChange={(e) => {
                        const val = Math.min(10, Math.max(1, parseInt(e.target.value) || 1));
                        setFamInput({
                          ...famInput,
                          totalDependents: val,
                        });
                        setSelectedFamPreset("CUSTOM");
                      }}
                      className="flex-1 h-10 sm:h-11 px-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xl font-bold text-center font-mono tabular-nums text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none shadow-xs [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <button
                      type="button"
                      aria-label="Tăng số người phụ thuộc"
                      disabled={famInput.totalDependents >= 10}
                      onClick={() => {
                        const newVal = Math.min(10, famInput.totalDependents + 1);
                        setFamInput({
                          ...famInput,
                          totalDependents: newVal,
                        });
                        setSelectedFamPreset("CUSTOM");
                      }}
                      className="w-10 h-10 sm:w-11 sm:h-11 flex-shrink-0 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-slate-700 text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-100 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100 transition-all shadow-xs cursor-pointer"
                      title="Tăng 1 người phụ thuộc"
                    >
                      <Plus size={18} weight="bold" />
                    </button>
                  </div>
                </div>

                <div className="text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/40 p-2.5 rounded-xl border border-amber-200/80 dark:border-amber-800/60 mt-2.5 flex items-start gap-1.5 leading-snug">
                  <ShieldCheck size={14} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Luật quy định mỗi NPT chỉ được tính giảm trừ cho <strong>duy nhất 1 người</strong> trong cùng 1 tháng.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* KẾT QUẢ KHUYẾN NGHỊ PHÂN BỔ TỐI ƯU */}
          <div className="bg-slate-900 dark:bg-slate-950 rounded-3xl p-6 sm:p-8 text-white border border-slate-800 shadow-md relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 flex-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/10 border border-white/15 rounded-lg text-xs font-bold">
                  <Sparkles size={13} className="text-slate-300" />
                  <span>PHƯƠNG ÁN KHUYẾN NGHỊ TỐI ƯU NHẤT</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-white">
                  {!isAdminOrAccountant ? "Bạn" : "Chồng"} đăng ký: {famResult.optimalScenario.husbandDependents} NPT | {!isAdminOrAccountant ? "Vợ / Chồng" : "Vợ"} đăng ký:{" "}
                  {famResult.optimalScenario.wifeDependents} NPT
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                  {!isAdminOrAccountant
                    ? famResult.optimalScenario.husbandDependents === 0 && famResult.optimalScenario.husbandTax === 0
                      ? `Lương của bạn (12Tr) sau khi trừ BHXH và giảm trừ bản thân đã được miễn 100% thuế TNCN. Đăng ký 2 con cho Vợ/Chồng sẽ triệt tiêu toàn bộ tiền thuế bị khấu trừ của Vợ/Chồng, tránh để mức giảm trừ 8,8Tr bị lãng phí vô ích.`
                      : famResult.recommendationNote
                    : famResult.recommendationNote}
                </p>
              </div>

              {/* Hộp số tiền tiết kiệm tối đa */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 sm:p-5 text-center shrink-0 w-full lg:w-auto">
                <p className="text-xs text-slate-300 font-medium">
                  {famResult.maxAnnualSavings > 0
                    ? "Tiết kiệm tối đa cho gia đình"
                    : "Mức thuế phải nộp của gia đình"}
                </p>
                <p className="text-2xl sm:text-3xl font-black text-emerald-400 font-mono tabular-nums my-0.5">
                  {famResult.maxAnnualSavings > 0
                    ? `${formatVND(famResult.maxAnnualSavings)} / năm`
                    : "0 đ / tháng"}
                </p>
                <p className="text-[11px] text-slate-400">
                  {famResult.maxAnnualSavings > 0
                    ? "So với kịch bản phân bổ kém nhất"
                    : "Bảo hộ thuế trọn vẹn 100%"}
                </p>
              </div>
            </div>

            {/* Nút hành động CTA chuyển xuống đáy thẻ: Full-width trên mobile */}
            <div className="pt-4 mt-4 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDownloadModalTab("templates");
                  setIsDownloadCenterOpen(true);
                }}
                className="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold inline-flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <FileText size={15} weight="bold" />
                <span>Tải Mẫu Đăng Ký NPT (Mẫu 02/ĐK-NPT)</span>
              </button>
              <span className="text-[11px] text-emerald-200 text-center sm:text-right">
                * Nộp mẫu này cho phòng Kế toán / Nhân sự của Vợ/Chồng để áp dụng ngay
              </span>
            </div>
          </div>

          {/* SO SÁNH CÁC PHƯƠNG ÁN PHÂN BỔ (XẾP TỪ TỐT NHẤT ĐẾN KÉM NHẤT) */}
          {(() => {
            const rawList =
              famResult.allScenarios.length <= 3
                ? [...famResult.allScenarios]
                : [
                    famResult.husbandOnlyScenario,
                    famResult.equalSplitScenario,
                    famResult.wifeOnlyScenario,
                  ];

            // Sắp xếp các kịch bản theo chuẩn tư vấn tài chính:
            // Phương án Tối ưu nhất (Best) luôn đặt ở vị trí số 1 (Bên trái)
            // Phương án Cân bằng ở giữa
            // Phương án Kém nhất đặt ở cuối cùng (Bên phải)
            const sortedScenarios = [...rawList].sort((a, b) => {
              const aIsBest =
                a.husbandDependents === famResult.optimalScenario.husbandDependents &&
                a.wifeDependents === famResult.optimalScenario.wifeDependents;
              const bIsBest =
                b.husbandDependents === famResult.optimalScenario.husbandDependents &&
                b.wifeDependents === famResult.optimalScenario.wifeDependents;
              if (aIsBest) return -1;
              if (bIsBest) return 1;

              const aIsWorst = a.totalFamilyTax === famResult.worstScenario.totalFamilyTax;
              const bIsWorst = b.totalFamilyTax === famResult.worstScenario.totalFamilyTax;
              if (aIsWorst) return 1;
              if (bIsWorst) return -1;

              return a.totalFamilyTax - b.totalFamilyTax;
            });

            const displayedScenarios = sortedScenarios.map((sc, idx) => {
              const isBest =
                sc.husbandDependents === famResult.optimalScenario.husbandDependents &&
                sc.wifeDependents === famResult.optimalScenario.wifeDependents;
              const isWorst =
                sc.totalFamilyTax === famResult.worstScenario.totalFamilyTax && !isBest;

              const planName = `Phương án ${idx + 1}`;
              const subTitle = isBest
                ? "Khuyến nghị số 1"
                : isWorst
                ? "Không khuyến nghị"
                : sc.husbandDependents === sc.wifeDependents
                ? "Chia đều 50-50"
                : "Phân bổ phụ";

              return {
                ...sc,
                planName,
                subTitle,
              };
            });

            return (
              <div
                className={`grid ${
                  displayedScenarios.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
                } gap-4`}
              >
                {displayedScenarios.map((sc, idx) => {
                  const isBest =
                    sc.husbandDependents === famResult.optimalScenario.husbandDependents &&
                    sc.wifeDependents === famResult.optimalScenario.wifeDependents;
                  const isWorst =
                    sc.totalFamilyTax === famResult.worstScenario.totalFamilyTax && !isBest;
                  const taxDiff = sc.totalFamilyTax - famResult.optimalScenario.totalFamilyTax;

                  return (
                    <div
                      key={idx}
                      className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl transition-all relative overflow-hidden flex flex-col gap-2 sm:gap-2.5 ${
                        isBest
                          ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-2 border-emerald-500 shadow-md ring-1 ring-emerald-500/20"
                          : isWorst
                          ? "bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 shadow-xs hover:border-rose-300"
                          : "bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs hover:border-slate-300 dark:hover:border-slate-600"
                      }`}
                    >
                      {/* Badge định vị kịch bản */}
                      {isBest ? (
                        <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[9px] font-black uppercase tracking-wider px-3 py-0.5 rounded-bl-lg shadow-2xs">
                          TỐI ƯU NHẤT
                        </div>
                      ) : isWorst ? (
                        <div className="absolute top-0 right-0 bg-rose-500 text-white text-[9px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-bl-lg shadow-2xs">
                          Kém nhất
                        </div>
                      ) : (
                        <div className="absolute top-0 right-0 bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400 text-[9px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-bl-lg">
                          Chưa tối ưu
                        </div>
                      )}

                      {/* Header phương án */}
                      <div
                        className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 border-b pb-2 pr-16 sm:pr-20 ${
                          isBest
                            ? "border-emerald-200 dark:border-emerald-800"
                            : isWorst
                            ? "border-rose-100 dark:border-rose-900/40"
                            : "border-slate-100 dark:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-xs font-bold ${
                              isBest
                                ? "text-emerald-900 dark:text-emerald-300"
                                : isWorst
                                ? "text-rose-900 dark:text-rose-300"
                                : "text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {sc.planName}
                          </span>
                          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                            ({sc.subTitle})
                          </span>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold tabular-nums self-start sm:self-auto ${
                            isBest
                              ? "bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                              : isWorst
                              ? "bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300"
                              : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          {!isAdminOrAccountant ? "Bạn" : "Chồng"} {sc.husbandDependents} - {!isAdminOrAccountant ? "Vợ/Chồng" : "Vợ"} {sc.wifeDependents}
                        </span>
                      </div>

                      {/* Chi tiết thuế nộp */}
                      <div className="flex flex-col gap-2 text-xs">
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0"></span>
                            <span>Thuế {!isAdminOrAccountant ? "Bạn" : "Chồng"} nộp:</span>
                          </span>
                          <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {formatVND(sc.husbandTax)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span className="flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 shrink-0"></span>
                            <span>Thuế {!isAdminOrAccountant ? "Vợ/Chồng" : "Vợ"} nộp:</span>
                          </span>
                          <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {formatVND(sc.wifeTax)}
                          </span>
                        </div>

                        {/* Tổng thuế gia đình - Cân bằng 2 dòng đồng bộ chiều cao */}
                        <div
                          className={`pt-2 border-t flex justify-between items-baseline ${
                            isBest
                              ? "border-emerald-200 dark:border-emerald-800"
                              : isWorst
                              ? "border-rose-100 dark:border-rose-900/40"
                              : "border-slate-100 dark:border-slate-700"
                          }`}
                        >
                          <span
                            className={`font-bold ${
                              isBest
                                ? "text-emerald-900 dark:text-emerald-200"
                                : isWorst
                                ? "text-rose-950 dark:text-rose-200"
                                : "text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            Tổng thuế gia đình:
                          </span>
                          <div className="text-right">
                            <span
                              className={`font-mono tabular-nums ${
                                isBest
                                  ? "text-emerald-600 dark:text-emerald-400 text-sm font-extrabold"
                                  : "text-red-600 dark:text-red-400 font-bold"
                              }`}
                            >
                              {formatVND(sc.totalFamilyTax)}/tháng
                            </span>
                            {isBest && famResult.maxAnnualSavings > 0 ? (
                              <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium mt-0.5 font-mono tabular-nums">
                                (Tiết kiệm: {formatVND(Math.round(famResult.maxAnnualSavings / 12))}/tháng)
                              </p>
                            ) : !isBest && taxDiff > 0 ? (
                              <p className="text-[10px] text-rose-500 dark:text-rose-400 font-normal mt-0.5 font-mono tabular-nums">
                                (Nộp thừa: +{formatVND(taxDiff)} thuế/tháng)
                              </p>
                            ) : (
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-normal mt-0.5">
                                (Mức tối ưu)
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Tổng Lương Net Cả Nhà */}
                        <div
                          className={`pt-2 border-t flex justify-between items-baseline ${
                            isBest
                              ? "border-emerald-200/60 dark:border-emerald-800/60"
                              : "border-slate-100 dark:border-slate-700"
                          }`}
                        >
                          <span
                            className={`font-bold ${
                              isBest
                                ? "text-emerald-900 dark:text-emerald-200"
                                : "text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            Tổng Lương Net Cả Nhà:
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              isBest
                                ? "text-emerald-600 dark:text-emerald-400 text-sm font-extrabold"
                                : "text-emerald-600 dark:text-emerald-400"
                            }`}
                          >
                            {formatVND(sc.totalFamilyNet)}/tháng
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* QUY TRÌNH 3 BƯỚC CHUYỂN GIAO NPT HỢP PHÁP CHO NHÂN VIÊN */}
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-3xl p-6 sm:p-7 shadow-md border border-slate-700 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700/80 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                  <CheckCircle size={18} weight="bold" />
                </div>
                <div>
                  <h4 className="text-sm sm:text-base font-bold text-white">
                    Quy Trình 3 Bước Chuyển Giao NPT Hợp Pháp Cho Gia Đình
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Hướng dẫn thực thi chuẩn nghiệp vụ kế toán để gia đình được giảm trừ ngay kỳ lương này
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDownloadModalTab("checklist");
                  setIsDownloadCenterOpen(true);
                }}
                className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all shadow-xs shrink-0 cursor-pointer active:scale-95"
              >
                <FileText size={14} weight="bold" />
                <span>Xem Trọn Bộ Hồ Sơ Pháp Lý</span>
              </button>
            </div>

            <div className="grid md:grid-cols-3 gap-4 text-xs">
              {/* Bước 1 */}
              <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700/60 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                    <FilePlus size={13} weight="bold" />
                    <span>BƯỚC 1: CHUẨN BỊ HỒ SƠ</span>
                  </span>
                  <p className="font-semibold text-slate-200 mb-1">
                    Kê khai Mẫu 02/ĐK-NPT-TNCN
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Điền thông tin của Vợ/Chồng làm Người nộp thuế đăng ký giảm trừ, kèm thông tin 2 con nhỏ. Đính kèm bản sao Giấy khai sinh con + CCCD của cha mẹ.
                  </p>
                </div>
                <span className="text-[10px] text-slate-500 italic mt-1">
                  * Tải mẫu biểu chuẩn của Bộ Tài chính ở nút trên
                </span>
              </div>

              {/* Bước 2 */}
              <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700/60 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold text-blue-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                    <PaperPlaneTilt size={13} weight="bold" />
                    <span>BƯỚC 2: NỘP CƠ QUAN VỢ / CHỒNG</span>
                  </span>
                  <p className="font-semibold text-slate-200 mb-1">
                    Đăng ký giảm trừ tại công ty phối ngẫu
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Vợ/Chồng nộp bộ hồ sơ trên cho phòng Kế toán / Nhân sự tại cơ quan của mình. Phòng Kế toán sẽ đăng ký giảm trừ trực tiếp trên hệ thống thuế TMS.
                  </p>
                </div>
                <span className="text-[10px] text-emerald-400 font-medium mt-1">
                  ✓ Triệt tiêu ngay 261.000 đ thuế/tháng
                </span>
              </div>

              {/* Bước 3 */}
              <div className="p-3.5 bg-slate-800/80 rounded-2xl border border-slate-700/60 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                    <UserMinus size={13} weight="bold" />
                    <span>BƯỚC 3: CẮT GIẢM NPT CŨ (NẾU CÓ)</span>
                  </span>
                  <p className="font-semibold text-slate-200 mb-1">
                    Tránh phạt đăng ký trùng lặp
                  </p>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Nếu trước đây bạn đã từng đăng ký con ở công ty này, hãy báo Kế toán công ty làm thủ tục cắt giảm để không bị Cơ quan Thuế tính trùng và truy thu phạt chậm nộp.
                  </p>
                </div>
                <span className="text-[10px] text-amber-300 font-bold mt-1 flex items-center gap-1">
                  <span>⚠️ Tuân thủ nghiêm ngặt Điều 9 TT 111/2013</span>
                </span>
              </div>
            </div>
          </div>

          {/* BẢNG TẤT CẢ KỊCH BẢN PHÂN BỔ (MẶC ĐỊNH GẬP LẠI) - ĐỒNG BỘ 100% THỨ TỰ VỚI CARD */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => setShowFamilyMatrix(!showFamilyMatrix)}
              className="w-full p-5 sm:p-6 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors"
              aria-expanded={showFamilyMatrix}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                  <Scale size={16} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Bảng ma trận kiểm tra tất cả các kịch bản phân bổ
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                      {famResult.allScenarios.length} phương án
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
                <span>{showFamilyMatrix ? "Thu gọn" : "Xem chi tiết bảng"}</span>
                {showFamilyMatrix ? (
                  <ChevronUp size={14} weight="bold" />
                ) : (
                  <ChevronDown size={14} weight="bold" />
                )}
              </div>
            </button>

            {showFamilyMatrix && (
              <div className="px-4 sm:px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-700">
                <div className="text-[10px] text-emerald-600 dark:text-emerald-400 italic mb-2 sm:hidden flex items-center gap-1 font-medium">
                  👉 Vuốt sang phải để xem đủ 8 cột đối chiếu
                </div>
                <div className="overflow-x-auto -mx-1 sm:mx-0">
                  <table className="w-full text-xs text-left min-w-[620px]">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-3 sticky left-0 z-10 bg-slate-50 dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-700 shadow-xs whitespace-nowrap">
                          Phương án
                        </th>
                        <th className="p-3 text-center whitespace-nowrap">NPT {!isAdminOrAccountant ? "Bạn" : "Chồng"}</th>
                        <th className="p-3 text-center whitespace-nowrap">NPT {!isAdminOrAccountant ? "Vợ/Chồng" : "Vợ"}</th>
                        <th className="p-3 text-right whitespace-nowrap">Thuế {!isAdminOrAccountant ? "Bạn" : "Chồng"}</th>
                        <th className="p-3 text-right whitespace-nowrap">Thuế {!isAdminOrAccountant ? "Vợ/Chồng" : "Vợ"}</th>
                        <th className="p-3 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          Tổng Thuế Cả Nhà
                        </th>
                        <th className="p-3 text-right text-emerald-600 font-bold whitespace-nowrap">
                          Tổng Lương Net Gia Đình
                        </th>
                        <th className="p-3 text-center whitespace-nowrap">Đánh giá</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {/* Sắp xếp bảng ma trận đồng bộ 100% với 3 Card phía trên: Tối ưu nhất lên đầu, Kém nhất ở cuối */}
                      {[...famResult.allScenarios]
                        .sort((a, b) => {
                          const aIsBest =
                            a.husbandDependents === famResult.optimalScenario.husbandDependents &&
                            a.wifeDependents === famResult.optimalScenario.wifeDependents;
                          const bIsBest =
                            b.husbandDependents === famResult.optimalScenario.husbandDependents &&
                            b.wifeDependents === famResult.optimalScenario.wifeDependents;
                          if (aIsBest) return -1;
                          if (bIsBest) return 1;

                          const aIsWorst = a.totalFamilyTax === famResult.worstScenario.totalFamilyTax;
                          const bIsWorst = b.totalFamilyTax === famResult.worstScenario.totalFamilyTax;
                          if (aIsWorst) return 1;
                          if (bIsWorst) return -1;

                          return a.totalFamilyTax - b.totalFamilyTax;
                        })
                        .map((sc, i) => {
                          const isBest =
                            sc.husbandDependents === famResult.optimalScenario.husbandDependents &&
                            sc.wifeDependents === famResult.optimalScenario.wifeDependents;
                          const isWorst =
                            sc.totalFamilyTax === famResult.worstScenario.totalFamilyTax && !isBest;
                          const taxDiff = sc.totalFamilyTax - famResult.optimalScenario.totalFamilyTax;

                          return (
                            <tr
                              key={i}
                              className={
                                isBest
                                  ? "bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold"
                                  : isWorst
                                  ? "bg-rose-50/40 dark:bg-rose-950/20"
                                  : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                              }
                            >
                              <td
                                className={`p-3 font-semibold sticky left-0 z-10 border-r border-slate-200/80 dark:border-slate-700 shadow-xs whitespace-nowrap ${
                                  isBest
                                    ? "bg-emerald-50 dark:bg-slate-900 text-emerald-950 dark:text-emerald-300"
                                    : isWorst
                                    ? "bg-rose-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                                    : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                                }`}
                              >
                                Phương án {i + 1}
                                {isBest && (
                                  <span className="ml-1.5 text-[10px] text-emerald-600 font-normal">
                                    (Khuyến nghị)
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-center font-mono tabular-nums">{sc.husbandDependents} người</td>
                              <td className="p-3 text-center font-mono tabular-nums">{sc.wifeDependents} người</td>
                              <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.husbandTax)}</td>
                              <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.wifeTax)}</td>
                              <td
                                className={`p-3 text-right font-mono tabular-nums font-bold ${
                                  isBest
                                    ? "text-emerald-700 dark:text-emerald-400"
                                    : "text-red-600 dark:text-red-400"
                                }`}
                              >
                                {formatVND(sc.totalFamilyTax)}
                              </td>
                              <td className="p-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                                {formatVND(sc.totalFamilyNet)}
                              </td>
                              <td className="p-3 text-center">
                                {isBest ? (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold shadow-2xs">
                                    TỐI ƯU NHẤT
                                  </span>
                                ) : isWorst ? (
                                  <span className="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold">
                                    Kém nhất (+{formatVND(taxDiff)})
                                  </span>
                                ) : (
                                  <span className="text-slate-500 dark:text-slate-400 text-[11px]">Chưa tối ưu</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* CĂN CỨ PHÁP LÝ & MẸO QUẢN TRỊ THUẾ GIA ĐÌNH (GRID 2 CỘT CÔNG THÁI HỌC) */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* Cột 1: Căn cứ pháp lý */}
            <div className="p-4.5 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                <ShieldCheck size={18} weight="bold" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  Căn cứ pháp lý cốt lõi (Điều 9 TT 111/2013/TT-BTC):
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
                  Mỗi người phụ thuộc chỉ được tính giảm trừ <strong>01 lần vào 01 người nộp thuế</strong> trong cùng năm tính thuế. Vợ chồng có toàn quyền tự do thỏa thuận phân bổ người đứng tên đăng ký giảm trừ cho con cái mà không bị cơ quan thuế ràng buộc.
                </p>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium pt-0.5">
                  ✓ Hồ sơ chuẩn: Mẫu 02/ĐK-NPT-TNCN (Thông tư 105/2020/TT-BTC)
                </p>
              </div>
            </div>

            {/* Cột 2: Mẹo tư vấn của Kế toán trưởng */}
            <div className="p-4.5 pr-12 sm:pr-4.5 bg-blue-50/70 dark:bg-slate-800/90 rounded-2xl border border-blue-200/80 dark:border-slate-700 flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
                <Lightbulb size={18} className="text-blue-600 dark:text-blue-400" weight="bold" />
              </div>
              <div className="text-xs space-y-1">
                <p className="font-bold text-blue-900 dark:text-blue-200">
                  Mẹo quản trị dòng tiền từ Kế toán trưởng:
                </p>
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[11px]">
                  Nguyên tắc vàng: <strong>Luôn ưu tiên đăng ký NPT cho người có thu nhập rơi vào bậc thuế suất biên cao hơn</strong>. Việc này giúp triệt tiêu mức thuế 10% - 20% trước, giữ lại dòng tiền ròng (Net cash flow) tối đa cho cả gia đình.
                </p>
                <p className="text-[10px] text-blue-700 dark:text-blue-300 font-medium pt-0.5">
                  💡 Nếu 1 bên thu nhập chưa tới mức nộp thuế, đăng ký NPT bên đó sẽ bị lãng phí hoàn toàn!
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (ANNUAL TAX EQUALIZER)          */}
      {/* ==================================================================== */}
      {activeTab === "equalizer" && (
        <div className="space-y-8 pb-36 sm:pb-12">
          {/* KHỐI 1: THIẾT LẬP LƯƠNG & THU NHẬP ĐỘT BIẾN (DÀN NGANG CÂN ĐỐI 2 BÊN) */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Coins size={18} className="text-emerald-600" />
                <span>Thiết Lập Lương & Thu Nhập Đột Biến</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setEqInput({
                    baseMonthlySalary: actualEmployeeSalary,
                    region: "I" as Region,
                    dependents: activeNpt,
                    period: "H1_2026" as Period,
                    thirteenthMonthBonus: actualEmployeeSalary,
                    performanceBonus: 0,
                    bonusMonth: 12,
                    secondaryIncome: 0,
                    secondaryTaxWithheld: 0,
                  });
                  setSelectedEqPreset("1M");
                }}
                className="px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95 whitespace-nowrap shrink-0"
                title="Khôi phục lại dữ liệu mặc định theo lương thực tế của bạn"
              >
                <ArrowCounterClockwise size={12} weight="bold" />
                <span>Đặt lại</span>
              </button>
            </div>

            {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS) */}
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Lightning size={13} className="text-emerald-600 dark:text-emerald-400" weight="fill" />
                  <span>Kịch Bản Thưởng Mẫu:</span>
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const currentBase = eqInput.baseMonthlySalary > 0 ? eqInput.baseMonthlySalary : 12000000;
                    setEqInput((prev) => ({
                      ...prev,
                      thirteenthMonthBonus: currentBase,
                      performanceBonus: 0,
                      bonusMonth: 12,
                    }));
                    setSelectedEqPreset("1M");
                  }}
                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedEqPreset === "1M"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span className="text-[11px] sm:text-xs">Thưởng 1T</span>
                  <span className="block text-[9px] sm:text-[10px] font-normal opacity-85 mt-0.5">(Tết)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const currentBase = eqInput.baseMonthlySalary > 0 ? eqInput.baseMonthlySalary : 12000000;
                    setEqInput((prev) => ({
                      ...prev,
                      thirteenthMonthBonus: currentBase,
                      performanceBonus: currentBase * 2,
                      bonusMonth: 12,
                    }));
                    setSelectedEqPreset("3M");
                  }}
                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedEqPreset === "3M"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span className="text-[11px] sm:text-xs">Thưởng 3T</span>
                  <span className="block text-[9px] sm:text-[10px] font-normal opacity-85 mt-0.5">(KPI)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEqInput((prev) => ({
                      ...prev,
                      thirteenthMonthBonus: 0,
                      performanceBonus: 0,
                    }));
                    setSelectedEqPreset("EVEN");
                  }}
                  className={`py-2 px-1 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedEqPreset === "EVEN"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span className="text-[11px] sm:text-xs">Thu nhập đều</span>
                  <span className="block text-[9px] sm:text-[10px] font-normal opacity-85 mt-0.5">(12 tháng)</span>
                </button>
              </div>
            </div>

            {/* LƯỚI 2 CỘT CÂN ĐỐI: TRÁI (LƯƠNG CƠ BẢN & NPT) - PHẢI (CÁC KHOẢN THƯỞNG & VÃNG LAI) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
              {/* CỘT TRÁI: LƯƠNG CƠ BẢN HÀNG THÁNG & GIẢM TRỪ */}
              <div className="space-y-4 flex flex-col justify-between h-full">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Coins size={13} className="text-blue-500 shrink-0" />
                    <span>Lương cơ bản hàng tháng (Gross)</span>
                  </label>
                  <CurrencyInput
                    value={eqInput.baseMonthlySalary}
                    onChange={(val) => {
                      setEqInput({ ...eqInput, baseMonthlySalary: val });
                      setSelectedEqPreset("CUSTOM");
                    }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={eqInput.region}
                      onChange={(reg) => {
                        setEqInput({ ...eqInput, region: reg });
                        setSelectedEqPreset("CUSTOM");
                      }}
                      shortLabel
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số người phụ thuộc
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label="Giảm số người phụ thuộc"
                        disabled={eqInput.dependents <= 0}
                        onClick={() => {
                          setEqInput({
                            ...eqInput,
                            dependents: Math.max(0, eqInput.dependents - 1),
                          });
                          setSelectedEqPreset("CUSTOM");
                        }}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
                        title="Giảm 1 người phụ thuộc"
                      >
                        <Minus size={14} weight="bold" />
                      </button>
                      <input
                        type="number"
                        min="0"
                        max="10"
                        value={eqInput.dependents}
                        onChange={(e) => {
                          setEqInput({
                            ...eqInput,
                            dependents: Math.max(0, parseInt(e.target.value) || 0),
                          });
                          setSelectedEqPreset("CUSTOM");
                        }}
                        className="flex-1 h-9 sm:h-10 px-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-bold text-center font-mono tabular-nums text-emerald-600 dark:text-emerald-400 focus:ring-2 focus:ring-emerald-500 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        aria-label="Tăng số người phụ thuộc"
                        disabled={eqInput.dependents >= 10}
                        onClick={() => {
                          setEqInput({
                            ...eqInput,
                            dependents: Math.min(10, eqInput.dependents + 1),
                          });
                          setSelectedEqPreset("CUSTOM");
                        }}
                        className="w-9 h-9 sm:w-10 sm:h-10 flex-shrink-0 flex items-center justify-center rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-700 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-xs cursor-pointer"
                        title="Tăng 1 người phụ thuộc"
                      >
                        <Plus size={14} weight="bold" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* THẺ HỒ SƠ LƯƠNG NHÂN VIÊN (TỰ ĐỘNG ÁP DỤNG LƯƠNG THỰC TẾ THEO THÁNG) */}
                <div className="p-3.5 bg-blue-50/70 dark:bg-blue-950/30 rounded-2xl border border-blue-200/80 dark:border-blue-900/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-blue-900 dark:text-blue-300 flex items-center gap-1.5">
                      <UserCheck size={15} className="text-blue-600 dark:text-blue-400" />
                      <span>Hồ Sơ Nhân Viên:</span>
                    </span>
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 font-mono">
                      [{currentEmpCode}] {currentEmpName}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-[11px] pt-0.5">
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700">
                      <span className="text-slate-400 block text-[10px]">Lương Thực Tế</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                        {formatVND(actualEmployeeSalary)}
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700">
                      <span className="text-slate-400 block text-[10px]">Vùng BH</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">Vùng I</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border border-blue-100 dark:border-slate-700">
                      <span className="text-slate-400 block text-[10px]">NPT ĐK</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                        {activeNpt} người
                      </span>
                    </div>
                  </div>
                </div>

                {/* CẨM NANG HẠN CHÓT QUYẾT TOÁN THUẾ NĂM (CHUẨN NGHỊ ĐỊNH 126/2020) */}
                <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/60 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Clock size={15} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Mốc Thời Gian Quyết Toán Năm:</span>
                    </span>
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200/80 dark:border-amber-800/80">
                      Nghị định 126/2020
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 text-[11px]">
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border-l-4 border-emerald-500 shadow-2xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold font-mono text-[10px]">
                          Trước 31/03
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">
                          Nộp <strong>Mẫu 08</strong> cho Kế toán (nếu 1 nguồn)
                        </span>
                      </div>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                        Nhận hoàn qua lương
                      </span>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-slate-800 border-l-4 border-blue-500 shadow-2xs flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold font-mono text-[10px]">
                          Trước 30/04
                        </span>
                        <span className="text-slate-700 dark:text-slate-300">
                          Tự khai trên <strong>eTax Mobile</strong> (nếu 2 nguồn)
                        </span>
                      </div>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold whitespace-nowrap">
                        Tự khai trực tiếp
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* CỘT PHẢI: CÁC KHOẢN THƯỞNG & THU NHẬP THỨ 2 (MỤC NHẬP LIỆU QUA BÊN PHẢI) */}
              <div className="space-y-4 flex flex-col justify-between h-full">
                {/* CÁC KHOẢN THƯỞNG TRONG NĂM */}
                <div className="p-4 bg-amber-50/60 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex flex-col gap-3">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Gift size={14} className="text-amber-600 dark:text-amber-400" />
                    <span>CÁC KHOẢN THƯỞNG TRONG NĂM</span>
                  </span>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lương tháng 13 / Thưởng Tết (VNĐ)
                    </label>
                    <CurrencyInput
                      value={eqInput.thirteenthMonthBonus}
                      onChange={(val) => {
                        setEqInput({ ...eqInput, thirteenthMonthBonus: val });
                        setSelectedEqPreset("CUSTOM");
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Thưởng KPI / Hoa hồng kinh doanh đột biến
                    </label>
                    <CurrencyInput
                      value={eqInput.performanceBonus}
                      onChange={(val) => {
                        setEqInput({ ...eqInput, performanceBonus: val });
                        setSelectedEqPreset("CUSTOM");
                      }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tháng nhận các khoản thưởng trên
                    </label>
                    <select
                      value={eqInput.bonusMonth}
                      onChange={(e) => {
                        setEqInput({ ...eqInput, bonusMonth: parseInt(e.target.value) || 12 });
                        setSelectedEqPreset("CUSTOM");
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                    >
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          Tháng {m} {m === 12 ? "(Thường là Tháng 12 hoặc Tháng Tết)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* NGUỒN THU NHẬP THỨ HAI / VÃNG LAI (MÔ PHỎNG NỘP THÊM THUẾ) */}
                <div className="p-4 bg-rose-50/60 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900/50 flex flex-col justify-between gap-3 flex-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                      <Briefcase size={14} className="text-rose-600 dark:text-rose-400" weight="bold" />
                      <span>NGUỒN THU NHẬP THỨ 2 / VÃNG LAI (NẾU CÓ)</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const isCurrentlyActive = (eqInput.secondaryIncome || 0) > 0;
                        const nextIncome = isCurrentlyActive ? 0 : 60000000;
                        setEqInput({
                          ...eqInput,
                          secondaryIncome: nextIncome,
                          secondaryTaxWithheld: Math.round(nextIncome * 0.1),
                        });
                        setSelectedEqPreset("CUSTOM");
                      }}
                      className="text-[10px] px-2 py-0.5 rounded-lg bg-rose-100 hover:bg-rose-200 dark:bg-rose-900/60 dark:hover:bg-rose-800 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 font-bold transition-all cursor-pointer shadow-2xs active:scale-95"
                      title="Nạp nhanh 60 triệu vãng lai để mô phỏng kịch bản nộp thêm thuế cuối năm"
                    >
                      {(eqInput.secondaryIncome || 0) > 0
                        ? "✕ Xóa thu nhập ngoài"
                        : "+ Nạp thử 60Tr (Nộp thêm)"}
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Thu nhập ngoài / Freelance / Part-time cả năm (Gross)
                    </label>
                    <CurrencyInput
                      value={eqInput.secondaryIncome || 0}
                      onChange={(val) => {
                        setEqInput({
                          ...eqInput,
                          secondaryIncome: val,
                          secondaryTaxWithheld: Math.round(val * 0.1),
                        });
                        setSelectedEqPreset("CUSTOM");
                      }}
                      placeholder="0 đ (nếu chỉ có thu nhập 1 nơi)"
                    />
                  </div>

                  {(eqInput.secondaryIncome || 0) > 0 ? (
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          Thuế đã tạm khấu trừ tại nguồn thứ 2 (VNĐ)
                        </label>
                        <span className="text-[10px] text-slate-400">Mặc định 10% (TT 111/2013)</span>
                      </div>
                      <CurrencyInput
                        value={eqInput.secondaryTaxWithheld ?? Math.round((eqInput.secondaryIncome || 0) * 0.1)}
                        onChange={(val) => {
                          setEqInput({ ...eqInput, secondaryTaxWithheld: val });
                          setSelectedEqPreset("CUSTOM");
                        }}
                      />
                      <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1 leading-tight">
                        💡 Nguồn thứ hai tạm khấu trừ 10% tại nguồn. Khi quyết toán tổng thu nhập, biểu thuế lũy tiến tăng bậc nên thường làm phát sinh số thuế <strong>phải nộp thêm</strong>.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-auto pt-2.5 border-t border-rose-200/70 dark:border-rose-900/50 text-[11px] text-rose-800 dark:text-rose-200 space-y-1">
                      <p className="flex items-center gap-1.5 font-bold text-[11px]">
                        <Info size={13} className="text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>Quy định quyết toán thu nhập vãng lai:</span>
                      </p>
                      <p className="text-[10px] leading-relaxed text-slate-600 dark:text-slate-400">
                        Nếu chỉ có duy nhất 1 nguồn thu nhập tại công ty, hãy giữ <strong>0 đ</strong> để Kế toán hoàn thuế tự động vào tài khoản lương trước 31/03.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>


          </div>

          {/* KHỐI 2: KẾT QUẢ DỰ PHÓNG QUYẾT TOÁN (ĐƯA KẾT QUẢ XUỐNG DƯỚI) */}
          <div className="space-y-6">
            {/* THẺ HOÀN THUẾ / PHẢI NỘP THÊM NỔI BẬT */}
            <div className="rounded-3xl p-6 sm:p-8 text-white shadow-md border border-slate-800 bg-slate-900 dark:bg-slate-950 transition-all duration-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border ${
                  eqResult.taxRefundOrDue === 0
                    ? "bg-white/10 text-slate-200 border-white/15"
                    : eqResult.isRefund
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
                    : "bg-rose-500/20 text-rose-300 border-rose-500/30"
                }`}>
                  {eqResult.taxRefundOrDue === 0 ? (
                    <>
                      <CheckCircle size={14} className="text-slate-300" />
                      <span>CÂN BẰNG 100% — KHỚP NGHĨA VỤ THUẾ</span>
                    </>
                  ) : eqResult.isRefund ? (
                    <>
                      <TrendUp size={14} className="text-emerald-300" weight="bold" />
                      <span>DỰ KIẾN ĐƯỢC HOÀN THUẾ</span>
                    </>
                  ) : (
                    <>
                      <AlertTriangle size={14} className="text-rose-300" weight="bold" />
                      <span>DỰ KIẾN PHẢI NỘP THÊM</span>
                    </>
                  )}
                </span>

                <span className="text-[11px] font-semibold text-slate-300 px-2.5 py-0.5 rounded-md bg-white/10 border border-white/10 shadow-2xs">
                  {eqResult.taxRefundOrDue === 0
                    ? "Không phát sinh chênh lệch thuế"
                    : eqResult.isRefund
                    ? (eqInput.secondaryIncome || 0) > 0
                      ? "Bắt buộc tự quyết toán qua eTax Mobile"
                      : "Nhận tiền hoàn qua tài khoản lương công ty"
                    : (eqInput.secondaryIncome || 0) > 0
                    ? "Tự nộp thuế bổ sung trên eTax Mobile"
                    : "Khấu trừ bổ sung qua kỳ lương (Hạn 31/03)"}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <h3 className={`text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight ${
                  eqResult.taxRefundOrDue === 0
                    ? "text-white"
                    : eqResult.isRefund
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}>
                  {eqResult.taxRefundOrDue === 0
                    ? "0 ₫"
                    : `${eqResult.isRefund ? "+" : "-"}${formatVND(eqResult.taxRefundOrDue)}`}
                </h3>
              </div>

              <p className="text-xs sm:text-sm mt-2 leading-relaxed pr-10 sm:pr-0 text-slate-300">
                {eqResult.advice}
                {eqResult.isRefund && (eqInput.secondaryIncome || 0) === 0 && (
                  <span className="block mt-1.5 font-semibold text-white/95 flex items-start gap-1">
                    <Building size={14} className="shrink-0 mt-0.5 text-white/90" />
                    <span>Bạn chỉ có 1 nguồn thu nhập: Hãy nộp Mẫu 08 cho Kế toán công ty trước 31/03 để nhận tiền hoàn trả thẳng vào tài khoản lương.</span>
                  </span>
                )}
                {eqResult.isRefund && (eqInput.secondaryIncome || 0) > 0 && (
                  <span className="block mt-1.5 font-semibold text-amber-200 flex items-start gap-1">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-200" />
                    <span>Bạn có thu nhập từ 2 nơi: Theo luật bạn không được ủy quyền công ty, vui lòng tự nộp hồ sơ quyết toán online trên eTax Mobile trước 30/04.</span>
                  </span>
                )}
                {!eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                  <span className="block mt-1.5 font-bold text-amber-200 flex items-start gap-1">
                    <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-200" />
                    <span>Lưu ý: Nộp thuế bổ sung trước ngày 31/03 (qua công ty) hoặc trước 30/04 (nếu tự quyết toán) để tránh bị tính tiền chậm nộp 0.03%/ngày.</span>
                  </span>
                )}
              </p>

              {/* CỤM NÚT HÀNH ĐỘNG NHANH CHUYỂN ĐỔI (CONVERSION ACTIONS) */}
              {eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                <div className="mt-5 pt-4 border-t border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                  {(eqInput.secondaryIncome || 0) > 0 ? (
                    <>
                      <div className="flex-1 p-2.5 rounded-xl bg-amber-500/25 border border-amber-300/50 text-white text-xs flex items-center gap-2 backdrop-blur-xs">
                        <AlertCircle size={18} weight="fill" className="text-amber-300 shrink-0" />
                        <span className="leading-tight text-[11px]">
                          <strong>Không đủ điều kiện ủy quyền:</strong> Do có thu nhập từ 2 nơi, theo NĐ 126/2020/NĐ-CP bạn phải <strong>tự quyết toán trực tiếp</strong> trên eTax Mobile.
                        </span>
                      </div>
                      <Link
                        href="/huong-dan/quyet-toan"
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-rose-800 hover:bg-rose-50 text-xs font-bold transition-all shadow-md active:scale-[0.99] cursor-pointer text-center"
                        title="Xem quy trình tự quyết toán online nhận tiền hoàn thuế về tài khoản"
                      >
                        <Smartphone size={16} className="text-rose-700 shrink-0" />
                        <span>Hướng dẫn tự quyết toán online trên eTax Mobile</span>
                      </Link>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          const uqTemplate = OFFICIAL_TAX_TEMPLATES.find(
                            (t) => t.id === "mau-08-uq-qtt" || t.id === "mau-02-uq-qtt"
                          );
                          if (uqTemplate) {
                            handleDownloadDoc(uqTemplate.downloadFileName, uqTemplate.rawText);
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs sm:text-sm font-extrabold transition-all shadow-md hover:shadow-lg active:scale-[0.99] cursor-pointer"
                        title="Tải văn bản Word mẫu 08/UQ-QTT-TNCN chuẩn Thông tư 80/2021/TT-BTC nộp cho Kế toán"
                      >
                        <FileText size={18} weight="bold" className="text-emerald-700 shrink-0" />
                        <span>Tải Giấy Ủy Quyền Quyết Toán (Mẫu 08/UQ)</span>
                      </button>

                      <Link
                        href="/huong-dan/quyet-toan"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white/90 hover:text-white text-xs font-medium transition-all border border-white/25 backdrop-blur active:scale-[0.99] cursor-pointer text-center"
                        title="Tùy chọn: Dành cho nhân viên muốn tự quyết toán riêng với cơ quan Thuế thay vì ủy quyền qua công ty"
                      >
                        <Smartphone size={14} className="shrink-0" />
                        <span>Hoặc tự quyết toán riêng qua eTax Mobile</span>
                      </Link>
                    </>
                  )}
                </div>
              )}

              {!eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                <div className="mt-5 pt-4 border-t border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                  <Link
                    href="/huong-dan/quyet-toan"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-rose-800 hover:bg-rose-50 text-xs font-bold transition-all shadow-sm hover:shadow active:scale-[0.99] cursor-pointer text-center"
                    title="Xem quy trình và mốc thời gian nộp thuế bổ sung trước 31/03"
                  >
                    <Smartphone size={16} className="text-rose-700 shrink-0" />
                    <span>Hướng dẫn nộp thuế bổ sung trên eTax Mobile</span>
                  </Link>
                </div>
              )}
            </div>

            {/* SO SÁNH 2 SỐ LIỆU QUYẾT TOÁN */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4">
              <div className="p-3.5 sm:p-5 bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Clock size={12} className="text-red-500 shrink-0" />
                      <span>THUẾ TẠM NỘP 12T</span>
                    </span>
                    <span className="text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                      Đã trích
                    </span>
                  </div>
                  <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
                    {formatVND(eqResult.totalAnnualTaxPaidMonthly)}
                  </p>
                </div>
                <p className="text-[10px] sm:text-[11px] text-slate-500 pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-700/60 leading-tight">
                  {(eqInput.secondaryIncome || 0) > 0
                    ? "Bao gồm công ty chính + tạm khấu trừ 10% nguồn ngoài"
                    : "Bị trừ theo biểu thuế từng tháng (tháng có thưởng nhảy bậc)"}
                </p>
              </div>

              <div className="p-3.5 sm:p-5 bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Scale size={12} className="text-emerald-500 shrink-0" />
                      <span>THUẾ PHẢI NỘP CẢ NĂM</span>
                    </span>
                    <span className={`text-[9px] sm:text-[10px] font-bold px-1.5 sm:px-2 py-0.5 rounded border ${
                      eqResult.isRefund
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                        : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                    }`}>
                      {eqResult.isRefund ? "Dự kiến hoàn thuế" : "Cần nộp thêm"}
                    </span>
                  </div>
                  <p className="text-lg sm:text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatVND(eqResult.annualOfficialTaxOwed)}
                  </p>
                </div>
                <div className="pt-1.5 sm:pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[10px] sm:text-[11px]">
                  <span className="text-slate-500">
                    San phẳng 12T
                  </span>
                  <span className="font-bold font-mono text-emerald-700 dark:text-emerald-400">
                    {eqResult.isRefund ? "+" : "-"}{formatVND(eqResult.taxRefundOrDue)}
                  </span>
                </div>
              </div>
            </div>

            {/* DIỄN BIẾN 12 THÁNG: BIỂU ĐỒ CỘT MINI & BẢNG LƯỚI COMPACT */}
            {(() => {
              const maxIncome = Math.max(...eqResult.monthlyIncomes, 1);
              const maxTax = Math.max(...eqResult.monthlyTaxesPaid, 1);
              const avgMonthlyTax = Math.round(eqResult.annualOfficialTaxOwed / 12);
              const avgTaxPercent = Math.min(85, Math.max(18, Math.round((avgMonthlyTax / maxTax) * 75) + 12));

              return (
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-4">
                  {/* Header & Segmented Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ChartBar size={18} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Diễn Biến Thuế &amp; Thu Nhập 12 Tháng Trong Năm</span>
                      </h3>

                    </div>

                    {/* Toggle View: Biểu đồ vs Bảng lưới */}
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-700/60 rounded-xl self-start sm:self-auto">
                      <button
                        type="button"
                        onClick={() => setEqualizerViewMode("chart")}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          equalizerViewMode === "chart"
                            ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                      >
                        <ChartBar size={14} />
                        <span>Biểu đồ cột</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEqualizerViewMode("grid")}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          equalizerViewMode === "grid"
                            ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                        }`}
                      >
                        <Table size={14} />
                        <span>Bảng lưới 12T</span>
                      </button>
                    </div>
                  </div>

                  {/* CHẾ ĐỘ 1: BIỂU ĐỒ CỘT MINI (12-COLUMN DUAL-LAYER BAR CHART) */}
                  {equalizerViewMode === "chart" && (
                    <div className="pt-1">
                      {/* Legend */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px] mb-3 px-1">
                        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                          <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                            <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 inline-block shrink-0" />
                            <span>Thu nhập Gross</span>
                          </span>
                          <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block shrink-0" />
                            <span>Thuế 0đ</span>
                          </span>
                          <span className="flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400">
                            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-amber-500 to-orange-500 inline-block shadow-2xs shrink-0" />
                            <span>T{eqInput.bonusMonth}: Nhảy vọt thuế</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold text-[10px] sm:text-[11px]">
                          <span className="inline-block w-3 sm:w-4 border-t-2 border-dashed border-emerald-500 shrink-0" />
                          <span>Thuế BQ san phẳng</span>
                        </div>
                      </div>

                      {/* 12 Bars Graphic */}
                      <div className="relative h-60 pt-8 pb-7 px-2 sm:px-3 bg-slate-50/60 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-750 flex items-end justify-between gap-1 sm:gap-2">
                        {/* Average Tax Reference Line */}
                        <div
                          className="absolute left-2 right-2 border-t-2 border-dashed border-emerald-500/80 dark:border-emerald-400/80 pointer-events-none z-10 transition-all duration-300"
                          style={{ bottom: `calc(${avgTaxPercent}% * 0.72 + 28px)` }}
                        >
                          <span className="absolute left-1 -top-4 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-slate-800/95 px-2 py-0.5 rounded-md shadow-2xs font-mono tabular-nums border border-emerald-200/60 dark:border-emerald-800/60">
                            BQ quyết toán: {formatVND(avgMonthlyTax)}/tháng
                          </span>
                        </div>

                        {/* 12 Month Columns */}
                        {eqResult.monthlyIncomes.map((inc, i) => {
                          const hasBonus = ((eqInput.thirteenthMonthBonus || 0) > 0 || (eqInput.performanceBonus || 0) > 0);
                          const isBonus = (i + 1 === eqInput.bonusMonth) && hasBonus;
                          const tax = eqResult.monthlyTaxesPaid[i];
                          // Cột nền thu nhập Gross (Pillar height)
                          const incomeHeightPercent = Math.max(38, Math.min(100, Math.round((inc / maxIncome) * 85)));
                          // Tỷ lệ chiều cao cột thuế
                          const taxHeightPercent = tax > 0 ? Math.max(25, Math.min(100, Math.round((tax / maxTax) * 85) + 15)) : 0;

                          return (
                            <div
                              key={i}
                              className="flex-1 flex flex-col items-center justify-end h-full relative group cursor-pointer"
                            >
                              {/* Tooltip on hover */}
                              <div className="absolute -top-14 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                                <div className="bg-slate-900 text-white text-[10px] rounded-lg py-1.5 px-2.5 shadow-lg whitespace-nowrap text-center font-mono">
                                  <p className="font-bold text-slate-200">Tháng {i + 1}</p>
                                  <p className="text-slate-300">Gross: {formatVND(inc)}</p>
                                  <p className={isBonus ? "text-amber-300 font-bold" : tax === 0 ? "text-emerald-300 font-bold" : "text-slate-300"}>
                                    Thuế: {formatVND(tax)} {tax === 0 ? "(Dưới mức giảm trừ)" : ""}
                                  </p>
                                </div>
                                <div className="w-2 h-2 bg-slate-900 rotate-45 -mt-1" />
                              </div>

                              {/* Bar top indicator */}
                              {isBonus ? (
                                <div className="mb-1.5 flex flex-col items-center animate-bounce">
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-extrabold font-mono tabular-nums shadow-sm whitespace-nowrap">
                                    {formatVND(tax).replace(' ₫', '')}
                                  </span>
                                  <Gift size={11} className="text-amber-500 mt-0.5" weight="fill" />
                                </div>
                              ) : (
                                <div className="mb-1 flex flex-col items-center">
                                  {tax === 0 ? (
                                    <span className="text-[8px] sm:text-[9px] font-bold font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/80 px-1 py-0.2 rounded whitespace-nowrap">
                                      0 ₫
                                    </span>
                                  ) : (
                                    <span className="text-[9px] font-mono tabular-nums text-slate-500 font-semibold">
                                      {formatVND(tax).replace(' ₫', '').replace('.000', 'k')}
                                    </span>
                                  )}
                                </div>
                              )}

                              {/* Dual-layer Column: Cột nền thu nhập (Outer Pillar) + Cột thuế (Inner Bar) */}
                              <div
                                className={`w-full max-w-[48px] sm:max-w-[56px] rounded-t-xl transition-all duration-300 relative flex flex-col justify-end overflow-hidden ${
                                  isBonus
                                    ? "bg-amber-100/70 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-700/80"
                                    : "bg-slate-200/80 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 border border-slate-300/60 dark:border-slate-700/60"
                                }`}
                                style={{ height: `${incomeHeightPercent * 0.72}%` }}
                              >
                                {isBonus ? (
                                  <div
                                    className="w-full rounded-t-lg bg-amber-500 dark:bg-amber-600 transition-all duration-300"
                                    style={{ height: `${taxHeightPercent}%` }}
                                  />
                                ) : tax > 0 ? (
                                  <div
                                    className="w-full rounded-t-lg bg-slate-400 dark:bg-slate-600 transition-all duration-300"
                                    style={{ height: `${taxHeightPercent}%` }}
                                  />
                                ) : (
                                  <div className="w-full py-1 text-center">
                                    <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 block uppercase tracking-tighter">
                                      {formatVND(inc).replace(' ₫', '').replace('.000.000', 'M')}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {/* X Axis Label */}
                              <div className="absolute -bottom-6 flex flex-col items-center">
                                <span
                                  className={`text-[10px] font-mono ${
                                    isBonus
                                      ? "font-black text-amber-600 dark:text-amber-400 scale-110"
                                      : "text-slate-500 dark:text-slate-400 font-semibold"
                                  }`}
                                >
                                  T{i + 1}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Quick Insights Strip below chart */}
                      <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-700">
                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
                          <span className="text-[10px] font-bold text-slate-400 block uppercase flex items-center gap-1">
                            <CalendarDots size={11} className="text-slate-400 shrink-0" weight="bold" />
                            <span>
                              {((eqInput.thirteenthMonthBonus || 0) > 0 || (eqInput.performanceBonus || 0) > 0)
                                ? "11 Tháng Thường"
                                : "12 Tháng Đều Đặn"}
                            </span>
                          </span>
                          <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono tabular-nums mt-0.5">
                            {formatVND(eqInput.baseMonthlySalary)}/tháng
                          </p>
                          <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Thuế tạm trừ: {formatVND(eqResult.monthlyTaxesPaid[eqInput.bonusMonth === 1 ? 1 : 0])}
                          </p>
                        </div>

                        {((eqInput.thirteenthMonthBonus || 0) > 0 || (eqInput.performanceBonus || 0) > 0) ? (
                          <div className="p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
                            <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 block uppercase flex items-center gap-1">
                              <Gift size={11} weight="fill" />
                              <span>Tháng {eqInput.bonusMonth} (Thưởng Tết)</span>
                            </span>
                            <p className="text-xs font-extrabold text-amber-900 dark:text-amber-200 font-mono tabular-nums mt-0.5">
                              {formatVND(eqResult.monthlyIncomes[eqInput.bonusMonth - 1])}
                            </p>
                            <p className="text-[10px] text-amber-700 dark:text-amber-300 font-mono font-bold mt-0.5">
                              Thuế vọt: {formatVND(eqResult.monthlyTaxesPaid[eqInput.bonusMonth - 1])} (Nhảy bậc)
                            </p>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70">
                            <span className="text-[10px] font-bold text-slate-400 block uppercase flex items-center gap-1">
                              <CheckCircle size={11} />
                              <span>Khoản Thưởng Trong Năm</span>
                            </span>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 font-mono tabular-nums mt-0.5">
                              Không có thưởng đột biến
                            </p>
                            <p className="text-[10px] text-slate-500 mt-0.5">
                              Thu nhập 12 tháng đều đặn 100%
                            </p>
                          </div>
                        )}

                        <div className={`p-2.5 rounded-xl border ${
                          eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                            ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800"
                            : "bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800"
                        }`}>
                          <span className={`text-[10px] font-bold block uppercase flex items-center gap-1 ${
                            eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                          }`}>
                            <ArrowCounterClockwise size={11} className={eqResult.taxRefundOrDue === 0 || eqResult.isRefund ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"} weight="bold" />
                            <span>{eqResult.taxRefundOrDue === 0 ? "Khớp Quyết Toán" : eqResult.isRefund ? "Được Hoàn Trả" : "Phải Nộp Thêm"}</span>
                          </span>
                          <p className={`text-xs font-extrabold font-mono tabular-nums mt-0.5 ${
                            eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                              ? "text-emerald-700 dark:text-emerald-300"
                              : "text-rose-700 dark:text-rose-300"
                          }`}>
                            {eqResult.taxRefundOrDue === 0 ? "0 ₫" : `${eqResult.isRefund ? "+" : "-"}${formatVND(eqResult.taxRefundOrDue)}`}
                          </p>
                          <p className={`text-[10px] mt-0.5 ${
                            eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                              ? "text-emerald-600/90 dark:text-emerald-400/90"
                              : "text-rose-600/90 dark:text-rose-400/90"
                          }`}>
                            {eqResult.taxRefundOrDue === 0
                              ? "Thu nhập đều đặn, không lệch thuế"
                              : eqResult.isRefund
                              ? "San phẳng 12 tháng hoàn tiền"
                              : "Cần nộp trước ngày 31/03"}
                          </p>
                        </div>
                      </div>

                      {/* Lời giải thích bản chất hoàn thuế của Kế toán trưởng */}
                      {eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                        <div className="mt-3 p-3 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                          <Lightbulb size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" weight="bold" />
                          <p className="text-[11px] leading-relaxed">
                            <strong>Nguyên lý kế toán thuế:</strong> Tháng {eqInput.bonusMonth} bạn nhận tiền thưởng nên thu nhập bị tạm trừ ở <strong>bậc thuế suất cao</strong>. Khi quyết toán năm, toàn bộ khoản thưởng được chia đều san phẳng cho 12 tháng, kéo thu nhập rớt về <strong>bậc thuế suất thấp hơn</strong>. Khoản chênh lệch thuế suất đó chính là số tiền <strong className="font-mono text-emerald-700 dark:text-emerald-300">+{formatVND(eqResult.taxRefundOrDue)}</strong> mà bạn được nhận lại!
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* CHẾ ĐỘ 2: BẢNG LƯỚI COMPACT 12 THÁNG (ZERO SCROLLBAR) */}
                  {equalizerViewMode === "grid" && (
                    <div className="pt-1">
                      <div className="grid sm:grid-cols-2 gap-3">
                        {/* Cột 1: Tháng 1 đến Tháng 6 */}
                        <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                          <div className="bg-slate-50 dark:bg-slate-900/80 px-3 py-2 text-[11px] font-bold text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 flex justify-between">
                            <span>6 Tháng Đầu Năm (T1 – T6)</span>
                            <span>Thuế tạm nộp</span>
                          </div>
                          <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                            {eqResult.monthlyIncomes.slice(0, 6).map((inc, idx) => {
                              const monthNum = idx + 1;
                              const isBonus = monthNum === eqInput.bonusMonth;
                              const tax = eqResult.monthlyTaxesPaid[idx];
                              return (
                                <div
                                  key={monthNum}
                                  className={`p-2.5 flex items-center justify-between ${
                                    isBonus
                                      ? "bg-amber-50 dark:bg-amber-950/50 font-bold border-l-4 border-amber-500"
                                      : "hover:bg-slate-50/60 dark:hover:bg-slate-800/60"
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className={`w-7 text-[11px] font-bold font-mono ${isBonus ? "text-amber-700 dark:text-amber-400" : "text-slate-500"}`}>
                                      T{monthNum}
                                    </span>
                                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                      {formatVND(inc)}
                                    </span>
                                    {isBonus && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-bold uppercase">
                                        Thưởng Tết
                                      </span>
                                    )}
                                  </div>
                                  <span className={`font-mono tabular-nums ${isBonus ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-red-500"}`}>
                                    {formatVND(tax)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Cột 2: Tháng 7 đến Tháng 12 */}
                        <div className="border border-slate-200 dark:border-slate-700 rounded-2xl overflow-hidden">
                          <div className="bg-slate-50 dark:bg-slate-900/80 px-3 py-2 text-[11px] font-bold text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 flex justify-between">
                            <span>6 Tháng Cuối Năm (T7 – T12)</span>
                            <span>Thuế tạm nộp</span>
                          </div>
                          <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                            {eqResult.monthlyIncomes.slice(6, 12).map((inc, idx) => {
                              const monthNum = idx + 7;
                              const isBonus = monthNum === eqInput.bonusMonth;
                              const tax = eqResult.monthlyTaxesPaid[idx + 6];
                              return (
                                <div
                                  key={monthNum}
                                  className={`p-2.5 flex items-center justify-between ${
                                    isBonus
                                      ? "bg-amber-50 dark:bg-amber-950/50 font-bold border-l-4 border-amber-500"
                                      : "hover:bg-slate-50/60 dark:hover:bg-slate-800/60"
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className={`w-7 text-[11px] font-bold font-mono ${isBonus ? "text-amber-700 dark:text-amber-400" : "text-slate-500"}`}>
                                      T{monthNum}
                                    </span>
                                    <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                      {formatVND(inc)}
                                    </span>
                                    {isBonus && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9px] font-bold uppercase">
                                        Thưởng Tết
                                      </span>
                                    )}
                                  </div>
                                  <span className={`font-mono tabular-nums ${isBonus ? "text-amber-600 dark:text-amber-400 font-extrabold" : "text-red-500"}`}>
                                    {formatVND(tax)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
