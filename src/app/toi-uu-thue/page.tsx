"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Smartphone } from "lucide-react";
import {
  ShieldCheck,
  UsersThree as Users,
  CalendarCheck as CalendarCheck2,
  FileText,
  Sparkle as Sparkles,
  ArrowRight,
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

  const [activeTab, setActiveTab] = useState<
    "dependents" | "restructure" | "family" | "equalizer"
  >("dependents");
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
  const handleMarkDocumentsSubmitted = (id: string) => {
    setDependents((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, documentsStatus: "SUBMITTED" }
          : item
      )
    );
    setActionSuccessMsg("✓ Đã tiếp nhận đủ hồ sơ giấy tờ! Trạng thái chuyển sang: Sẵn sàng phê duyệt.");
    setTimeout(() => setActionSuccessMsg(null), 4000);
    setViewingDependent((prev) =>
      prev && prev.id === id ? { ...prev, documentsStatus: "SUBMITTED" } : prev
    );
  };

  // Duyệt hồ sơ NPT (Admin / Kế toán - Chỉ duyệt khi đã nộp đủ hồ sơ)
  const handleApproveDocs = (id: string) => {
    setDependents((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status: "ACTIVE", documentsStatus: "VERIFIED" }
          : item
      )
    );
    setActionSuccessMsg("✓ Đã xác nhận hồ sơ hợp lệ và kích hoạt giảm trừ NPT thành công!");
    setTimeout(() => setActionSuccessMsg(null), 4000);
    setViewingDependent((prev) =>
      prev && prev.id === id ? { ...prev, status: "ACTIVE", documentsStatus: "VERIFIED" } : prev
    );
  };

  // Xóa NPT khỏi danh sách
  const handleDeleteDependent = (id: string) => {
    if (confirm("Bạn có chắc chắn muốn xóa người phụ thuộc này khỏi danh sách?")) {
      setDependents((prev) => prev.filter((item) => item.id !== id));
      setActionSuccessMsg("Đã xóa người phụ thuộc khỏi danh sách!");
      setTimeout(() => setActionSuccessMsg(null), 3000);
      if (viewingDependent?.id === id) {
        setViewingDependent(null);
      }
    }
  };

  // Submit đăng ký NPT mới
  const handleCreateDependent = (e: React.FormEvent) => {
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

    const emp = COMPANY_EMPLOYEES.find((e) => e.code === newDepForm.employeeCode) || {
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

    setDependents((prev) => [newDep, ...prev]);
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

  // ============================================================================
  // PRESET BENCHMARKS CHUẨN ĐỂ LOẠI BỎ HOÀN TOÀN BẪY ZERO-STATE CHẾT
  // ============================================================================
  const RESTRUCTURE_PRESETS = useMemo(
    () => ({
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
        baseMonthlySalary: 35000000,
        region: "I" as Region,
        dependents: 1,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 35000000,
        performanceBonus: 0,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
      BONUS_3M: {
        baseMonthlySalary: 35000000,
        region: "I" as Region,
        dependents: 1,
        period: "H1_2026" as Period,
        thirteenthMonthBonus: 35000000,
        performanceBonus: 70000000,
        bonusMonth: 12,
        secondaryIncome: 0,
        secondaryTaxWithheld: 0,
      },
      EVEN_12M: {
        baseMonthlySalary: 35000000,
        region: "I" as Region,
        dependents: 1,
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
  // STATE 1: TÁI CƠ CẤU THU NHẬP & PHÚC LỢI MIỄN THUẾ (Mặc định gói 35Tr phổ biến)
  // ============================================================================
  const [resInput, setResInput] = useState<IncomeRestructureInput>(
    RESTRUCTURE_PRESETS.POPULAR_35M
  );
  const [selectedResPreset, setSelectedResPreset] = useState<
    "20M" | "35M" | "50M" | "CUSTOM"
  >("35M");
  const [showAdvancedDeductions, setShowAdvancedDeductions] = useState<boolean>(false);
  const resResult = useMemo(() => calculateIncomeRestructure(resInput), [resInput]);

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
    FAMILY_PRESETS.PAIR_45_25
  );
  const [selectedFamPreset, setSelectedFamPreset] = useState<
    "30_15" | "45_25" | "60_35" | "CUSTOM"
  >("45_25");
  const famResult = useMemo(() => optimizeFamilyTax(famInput), [famInput]);
  const [showFamilyMatrix, setShowFamilyMatrix] = useState(false);

  const handleCalculateFamily = () => {
    setActionSuccessMsg("Đã tìm phương án phân bổ người phụ thuộc tối ưu nhất cho gia đình!");
    setTimeout(() => setActionSuccessMsg(null), 3000);
  };

  const handleLoadSampleFamily = () => {
    setFamInput(FAMILY_PRESETS.PAIR_45_25);
    setSelectedFamPreset("45_25");
  };

  // ============================================================================
  // STATE 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (Mặc định 35Tr + Thưởng Tết)
  // ============================================================================
  const [eqInput, setEqInput] = useState<AnnualEqualizerInput>(
    EQUALIZER_PRESETS.BONUS_1M
  );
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
    setEqInput(EQUALIZER_PRESETS.BONUS_1M);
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
    <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-6 space-y-8">
      {/* HEADER SECTION */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
          <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>Hệ Thống Hoạch Định Thuế Chuyên Sâu 2026</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Chiến Lược Tối Ưu Thuế TNCN Hợp Pháp
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
          Áp dụng triệt để các quy định miễn thuế, phân bổ người phụ thuộc thông minh, cân bằng thu nhập đột biến và tải mẫu biểu chuẩn của Tổng cục Thuế.
        </p>
      </div>

      {/* TABS ĐIỀU HƯỚNG 4 CÔNG CỤ HOẠCH ĐỊNH & THƯ VIỆN BIỂU MẪU */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 w-full max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl mx-auto">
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
            <Users size={16} />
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
            <CalendarCheck2 size={16} />
            <span>Dự Phóng Quyết Toán</span>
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
        <div className="space-y-6 animate-in fade-in duration-150">
          {/* Thông báo thao tác thành công */}
          {actionSuccessMsg && (
            <div className="flex items-center gap-3 p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300">
              <CheckCircle size={20} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="text-sm font-semibold">{actionSuccessMsg}</p>
            </div>
          )}

          {/* Banner phân quyền RBAC */}
          <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-r from-emerald-50/70 via-teal-50/40 to-slate-50 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-slate-900 border border-emerald-200/60 dark:border-emerald-800/60 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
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
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  {isAdminOrAccountant
                    ? "Phê duyệt hồ sơ NPT, theo dõi hạn hồ sơ và đồng bộ tự động vào kỳ tính lương hàng tháng."
                    : "Mỗi người phụ thuộc hợp lệ được giảm trừ 4.400.000 đ/tháng (52.800.000 đ/năm) vào thu nhập tính thuế."}
                </p>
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
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {isAdminOrAccountant ? "Toàn bộ nhân sự" : "Hồ sơ của bạn"}
                </p>
              </div>
              <div className="size-11 rounded-2xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center">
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
              <div className="size-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle size={22} />
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Chờ Bổ Sung Hồ Sơ
                </p>
                <p className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-1 tabular-nums">
                  {pendingNpt} <span className="text-xs font-normal text-slate-500">hồ sơ</span>
                </p>
                <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80 mt-0.5">
                  Cần nộp giấy tờ xác minh
                </p>
              </div>
              <div className="size-11 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <AlertCircle size={22} />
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
              <div className="size-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <TrendingDown size={22} />
              </div>
            </div>
          </div>

          {/* Thước Đo Mức Thuế Tiết Kiệm Hàng Tháng (Interactive Savings Meter) */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <TrendUp size={20} className="text-emerald-600" />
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
                <div className="flex bg-slate-100 dark:bg-slate-700 p-1 rounded-xl">
                  {[1, 2, 3, 4, 5].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => setSavingsNptCount(count)}
                      className={`px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        savingsNptCount === count
                          ? "bg-white dark:bg-slate-900 text-emerald-600 shadow-sm"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Bố cục 2 nửa: Bên trái (Tổng tiền tiết kiệm) & Bên phải (Thước đo lũy tiến 7 bậc) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* NỬA TRÁI: Thẻ hiển thị Tổng tiền thuế tiết kiệm (Focal Point: Số to, in đậm, nổi bật) */}
              <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-emerald-50/90 via-teal-50/60 to-white dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-slate-800/80 border border-emerald-200/90 dark:border-emerald-800/80 flex flex-col justify-between shadow-xs">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
                      <TrendUp size={14} weight="bold" />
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
                      <span className="text-3xl sm:text-4xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums font-mono tracking-tight">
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
                <div className="p-4 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-emerald-100 dark:border-emerald-900/50 shadow-xs">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-400">
                      Tích lũy cả năm (12 tháng):
                    </p>
                    <span className="text-xs font-semibold text-teal-600/90 dark:text-teal-400 font-mono">
                      +12 tháng
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-2xl sm:text-3xl font-black text-teal-700 dark:text-teal-300 tabular-nums font-mono tracking-tight">
                      {formatVND(meterYearlySavings)}
                    </span>
                    <span className="text-xs font-bold text-teal-600/80">/năm</span>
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
                            isSelected
                              ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-500/20 text-emerald-950 dark:text-emerald-100 shadow-xs"
                              : "bg-slate-50 dark:bg-slate-850 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-extrabold text-slate-500 dark:text-slate-400">
                              Bậc {b.bracket}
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
                      className="bg-gradient-to-r from-emerald-500 to-teal-400 h-2.5 rounded-full transition-all duration-300"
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
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1 sm:flex-initial">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm tên NPT, CCCD, Tên NV..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as "ALL" | "ACTIVE" | "PENDING_DOCS")}
                  aria-label="Lọc theo trạng thái hồ sơ"
                  className="py-1.5 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none"
                >
                  <option value="ALL">Tất cả trạng thái</option>
                  <option value="ACTIVE">Đang hiệu lực (Active)</option>
                  <option value="PENDING_DOCS">Chờ bổ sung hồ sơ</option>
                </select>

                {isAdminOrAccountant && (
                  <select
                    value={filterDepartment}
                    onChange={(e) => setFilterDepartment(e.target.value)}
                    aria-label="Lọc theo phòng ban"
                    className="py-1.5 px-3 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none"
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

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    {isAdminOrAccountant && <th className="py-3 px-4">Nhân sự</th>}
                    <th className="py-3 px-4">Người phụ thuộc</th>
                    <th className="py-3 px-4">Mối quan hệ</th>
                    <th className="py-3 px-4">Ngày sinh &amp; CCCD</th>
                    <th className="py-3 px-4">Bắt đầu giảm trừ</th>
                    <th className="py-3 px-4">Trạng thái hồ sơ</th>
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
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {item.relationship}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <p className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200">{item.birthDate}</p>
                          <p className="text-xs font-mono font-medium text-slate-700 dark:text-slate-200 mt-0.5">{item.idNumber}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                            {item.startDate}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-col gap-1 items-start">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {item.status === "ACTIVE" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle size={10} /> Đang hiệu lực
                                </span>
                              ) : item.documentsStatus === "SUBMITTED" ? (
                                <>
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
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
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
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
                              className={`text-[10px] ${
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
                              <FileText size={15} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteDependent(item.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                              title="Xóa người phụ thuộc"
                            >
                              <Trash size={15} />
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
                  className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  title="Mở thư viện tải về các biểu mẫu chuẩn để điền hồ sơ"
                >
                  <Download size={14} />
                  <span>Tải biểu mẫu điền (.doc)</span>
                </button>
                <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                  4 Nhóm Đối Tượng
                </span>
                <button
                  type="button"
                  onClick={() => setIsChecklistCollapsed(!isChecklistCollapsed)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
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
                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/40 p-2 rounded-xl flex items-start gap-1.5">
                      <AlertCircle size={14} className="shrink-0 mt-0.5" />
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
                <div className="size-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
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
                <div className="p-3 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <FilePdf size={18} weight="bold" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {viewingDependent.attachedFileName}
                      </p>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                        {viewingDependent.attachedFileSize || "1.4 MB"} • Chứng từ số hóa lưu trữ
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 text-[10px] font-bold shrink-0">
                    Sẵn sàng giải trình
                  </span>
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
              </div>
            </div>

            {/* Footer buttons */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setViewingDependent(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold text-xs transition-colors cursor-pointer"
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
        <div className="grid lg:grid-cols-12 gap-8">
          {/* CỘT NHẬP DỮ LIỆU */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign size={18} className="text-emerald-600" />
                  <span>1. Lương Thỏa Thuận & Vùng Lương</span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setResInput(RESTRUCTURE_PRESETS.ZERO);
                    setSelectedResPreset("CUSTOM");
                  }}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                  title="Đặt lại tất cả các ô về 0 đ để tự điền từ đầu"
                >
                  <ArrowCounterClockwise size={12} weight="bold" />
                  <span>Xóa trắng (0 đ)</span>
                </button>
              </div>

              {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS) */}
              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Gợi ý mức thu nhập tham chiếu:</span>
                  </span>
                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 hidden sm:inline">
                    Click để nạp ngay cấu trúc lương tối ưu
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResInput(RESTRUCTURE_PRESETS.BASIC_20M);
                      setSelectedResPreset("20M");
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedResPreset === "20M"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Ví dụ: 20Tr</span>
                    <span className="block text-[10px] font-normal opacity-80 mt-0.5">Cơ bản</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResInput(RESTRUCTURE_PRESETS.POPULAR_35M);
                      setSelectedResPreset("35M");
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedResPreset === "35M"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Ví dụ: 35Tr</span>
                    <span className="block text-[10px] font-normal opacity-80 mt-0.5">Phổ biến</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setResInput(RESTRUCTURE_PRESETS.MANAGEMENT_50M);
                      setSelectedResPreset("50M");
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedResPreset === "50M"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Ví dụ: 50Tr</span>
                    <span className="block text-[10px] font-normal opacity-80 mt-0.5">Quản lý</span>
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
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số người phụ thuộc
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={resInput.dependents}
                      onChange={(e) => {
                        setResInput({
                          ...resInput,
                          dependents: Math.max(0, parseInt(e.target.value) || 0),
                        });
                        setSelectedResPreset("CUSTOM");
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* PHẦN PHỤ CẤP MIỄN THUẾ PHỔ BIẾN */}
              <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-700 pt-4 pb-1">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldCheck size={18} className="text-emerald-600" />
                  <span>2. Phụ Cấp Phổ Biến (Miễn Thuế TNCN)</span>
                </h2>
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-md border border-emerald-200/50 dark:border-emerald-800/40">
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

                {/* Trang phục & Điện thoại xăng xe */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                        <Shirt size={13} className="text-blue-500" />
                        <span>Trang phục</span>
                      </label>
                      <span className="text-[10px] text-slate-400">Trần ~416k/tháng</span>
                    </div>
                    <CurrencyInput
                      value={resInput.uniformAllowance}
                      onChange={(val) => {
                        setResInput({ ...resInput, uniformAllowance: val });
                        setSelectedResPreset("CUSTOM");
                      }}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                        <PhoneCall size={13} className="text-purple-500" />
                        <span>Điện thoại, xăng xe</span>
                      </label>
                      <span className="text-[10px] text-slate-400">Khoán chi</span>
                    </div>
                    <CurrencyInput
                      value={resInput.telephoneTravelAllowance}
                      onChange={(val) => {
                        setResInput({ ...resInput, telephoneTravelAllowance: val });
                        setSelectedResPreset("CUSTOM");
                      }}
                    />
                  </div>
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
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-1">Ngày thường (150%)</span>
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
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-1">Cuối tuần (200%)</span>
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
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-1">Ngày lễ (300%)</span>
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
                    <div className="p-1.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                      <Heart size={15} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 transition-colors">
                          {showAdvancedDeductions ? "Thu gọn giảm trừ nâng cao" : "+ Bổ sung khoản giảm trừ nâng cao"}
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

              <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Tự động tính theo thời gian thực</span>
                </div>
                <button
                  type="button"
                  onClick={handleLoadSampleRestructure}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-300 font-semibold transition-all cursor-pointer"
                  title="Khôi phục lại dữ liệu mẫu 35Tr phổ biến"
                >
                  ↺ Đặt lại mẫu (35Tr)
                </button>
              </div>
            </div>
          </div>

          {/* CỘT KẾT QUẢ SO SÁNH TRƯỚC VS SAU */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* THẺ TỔNG TIẾT KIỆM NỔI BẬT */}
            <div className="bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-white/10 rounded-full blur-2xl" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                {resResult.totalGrossIncome === 0 ? (
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold mb-2">
                      <Sparkles className="size-3.5" />
                      <span>SẴN SÀNG MÔ PHỎNG</span>
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-black font-mono">
                      Nhập lương để bắt đầu
                    </h3>
                    <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                      Hệ thống sẽ tự động bóc tách các khoản phụ cấp miễn thuế và tính số tiền tiết kiệm được.
                    </p>
                  </div>
                ) : (
                  <div>
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold mb-2">
                      <Sparkles className="size-3.5" />
                      <span>KẾT QUẢ TỐI ƯU HÓA</span>
                    </span>
                    <h3 className="text-2xl sm:text-3xl font-black font-mono tabular-nums">
                      Tiết kiệm {formatVND(resResult.annualSavings)} / năm
                    </h3>
                    <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                      Tương đương bạn giữ lại thêm ~ <span className="font-mono tabular-nums font-semibold">{formatVND(resResult.monthlySavings)}</span> vào tài khoản mỗi tháng
                    </p>
                  </div>
                )}
                <div className="text-right sm:border-l sm:border-white/20 sm:pl-6 shrink-0">
                  <p className="text-xs text-emerald-200 font-medium">Thuế suất thực tế giảm</p>
                  <p className="text-2xl sm:text-3xl font-black mt-0.5 font-mono tabular-nums">
                    {resResult.effectiveTaxRateBefore}% → {resResult.effectiveTaxRateAfter}%
                  </p>
                </div>
              </div>
            </div>

            {/* BẢNG SO SÁNH 2 CỘT: TRƯỚC VS SAU */}
            {resResult.totalGrossIncome === 0 ? (
              <div className="p-6 sm:p-8 bg-white dark:bg-slate-800 rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-5 text-center sm:text-left">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
                    <Sparkles size={24} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                      Chưa có số liệu để so sánh cấu trúc lương
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Vui lòng nhập lương cơ bản ở cột bên trái hoặc chọn nhanh gói Benchmark mẫu để xem phân tích bóc tách tức thì.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLoadSampleRestructure}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Sparkles size={14} />
                  <span>Nạp Ngay Gói 35Tr Mẫu</span>
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {/* Cột Chưa tối ưu */}
                <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between">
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
                      <div className="flex justify-between items-center py-1.5 px-2.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/20 text-slate-800 dark:text-slate-200">
                        <span className="font-bold text-rose-700 dark:text-rose-400">Thuế TNCN nộp:</span>
                        <span className="text-sm font-extrabold font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          {formatVND(resResult.taxAmountBefore)}/tháng
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center text-xs">
                    <span className="text-slate-500 font-medium">Thực nhận (Net):</span>
                    <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.netIncomeBefore)}
                    </span>
                  </div>
                </div>

                {/* Cột Đã tối ưu */}
                <div className="p-5 bg-emerald-50/50 dark:bg-emerald-950/25 rounded-3xl border border-emerald-300 dark:border-emerald-800 shadow-sm flex flex-col justify-between">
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
                        <span>Được miễn thuế:</span>
                        <span className="font-mono tabular-nums">- {formatVND(resResult.totalExemptIncome)}</span>
                      </div>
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
                  <div className="pt-3 mt-3 border-t border-emerald-200 dark:border-emerald-800 flex justify-between items-center text-xs">
                    <span className="text-emerald-800 dark:text-emerald-300 font-semibold">Thực nhận (Net):</span>
                    <div className="text-right">
                      <span className="text-base font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatVND(resResult.netIncomeAfter)}
                      </span>
                      {resResult.monthlySavings > 0 && (
                        <span className="block text-[10px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          (+ {formatVND(resResult.monthlySavings)}/tháng)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* BẢNG CHI TIẾT CÁC KHOẢN ĐƯỢC MIỄN THUẾ */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Chi tiết các khoản thu nhập được loại trừ khỏi thuế TNCN</span>
                <span className="text-xs font-extrabold text-emerald-600">
                  Tổng: {formatVND(resResult.totalExemptIncome + resResult.totalExtraDeductions)}/tháng
                </span>
              </h3>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Tiền ăn trưa / ăn giữa ca
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Miễn theo Thông tư 26/2015/TT-BLĐTBXH
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptLunch)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Tiền trang phục công sở
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Miễn tối đa 5 triệu đồng/năm theo TT 111/2013/TT-BTC
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptUniform)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Khoán chi điện thoại & công tác phí
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Quy định rõ trong quy chế tài chính nội bộ công ty
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptTelephoneTravel)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Phần chênh lệch tiền làm thêm giờ (OT)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      50% ngày thường, 100% cuối tuần, 200% ngày lễ được miễn thuế hoàn toàn
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptOT)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Hưu trí tự nguyện + Từ thiện + Quỹ NCKH
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Khấu trừ thẳng vào thu nhập chịu thuế trước khi tính lũy tiến
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.totalExtraDeductions)}
                  </span>
                </div>
              </div>

              {/* LỜI KHUYÊN ĐÀM PHÁN TỐI ƯU THUẾ */}
              <div className="p-4 bg-gradient-to-r from-amber-50 to-orange-50/50 dark:from-amber-950/40 dark:to-orange-950/20 border border-amber-200 dark:border-amber-900/60 rounded-3xl space-y-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200 uppercase tracking-wide">
                      Chiến Lược Đàm Phán Lương Với HR & Kế Toán
                    </h4>
                    <p className="text-[11px] text-amber-700 dark:text-amber-400">
                      Thay vì nhận lương gộp 100% tính thuế, hãy đề xuất cấu trúc theo 3 khoản phúc lợi miễn thuế:
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2.5 pt-1">
                  <div className="p-2.5 bg-white/80 dark:bg-slate-800/80 rounded-2xl border border-amber-200/60 dark:border-amber-900/40">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <Utensils size={13} className="text-amber-600" />
                      <span>Ăn trưa: 730k</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      Tách 730.000 đ/tháng vào phụ cấp ăn giữa ca hoặc nhận suất ăn công ty (miễn 100%).
                    </p>
                  </div>

                  <div className="p-2.5 bg-white/80 dark:bg-slate-800/80 rounded-2xl border border-amber-200/60 dark:border-amber-900/40">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <Shirt size={13} className="text-blue-600" />
                      <span>Trang phục: 416k</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      Nhận phụ cấp trang phục bằng tiền tối đa 5 triệu/năm (~416.000 đ/tháng).
                    </p>
                  </div>

                  <div className="p-2.5 bg-white/80 dark:bg-slate-800/80 rounded-2xl border border-amber-200/60 dark:border-amber-900/40">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                      <PhoneCall size={13} className="text-purple-600" />
                      <span>Khoán chi công tác</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                      Khoán chi điện thoại, xăng xe công tác phí theo quy chế nội bộ doanh nghiệp.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: TỐI ƯU THUẾ CHO CẶP ĐÔI / GIA ĐÌNH (FAMILY TAX OPTIMIZER)        */}
      {/* ==================================================================== */}
      {activeTab === "family" && (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users size={22} className="text-emerald-600" />
                  <span>Thuật Toán Phân Bổ Người Phụ Thuộc (NPT Sharing Optimizer)</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Đăng ký con cái/bố mẹ già cho ai để tổng số thuế cả 2 vợ chồng nộp về ngân sách là THẤP NHẤT?
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.ZERO);
                    setSelectedFamPreset("CUSTOM");
                  }}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                  title="Đặt lại tất cả các ô về 0 đ để tự điền từ đầu"
                >
                  <ArrowCounterClockwise size={12} weight="bold" />
                  <span>Xóa trắng (0 đ)</span>
                </button>
              </div>
            </div>

            {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS FOR FAMILY) */}
            <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2 mt-4">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Gợi ý kịch bản gia đình tham chiếu:</span>
                </span>
                <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 hidden sm:inline">
                  Click để nạp ngay kịch bản lương 2 vợ chồng & con cái
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_30_15);
                    setSelectedFamPreset("30_15");
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedFamPreset === "30_15"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>30Tr & 15Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">1 con (NPT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_45_25);
                    setSelectedFamPreset("45_25");
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedFamPreset === "45_25"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>45Tr & 25Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">2 con (NPT)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFamInput(FAMILY_PRESETS.PAIR_60_35);
                    setSelectedFamPreset("60_35");
                  }}
                  className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                    selectedFamPreset === "60_35"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                  }`}
                >
                  <span>60Tr & 35Tr</span>
                  <span className="block text-[10px] font-normal opacity-80 mt-0.5">3 con (NPT)</span>
                </button>
              </div>
            </div>

            {/* FORM NHẬP LƯƠNG CHỒNG VÀ VỢ */}
            <div className="grid md:grid-cols-3 gap-6 mt-6">
              {/* Thu nhập Chồng */}
              <div className="p-4 bg-blue-50/50 dark:bg-slate-900/60 rounded-2xl border border-blue-200 dark:border-slate-700">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5 mb-2">
                  <User size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>THU NHẬP CỦA CHỒNG</span>
                </span>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Lương Gross hàng tháng (VNĐ)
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
                    />
                  </div>
                </div>
              </div>

              {/* Thu nhập Vợ */}
              <div className="p-4 bg-purple-50/50 dark:bg-slate-900/60 rounded-2xl border border-purple-200 dark:border-slate-700">
                <span className="text-xs font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1.5 mb-2">
                  <User size={14} className="text-purple-600 dark:text-purple-400" />
                  <span>THU NHẬP CỦA VỢ</span>
                </span>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Lương Gross hàng tháng (VNĐ)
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
                    />
                  </div>
                </div>
              </div>

              {/* Số Người phụ thuộc */}
              <div className="p-4 bg-emerald-50/50 dark:bg-slate-900/60 rounded-2xl border border-emerald-200 dark:border-slate-700 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-2">
                    <Users size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>NGƯỜI PHỤ THUỘC (NPT)</span>
                  </span>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Tổng số NPT gia đình cần đăng ký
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
                  <p className="text-[11px] text-slate-400 mt-2">
                    Bao gồm con chung, con riêng, cha mẹ già hết tuổi lao động...
                  </p>
                </div>

                <div className="text-[11px] text-slate-500 bg-white/60 dark:bg-slate-800/80 p-2 rounded-xl border border-slate-200/60 dark:border-slate-700 mt-3">
                  Luật quy định mỗi NPT chỉ được tính giảm trừ cho <strong>duy nhất 1 người</strong> trong cùng 1 tháng.
                </div>
              </div>
            </div>
          </div>

          {/* KẾT QUẢ KHUYẾN NGHỊ PHÂN BỔ TỐI ƯU */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold">
                  <Sparkles size={13} className="text-amber-300" />
                  <span>PHƯƠNG ÁN KHUYẾN NGHỊ TỐI ƯU NHẤT</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-black mt-2 font-mono tabular-nums">
                  Chồng đăng ký: {famResult.optimalScenario.husbandDependents} NPT | Vợ đăng ký:{" "}
                  {famResult.optimalScenario.wifeDependents} NPT
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100 mt-1 max-w-2xl leading-relaxed">
                  {famResult.recommendationNote}
                </p>
              </div>

              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 text-center shrink-0">
                <p className="text-xs text-emerald-100">Tiết kiệm tối đa cho gia đình</p>
                <p className="text-2xl sm:text-3xl font-black text-amber-300 font-mono tabular-nums">
                  {formatVND(famResult.maxAnnualSavings)} / năm
                </p>
                <p className="text-[11px] text-emerald-200 mt-0.5">So với kịch bản phân bổ kém nhất</p>
              </div>
            </div>
          </div>

          {/* SO SÁNH CÁC PHƯƠNG ÁN PHÂN BỔ */}
          {(() => {
            // Khi có <= 3 phương án (ví dụ 1 con = 2 PA, 2 con = 3 PA):
            // Hiển thị trực tiếp toàn bộ các phương án tương ứng 1-1 với Bảng ma trận
            // Khi có > 3 phương án (3 con = 4 PA, 4 con = 5 PA):
            // Hiển thị 3 phương án đại diện rõ ràng: Chồng nhận hết, Chia đều, Vợ nhận hết
            const displayedScenarios =
              famResult.allScenarios.length <= 3
                ? famResult.allScenarios.map((sc, idx) => ({
                    ...sc,
                    planName: `Phương án ${idx + 1}`,
                    subTitle:
                      idx === 0
                        ? "Chồng nhận hết"
                        : idx === famResult.allScenarios.length - 1
                        ? "Vợ nhận hết"
                        : "Chia đều",
                  }))
                : [
                    {
                      ...famResult.husbandOnlyScenario,
                      planName: "Phương án 1",
                      subTitle: "Chồng nhận hết",
                    },
                    {
                      ...famResult.equalSplitScenario,
                      planName: `Phương án ${Math.floor(famResult.allScenarios.length / 2) + 1}`,
                      subTitle: "Phân bổ cân bằng",
                    },
                    {
                      ...famResult.wifeOnlyScenario,
                      planName: `Phương án ${famResult.allScenarios.length}`,
                      subTitle: "Vợ nhận hết",
                    },
                  ];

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
                      className={`p-5 rounded-3xl transition-all relative overflow-hidden flex flex-col gap-3 ${
                        isBest
                          ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-2 border-emerald-500 shadow-md ring-1 ring-emerald-500/20"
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
                          Bình thường
                        </div>
                      )}

                      {/* Header phương án */}
                      <div
                        className={`flex justify-between items-center border-b pb-2 ${
                          isBest
                            ? "border-emerald-200 dark:border-emerald-800"
                            : "border-slate-100 dark:border-slate-700"
                        }`}
                      >
                        <div>
                          <span
                            className={`text-xs font-bold ${
                              isBest
                                ? "text-emerald-900 dark:text-emerald-300"
                                : "text-slate-700 dark:text-slate-300"
                            }`}
                          >
                            {sc.planName}
                          </span>
                          <span className="text-[11px] text-slate-400 dark:text-slate-500 ml-1.5 font-normal">
                            ({sc.subTitle})
                          </span>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold tabular-nums ${
                            isBest
                              ? "bg-emerald-200/80 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200"
                              : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400"
                          }`}
                        >
                          Chồng {sc.husbandDependents} - Vợ {sc.wifeDependents}
                        </span>
                      </div>

                      {/* Chi tiết thuế nộp */}
                      <div className="flex flex-col gap-2 text-xs">
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span>Thuế Chồng nộp:</span>
                          <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {formatVND(sc.husbandTax)}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-500 dark:text-slate-400">
                          <span>Thuế Vợ nộp:</span>
                          <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {formatVND(sc.wifeTax)}
                          </span>
                        </div>

                        {/* Tổng thuế gia đình */}
                        <div
                          className={`pt-2 border-t flex justify-between items-baseline ${
                            isBest
                              ? "border-emerald-200 dark:border-emerald-800"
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
                            {!isBest && taxDiff > 0 && (
                              <p className="text-[10px] text-rose-500 dark:text-rose-400 font-normal mt-0.5 font-mono tabular-nums">
                                (+{formatVND(taxDiff)}/tháng)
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

          {/* BẢNG TẤT CẢ KỊCH BẢN PHÂN BỔ (MẶC ĐỊNH GẬP LẠI) */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden transition-all">
            <button
              type="button"
              onClick={() => setShowFamilyMatrix(!showFamilyMatrix)}
              className="w-full p-5 sm:p-6 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors"
              aria-expanded={showFamilyMatrix}
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center font-bold">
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
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {showFamilyMatrix
                      ? "Bấm để thu gọn bảng đối chiếu chi tiết"
                      : "Xem chi tiết phép tính phân bổ, mức thuế & lương net từng phương án"}
                  </p>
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
              <div className="px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-700">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-3">Phương án</th>
                        <th className="p-3 text-center">NPT Chồng</th>
                        <th className="p-3 text-center">NPT Vợ</th>
                        <th className="p-3 text-right">Thuế Chồng</th>
                        <th className="p-3 text-right">Thuế Vợ</th>
                        <th className="p-3 text-right font-bold text-slate-900 dark:text-white">
                          Tổng Thuế Cả Nhà
                        </th>
                        <th className="p-3 text-right text-emerald-600 font-bold">
                          Tổng Lương Net Gia Đình
                        </th>
                        <th className="p-3 text-center">Đánh giá</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {famResult.allScenarios.map((sc, i) => {
                        const isBest =
                          sc.husbandDependents === famResult.optimalScenario.husbandDependents &&
                          sc.wifeDependents === famResult.optimalScenario.wifeDependents;
                        return (
                          <tr
                            key={i}
                            className={
                              isBest
                                ? "bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold"
                                : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                            }
                          >
                            <td className="p-3">Phương án {i + 1}</td>
                            <td className="p-3 text-center font-mono tabular-nums">{sc.husbandDependents} người</td>
                            <td className="p-3 text-center font-mono tabular-nums">{sc.wifeDependents} người</td>
                            <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.husbandTax)}</td>
                            <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.wifeTax)}</td>
                            <td className="p-3 text-right font-mono tabular-nums font-bold text-red-600 dark:text-red-400">
                              {formatVND(sc.totalFamilyTax)}
                            </td>
                            <td className="p-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                              {formatVND(sc.totalFamilyNet)}
                            </td>
                            <td className="p-3 text-center">
                              {isBest ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                                  TỐI ƯU NHẤT
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[11px]">Bình thường</span>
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
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (ANNUAL TAX EQUALIZER)          */}
      {/* ==================================================================== */}
      {activeTab === "equalizer" && (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* CỘT NHẬP DỮ LIỆU THƯỞNG */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarCheck2 size={18} className="text-emerald-600" />
                  <span>Thiết Lập Lương & Thu Nhập Đột Biến</span>
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setEqInput(EQUALIZER_PRESETS.ZERO);
                    setSelectedEqPreset("CUSTOM");
                  }}
                  className="px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700/80 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs active:scale-95"
                  title="Đặt lại tất cả các ô về 0 đ để tự điền từ đầu"
                >
                  <ArrowCounterClockwise size={12} weight="bold" />
                  <span>Xóa trắng (0 đ)</span>
                </button>
              </div>

              {/* HÀNG NÚT GỢI Ý NHANH (QUICK BENCHMARK PRESETS) */}
              <div className="p-3 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border border-emerald-100 dark:border-emerald-900/50 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Sparkles size={13} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Kịch Bản Thưởng Mẫu:</span>
                  </span>
                  <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 hidden sm:inline">
                    Click để nạp ngay kịch bản quyết toán
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEqInput(EQUALIZER_PRESETS.BONUS_1M);
                      setSelectedEqPreset("1M");
                    }}
                    className={`py-2 px-1.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedEqPreset === "1M"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Thưởng 1 tháng</span>
                    <span className="block text-[10px] font-normal opacity-85 mt-0.5">(Tết)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEqInput(EQUALIZER_PRESETS.BONUS_3M);
                      setSelectedEqPreset("3M");
                    }}
                    className={`py-2 px-1.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedEqPreset === "3M"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Thưởng 3 tháng</span>
                    <span className="block text-[10px] font-normal opacity-85 mt-0.5">(KPI)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEqInput(EQUALIZER_PRESETS.EVEN_12M);
                      setSelectedEqPreset("EVEN");
                    }}
                    className={`py-2 px-1.5 rounded-xl text-xs font-bold transition-all text-center cursor-pointer ${
                      selectedEqPreset === "EVEN"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 border border-emerald-200 dark:border-slate-700"
                    }`}
                  >
                    <span>Thu nhập đều</span>
                    <span className="block text-[10px] font-normal opacity-85 mt-0.5">12 tháng</span>
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lương cơ bản hàng tháng (Gross)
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
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số người phụ thuộc
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={eqInput.dependents}
                      onChange={(e) => {
                        setEqInput({
                          ...eqInput,
                          dependents: Math.max(0, parseInt(e.target.value) || 0),
                        });
                        setSelectedEqPreset("CUSTOM");
                      }}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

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
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                        <option key={m} value={m}>
                          Tháng {m} (Thường là Tháng 12 hoặc Tháng Tết)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* NGUỒN THU NHẬP THỨ HAI / VÃNG LAI (MÔ PHỎNG NỘP THÊM THUẾ) */}
                <div className="p-4 bg-rose-50/60 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900/50 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                      <Briefcase size={14} className="text-rose-600 dark:text-rose-400" />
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
                      className="text-[10px] font-bold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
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

                  {(eqInput.secondaryIncome || 0) > 0 && (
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
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span>Tự động tính theo thời gian thực</span>
                </div>
                <button
                  type="button"
                  onClick={handleLoadSampleEqualizer}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700/60 text-slate-600 dark:text-slate-300 font-semibold transition-all cursor-pointer"
                  title="Khôi phục lại dữ liệu mẫu thưởng Tết"
                >
                  ↺ Đặt lại kịch bản chuẩn
                </button>
              </div>
            </div>
          </div>

          {/* CỘT HIỂN THỊ KẾT QUẢ HOÀN THUẾ / NỘP THÊM */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* THẺ HOÀN THUẾ / PHẢI NỘP THÊM NỔI BẬT */}
            <div
              className={`rounded-3xl p-6 sm:p-8 text-white shadow-xl transition-all duration-300 ${
                eqResult.taxRefundOrDue === 0
                  ? "bg-gradient-to-br from-emerald-600 to-teal-700"
                  : eqResult.isRefund
                  ? "bg-gradient-to-br from-emerald-600 via-teal-600 to-teal-700"
                  : "bg-gradient-to-br from-rose-600 via-rose-700 to-amber-700"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold">
                  {eqResult.taxRefundOrDue === 0 ? (
                    <>
                      <CheckCircle size={14} className="text-emerald-200" />
                      <span>CÂN BẰNG 100% — KHỚP NGHĨA VỤ THUẾ</span>
                    </>
                  ) : eqResult.isRefund ? (
                    <>
                      <span className="text-sm">🎉</span>
                      <span>DỰ KIẾN ĐƯỢC HOÀN THUẾ</span>
                    </>
                  ) : (
                    <>
                      <span className="text-sm">⚠️</span>
                      <span>DỰ KIẾN PHẢI NỘP THÊM</span>
                    </>
                  )}
                </span>

                <span className="text-[11px] font-semibold text-white/85 px-2.5 py-0.5 rounded-md bg-black/15">
                  {eqResult.taxRefundOrDue === 0
                    ? "Không phát sinh chênh lệch thuế"
                    : eqResult.isRefund
                    ? "Quyết toán hoàn tiền qua eTax Mobile"
                    : "Hạn nộp: Trước ngày 31/03"}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <h3 className="text-3xl sm:text-4xl font-black font-mono tabular-nums tracking-tight">
                  {eqResult.taxRefundOrDue === 0
                    ? "0 ₫"
                    : `${eqResult.isRefund ? "+" : "-"}${formatVND(eqResult.taxRefundOrDue)}`}
                </h3>
              </div>

              <p className={`text-xs sm:text-sm mt-2 leading-relaxed ${
                eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                  ? "text-emerald-100"
                  : "text-rose-100"
              }`}>
                {eqResult.advice}
                {!eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                  <span className="block mt-1.5 font-bold text-amber-200">
                    ⚠️ Lưu ý quan trọng: Cần chuẩn bị ngân sách trước ngày 31/03 để quyết toán đúng hạn luật định.
                  </span>
                )}
              </p>

              {/* CỤM NÚT HÀNH ĐỘNG NHANH CHUYỂN ĐỔI (CONVERSION ACTIONS) */}
              {eqResult.isRefund && eqResult.taxRefundOrDue > 0 && (
                <div className="mt-5 pt-4 border-t border-white/20 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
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
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white text-emerald-800 hover:bg-emerald-50 text-xs font-bold transition-all shadow-sm hover:shadow active:scale-[0.99] cursor-pointer"
                    title="Tải văn bản Word mẫu 08/UQ-QTT-TNCN chuẩn Thông tư 80/2021/TT-BTC"
                  >
                    <FileText size={16} weight="bold" className="text-emerald-700 shrink-0" />
                    <span>Tải mẫu Giấy ủy quyền quyết toán (Mẫu 08/UQ-QTT-TNCN)</span>
                  </button>

                  <Link
                    href="/huong-dan/quyet-toan"
                    className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all border border-white/30 backdrop-blur active:scale-[0.99] cursor-pointer text-center"
                    title="Xem quy trình 4 bước tự quyết toán online nhận tiền hoàn thuế về tài khoản"
                  >
                    <Smartphone size={16} className="shrink-0" />
                    <span>Hướng dẫn tự quyết toán online trên eTax Mobile</span>
                  </Link>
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
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-2">
                <span className="text-[11px] font-bold text-slate-400 block">
                  TỔNG THUẾ TẠM NỘP 12 THÁNG
                </span>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {formatVND(eqResult.totalAnnualTaxPaidMonthly)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {(eqInput.secondaryIncome || 0) > 0
                    ? "Bao gồm tạm tính 12 tháng tại công ty chính + tạm khấu trừ 10% nguồn ngoài"
                    : "Bị trừ theo biểu thuế từng tháng (tháng có thưởng bị nhảy bậc cao)"}
                </p>
              </div>

              <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-2">
                <span className={`text-[11px] font-bold block ${
                  eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}>
                  THUẾ THỰC TẾ QUYẾT TOÁN CẢ NĂM
                </span>
                <p className={`text-2xl font-extrabold font-mono tabular-nums ${
                  eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}>
                  {formatVND(eqResult.annualOfficialTaxOwed)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Lũy kế 12 tháng chia đều, thu nhập được san phẳng theo luật
                </p>
              </div>
            </div>

            {/* DIỄN BIẾN 12 THÁNG: BIỂU ĐỒ CỘT MINI & BẢNG LƯỚI COMPACT */}
            {(() => {
              const maxTax = Math.max(...eqResult.monthlyTaxesPaid, 1);
              const avgMonthlyTax = Math.round(eqResult.annualOfficialTaxOwed / 12);
              const avgTaxPercent = Math.min(88, Math.max(12, Math.round((avgMonthlyTax / maxTax) * 100)));

              return (
                <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-4">
                  {/* Header & Segmented Controls */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <ChartBar size={18} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Diễn Biến Thuế &amp; Thu Nhập 12 Tháng Trong Năm</span>
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Toàn bộ 12 tháng trên một tầm mắt — làm bật đột biến thuế tháng nhận thưởng Tết
                      </p>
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

                  {/* CHẾ ĐỘ 1: BIỂU ĐỒ CỘT MINI (12-COLUMN BAR CHART) */}
                  {equalizerViewMode === "chart" && (
                    <div className="pt-1">
                      {/* Legend */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] mb-3 px-1">
                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                            <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 dark:bg-slate-600 inline-block" />
                            <span>Thuế tạm nộp 11 tháng thường</span>
                          </span>
                          <span className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                            <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-amber-500 to-orange-500 inline-block shadow-2xs" />
                            <span>Tháng {eqInput.bonusMonth}: Nhảy vọt thuế (Thưởng)</span>
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <span className="inline-block w-4 border-t-2 border-dashed border-emerald-500" />
                          <span>Đường thuế BQ san phẳng</span>
                        </div>
                      </div>

                      {/* 12 Bars Graphic */}
                      <div className="relative h-56 pt-8 pb-7 px-2 sm:px-3 bg-slate-50/50 dark:bg-slate-900/40 rounded-2xl border border-slate-100 dark:border-slate-750 flex items-end justify-between gap-1 sm:gap-2">
                        {/* Average Tax Reference Line */}
                        <div
                          className="absolute left-2 right-2 border-t-2 border-dashed border-emerald-500/80 dark:border-emerald-400/80 pointer-events-none z-10 transition-all duration-300"
                          style={{ bottom: `calc(${avgTaxPercent}% * 0.72 + 28px)` }}
                        >
                          <span className="absolute right-0 -top-4 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-white/95 dark:bg-slate-800/95 px-2 py-0.5 rounded-md shadow-2xs font-mono tabular-nums border border-emerald-200/60 dark:border-emerald-800/60">
                            BQ quyết toán: {formatVND(avgMonthlyTax)}/tháng
                          </span>
                        </div>

                        {/* 12 Month Columns */}
                        {eqResult.monthlyIncomes.map((inc, i) => {
                          const hasBonus = ((eqInput.thirteenthMonthBonus || 0) > 0 || (eqInput.performanceBonus || 0) > 0);
                          const isBonus = (i + 1 === eqInput.bonusMonth) && hasBonus;
                          const tax = eqResult.monthlyTaxesPaid[i];
                          const heightPercent = Math.max(14, Math.min(100, Math.round((tax / maxTax) * 100)));

                          return (
                            <div
                              key={i}
                              className="flex-1 flex flex-col items-center justify-end h-full relative group cursor-pointer"
                            >
                              {/* Tooltip on hover */}
                              <div className="absolute -top-12 left-1/2 -translate-x-1/2 hidden group-hover:flex flex-col items-center z-20 pointer-events-none">
                                <div className="bg-slate-900 text-white text-[10px] rounded-lg py-1 px-2 shadow-lg whitespace-nowrap text-center font-mono">
                                  <p className="font-bold text-slate-200">Tháng {i + 1}</p>
                                  <p>Gross: {formatVND(inc)}</p>
                                  <p className={isBonus ? "text-amber-300 font-bold" : "text-emerald-300"}>
                                    Thuế: {formatVND(tax)}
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
                                <span className="mb-1 text-[9px] font-mono tabular-nums text-slate-400 dark:text-slate-500 opacity-0 group-hover:opacity-100 sm:opacity-80 transition-opacity">
                                  {formatVND(tax).replace(' ₫', '').replace('.000', 'k')}
                                </span>
                              )}

                              {/* Column Bar */}
                              <div
                                className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                                  isBonus
                                    ? "bg-gradient-to-t from-amber-500 via-orange-500 to-amber-400 shadow-md shadow-amber-500/30 ring-2 ring-amber-400 dark:ring-amber-500"
                                    : "bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600"
                                }`}
                                style={{ height: `${heightPercent * 0.72}%` }}
                              />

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
                          <span className="text-[10px] font-bold text-slate-400 block uppercase">
                            {((eqInput.thirteenthMonthBonus || 0) > 0 || (eqInput.performanceBonus || 0) > 0)
                              ? "11 Tháng Thường"
                              : "12 Tháng Đều Đặn"}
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
                          <span className={`text-[10px] font-bold block uppercase ${
                            eqResult.taxRefundOrDue === 0 || eqResult.isRefund
                              ? "text-emerald-700 dark:text-emerald-400"
                              : "text-rose-700 dark:text-rose-400"
                          }`}>
                            {eqResult.taxRefundOrDue === 0 ? "Khớp Quyết Toán" : eqResult.isRefund ? "Được Hoàn Trả" : "Phải Nộp Thêm"}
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
