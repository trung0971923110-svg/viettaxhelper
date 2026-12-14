"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Table as FileSpreadsheet,
  UploadSimple as Upload,
  DownloadSimple as Download,
  CheckCircle as CheckCircle2,
  Warning as AlertTriangle,
  XCircle,
  Play,
  FileArrowDown as FileDown,
  Buildings,
  Buildings as Building2,
  UsersThree,
  UsersThree as Users,
  CurrencyDollar as DollarSign,
  TrendDown as TrendingDown,
  ShieldCheck,
  MagnifyingGlass as Search,
  Funnel as Filter,
  ArrowsClockwise as RefreshCw,
  Sparkle as Sparkles,
  Info,
  BookOpen,
  ChartBar as BarChart3,
  CalendarCheck,
  Database,
  Eye,
  Printer,
  X,
  Receipt,
  CaretDown,
  CaretUp,
  User,
  Folder,
  Plus,
  Minus,
  ForkKnife,
  GasPump,
  PhoneCall,
  TShirt,
  Briefcase,
  Sliders,
  ArrowsCounterClockwise,
  Bank,
  ArrowRight,
  ArrowUpRight,
  Wallet,
  LockKey,
  LockKeyOpen,
  PencilSimple,
  Trash,
  FileText,
  Coins,
  HandCoins,
  Car,
  HouseLine,
  Target,
  Medal,
  Baby,
  Scales,
  Calculator,
  TrendUp,
  Percent,
  MapPin,
} from "@phosphor-icons/react";
import Decimal from "decimal.js";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { useRouter } from "next/navigation";
import { Clock, Timer, ChevronDown, ChevronUp } from "lucide-react";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import {
  RawEmployeeRow,
  ValidationError,
  CalculatedEmployeePayroll,
  PayrollBatchSummary,
  ContractType,
} from "@/types/bang-luong-hang-loat";
import { AllowanceCalculationDetail } from "@/types/phu-cap";
import { Period, Region } from "@/types/tien-luong";
import { CompanyEmployee, UserRole } from "@/types/cham-cong";
import AttendanceEmployeeTree from "@/components/cham-cong/cay-nhan-vien-cham-cong";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";
import {
  downloadPayrollTemplate,
  parsePayrollExcel,
  validatePayrollData,
  exportPayrollExcel,
  exportBankTransferExcel,
  SAMPLE_EMPLOYEES_DATA,
} from "@/lib/excel/bang-luong-excel";
import { calculatePayrollBatchAsync } from "@/lib/tinh-thue/dong-co-bang-luong-hang-loat";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import MonthCalendarPicker from "@/components/dung-chung/chon-thang-lich";
import PayrollPayslipModal from "@/components/bang-luong/modal-phieu-luong";
import Link from "next/link";
import { useAuth } from "@/hooks/dung-xac-thuc";

export interface CompanyAllowanceSetting {
  id: string;
  code: string;
  name: string;
  shortName: string;
  category: "tax_exempt" | "taxable";
  defaultAmount: number;
  amount: number;
  enabled: boolean;
  legalBasis: string;
  taxLimitNote: string;
  isInsuranceSubject?: boolean;
}

export const DEFAULT_COMPANY_ALLOWANCES: CompanyAllowanceSetting[] = [
  {
    id: "alw_meal",
    code: "MEAL",
    name: "Tiền Ăn Trưa / Ăn Giữa Ca",
    shortName: "Ăn trưa / Cơm ca",
    category: "tax_exempt",
    defaultAmount: 730000,
    amount: 730000,
    enabled: true,
    legalBasis: "Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC",
    taxLimitNote: "Miễn thuế tối đa 730.000 đ/tháng",
  },
  {
    id: "alw_transport",
    code: "TRANSPORT",
    name: "Phụ Cấp Xăng Xe / Đi Lại",
    shortName: "Xăng xe / Đi lại",
    category: "tax_exempt",
    defaultAmount: 500000,
    amount: 500000,
    enabled: true,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    taxLimitNote: "Khoán chi công tác phí miễn thuế",
  },
  {
    id: "alw_phone",
    code: "PHONE",
    name: "Phụ Cấp Điện Thoại / Liên Lạc",
    shortName: "Điện thoại liên lạc",
    category: "tax_exempt",
    defaultAmount: 300000,
    amount: 300000,
    enabled: true,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    taxLimitNote: "Khoán chi công việc miễn thuế",
  },
  {
    id: "alw_uniform",
    code: "UNIFORM",
    name: "Phụ Cấp Trang Phục",
    shortName: "Trang phục / Đồng phục",
    category: "tax_exempt",
    defaultAmount: 416000,
    amount: 416000,
    enabled: false,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    taxLimitNote: "Miễn tối đa 5.000.000 đ/năm (~416k/tháng)",
  },
  {
    id: "alw_attendance",
    code: "ATTENDANCE",
    name: "Phụ Cấp Chuyên Cần",
    shortName: "Chuyên cần / Điểm danh",
    category: "taxable",
    defaultAmount: 500000,
    amount: 500000,
    enabled: true,
    legalBasis: "Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    taxLimitNote: "Trừ 50k/lần muộn, 100k/ngày vắng KP • Chịu thuế",
  },
  {
    id: "alw_responsibility",
    code: "RESPONSIBILITY",
    name: "Phụ Cấp Trách Nhiệm / Chức Vụ",
    shortName: "Trách nhiệm / Chức vụ",
    category: "taxable",
    defaultAmount: 1000000,
    amount: 1000000,
    enabled: false,
    legalBasis: "Điểm b Khoản 1 Điều 30 TT 59/2015/TT-BLĐTBXH",
    taxLimitNote: "Chỉ áp dụng Trưởng phòng trở lên • Chịu thuế & BH",
    isInsuranceSubject: true,
  },
];

export interface FullAllowanceOption {
  code: string;
  name: string;
  category: "tax_exempt" | "taxable";
  defaultAmount: number;
  legalBasis: string;
  description: string;
  isInsuranceSubject?: boolean;
}

export const FULL_ALLOWANCE_OPTIONS: FullAllowanceOption[] = [
  // --- NHÓM 1: CÁC PHỤ CẤP MIỄN THUẾ TNCN (ĂN TRƯA, XĂNG XE, ĐIỆN THOẠI, TRANG PHỤC, NHÀ Ở) ---
  {
    code: "MEAL",
    name: "Tiền Ăn Trưa / Ăn Giữa Ca",
    category: "tax_exempt",
    defaultAmount: 730000,
    legalBasis: "Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC",
    description: "Miễn tối đa 730.000 đ/tháng (tính theo ngày công thực tế)",
  },
  {
    code: "TRANSPORT",
    name: "Phụ Cấp Xăng Xe / Đi Lại",
    category: "tax_exempt",
    defaultAmount: 500000,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    description: "Khoán chi công tác phí, xăng xe phục vụ công việc miễn thuế",
  },
  {
    code: "PHONE",
    name: "Phụ Cấp Điện Thoại / Liên Lạc",
    category: "tax_exempt",
    defaultAmount: 300000,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    description: "Khoán chi liên lạc công vụ phục vụ công việc miễn thuế",
  },
  {
    code: "UNIFORM",
    name: "Phụ Cấp Trang Phục",
    category: "tax_exempt",
    defaultAmount: 416000,
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013",
    description: "Miễn tối đa 5.000.000 đ/năm (~416.000 đ/tháng)",
  },
  {
    code: "HOUSING",
    name: "Hỗ Trợ Nhà Ở (Thuê Nhà Hộ)",
    category: "tax_exempt",
    defaultAmount: 1000000,
    legalBasis: "Điểm đ.1 Khoản 2 Điều 2 TT 111/2013",
    description: "Miễn trong giới hạn 15% tổng thu nhập chịu thuế khác",
  },

  // --- NHÓM 2: PHỤ CẤP THEO HIỆU SUẤT & PHÚC LỢI (CHỊU THUẾ TNCN) ---
  {
    code: "ATTENDANCE",
    name: "Phụ Cấp Chuyên Cần",
    category: "taxable",
    defaultAmount: 500000,
    legalBasis: "Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    description: "Thưởng đi làm đủ công • Chịu thuế TNCN 100%, không trích BHXH",
  },
  {
    code: "RESPONSIBILITY",
    name: "Phụ Cấp Trách Nhiệm / Chức Vụ",
    category: "taxable",
    defaultAmount: 1000000,
    isInsuranceSubject: true,
    legalBasis: "Điểm b Khoản 1 Điều 30 TT 59/2015/TT-BLĐTBXH",
    description: "Phụ cấp quản lý, chức danh • Chịu thuế & Tính đóng BHXH",
  },
  {
    code: "SENIORITY",
    name: "Phụ Cấp Thâm Niên / Kỹ Năng",
    category: "taxable",
    defaultAmount: 500000,
    isInsuranceSubject: true,
    legalBasis: "Điểm b Khoản 1 Điều 30 TT 59/2015/TT-BLĐTBXH",
    description: "Thưởng thâm niên cống hiến • Chịu thuế & Tính đóng BHXH",
  },
  {
    code: "CHILD_CARE",
    name: "Hỗ Trợ Nuôi Con Nhỏ / Giữ Trẻ",
    category: "taxable",
    defaultAmount: 500000,
    legalBasis: "Khoản 2 Điều 2 TT 111/2013 & TT 59/2015",
    description: "Hỗ trợ con nhỏ dưới 6 tuổi • Chịu thuế TNCN, không trích BHXH",
  },
];

export function getAllowanceMicroIcon(code: string) {
  switch (code.toUpperCase()) {
    case "MEAL":
      return <ForkKnife size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "TRANSPORT":
      return <Car size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "PHONE":
      return <PhoneCall size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "UNIFORM":
      return <TShirt size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "HOUSING":
      return <HouseLine size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "ATTENDANCE":
      return <Target size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "RESPONSIBILITY":
      return <Briefcase size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "SENIORITY":
      return <Medal size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "CHILD_CARE":
      return <Baby size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    default:
      return <Sparkles size={13} className="shrink-0 text-slate-400" />;
  }
}

import { isManagerOrAbove, calculateAttendanceAllowanceAfterDeduction } from "@/lib/tinh-thue/tinh-phu-cap";
export { isManagerOrAbove };

function applyAllowancesToEmployees(
  employees: RawEmployeeRow[],
  allowances: CompanyAllowanceSetting[],
  companyEmployees?: CompanyEmployee[]
): RawEmployeeRow[] {
  const activeAllowances = allowances.filter((a) => a.enabled && a.amount > 0);
  const companyCodes = new Set(allowances.map((a) => a.code));

  return employees.map((emp) => {
    // Nếu nhân sự đã được tùy biến bổ sung/loại bỏ phụ cấp riêng lẻ: Giữ nguyên danh sách phụ cấp đã chỉnh
    if (emp.hasCustomAllowances && emp.allowanceItems) {
      return {
        ...emp,
        fullName: formatFullName(emp.fullName),
      };
    }

    const stdDays = emp.standardWorkDays && emp.standardWorkDays > 0 ? emp.standardWorkDays : 26;
    const actDays = emp.actualWorkDays !== undefined ? emp.actualWorkDays : stdDays;
    const paidDays = emp.paidLeaveDays || 0;
    const totalPaidDays = actDays + paidDays;

    // Nếu nhân viên có 0 ngày công thực tế và 0 ngày nghỉ hưởng lương (vắng trọn kỳ):
    // Cắt toàn bộ phụ cấp gắn với việc đi làm thực tế
    if (totalPaidDays <= 0) {
      return {
        ...emp,
        fullName: formatFullName(emp.fullName),
        allowanceItems: [],
        attendanceDeductionAmount: 0,
      };
    }

    // Giữ lại phụ cấp riêng không nằm trong danh mục công ty chuẩn
    const existingCustomItems = (emp.allowanceItems || []).filter(
      (item) => !companyCodes.has(item.code)
    );

    // Lọc phụ cấp áp dụng: Phụ cấp Trách nhiệm / Chức vụ (RESPONSIBILITY) CHỈ tự động áp dụng cho Trưởng phòng trở lên
    const isLeader = isManagerOrAbove(emp, companyEmployees);
    const applicableAllowances = activeAllowances.filter((a) => {
      if (a.code === "RESPONSIBILITY") {
        return isLeader;
      }
      return true;
    });

    let attendanceDeductionAmount = 0;

    // Gán các phụ cấp công ty hợp lệ có tính tỷ lệ ngày công thực tế và trừ chuyên cần theo vi phạm
    const updatedItems = [
      ...existingCustomItems,
      ...applicableAllowances.map((a) => {
        let finalAmount = a.amount;
        let itemNote = a.legalBasis;
        // Tiền ăn trưa tính theo số ngày làm việc thực tế (Decimal.js)
        if (a.code === "MEAL" && actDays < stdDays) {
          finalAmount = new Decimal(a.amount)
            .dividedBy(Math.max(1, stdDays))
            .times(Math.max(0, actDays))
            .round()
            .toNumber();
        }
        // Phụ cấp chuyên cần: trừ 50.000đ/lần đi muộn và 100.000đ/ngày nghỉ không phép (không xét ngưỡng 20 ngày công)
        if (a.code === "ATTENDANCE") {
          const attendanceEval = calculateAttendanceAllowanceAfterDeduction({
            baseAmount: a.amount,
            lateCount: emp.lateCount || 0,
            unexcusedAbsenceDays: emp.unexcusedAbsenceDays || 0,
          });
          finalAmount = attendanceEval.finalAmount;
          attendanceDeductionAmount = attendanceEval.deductionAmount;
          if (attendanceEval.deductionAmount > 0) {
            itemNote = attendanceEval.deductionNote;
          }
        }
        return {
          code: a.code,
          amount: finalAmount,
          customName: a.name,
          note: itemNote,
        };
      }).filter((item) => item.amount > 0),
    ];

    return {
      ...emp,
      fullName: formatFullName(emp.fullName),
      allowanceItems: updatedItems,
      attendanceDeductionAmount,
    };
  });
}

function getAllowanceIcon(code: string) {
  switch (code) {
    case "MEAL":
      return ForkKnife;
    case "TRANSPORT":
      return GasPump;
    case "PHONE":
      return PhoneCall;
    case "UNIFORM":
      return TShirt;
    case "ATTENDANCE":
      return CalendarCheck;
    case "RESPONSIBILITY":
      return Briefcase;
    default:
      return ShieldCheck;
  }
}

interface SqlPayrollStatusInfo {
  status: string;
  id?: string;
  transactionCode?: string;
  paymentDate?: string;
  paidBy?: string;
}

export default function BatchPayrollPage() {
  const router = useRouter();
  const { user, loading: authLoading, isAdmin, isSuperAdmin, isAccountant } = useAuth();
  const isElevated = Boolean(
    isAdmin ||
    isSuperAdmin ||
    isAccountant ||
    user?.role?.toUpperCase() === "ADMIN" ||
    user?.role?.toUpperCase() === "SUPER_ADMIN" ||
    user?.role?.toUpperCase() === "ACCOUNTANT" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  // Mặc định chọn tháng hiện tại theo thời gian thực
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

  // Tự động nhận diện kỳ tính thuế H1/H2 phù hợp với thời gian thực khi vào trang
  const [period, setPeriod] = useState<Period>(() => {
    const d = new Date();
    const m = d.getMonth() + 1;
    return m <= 6 ? "H1_2026" : "H2_2026";
  });
  const [companyName, setCompanyName] = useState<string>("CÔNG TY CỔ PHẦN CÔNG NGHỆ & THƯƠNG MẠI");

  // Kiểm tra trạng thái khóa kỳ chấm công & trạng thái SQL Server (DRAFT / LOCKED / PAID)
  const [lockedAttendancePeriods, setLockedAttendancePeriods] = useState<string[]>([]);
  const [isDbPeriodLocked, setIsDbPeriodLocked] = useState<boolean>(false);
  const [isPeriodPaid, setIsPeriodPaid] = useState<boolean>(false);
  const [payrollStatusMap, setPayrollStatusMap] = useState<Record<string, SqlPayrollStatusInfo>>({});
  const [isSavingDraft, setIsSavingDraft] = useState<boolean>(false);
  const [isDisbursing, setIsDisbursing] = useState<boolean>(false);
  const [disbursingEmpCode, setDisbursingEmpCode] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const isDirtyRef = useRef<boolean>(false);
  const isDbPeriodLockedRef = useRef<boolean>(false);
  const isPeriodPaidRef = useRef<boolean>(false);
  const fetchSeqRef = useRef<number>(0);
  const inFlightPayrollRef = useRef<{ key: string; promise: Promise<void> } | null>(null);

  useEffect(() => {
    isDbPeriodLockedRef.current = isDbPeriodLocked;
  }, [isDbPeriodLocked]);

  useEffect(() => {
    isPeriodPaidRef.current = isPeriodPaid;
  }, [isPeriodPaid]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("erp_attendance_locked_periods");
        if (saved) setLockedAttendancePeriods(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
  }, []);

  const isCurrentMonthAttendanceLocked = useMemo(() => {
    return lockedAttendancePeriods.includes(selectedMonth) || isDbPeriodLocked || isPeriodPaid;
  }, [lockedAttendancePeriods, selectedMonth, isDbPeriodLocked, isPeriodPaid]);

  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const prevMonthStr = useMemo(() => {
    const d = new Date();
    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  // Tự động nhận diện kỳ tính thuế H1/H2 theo tháng chọn
  const handleMonthChange = useCallback((newMonth: string) => {
    setSelectedMonth(newMonth);
    const parts = newMonth.split("-");
    if (parts.length >= 2) {
      const m = parseInt(parts[1], 10);
      if (!isNaN(m)) {
        // Tháng 1 - 6: H1_2026 (lương cơ sở 2.34tr), Tháng 7 - 12: H2_2026 (lương cơ sở 2.53tr)
        setPeriod(m <= 6 ? "H1_2026" : "H2_2026");
      }
    }
  }, []);

  // Kiểm tra cảnh báo lệch kỳ tính thuế so với tháng chốt công
  const isPeriodMismatched = useMemo(() => {
    const parts = selectedMonth.split("-");
    if (parts.length < 2) return false;
    const m = parseInt(parts[1], 10);
    if (isNaN(m)) return false;
    const naturalPeriod: Period = m <= 6 ? "H1_2026" : "H2_2026";
    return period !== naturalPeriod;
  }, [selectedMonth, period]);

  // Nguồn dữ liệu: 'system' (Tự động đồng bộ Realtime từ Chấm công, Nhân sự, Tạm ứng) hoặc 'custom_file' (File Excel tải lên)
  const [dataSource, setDataSource] = useState<"system" | "custom_file">("system");
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState<boolean>(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const isSyncingRef = useRef<boolean>(false);

  const [isSyncingERP, setIsSyncingERP] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Dữ liệu thô từ file hoặc từ Chấm công ERP
  const [rawEmployees, setRawEmployees] = useState<RawEmployeeRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<string | null>(null);
  
  // Validation
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [showOnlyErrors, setShowOnlyErrors] = useState(false);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  
  // Trạng thái tính toán
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [calculatedList, setCalculatedList] = useState<CalculatedEmployeePayroll[]>([]);
  const [summary, setSummary] = useState<PayrollBatchSummary | null>(null);

  // Xem phiếu lương cá nhân chi tiết Gross - Net (Modal)
  const [selectedEmployeeForPayslip, setSelectedEmployeeForPayslip] = useState<CalculatedEmployeePayroll | null>(null);

  // Cụm cột "Phụ cấp & Hỗ trợ": bung ra các cột con (Miễn thuế / Chịu thuế) hoặc thu gọn
  const [isAllowanceColumnExpanded, setIsAllowanceColumnExpanded] = useState<boolean>(false);
  // Trạng thái thu gọn / mở rộng cụm KPI tổng quan quỹ lương
  const [isKpiExpanded, setIsKpiExpanded] = useState<boolean>(true);

  // Bộ lọc bảng xem trước (mặc định BẬT ẩn nhân sự 0 ngày công để bảng lương gọn gàng)
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");
  const [hideZeroWorkDays, setHideZeroWorkDays] = useState(true);

  // State Cây cơ cấu nhân sự & phòng ban (AttendanceEmployeeTree)
  const [companyEmployees, setCompanyEmployees] = useState<CompanyEmployee[]>([]);
  const companyEmployeesRef = useRef<CompanyEmployee[]>([]);
  const [treeSelectedEmpId, setTreeSelectedEmpId] = useState<string | null>(null);
  const [treeSelectedDept, setTreeSelectedDept] = useState<string | null>(null);
  const [treeSelectedEmp, setTreeSelectedEmp] = useState<CompanyEmployee | null>(null);
  // Trạng thái thu gọn/mở rộng Cây cơ cấu phòng ban & nhân sự bên trái
  const [isTreeCollapsed, setIsTreeCollapsed] = useState<boolean>(false);

  // Dropdown Thao tác Excel (Tải mẫu, Tải file khác, Xuất file báo cáo)
  const [isExcelDropdownOpen, setIsExcelDropdownOpen] = useState(false);
  const excelDropdownRef = useRef<HTMLDivElement>(null);

  // Cấu hình Chính Sách Phụ Cấp & Phúc Lợi Doanh Nghiệp (Khúc giữa)
  const [companyAllowances, setCompanyAllowances] = useState<CompanyAllowanceSetting[]>(DEFAULT_COMPANY_ALLOWANCES);
  const companyAllowancesRef = useRef<CompanyAllowanceSetting[]>(DEFAULT_COMPANY_ALLOWANCES);
  // Trạng thái gập/mở rộng khung cấu hình phụ cấp (mặc định gập để ưu tiên 70%+ chiều cao cho bảng lương)
  const [isAllowanceConfigExpanded, setIsAllowanceConfigExpanded] = useState<boolean>(false);
  // Modal Hướng dẫn quy chế tính lương & thuế (thay thế các icon ? vụn vặt)
  const [isPolicyGuideOpen, setIsPolicyGuideOpen] = useState<boolean>(false);

  // Modals khóa / mở khóa kỳ bảng lương
  const [showLockModal, setShowLockModal] = useState<boolean>(false);
  const [showUnlockModal, setShowUnlockModal] = useState<boolean>(false);
  const [unlockReason, setUnlockReason] = useState<string>("");

  // Modals thêm / sửa nhân sự trong bảng lương
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingEmployee, setEditingEmployee] = useState<RawEmployeeRow | null>(null);

  // Form states cho thêm nhân sự mới
  const [newEmpCode, setNewEmpCode] = useState<string>("");
  const [newEmpName, setNewEmpName] = useState<string>("");
  const [newEmpDept, setNewEmpDept] = useState<string>("Phòng Kỹ Thuật");
  const [newEmpBaseSalary, setNewEmpBaseSalary] = useState<number>(10000000);
  const [newEmpWorkDays, setNewEmpWorkDays] = useState<number>(26);
  const [newEmpBonus, setNewEmpBonus] = useState<number>(0);
  const [newEmpAdvance, setNewEmpAdvance] = useState<number>(0);
  const [newEmpDependents, setNewEmpDependents] = useState<number>(0);
  const [newEmpContractType, setNewEmpContractType] = useState<ContractType>("OFFICIAL");

  // Form states cho sửa nhân sự
  const [editEmpName, setEditEmpName] = useState<string>("");
  const [editEmpDept, setEditEmpDept] = useState<string>("");
  const [editEmpBaseSalary, setEditEmpBaseSalary] = useState<number>(0);
  const [editEmpWorkDays, setEditEmpWorkDays] = useState<number>(26);
  const [editEmpPaidLeaveDays, setEditEmpPaidLeaveDays] = useState<number>(0);
  const [editEmpOtNormal, setEditEmpOtNormal] = useState<number>(0);
  const [editEmpOtWeekend, setEditEmpOtWeekend] = useState<number>(0);
  const [editEmpOtHoliday, setEditEmpOtHoliday] = useState<number>(0);
  const [editEmpNightHours, setEditEmpNightHours] = useState<number>(0);
  const [editEmpOtNightNormal, setEditEmpOtNightNormal] = useState<number>(0);
  const [editEmpOtNightWeekend, setEditEmpOtNightWeekend] = useState<number>(0);
  const [editEmpOtNightHoliday, setEditEmpOtNightHoliday] = useState<number>(0);
  const [editEmpBonus, setEditEmpBonus] = useState<number>(0);
  const [editEmpAdvance, setEditEmpAdvance] = useState<number>(0);
  const [editEmpOtherDeductions, setEditEmpOtherDeductions] = useState<number>(0);
  const [editEmpDependents, setEditEmpDependents] = useState<number>(0);
  const [editEmpContractType, setEditEmpContractType] = useState<ContractType>("OFFICIAL");

  useEffect(() => {
    companyAllowancesRef.current = companyAllowances;
  }, [companyAllowances]);

  useEffect(() => {
    companyEmployeesRef.current = companyEmployees;
  }, [companyEmployees]);

  // Kích hoạt class chuyên biệt trên body khi mở modal phiếu lương để tối ưu in ấn 1 trang A4
  useEffect(() => {
    if (selectedEmployeeForPayslip) {
      document.body.classList.add("payslip-printing-mode");
    } else {
      document.body.classList.remove("payslip-printing-mode");
    }
    return () => {
      document.body.classList.remove("payslip-printing-mode");
    };
  }, [selectedEmployeeForPayslip]);

  // Áp dụng phụ cấp và tính toán lại toàn bộ bảng lương tức thì (Live Reactive Decimal.js)
  const applyAndRecalculate = useCallback(
    async (
      newAllowances: CompanyAllowanceSetting[],
      currentRaw: RawEmployeeRow[]
    ) => {
      const updatedEmployees = applyAllowancesToEmployees(currentRaw, newAllowances, companyEmployeesRef.current);
      setRawEmployees(updatedEmployees);
      isDirtyRef.current = true;
      setIsDirty(true);
      if (updatedEmployees.length > 0) {
        const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(updatedEmployees, period);
        setCalculatedList(cList);
        setSummary(cSum);
        if (selectedEmployeeForPayslip) {
          const fresh = cList.find((c) => c.employeeCode === selectedEmployeeForPayslip.employeeCode);
          if (fresh) setSelectedEmployeeForPayslip(fresh);
        }
      }
    },
    [period, selectedEmployeeForPayslip]
  );

  const handleToggleAllowance = useCallback(
    async (code: string) => {
      if (!isElevated || isCurrentMonthAttendanceLocked) return;
      const next = companyAllowances.map((item) =>
        item.code === code ? { ...item, enabled: !item.enabled } : item
      );
      setCompanyAllowances(next);
      companyAllowancesRef.current = next;
      await applyAndRecalculate(next, rawEmployees);
    },
    [isElevated, isCurrentMonthAttendanceLocked, companyAllowances, rawEmployees, applyAndRecalculate]
  );

  const handleChangeAllowanceAmount = useCallback(
    async (code: string, newAmount: number) => {
      if (!isElevated || isCurrentMonthAttendanceLocked) return;
      const next = companyAllowances.map((item) =>
        item.code === code ? { ...item, amount: Math.max(0, newAmount) } : item
      );
      setCompanyAllowances(next);
      companyAllowancesRef.current = next;
      await applyAndRecalculate(next, rawEmployees);
    },
    [isElevated, isCurrentMonthAttendanceLocked, companyAllowances, rawEmployees, applyAndRecalculate]
  );

  const handleResetAllowances = useCallback(async () => {
    if (!isElevated || isCurrentMonthAttendanceLocked) return;
    const next = DEFAULT_COMPANY_ALLOWANCES;
    setCompanyAllowances(next);
    companyAllowancesRef.current = next;
    await applyAndRecalculate(next, rawEmployees);
  }, [isElevated, isCurrentMonthAttendanceLocked, rawEmployees, applyAndRecalculate]);

  // Xử lý Bật/Tắt (Bổ sung / Loại bỏ) từng khoản phụ cấp cho từng nhân viên cụ thể trực tiếp trên phiếu lương
  const handleToggleEmployeeAllowance = useCallback(
    async (employeeCode: string, allowanceCode: string, enable: boolean) => {
      if (isCurrentMonthAttendanceLocked) return;

      const targetEmp = rawEmployees.find((e) => e.employeeCode === employeeCode);
      if (!targetEmp) return;

      const stdDays = targetEmp.standardWorkDays && targetEmp.standardWorkDays > 0 ? targetEmp.standardWorkDays : 26;
      const actDays = targetEmp.actualWorkDays !== undefined ? targetEmp.actualWorkDays : stdDays;

      // Lấy danh sách phụ cấp hiện tại của nhân viên
      let currentItems = targetEmp.allowanceItems ? [...targetEmp.allowanceItems] : [];

      // Nếu nhân viên chưa có allowanceItems (dữ liệu demo cũ chỉ có 2 số tổng), nạp từ breakdown hiện tại
      if (currentItems.length === 0 && selectedEmployeeForPayslip?.allowanceBreakdown) {
        currentItems = selectedEmployeeForPayslip.allowanceBreakdown
          .filter((b) => b.totalAmount > 0)
          .map((b) => ({
            code: b.code,
            amount: b.totalAmount,
            customName: b.name,
            note: b.note,
          }));
      }

      if (enable) {
        // Bổ sung phụ cấp
        const existingIdx = currentItems.findIndex((it) => it.code === allowanceCode);
        const def = FULL_ALLOWANCE_OPTIONS.find((d) => d.code === allowanceCode);
        const compSetting = companyAllowances.find((c) => c.code === allowanceCode);
        let defaultAmt = compSetting?.amount || def?.defaultAmount || 500000;

        // Riêng tiền ăn trưa tính theo tỷ lệ ngày công thực tế (Decimal.js)
        if (allowanceCode === "MEAL" && actDays < stdDays) {
          const baseMeal = compSetting?.amount || def?.defaultAmount || 730000;
          defaultAmt = new Decimal(baseMeal)
            .dividedBy(Math.max(1, stdDays))
            .times(Math.max(0, actDays))
            .round()
            .toNumber();
        }

        if (existingIdx >= 0) {
          currentItems[existingIdx] = {
            ...currentItems[existingIdx],
            amount: defaultAmt,
          };
        } else {
          currentItems.push({
            code: allowanceCode,
            amount: defaultAmt,
            customName: def?.name || allowanceCode,
            note: def?.legalBasis || "",
          });
        }
      } else {
        // Loại bỏ phụ cấp
        currentItems = currentItems.filter((it) => it.code !== allowanceCode);
      }

      const updatedRaw = rawEmployees.map((emp) => {
        if (emp.employeeCode !== employeeCode) return emp;
        return {
          ...emp,
          hasCustomAllowances: true,
          allowanceItems: currentItems,
        };
      });

      setRawEmployees(updatedRaw);
      isDirtyRef.current = true;
      setIsDirty(true);

      // Tính toán lại ngay lập tức cho toàn bộ bảng lương
      const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(updatedRaw, period);
      setCalculatedList(cList);
      setSummary(cSum);
      const fresh = cList.find((c) => c.employeeCode === employeeCode);
      if (fresh) {
        setSelectedEmployeeForPayslip(fresh);
      }
    },
    [isCurrentMonthAttendanceLocked, rawEmployees, selectedEmployeeForPayslip, companyAllowances, period]
  );

  // Xử lý Lưu nháp (DRAFT) xuống SQL Server
  const handleSaveDraft = useCallback(async () => {
    if (!isElevated || isCurrentMonthAttendanceLocked || calculatedList.length === 0 || isSavingDraft) return;
    setIsSavingDraft(true);
    try {
      const res = await fetch("/api/bang-luong/luu-bang-luong", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          month: selectedMonth,
          period,
          payrolls: calculatedList,
          reason: `Lưu nháp bảng lương tháng ${selectedMonth} (${calculatedList.length} nhân sự)`,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setSyncMessage({
          type: "error",
          text: data?.message || "Không thể lưu nháp bảng lương xuống SQL Server.",
        });
        return;
      }

      isDirtyRef.current = false;
      setIsDirty(false);
      setPayrollStatusMap((prev) => {
        const next: Record<string, SqlPayrollStatusInfo> = { ...prev };
        calculatedList.forEach((emp) => {
          const existing = next[emp.employeeCode];
          if (!existing || (existing.status !== "LOCKED" && existing.status !== "PAID")) {
            next[emp.employeeCode] = { ...existing, status: "DRAFT" };
          }
        });
        return next;
      });
      setSyncMessage({
        type: "success",
        text: data.message || `Đã lưu nháp ${calculatedList.length} phiếu lương tháng ${selectedMonth} vào SQL Server.`,
      });
    } catch {
      setSyncMessage({
        type: "error",
        text: "Lỗi kết nối khi lưu nháp bảng lương xuống SQL Server.",
      });
    } finally {
      setIsSavingDraft(false);
    }
  }, [isElevated, isCurrentMonthAttendanceLocked, calculatedList, isSavingDraft, selectedMonth, period]);

  // Xử lý Chốt & Khóa kỳ bảng lương (Freeze Period Lock)
  const handleConfirmLock = useCallback(async () => {
    if (isDbPeriodLocked && lockedAttendancePeriods.includes(selectedMonth)) {
      setShowLockModal(false);
      return;
    }

    try {
      const res = await fetch("/api/bang-luong/luu-bang-luong", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "lock",
          month: selectedMonth,
          period,
          payrolls: calculatedList,
          reason: "Chốt số liệu bảng lương và đóng băng mọi quyền thêm, sửa, xóa dữ liệu",
        }),
      });
      const resJson = await res.json().catch(() => ({}));
      if (!res.ok || !resJson?.success) {
        setSyncMessage({
          type: "error",
          text: resJson?.message || "Không thể chốt & khóa bảng lương xuống CSDL SQL Server.",
        });
        return;
      }

      const nextLocked = lockedAttendancePeriods.includes(selectedMonth)
        ? lockedAttendancePeriods
        : [...lockedAttendancePeriods, selectedMonth];
      setLockedAttendancePeriods(nextLocked);
      setIsDbPeriodLocked(true);
      isDirtyRef.current = false;
      setIsDirty(false);
      setPayrollStatusMap((prev) => {
        const next: Record<string, SqlPayrollStatusInfo> = { ...prev };
        calculatedList.forEach((emp) => {
          const existing = next[emp.employeeCode];
          if (existing?.status !== "PAID") {
            next[emp.employeeCode] = { ...existing, status: "LOCKED" };
          }
        });
        return next;
      });
      try {
        localStorage.setItem("erp_attendance_locked_periods", JSON.stringify(nextLocked));
      } catch (e) {
        console.error(e);
      }
      // Ghi nhật ký kiểm toán (Audit Trail)
      try {
        const logsSaved = localStorage.getItem("erp_attendance_audit_logs");
        const currentLogs = logsSaved ? JSON.parse(logsSaved) : [];
        const newLog = {
          id: `audit_${Date.now()}`,
          action: "LOCK_PERIOD",
          monthKey: selectedMonth,
          monthLabel: `Tháng ${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}`,
          performedBy: user?.full_name ? formatFullName(user.full_name) : "Kế toán trưởng (Admin)",
          role: user?.role || "ADMIN",
          reason: "Chốt số liệu bảng lương và đóng băng mọi quyền thêm, sửa, xóa dữ liệu",
          timestamp: new Date().toISOString(),
        };
        localStorage.setItem("erp_attendance_audit_logs", JSON.stringify([newLog, ...currentLogs]));
      } catch (e) {
        console.error(e);
      }

      setShowLockModal(false);
      setSyncMessage({
        type: "success",
        text: `Đã CHỐT & KHÓA thành công kỳ lương Tháng ${selectedMonth}! Dữ liệu đã đóng băng, toàn bộ thao tác Thêm, Sửa, Xóa đã bị khóa an toàn và lưu vào CSDL SQL Server.`,
      });
    } catch (err) {
      console.warn("Lỗi lưu bảng lương xuống SQL Server:", err);
      setSyncMessage({
        type: "error",
        text: "Lỗi kết nối khi lưu bảng lương xuống CSDL SQL Server.",
      });
    }
  }, [isDbPeriodLocked, lockedAttendancePeriods, selectedMonth, period, calculatedList, user]);

  // Xử lý Mở khóa kỳ bảng lương
  const handleConfirmUnlock = useCallback(async () => {
    if (!unlockReason.trim()) {
      alert("Vui lòng nhập lý do mở khóa kỳ công để lưu vào biên bản kiểm toán!");
      return;
    }

    try {
      const res = await fetch("/api/bang-luong/luu-bang-luong", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "unlock",
          month: selectedMonth,
          reason: unlockReason.trim(),
        }),
      });
      const errJson = await res.json().catch(() => ({}));
      if (!res.ok || !errJson?.success) {
        setSyncMessage({
          type: "error",
          text: errJson?.message || "Không thể mở khóa bảng lương trên CSDL SQL Server.",
        });
        return;
      }

      const nextLocked = lockedAttendancePeriods.filter((m) => m !== selectedMonth);
      setLockedAttendancePeriods(nextLocked);
      setIsDbPeriodLocked(false);
      setPayrollStatusMap((prev) => {
        const next: Record<string, SqlPayrollStatusInfo> = { ...prev };
        Object.keys(next).forEach((code) => {
          if (next[code]?.status === "LOCKED") {
            next[code] = { ...next[code], status: "DRAFT" };
          }
        });
        return next;
      });
      try {
        localStorage.setItem("erp_attendance_locked_periods", JSON.stringify(nextLocked));
      } catch (e) {
        console.error(e);
      }
      // Ghi nhật ký kiểm toán (Audit Trail)
      try {
        const logsSaved = localStorage.getItem("erp_attendance_audit_logs");
        const currentLogs = logsSaved ? JSON.parse(logsSaved) : [];
        const newLog = {
          id: `audit_${Date.now()}`,
          action: "UNLOCK_PERIOD",
          monthKey: selectedMonth,
          monthLabel: `Tháng ${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}`,
          performedBy: user?.full_name ? formatFullName(user.full_name) : "Kế toán trưởng (Admin)",
          role: user?.role || "ADMIN",
          reason: unlockReason.trim(),
          timestamp: new Date().toISOString(),
        };
        localStorage.setItem("erp_attendance_audit_logs", JSON.stringify([newLog, ...currentLogs]));
      } catch (e) {
        console.error(e);
      }

      setShowUnlockModal(false);
      setUnlockReason("");
      setSyncMessage({
        type: "success",
        text: `Đã mở khóa kỳ lương Tháng ${selectedMonth}. Hệ thống đã cấp lại quyền Thêm, Sửa, Xóa dữ liệu và cập nhật CSDL SQL Server.`,
      });
    } catch (err) {
      console.warn("Lỗi mở khóa bảng lương trên SQL Server:", err);
      setSyncMessage({
        type: "error",
        text: "Lỗi kết nối khi mở khóa bảng lương trên CSDL SQL Server.",
      });
    }
  }, [lockedAttendancePeriods, selectedMonth, unlockReason, user]);

  // Xử lý Xóa nhân sự khỏi bảng lương
  const handleDeleteEmployee = useCallback(
    async (calcEmp: CalculatedEmployeePayroll) => {
      if (isCurrentMonthAttendanceLocked) {
        alert(`Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể xóa nhân sự khỏi bảng lương!`);
        return;
      }
      if (!confirm(`Bạn có chắc chắn muốn xóa nhân sự [${calcEmp.employeeCode}] ${calcEmp.fullName} khỏi bảng lương tháng ${selectedMonth}?`)) {
        return;
      }
      const nextRaw = rawEmployees.filter((r) =>
        calcEmp.employeeCode
          ? r.employeeCode.toUpperCase() !== calcEmp.employeeCode.toUpperCase()
          : r.rowNumber !== calcEmp.rowNumber
      );
      setRawEmployees(nextRaw);
      isDirtyRef.current = true;
      setIsDirty(true);
      if (nextRaw.length > 0) {
        const rawWithAllowances = applyAllowancesToEmployees(nextRaw, companyAllowancesRef.current, companyEmployeesRef.current);
        const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(rawWithAllowances, period);
        setCalculatedList(cList);
        setSummary(cSum);
      } else {
        setCalculatedList([]);
        setSummary(null);
      }
      setSyncMessage({
        type: "success",
        text: `Đã xóa nhân sự [${calcEmp.employeeCode}] ${calcEmp.fullName} khỏi bảng lương tháng ${selectedMonth}. Bấm "Lưu nháp" để ghi nhận vào SQL Server.`,
      });
    },
    [isCurrentMonthAttendanceLocked, rawEmployees, selectedMonth, period]
  );

  // Mở modal Sửa nhân sự
  const handleOpenEditModal = useCallback(
    (calcEmp: CalculatedEmployeePayroll) => {
      if (isCurrentMonthAttendanceLocked) {
        alert(`Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể sửa đổi dữ liệu!`);
        return;
      }
      const foundRaw = rawEmployees.find((r) =>
        calcEmp.employeeCode
          ? r.employeeCode.toUpperCase() === calcEmp.employeeCode.toUpperCase()
          : r.rowNumber === calcEmp.rowNumber
      );
      const target = foundRaw || ({
        rowNumber: calcEmp.rowNumber,
        employeeCode: calcEmp.employeeCode,
        fullName: calcEmp.fullName,
        department: calcEmp.department,
        region: calcEmp.region || "I",
        contractType: calcEmp.contractType || "OFFICIAL",
        baseSalary: calcEmp.baseSalary || 0,
        actualWorkDays: calcEmp.actualWorkDays !== undefined ? calcEmp.actualWorkDays : 26,
        paidLeaveDays: calcEmp.paidLeaveDays || 0,
        taxableAllowances: 0,
        nonTaxableAllowances: 0,
        otNormalHours: calcEmp.otNormalHours || 0,
        otWeekendHours: calcEmp.otWeekendHours || 0,
        otHolidayHours: calcEmp.otHolidayHours || 0,
        nightHours: calcEmp.nightHours || 0,
        otNightNormalHours: calcEmp.otNightNormalHours || 0,
        otNightWeekendHours: calcEmp.otNightWeekendHours || 0,
        otNightHolidayHours: calcEmp.otNightHolidayHours || 0,
        bonusAmount: calcEmp.bonusAmount || 0,
        advanceAmount: calcEmp.advanceAmount || 0,
        otherDeductions: calcEmp.otherDeductions || 0,
        dependents: calcEmp.dependentsCount || 0,
      } as RawEmployeeRow);

      setEditingEmployee(target);
      setEditEmpName(target.fullName);
      setEditEmpDept(target.department);
      setEditEmpBaseSalary(target.baseSalary);
      setEditEmpWorkDays(target.actualWorkDays !== undefined ? target.actualWorkDays : 26);
      setEditEmpPaidLeaveDays(target.paidLeaveDays || 0);
      setEditEmpOtNormal(target.otNormalHours || 0);
      setEditEmpOtWeekend(target.otWeekendHours || 0);
      setEditEmpOtHoliday(target.otHolidayHours || 0);
      setEditEmpNightHours(target.nightHours || 0);
      setEditEmpOtNightNormal(target.otNightNormalHours || 0);
      setEditEmpOtNightWeekend(target.otNightWeekendHours || 0);
      setEditEmpOtNightHoliday(target.otNightHolidayHours || 0);
      setEditEmpBonus(target.bonusAmount || 0);
      setEditEmpAdvance(target.advanceAmount || 0);
      setEditEmpOtherDeductions(target.otherDeductions || 0);
      setEditEmpDependents(target.dependents || 0);
      setEditEmpContractType(target.contractType || "OFFICIAL");
    },
    [isCurrentMonthAttendanceLocked, rawEmployees, selectedMonth]
  );

  // Lưu chỉnh sửa nhân sự
  const handleSaveEditEmployee = useCallback(
    async () => {
      if (isCurrentMonthAttendanceLocked) {
        alert(`Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể lưu thay đổi!`);
        return;
      }
      if (!editingEmployee) return;

      const nextRaw = rawEmployees.map((r) => {
        const isMatch = editingEmployee.employeeCode
          ? r.employeeCode.toUpperCase() === editingEmployee.employeeCode.toUpperCase()
          : r.rowNumber === editingEmployee.rowNumber;
        if (isMatch) {
          const stdDays = r.standardWorkDays && r.standardWorkDays > 0 ? r.standardWorkDays : 26;
          let nextAllowanceItems = r.allowanceItems;
          if (r.hasCustomAllowances && Array.isArray(r.allowanceItems) && editEmpWorkDays !== r.actualWorkDays) {
            const mealSetting = companyAllowancesRef.current.find((a) => a.code === "MEAL");
            const baseMeal = mealSetting?.amount || 730000;
            nextAllowanceItems = r.allowanceItems.map((it) =>
              it.code === "MEAL"
                ? {
                    ...it,
                    amount:
                      editEmpWorkDays < stdDays
                        ? new Decimal(baseMeal)
                            .dividedBy(Math.max(1, stdDays))
                            .times(Math.max(0, editEmpWorkDays))
                            .round()
                            .toNumber()
                        : baseMeal,
                  }
                : it
            );
          }

          return {
            ...r,
            fullName: editEmpName.trim() || r.fullName,
            department: editEmpDept.trim() || r.department,
            baseSalary: Math.max(0, editEmpBaseSalary),
            actualWorkDays: Math.max(0, editEmpWorkDays),
            paidLeaveDays: Math.max(0, editEmpPaidLeaveDays),
            otNormalHours: Math.max(0, editEmpOtNormal),
            otWeekendHours: Math.max(0, editEmpOtWeekend),
            otHolidayHours: Math.max(0, editEmpOtHoliday),
            nightHours: Math.max(0, editEmpNightHours),
            otNightNormalHours: Math.max(0, editEmpOtNightNormal),
            otNightWeekendHours: Math.max(0, editEmpOtNightWeekend),
            otNightHolidayHours: Math.max(0, editEmpOtNightHoliday),
            bonusAmount: Math.max(0, editEmpBonus),
            advanceAmount: Math.max(0, editEmpAdvance),
            otherDeductions: Math.max(0, editEmpOtherDeductions),
            dependents: Math.max(0, editEmpDependents),
            contractType: editEmpContractType,
            allowanceItems: nextAllowanceItems,
          };
        }
        return r;
      });

      const rawWithAllowances = applyAllowancesToEmployees(nextRaw, companyAllowancesRef.current, companyEmployeesRef.current);
      setRawEmployees(rawWithAllowances);
      isDirtyRef.current = true;
      setIsDirty(true);
      const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(rawWithAllowances, period);
      setCalculatedList(cList);
      setSummary(cSum);
      setEditingEmployee(null);
      setSyncMessage({
        type: "success",
        text: `Đã cập nhật số liệu lương của nhân sự [${editingEmployee.employeeCode}] ${editEmpName}!`,
      });
    },
    [
      isCurrentMonthAttendanceLocked,
      selectedMonth,
      editingEmployee,
      rawEmployees,
      editEmpName,
      editEmpDept,
      editEmpBaseSalary,
      editEmpWorkDays,
      editEmpPaidLeaveDays,
      editEmpOtNormal,
      editEmpOtWeekend,
      editEmpOtHoliday,
      editEmpNightHours,
      editEmpOtNightNormal,
      editEmpOtNightWeekend,
      editEmpOtNightHoliday,
      editEmpBonus,
      editEmpAdvance,
      editEmpOtherDeductions,
      editEmpDependents,
      editEmpContractType,
      period,
    ]
  );

  // Thêm nhân sự mới vào bảng lương
  const handleAddEmployee = useCallback(
    async () => {
      if (isCurrentMonthAttendanceLocked) {
        alert(`Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể thêm nhân sự mới!`);
        return;
      }
      const code = newEmpCode.trim().toUpperCase();
      const name = newEmpName.trim();
      if (!code || !name) {
        alert("Vui lòng nhập đầy đủ Mã nhân viên và Họ tên!");
        return;
      }
      if (rawEmployees.some((r) => r.employeeCode.toUpperCase() === code)) {
        alert(`Mã nhân viên ${code} đã tồn tại trong bảng lương!`);
        return;
      }

      const nextRowNumber = rawEmployees.length > 0 ? Math.max(...rawEmployees.map((r) => r.rowNumber)) + 1 : 1;
      const newRaw: RawEmployeeRow = {
        rowNumber: nextRowNumber,
        employeeCode: code,
        fullName: name,
        department: newEmpDept.trim() || "Phòng Kỹ Thuật",
        region: "I",
        contractType: newEmpContractType,
        baseSalary: Math.max(0, newEmpBaseSalary),
        actualWorkDays: Math.max(0, newEmpWorkDays),
        bonusAmount: Math.max(0, newEmpBonus),
        advanceAmount: Math.max(0, newEmpAdvance),
        dependents: Math.max(0, newEmpDependents),
        taxableAllowances: 0,
        nonTaxableAllowances: 0,
        otNormalHours: 0,
        otWeekendHours: 0,
        otHolidayHours: 0,
      };

      const nextList = [...rawEmployees, newRaw];
      const rawWithAllowances = applyAllowancesToEmployees(nextList, companyAllowancesRef.current, companyEmployeesRef.current);
      setRawEmployees(rawWithAllowances);
      isDirtyRef.current = true;
      setIsDirty(true);
      const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(rawWithAllowances, period);
      setCalculatedList(cList);
      setSummary(cSum);
      setIsAddModalOpen(false);

      // Reset form
      setNewEmpCode("");
      setNewEmpName("");
      setNewEmpBaseSalary(10000000);
      setNewEmpWorkDays(26);
      setNewEmpBonus(0);
      setNewEmpAdvance(0);
      setNewEmpDependents(0);
      setSyncMessage({
        type: "success",
        text: `Đã thêm thành công nhân sự [${code}] ${name} vào bảng lương Tháng ${selectedMonth}!`,
      });
    },
    [
      isCurrentMonthAttendanceLocked,
      selectedMonth,
      newEmpCode,
      newEmpName,
      newEmpDept,
      newEmpContractType,
      newEmpBaseSalary,
      newEmpWorkDays,
      newEmpBonus,
      newEmpAdvance,
      newEmpDependents,
      rawEmployees,
      period,
    ]
  );

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        excelDropdownRef.current &&
        !excelDropdownRef.current.contains(event.target as Node)
      ) {
        setIsExcelDropdownOpen(false);
      }
    };
    if (isExcelDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isExcelDropdownOpen]);

  const fetchCompanyEmployees = useCallback(async () => {
    try {
      const res = await fetch("/api/nhan-vien");
      const data = await res.json();
      if (data?.employees && Array.isArray(data.employees)) {
        setCompanyEmployees(data.employees);
        companyEmployeesRef.current = data.employees;
      }
    } catch (err) {
      console.error("Error fetching company employees:", err);
    }
  }, []);

  useEffect(() => {
    fetchCompanyEmployees();
  }, [fetchCompanyEmployees]);

  const handleSelectTreeEmployee = (emp: CompanyEmployee) => {
    setTreeSelectedEmpId(emp.id);
    setTreeSelectedDept(emp.department || null);
    setTreeSelectedEmp(emp);
  };

  const handleSelectTreeDepartment = (deptName: string) => {
    setTreeSelectedDept(deptName);
    setTreeSelectedEmpId(null);
    setTreeSelectedEmp(null);
  };

  const handleSelectAllTree = () => {
    setTreeSelectedEmpId(null);
    setTreeSelectedDept(null);
    setTreeSelectedEmp(null);
  };

  // Danh sách nhân viên đồng bộ cho Cây nhân sự
  const treeEmployees = useMemo(() => {
    if (companyEmployees.length > 0) {
      return companyEmployees;
    }
    return rawEmployees.map((r, idx) => ({
      id: `emp-${r.employeeCode || idx}`,
      username: r.employeeCode || `nv_${idx}`,
      full_name: r.fullName || "Nhân viên",
      employee_code: r.employeeCode || `NV${String(idx + 1).padStart(3, "0")}`,
      department: r.department || "Phòng Kỹ Thuật",
      position: r.position || "Nhân viên",
      role: (r.role as UserRole) || "EMPLOYEE",
      permissions: ["ALL"],
      status: "active" as const,
      created_at: new Date().toISOString(),
    }));
  }, [companyEmployees, rawEmployees]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 0. Hàm trích xuất & tính toán tự động từ Chấm công, Nhân sự và Tạm ứng ERP
  // 0. Hàm ánh xạ dữ liệu phiếu lương đã lưu trong SQL Server sang state UI (Single Source of Truth)
  const mapSqlPayrollRecordsToUi = useCallback(
    (records: Record<string, unknown>[], fallbackPeriod: Period): {
      rawRows: RawEmployeeRow[];
      calcRows: CalculatedEmployeePayroll[];
      summary: PayrollBatchSummary;
      statusMap: Record<string, SqlPayrollStatusInfo>;
    } => {
      const toNum = (v: unknown, def = 0): number => {
        const n = Number(v);
        return Number.isFinite(n) ? n : def;
      };
      const statusMap: Record<string, SqlPayrollStatusInfo> = {};
      const departments: { [dept: string]: number } = {};

      const calcRows: CalculatedEmployeePayroll[] = records.map((rec, idx) => {
        const rowNumber = idx + 1;
        const employeeCode = String(rec.employee_code || "").trim();
        const fullName = formatFullName(String(rec.employee_name || employeeCode || "Nhân viên"));
        const department = String(rec.department || "Phòng ban chung");
        departments[department] = (departments[department] || 0) + 1;

        let breakdown: AllowanceCalculationDetail[] = [];
        if (typeof rec.allowance_breakdown === "string" && rec.allowance_breakdown.trim()) {
          try {
            const parsed = JSON.parse(rec.allowance_breakdown);
            if (Array.isArray(parsed)) {
              breakdown = parsed as AllowanceCalculationDetail[];
            }
          } catch {
            // ignore invalid breakdown JSON
          }
        }

        const stdDays = Math.max(1, toNum(rec.standard_work_days, 26));
        const actDays = Math.max(0, toNum(rec.actual_work_days, 0));
        const paidLeaveDays = Math.max(0, toNum(rec.paid_leave_days, 0));
        const unpaidLeaveDays = Math.max(0, toNum(rec.unpaid_leave_days, 0));
        const otNormalHours = Math.max(0, toNum(rec.ot_normal_hours, 0));
        const otWeekendHours = Math.max(0, toNum(rec.ot_weekend_hours, 0));
        const otHolidayHours = Math.max(0, toNum(rec.ot_holiday_hours, 0));
        const nightHours = Math.max(0, toNum(rec.night_hours, 0));
        const otNightNormalHours = Math.max(0, toNum(rec.ot_night_normal_hours, 0));
        const otNightWeekendHours = Math.max(0, toNum(rec.ot_night_weekend_hours, 0));
        const otNightHolidayHours = Math.max(0, toNum(rec.ot_night_holiday_hours, 0));
        const totalOTHours = toNum(
          rec.total_ot_hours,
          new Decimal(otNormalHours)
            .plus(otWeekendHours)
            .plus(otHolidayHours)
            .plus(otNightNormalHours)
            .plus(otNightWeekendHours)
            .plus(otNightHolidayHours)
            .toDecimalPlaces(1)
            .toNumber()
        );
        const standardWorkHours = new Decimal(stdDays).times(8).toDecimalPlaces(1).toNumber();
        const actualWorkHours = new Decimal(actDays).times(8).toDecimalPlaces(1).toNumber();
        const totalWorkHours = new Decimal(actualWorkHours).plus(totalOTHours).toDecimalPlaces(1).toNumber();

        const grossSalary = toNum(rec.gross_salary, 0);
        const totalInsuranceEmployer = toNum(rec.insurance_employer, 0);
        const personalDeduction = toNum(rec.personal_deduction, 0);
        const dependentDeduction = toNum(rec.dependent_deduction, 0);
        const finalTakeHome = toNum(rec.final_take_home, 0);
        const isNegativeTakeHome = Boolean(rec.is_negative_take_home) || finalTakeHome < 0;
        const clawbackAmount = toNum(rec.clawback_amount, isNegativeTakeHome ? Math.abs(finalTakeHome) : 0);

        statusMap[employeeCode] = {
          status: String(rec.status || "DRAFT"),
          id: rec.user_id ? String(rec.user_id) : undefined,
          transactionCode: rec.transaction_code ? String(rec.transaction_code) : undefined,
          paymentDate: rec.payment_date ? String(rec.payment_date) : undefined,
          paidBy: rec.paid_by ? String(rec.paid_by) : undefined,
        };

        return {
          rowNumber,
          employeeCode,
          fullName,
          department,
          position: rec.position ? String(rec.position) : "Nhân viên",
          role: rec.role ? String(rec.role) : "EMPLOYEE",
          region: (String(rec.region || "I") as Region),
          contractType: (String(rec.contract_type || "OFFICIAL") as ContractType),
          standardWorkDays: stdDays,
          actualWorkDays: actDays,
          paidLeaveDays,
          unpaidLeaveDays,
          standardWorkHours,
          actualWorkHours,
          totalWorkHours,
          baseSalary: toNum(rec.base_salary, 0),
          actualBaseSalary: toNum(rec.actual_base_salary, 0),
          taxableAllowances: toNum(rec.taxable_allowances, 0),
          nonTaxableAllowances: toNum(rec.non_taxable_allowances, 0),
          totalAllowances: toNum(rec.total_allowances, 0),
          bonusAmount: toNum(rec.bonus_amount, 0),
          otherDeductions: toNum(rec.other_deductions, 0),
          allowanceBreakdown: breakdown,
          hourlyRate: toNum(rec.hourly_rate, 0),
          otNormalHours,
          otWeekendHours,
          otHolidayHours,
          nightHours,
          otNightNormalHours,
          otNightWeekendHours,
          otNightHolidayHours,
          totalOTHours,
          otNormalAmount: toNum(rec.ot_normal_amount, 0),
          otWeekendAmount: toNum(rec.ot_weekend_amount, 0),
          otHolidayAmount: toNum(rec.ot_holiday_amount, 0),
          nightAllowanceAmount: toNum(rec.night_allowance_amount, 0),
          otNightNormalAmount: toNum(rec.ot_night_normal_amount, 0),
          otNightWeekendAmount: toNum(rec.ot_night_weekend_amount, 0),
          otNightHolidayAmount: toNum(rec.ot_night_holiday_amount, 0),
          totalOTAmount: toNum(rec.total_ot_amount, 0),
          otExemptAmount: toNum(rec.ot_exempt_amount, 0),
          otTaxableAmount: toNum(rec.ot_taxable_amount, 0),
          grossSalary,
          bhxhEmployee: toNum(rec.bhxh_employee, 0),
          bhytEmployee: toNum(rec.bhyt_employee, 0),
          bhtnEmployee: toNum(rec.bhtn_employee, 0),
          totalInsuranceEmployee: toNum(rec.insurance_employee, toNum(rec.insurance_amount, 0)),
          isInsuranceExemptDueToUnpaidLeave: Boolean(rec.is_insurance_exempt),
          bhxhEmployer: toNum(rec.bhxh_employer, 0),
          bhytEmployer: toNum(rec.bhyt_employer, 0),
          bhtnEmployer: toNum(rec.bhtn_employer, 0),
          bhtnldEmployer: toNum(rec.bhtnld_employer, 0),
          totalInsuranceEmployer,
          totalEmployerCost: new Decimal(grossSalary).plus(totalInsuranceEmployer).round().toNumber(),
          personalDeduction,
          dependentsCount: toNum(rec.dependents, 0),
          dependentDeduction,
          totalDeductions: new Decimal(personalDeduction).plus(dependentDeduction).round().toNumber(),
          taxCalculationMethod: (String(rec.tax_calculation_method || "PROGRESSIVE") as "PROGRESSIVE" | "FLAT_10"),
          taxableIncome: toNum(rec.taxable_income, 0),
          assessableIncome: toNum(rec.assessable_income, 0),
          pitAmount: toNum(rec.tax_amount, 0),
          advanceAmount: toNum(rec.advance_amount, 0),
          netSalary: toNum(rec.net_salary, 0),
          finalTakeHome,
          isNegativeTakeHome,
          clawbackAmount,
          bankAccountNumber: rec.bank_account_number ? String(rec.bank_account_number) : undefined,
          bankName: rec.bank_name ? String(rec.bank_name) : undefined,
          note: rec.note ? String(rec.note) : undefined,
        };
      });

      const rawRows: RawEmployeeRow[] = calcRows.map((c) => ({
        rowNumber: c.rowNumber,
        employeeCode: c.employeeCode,
        fullName: c.fullName,
        department: c.department,
        position: c.position,
        role: c.role,
        contractType: c.contractType,
        region: c.region,
        baseSalary: c.baseSalary,
        taxableAllowances: c.taxableAllowances,
        nonTaxableAllowances: c.nonTaxableAllowances,
        bonusAmount: c.bonusAmount || 0,
        otherDeductions: c.otherDeductions || 0,
        allowanceItems: (c.allowanceBreakdown || []).map((b) => ({
          code: b.code,
          amount: b.totalAmount,
          customName: b.name,
          note: b.note,
        })),
        hasCustomAllowances: (c.allowanceBreakdown || []).length > 0,
        standardWorkDays: c.standardWorkDays,
        actualWorkDays: c.actualWorkDays,
        paidLeaveDays: c.paidLeaveDays,
        otNormalHours: c.otNormalHours || 0,
        otWeekendHours: c.otWeekendHours || 0,
        otHolidayHours: c.otHolidayHours || 0,
        nightHours: c.nightHours || 0,
        otNightNormalHours: c.otNightNormalHours || 0,
        otNightWeekendHours: c.otNightWeekendHours || 0,
        otNightHolidayHours: c.otNightHolidayHours || 0,
        dependents: c.dependentsCount,
        advanceAmount: c.advanceAmount,
        bankAccountNumber: c.bankAccountNumber,
        bankName: c.bankName,
        note: c.note,
      }));

      const sumD = (picker: (item: CalculatedEmployeePayroll) => number): number =>
        calcRows.reduce((acc, item) => acc.plus(new Decimal(picker(item) || 0)), new Decimal(0)).round().toNumber();

      const resolvedPeriod = (String(records[0]?.period || fallbackPeriod) as Period);
      const summaryObj: PayrollBatchSummary = {
        period: resolvedPeriod,
        totalEmployees: calcRows.length,
        totalGross: sumD((i) => i.grossSalary),
        totalBaseSalary: sumD((i) => i.baseSalary),
        totalActualBaseSalary: sumD((i) => i.actualBaseSalary),
        totalBonus: sumD((i) => i.bonusAmount || 0),
        totalOtherDeductions: sumD((i) => i.otherDeductions || 0),
        totalNegativeClawback: sumD((i) => (i.isNegativeTakeHome && i.clawbackAmount ? i.clawbackAmount : 0)),
        totalAllowances: sumD((i) => i.totalAllowances),
        totalTaxExemptAllowances: sumD((i) => i.nonTaxableAllowances),
        totalTaxableAllowances: sumD((i) => i.taxableAllowances),
        totalOTAmount: sumD((i) => i.totalOTAmount),
        totalOTExempt: sumD((i) => i.otExemptAmount),
        totalNightAllowance: sumD((i) => i.nightAllowanceAmount || 0),
        totalEmployeeInsurance: sumD((i) => i.totalInsuranceEmployee),
        totalEmployerInsurance: sumD((i) => i.totalInsuranceEmployer),
        totalEmployerCost: sumD((i) => i.totalEmployerCost),
        totalPIT: sumD((i) => i.pitAmount),
        totalAdvance: sumD((i) => i.advanceAmount),
        totalNet: sumD((i) => i.netSalary),
        totalFinalTakeHome: sumD((i) => i.finalTakeHome),
        totalBankPayout: sumD((i) => (i.finalTakeHome > 0 ? i.finalTakeHome : 0)),
        departments,
      };

      return { rawRows, calcRows, summary: summaryObj, statusMap };
    },
    []
  );

  // 0.1 Hàm trích xuất: ưu tiên đọc dữ liệu đã lưu/chốt từ SQL Server; nếu chưa có hoặc forceRecalculate=true mới tính mới từ Chấm công
  const fetchPayrollFromERP = useCallback(async (silent = false, forceRecalculate = false) => {
    if (silent && (isDirtyRef.current || isDbPeriodLockedRef.current || isPeriodPaidRef.current || dataSource === "custom_file")) {
      return;
    }

    const reqKey = `${selectedMonth}|${period}|${dataSource}|${forceRecalculate ? "1" : "0"}`;
    if (inFlightPayrollRef.current?.key === reqKey) {
      return inFlightPayrollRef.current.promise;
    }

    const mySeq = ++fetchSeqRef.current;

    const runPromise = (async () => {
      isSyncingRef.current = true;
      if (!silent) {
        setIsSyncingERP(true);
        setSyncMessage(null);
      }
      try {
        // 1) Đọc bản lưu/chốt trong SQL Server nếu không yêu cầu tính lại cưỡng bức
        if (!forceRecalculate) {
          const savedRes = await fetch(`/api/bang-luong/luu-bang-luong?month=${encodeURIComponent(selectedMonth)}`, {
            cache: "no-store",
          });
          if (mySeq !== fetchSeqRef.current) return;
          if (savedRes.ok) {
            const savedData = await savedRes.json().catch(() => null);
            if (mySeq !== fetchSeqRef.current) return;
            if (savedData?.success && Array.isArray(savedData.records) && savedData.records.length > 0) {
              const { rawRows, calcRows, summary: dbSum, statusMap } = mapSqlPayrollRecordsToUi(
                savedData.records as Record<string, unknown>[],
                period
              );
              setRawEmployees(rawRows);
              setCalculatedList(calcRows);
              setSummary(dbSum);
              setPayrollStatusMap(statusMap);
              setIsDbPeriodLocked(Boolean(savedData.isLocked));
              setIsPeriodPaid(Boolean(savedData.isPaid));
              isDirtyRef.current = false;
              setIsDirty(false);
              setFileName(`Bang_Luong_SQL_${selectedMonth}.xlsx`);
              setFileSize(`${calcRows.length} nhân sự`);
              setValidationErrors([]);
              setLastSyncedAt(new Date());

              if (!silent) {
                setSyncMessage({
                  type: "success",
                  text: savedData.isPaid
                    ? `Đã tải ${calcRows.length} phiếu lương ĐÃ CHI TRẢ tháng ${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]} từ SQL Server.`
                    : savedData.isLocked
                    ? `Đã tải ${calcRows.length} phiếu lương ĐÃ CHỐT KHÓA tháng ${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]} từ SQL Server.`
                    : `Đã tải ${calcRows.length} phiếu lương bản nháp đã lưu tháng ${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]} từ SQL Server.`,
                });
              }
              return;
            }
          }
        }

        // 2) Fallback: Tính toán tự động từ Chấm công + Nhân sự + Tạm ứng EWA
        const res = await fetch("/api/bang-luong/tao-tu-cham-cong", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            month: selectedMonth,
            period,
          }),
        });

        const data = await res.json();
        if (mySeq !== fetchSeqRef.current) return;
        if (!res.ok || !data.success) {
          throw new Error(data.message || "Không thể trích xuất dữ liệu từ hệ thống ERP");
        }

        const rawWithAllowances = applyAllowancesToEmployees(data.rawEmployees, companyAllowancesRef.current, companyEmployeesRef.current);
        setRawEmployees(rawWithAllowances);
        setIsDbPeriodLocked(false);
        setIsPeriodPaid(false);
        setPayrollStatusMap({});
        isDirtyRef.current = false;
        setIsDirty(false);
        setFileName(`Bang_Luong_HeThong_${selectedMonth}.xlsx`);
        setFileSize(`${rawWithAllowances.length} nhân sự`);
        
        // Gán trực tiếp kết quả tính toán siêu tốc từ Rule Engine (Decimal.js) kết hợp chính sách phụ cấp
        const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(rawWithAllowances, period);
        if (mySeq !== fetchSeqRef.current) return;
        setCalculatedList(cList);
        setSummary(cSum);
        setValidationErrors([]);
        setLastSyncedAt(new Date());

        if (!silent) {
          setSyncMessage({
            type: "success",
            text: `Đã tính lương tự động ${rawWithAllowances.length} nhân sự (${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]})`,
          });
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!silent && mySeq === fetchSeqRef.current) {
          setSyncMessage({
            type: "error",
            text: err instanceof Error ? err.message : "Lỗi khi trích xuất dữ liệu từ hệ thống",
          });
        }
      } finally {
        if (inFlightPayrollRef.current?.key === reqKey) {
          inFlightPayrollRef.current = null;
        }
        if (mySeq === fetchSeqRef.current) {
          isSyncingRef.current = false;
          if (!silent) {
            setIsSyncingERP(false);
          }
        }
      }
    })();

    inFlightPayrollRef.current = { key: reqKey, promise: runPromise };
    return runPromise;
  }, [selectedMonth, period, dataSource, mapSqlPayrollRecordsToUi]);

  // Chi trả lương hàng loạt hoặc từng nhân sự cho kỳ đã Chốt & Khóa
  const handleDisbursePayroll = useCallback(async () => {
    if (!isElevated || isDisbursing) return;
    if (!isDbPeriodLocked && !isCurrentMonthAttendanceLocked) {
      alert(`Vui lòng bấm "Chốt & Khóa Kỳ" để lưu trạng thái LOCKED xuống SQL Server trước khi chi trả lương!`);
      return;
    }
    const payable = calculatedList.filter(
      (emp) => emp.finalTakeHome > 0 && payrollStatusMap[emp.employeeCode]?.status !== "PAID"
    );
    if (payable.length === 0) {
      alert("Không có nhân sự nào còn khoản thực lĩnh dương chưa chi trả trong kỳ này.");
      return;
    }
    const totalPayout = payable
      .reduce((acc, e) => acc.plus(new Decimal(e.finalTakeHome || 0)), new Decimal(0))
      .round()
      .toNumber();
    if (
      !confirm(
        `Xác nhận CHI TRẢ LƯƠNG kỳ ${selectedMonth} cho ${payable.length} nhân sự (Tổng thực lĩnh: ${formatVND(totalPayout)}) và gửi email thông báo?`
      )
    ) {
      return;
    }

    setIsDisbursing(true);
    try {
      const payloadEmployees = payable.map((emp) => {
        const matched = companyEmployeesRef.current.find(
          (ce) => (ce.employee_code || "").toUpperCase() === emp.employeeCode.toUpperCase()
        );
        return {
          id: matched?.id || emp.employeeCode,
          netSalary: emp.finalTakeHome,
        };
      });

      const res = await fetch("/api/bang-luong/chi-tra", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: selectedMonth,
          employees: payloadEmployees,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setSyncMessage({
          type: "error",
          text: data?.message || "Không thể hoàn tất chi trả lương.",
        });
        await fetchPayrollFromERP(true, false);
        return;
      }

      await fetchPayrollFromERP(true, false);
      setSyncMessage({
        type: "success",
        text: data.message || `Đã chi trả lương thành công cho ${payable.length} nhân sự kỳ ${selectedMonth}.`,
      });
    } catch {
      setSyncMessage({
        type: "error",
        text: "Lỗi kết nối khi thực hiện chi trả lương.",
      });
    } finally {
      setIsDisbursing(false);
    }
  }, [isElevated, isDisbursing, isDbPeriodLocked, isCurrentMonthAttendanceLocked, calculatedList, payrollStatusMap, selectedMonth, fetchPayrollFromERP]);

  const handleDisburseSingleEmployee = useCallback(
    async (emp: CalculatedEmployeePayroll) => {
      if (!isElevated || disbursingEmpCode || isDisbursing) return;
      if (!isDbPeriodLocked && !isCurrentMonthAttendanceLocked) {
        alert(`Vui lòng bấm "Chốt & Khóa Kỳ" trước khi chi trả lương cho ${emp.fullName}!`);
        return;
      }
      if (emp.finalTakeHome <= 0) {
        alert("Nhân sự này có thực lĩnh <= 0đ nên không thể tạo lệnh chi.");
        return;
      }
      if (!confirm(`Xác nhận chi trả lương ${formatVND(emp.finalTakeHome)} cho [${emp.employeeCode}] ${emp.fullName}?`)) {
        return;
      }

      setDisbursingEmpCode(emp.employeeCode);
      try {
        const matched = companyEmployeesRef.current.find(
          (ce) => (ce.employee_code || "").toUpperCase() === emp.employeeCode.toUpperCase()
        );
        const res = await fetch("/api/bang-luong/chi-tra", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: matched?.id || emp.employeeCode,
            month: selectedMonth,
            netSalary: emp.finalTakeHome,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data?.success) {
          setSyncMessage({
            type: "error",
            text: data?.message || data?.error || `Không thể chi trả lương cho ${emp.employeeCode}.`,
          });
          return;
        }
        await fetchPayrollFromERP(true, false);
        setSyncMessage({
          type: "success",
          text: data.message || `Đã chi trả lương ${formatVND(emp.finalTakeHome)} cho ${emp.fullName}.`,
        });
      } catch {
        setSyncMessage({
          type: "error",
          text: `Lỗi kết nối khi chi trả lương cho ${emp.employeeCode}.`,
        });
      } finally {
        setDisbursingEmpCode(null);
      }
    },
    [isElevated, disbursingEmpCode, isDisbursing, isDbPeriodLocked, isCurrentMonthAttendanceLocked, selectedMonth, fetchPayrollFromERP]
  );

  // 1. Tự động đồng bộ khi vào trang hoặc khi đổi tháng / kỳ tính thuế / nguồn dữ liệu
  useEffect(() => {
    if (dataSource === "system") {
      fetchPayrollFromERP(false, false);
    }
  }, [selectedMonth, dataSource, fetchPayrollFromERP]);

  // Lắng nghe tín hiệu cập nhật nhân sự toàn cục (Single Source of Truth) để làm mới bảng lương
  useEffect(() => {
    const handleEmployeeUpdated = () => {
      fetchCompanyEmployees();
      if (dataSource === "system" && !isCurrentMonthAttendanceLocked && !isDirtyRef.current) {
        fetchPayrollFromERP(true, false);
      }
    };
    window.addEventListener("employee_updated", handleEmployeeUpdated);
    return () => {
      window.removeEventListener("employee_updated", handleEmployeeUpdated);
    };
  }, [fetchCompanyEmployees, fetchPayrollFromERP, dataSource, isCurrentMonthAttendanceLocked]);

  // 2. Tự động tính lại khi đổi kỳ thuế H1/H2 nếu đang dùng file Excel tải lên hoặc đang tính mới chưa chốt
  const prevPeriodRef = useRef<Period>(period);
  useEffect(() => {
    if (prevPeriodRef.current === period) return;
    prevPeriodRef.current = period;
    if (dataSource === "custom_file" && rawEmployees.length > 0) {
      calculatePayrollBatchAsync(rawEmployees, period)
        .then(({ calculatedList: rList, summary: rSum }) => {
          setCalculatedList(rList);
          setSummary(rSum);
        })
        .catch(() => {});
    }
  }, [period, dataSource, rawEmployees]);

  // 3. Tự động cập nhật ngầm liên tục: khi quay lại tab, khi có sự kiện chấm công/lưu trữ, và polling định kỳ 30s
  useEffect(() => {
    if (dataSource !== "system" || !isAutoSyncEnabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchPayrollFromERP(true, false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === "erp_attendance_locked_periods" && ev.newValue) {
        try {
          setLockedAttendancePeriods(JSON.parse(ev.newValue));
        } catch {
          // ignore
        }
      }
      fetchPayrollFromERP(true, false);
    };
    window.addEventListener("storage", handleStorage);

    const handleAttendanceUpdated = () => {
      fetchPayrollFromERP(true, true);
    };
    window.addEventListener("attendance_updated", handleAttendanceUpdated);

    // Tự động đồng bộ ngầm định kỳ mỗi 30 giây khi tab đang hiển thị
    const autoSyncInterval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchPayrollFromERP(true, false);
      }
    }, 30000);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("attendance_updated", handleAttendanceUpdated);
      clearInterval(autoSyncInterval);
    };
  }, [dataSource, isAutoSyncEnabled, fetchPayrollFromERP]);

  // Làm mới nhanh bảng lương theo thời gian thực (không cần Shift + F5)
  const handleQuickRefresh = useCallback(async () => {
    try {
      setIsSyncingERP(true);
      setSyncMessage({
        type: "success",
        text: "Đang làm mới dữ liệu từ Chấm công, Tạm ứng & Nhân sự...",
      });
      // 1. Tải lại danh sách nhân sự công ty mới nhất
      await fetchCompanyEmployees();
      // 2. Tải lại kỳ lương:
      if (isCurrentMonthAttendanceLocked || isDbPeriodLocked) {
        // Nếu kỳ đã chốt/khóa, tải lại bản lưu chính thức từ SQL Server
        await fetchPayrollFromERP(false, false);
      } else {
        // Nếu kỳ đang mở, tính toán tự động lại từ Chấm công + Tạm ứng EWA + Nhân sự
        setDataSource("system");
        await fetchPayrollFromERP(false, true);
      }
    } catch (err) {
      console.error("Lỗi làm mới nhanh bảng lương:", err);
      setSyncMessage({
        type: "error",
        text: "Không thể làm mới dữ liệu bảng lương. Vui lòng thử lại!",
      });
    } finally {
      setIsSyncingERP(false);
    }
  }, [fetchCompanyEmployees, isCurrentMonthAttendanceLocked, isDbPeriodLocked, fetchPayrollFromERP]);

  const handleExtractFromAttendanceAndAdvances = () => {
    if (isCurrentMonthAttendanceLocked) {
      alert(`Kỳ lương Tháng ${selectedMonth} đã được CHỐT & KHÓA AN TOÀN. Toàn bộ dữ liệu lương đã đóng băng, không thể đồng bộ lại hoặc ghi đè!`);
      return;
    }
    setDataSource("system");
    fetchPayrollFromERP(false, true);
  };

  // In Phiếu Lương Cá Nhân Chuyên Nghiệp (Isolated Iframe Print Engine - Chống trang trắng 100%)
  const handlePrintPayslip = () => {
    const printElement = document.getElementById("payslip-modal-printable");
    if (!printElement) {
      window.print();
      return;
    }

    // Xóa iframe in cũ nếu còn tồn tại
    const oldIframe = document.getElementById("payslip-print-iframe");
    if (oldIframe) {
      oldIframe.remove();
    }

    const iframe = document.createElement("iframe");
    iframe.id = "payslip-print-iframe";
    iframe.style.position = "fixed";
    iframe.style.top = "0";
    iframe.style.left = "0";
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.zIndex = "-99999";
    iframe.style.opacity = "0.01";
    iframe.style.pointerEvents = "none";
    iframe.style.border = "none";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    const styleSheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join("\n");

    const cloned = printElement.cloneNode(true) as HTMLElement;
    cloned.querySelectorAll("[class*='print:hidden'], button, input[type='checkbox']").forEach((el) => el.remove());

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Phieu_Luong_${selectedEmployeeForPayslip?.employeeCode || "NV"}_Thang_${selectedMonth}</title>
        ${styleSheets}
        <style>
          @page {
            size: A4 portrait;
            margin: 6mm 8mm;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
            animation: none !important;
            transition: none !important;
          }
          html, body {
            background-color: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
            font-family: var(--font-be-vietnam-pro), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            font-size: 11.5px !important;
            line-height: 1.35 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          .payslip-print-wrapper {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 6px 10px !important;
            background: #ffffff !important;
            color: #0f172a !important;
            display: flex !important;
            flex-direction: column !important;
            gap: 10px !important;
          }
          .payslip-print-wrapper > * {
            max-height: none !important;
            overflow: visible !important;
            opacity: 1 !important;
            transform: none !important;
          }
          .print-break-inside-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .font-mono {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
          }
        </style>
      </head>
      <body>
        <div class="payslip-print-wrapper">
          ${cloned.innerHTML}
        </div>
      </body>
      </html>
    `);
    doc.close();

    const runPrint = () => {
      try {
        if (!iframe.contentWindow) return;
        iframe.contentWindow.focus();
        iframe.contentWindow.onafterprint = () => {
          setTimeout(() => {
            try {
              if (document.body.contains(iframe)) {
                iframe.remove();
              }
            } catch {}
          }, 500);
        };
        iframe.contentWindow.print();
      } catch (err) {
        console.error("Print error:", err);
        const printWin = window.open("", "_blank", "width=850,height=1100");
        if (printWin) {
          printWin.document.open();
          printWin.document.write(doc.documentElement.outerHTML);
          printWin.document.close();
          setTimeout(() => {
            printWin.focus();
            printWin.print();
          }, 350);
        }
      }
    };

    setTimeout(runPrint, 350);
  };

  // Bắt phím tắt Ctrl + P / Cmd + P khi modal phiếu lương đang mở để tự động in qua iframe chống trang trắng
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p" && selectedEmployeeForPayslip) {
        e.preventDefault();
        handlePrintPayslip();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedEmployeeForPayslip]);

  // 1. Tải file mẫu
  const handleDownloadTemplate = async () => {
    try {
      await downloadPayrollTemplate();
    } catch (err: unknown) {
      alert("Không thể tạo file mẫu: " + ((err instanceof Error ? err.message : undefined) || "Lỗi không xác định"));
    }
  };

  // 2. Nạp dữ liệu mẫu nhanh (1-click Demo)
  const handleLoadSampleData = () => {
    if (isCurrentMonthAttendanceLocked) {
      alert(`Kỳ lương Tháng ${selectedMonth} đã được CHỐT & KHÓA. Vui lòng mở khóa trước khi nạp dữ liệu mới!`);
      return;
    }
    const formattedSample: RawEmployeeRow[] = SAMPLE_EMPLOYEES_DATA.map((emp, index) => ({
      ...emp,
      rowNumber: index + 3,
    }));
    const sampleWithAllowances = applyAllowancesToEmployees(formattedSample, companyAllowancesRef.current, companyEmployees);
    setRawEmployees(sampleWithAllowances);
    setDataSource("custom_file");
    setFileName("Du_Lieu_Mau_Doanh_Nghiep.xlsx");
    setFileSize("14.5 KB");
    const errors = validatePayrollData(sampleWithAllowances);
    setValidationErrors(errors);
    calculatePayrollBatchAsync(sampleWithAllowances, period).then(({ calculatedList: cList, summary: cSum }) => {
      setCalculatedList(cList);
      setSummary(cSum);
    });
  };

  // 3. Xử lý khi upload file (Tự động tính toán bảng lương ngay lập tức)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (isCurrentMonthAttendanceLocked) {
      alert(`Kỳ lương Tháng ${selectedMonth} đã được CHỐT & KHÓA. Không thể tải file Excel để ghi đè dữ liệu!`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    try {
      setFileName(file.name);
      setFileSize((file.size / 1024).toFixed(1) + " KB");
      const rows = await parsePayrollExcel(file);
      const rowsWithAllowances = applyAllowancesToEmployees(rows, companyAllowancesRef.current, companyEmployees);
      setRawEmployees(rowsWithAllowances);
      setDataSource("custom_file");
      
      const errors = validatePayrollData(rowsWithAllowances);
      setValidationErrors(errors);
      
      // Tự động tính toán tức thì ngay khi nạp file
      setIsProcessing(true);
      const { calculatedList: resultList, summary: resultSummary } =
        await calculatePayrollBatchAsync(rowsWithAllowances, period, (percent) => {
          setProgress(percent);
        });
      setCalculatedList(resultList);
      setSummary(resultSummary);
    } catch (err: unknown) {
      alert("Lỗi khi đọc file Excel: " + ((err instanceof Error ? err.message : undefined) || "Vui lòng kiểm tra định dạng file"));
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // 4. Kích hoạt tính toán hàng loạt
  const handleStartCalculation = async () => {
    if (rawEmployees.length === 0) return;

    setIsProcessing(true);
    setProgress(0);

    try {
      const { calculatedList: resultList, summary: resultSummary } =
        await calculatePayrollBatchAsync(rawEmployees, period, (percent) => {
          setProgress(percent);
        });

      setCalculatedList(resultList);
      setSummary(resultSummary);
    } catch (err: unknown) {
      alert("Lỗi trong quá trình tính toán: " + ((err instanceof Error ? err.message : undefined) || ""));
    } finally {
      setIsProcessing(false);
    }
  };

  // 5. Xuất file kết quả (hỗ trợ xuất toàn bộ hoặc theo bộ phận / nhân sự đang lọc)
  const handleExportExcel = async () => {
    if (!summary) return;
    const targetList = filteredCalculated.length > 0 ? filteredCalculated : calculatedList;
    const targetSummary = displaySummary || summary;
    if (targetList.length === 0) return;
    try {
      await exportPayrollExcel(targetList, targetSummary, companyName);
    } catch (err: unknown) {
      alert("Lỗi khi xuất file Excel: " + ((err instanceof Error ? err.message : undefined) || ""));
    }
  };

  // 6. Xuất Bảng kê Chi trả Lương Ngân hàng (Internet Banking Batch Transfer)
  const handleExportBankTransfer = async () => {
    const targetList = filteredCalculated.length > 0 ? filteredCalculated : calculatedList;
    if (targetList.length === 0) {
      alert("Chưa có dữ liệu nhân sự để xuất bảng kê ngân hàng.");
      return;
    }
    try {
      await exportBankTransferExcel(
        targetList,
        selectedMonth,
        companyName,
        companyEmployeesRef.current.length > 0 ? companyEmployeesRef.current : companyEmployees
      );
    } catch (err: unknown) {
      alert("Lỗi khi xuất bảng kê ngân hàng: " + ((err instanceof Error ? err.message : undefined) || "Lỗi không xác định"));
    }
  };

  // Danh sách các phòng ban duy nhất để lọc
  const departments = Array.from(
    new Set(rawEmployees.map((r) => r.department).filter(Boolean))
  );

  // Lọc dữ liệu kết quả để hiển thị bảng theo Cây nhân sự & Phòng ban
  const filteredCalculated = useMemo(() => {
    return calculatedList.filter((item: CalculatedEmployeePayroll) => {
      // 0. Lọc ẩn nhân sự 0 ngày công và 0đ lương (nhưng KHÔNG ẩn nếu phát sinh Tạm ứng / Âm lương cần thu hồi)
      if (
        hideZeroWorkDays &&
        (item.actualWorkDays ?? 0) === 0 &&
        (item.grossSalary ?? 0) === 0 &&
        (item.advanceAmount ?? 0) === 0 &&
        !item.isNegativeTakeHome
      ) {
        return false;
      }

      // 1. Tìm kiếm theo từ khóa
      const matchSearch =
        !searchTerm ||
        item.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());

      // 2. Lọc theo Cây tổ chức nhân sự & Phòng ban
      let matchTree = true;
      if (treeSelectedEmpId) {
        matchTree =
          item.employeeCode?.toLowerCase() === (treeSelectedEmp?.employee_code || treeSelectedEmpId).toLowerCase() ||
          item.fullName.toLowerCase() === (treeSelectedEmp?.full_name || "").toLowerCase();
      } else if (treeSelectedDept) {
        matchTree = (item.department || "").trim().toLowerCase() === treeSelectedDept.trim().toLowerCase();
      }

      // 3. Lọc theo dropdown bộ phận
      const matchDept = selectedDept === "all" || item.department === selectedDept;

      // 4. Nếu là tài khoản Nhân viên (không có quyền Admin/Kế toán), chỉ hiển thị dữ liệu của chính mình
      if (!isElevated && user) {
        const isMine =
          (user.employee_code && item.employeeCode?.toLowerCase() === user.employee_code.toLowerCase()) ||
          (user.username && item.employeeCode?.toLowerCase() === user.username.toLowerCase()) ||
          (user.full_name && item.fullName?.toLowerCase() === user.full_name.toLowerCase()) ||
          (user.id && item.employeeCode === user.id);
        if (!isMine) return false;
      }

      return matchSearch && matchTree && matchDept;
    });
  }, [calculatedList, searchTerm, treeSelectedEmpId, treeSelectedDept, treeSelectedEmp, selectedDept, hideZeroWorkDays, isElevated, user]);

  // Đếm số lượng nhân sự có 0 ngày công, 0đ lương và không phát sinh tạm ứng trong kỳ
  const zeroWorkDaysCount = useMemo(() => {
    return calculatedList.filter(
      (emp) =>
        (emp.actualWorkDays ?? 0) === 0 &&
        (emp.grossSalary ?? 0) === 0 &&
        (emp.advanceAmount ?? 0) === 0 &&
        !emp.isNegativeTakeHome
    ).length;
  }, [calculatedList]);

  // Tổng hợp quỹ lương động theo kết quả lọc (Cây nhân sự / Bộ phận / Tìm kiếm / Ẩn 0 công)
  const displaySummary = useMemo((): PayrollBatchSummary | null => {
    if (!summary) return null;
    if (
      isElevated &&
      !treeSelectedEmpId &&
      !treeSelectedDept &&
      selectedDept === "all" &&
      !searchTerm &&
      (!hideZeroWorkDays || zeroWorkDaysCount === 0)
    ) {
      return summary;
    }
    const sumDecimal = (picker: (item: CalculatedEmployeePayroll) => number): number =>
      filteredCalculated.reduce((acc, item) => acc.plus(new Decimal(picker(item) || 0)), new Decimal(0)).round().toNumber();

    const totalGross = sumDecimal((item) => item.grossSalary);
    const totalBaseSalary = sumDecimal((item) => item.baseSalary);
    const totalOTAmount = sumDecimal((item) => item.totalOTAmount);
    const totalOTExempt = sumDecimal((item) => item.otExemptAmount);
    const totalEmployeeInsurance = sumDecimal((item) => item.totalInsuranceEmployee);
    const totalEmployerInsurance = sumDecimal((item) => item.totalInsuranceEmployer);
    const totalPIT = sumDecimal((item) => item.pitAmount);
    const totalNet = sumDecimal((item) => item.netSalary);
    const totalAdvance = sumDecimal((item) => item.advanceAmount);
    const totalFinalTakeHome = sumDecimal((item) => item.finalTakeHome);
    const totalBankPayout = sumDecimal((item) => (item.finalTakeHome > 0 ? item.finalTakeHome : 0));
    const totalEmployerCost = sumDecimal((item) => item.totalEmployerCost);

    const totalBonus = sumDecimal((item) => item.bonusAmount || 0);
    const totalOtherDeductions = sumDecimal((item) => item.otherDeductions || 0);
    const totalNegativeClawback = sumDecimal((item) =>
      item.isNegativeTakeHome && item.clawbackAmount ? item.clawbackAmount : 0
    );
    const totalActualBaseSalary = sumDecimal((item) => item.actualBaseSalary);

    const departments: { [dept: string]: number } = {};
    filteredCalculated.forEach((emp) => {
      departments[emp.department] = (departments[emp.department] || 0) + 1;
    });

    return {
      period: summary.period,
      totalEmployees: filteredCalculated.length,
      totalGross,
      totalBaseSalary,
      totalActualBaseSalary,
      totalBonus,
      totalOtherDeductions,
      totalNegativeClawback,
      totalAllowances: sumDecimal((item) => item.totalAllowances || 0),
      totalTaxExemptAllowances: sumDecimal((item) => item.nonTaxableAllowances),
      totalTaxableAllowances: sumDecimal((item) => item.taxableAllowances),
      totalOTAmount,
      totalOTExempt,
      totalNightAllowance: sumDecimal((item) => item.nightAllowanceAmount || 0),
      totalEmployeeInsurance,
      totalEmployerInsurance,
      totalEmployerCost,
      totalPIT,
      totalAdvance,
      totalNet,
      totalFinalTakeHome,
      totalBankPayout,
      departments,
    };
  }, [
    summary,
    filteredCalculated,
    isElevated,
    treeSelectedEmpId,
    treeSelectedDept,
    selectedDept,
    searchTerm,
    hideZeroWorkDays,
    zeroWorkDaysCount,
  ]);

  const totalErrors = validationErrors.filter((e) => e.severity === "error").length;
  const totalWarnings = validationErrors.filter((e) => e.severity === "warning").length;
  const activeSummary = displaySummary || summary;

  // Phiếu lương của chính tài khoản nhân sự đang đăng nhập
  const myPayslip = useMemo(() => {
    if (!user || calculatedList.length === 0) return null;
    if (!isElevated && filteredCalculated.length > 0) return filteredCalculated[0];
    return (
      calculatedList.find(
        (c) =>
          (user.employee_code && c.employeeCode?.toLowerCase() === user.employee_code.toLowerCase()) ||
          (user.username && (c.employeeCode?.toLowerCase() === user.username.toLowerCase() || c.fullName?.toLowerCase() === user.full_name?.toLowerCase())) ||
          (user.full_name && c.fullName?.toLowerCase() === user.full_name.toLowerCase()) ||
          (user.id && c.employeeCode === user.id)
      ) || (filteredCalculated.length > 0 ? filteredCalculated[0] : calculatedList[0])
    );
  }, [user, isElevated, calculatedList, filteredCalculated]);

  const [employeeShowAllBrackets, setEmployeeShowAllBrackets] = useState(false);
  const [employeeAllowanceTab, setEmployeeAllowanceTab] = useState<"exempt" | "taxable" | "ot">("exempt");

  const effectiveTaxRate = useMemo(() => {
    if (!myPayslip || !myPayslip.grossSalary || myPayslip.grossSalary <= 0) return "0.00";
    return new Decimal(myPayslip.pitAmount || 0)
      .dividedBy(myPayslip.grossSalary)
      .times(100)
      .toFixed(2);
  }, [myPayslip]);

  // Phân rã 7 bậc thuế lũy tiến cho phiếu lương cá nhân của nhân viên
  const myPayslipTaxBrackets = useMemo(() => {
    if (!myPayslip || myPayslip.contractType === "PROBATION" || myPayslip.taxCalculationMethod === "FLAT_10") {
      return [];
    }
    const assessableD = new Decimal(Math.max(0, myPayslip.assessableIncome || 0));
    const brackets: { bracket: number; rate: number; taxableInBracket: number; taxAmount: number }[] = [];

    for (let i = 0; i < TAX_RULES.BRACKETS_7.length; i++) {
      const b = TAX_RULES.BRACKETS_7[i];
      const bMinD = new Decimal(b.min);
      const bMaxD = new Decimal(b.max);
      const rateD = new Decimal(b.rate);

      if (assessableD.greaterThan(bMinD)) {
        const taxableInBracketD = Decimal.min(assessableD.minus(bMinD), bMaxD.minus(bMinD));
        const taxAmountD = taxableInBracketD.times(rateD).round();
        brackets.push({
          bracket: b.bracket,
          rate: b.rate,
          taxableInBracket: taxableInBracketD.toNumber(),
          taxAmount: taxAmountD.toNumber(),
        });
      } else {
        brackets.push({
          bracket: b.bracket,
          rate: b.rate,
          taxableInBracket: 0,
          taxAmount: 0,
        });
      }
    }
    return brackets;
  }, [myPayslip]);

    // Nếu chưa đăng nhập, hiển thị thông báo đăng nhập
  if (!authLoading && !user) {
    return (
      <div className="w-full max-w-xl mx-auto py-24 px-4 text-center space-y-4 font-sans">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto shadow-xs">
          <Receipt size={32} weight="bold" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Vui lòng đăng nhập để xem Bảng lương
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed max-w-md mx-auto">
            Hệ thống yêu cầu xác thực tài khoản nhân sự để bảo mật thông tin thu nhập, bảo hiểm và thuế TNCN của bạn.
          </p>
        </div>
        <div className="pt-2 flex items-center justify-center gap-3">
          <Link
            href="/dang-nhap"
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-emerald-600/25"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </div>
    );
  }

  // =========================================================================
  // GIAO DIỆN PHIẾU LƯƠNG CÁ NHÂN DÀNH CHO NHÂN VIÊN (ROLE: EMPLOYEE)
  // Bảo mật tuyệt đối: Ẩn 100% công cụ quản trị, bảng tính hàng loạt, chi phí DN
  // =========================================================================
  if (!isElevated) {
    return (
      <div className={`w-full max-w-7xl 2xl:max-w-[1700px] mx-auto px-3 sm:px-4 md:px-6 py-4 space-y-6 font-sans ${selectedEmployeeForPayslip ? "is-printing-payslip" : ""}`}>
        {/* Header phiếu lương cá nhân chuẩn Desktop ERP */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="p-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-xl shrink-0">
                <FileText size={24} weight="duotone" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1.5">
                    <FileText size={13} weight="bold" />
                    <span>Phiếu lương điện tử chính thức • Kỳ lương: Tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}</span>
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1">
                  Phiếu Lương &amp; Thuế TNCN Cá Nhân
                </h1>
              </div>
            </div>
          </div>

          <div className="print:hidden flex items-center gap-1.5 sm:gap-2 flex-wrap sm:flex-nowrap shrink-0 pb-0.5 sm:pb-0">
            {/* Bộ chọn tháng */}
            <MonthCalendarPicker
              value={selectedMonth}
              onChange={(val) => handleMonthChange(val)}
              label=""
              className="w-38 sm:w-44 shrink-0"
            />

            {/* Tải PDF phiếu lương */}
            <button
              type="button"
              onClick={() => {
                if (myPayslip) {
                  setSelectedEmployeeForPayslip(myPayslip);
                  setTimeout(() => {
                    handlePrintPayslip();
                  }, 200);
                }
              }}
              disabled={!myPayslip}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm shadow-emerald-600/20 disabled:opacity-50 cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
              title="Tải PDF phiếu lương cá nhân"
            >
              <FileDown size={15} weight="bold" />
              <span>Tải PDF Phiếu Lương</span>
            </button>

            {/* Xem quy chế */}
            <button
              type="button"
              onClick={() => setIsPolicyGuideOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0 whitespace-nowrap"
              title="Xem giải thích quy chế tính lương & thuế"
            >
              <BookOpen size={15} weight="bold" />
              <span>Quy chế</span>
            </button>
          </div>
        </div>

        {/* Thông báo lỗi tải dữ liệu (nếu có) */}
        {syncMessage && syncMessage.type === "error" && (
          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-medium">
              <XCircle size={16} className="shrink-0 text-red-600 dark:text-red-400" />
              <span>{syncMessage.text}</span>
            </span>
            <button
              type="button"
              onClick={() => fetchPayrollFromERP(false, false)}
              className="px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] shrink-0 cursor-pointer"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Trạng thái Loading hoặc Empty */}
        {isSyncingERP ? (
          <div className="py-20 text-center space-y-3 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <RefreshCw size={32} className="animate-spin text-emerald-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Đang tải dữ liệu phiếu lương tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}...
            </p>
            <p className="text-xs text-slate-400">
              Đang đồng bộ tự động từ hệ thống Chấm công &amp; Tạm ứng lương
            </p>
          </div>
        ) : !myPayslip ? (
          <div className="py-16 px-4 text-center space-y-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm">
            <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 border border-amber-200 dark:border-amber-800/60 flex items-center justify-center mx-auto">
              <AlertTriangle size={28} weight="duotone" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Chưa có dữ liệu bảng lương tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Bảng lương kỳ này chưa được lập hoặc chưa có dữ liệu chấm công được ghi nhận. Vui lòng liên hệ Phòng Nhân sự / Kế toán nếu cần hỗ trợ.
              </p>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => fetchPayrollFromERP(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                <RefreshCw size={14} />
                <span>Kiểm tra lại dữ liệu</span>
              </button>
            </div>
          </div>
        ) : (
          (() => {
            const actualWorkDays = myPayslip.actualWorkDays !== undefined ? myPayslip.actualWorkDays : 26;
            const standardWorkDays = myPayslip.standardWorkDays || 26;
            const paidLeaveDays = myPayslip.paidLeaveDays || 0;
            const unpaidLeaveDays = myPayslip.unpaidLeaveDays || 0;
            const totalPaidDays = Math.round((actualWorkDays + paidLeaveDays) * 10) / 10;
            const actualWorkHours = myPayslip.actualWorkHours !== undefined ? myPayslip.actualWorkHours : Math.round(actualWorkDays * 8 * 10) / 10;
            const paidLeaveHours = Math.round(paidLeaveDays * 8 * 10) / 10;
            const totalPaidHours = Math.round(totalPaidDays * 8 * 10) / 10;
            const otNormalHours = myPayslip.otNormalHours ?? 0;
            const otWeekendHours = myPayslip.otWeekendHours ?? 0;
            const otHolidayHours = myPayslip.otHolidayHours ?? 0;
            const nightHours = myPayslip.nightHours ?? 0;
            const nightAllowanceAmount = myPayslip.nightAllowanceAmount ?? 0;
            const otNightNormalHours = myPayslip.otNightNormalHours ?? 0;
            const otNightWeekendHours = myPayslip.otNightWeekendHours ?? 0;
            const otNightHolidayHours = myPayslip.otNightHolidayHours ?? 0;
            const totalOTHours =
              myPayslip.totalOTHours ??
              (otNormalHours + otWeekendHours + otHolidayHours + otNightNormalHours + otNightWeekendHours + otNightHolidayHours);
            const totalWorkHours = myPayslip.totalWorkHours ?? Math.round((actualWorkHours + totalOTHours) * 10) / 10;
            const actualBaseSalary = myPayslip.actualBaseSalary ?? myPayslip.baseSalary;
            const isProbation = myPayslip.contractType === 'PROBATION' || myPayslip.taxCalculationMethod === 'FLAT_10';
            const isInsuranceExempt = myPayslip.isInsuranceExemptDueToUnpaidLeave || isProbation;
            const hasBank = Boolean(myPayslip.bankAccountNumber && myPayslip.bankAccountNumber.trim());

            const exemptAllowancesList = myPayslip.allowanceBreakdown?.filter((a) => a.category === "tax_exempt") || [];
            const taxableAllowancesList = myPayslip.allowanceBreakdown?.filter((a) => a.category === "taxable") || [];
            const exemptAllowancesCount = exemptAllowancesList.length > 0 ? exemptAllowancesList.length : (myPayslip.nonTaxableAllowances > 0 ? 1 : 0);
            const taxableAllowancesCount = taxableAllowancesList.length > 0 ? taxableAllowancesList.length : (myPayslip.taxableAllowances > 0 ? 1 : 0);

            const activeTaxBrackets = myPayslipTaxBrackets.filter((tb) => tb.taxableInBracket > 0);
            const maxActiveBracket = activeTaxBrackets.length > 0 ? Math.max(...activeTaxBrackets.map((b) => b.bracket)) : 0;

            const getAllowanceIcon = (name: string) => {
              const lower = name.toLowerCase();
              if (lower.includes("ăn") || lower.includes("trưa") || lower.includes("cơm")) return <ForkKnife size={13} className="text-emerald-500 shrink-0" />;
              if (lower.includes("xăng") || lower.includes("đi lại") || lower.includes("xe")) return <Car size={13} className="text-blue-500 shrink-0" />;
              if (lower.includes("điện thoại") || lower.includes("liên lạc") || lower.includes("phone")) return <PhoneCall size={13} className="text-teal-500 shrink-0" />;
              if (lower.includes("trang phục") || lower.includes("đồng phục")) return <TShirt size={13} className="text-purple-500 shrink-0" />;
              if (lower.includes("nhà ở") || lower.includes("thuê nhà")) return <HouseLine size={13} className="text-indigo-500 shrink-0" />;
              if (lower.includes("chuyên cần")) return <Target size={13} className="text-amber-500 shrink-0" />;
              if (lower.includes("trách nhiệm")) return <Briefcase size={13} className="text-blue-500 shrink-0" />;
              if (lower.includes("thâm niên")) return <Medal size={13} className="text-amber-500 shrink-0" />;
              if (lower.includes("con nhỏ") || lower.includes("con")) return <Baby size={13} className="text-rose-500 shrink-0" />;
              return <Coins size={13} className="text-slate-400 shrink-0" />;
            };

            return (
              <div className="space-y-6">
                {/* 1. TRÊN CÙNG: THÔNG TIN NHÂN SỰ & TÀI KHOẢN THỤ HƯỞNG */}
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xs space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-base shrink-0">
                        <User size={20} weight="bold" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                          {formatFullName(myPayslip.fullName)}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          Mã NV: <strong className="font-mono text-slate-800 dark:text-slate-200">{myPayslip.employeeCode}</strong> • {myPayslip.department}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Chức vụ / Vị trí:</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">{myPayslip.position || "Nhân viên"}</span>
                      </div>
                      <span className="hidden sm:inline text-slate-300 dark:text-slate-700">|</span>
                      <div className="flex items-center gap-1.5">
                        <span className="text-slate-500">Tài khoản nhận lương:</span>
                        {hasBank ? (
                          <span className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Bank size={14} className="text-emerald-600" />
                            <span>{myPayslip.bankName || "Ngân hàng"} - {myPayslip.bankAccountNumber}</span>
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold flex items-center gap-1">
                            <HandCoins size={14} />
                            <span>Chi tiền mặt tại thủ quỹ</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Chú thích định mức áp dụng */}
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    <strong>Định mức áp dụng:</strong> Giảm trừ bản thân 11.000.000 đ/tháng. Giảm trừ người phụ thuộc 4.400.000 đ/tháng. Trần BHXH/BHYT:{" "}
                    {period === "H2_2026" ? "50.600.000 đ (H2/2026)" : "46.800.000 đ (H1/2026)"}.
                  </div>
                </div>

                {/* 2. HÀNG GIỮA: 2 CỘT CÂN ĐỐI (TRÁI: LƯƠNG & HỢP ĐỒNG, PHẢI: PHỤ CẤP & LÀM THÊM GIỜ) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                  {/* CỘT TRÁI (LG: 6 CỘT): THÔNG SỐ HỢP ĐỒNG & LƯƠNG CƠ BẢN */}
                  <div className="lg:col-span-6 h-full flex flex-col">
                    {/* Thẻ 1: Thông số Hợp đồng & Lương Cơ Bản */}
                    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs h-full flex flex-col">
                      {/* Header Card */}
                      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between min-h-[57px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="text-xs font-bold text-slate-900 dark:text-white">
                            Thông số Hợp đồng &amp; Lương Thỏa thuận
                          </span>
                        </div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {formatVND(myPayslip.grossSalary)}
                        </span>
                      </div>

                      {/* Body */}
                      <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
                      {/* Trạng thái Hợp đồng lao động thực tế của nhân sự */}
                      <div>
                        {isProbation ? (
                          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300">
                            <span className="size-2 rounded-full bg-amber-500 shrink-0"></span>
                            <span>Hợp đồng thử việc (Thuế 10%)</span>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                            <span className="size-2 rounded-full bg-emerald-500 shrink-0"></span>
                            <span>Hợp đồng chính thức (Tính thuế lũy tiến)</span>
                          </div>
                        )}
                      </div>

                      {/* Lương Gross thỏa thuận */}
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
                          Lương Gross thỏa thuận (VNĐ):
                        </label>
                        <div className="relative">
                          <div className="w-full h-11 px-3.5 pr-12 text-base font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white flex items-center shadow-2xs">
                            {formatVND(myPayslip.grossSalary)}
                          </div>
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                            đ
                          </span>
                        </div>
                        {/* Quick info chips */}
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-emerald-600 text-white font-bold shadow-2xs">
                            {actualWorkDays}/{standardWorkDays} công chuẩn
                          </span>
                          <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {actualWorkHours}h làm việc
                          </span>
                          {totalOTHours > 0 && (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold">
                              +{totalOTHours}h OT
                            </span>
                          )}
                          {paidLeaveDays > 0 && (
                            <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300">
                              {paidLeaveDays} ngày phép
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Người phụ thuộc (Liên kết trực tiếp Module Người phụ thuộc) & Vùng lương */}
                      <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Người phụ thuộc:
                            </label>
                            {myPayslip.dependentsCount > 0 ? (
                              <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                                -{formatVND(myPayslip.dependentDeduction)}
                              </span>
                            ) : (
                              <span className="text-[10px] font-mono text-slate-400">0 đ</span>
                            )}
                          </div>
                          
                          {/* Thẻ liên kết trực tiếp với Module Người phụ thuộc */}
                          <Link
                            href="/toi-uu-thue?tab=dependents"
                            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs text-slate-800 dark:text-slate-200 hover:bg-indigo-50/60 hover:border-indigo-300 dark:hover:bg-indigo-950/40 transition-all group cursor-pointer"
                            title="Bấm để xem chi tiết danh sách người phụ thuộc đã đăng ký tại module Người phụ thuộc"
                          >
                            <div className="flex items-center gap-1.5 min-w-0">
                              <UsersThree size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                              <span className="font-bold font-mono text-slate-900 dark:text-white">
                                {myPayslip.dependentsCount} người
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5 shrink-0">
                              <span>Hồ sơ</span>
                              <ArrowRight size={11} />
                            </span>
                          </Link>
                          <p className="text-[10px] text-slate-400 mt-1">Giảm 4.4Tr/người/tháng</p>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Vùng lương (Trần BHTN):
                          </label>
                          <div className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs text-slate-800 dark:text-slate-200">
                            <span className="truncate font-medium">Vùng I (5.310.000 đ) — Hà Nội, TP.HCM</span>
                            <MapPin size={14} className="text-slate-400 shrink-0" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-1">Trần: 106.200.000 đ</p>
                        </div>
                      </div>

                      {/* Mức đóng bảo hiểm */}
                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Mức đóng Bảo hiểm bắt buộc:
                        </label>
                        <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                          <div className="flex items-center gap-2">
                            <div className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 flex items-center justify-center shrink-0">
                              <div className="w-1.5 h-1.5 rounded-full bg-emerald-600"></div>
                            </div>
                            <span>
                              {isInsuranceExempt
                                ? "Miễn đóng BH (Nghỉ không lương >= 14 ngày hoặc Hợp đồng thử việc)"
                                : `Đóng theo lương thực tế (tối đa bằng mức trần ${period === "H2_2026" ? "50.6Tr" : "46.8Tr"})`}
                            </span>
                          </div>
                          <div className="pl-5 text-[11px] text-slate-400">
                            Lương căn cứ đóng BH kỳ này:{" "}
                            <strong className="font-mono text-slate-700 dark:text-slate-300">
                              {formatVND(myPayslip.baseSalary)}
                            </strong>
                          </div>
                        </div>
                      </div>
                      </div>
                    </div>
                  </div>

                  {/* CỘT PHẢI (LG: 6 CỘT): PHỤ CẤP & LÀM THÊM GIỜ (3 NHÓM THEO LUẬT) */}
                  <div className="lg:col-span-6 h-full flex flex-col">
                    {/* Thẻ 2: Phụ cấp & Làm thêm giờ (3 Nhóm theo Luật) */}
                    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs h-full flex flex-col">
                      {/* Header Card */}
                      <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between min-h-[57px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <Briefcase size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                Phụ cấp &amp; Làm thêm giờ (3 Nhóm)
                              </span>
                              {((myPayslip.totalAllowances || 0) + (myPayslip.totalOTAmount || 0) + nightAllowanceAmount) > 0 && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  +{formatVND((myPayslip.totalAllowances || 0) + (myPayslip.totalOTAmount || 0) + nightAllowanceAmount)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* 3 Sub-tabs */}
                      <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-[11px] font-semibold">
                          <button
                            type="button"
                            onClick={() => setEmployeeAllowanceTab("exempt")}
                            className={`py-1.5 px-1 rounded-lg transition-all text-center truncate cursor-pointer ${
                              employeeAllowanceTab === "exempt"
                                ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            1. Miễn thuế ({exemptAllowancesCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => setEmployeeAllowanceTab("taxable")}
                            className={`py-1.5 px-1 rounded-lg transition-all text-center truncate cursor-pointer ${
                              employeeAllowanceTab === "taxable"
                                ? "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-bold"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            2. Chịu thuế ({taxableAllowancesCount})
                          </button>

                          <button
                            type="button"
                            onClick={() => setEmployeeAllowanceTab("ot")}
                            className={`py-1.5 px-1 rounded-lg transition-all text-center truncate cursor-pointer ${
                              employeeAllowanceTab === "ot"
                                ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs font-bold"
                                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                            }`}
                          >
                            3. Làm thêm ({totalOTHours}h)
                          </button>
                        </div>

                        {/* Tab 1: Miễn thuế */}
                        {employeeAllowanceTab === "exempt" && (
                          <div className="space-y-2.5 pt-1">
                            <div className="p-2.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-1.5">
                              <Info size={14} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                              <span>
                                Các khoản phụ cấp này <strong>không phải đóng BHXH</strong> và được <strong>miễn thuế TNCN</strong> theo định mức quy định.
                              </span>
                            </div>

                            <div className="space-y-2 text-xs divide-y divide-slate-100 dark:divide-slate-800">
                              {exemptAllowancesList.length > 0 ? (
                                exemptAllowancesList.map((alw) => (
                                  <div key={alw.code} className="pt-2 flex items-center justify-between gap-2">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 min-w-0">
                                      {getAllowanceIcon(alw.name)}
                                      <span className="truncate">{alw.name} ({alw.code})</span>
                                    </span>
                                    <div className="text-right shrink-0">
                                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                                        {formatVND(alw.taxExemptAmount)}
                                      </span>
                                      {alw.note && (
                                        <span className="text-[10px] text-slate-400 block truncate max-w-[180px]">{alw.note}</span>
                                      )}
                                    </div>
                                  </div>
                                ))
                              ) : (
                                <div className="pt-2 flex items-center justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">Tổng phụ cấp miễn thuế TNCN trong kỳ</span>
                                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                                    {formatVND(myPayslip.nonTaxableAllowances)}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Tab 2: Chịu thuế */}
                        {employeeAllowanceTab === "taxable" && (
                          <div className="space-y-2.5 pt-1">
                            <div className="p-2.5 rounded-xl bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-900/40 text-[11px] text-purple-800 dark:text-purple-300 flex items-start gap-1.5">
                              <Info size={14} className="shrink-0 mt-0.5 text-purple-600 dark:text-purple-400" />
                              <span>
                                Các khoản phụ cấp hiệu suất, trách nhiệm tính vào thu nhập chịu thuế TNCN khi quyết toán.
                              </span>
                            </div>

                            <div className="space-y-2 text-xs divide-y divide-slate-100 dark:divide-slate-800">
                              {taxableAllowancesList.length > 0 ? (
                                taxableAllowancesList.map((a, i) => (
                                  <div key={i} className="pt-2 flex items-center justify-between">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                      {getAllowanceIcon(a.name)}
                                      <span>{a.name}</span>
                                    </span>
                                    <span className="font-mono font-bold text-purple-600 dark:text-purple-400">
                                      {formatVND(a.totalAmount)}
                                    </span>
                                  </div>
                                ))
                              ) : (
                                <div className="pt-2 flex items-center justify-between">
                                  <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                    <Briefcase size={13} className="text-purple-600" />
                                    <span>Phụ cấp chức vụ / Trách nhiệm / Chuyên cần</span>
                                  </span>
                                  <span className="font-mono font-bold text-purple-600 dark:text-purple-400">
                                    {formatVND(myPayslip.taxableAllowances)}
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Tab 3: Làm thêm giờ OT */}
                        {employeeAllowanceTab === "ot" && (
                          <div className="space-y-2.5 pt-1">
                            <div className="p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-[11px] text-blue-800 dark:text-blue-300 flex items-start gap-1.5">
                              <Info size={14} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                              <span>
                                Tiền làm thêm giờ (OT 150%-390%) &amp; phụ cấp đêm (+30%) theo BLLĐ 2019. Phần chênh phụ trội được <strong>MIỄN THUẾ TNCN 100%</strong>.
                              </span>
                            </div>

                            {nightHours > 0 && (
                              <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200/70 dark:border-purple-800/50 text-[11px]">
                                <span className="text-purple-800 dark:text-purple-300 font-medium">Làm đêm 22h-06h (+30%):</span>
                                <span className="font-mono font-bold text-purple-900 dark:text-purple-200">
                                  {nightHours}h • +{formatVND(nightAllowanceAmount)}
                                </span>
                              </div>
                            )}

                            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                              <div>
                                <span className="text-slate-500 block text-[10px]">Ngày thường (150%):</span>
                                <strong className="font-mono text-slate-900 dark:text-white">{otNormalHours}h</strong>
                                {myPayslip.otNormalAmount > 0 && (
                                  <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otNormalAmount)}</div>
                                )}
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">Ngày nghỉ (200%):</span>
                                <strong className="font-mono text-slate-900 dark:text-white">{otWeekendHours}h</strong>
                                {myPayslip.otWeekendAmount > 0 && (
                                  <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otWeekendAmount)}</div>
                                )}
                              </div>
                              <div>
                                <span className="text-slate-500 block text-[10px]">Ngày lễ (300%):</span>
                                <strong className="font-mono text-slate-900 dark:text-white">{otHolidayHours}h</strong>
                                {myPayslip.otHolidayAmount > 0 && (
                                  <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otHolidayAmount)}</div>
                                )}
                              </div>
                              {otNightNormalHours > 0 && (
                                <div>
                                  <span className="text-slate-500 block text-[10px]">OT Đêm (210%):</span>
                                  <strong className="font-mono text-slate-900 dark:text-white">{otNightNormalHours}h</strong>
                                  {(myPayslip.otNightNormalAmount || 0) > 0 && (
                                    <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otNightNormalAmount || 0)}</div>
                                  )}
                                </div>
                              )}
                              {otNightWeekendHours > 0 && (
                                <div>
                                  <span className="text-slate-500 block text-[10px]">OT Đêm nghỉ (270%):</span>
                                  <strong className="font-mono text-slate-900 dark:text-white">{otNightWeekendHours}h</strong>
                                  {(myPayslip.otNightWeekendAmount || 0) > 0 && (
                                    <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otNightWeekendAmount || 0)}</div>
                                  )}
                                </div>
                              )}
                              {otNightHolidayHours > 0 && (
                                <div>
                                  <span className="text-slate-500 block text-[10px]">OT Đêm lễ (390%):</span>
                                  <strong className="font-mono text-slate-900 dark:text-white">{otNightHolidayHours}h</strong>
                                  {(myPayslip.otNightHolidayAmount || 0) > 0 && (
                                    <div className="font-mono text-[10px] text-blue-600">{formatVND(myPayslip.otNightHolidayAmount || 0)}</div>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="space-y-1 text-xs pt-1">
                              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                <span>• Phần trả theo giờ chuẩn (chịu thuế):</span>
                                <span className="font-mono">{formatVND(myPayslip.otTaxableAmount)}</span>
                              </div>
                              <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                                <span>• Phần phụ trội OT &amp; Làm đêm (MIỄN THUẾ):</span>
                                <span className="font-mono">
                                  +{formatVND(new Decimal(myPayslip.otExemptAmount || 0).plus(nightAllowanceAmount).round().toNumber())}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. DƯỚI CÙNG: TOÀN BỘ KẾT QUẢ QUY ĐỔI & DIỄN GIẢI CHI TIẾT */}
                <div className="space-y-5">
                  {/* Thẻ 1: Thẻ Đen Kết Quả Tổng Quan (Dark Result Card) */}
                  <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white rounded-2xl shadow-xl border border-slate-800">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                        <div>
                          <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-400 block mb-1">
                            Kết quả quy đổi Gross ➔ Net
                          </span>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white tabular-nums">
                              {myPayslip.isNegativeTakeHome
                                ? `Lương Thực Nhận: 0 đ (Nợ tạm ứng ${formatVND(myPayslip.clawbackAmount ?? Math.abs(myPayslip.finalTakeHome))})`
                                : hasBank
                                ? `Thực Lĩnh Chuyển Khoản: ${formatVND(myPayslip.finalTakeHome)}`
                                : `Thực Lĩnh Chi Tiền Mặt: ${formatVND(myPayslip.finalTakeHome)}`}
                            </h3>
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-xs">
                              <Percent size={14} weight="bold" className="text-purple-400" />
                              <span>Thuế suất thực tế:</span>
                              <strong className="font-mono text-white text-sm">{effectiveTaxRate}%</strong>
                            </span>
                          </div>
                        </div>

                        <div className="text-left sm:text-right flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                            Lương Gross
                          </span>
                          <span className="text-lg font-mono font-bold text-slate-100">
                            {formatVND(myPayslip.grossSalary)}
                          </span>
                          <span className="text-[10px] text-slate-400 block font-mono">
                            (CB: {formatVND(actualBaseSalary)}
                            {myPayslip.totalAllowances > 0 ? ` + PC: ${formatVND(myPayslip.totalAllowances)}` : ""}
                            {myPayslip.totalOTAmount > 0 ? ` + OT: ${formatVND(myPayslip.totalOTAmount)}` : ""})
                          </span>
                        </div>
                      </div>

                      {/* 4 Chỉ số cốt lõi */}
                      <div className="grid grid-cols-1 min-[340px]:grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3 pt-4">
                        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[10px] text-slate-400 block">Bảo hiểm NLĐ (10.5%)</span>
                          <span className="text-xs sm:text-sm font-mono font-bold text-amber-400 mt-0.5 block">
                            {isInsuranceExempt ? "0 đ" : formatDeductionVND(myPayslip.totalInsuranceEmployee)}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[10px] text-slate-400 block">Thuế TNCN</span>
                          <span className="text-xs sm:text-sm font-mono font-bold text-rose-400 mt-0.5 block">
                            {formatDeductionVND(myPayslip.pitAmount)}
                          </span>
                        </div>

                        <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                          <span className="text-[10px] text-slate-400 block">Giảm trừ gia cảnh</span>
                          <span className="text-xs sm:text-sm font-mono font-bold text-emerald-400 mt-0.5 block">
                            {formatVND(myPayslip.personalDeduction + myPayslip.dependentDeduction)}
                          </span>
                        </div>

                        <div
                          className="p-2.5 rounded-xl bg-white/5 border border-white/10"
                          title="Tổng chi phí doanh nghiệp = Lương Gross + 21.5% Bảo hiểm NSDLĐ đóng"
                        >
                          <span className="text-[10px] text-slate-400 block">Doanh nghiệp trả</span>
                          <span className="text-xs sm:text-sm font-mono font-bold text-blue-400 mt-0.5 block">
                            {formatVND(myPayslip.totalEmployerCost ?? ((myPayslip.grossSalary || 0) + (myPayslip.totalInsuranceEmployer || 0)))}
                          </span>
                          <span className="text-[9px] text-slate-400 font-mono block mt-0.5">
                            (Gross + 21.5% BH DN)
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Thẻ 2: Bảng Diễn Giải Chi Tiết Khấu Trừ & Nghĩa Vụ Thuế (10 Mục chuẩn như ảnh) */}
                    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Receipt size={16} weight="duotone" className="text-emerald-600" />
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                            Chi tiết Khấu trừ &amp; Nghĩa vụ Thuế
                          </h4>
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                          {isProbation ? "Khấu trừ 10% tại nguồn" : "Biểu lũy tiến từng phần"}
                        </span>
                      </div>

                      <div className="p-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {/* 1. Lương cơ bản theo thỏa thuận */}
                        <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white">
                          <span>1. Lương cơ bản theo thỏa thuận</span>
                          <span className="font-mono text-sm">{formatVND(actualBaseSalary)}</span>
                        </div>

                        {/* 2. Phụ cấp & Hỗ trợ (3 Nhóm theo Luật) */}
                        <div className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                            <span>2. Phụ cấp &amp; Hỗ trợ (3 Nhóm theo Luật)</span>
                            {myPayslip.totalAllowances > 0 ? (
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                                +{formatVND(myPayslip.totalAllowances)}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-400 dark:text-slate-500 font-medium">0 đ</span>
                            )}
                          </div>
                          {myPayslip.totalAllowances > 0 && (
                            <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                              {myPayslip.nonTaxableAllowances > 0 && (
                                <div className="flex justify-between items-center">
                                  <span>• Nhóm 1 (Được miễn thuế TNCN):</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                                    +{formatVND(myPayslip.nonTaxableAllowances)}
                                  </span>
                                </div>
                              )}
                              {myPayslip.taxableAllowances > 0 && (
                                <div className="flex justify-between items-center">
                                  <span>• Nhóm 2 (Chịu thuế TNCN):</span>
                                  <span className="font-mono text-purple-600 dark:text-purple-400 font-medium">
                                    +{formatVND(myPayslip.taxableAllowances)}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 3. Tiền làm thêm giờ OT */}
                        <div className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                            <span>
                              3. Tiền làm thêm giờ {totalOTHours > 0 ? `(OT - ${totalOTHours}h)` : "(OT - 0h)"}
                            </span>
                            {myPayslip.totalOTAmount > 0 ? (
                              <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">
                                +{formatVND(myPayslip.totalOTAmount)}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-400 dark:text-slate-500 font-medium">0 đ</span>
                            )}
                          </div>
                          {myPayslip.totalOTAmount > 0 && (
                            <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                              <div className="flex justify-between items-center">
                                <span>• Phần trả bằng giờ bình thường (chịu thuế):</span>
                                <span className="font-mono">{formatVND(myPayslip.otTaxableAmount)}</span>
                              </div>
                              <div className="flex justify-between items-center">
                                <span>• Phần trả cao hơn quy định (MIỄN THUẾ TT 111):</span>
                                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                                  +{formatVND(myPayslip.otExemptAmount)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 4. Tổng thu nhập Gross */}
                        <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 px-2 rounded-lg my-1">
                          <span>4. Tổng thu nhập Gross (1 + 2 + 3)</span>
                          <span className="font-mono text-sm">{formatVND(myPayslip.grossSalary)}</span>
                        </div>

                        {/* 5. Các khoản thu nhập được miễn thuế */}
                        <div className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                            <span>5. Các khoản thu nhập được miễn thuế</span>
                            {((myPayslip.nonTaxableAllowances || 0) + (myPayslip.otExemptAmount || 0)) > 0 ? (
                              <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                                -{formatVND((myPayslip.nonTaxableAllowances || 0) + (myPayslip.otExemptAmount || 0))}
                              </span>
                            ) : (
                              <span className="font-mono text-slate-400 dark:text-slate-500 font-medium">0 đ</span>
                            )}
                          </div>
                          {((myPayslip.nonTaxableAllowances || 0) + (myPayslip.otExemptAmount || 0)) > 0 && (
                            <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                              {myPayslip.nonTaxableAllowances > 0 && (
                                <div className="flex justify-between items-center">
                                  <span>• Phụ cấp được miễn thuế (Ăn trưa, trang phục...):</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                                    -{formatVND(myPayslip.nonTaxableAllowances)}
                                  </span>
                                </div>
                              )}
                              {myPayslip.otExemptAmount > 0 && (
                                <div className="flex justify-between items-center">
                                  <span>• Tiền làm thêm giờ (OT) trả cao hơn quy định (TT 111):</span>
                                  <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">
                                    -{formatVND(myPayslip.otExemptAmount)}
                                  </span>
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* 6. Thu nhập chịu thuế (TNCT) */}
                        <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 px-2 rounded-lg my-1">
                          <span>6. Thu nhập chịu thuế (TNCT = Gross - Miễn thuế)</span>
                          <span className="font-mono text-sm text-slate-900 dark:text-white">
                            {formatVND(myPayslip.taxableIncome)}
                          </span>
                        </div>

                        {/* 7. Bảo hiểm bắt buộc phần Người lao động (10.5%) */}
                        <div className="py-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 font-semibold">
                            <span>7. Bảo hiểm bắt buộc phần Người lao động (10.5%)</span>
                            <span className="font-mono text-amber-600 dark:text-amber-400">
                              {isInsuranceExempt ? "0 đ (Miễn đóng BH)" : formatDeductionVND(myPayslip.totalInsuranceEmployee)}
                            </span>
                          </div>
                          {!isInsuranceExempt && (
                            <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                              <div className="flex justify-between">
                                <span>• Lương căn cứ đóng BH:</span>
                                <span className="font-mono font-medium">
                                  {formatVND(myPayslip.baseSalary)}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>• BHXH (8.0%):</span>
                                <span className="font-mono">{formatVND(myPayslip.bhxhEmployee)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>• BHYT (1.5%):</span>
                                <span className="font-mono">{formatVND(myPayslip.bhytEmployee)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>• BHTN (1.0%):</span>
                                <span className="font-mono">{formatVND(myPayslip.bhtnEmployee)}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 8. Giảm trừ gia cảnh */}
                        <div className="py-2.5 space-y-1 text-slate-600 dark:text-slate-400">
                          <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                            <span>8. Giảm trừ gia cảnh</span>
                            <span className="font-mono text-emerald-600 dark:text-emerald-400">
                              {isProbation ? "0 đ" : formatDeductionVND(myPayslip.personalDeduction + myPayslip.dependentDeduction)}
                            </span>
                          </div>
                          {!isProbation && (
                            <div className="pl-4 space-y-1 text-[11px] text-slate-500">
                              <div className="flex justify-between">
                                <span>• Giảm trừ bản thân người nộp thuế:</span>
                                <span className="font-mono">{formatVND(myPayslip.personalDeduction)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>• Giảm trừ người phụ thuộc ({myPayslip.dependentsCount} người x 4.4Tr):</span>
                                <span className="font-mono">{formatVND(myPayslip.dependentDeduction)}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* 9. Thu nhập tính thuế (TNTT) */}
                        <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 px-2 rounded-lg my-1">
                          <span>9. Thu nhập tính thuế (TNTT = TNCT - BH - Giảm trừ)</span>
                          <span className="font-mono text-purple-600 dark:text-purple-400 text-sm">
                            {formatVND(myPayslip.assessableIncome)}
                          </span>
                        </div>

                        {/* 10. Thuế thu nhập cá nhân (TNCN) & Bậc thuế */}
                        <div className="py-2.5 space-y-2.5">
                          <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                            <span>
                              10. Thuế thu nhập cá nhân (TNCN)
                              {isProbation && <span className="text-[10px] text-amber-600 ml-1.5 font-normal">(10% tại nguồn)</span>}
                            </span>
                            <span className="font-mono text-rose-600 dark:text-rose-400 text-sm">
                              {formatDeductionVND(myPayslip.pitAmount)}
                            </span>
                          </div>

                          {/* THƯỚC ĐO TIẾN TRÌNH BẬC THUẾ LŨY TIẾN (7 SEGMENTS FINTECH PROGRESS GAUGE) */}
                          {!isProbation && (
                            <div className="p-3 bg-purple-50/70 dark:bg-purple-950/30 rounded-xl border border-purple-200/80 dark:border-purple-900/60 space-y-2.5">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1.5 font-bold text-purple-900 dark:text-purple-200">
                                  <Scales size={16} weight="bold" className="text-purple-600 dark:text-purple-400" />
                                  <span>Tiến trình bậc thuế:</span>
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-mono font-bold shadow-2xs">
                                    {maxActiveBracket > 0
                                      ? `Đang chạm Bậc ${maxActiveBracket} (Thuế suất biên ${Math.round(TAX_RULES.BRACKETS_7[maxActiveBracket - 1].rate * 100)}%)`
                                      : "Miễn thuế TNCN (0%)"}
                                  </span>
                                </div>
                                <span className="text-[11px] text-purple-700 dark:text-purple-300 font-medium hidden sm:inline">
                                  Thuế suất thực tế: <strong className="font-mono font-bold">{effectiveTaxRate}%</strong>
                                </span>
                              </div>

                              {/* Thanh tiến trình 7 đoạn (7-Segment Track) */}
                              <div className="grid grid-cols-7 gap-1 h-2.5 rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 p-0.5">
                                {TAX_RULES.BRACKETS_7.map((b) => {
                                  const inB = myPayslipTaxBrackets.find((tb) => tb.bracket === b.bracket);
                                  const tAmt = inB ? inB.taxableInBracket : 0;
                                  const span = b.max === Infinity ? 50_000_000 : (b.max - b.min);
                                  const pct = Math.min(100, Math.round((tAmt / span) * 100));
                                  const isFull = pct >= 100;

                                  return (
                                    <div
                                      key={b.bracket}
                                      className="h-full rounded-sm overflow-hidden bg-slate-100 dark:bg-slate-750 relative"
                                      title={`Bậc ${b.bracket} (${Math.round(b.rate * 100)}%): ${pct}%`}
                                    >
                                      {pct > 0 && (
                                        <div
                                          style={{ width: `${pct}%` }}
                                          className={`h-full transition-all duration-500 ${
                                            isFull
                                              ? "bg-purple-600 dark:bg-purple-500"
                                              : "bg-gradient-to-r from-purple-500 to-amber-500"
                                          }`}
                                        />
                                      )}
                                    </div>
                                  );
                                })}
                              </div>

                              {/* Chú thích 7 bậc */}
                              <div className="grid grid-cols-7 text-[10px] text-center font-mono text-slate-500 dark:text-slate-400">
                                {TAX_RULES.BRACKETS_7.map((b) => {
                                  const isReached = b.bracket <= maxActiveBracket && maxActiveBracket > 0;
                                  const isCurrent = b.bracket === maxActiveBracket;
                                  return (
                                    <div key={b.bracket} className="flex flex-col items-center">
                                      <span className={`font-semibold ${isCurrent ? "text-purple-700 dark:text-purple-300 font-bold" : isReached ? "text-purple-600/80 dark:text-purple-400/80" : ""}`}>
                                        B{b.bracket}
                                      </span>
                                      <span className={`text-[9px] ${isCurrent ? "text-purple-700 dark:text-purple-300 font-bold" : "text-slate-400"}`}>
                                        {Math.round(b.rate * 100)}%
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* BẢNG CHI TIẾT TỪNG BẬC THUẾ (HIỂN THỊ THÔNG MINH) */}
                          {!isProbation && (
                            <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
                              <table className="w-full text-left text-[11px] border-collapse bg-white dark:bg-slate-900">
                                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                                  <tr>
                                    <th className="px-2.5 py-1.5">Bậc thuế</th>
                                    <th className="px-2.5 py-1.5">Thu nhập tính thuế</th>
                                    <th className="px-2.5 py-1.5 text-center">Thuế suất</th>
                                    <th className="px-2.5 py-1.5 text-right">Tiền thuế</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                  {TAX_RULES.BRACKETS_7.filter(
                                    (b) => employeeShowAllBrackets || b.bracket <= Math.max(1, maxActiveBracket)
                                  ).map((b) => {
                                    const inBracket = myPayslipTaxBrackets.find((tb) => tb.bracket === b.bracket);
                                    const taxableAmt = inBracket ? inBracket.taxableInBracket : 0;
                                    const taxAmt = inBracket ? inBracket.taxAmount : 0;
                                    const isActive = taxableAmt > 0;
                                    const span = b.max === Infinity ? 50_000_000 : (b.max - b.min);
                                    const pct = Math.min(100, Math.round((taxableAmt / span) * 100));

                                    return (
                                      <tr
                                        key={b.bracket}
                                        className={`transition-colors ${
                                          isActive
                                            ? "bg-purple-50/50 dark:bg-purple-950/20 font-medium text-slate-900 dark:text-slate-100"
                                            : "text-slate-400 dark:text-slate-500"
                                        }`}
                                      >
                                        <td className="px-2.5 py-1.5">
                                          <div className="flex items-center gap-1.5">
                                            <span>Bậc {b.bracket} ({b.description})</span>
                                            {isActive && (
                                              <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                                                pct >= 100
                                                  ? "bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
                                                  : "bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"
                                              }`}>
                                                {pct >= 100 ? "Đầy 100%" : `Đạt ${pct}%`}
                                              </span>
                                            )}
                                          </div>
                                        </td>
                                        <td className="px-2.5 py-1.5 font-mono">
                                          {taxableAmt > 0 ? (
                                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                                              {formatVND(taxableAmt)}
                                            </span>
                                          ) : (
                                            "0 đ"
                                          )}
                                        </td>
                                        <td className="px-2.5 py-1.5 text-center font-bold">
                                          {Math.round(b.rate * 100)}%
                                        </td>
                                        <td className="px-2.5 py-1.5 text-right font-mono font-bold">
                                          {taxAmt > 0 ? (
                                            <span className="text-rose-600 dark:text-rose-400">
                                              {formatVND(taxAmt)}
                                            </span>
                                          ) : (
                                            "0 đ"
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}

                                  {/* Dòng tóm tắt các bậc chưa phát sinh */}
                                  {!employeeShowAllBrackets && maxActiveBracket < 7 && (
                                    <tr className="bg-slate-50/70 dark:bg-slate-850/50 text-slate-500 dark:text-slate-400">
                                      <td colSpan={4} className="px-2.5 py-2">
                                        <div className="flex items-center justify-between gap-2 text-[11px]">
                                          <div className="flex items-center gap-1.5">
                                            <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0"></span>
                                            <span>
                                              {maxActiveBracket === 0 ? (
                                                "Toàn bộ 7 bậc thuế: Chưa phát sinh nghĩa vụ nộp thuế (0 đ)"
                                              ) : (
                                                <>
                                                  <strong>Bậc {maxActiveBracket + 1} → Bậc 7 ({Math.round(TAX_RULES.BRACKETS_7[maxActiveBracket].rate * 100)}% – 35%):</strong> Chưa chạm ngưỡng (0 đ)
                                                </>
                                              )}
                                            </span>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => setEmployeeShowAllBrackets(true)}
                                            className="inline-flex items-center gap-0.5 text-[10px] text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                                          >
                                            <span>Hiện {maxActiveBracket === 0 ? "7 bậc" : `${7 - maxActiveBracket} bậc còn lại`}</span>
                                            <ChevronDown className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  )}

                                  {employeeShowAllBrackets && maxActiveBracket < 7 && (
                                    <tr className="bg-slate-50/50 dark:bg-slate-850/30 text-slate-500">
                                      <td colSpan={4} className="px-2.5 py-1 text-center">
                                        <button
                                          type="button"
                                          onClick={() => setEmployeeShowAllBrackets(false)}
                                          className="inline-flex items-center gap-0.5 text-[10px] text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold underline underline-offset-2 cursor-pointer"
                                        >
                                          <span>Thu gọn các bậc 0 đ</span>
                                          <ChevronUp className="w-3 h-3" />
                                        </button>
                                      </td>
                                    </tr>
                                  )}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>

                        {/* 11. Khấu trừ tạm ứng lương (EWA) nếu có */}
                        {(myPayslip.advanceAmount || 0) > 0 && (
                          <div className="py-2 flex items-center justify-between text-rose-600 dark:text-rose-400 font-semibold">
                            <span>11. Khấu trừ tạm ứng lương trong kỳ (EWA)</span>
                            <span className="font-mono">{formatDeductionVND(myPayslip.advanceAmount)}</span>
                          </div>
                        )}

                        {/* 12. Khấu trừ khác nếu có */}
                        {(myPayslip.otherDeductions || 0) > 0 && (
                          <div className="py-2 flex items-center justify-between text-rose-600 dark:text-rose-400">
                            <span>12. Các khoản khấu trừ khác (Kỷ luật, bồi hoàn)</span>
                            <span className="font-mono">{formatDeductionVND(myPayslip.otherDeductions || 0)}</span>
                          </div>
                        )}

                        {/* Dòng Tổng kết thực lĩnh (Closing Ledger Balance) chuẩn mực kế toán */}
                        <div className="py-2.5 px-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/80 flex items-center justify-between text-xs font-bold text-slate-900 dark:text-white mt-2 shadow-2xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-extrabold text-emerald-800 dark:text-emerald-300">
                              {(myPayslip.advanceAmount || 0) > 0
                                ? (hasBank ? "Lương Thực Lĩnh Chuyển Khoản (Sau tạm ứng):" : "Thực Lĩnh Chi Tiền Mặt (Sau tạm ứng):")
                                : (hasBank ? "Lương Thực Nhận Chuyển Khoản (NET):" : "Thực Lĩnh Chi Tiền Mặt:")}
                            </span>
                          </div>
                          <span className="font-mono text-base font-black text-emerald-700 dark:text-emerald-300">
                            {formatVND(myPayslip.finalTakeHome)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Cảnh báo nợ lương nếu có hoặc thông tin tài khoản thụ hưởng */}
                    {(myPayslip.isNegativeTakeHome || hasBank) && (
                      <div className="space-y-2">
                        {myPayslip.isNegativeTakeHome && (
                          <div className="p-4 bg-rose-600 text-white rounded-2xl flex flex-col gap-2 shadow-lg border border-rose-500">
                            <div className="flex justify-between items-center">
                              <div>
                                <span className="text-xs font-bold uppercase tracking-wider block">NỢ LƯƠNG KỲ SAU (CLAWBACK)</span>
                                <span className="text-[11px] opacity-90">Tạm ứng vượt quá mức lương thực nhận</span>
                              </div>
                              <span className="text-2xl font-extrabold tabular-nums tracking-tight font-mono">
                                {formatVND(myPayslip.finalTakeHome)}
                              </span>
                            </div>
                            <div className="p-2.5 bg-rose-700/60 rounded-xl text-[11px] leading-relaxed border border-rose-400/40">
                              <strong>Thông báo thu hồi:</strong> Bạn đã tạm ứng {formatVND(myPayslip.advanceAmount)} trong kỳ, vượt quá mức Net thực nhận ({formatVND(myPayslip.netSalary)}). Số dư nợ <strong>{formatVND(myPayslip.clawbackAmount ?? Math.abs(myPayslip.finalTakeHome))}</strong> sẽ được tự động cấn trừ vào kỳ lương tháng tiếp theo. Lệnh chuyển khoản kỳ này là <strong>0 đ</strong>.
                            </div>
                          </div>
                        )}

                        {/* Tài khoản thụ hưởng */}
                        {hasBank && !myPayslip.isNegativeTakeHome && (
                          <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900 rounded-xl text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between border border-slate-200 dark:border-slate-800 shadow-xs">
                            <span className="flex items-center gap-1.5 font-medium">
                              <Bank size={15} className="text-emerald-600 dark:text-emerald-400" />
                              <span>Tài khoản thụ hưởng chuyển khoản: <strong>{myPayslip.bankName || "Ngân hàng"}</strong></span>
                            </span>
                            <span className="font-mono font-bold text-slate-900 dark:text-white">
                              {myPayslip.bankAccountNumber}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Quick action links cho nhân viên */}
                    <div className="print:hidden grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Link
                        href="/cham-cong"
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all shadow-xs group flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <Clock size={20} />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                              Bảng Chấm Công Cá Nhân
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Kiểm tra giờ vào/ra, làm thêm giờ và xác nhận công tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}
                            </p>
                          </div>
                        </div>
                        <ArrowRight size={18} className="text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
                      </Link>

                      <Link
                        href="/tam-ung-luong"
                        className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all shadow-xs group flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                            <HandCoins size={20} />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                              Tạm Ứng Lương Linh Hoạt (EWA)
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Gửi yêu cầu ứng lương sớm an toàn dựa trên ngày công đã tích lũy
                            </p>
                          </div>
                        </div>
                        <ArrowRight size={18} className="text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
                      </Link>
                    </div>
                  </div>
                </div>
            );
          })()
        )}

        {/* Modal Hướng dẫn quy chế tính lương & thuế */}
        {isPolicyGuideOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <BookOpen size={22} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                      Hướng Dẫn Quy Chế Tính Lương &amp; Thuế TNCN
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Quy chuẩn pháp lý bóc tách OT, trích nộp bảo hiểm, khấu trừ tạm ứng và quyết toán thuế
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsPolicyGuideOpen(false)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  title="Đóng cửa sổ"
                >
                  <X size={18} weight="bold" />
                </button>
              </div>

              <div className="space-y-3.5 text-xs">
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      <Clock size={16} className="text-emerald-600 dark:text-emerald-400" />
                      <span>Làm thêm giờ (OT), Làm đêm &amp; Phần phụ trội miễn thuế TNCN</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      Điều 98 BLLĐ 2019 &amp; Điểm i TT 111/2013
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                    <p>
                      • <strong>Tỷ lệ trả lương (Điều 98 Bộ luật Lao động 2019):</strong> Làm thêm ngày thường tối thiểu <strong>150%</strong>, Ngày nghỉ tuần tối thiểu <strong>200%</strong>, Ngày lễ/Tết tối thiểu <strong>300%</strong>. Nếu làm việc vào ban đêm (22h - 6h) được trả thêm ít nhất <strong>30%</strong>; làm thêm giờ ban đêm được hưởng thêm ít nhất <strong>20%</strong> lương ban ngày (tổng mức nhận từ <strong>210%</strong>, <strong>270%</strong> đến <strong>390%</strong>).
                    </p>
                    <p>
                      • <strong>Bóc tách miễn thuế TNCN (Điểm i Khoản 1 Điều 3 TT 111/2013/TT-BTC):</strong> Chỉ phần tiền lương trả theo giờ làm việc bình thường (<strong>100%</strong>) tính vào thu nhập chịu thuế; toàn bộ <strong>phần tiền phụ trội trả cao hơn</strong> (50%, 100%, 200%, hoặc phụ trội làm đêm) được <strong>miễn 100% thuế TNCN</strong>.
                    </p>
                    <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-[10.5px]">
                      <strong>Điều kiện quyết toán thuế hợp lệ:</strong> Doanh nghiệp bắt buộc phải có <strong>phiếu đăng ký/phê duyệt làm thêm giờ</strong> và <strong>bảng theo dõi chấm công bóc tách số giờ OT riêng</strong> kèm quy định cụ thể trong HĐLĐ/Thỏa ước LĐTT. Nếu không có chứng từ theo dõi riêng, khi thanh tra quyết toán cơ quan thuế sẽ xuất toán và truy thu thuế TNCN trên toàn bộ số tiền OT.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      <ShieldCheck size={16} className="text-amber-600 dark:text-amber-400" />
                      <span>Trích nộp Bảo hiểm bắt buộc (BHXH, BHYT, BHTN)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                      QĐ 595 &amp; Luật BHXH &amp; Điểm a TT 111/2013
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                    <p>
                      • <strong>Tỷ lệ trích đóng NLĐ (10.5%):</strong> BHXH <strong>8%</strong>, BHYT <strong>1.5%</strong>, BHTN <strong>1%</strong>. Toàn bộ khoản trích 10.5% này được <strong>trừ khỏi thu nhập trước khi tính thuế TNCN</strong> (theo Điểm a Khoản 1 Điều 9 Thông tư 111/2013/TT-BTC).
                    </p>
                    <p>
                      • <strong>Mức trần đóng bảo hiểm (Capping Salary):</strong>
                      <br />
                      - <em>BHXH &amp; BHYT:</em> Khống chế tối đa bằng <strong>20 lần mức lương cơ sở</strong> (Hiện hành trần là <strong>46.800.000 đ/tháng</strong> với mức lương cơ sở 2.340.000đ; sang kỳ H2/2026 trần là <strong>50.600.000 đ</strong> với mức 2.530.000đ). Thu nhập vượt quá mức trần này không bị trích thêm BHXH, BHYT.
                      <br />
                      - <em>BHTN:</em> Khống chế tối đa bằng <strong>20 lần mức lương tối thiểu vùng</strong> (Vùng I tối đa là <strong>99.200.000 đ/tháng</strong>).
                    </p>
                    <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-[10.5px]">
                      <strong>Điều kiện miễn đóng BH khi nghỉ không lương:</strong> Theo Khoản 3 Điều 85 Luật BHXH &amp; QĐ 595/QĐ-BHXH, người lao động nghỉ việc không hưởng lương từ <strong>14 ngày làm việc trở lên</strong> trong tháng thì tháng đó cả NLĐ và Doanh nghiệp đều <strong>không phải đóng BHXH, BHYT, BHTN</strong> (tiền trích bảo hiểm hiển thị 0 đ).
                    </p>
                  </div>
                </div>

                {/* 3. Giảm trừ gia cảnh & Phân loại HĐLĐ */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      <User size={16} className="text-blue-600 dark:text-blue-400" />
                      <span>Giảm trừ gia cảnh &amp; Phân loại Hợp đồng lao động</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                      NQ 954/2020 &amp; Điều 25 TT 111/2013
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                    <p>
                      • <strong>Mức giảm trừ gia cảnh (Nghị quyết 954/2020/UBTVQH14):</strong>
                      <br />
                      - <em>Giảm trừ bản thân:</em> <strong>11.000.000 đ/tháng</strong> (132.000.000 đ/năm).
                      <br />
                      - <em>Giảm trừ người phụ thuộc:</em> <strong>4.400.000 đ/người/tháng</strong> (áp dụng khi có đăng ký MST người phụ thuộc và nộp hồ sơ chứng minh hợp lệ theo quy định).
                    </p>
                    <p>
                      • <strong>Phân loại hợp đồng &amp; Phương pháp tính thuế TNCN:</strong>
                      <br />
                      - <em>Hợp đồng lao động chính thức ($\ge$ 3 tháng):</em> Tính thuế theo <strong>Biểu lũy tiến từng phần 7 bậc</strong> (từ 5% đến 35%) trên thu nhập tính thuế sau khi đã trừ BH bắt buộc và các khoản giảm trừ gia cảnh.
                      <br />
                      - <em>Hợp đồng Thử việc / Vãng lai / Dưới 3 tháng:</em> Khấu trừ thuế TNCN <strong>10% tại nguồn</strong> đối với mỗi lần chi trả thu nhập từ <strong>2.000.000 đ trở lên</strong> (theo Điều 25 Thông tư 111/2013/TT-BTC), không được áp dụng giảm trừ gia cảnh người phụ thuộc.
                    </p>
                  </div>
                </div>

                {/* 4. Phụ cấp miễn thuế TNCN & Không tính BHXH */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      <ForkKnife size={16} className="text-teal-600 dark:text-teal-400" />
                      <span>Định mức Phụ cấp được MIỄN THUẾ TNCN &amp; KHÔNG TÍNH BHXH</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                      TT 26/2015 &amp; TT 111/2013 &amp; TT 59/2015
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                    <p>
                      • <strong>Tiền ăn trưa / ăn giữa ca:</strong> Miễn thuế TNCN tối đa <strong>730.000 đ/tháng</strong> (Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC) và không tính đóng BHXH (Khoản 3 Điều 30 Thông tư 59/2015/TT-BLĐTBXH). Phần chi vượt mức 730.000 đ sẽ tính vào thu nhập chịu thuế TNCN.
                    </p>
                    <p>
                      • <strong>Phụ cấp điện thoại, xăng xe, công tác phí:</strong> Miễn thuế TNCN theo mức khoán chi công việc hợp lý quy định trong quy chế tài chính nội bộ công ty (Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013).
                    </p>
                    <p>
                      • <strong>Phụ cấp trang phục:</strong> Chi bằng tiền tối đa không quá <strong>5.000.000 đ/người/năm</strong> (bình quân khoảng 416.000 đ/tháng theo Khoản 4 Điều 22 TT 26/2015). Nếu cấp bằng hiện vật được miễn toàn bộ.
                    </p>
                  </div>
                </div>

                {/* 5. Tạm ứng lương EWA */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                      <Receipt size={16} className="text-purple-600 dark:text-purple-400" />
                      <span>Tạm ứng lương linh hoạt (Earned Wage Access - EWA)</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                      Khoản 2 Điều 8 TT 111/2013 &amp; Đối soát EWA
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                    <p>
                      • <strong>Bản chất khấu trừ chuyển khoản:</strong> Số tiền tạm ứng được cấn trừ trực tiếp khi giải ngân chuyển khoản cuối kỳ theo công thức: <code>Thực Lĩnh = Lương NET - Tạm ứng EWA - Khấu trừ khác</code>.
                    </p>
                    <p>
                      • <strong>Nguyên tắc thuế TNCN (Khoản 2 Điều 8 Thông tư 111/2013/TT-BTC):</strong> Việc tạm ứng giữa tháng là nghiệp vụ thanh toán trước công nợ lương nội bộ, <strong>hoàn toàn không làm thay đổi thu nhập chịu thuế hoặc nghĩa vụ thuế TNCN</strong> của nhân sự trong kỳ. Toàn bộ tiền thuế TNCN chỉ được chốt một lần trên tổng thu nhập phát sinh cả tháng.
                    </p>
                    <p className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/50 text-rose-800 dark:text-rose-300 text-[10.5px]">
                      <strong>Cơ chế an toàn tài chính &amp; Nợ lương kỳ sau (Clawback):</strong> Trường hợp nhân viên đã tạm ứng vượt quá mức Lương Net thực nhận (do nửa cuối tháng nghỉ không lương, nghỉ ốm dài ngày, hoặc phát sinh các khoản bồi hoàn/kỷ luật), số dư nợ âm sẽ được hệ thống tự động ghi nhận và <strong>cấn trừ vào kỳ lương tháng tiếp theo</strong>. Lệnh chi trả ngân hàng kỳ này được giữ ở mức <strong>0 đ</strong> để bảo đảm an toàn quỹ doanh nghiệp.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsPolicyGuideOpen(false)}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                >
                  Đã hiểu quy chế
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedEmployeeForPayslip && (
          <PayrollPayslipModal
            employee={selectedEmployeeForPayslip}
            selectedMonth={selectedMonth}
            isElevated={false}
            isLocked={isCurrentMonthAttendanceLocked}
            allowanceOptions={FULL_ALLOWANCE_OPTIONS}
            onClose={() => setSelectedEmployeeForPayslip(null)}
            onPrint={handlePrintPayslip}
            onToggleAllowance={handleToggleEmployeeAllowance}
          />
        )}
      </div>
    );
  }

  return (
    <div className={`w-full mx-auto px-1 sm:px-2 md:px-3 py-2 pb-24 sm:pb-32 space-y-5 print:p-0 print:m-0 print:pb-0 ${selectedEmployeeForPayslip ? "is-printing-payslip" : ""}`}>
      {/* HEADER SECTION (FULL WIDTH MÀN HÌNH 22" ĐẾN 32") */}
      <div className="w-full mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800 print:hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-xl shrink-0">
              <FileSpreadsheet size={24} weight="duotone" />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              {isElevated ? "Bảng Lương Doanh Nghiệp & Quản Trị Thuế ERP" : "Bảng Lương & Thu Nhập Cá Nhân"}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start md:self-center shrink-0">
          <button
            type="button"
            onClick={() => setIsPolicyGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95 shrink-0"
            title="Xem hướng dẫn quy chế bóc tách OT, trích nộp bảo hiểm, khấu trừ tạm ứng và quyết toán thuế"
          >
            <BookOpen size={16} weight="bold" />
            <span>Hướng dẫn quy chế</span>
          </button>
        </div>
      </div>

      {/* THANH THIẾT LẬP KỲ ÁP DỤNG & CÔNG TY & TRÍCH XUẤT ERP & THAO TÁC EXCEL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mt-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 print:hidden">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Tên Doanh nghiệp / Tổ chức
          </label>
          <div className="h-[38px] flex items-center">
            <div
              className="w-full h-full px-3 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl flex items-center gap-2 text-xs font-semibold shadow-2xs select-all"
              title={`Đơn vị chi trả thu nhập: ${companyName}`}
            >
              <Building2 size={15} className="text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="truncate">
                {companyName}
              </span>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Kỳ tính thuế &amp; Lương
          </label>
          <div className="grid grid-cols-2 gap-2 h-[38px]">
            <button
              type="button"
              onClick={() => !isCurrentMonthAttendanceLocked && setPeriod("H1_2026")}
              disabled={isCurrentMonthAttendanceLocked}
              title={
                isCurrentMonthAttendanceLocked
                  ? "Kỳ công đã bị khóa - không thể đổi kỳ thuế"
                  : "Kỳ 6 tháng đầu năm 2026: Mức lương cơ sở 2.340.000đ"
              }
              className={`h-full px-1.5 text-xs font-semibold rounded-xl border transition-all truncate flex items-center justify-center ${
                isCurrentMonthAttendanceLocked
                  ? period === "H1_2026"
                    ? "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-400 cursor-not-allowed opacity-80"
                    : "bg-slate-100 dark:bg-slate-800/40 text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-50"
                  : period === "H1_2026"
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs font-semibold cursor-pointer"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              }`}
            >
              6T Đầu năm (2.34tr)
            </button>
            <button
              type="button"
              onClick={() => !isCurrentMonthAttendanceLocked && setPeriod("H2_2026")}
              disabled={isCurrentMonthAttendanceLocked}
              title={
                isCurrentMonthAttendanceLocked
                  ? "Kỳ công đã bị khóa - không thể đổi kỳ thuế"
                  : "Kỳ 6 tháng cuối năm 2026: Mức lương cơ sở 2.530.000đ"
              }
              className={`h-full px-1.5 text-xs font-semibold rounded-xl border transition-all truncate flex items-center justify-center ${
                isCurrentMonthAttendanceLocked
                  ? period === "H2_2026"
                    ? "bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-400 cursor-not-allowed opacity-80"
                    : "bg-slate-100 dark:bg-slate-800/40 text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-50"
                  : period === "H2_2026"
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs font-semibold cursor-pointer"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              }`}
            >
              6T Cuối năm (2.53tr)
            </button>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Tháng chốt công
            </label>
            {isCurrentMonthAttendanceLocked ? (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 px-2 py-0.5 rounded border border-rose-300 dark:border-rose-800"
                title="Kỳ lương tháng này đã được chốt và đóng băng an toàn. Sử dụng nút trên thanh tiêu đề để Mở khóa nếu cần hiệu chỉnh."
              >
                <LockKey size={12} weight="fill" className="text-rose-600" /> Đã khóa chốt
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800"
                title="Kỳ lương đang mở. Sau khi kiểm tra xong, bấm 'Chốt & Khóa kỳ' ở thanh tiêu đề để đóng băng số liệu."
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Đang mở
              </span>
            )}
          </div>
          <MonthCalendarPicker
            value={selectedMonth}
            onChange={(val) => handleMonthChange(val)}
            label=""
            className="w-full"
          />
        </div>

        {/* CỘT 4: THAO TÁC EXCEL DROPDOWN (GOM NHÓM: TẢI MẪU, TẢI FILE KHÁC, XUẤT FILE BÁO CÁO, XUẤT BẢNG KÊ NGÂN HÀNG) */}
        <div className="relative flex flex-col justify-end" ref={excelDropdownRef}>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Thao tác tệp bảng lương
          </label>
          <button
            type="button"
            onClick={() => setIsExcelDropdownOpen((prev) => !prev)}
            className="w-full h-[38px] flex items-center justify-between gap-1.5 py-2 px-3 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            aria-expanded={isExcelDropdownOpen}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <FileSpreadsheet size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="truncate">Thao tác Excel</span>
            </div>
            <CaretDown
              size={13}
              className={`shrink-0 transition-transform duration-200 text-slate-400 ${
                isExcelDropdownOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {/* Menu thả xuống */}
          {isExcelDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
              {/* 1. Tải mẫu */}
              <button
                type="button"
                onClick={() => {
                  handleDownloadTemplate();
                  setIsExcelDropdownOpen(false);
                }}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5">
                  <FileSpreadsheet size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    Tải mẫu Excel trống
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    File mẫu chuẩn để điền dữ liệu
                  </div>
                </div>
              </button>

              {/* 2. Tải file khác */}
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                  setIsExcelDropdownOpen(false);
                }}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0 mt-0.5">
                  <Upload size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    Tải file Excel khác
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Nhập dữ liệu ngoài (.xlsx, .xls, .csv)
                  </div>
                </div>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

              {/* 3. Xuất file báo cáo đầy đủ Gross - Net */}
              <button
                type="button"
                onClick={() => {
                  handleExportExcel();
                  setIsExcelDropdownOpen(false);
                }}
                disabled={calculatedList.length === 0}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <div className="p-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 shrink-0 mt-0.5 shadow-xs">
                  <FileDown size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    Xuất file báo cáo (.xlsx)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Bảng lương đầy đủ Gross - Net &amp; Thuế
                  </div>
                </div>
              </button>

              {/* 4. Xuất Bảng kê Chi trả Lương Ngân hàng (Internet Banking) */}
              <button
                type="button"
                onClick={() => {
                  handleExportBankTransfer();
                  setIsExcelDropdownOpen(false);
                }}
                disabled={calculatedList.length === 0}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0 mt-0.5 shadow-xs">
                  <Bank size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white">
                    Xuất bảng kê Ngân hàng (.xlsx)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Định dạng chi lương Internet Banking
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* BANNER CẢNH BÁO LỆCH KỲ TÍNH THUẾ SO VỚI THÁNG CHỐT CÔNG */}
        {isPeriodMismatched && (
          <div className="col-span-1 sm:col-span-2 lg:col-span-5 p-2.5 px-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <AlertTriangle size={16} className="text-amber-600 shrink-0" weight="bold" />
              <span>
                <strong>Cảnh báo kỳ tính lương &amp; thuế:</strong> Tháng <strong>{selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}</strong> thuộc giai đoạn <strong>{parseInt(selectedMonth.split("-")[1] || "1", 10) <= 6 ? "H1 (Lương cơ sở 2.34tr)" : "H2 (Lương cơ sở 2.53tr)"}</strong>, nhưng hệ thống đang chọn tính theo biểu <strong>{period === "H1_2026" ? "H1 (2.34tr)" : "H2 (2.53tr)"}</strong>.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPeriod(parseInt(selectedMonth.split("-")[1] || "1", 10) <= 6 ? "H1_2026" : "H2_2026")}
              className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 active:scale-95 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 self-end sm:self-center shadow-xs"
            >
              Chuyển về chuẩn {parseInt(selectedMonth.split("-")[1] || "1", 10) <= 6 ? "H1" : "H2"}
            </button>
          </div>
        )}

      </div>

      {/* BỐ CỤC CHÍNH: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TRÁI) + BẢNG LƯƠNG & KPI (PHẢI) */}
      <div className="mt-6 flex flex-col lg:flex-row gap-6 items-start print:mt-0 print:block print:w-full">
        {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (CỐ ĐỊNH W-72 SHRINK-0, CUỘN ĐỘC LẬP) - CHO ADMIN & KẾ TOÁN */}
        {isElevated && (
          <div className={`${isTreeCollapsed ? "w-12" : "w-full lg:w-72 2xl:w-80 3xl:w-88"} shrink-0 lg:sticky lg:top-20 z-20 transition-all duration-200 print:hidden`}>
            <AttendanceEmployeeTree
              employees={treeEmployees}
              selectedEmployeeId={treeSelectedEmpId}
              selectedDept={treeSelectedDept}
              onSelectEmployee={handleSelectTreeEmployee}
              onSelectDepartment={handleSelectTreeDepartment}
              onSelectAll={handleSelectAllTree}
              onRefresh={fetchCompanyEmployees}
              title="Cơ cấu Lương & Nhân sự"
              isAdmin={isElevated}
              isCollapsible={true}
              isCollapsed={isTreeCollapsed}
              onToggleCollapse={() => setIsTreeCollapsed(!isTreeCollapsed)}
            />
          </div>
        )}

        {/* CỘT PHẢI: BANNER PHẠM VI LỌC + BẢNG LƯƠNG & KPI (TỰ ĐỘNG LẤP ĐẦY KHÔNG GIAN CÒN LẠI) */}
        <div className="flex-1 min-w-0 space-y-6 w-full min-h-[calc(100vh-180px)] print:min-h-0 print:space-y-0 print:w-full print:block">
          {/* BANNER PHẠM VI LỌC (NẾU ĐANG CHỌN PHÒNG BAN HOẶC NHÂN VIÊN TỪ CÂY) */}
          {isElevated && (treeSelectedDept || treeSelectedEmp) && (
            <div className="flex items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs print:hidden">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Đang lọc bảng lương theo:
                </span>
                {treeSelectedDept && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-semibold">
                    <Folder size={14} weight="duotone" className="shrink-0 text-slate-500" />
                    {treeSelectedDept}
                  </span>
                )}
                {treeSelectedEmp && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-200 font-semibold">
                    <User size={14} weight="bold" className="shrink-0 text-slate-500" />
                    {treeSelectedEmp.employee_code} - {formatFullName(treeSelectedEmp.full_name)}
                  </span>
                )}
                <span className="text-slate-500 dark:text-slate-400">
                  ({filteredCalculated.length} kết quả khớp)
                </span>
              </div>
              <button
                type="button"
                onClick={handleSelectAllTree}
                className="px-3 py-1 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Bỏ lọc cây (Xem tất cả)
              </button>
            </div>
          )}

          {/* DẢI TRẠNG THÁI HỢP NHẤT: LIVE ERP / NGUỒN DỮ LIỆU + KIỂM TRA DỮ LIỆU (GỘP TẦNG 3 & TẦNG 5) */}
          <div className="bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 shadow-xs text-xs print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Bên trái: Trạng thái Live ERP & Nguồn dữ liệu & Thời gian đồng bộ */}
              <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />

                {dataSource === "system" ? (
                  <>
                    {/* Nội dung kết quả đồng bộ hoặc thời gian */}
                    <button
                      type="button"
                      disabled={isSyncingERP}
                      onClick={handleQuickRefresh}
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50 shrink-0"
                      title="Làm mới nhanh bảng lương (không cần Shift + F5)"
                    >
                      <RefreshCw size={12} weight="bold" className={isSyncingERP ? "animate-spin text-slate-900 dark:text-white" : "text-slate-500"} />
                      <span>{isSyncingERP ? "Đang tải..." : "Làm mới"}</span>
                    </button>
                    {syncMessage ? (
                      <span className={`inline-flex items-center gap-1 font-medium ${syncMessage.type === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-800 dark:text-emerald-300"}`}>
                        {syncMessage.type === "error" ? (
                          <XCircle size={14} className="shrink-0 text-red-600 dark:text-red-400" />
                        ) : (
                          <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span className="truncate max-w-sm sm:max-w-md">{syncMessage.text}</span>
                        {lastSyncedAt && (
                          <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] ml-1 hidden lg:inline">
                            ({lastSyncedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })})
                          </span>
                        )}
                      </span>
                    ) : lastSyncedAt ? (
                      <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] hidden lg:inline">
                        (Đồng bộ lúc {lastSyncedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })})
                      </span>
                    ) : null}
                  </>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0"></span>
                    <span className="font-bold text-amber-900 dark:text-amber-200">
                      File ngoại bộ:
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 rounded-xl text-xs font-semibold text-amber-800 dark:text-amber-300 shadow-2xs">
                      <FileSpreadsheet size={14} className="text-amber-600" />
                      <span className="font-semibold truncate max-w-[180px]">{fileName}</span>
                      <span className="text-[10px] text-slate-400">({fileSize})</span>
                    </span>
                    <button
                      type="button"
                      onClick={handleExtractFromAttendanceAndAdvances}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
                    >
                      <RefreshCw size={12} />
                      <span>Quay lại Dữ liệu Hệ thống</span>
                    </button>
                    {syncMessage && (
                      <span className={`inline-flex items-center gap-1 font-medium ${syncMessage.type === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-800 dark:text-emerald-300"}`}>
                        {syncMessage.type === "error" ? (
                          <XCircle size={14} className="shrink-0 text-red-600 dark:text-red-400" />
                        ) : (
                          <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span className="truncate max-w-xs sm:max-w-sm">{syncMessage.text}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Bên phải: Thống kê tính hợp lệ dữ liệu tinh gọn (Data Validation Badges) */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-0.5 hidden sm:inline">
                  Kiểm tra dữ liệu:
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Hợp lệ: {Math.max(0, rawEmployees.length - totalErrors)}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shadow-2xs">
                  <AlertTriangle size={13} className="text-amber-500" />
                  <span>Cảnh báo: {totalWarnings}</span>
                </span>
                {totalErrors > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 shadow-2xs">
                    <XCircle size={13} className="text-red-500" />
                    <span>Lỗi: {totalErrors}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shadow-2xs">
                    <XCircle size={13} className="text-slate-400 dark:text-slate-500" />
                    <span>Lỗi: 0</span>
                  </span>
                )}

                {(isSyncingERP || isProcessing) && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-100/80 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold shadow-2xs">
                    <RefreshCw size={13} className="animate-spin text-emerald-600 dark:text-emerald-400" />
                    <span>Đang tính...</span>
                  </span>
                )}

                {validationErrors.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowErrorDetails((prev) => !prev)}
                    className="text-xs text-amber-600 dark:text-amber-400 hover:underline font-medium ml-1 cursor-pointer"
                  >
                    {showErrorDetails ? "Ẩn lỗi" : `Xem chi tiết (${validationErrors.length})`}
                  </button>
                )}
              </div>
            </div>

            {/* Chi tiết lỗi / cảnh báo khi mở rộng */}
            {showErrorDetails && validationErrors.length > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 max-h-32 overflow-y-auto flex flex-col gap-1.5 text-xs">
                {validationErrors.map((err, i) => (
                  <div
                    key={i}
                    className={`flex items-start gap-2 p-1.5 rounded-lg ${
                      err.severity === "error"
                        ? "text-red-700 dark:text-red-400 bg-red-50/60 dark:bg-red-950/30"
                        : "text-amber-700 dark:text-amber-400 bg-amber-50/60 dark:bg-amber-950/30"
                    }`}
                  >
                    {err.severity === "error" ? (
                      <XCircle size={14} className="shrink-0 mt-0.5 text-red-500" />
                    ) : (
                      <AlertTriangle size={14} className="shrink-0 mt-0.5 text-amber-500" />
                    )}
                    <span>
                      <strong>Dòng {err.rowNumber}</strong> ({err.field}): {err.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>


          {/* TRẠNG THÁI ĐANG ĐỒNG BỘ HOẶC TÍNH TOÁN (SPINNER) */}
          {(isSyncingERP || isProcessing) && (
            <div className="p-6 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-center flex flex-col items-center justify-center gap-2 shadow-xs animate-pulse">
              <RefreshCw size={24} className="animate-spin text-emerald-600 dark:text-emerald-400" />
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isSyncingERP
                  ? `Đang tự động trích xuất Chấm công & Tạm ứng và tính bảng lương Tháng ${selectedMonth}...`
                  : `Đang xử lý tính toán bảng lương (${progress}%)...`}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Áp dụng quy chuẩn Decimal.js thuế TNCN và các khoản bảo hiểm chuẩn luật Việt Nam
              </p>
            </div>
          )}

          {/* TRẠNG THÁI CHƯA CÓ DỮ LIỆU */}
          {!isSyncingERP && !isProcessing && rawEmployees.length === 0 && (
            <div className="p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center justify-center gap-3">
              <Info size={28} className="text-slate-400 opacity-60" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Chưa có dữ liệu bảng lương cho tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}
              </p>
              <p className="text-xs text-slate-400 max-w-md">
                Vui lòng chọn tháng khác bằng bộ chọn tháng phía trên, bấm nút đồng bộ lại ERP hoặc chọn &quot;Tải file Excel khác&quot;.
              </p>
              <button
                type="button"
                onClick={() => fetchPayrollFromERP(false, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
              >
                <RefreshCw size={14} />
                <span>Tải lại từ ERP</span>
              </button>
            </div>
          )}
{/* BƯỚC 3: TỔNG QUAN TÀI CHÍNH TOÀN CÔNG TY (KPI DASHBOARD) */}
      {activeSummary && (
        <div className="mt-8 flex flex-col gap-6 print:hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="size-5 text-slate-700 dark:text-slate-300" />
                <span>{isElevated ? "Tổng hợp Quỹ Lương & Thuế Toàn Doanh Nghiệp" : "Tổng hợp Thu Nhập & Thuế Cá Nhân"}</span>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  {activeSummary.totalEmployees} nhân sự {treeSelectedDept || treeSelectedEmp ? `(Đã lọc / ${calculatedList.length})` : ""}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kỳ áp dụng: {activeSummary.period === "H1_2026" ? "6 tháng đầu năm 2026" : "6 tháng cuối năm 2026"}
              </p>
            </div>

            {/* Nút hành động */}
            {isElevated ? (
              <button
                type="button"
                onClick={() => setIsKpiExpanded(!isKpiExpanded)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-all shadow-2xs cursor-pointer self-start sm:self-center"
                title={isKpiExpanded ? "Thu gọn cụm KPI để ưu tiên không gian hiển thị bảng lương" : "Mở rộng 7 thẻ KPI quỹ lương"}
              >
                {isKpiExpanded ? <CaretUp size={14} weight="bold" /> : <CaretDown size={14} weight="bold" />}
                <span>{isKpiExpanded ? "Thu gọn KPI" : "Mở rộng KPI"}</span>
              </button>
            ) : null}

            {/* Nút hành động xem phiếu cá nhân (cho nhân viên) */}
            {!isElevated && myPayslip && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setSelectedEmployeeForPayslip(myPayslip)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                >
                  <Receipt size={18} />
                  <span>Xem Phiếu Lương Chi Tiết</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm font-bold shadow-xs transition-all cursor-pointer"
                >
                  <Printer size={16} />
                  <span>In Phiếu</span>
                </button>
              </div>
            )}
          </div>

          {/* CARD PHIẾU LƯƠNG CÁ NHÂN NỔI BẬT DÀNH CHO NHÂN VIÊN */}
          {!isElevated && myPayslip && (
            <div className="p-5 sm:p-6 bg-gradient-to-br from-emerald-500/10 via-teal-500/5 to-transparent rounded-3xl border border-emerald-500/30 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/30 shrink-0">
                  <Receipt size={28} weight="bold" />
                </div>
                <div>
                  <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-block mb-1">
                    Phiếu Lương Điện Tử • Tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    {formatFullName(myPayslip.fullName)} ({myPayslip.employeeCode})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Phòng ban: {myPayslip.department} • Vùng lương: Vùng {myPayslip.region}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="px-4 py-2.5 rounded-2xl bg-emerald-600 text-white flex flex-col items-start md:items-end shadow-md shadow-emerald-600/20">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
                    THỰC LĨNH CHUYỂN KHOẢN
                  </span>
                  <span className="text-xl sm:text-2xl font-extrabold tracking-tight tabular-nums">
                    {formatVND(myPayslip.finalTakeHome)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedEmployeeForPayslip(myPayslip)}
                  className="px-3.5 py-3 rounded-2xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 text-emerald-700 dark:text-emerald-300 text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
                >
                  <Eye size={16} />
                  <span className="hidden sm:inline">Chi tiết</span>
                </button>
              </div>
            </div>
          )}

          {/* 7 THẺ KPI TỔNG HỢP QUỸ LƯƠNG GROSS - NET TOÀN DOANH NGHIỆP */}
          {isKpiExpanded && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7 gap-3">
            {/* 1. Tổng Gross */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-400 truncate">
                  1. TỔNG QUỸ GROSS
                </span>
                <Wallet size={15} className="text-slate-400 dark:text-slate-500 shrink-0" weight="duotone" />
              </div>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalGross)}
              </p>
              <span className="text-[10px] text-slate-400 font-mono tabular-nums truncate block">
                {activeSummary.totalBonus > 0 ? `Thưởng: ${formatVND(activeSummary.totalBonus)} • ` : ""}OT: {formatVND(activeSummary.totalOTAmount)}
              </span>
            </div>

            {/* 2. Tổng BH NLĐ */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  2. BH NLĐ (10.5%)
                </span>
                <ShieldCheck size={15} className="text-slate-400 shrink-0" weight="duotone" />
              </div>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalEmployeeInsurance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Trích nộp BHXH/YT/TN</span>
            </div>

            {/* 3. Tổng Thuế TNCN */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  3. THUẾ TNCN
                </span>
                <Scales size={15} className="text-slate-400 shrink-0" weight="duotone" />
              </div>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalPIT)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Nộp Ngân sách NN</span>
            </div>

            {/* 4. Tổng Lương NET (Gross - BH - Thuế) */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  4. TỔNG LƯƠNG NET
                </span>
                <CheckCircle2 size={15} className="text-slate-400 shrink-0" weight="duotone" />
              </div>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalNet)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Gross - BH - Thuế</span>
            </div>

            {/* 5. Tổng Tạm Ứng */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  5. TẠM ỨNG (EWA)
                </span>
                <TrendingDown size={15} className="text-slate-400 shrink-0" weight="bold" />
              </div>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalAdvance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Đã chi giữa kỳ</span>
            </div>

            {/* 6. Tổng Thực Lĩnh (Net - Tạm ứng) */}
            <div className="p-3.5 pb-3.5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-slate-300 dark:border-slate-700 shadow-2xs hover:border-slate-400 dark:hover:border-slate-600 transition-all duration-200 min-w-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                  6. THỰC LĨNH CK
                </span>
                <Sparkles size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" weight="fill" />
              </div>
              <p
                className="text-lg font-bold tracking-tight font-mono tabular-nums text-emerald-600 dark:text-emerald-400 truncate my-1"
                title={
                  activeSummary.totalNegativeClawback > 0
                    ? `Tổng lệnh chuyển khoản ngân hàng thực tế (>= 0): ${formatVND(activeSummary.totalBankPayout ?? activeSummary.totalFinalTakeHome)} | Số dư bù trừ ròng: ${formatVND(activeSummary.totalFinalTakeHome)}`
                    : "Tổng tiền thực lĩnh chi trả"
                }
              >
                {formatVND(
                  activeSummary.totalNegativeClawback > 0
                    ? activeSummary.totalBankPayout ?? activeSummary.totalFinalTakeHome
                    : activeSummary.totalFinalTakeHome
                )}
              </p>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium truncate block">
                {activeSummary.totalNegativeClawback > 0 ? (
                  <span className="text-red-600 dark:text-red-400 font-bold" title="Tổng số tiền tạm ứng vượt lương Net của các nhân sự âm, cần thu hồi cấn trừ vào kỳ sau">
                    Nợ thu hồi: -{formatVND(activeSummary.totalNegativeClawback)}
                  </span>
                ) : (
                  "Net - Tạm ứng"
                )}
              </span>
            </div>

            {/* 7. Chi Phí Doanh Nghiệp (21.5% Bảo hiểm + 2% KPCĐ NĐ 191/2013) */}
            {(() => {
              const unionFee = new Decimal(activeSummary.totalEmployerInsurance || 0)
                .dividedBy(0.215)
                .times(0.02)
                .round()
                .toNumber();
              const totalCompanyCostWithUnion = new Decimal(activeSummary.totalEmployerCost || 0)
                .plus(unionFee)
                .round()
                .toNumber();
              return (
                <div className="col-span-2 sm:col-span-1 lg:col-span-2 xl:col-span-1 2xl:col-span-1 p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-200 min-w-0 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate" title="Chi phí trích theo lương gồm 21.5% BHXH/BHYT/BHTN/TNLĐ + 2% Kinh phí công đoàn theo NĐ 191/2013/NĐ-CP">
                      7. CHI PHÍ DN (23.5%)
                    </span>
                    <Buildings size={15} className="text-slate-400 dark:text-slate-500 shrink-0" weight="duotone" />
                  </div>
                  <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1" title="Tổng chi phí = Lương Gross + 21.5% Bảo hiểm DN + 2% Kinh phí công đoàn">
                    {formatVND(totalCompanyCostWithUnion)}
                  </p>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate block" title={`Bảo hiểm DN đóng 21.5%: ${formatVND(activeSummary.totalEmployerInsurance)} | Kinh phí công đoàn 2%: ${formatVND(unionFee)}`}>
                    BH (21.5%): {formatVND(activeSummary.totalEmployerInsurance)} • CĐ (2%): {formatVND(unionFee)}
                  </span>
                </div>
              );
            })()}
          </div>
          )}

          {/* BƯỚC 3.5: CẤU HÌNH CHÍNH SÁCH PHỤ CẤP & PHÚC LỢI DOANH NGHIỆP (KHÚC GIỮA) */}
          {!isAllowanceConfigExpanded ? (
            /* THANH TÓM TẮT CHÍNH SÁCH PHỤ CẤP (DẠNG THU GỌN - MẶC ĐỊNH) */
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:px-4 shadow-xs transition-all hover:border-slate-300 dark:hover:border-slate-700">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div 
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer select-none flex-1"
                  onClick={() => setIsAllowanceConfigExpanded(true)}
                  title="Bấm để mở rộng tùy chỉnh chính sách phụ cấp"
                >
                  <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-2xs">
                    <Sliders size={16} weight="bold" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      Chính sách phụ cấp:
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                      Đang áp dụng {companyAllowances.filter((a) => a.enabled).length}/{companyAllowances.length} mục
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      ({companyAllowances.filter((a) => a.enabled).map((a) => a.shortName.split("/")[0].trim()).join(", ")})
                    </span>
                    <span className="hidden md:inline-block text-xs text-slate-400 dark:text-slate-500">•</span>
                    <span className="hidden md:inline-block text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
                      Tổng ~{formatVND(companyAllowances.filter((a) => a.enabled).reduce((s, a) => s + (a.amount || 0), 0))}/người
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {isElevated && (
                    <button
                      type="button"
                      onClick={handleResetAllowances}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-2xs"
                      title="Khôi phục về mức phụ cấp chuẩn quy định của pháp luật"
                    >
                      <ArrowsCounterClockwise size={13} weight="bold" />
                      <span className="hidden lg:inline">Khôi phục chuẩn</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsAllowanceConfigExpanded(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  >
                    <Sliders size={14} weight="bold" />
                    <span>Tùy chỉnh phụ cấp</span>
                    <CaretDown size={14} weight="bold" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* KHUNG CẤU HÌNH MỞ RỘNG (KHI BẤM TÙY CHỈNH) */
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm transition-all animate-in fade-in slide-in-from-top-2 duration-150">
              {/* HEADER KHỐI PHỤ CẤP */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-center shrink-0 shadow-xs">
                    <Sliders size={18} weight="bold" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                        Chính Sách Phụ Cấp &amp; Phúc Lợi Doanh Nghiệp
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Áp dụng hàng loạt
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap self-start sm:self-center shrink-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400">Đang bật:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">
                      {companyAllowances.filter((a) => a.enabled).length} / {companyAllowances.length}
                    </span>
                    <span>mục</span>
                  </div>

                  {isElevated && (
                    <button
                      type="button"
                      onClick={handleResetAllowances}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-2xs"
                      title="Khôi phục về mức phụ cấp chuẩn quy định của pháp luật"
                    >
                      <ArrowsCounterClockwise size={14} weight="bold" />
                      <span>Khôi phục mức chuẩn</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsAllowanceConfigExpanded(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    title="Thu gọn khung chính sách để trả lại 70%+ không gian cho bảng lương"
                  >
                    <span>Thu gọn</span>
                    <CaretUp size={14} weight="bold" />
                  </button>
                </div>
              </div>

              {/* DANH SÁCH 6 THẺ PHỤ CẤP TINH GỌN (BỎ ĐIỀU LUẬT RƯỜM RÀ) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-3.5">
                {companyAllowances.map((item) => {
                  const isChecked = item.enabled;
                  const IconComponent = getAllowanceIcon(item.code);

                  return (
                    <div
                      key={item.code}
                      className={`relative p-3 rounded-2xl border transition-all duration-200 flex flex-col justify-between ${
                        isChecked
                          ? "bg-white dark:bg-slate-800/90 border-emerald-300 dark:border-emerald-700/80 shadow-2xs ring-1 ring-emerald-500/15 opacity-100"
                          : "bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/80 opacity-50 grayscale-[25%] hover:opacity-75"
                      }`}
                    >
                      {/* HÀNG TRÊN: Ô KIỂM + ICON + TÊN + BADGE THUẾ */}
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0 select-none">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            disabled={!isElevated}
                            onChange={() => handleToggleAllowance(item.code)}
                            className="rounded text-emerald-600 focus:ring-emerald-500 size-4 cursor-pointer disabled:cursor-not-allowed accent-emerald-600"
                          />
                          <span
                            className={`p-1 rounded-lg shrink-0 ${
                              isChecked
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                : "bg-slate-200/60 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                            }`}
                          >
                            <IconComponent size={14} weight="bold" />
                          </span>
                          <span
                            className={`text-xs font-bold truncate ${
                              isChecked
                                ? "text-slate-900 dark:text-white"
                                : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {item.shortName}
                          </span>
                        </label>

                        {/* BADGE PHÂN LOẠI THUẾ & BẢO HIỂM TINH GỌN */}
                        {item.category === "tax_exempt" ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/40 shrink-0">
                            Miễn thuế
                          </span>
                        ) : item.isInsuranceSubject ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40 shrink-0">
                            Chịu thuế + BH
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60 dark:border-purple-800/40 shrink-0">
                            Chịu thuế
                          </span>
                        )}
                      </div>

                      {/* HÀNG DƯỚI: Ô NHẬP TIỀN + PHỤ CHÚ HẠN MỨC (KHÔNG CÒN VĂN BẢN ĐIỀU LUẬT DÀI DÒNG) */}
                      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                        <div className="flex-1 min-w-0">
                          <CurrencyInput
                            value={isChecked ? item.amount : 0}
                            onChange={(val) => handleChangeAllowanceAmount(item.code, val)}
                            disabled={!isChecked || !isElevated}
                            placeholder="0"
                            className={
                              isChecked
                                ? "bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white font-mono font-bold text-xs py-1.5"
                                : "bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500 font-mono text-xs py-1.5"
                            }
                          />
                        </div>

                        {isChecked && isElevated && item.amount !== item.defaultAmount && (
                          <button
                            type="button"
                            onClick={() => handleChangeAllowanceAmount(item.code, item.defaultAmount)}
                            className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline shrink-0 font-semibold cursor-pointer px-1.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800"
                            title={`Đặt lại mức chuẩn: ${formatVND(item.defaultAmount)}`}
                          >
                            Chuẩn ({Math.round(item.defaultAmount / 1000)}k)
                          </button>
                        )}
                      </div>

                      {/* GHI CHÚ HẠN MỨC NGẮN GỌN (BỎ HẲN ĐIỀU KHOẢN LUẬT THEO YÊU CẦU) */}
                      <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                        <span className="truncate">{item.taxLimitNote}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* BƯỚC 4: BẢNG XEM TRƯỚC CHI TIẾT ĐẦY ĐỦ GROSS - NET */}
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm overflow-hidden print:hidden">
            {/* BANNER CẢNH BÁO KỲ CÔNG ĐÃ KHÓA CHỐT */}
            {isCurrentMonthAttendanceLocked && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-900 dark:text-rose-200 shadow-2xs animate-in fade-in duration-200">
                <div className="flex items-center gap-3">
                  <span className="p-2.5 rounded-2xl bg-rose-200/80 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300 shrink-0">
                    <LockKey size={20} weight="fill" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <strong className="font-extrabold text-rose-950 dark:text-rose-100 text-sm">
                        KỲ LƯƠNG ĐÃ KHÓA CHỐT CÔNG ({selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]})
                      </strong>
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-rose-200 dark:bg-rose-900/80 text-rose-800 dark:text-rose-200 font-extrabold uppercase tracking-wide border border-rose-300 dark:border-rose-700">
                        Chỉ Đọc (Read-Only)
                      </span>
                    </div>
                    <p className="text-[11.5px] text-rose-700 dark:text-rose-300 mt-0.5">
                      Toàn bộ số liệu ngày công, lương, thưởng, tạm ứng và chính sách phụ cấp của kỳ này đã đóng băng. Không thể thêm, sửa, xóa hoặc đồng bộ đè dữ liệu để bảo đảm an toàn kiểm toán.
                    </p>
                  </div>
                </div>
                {isElevated && (
                  <button
                    type="button"
                    onClick={() => setShowUnlockModal(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700 font-bold text-xs transition-all shadow-2xs cursor-pointer self-start sm:self-center shrink-0 active:scale-95"
                    title="Mở khóa kỳ lương để chỉnh sửa số liệu (yêu cầu ghi lý do kiểm toán)"
                  >
                    <LockKeyOpen size={14} weight="bold" />
                    <span>Mở khóa kỳ</span>
                  </button>
                )}
              </div>
            )}

            {/* THANH TÌM KIẾM & BỘ LỌC */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 w-full sm:w-auto flex-wrap">
                <div className="relative flex-1 sm:w-64">
                  <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo Mã NV hoặc Tên..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm("")}
                      className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer transition-colors"
                      title="Xóa tìm kiếm"
                    >
                      <X size={14} weight="bold" />
                    </button>
                  )}
                </div>

                {departments.length > 0 && (
                  <select
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                    className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                  >
                    <option value="all">Tất cả bộ phận</option>
                    {departments.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                )}

                <button
                  type="button"
                  onClick={() => setHideZeroWorkDays(!hideZeroWorkDays)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    hideZeroWorkDays
                      ? "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700 shadow-2xs"
                      : zeroWorkDaysCount > 0
                      ? "bg-amber-50/40 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800/60 hover:bg-amber-100/50"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                  }`}
                  title={
                    hideZeroWorkDays
                      ? `Đang ẩn ${zeroWorkDaysCount} nhân sự 0 ngày công (dữ liệu demo chưa phát sinh). Bấm để hiển thị lại toàn bộ.`
                      : zeroWorkDaysCount > 0
                      ? `Có ${zeroWorkDaysCount} nhân sự 0 ngày công và 0đ lương trong kỳ. Bấm để ẩn khỏi bảng kê.`
                      : "Ẩn những nhân sự có 0 ngày công và 0đ lương trong kỳ"
                  }
                >
                  <span className={`w-2 h-2 rounded-full ${hideZeroWorkDays ? "bg-amber-500 animate-pulse" : zeroWorkDaysCount > 0 ? "bg-amber-400" : "bg-slate-400"}`}></span>
                  <span>
                    {hideZeroWorkDays
                      ? `Đang ẩn (${zeroWorkDaysCount}) nhân sự 0 công`
                      : zeroWorkDaysCount > 0
                      ? `Ẩn 0 công (${zeroWorkDaysCount})`
                      : "Ẩn 0 công"}
                  </span>
                </button>

              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 self-end sm:self-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <Receipt size={14} className="text-emerald-500" />
                  <span>Bấm vào nhân sự để xem Phiếu lương Gross - Net</span>
                </span>
                <span>
                  Hiển thị <strong>{filteredCalculated.length}</strong> / {calculatedList.length} nhân sự
                </span>
                <button
                  type="button"
                  disabled={isSyncingERP}
                  onClick={handleQuickRefresh}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-50"
                  title="Làm mới nhanh dữ liệu từ Chấm công, Tạm ứng EWA &amp; Nhân sự (không cần Shift + F5)"
                >
                  <RefreshCw
                    size={14}
                    weight="bold"
                    className={isSyncingERP ? "animate-spin text-slate-900 dark:text-white" : "text-slate-500"}
                  />
                  <span>{isSyncingERP ? "Đang làm mới..." : "Làm mới"}</span>
                </button>
                {isElevated && (
                  <>
                    {isCurrentMonthAttendanceLocked && !isPeriodPaid && (
                      <button
                        type="button"
                        disabled={isDisbursing}
                        onClick={handleDisbursePayroll}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white shadow-2xs transition-all cursor-pointer active:scale-95"
                        title="Thực hiện chi trả lương & gửi email xác nhận cho các nhân sự đã chốt"
                      >
                        <Bank size={14} weight="bold" />
                        <span>{isDisbursing ? "Đang chi trả..." : "Chi Trả Lương"}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (isCurrentMonthAttendanceLocked) {
                          setShowUnlockModal(true);
                        } else {
                          setShowLockModal(true);
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95 border ${
                        isCurrentMonthAttendanceLocked
                          ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800 hover:bg-rose-100"
                          : "bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border-slate-900 dark:border-white shadow-xs font-semibold"
                      }`}
                      title={
                        isCurrentMonthAttendanceLocked
                          ? `Kỳ ${selectedMonth} đang KHÓA. Nhấn để mở khóa điều chỉnh.`
                          : `Bấm để Chốt & Khóa kỳ ${selectedMonth} (ngăn sửa công/lương).`
                      }
                    >
                      {isCurrentMonthAttendanceLocked ? (
                        <>
                          <LockKeyOpen size={14} weight="bold" className="text-rose-600 dark:text-rose-400" />
                          <span>Mở Khóa Kỳ</span>
                        </>
                      ) : (
                        <>
                          <LockKey size={14} weight="fill" />
                          <span>Chốt &amp; Khóa Kỳ</span>
                        </>
                      )}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* BẢNG DỮ LIỆU CUỘN NGANG ĐẦY ĐỦ GROSS - NET */}
            <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm scroll-smooth min-h-[380px] 2xl:min-h-[520px] 3xl:min-h-[660px]">
              <table className="w-full min-w-[1560px] text-left text-xs whitespace-nowrap border-separate border-spacing-0 bg-white dark:bg-slate-900">
                <thead className="bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-1.5 py-2.5 w-16 min-w-16 text-center sticky left-0 bg-slate-50 dark:bg-slate-800 z-30 font-bold border-b border-slate-200 dark:border-slate-700">Mã NV</th>
                    <th className="px-2.5 py-2.5 min-w-[140px] max-w-[170px] sticky left-16 bg-slate-50 dark:bg-slate-800 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] font-bold border-b border-slate-200 dark:border-slate-700">Họ và Tên</th>
                    <th className="px-2.5 py-2.5 min-w-[110px] max-w-[140px] border-b border-slate-200 dark:border-slate-700">Bộ Phận</th>
                    {isElevated && (
                      <th className="px-2 py-2.5 text-center min-w-[80px] border-b border-slate-200 dark:border-slate-700 font-semibold">
                        Thao tác
                      </th>
                    )}
                    <th className="px-2 py-2.5 text-center min-w-[90px] border-b border-slate-200 dark:border-slate-700 font-semibold" title="Công thực tế / Công chuẩn (theo bảng chấm công tháng)">
                      Công (TT/C)
                    </th>
                    <th className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Lương CB</th>

                    {/* CỤM CỘT PHỤ CẤP & HỖ TRỢ (3 NHÓM CHUẨN THUẾ) */}
                    {!isAllowanceColumnExpanded ? (
                      <th className="px-2.5 py-2.5 text-right pr-3 min-w-[145px] border-b border-slate-200 dark:border-slate-700">
                        <div className="flex items-center justify-end gap-1.5">
                          <span title="Phụ cấp & Hỗ trợ (Ăn trưa, ĐT, Chuyên cần, Trách nhiệm...)">Phụ Cấp &amp; Hỗ Trợ</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsAllowanceColumnExpanded(true);
                            }}
                            title="Mở rộng chi tiết: PC Miễn thuế (Ăn trưa, ĐT...) và PC Chịu thuế (Chức vụ, CC...)"
                            className="p-1 rounded bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 transition-all cursor-pointer"
                          >
                            <Plus size={11} weight="bold" />
                          </button>
                        </div>
                      </th>
                    ) : (
                      <>
                        <th className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                          <div className="flex items-center justify-end gap-1">
                            <span title="Nhóm 1: Ăn trưa ≤730k, Điện thoại, Trang phục...">PC Miễn Thuế</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsAllowanceColumnExpanded(false);
                              }}
                              title="Thu gọn cụm cột Phụ cấp"
                              className="p-1 rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 transition-all cursor-pointer"
                            >
                              <Minus size={11} weight="bold" />
                            </button>
                          </div>
                        </th>
                        <th className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                          <span title="Nhóm 2: Chuyên cần, Trách nhiệm/Chức vụ, Thâm niên...">PC Chịu Thuế</span>
                        </th>
                      </>
                    )}

                    <th className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Tiền OT</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 min-w-[115px] border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">Thưởng / KPI</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-semibold text-slate-700 dark:text-slate-300 min-w-[125px] border-b border-slate-200 dark:border-slate-700">
                      Tổng Gross
                    </th>
                    <th className="px-2.5 py-2.5 text-right pr-3 text-slate-600 dark:text-slate-300 min-w-[130px] border-b border-slate-200 dark:border-slate-700">BH NLĐ (10.5%)</th>
                    <th className="px-1.5 py-2.5 text-center w-16 min-w-16 border-b border-slate-200 dark:border-slate-700">NPT</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 text-slate-600 dark:text-slate-300 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Thuế TNCN</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-semibold text-slate-700 dark:text-slate-300 min-w-[125px] border-b border-slate-200 dark:border-slate-700" title="Lương NET = Tổng Gross - BH NLĐ (10.5%) - Thuế TNCN">
                      Lương NET
                    </th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-semibold text-slate-700 dark:text-slate-300 min-w-[130px] whitespace-nowrap border-b border-slate-200 dark:border-slate-700" title="Các khoản tạm ứng lương đã giải ngân trong kỳ (khấu trừ vào lương thực lĩnh)">
                      Tạm Ứng
                    </th>
                    <th className="px-3 py-2.5 text-right pr-3 font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 sticky right-0 z-30 shadow-[-3px_0_6px_-2px_rgba(0,0,0,0.08)] min-w-[135px] whitespace-nowrap border-b border-slate-200 dark:border-slate-700" title="Thực lĩnh chuyển khoản = Lương NET - Tạm ứng kỳ này">
                      Thực Lĩnh
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCalculated.length === 0 ? (
                    <tr>
                      <td colSpan={isAllowanceColumnExpanded ? (isElevated ? 16 : 15) : (isElevated ? 15 : 14)} className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm border-b border-slate-100 dark:border-slate-800">
                        Không tìm thấy nhân sự phù hợp với điều kiện tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredCalculated.map((emp) => {
                      const rowSqlInfo = payrollStatusMap[emp.employeeCode];
                      const rowStatus = rowSqlInfo?.status || "NONE";
                      return (
                      <tr
                        key={emp.employeeCode || emp.rowNumber}
                        onClick={() => setSelectedEmployeeForPayslip(emp)}
                        className="bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer group"
                      >
                        <td className="px-1.5 py-2.5 w-16 min-w-16 text-center font-mono text-[11px] font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 z-20 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.employeeCode}
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[145px] max-w-[185px] truncate font-semibold text-slate-800 dark:text-slate-200 sticky left-16 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] border-b border-slate-100 dark:border-slate-800/80">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="truncate">{formatFullName(emp.fullName)}</span>
                            {emp.contractType === 'PROBATION' || emp.taxCalculationMethod === 'FLAT_10' ? (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/80 shrink-0" title="Thử việc / Vãng lai: Khấu trừ 10% tại nguồn theo Điều 25 TT 111, miễn trích BHXH">
                                Thử việc 10%
                              </span>
                            ) : null}
                            {rowStatus === "PAID" && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300/80 shrink-0" title={rowSqlInfo?.transactionCode ? `Mã GD: ${rowSqlInfo.transactionCode}` : "Đã chi trả lương"}>
                                Đã chi trả
                              </span>
                            )}
                            {rowStatus === "LOCKED" && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 border border-amber-300/80 shrink-0">
                                Đã chốt
                              </span>
                            )}
                            {rowStatus === "DRAFT" && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 border border-blue-300/80 shrink-0">
                                Nháp SQL
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[110px] max-w-[140px] truncate text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/80" title={emp.department}>
                          {emp.department}
                        </td>
                        {isElevated && (
                          <td
                            className="px-2 py-2.5 text-center min-w-[80px] border-b border-slate-100 dark:border-slate-800/80"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                disabled={isCurrentMonthAttendanceLocked || rowStatus === "PAID"}
                                onClick={() => handleOpenEditModal(emp)}
                                title={
                                  rowStatus === "PAID"
                                    ? "Phiếu lương đã chi trả, không thể sửa!"
                                    : isCurrentMonthAttendanceLocked
                                    ? `Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể chỉnh sửa!`
                                    : "Sửa thông tin lương, ngày công & thưởng"
                                }
                                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer active:scale-95"
                              >
                                <PencilSimple size={14} weight="bold" />
                              </button>
                              <button
                                type="button"
                                disabled={isCurrentMonthAttendanceLocked || rowStatus === "PAID"}
                                onClick={() => handleDeleteEmployee(emp)}
                                title={
                                  rowStatus === "PAID"
                                    ? "Phiếu lương đã chi trả, không thể xóa!"
                                    : isCurrentMonthAttendanceLocked
                                    ? `Kỳ lương Tháng ${selectedMonth} đã khóa chốt công. Không thể xóa!`
                                    : "Xóa nhân sự khỏi bảng lương"
                                }
                                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer active:scale-95"
                              >
                                <Trash size={14} weight="bold" />
                              </button>
                              {(rowStatus === "LOCKED" || isDbPeriodLocked) && rowStatus !== "PAID" && emp.finalTakeHome > 0 && (
                                <button
                                  type="button"
                                  disabled={disbursingEmpCode === emp.employeeCode || isDisbursing}
                                  onClick={() => handleDisburseSingleEmployee(emp)}
                                  title={`Chi trả lương ${formatVND(emp.finalTakeHome)} cho ${emp.fullName}`}
                                  className="p-1.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 disabled:opacity-40 transition-all cursor-pointer active:scale-95"
                                >
                                  <Bank size={14} weight="bold" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                        <td 
                          className="px-2 py-2.5 text-center min-w-[90px] font-mono text-[11px] border-b border-slate-100 dark:border-slate-800/80"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/cham-cong?tab=tong-hop-bao-cao&empId=${encodeURIComponent(emp.employeeCode)}`);
                          }}
                        >
                          <span 
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-bold cursor-pointer transition-transform hover:scale-105 active:scale-95 ${
                              (emp.actualWorkDays ?? 26) >= (emp.standardWorkDays ?? 26)
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 hover:bg-emerald-100 dark:hover:bg-emerald-950/70"
                                : (emp.actualWorkDays ?? 0) === 0
                                  ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200/80 dark:border-rose-800/80 hover:bg-rose-100 dark:hover:bg-rose-950/70"
                                  : "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-800/80 hover:bg-amber-100 dark:hover:bg-amber-950/70"
                            }`} 
                            title={`Thực tế: ${emp.actualWorkDays ?? 26} công / Chuẩn: ${emp.standardWorkDays ?? 26} công${emp.isInsuranceExemptDueToUnpaidLeave ? ' (Nghỉ > 14 ngày làm việc - Tạm dừng đóng BHXH theo Khoản 3 Điều 85 Luật BHXH)' : ''} • Bấm để xem chi tiết chấm công`}
                          >
                            <span>{emp.actualWorkDays ?? 26}/{emp.standardWorkDays ?? 26}</span>
                            <ArrowUpRight size={10} weight="bold" className="opacity-70 group-hover:opacity-100 shrink-0" />
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          <div>{formatVND(emp.actualBaseSalary)}</div>
                          {emp.actualBaseSalary !== emp.baseSalary && (
                            <div className="text-[10px] text-slate-400 font-normal" title={`Lương hợp đồng nguyên tháng: ${formatVND(emp.baseSalary)}`}>
                              HĐ: {formatVND(emp.baseSalary)}
                            </div>
                          )}
                        </td>

                        {/* HIỂN THỊ CỤM CỘT PHỤ CẤP & HỖ TRỢ */}
                        {!isAllowanceColumnExpanded ? (
                          <td className="px-2.5 py-2.5 text-right pr-3 min-w-[145px] font-mono tabular-nums text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                            {(emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances)) > 0 ? (
                              <span
                                className="font-semibold text-slate-900 dark:text-white cursor-help"
                                title={
                                  emp.allowanceBreakdown && emp.allowanceBreakdown.length > 0
                                    ? `Bóc tách phụ cấp theo ngày công thực tế (${emp.actualWorkDays ?? 26}/26 công):\n` +
                                      emp.allowanceBreakdown
                                        .map(
                                          (item) =>
                                            `• ${item.name}: ${formatVND(item.totalAmount)} (${
                                              item.taxExemptAmount > 0
                                                ? `Miễn thuế: ${formatVND(item.taxExemptAmount)}`
                                                : "Chịu thuế"
                                            })`
                                        )
                                        .join("\n") +
                                      `\n=> Tổng cộng: ${formatVND(
                                        emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances)
                                      )} (Miễn thuế: ${formatVND(emp.nonTaxableAllowances)} | Chịu thuế: ${formatVND(
                                        emp.taxableAllowances
                                      )})`
                                    : `Tổng phụ cấp: ${formatVND(
                                        emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances)
                                      )}\n• Phụ cấp miễn thuế: ${formatVND(emp.nonTaxableAllowances)}\n• Phụ cấp chịu thuế: ${formatVND(
                                        emp.taxableAllowances
                                      )}`
                                }
                              >
                                {formatVND(emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances))}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">-</span>
                            )}
                            {(emp.attendanceDeductionAmount || 0) > 0 && (
                              <div
                                className="text-[10px] font-sans text-rose-600 dark:text-rose-400 mt-0.5"
                                title={`Đi muộn ${emp.lateCount || 0} lần, Vắng không phép ${emp.unexcusedAbsenceDays || 0} ngày`}
                              >
                                -{formatVND(emp.attendanceDeductionAmount || 0)} CC
                              </div>
                            )}
                          </td>
                        ) : (
                          <>
                            <td className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 bg-emerald-50/20 dark:bg-emerald-950/10 border-b border-slate-100 dark:border-slate-800/80">
                              {emp.nonTaxableAllowances > 0 ? formatVND(emp.nonTaxableAllowances) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                            </td>
                            <td className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] font-mono tabular-nums text-purple-700 dark:text-purple-400 bg-purple-50/20 dark:bg-purple-950/10 border-b border-slate-100 dark:border-slate-800/80">
                              {emp.taxableAllowances > 0 ? formatVND(emp.taxableAllowances) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                              {(emp.attendanceDeductionAmount || 0) > 0 && (
                                <div
                                  className="text-[10px] font-sans text-rose-600 dark:text-rose-400 mt-0.5"
                                  title={`Đi muộn ${emp.lateCount || 0} lần, Vắng không phép ${emp.unexcusedAbsenceDays || 0} ngày`}
                                >
                                  -{formatVND(emp.attendanceDeductionAmount || 0)} CC
                                </div>
                              )}
                            </td>
                          </>
                        )}

                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.totalOTAmount > 0 || (emp.nightAllowanceAmount || 0) > 0 ? (
                            <div
                              title={[
                                emp.totalOTAmount > 0 ? `OT: ${formatVND(emp.totalOTAmount)} (Miễn thuế: ${formatVND(emp.otExemptAmount)})` : "",
                                (emp.nightAllowanceAmount || 0) > 0 ? `Phụ cấp đêm 22h-06h (+30%): ${emp.nightHours || 0}h = ${formatVND(emp.nightAllowanceAmount || 0)} (Miễn thuế)` : "",
                              ].filter(Boolean).join(" • ")}
                            >
                              {emp.totalOTAmount > 0 ? (
                                <span>{formatVND(emp.totalOTAmount)}</span>
                              ) : null}
                              {(emp.nightAllowanceAmount || 0) > 0 && (
                                <div className="text-[10px] font-sans font-semibold text-purple-700 dark:text-purple-400">
                                  +{formatVND(emp.nightAllowanceAmount || 0)} Đêm 30%
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[115px] font-mono tabular-nums text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.bonusAmount && emp.bonusAmount > 0 ? (
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400" title="Thưởng hiệu quả / KPI (chịu thuế TNCN, không trích BHXH)">
                              {formatVND(emp.bonusAmount)}
                            </span>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-semibold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.grossSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[130px] font-mono tabular-nums text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.isInsuranceExemptDueToUnpaidLeave ? (
                            <span
                              className="inline-flex flex-col items-end cursor-help"
                              title="Khoản 3 Điều 85 Luật BHXH & QĐ 595/QĐ-BHXH: Nghỉ việc không hưởng lương từ 14 ngày làm việc trở lên trong tháng thì không đóng BHXH, BHYT, BHTN tháng này."
                            >
                              <span className="text-slate-500 dark:text-slate-400 font-semibold">0 đ</span>
                              <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold">Nghỉ &gt; 14d (Miễn BH)</span>
                            </span>
                          ) : emp.taxCalculationMethod === "FLAT_10" ? (
                            <span
                              className="inline-flex flex-col items-end cursor-help"
                              title="Hợp đồng thử việc / vãng lai dưới 3 tháng: Không thuộc diện tham gia BHXH bắt buộc"
                            >
                              <span className="text-slate-400 dark:text-slate-500">0 đ</span>
                              <span className="text-[9px] text-slate-400 font-normal">Thử việc (Miễn BH)</span>
                            </span>
                          ) : emp.totalInsuranceEmployee > 0 ? (
                            formatVND(emp.totalInsuranceEmployee)
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-1.5 py-2.5 text-center w-16 min-w-16 text-slate-700 dark:text-slate-300 font-mono tabular-nums border-b border-slate-100 dark:border-slate-800/80">
                          {emp.dependentsCount}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.pitAmount > 0 ? (
                            <div>
                              <span>{formatVND(emp.pitAmount)}</span>
                              {emp.taxCalculationMethod === "FLAT_10" && (
                                <span className="block text-[9px] font-normal text-amber-600 dark:text-amber-400">
                                  (10% vãng lai)
                                </span>
                              )}
                            </div>
                          ) : emp.grossSalary > 0 ? (
                            <div
                              className="cursor-help"
                              title={`Căn cứ Luật Thuế TNCN & TT 111/2013/TT-BTC:\n• Tổng thu nhập Gross: ${formatVND(emp.grossSalary)}\n• Giảm trừ bản thân: 11.000.000 đ/tháng${emp.dependentsCount > 0 ? `\n• Giảm trừ người phụ thuộc (${emp.dependentsCount} người): ${formatVND(emp.dependentsCount * 4400000)}` : ""}${emp.nonTaxableAllowances > 0 ? `\n• Phụ cấp miễn thuế: ${formatVND(emp.nonTaxableAllowances)}` : ""}${emp.otExemptAmount > 0 ? `\n• OT làm thêm giờ miễn thuế: ${formatVND(emp.otExemptAmount)}` : ""}\n=> Thu nhập tính thuế ≤ 0 đ (Thuế TNCN = 0 đ)`}
                            >
                              <span className="text-slate-400 dark:text-slate-500 font-normal">0 đ</span>
                              <span className="block text-[9px] text-slate-400 dark:text-slate-500 font-normal">
                                (Miễn thuế)
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.netSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[130px] whitespace-nowrap font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.advanceAmount > 0 ? (
                            <div>
                              <div>{formatVND(emp.advanceAmount)}</div>
                              {(() => {
                                const baseEarned = emp.actualBaseSalary !== undefined ? emp.actualBaseSalary : (emp.baseSalary || 0);
                                if (emp.actualWorkDays === 0 || baseEarned === 0) {
                                  return (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 px-1 py-0.2 rounded-xs mt-0.5"
                                      title="Cảnh báo kiểm soát dòng tiền: Nhân viên có 0 ngày công thực tế trong tháng nhưng phát sinh tạm ứng lương. Cần thu hồi gấp hoặc đối soát lại ngày công!"
                                    >
                                      <AlertTriangle size={9} weight="fill" className="shrink-0" />
                                      <span>0 công (Âm lương)</span>
                                    </span>
                                  );
                                }
                                if (baseEarned > 0 && emp.advanceAmount > baseEarned * 0.7) {
                                  const ratio = Math.round((emp.advanceAmount / baseEarned) * 100);
                                  return (
                                    <span
                                      className="inline-flex items-center gap-0.5 text-[9px] font-bold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-800 px-1 py-0.2 rounded-xs mt-0.5"
                                      title={`Cảnh báo Quản trị dòng tiền: Tạm ứng chiếm ${ratio}% lương công tích lũy (vượt trần an toàn 70%). Rủi ro nợ khó đòi nếu nhân sự nghỉ việc!`}
                                    >
                                      <AlertTriangle size={9} weight="fill" className="shrink-0" />
                                      <span>{ratio}% công (&gt; 70%)</span>
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td 
                          className={`px-3 py-2.5 text-right pr-3 sticky right-0 z-20 shadow-[-3px_0_6px_-2px_rgba(0,0,0,0.08)] font-mono tabular-nums font-bold whitespace-nowrap min-w-[135px] border-b border-slate-100 dark:border-slate-800/80 cursor-help ${
                            emp.isNegativeTakeHome
                              ? "bg-rose-50 dark:bg-rose-950 group-hover:bg-rose-100 dark:group-hover:bg-rose-900 text-rose-600 dark:text-rose-400"
                              : "bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 text-emerald-600 dark:text-emerald-400"
                          }`}
                          title={`Quy tắc chốt: Lương NET ${formatVND(emp.netSalary)} - Tạm ứng ${formatVND(emp.advanceAmount)} = Thực lĩnh ${formatVND(emp.finalTakeHome)}`}
                        >
                          <div>{formatVND(emp.finalTakeHome)}</div>
                          {emp.isNegativeTakeHome ? (
                            <div className="text-[10px] font-bold text-red-500 dark:text-red-400 tracking-tight">
                              Nợ lương kỳ sau
                            </div>
                          ) : emp.advanceAmount > 0 ? (
                            <div className="text-[9.5px] font-medium text-amber-600 dark:text-amber-400/90 tracking-tight" title={`Đã khấu trừ tạm ứng: ${formatVND(emp.advanceAmount)}`}>
                              (-{formatVND(emp.advanceAmount)} tạm ứng)
                            </div>
                          ) : null}
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredCalculated.length > 0 && activeSummary && (
                  <tfoot className="bg-slate-50 dark:bg-slate-800/90 font-bold border-t-2 border-slate-300 dark:border-slate-700">
                    <tr>
                      <td className="px-1.5 py-3 w-16 min-w-16 text-center font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 sticky left-0 bg-slate-100 dark:bg-slate-800 z-20 border-t-2 border-slate-300 dark:border-slate-700">
                        Tổng
                      </td>
                      <td className="px-2.5 py-3 min-w-[145px] max-w-[185px] font-bold text-slate-800 dark:text-slate-200 sticky left-16 bg-slate-100 dark:bg-slate-800 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] border-t-2 border-slate-300 dark:border-slate-700 truncate">
                        {filteredCalculated.length} nhân sự
                      </td>
                      <td className="px-2.5 py-3 min-w-[110px] max-w-[140px] border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"></td>
                      {isElevated && (
                        <td className="px-2 py-3 min-w-[80px] border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"></td>
                      )}
                      <td className="px-2 py-3 text-center min-w-[90px] font-mono text-[11px] font-bold text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50" title="Tổng ngày công thực tế của các nhân sự hiển thị">
                        {filteredCalculated.reduce((acc, item) => acc.plus(new Decimal(item.actualWorkDays ?? 0)), new Decimal(0)).toDecimalPlaces(1).toNumber()} công
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalActualBaseSalary || activeSummary.totalBaseSalary)}
                      </td>

                      {!isAllowanceColumnExpanded ? (
                        <td className="px-2.5 py-3 text-right pr-3 min-w-[145px] font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                          {formatVND(activeSummary.totalAllowances)}
                        </td>
                      ) : (
                        <>
                          <td className="px-2.5 py-3 text-right pr-3 min-w-[135px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 border-t-2 border-slate-300 dark:border-slate-700 bg-emerald-50/50 dark:bg-emerald-950/30">
                            {formatVND(activeSummary.totalTaxExemptAllowances)}
                          </td>
                          <td className="px-2.5 py-3 text-right pr-3 min-w-[135px] font-mono tabular-nums font-bold text-purple-700 dark:text-purple-400 border-t-2 border-slate-300 dark:border-slate-700 bg-purple-50/50 dark:bg-purple-950/30">
                            {formatVND(activeSummary.totalTaxableAllowances)}
                          </td>
                        </>
                      )}

                      <td className="px-2.5 py-3 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200 border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        <div>{formatVND(activeSummary.totalOTAmount)}</div>
                        {(activeSummary.totalNightAllowance || 0) > 0 && (
                          <div className="text-[10px] font-sans font-semibold text-purple-700 dark:text-purple-400">
                            +{formatVND(activeSummary.totalNightAllowance || 0)} Đêm 30%
                          </div>
                        )}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[115px] font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400 border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalBonus)}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[125px] font-mono tabular-nums font-extrabold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                        {formatVND(activeSummary.totalGross)}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[130px] font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalEmployeeInsurance)}
                      </td>
                      <td className="px-1.5 py-3 text-center w-16 min-w-16 font-mono font-bold text-slate-700 dark:text-slate-300 border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {filteredCalculated.reduce((acc, item) => acc.plus(new Decimal(item.dependentsCount || 0)), new Decimal(0)).toNumber()}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalPIT)}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalNet)}
                      </td>
                      <td className="px-2.5 py-3 text-right pr-3 min-w-[130px] whitespace-nowrap font-mono tabular-nums font-bold text-slate-900 dark:text-white border-t-2 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                        {formatVND(activeSummary.totalAdvance)}
                      </td>
                      <td className="px-3 py-3 text-right pr-3 sticky right-0 z-20 shadow-[-3px_0_6px_-2px_rgba(0,0,0,0.08)] bg-slate-100 dark:bg-slate-800 font-mono tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap min-w-[135px] border-t-2 border-slate-300 dark:border-slate-700">
                        {formatVND(activeSummary.totalFinalTakeHome)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

        {/* MODAL XEM PHIẾU LƯƠNG CÁ NHÂN CHI TIẾT (PAYSLIP GROSS - NET) */}
        {selectedEmployeeForPayslip && (
          <div className="payslip-modal-backdrop fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 print:static print:inset-auto print:z-auto print:bg-transparent print:backdrop-blur-none print:p-0 print:m-0 print:block print:w-full print:h-auto print:overflow-visible">
            <div id="payslip-modal-printable" className="printable-payslip payslip-modal-content bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150 print:border-none print:shadow-none print:rounded-none print:max-w-none print:w-full print:max-h-none print:h-auto print:overflow-visible print:p-2 print:m-0 print:gap-3.5 print:bg-white print:text-slate-900 print:animate-none print:transform-none print:opacity-100">
                {/* Modal Header */}
                <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:pb-2">
                  <div className="flex items-center gap-3">
                    <span className="p-2.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-2xl shadow-xs">
                      <FileText size={24} weight="duotone" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                          Phiếu Lương Chi Tiết Gross - Net
                        </h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                          Tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 mt-1">
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {formatFullName(selectedEmployeeForPayslip.fullName)} ({selectedEmployeeForPayslip.employeeCode})
                        </span>
                        <span>• {selectedEmployeeForPayslip.department}</span>
                        <span>• {selectedEmployeeForPayslip.position || "Nhân viên"}</span>
                        {selectedEmployeeForPayslip.contractType === 'PROBATION' || selectedEmployeeForPayslip.taxCalculationMethod === 'FLAT_10' ? (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-amber-50/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                            Thử việc / Vãng lai (10%)
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            HĐ chính thức
                          </span>
                        )}
                        {selectedEmployeeForPayslip.isInsuranceExemptDueToUnpaidLeave && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                            Nghỉ ≥14d (Miễn BH)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedEmployeeForPayslip(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors print:hidden"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Payslip Waterfall Body */}
                {(() => {
                  const actualWorkDays = selectedEmployeeForPayslip.actualWorkDays !== undefined ? selectedEmployeeForPayslip.actualWorkDays : 26;
                  const standardWorkDays = selectedEmployeeForPayslip.standardWorkDays || 26;
                  const paidLeaveDays = selectedEmployeeForPayslip.paidLeaveDays || 0;
                  const unpaidLeaveDays = selectedEmployeeForPayslip.unpaidLeaveDays || 0;
                  const totalPaidDays = Math.round((actualWorkDays + paidLeaveDays) * 10) / 10;
                  const actualWorkHours = selectedEmployeeForPayslip.actualWorkHours !== undefined ? selectedEmployeeForPayslip.actualWorkHours : Math.round(actualWorkDays * 8 * 10) / 10;
                  const otNormalHours = selectedEmployeeForPayslip.otNormalHours ?? 0;
                  const otWeekendHours = selectedEmployeeForPayslip.otWeekendHours ?? 0;
                  const otHolidayHours = selectedEmployeeForPayslip.otHolidayHours ?? 0;
                  const nightHours = selectedEmployeeForPayslip.nightHours ?? 0;
                  const nightAllowanceAmount = selectedEmployeeForPayslip.nightAllowanceAmount ?? 0;
                  const otNightNormalHours = selectedEmployeeForPayslip.otNightNormalHours ?? 0;
                  const otNightWeekendHours = selectedEmployeeForPayslip.otNightWeekendHours ?? 0;
                  const otNightHolidayHours = selectedEmployeeForPayslip.otNightHolidayHours ?? 0;
                  const totalOTHours =
                    selectedEmployeeForPayslip.totalOTHours ??
                    (otNormalHours +
                      otWeekendHours +
                      otHolidayHours +
                      otNightNormalHours +
                      otNightWeekendHours +
                      otNightHolidayHours);
                  const totalWorkHours = selectedEmployeeForPayslip.totalWorkHours ?? Math.round((actualWorkHours + totalOTHours) * 10) / 10;
                  const actualBaseSalary = selectedEmployeeForPayslip.actualBaseSalary ?? selectedEmployeeForPayslip.baseSalary;
                  const isProbation = selectedEmployeeForPayslip.contractType === 'PROBATION' || selectedEmployeeForPayslip.taxCalculationMethod === 'FLAT_10';
                  const isInsuranceExempt = selectedEmployeeForPayslip.isInsuranceExemptDueToUnpaidLeave || isProbation;

                  return (
                    <div className="flex flex-col gap-4 text-xs print:gap-2">
                      {/* Khối I: Thu nhập Gross */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 print:p-2.5 print:border-slate-300 print:rounded-xl print:bg-white">
                        <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700 print:mb-1.5 print:pb-1">
                          <span>I. TỔNG THU NHẬP GROSS</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {formatVND(selectedEmployeeForPayslip.grossSalary)}
                          </span>
                        </div>

                        {/* THẺ THỐNG KÊ TỔNG GIỜ LÀM VIỆC & SỐ GIỜ TĂNG CA & ĐƠN GIÁ */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 bg-white dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-700/60 mb-3 shadow-2xs print:p-2 print:mb-2 print:gap-1.5">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Tổng giờ làm việc
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Clock size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              <span className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                                {totalWorkHours} <span className="text-xs font-normal text-slate-500">giờ</span>
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              {actualWorkDays} ngày công ({actualWorkHours}h chuẩn)
                            </span>
                          </div>

                          <div className="flex flex-col">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Số giờ tăng ca (OT)
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Timer size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              <span className="text-sm font-bold font-mono text-slate-900 dark:text-white">
                                {totalOTHours} <span className="text-xs font-normal text-slate-500">giờ</span>
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                              {totalOTHours > 0 ? `Thường: ${otNormalHours}h • Nghỉ: ${otWeekendHours}h${otHolidayHours > 0 ? ` • Lễ: ${otHolidayHours}h` : ''}` : "Không phát sinh OT"}
                            </span>
                          </div>

                          <div className="flex flex-col col-span-2 sm:col-span-1 border-t sm:border-t-0 sm:border-l border-slate-100 dark:border-slate-800 pt-2 sm:pt-0 sm:pl-3">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Đơn giá lương giờ
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Coins size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              <span className="text-sm font-bold text-slate-900 dark:text-white font-mono">
                                {formatVND(selectedEmployeeForPayslip.hourlyRate)}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              Chuẩn {standardWorkDays * 8}h / tháng
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2.5 text-slate-600 dark:text-slate-300">
                          <div>
                            <div className="flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                              <span>1. Lương cơ bản theo ngày công thực tế:</span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">{formatVND(actualBaseSalary)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pl-2 mt-0.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium text-[10px]">
                                <CalendarCheck size={12} className="shrink-0 text-slate-500" />
                                {paidLeaveDays > 0 ? (
                                  <>Tổng {totalPaidDays}/{standardWorkDays} công tính lương ({actualWorkDays} thực tế + {paidLeaveDays} phép năm)</>
                                ) : (
                                  <>{actualWorkDays}/{standardWorkDays} công ({actualWorkHours} giờ)</>
                                )}
                              </span>
                              {unpaidLeaveDays > 0 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-medium text-[10px]">
                                  {unpaidLeaveDays} nghỉ không lương
                                </span>
                              )}
                              <span>• Lương HĐ: <strong className="font-mono text-slate-700 dark:text-slate-300">{formatVND(selectedEmployeeForPayslip.baseSalary)}</strong></span>
                            </div>
                          </div>

                          {/* CỤM PHỤ CẤP & HỖ TRỢ THEO 3 NHÓM CHUẨN THUẾ & BHXH */}
                          <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-2">
                            <div className="flex justify-between items-baseline font-bold text-slate-900 dark:text-white">
                              <div>
                                <span>2. Phụ cấp &amp; Hỗ trợ (Tổng cộng):</span>
                                
                              </div>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {formatVND(selectedEmployeeForPayslip.totalAllowances ?? (selectedEmployeeForPayslip.taxableAllowances + selectedEmployeeForPayslip.nonTaxableAllowances))}
                              </span>
                            </div>

                            {(() => {
                              // Danh mục Nhóm 1: Miễn thuế
                              const exemptCatalog = FULL_ALLOWANCE_OPTIONS.filter((o) => o.category === "tax_exempt");
                              const extraExempt = (selectedEmployeeForPayslip.allowanceBreakdown || [])
                                .filter((a) => a.category === "tax_exempt" && !exemptCatalog.some((c) => c.code === a.code))
                                .map((a) => ({
                                  code: a.code,
                                  name: a.name,
                                  category: "tax_exempt" as const,
                                  defaultAmount: a.totalAmount,
                                  legalBasis: a.note || "",
                                  description: a.note || "",
                                }));
                              const allGroup1 = [...exemptCatalog, ...extraExempt];

                              // Danh mục Nhóm 2: Chịu thuế
                              const taxableCatalog = FULL_ALLOWANCE_OPTIONS.filter((o) => o.category === "taxable");
                              const extraTaxable = (selectedEmployeeForPayslip.allowanceBreakdown || [])
                                .filter((a) => a.category === "taxable" && !taxableCatalog.some((c) => c.code === a.code))
                                .map((a) => ({
                                  code: a.code,
                                  name: a.name,
                                  category: "taxable" as const,
                                  defaultAmount: a.totalAmount,
                                  isInsuranceSubject: a.isInsuranceSubject,
                                  legalBasis: a.note || "",
                                  description: a.note || "",
                                }));
                              const allGroup2 = [...taxableCatalog, ...extraTaxable];

                              return (
                                <>
                                  {/* NHÓM 1: CÁC PHỤ CẤP MIỄN THUẾ TNCN */}
                                  <div className={`pl-2 space-y-1 ${selectedEmployeeForPayslip.nonTaxableAllowances === 0 ? "print:hidden" : ""}`}>
                                    <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                                      <span className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                        <span>Nhóm 1: Phụ cấp miễn thuế TNCN (Ăn trưa, ĐT, Trang phục, Xăng xe, Nhà ở...):</span>
                                      </span>
                                      <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatVND(selectedEmployeeForPayslip.nonTaxableAllowances)}</span>
                                    </div>

                                    <div className="pl-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {allGroup1.map((item) => {
                                        const activeDetail = selectedEmployeeForPayslip.allowanceBreakdown?.find(
                                          (b) => b.code === item.code && b.totalAmount > 0
                                        );
                                        const isChecked = !!activeDetail;
                                        const currentAmount = activeDetail ? activeDetail.totalAmount : 0;
                                        const excessTaxable = activeDetail?.excessTaxableAmount || 0;

                                        return (
                                          <label
                                            key={item.code}
                                            className={`flex flex-col justify-between p-1.5 px-2 rounded-xl border transition-all cursor-pointer select-none ${
                                              isChecked
                                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-2xs print:p-1"
                                                : "bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800/60 opacity-70 hover:opacity-100 hover:bg-slate-100/60 print:hidden"
                                            } ${!isChecked ? "print:hidden" : ""}`}
                                          >
                                            {/* Hàng 1: Checkbox + Micro-Icon + Tên phụ cấp đầy đủ */}
                                            <div className="flex items-start gap-1.5 min-w-0">
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                disabled={isCurrentMonthAttendanceLocked}
                                                onChange={(e) =>
                                                  handleToggleEmployeeAllowance(
                                                    selectedEmployeeForPayslip.employeeCode,
                                                    item.code,
                                                    e.target.checked
                                                  )
                                                }
                                                className="w-3.5 h-3.5 mt-0.5 rounded text-slate-900 focus:ring-slate-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-slate-900 dark:accent-white shrink-0 print:hidden"
                                              />
                                              <div className="mt-0.5">{getAllowanceMicroIcon(item.code)}</div>
                                              <span
                                                className={`text-[11px] leading-tight break-words flex-1 ${
                                                  isChecked
                                                    ? "font-semibold text-slate-800 dark:text-slate-200"
                                                    : "text-slate-600 dark:text-slate-400"
                                                }`}
                                              >
                                                {item.name}
                                              </span>
                                            </div>

                                            {/* Hàng 2: Trạng thái miễn thuế & Số tiền thực tính / Định mức */}
                                            <div className="flex items-center justify-between pl-5 mt-1 text-[10px]">
                                              {excessTaxable > 0 ? (
                                                <span className="text-[9px] text-rose-500 font-medium">
                                                  (Vượt trần: +{formatVND(excessTaxable)})
                                                </span>
                                              ) : item.code === "MEAL" && isChecked && actualWorkDays < standardWorkDays ? (
                                                <span className="text-[9px] text-emerald-700 dark:text-emerald-400 font-medium">
                                                  Miễn thuế ({actualWorkDays}/{standardWorkDays} công thực tế)
                                                </span>
                                              ) : (
                                                <span className="text-[9px] text-slate-400 dark:text-slate-500">Miễn thuế TNCN</span>
                                              )}
                                              <div className="font-mono text-right pl-1">
                                                {isChecked ? (
                                                  <span className="font-bold text-slate-900 dark:text-white">
                                                    {formatVND(currentAmount)}
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400 dark:text-slate-500 italic">
                                                    Định mức: {formatVND(item.defaultAmount)}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* NHÓM 2: PHỤ CẤP THEO HIỆU SUẤT & PHÚC LỢI (CHỊU THUẾ TNCN) */}
                                  <div className={`pl-2 space-y-1 pt-1 ${selectedEmployeeForPayslip.taxableAllowances === 0 ? "print:hidden" : ""}`}>
                                    <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                                      <span className="flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                        <span>Nhóm 2: Phụ cấp hiệu suất &amp; phúc lợi (Chịu thuế TNCN):</span>
                                      </span>
                                      <span className="font-mono font-semibold text-slate-900 dark:text-white">{formatVND(selectedEmployeeForPayslip.taxableAllowances)}</span>
                                    </div>

                                    <div className="pl-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {allGroup2.map((item) => {
                                        const activeDetail = selectedEmployeeForPayslip.allowanceBreakdown?.find(
                                          (b) => b.code === item.code && b.totalAmount > 0
                                        );
                                        const isChecked = !!activeDetail;
                                        const currentAmount = activeDetail ? activeDetail.totalAmount : 0;
                                        const isInsurance = item.isInsuranceSubject || activeDetail?.isInsuranceSubject;

                                        return (
                                          <label
                                            key={item.code}
                                            className={`flex flex-col justify-between p-1.5 px-2 rounded-xl border transition-all cursor-pointer select-none ${
                                              isChecked
                                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-2xs print:p-1"
                                                : "bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800/60 opacity-70 hover:opacity-100 hover:bg-slate-100/60 print:hidden"
                                            } ${!isChecked ? "print:hidden" : ""}`}
                                          >
                                            {/* Hàng 1: Checkbox + Micro-Icon + Tên phụ cấp đầy đủ */}
                                            <div className="flex items-start gap-1.5 min-w-0">
                                              <input
                                                type="checkbox"
                                                checked={isChecked}
                                                disabled={isCurrentMonthAttendanceLocked}
                                                onChange={(e) =>
                                                  handleToggleEmployeeAllowance(
                                                    selectedEmployeeForPayslip.employeeCode,
                                                    item.code,
                                                    e.target.checked
                                                  )
                                                }
                                                className="w-3.5 h-3.5 mt-0.5 rounded text-slate-900 focus:ring-slate-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-slate-900 dark:accent-white shrink-0 print:hidden"
                                              />
                                              <div className="mt-0.5">{getAllowanceMicroIcon(item.code)}</div>
                                              <span
                                                className={`text-[11px] leading-tight break-words flex-1 ${
                                                  isChecked
                                                    ? "font-semibold text-slate-800 dark:text-slate-200"
                                                    : "text-slate-600 dark:text-slate-400"
                                                }`}
                                              >
                                                {item.name}
                                              </span>
                                            </div>

                                            {/* Hàng 2: Badge Đóng BHXH / Phân loại & Số tiền */}
                                            <div className="flex items-center justify-between pl-5 mt-1 text-[10px]">
                                              {item.code === "ATTENDANCE" && (selectedEmployeeForPayslip.attendanceDeductionAmount || 0) > 0 ? (
                                                <span className="text-[9px] text-rose-600 dark:text-rose-400 font-medium">
                                                  Trừ {formatVND(selectedEmployeeForPayslip.attendanceDeductionAmount || 0)}
                                                  {` (${[
                                                    (selectedEmployeeForPayslip.lateCount || 0) > 0 ? `Muộn ${selectedEmployeeForPayslip.lateCount}l` : "",
                                                    (selectedEmployeeForPayslip.unexcusedAbsenceDays || 0) > 0 ? `Vắng KP ${selectedEmployeeForPayslip.unexcusedAbsenceDays}d` : "",
                                                  ].filter(Boolean).join(", ")})`}
                                                </span>
                                              ) : isInsurance ? (
                                                <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                  Đóng BHXH
                                                </span>
                                              ) : (
                                                <span className="text-[9px] text-slate-400 dark:text-slate-500">Chịu thuế TNCN</span>
                                              )}
                                              <div className="font-mono text-right pl-1">
                                                {isChecked ? (
                                                  <span className="font-bold text-slate-900 dark:text-white">
                                                    {formatVND(currentAmount)}
                                                  </span>
                                                ) : (
                                                  <span className="text-slate-400 dark:text-slate-500 italic">
                                                    Định mức: {formatVND(item.defaultAmount)}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  </div>
                                </>
                              );
                            })()}
                          </div>

                          {/* NHÓM 3: TIỀN LÀM THÊM GIỜ & LÀM ĐÊM (OT) */}
                          <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1.5">
                            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                              <span className="flex items-center gap-1.5">
                                <Timer size={14} className="text-slate-500 shrink-0" />
                                <span>3. Nhóm 3: Tiền làm thêm giờ (OT 150%-390%) &amp; Làm đêm (+30%):</span>
                                <span className="ml-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  {totalOTHours}h OT{nightHours > 0 ? ` • ${nightHours}h đêm` : ""}
                                </span>
                              </span>
                              <span className="font-mono font-medium">
                                {formatVND(new Decimal(selectedEmployeeForPayslip.totalOTAmount || 0).plus(nightAllowanceAmount).round().toNumber())}
                              </span>
                            </div>

                            {selectedEmployeeForPayslip.totalOTAmount > 0 || totalOTHours > 0 || nightHours > 0 || nightAllowanceAmount > 0 ? (
                              <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
                                {nightHours > 0 && (
                                  <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[10px]">
                                    <span>Phụ cấp làm việc ban đêm 22h-06h (+30% BLLĐ, miễn thuế):</span>
                                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                                      {nightHours} giờ • {formatVND(nightAllowanceAmount)}
                                    </span>
                                  </div>
                                )}
                                {/* Khối bóc tách chi tiết số giờ tăng ca theo quy định */}
                                {(selectedEmployeeForPayslip.totalOTAmount > 0 || totalOTHours > 0) && (
                                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs text-[10px]">
                                    <div>
                                      <span className="text-slate-500">Ngày thường (150%): </span>
                                      <strong className="font-mono text-amber-900 dark:text-amber-300">{otNormalHours} giờ</strong>
                                      {selectedEmployeeForPayslip.otNormalAmount > 0 && (
                                        <div className="font-mono text-[9px] text-slate-500">
                                          {formatVND(selectedEmployeeForPayslip.otNormalAmount)}
                                        </div>
                                      )}
                                    </div>
                                    <div>
                                      <span className="text-slate-500">Ngày nghỉ (200%): </span>
                                      <strong className="font-mono text-amber-900 dark:text-amber-300">{otWeekendHours} giờ</strong>
                                      {selectedEmployeeForPayslip.otWeekendAmount > 0 && (
                                        <div className="font-mono text-[9px] text-slate-500">
                                          {formatVND(selectedEmployeeForPayslip.otWeekendAmount)}
                                        </div>
                                      )}
                                    </div>
                                    <div>
                                      <span className="text-slate-500">Ngày lễ (300%): </span>
                                      <strong className="font-mono text-amber-900 dark:text-amber-300">{otHolidayHours} giờ</strong>
                                      {selectedEmployeeForPayslip.otHolidayAmount > 0 && (
                                        <div className="font-mono text-[9px] text-slate-500">
                                          {formatVND(selectedEmployeeForPayslip.otHolidayAmount)}
                                        </div>
                                      )}
                                    </div>
                                    {otNightNormalHours > 0 && (
                                      <div>
                                        <span className="text-slate-500">OT Đêm thường (210%): </span>
                                        <strong className="font-mono text-amber-900 dark:text-amber-300">{otNightNormalHours} giờ</strong>
                                        {(selectedEmployeeForPayslip.otNightNormalAmount || 0) > 0 && (
                                          <div className="font-mono text-[9px] text-slate-500">
                                            {formatVND(selectedEmployeeForPayslip.otNightNormalAmount || 0)}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    {otNightWeekendHours > 0 && (
                                      <div>
                                        <span className="text-slate-500">OT Đêm nghỉ (270%): </span>
                                        <strong className="font-mono text-amber-900 dark:text-amber-300">{otNightWeekendHours} giờ</strong>
                                        {(selectedEmployeeForPayslip.otNightWeekendAmount || 0) > 0 && (
                                          <div className="font-mono text-[9px] text-slate-500">
                                            {formatVND(selectedEmployeeForPayslip.otNightWeekendAmount || 0)}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                    {otNightHolidayHours > 0 && (
                                      <div>
                                        <span className="text-slate-500">OT Đêm lễ (390%): </span>
                                        <strong className="font-mono text-amber-900 dark:text-amber-300">{otNightHolidayHours} giờ</strong>
                                        {(selectedEmployeeForPayslip.otNightHolidayAmount || 0) > 0 && (
                                          <div className="font-mono text-[9px] text-slate-500">
                                            {formatVND(selectedEmployeeForPayslip.otNightHolidayAmount || 0)}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="flex justify-between">
                                  <span>• Phần trả theo giờ bình thường (chịu thuế TNCN):</span>
                                  <span className="font-mono">{formatVND(selectedEmployeeForPayslip.otTaxableAmount)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                                  <span>• Phần chênh OT &amp; Làm đêm (MIỄN THUẾ TNCN theo Điều 9 TT 111/2013):</span>
                                  <span className="font-mono">
                                    {formatDeductionVND(new Decimal(selectedEmployeeForPayslip.otExemptAmount || 0).plus(nightAllowanceAmount).round().toNumber())}
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="pl-4 text-[11px] text-slate-400 flex items-center gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                <span>Số giờ tăng ca: <strong className="text-slate-600 dark:text-slate-400">0 giờ</strong> • Không phát sinh giờ làm thêm trong kỳ</span>
                              </div>
                            )}
                          </div>

                          {/* NHÓM 4: THƯỞNG HIỆU QUẢ CÔNG VIỆC / KPI (NẾU CÓ) */}
                          {selectedEmployeeForPayslip.bonusAmount !== undefined && selectedEmployeeForPayslip.bonusAmount > 0 && (
                            <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1">
                              <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span>4. Thưởng hiệu quả / KPI / Dự án:</span>
                                  <span className="text-[10px] font-normal text-slate-500">(Tính thuế TNCN, không trích BHXH)</span>
                                </span>
                                <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                                  {formatVND(selectedEmployeeForPayslip.bonusAmount)}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Khối II: Các khoản giảm trừ theo luật */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 print:p-2.5 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:rounded-xl print:bg-white">
                        <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700 print:mb-1 print:pb-1">
                          <span>II. BẢO HIỂM NLĐ &amp; NGHĨA VỤ THUẾ TNCN</span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {formatDeductionVND(selectedEmployeeForPayslip.totalInsuranceEmployee + selectedEmployeeForPayslip.pitAmount)}
                          </span>
                        </div>



                        {isProbation && (
                          <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2 mb-2.5 print:p-2 print:mb-1.5">
                            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                            <div>
                              <div className="font-bold">Hợp đồng Thử việc / Vãng lai dưới 3 tháng:</div>
                              <div>Không thuộc đối tượng tham gia BHXH bắt buộc. Khấu trừ thuế TNCN 10% tại nguồn theo Điều 25 Thông tư 111/2013/TT-BTC đối với thu nhập từ 2.000.000đ trở lên. Không áp dụng giảm trừ gia cảnh người phụ thuộc.</div>
                            </div>
                          </div>
                        )}

                        <div className="space-y-1.5 text-slate-600 dark:text-slate-300 print:space-y-1">
                          <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold">
                            <span>Tổng bảo hiểm bắt buộc NLĐ đóng (10.5%):</span>
                            <span className="font-mono">
                              {isInsuranceExempt ? "0 đ (Miễn đóng BH)" : formatDeductionVND(selectedEmployeeForPayslip.totalInsuranceEmployee)}
                            </span>
                          </div>

                          {!isInsuranceExempt && (
                            <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                              <div className="flex justify-between">
                                <span>• BHXH (8%):</span>
                                <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.bhxhEmployee)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>• BHYT (1.5%):</span>
                                <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.bhytEmployee)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>• BHTN (1%):</span>
                                <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.bhtnEmployee)}</span>
                              </div>
                            </div>
                          )}

                          <div className="flex justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                            <span className="flex items-center gap-1.5 flex-wrap">
                              <span>Thu nhập chịu thuế (TNCT):</span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                                (Gross {formatVND(selectedEmployeeForPayslip.grossSalary)} - Miễn thuế {formatVND(selectedEmployeeForPayslip.nonTaxableAllowances + (selectedEmployeeForPayslip.otExemptAmount || 0))})
                              </span>
                            </span>
                            <span className="font-mono">{formatVND(selectedEmployeeForPayslip.taxableIncome)}</span>
                          </div>

                          {isProbation ? (
                            <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                              <span>Giảm trừ gia cảnh bản thân &amp; người phụ thuộc:</span>
                              <span className="font-mono">0 đ (Không áp dụng HĐ Thử việc / Vãng lai)</span>
                            </div>
                          ) : (
                            <>
                              <div className="flex justify-between">
                                <span>Giảm trừ gia cảnh bản thân:</span>
                                <span className="font-mono">{formatVND(selectedEmployeeForPayslip.personalDeduction)}</span>
                              </div>
                              <div className="flex justify-between">
                                <span>Giảm trừ {selectedEmployeeForPayslip.dependentsCount} người phụ thuộc:</span>
                                <span className="font-mono">{formatVND(selectedEmployeeForPayslip.dependentDeduction)}</span>
                              </div>
                            </>
                          )}

                          <div className="flex justify-between">
                            <span>Thu nhập tính thuế:</span>
                            <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.assessableIncome)}</span>
                          </div>

                          <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold">
                            <span>
                              {isProbation
                                ? "Thuế TNCN khấu trừ 10% tại nguồn (Điều 25 TT 111/2013):"
                                : "Thuế TNCN phải nộp (Biểu lũy tiến từng phần):"}
                            </span>
                            <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.pitAmount)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Khối III: Lương Net & Thực lĩnh */}
                      <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-200 dark:border-blue-900/50 print:p-2.5 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:rounded-xl print:bg-white">
                        <div className="flex justify-between items-center font-extrabold text-blue-900 dark:text-blue-300 text-sm mb-2 pb-2 border-b border-blue-200 dark:border-blue-800 print:mb-1 print:pb-1">
                          <span>III. LƯƠNG NET (Gross - BH NLĐ - Thuế TNCN)</span>
                          <span className="font-mono text-base">{formatVND(selectedEmployeeForPayslip.netSalary)}</span>
                        </div>

                        <div className="space-y-1.5 text-slate-700 dark:text-slate-300 print:space-y-1">
                          <div className="flex justify-between text-slate-700 dark:text-slate-300">
                            <span>Khấu trừ tạm ứng lương trong kỳ (EWA / Advance):</span>
                            <span className="font-mono font-medium text-slate-900 dark:text-white">{formatDeductionVND(selectedEmployeeForPayslip.advanceAmount)}</span>
                          </div>
                          {selectedEmployeeForPayslip.otherDeductions !== undefined && selectedEmployeeForPayslip.otherDeductions > 0 && (
                            <div className="flex justify-between text-rose-600 dark:text-rose-400">
                              <span>Các khoản khấu trừ khác (Kỷ luật, bồi hoàn, công nợ):</span>
                              <span className="font-mono font-medium">{formatDeductionVND(selectedEmployeeForPayslip.otherDeductions)}</span>
                            </div>
                          )}

                          {selectedEmployeeForPayslip.advanceAmount > 0 && (() => {
                            const baseEarned = selectedEmployeeForPayslip.actualBaseSalary || selectedEmployeeForPayslip.baseSalary || 0;
                            if (baseEarned > 0 && selectedEmployeeForPayslip.advanceAmount > baseEarned * 0.7) {
                              const ratio = Math.round((selectedEmployeeForPayslip.advanceAmount / baseEarned) * 100);
                              return (
                                <div className="mt-2.5 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2 print:hidden">
                                  <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" weight="fill" />
                                  <div>
                                    <strong className="block text-rose-800 dark:text-rose-300">Cảnh báo Quản trị dòng tiền (Chính sách EWA):</strong>
                                    <span>Khoản tạm ứng ({formatVND(selectedEmployeeForPayslip.advanceAmount)}) chiếm <strong>{ratio}%</strong> lương công chuẩn tích lũy ({formatVND(baseEarned)}), vượt trần an toàn 70%. Cần giám sát chặt chẽ ngày công thực tế của nhân sự để tránh rủi ro nợ khó đòi nếu nhân sự nghỉ việc trước ngày chốt lương!</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>

                        {selectedEmployeeForPayslip.isNegativeTakeHome ? (
                          <div className="mt-3 p-4 bg-rose-600 text-white rounded-2xl flex flex-col gap-2 shadow-lg border border-rose-500 print:mt-1.5 print:p-2.5">
                            <div className="flex justify-between items-center">
                              <div>
                                <span className="text-xs font-bold uppercase tracking-wider block">NỢ LƯƠNG KỲ SAU (CLAWBACK)</span>
                                <span className="text-[11px] opacity-90">Tạm ứng vượt quá mức lương thực nhận</span>
                              </div>
                              <span className="text-2xl font-extrabold tabular-nums tracking-tight font-mono">
                                {formatVND(selectedEmployeeForPayslip.finalTakeHome)}
                              </span>
                            </div>
                            <div className="p-2.5 bg-rose-700/60 rounded-xl text-[11px] leading-relaxed border border-rose-400/40">
                              <strong>Cảnh báo Kế toán &amp; Nhân sự:</strong> Nhân viên đã tạm ứng {formatVND(selectedEmployeeForPayslip.advanceAmount)} trong kỳ, vượt quá mức Net thực nhận ({formatVND(selectedEmployeeForPayslip.netSalary)}). Số dư nợ <strong>{formatVND(selectedEmployeeForPayslip.clawbackAmount ?? Math.abs(selectedEmployeeForPayslip.finalTakeHome))}</strong> sẽ được tự động cấn trừ vào kỳ lương tháng tiếp theo. Lệnh chi trả ngân hàng kỳ này được giữ ở mức <strong>0 đ</strong> để bảo đảm an toàn quỹ doanh nghiệp.
                            </div>
                          </div>
                        ) : (
                          <div className="mt-3 p-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl flex justify-between items-center shadow-xs border border-slate-800 dark:border-slate-100 print:mt-1.5 print:p-2.5">
                            <div>
                              <span className="text-xs font-bold block uppercase tracking-wider text-slate-300 dark:text-slate-600">
                                {selectedEmployeeForPayslip.bankAccountNumber ? "THỰC LĨNH CHUYỂN KHOẢN" : "THỰC LĨNH CHI TIỀN MẶT"}
                              </span>
                              <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">(Net trừ Tạm ứng &amp; Khấu trừ kỳ này)</span>
                            </div>
                            <span className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight font-mono text-white dark:text-slate-900">
                              {formatVND(selectedEmployeeForPayslip.finalTakeHome)}
                            </span>
                          </div>
                        )}

                        {/* Thông tin tài khoản ngân hàng chi trả / Phương thức thanh toán */}
                        <div className="mt-2.5 px-3 py-2 bg-white dark:bg-slate-900 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between border border-slate-200 dark:border-slate-700 shadow-2xs print:mt-1.5 print:px-2.5 print:py-1">
                          <span className="flex items-center gap-1.5 font-medium">
                            {selectedEmployeeForPayslip.bankAccountNumber ? (
                              <Bank size={15} className="text-slate-500 dark:text-slate-400 shrink-0" />
                            ) : (
                              <HandCoins size={15} className="text-slate-500 dark:text-slate-400 shrink-0" />
                            )}
                            <span>Hình thức chi trả: <strong>{selectedEmployeeForPayslip.bankAccountNumber ? (selectedEmployeeForPayslip.bankName || "Chuyển khoản ngân hàng") : "Chi tiền mặt tại quỹ"}</strong></span>
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {selectedEmployeeForPayslip.bankAccountNumber ? selectedEmployeeForPayslip.bankAccountNumber : "Tiền mặt (Chưa có STK)"}
                          </span>
                        </div>
                      </div>

                      {/* Khối IV: Chi phí Doanh nghiệp đóng (Thông tin quản trị) */}
                      <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 flex justify-between items-center border border-slate-200/60 dark:border-slate-700/60 print:p-2 print:border-slate-300 print:break-inside-avoid print:bg-white">
                        <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <Building2 size={14} className="text-slate-500 shrink-0" />
                          <span>IV. TỔNG CHI PHÍ NHÂN SỰ DOANH NGHIỆP (Gross + 21.5% BH NSDLĐ):</span>
                        </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-100">
                          {formatVND(selectedEmployeeForPayslip.totalEmployerCost)}
                          <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                            (Gồm {isInsuranceExempt ? "0 đ BH" : `${formatVND(selectedEmployeeForPayslip.totalInsuranceEmployer)} BH DN`})
                          </span>
                        </span>
                      </div>

                      {/* Khối chữ ký xác nhận chứng từ (Chuẩn kế toán TT 200/2014 & in ấn) */}
                      <div className="pt-3 pb-1 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center print:border-slate-300 print:break-inside-avoid print:pt-2.5">
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Người lập biểu</span>
                          <span className="text-[9px] text-slate-400 italic">(Ký, họ tên)</span>
                          <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                            <span className="text-[10px] text-slate-500 font-medium">Bộ phận C&amp;B</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Kế toán trưởng</span>
                          <span className="text-[9px] text-slate-400 italic">(Ký, họ tên)</span>
                          <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                            <span className="text-[10px] text-slate-500 font-medium">Kiểm soát</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Giám đốc</span>
                          <span className="text-[9px] text-slate-400 italic">(Ký, đóng dấu)</span>
                          <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                            <span className="text-[10px] text-slate-500 font-medium">Thủ trưởng đơn vị</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Người nhận tiền</span>
                          <span className="text-[9px] text-slate-400 italic">{selectedEmployeeForPayslip.bankAccountNumber ? "(Xác nhận qua NH)" : "(Ký nhận tiền mặt)"}</span>
                          <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                            <span className="text-[10px] text-slate-500 font-medium">{formatFullName(selectedEmployeeForPayslip.fullName)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Modal Footer */}
                <div className="sticky bottom-0 z-10 bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm pt-2.5 pb-1 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2 print:hidden">
                  <button
                    onClick={() => setSelectedEmployeeForPayslip(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Đóng
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintPayslip}
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border border-slate-900 dark:border-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer active:scale-95"
                  >
                    <Printer size={15} />
                    <span>In Phiếu Lương / Xuất PDF</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MODAL HƯỚNG DẪN QUY CHẾ TÍNH LƯƠNG & BẢO HIỂM & THUẾ (ERP STANDARD) */}
          {isPolicyGuideOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
                {/* Modal Header */}
                <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-center shrink-0 shadow-2xs">
                      <BookOpen size={22} weight="duotone" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        Hướng Dẫn Quy Chế Tính Lương &amp; Thuế TNCN
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Quy chuẩn pháp lý bóc tách OT, trích nộp bảo hiểm, khấu trừ tạm ứng và quyết toán thuế
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPolicyGuideOpen(false)}
                    className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Đóng cửa sổ"
                  >
                    <X size={18} weight="bold" />
                  </button>
                </div>

                {/* Modal Body: 4 thẻ quy chế chi tiết */}
                <div className="space-y-3.5 text-xs">
                  {/* 1. OT & Miễn thuế */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <Clock size={16} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Làm thêm giờ (OT), Làm đêm &amp; Phần phụ trội miễn thuế TNCN</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Điều 98 BLLĐ 2019 &amp; Điểm i TT 111/2013
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                      <p>
                        • <strong>Tỷ lệ trả lương (Điều 98 Bộ luật Lao động 2019):</strong> Làm thêm ngày thường tối thiểu <strong>150%</strong>, Ngày nghỉ tuần tối thiểu <strong>200%</strong>, Ngày lễ/Tết tối thiểu <strong>300%</strong>. Nếu làm việc vào ban đêm (22h - 6h) được trả thêm ít nhất <strong>30%</strong>; làm thêm giờ ban đêm được hưởng thêm ít nhất <strong>20%</strong> lương ban ngày (tổng mức nhận từ <strong>210%</strong>, <strong>270%</strong> đến <strong>390%</strong>).
                      </p>
                      <p>
                        • <strong>Bóc tách miễn thuế TNCN (Điểm i Khoản 1 Điều 3 TT 111/2013/TT-BTC):</strong> Chỉ phần tiền lương trả theo giờ làm việc bình thường (<strong>100%</strong>) tính vào thu nhập chịu thuế; toàn bộ <strong>phần tiền phụ trội trả cao hơn</strong> (50%, 100%, 200%, hoặc phụ trội làm đêm) được <strong>miễn 100% thuế TNCN</strong>.
                      </p>
                      <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-[10.5px]">
                        <strong>Điều kiện quyết toán thuế hợp lệ:</strong> Doanh nghiệp bắt buộc phải có <strong>phiếu đăng ký/phê duyệt làm thêm giờ</strong> và <strong>bảng theo dõi chấm công bóc tách số giờ OT riêng</strong> kèm quy định cụ thể trong HĐLĐ/Thỏa ước LĐTT. Nếu không có chứng từ theo dõi riêng, khi thanh tra quyết toán cơ quan thuế sẽ xuất toán và truy thu thuế TNCN trên toàn bộ số tiền OT.
                      </p>
                    </div>
                  </div>

                  {/* 2. Bảo hiểm bắt buộc */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <ShieldCheck size={16} className="text-amber-600 dark:text-amber-400" />
                        <span>Trích nộp Bảo hiểm bắt buộc (BHXH, BHYT, BHTN)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        QĐ 595 &amp; Luật BHXH &amp; Điểm a TT 111/2013
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                      <p>
                        • <strong>Người lao động trích 10.5%:</strong> BHXH <strong>8%</strong>, BHYT <strong>1.5%</strong>, BHTN <strong>1%</strong>. Khoản này được trừ toàn bộ khỏi thu nhập trước khi tính thuế TNCN (theo Điểm a Khoản 1 Điều 9 TT 111/2013/TT-BTC).
                      </p>
                      <p>
                        • <strong>Doanh nghiệp đóng thêm 21.5% - 22%:</strong> BHXH 17.5%, BHYT 3%, BHTN 1%, BHTNLĐ 0.5% (tính vào chi phí hợp lý được trừ khi tính thuế TNDN).
                      </p>
                      <p>
                        • <strong>Mức trần đóng bảo hiểm (Capping Salary):</strong>
                        <br />
                        - <em>BHXH &amp; BHYT:</em> Khống chế tối đa bằng <strong>20 lần mức lương cơ sở</strong> (Hiện hành trần là <strong>46.800.000 đ/tháng</strong> với mức lương cơ sở 2.340.000đ; sang kỳ H2/2026 trần là <strong>50.600.000 đ</strong> với mức 2.530.000đ). Thu nhập vượt quá mức trần này không bị trích thêm BHXH, BHYT.
                        <br />
                        - <em>BHTN:</em> Khống chế tối đa bằng <strong>20 lần mức lương tối thiểu vùng</strong> (Vùng I tối đa là <strong>99.200.000 đ/tháng</strong>).
                      </p>
                      <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-[10.5px]">
                        <strong>Điều kiện miễn đóng BH khi nghỉ không lương:</strong> Theo Khoản 3 Điều 85 Luật BHXH &amp; QĐ 595/QĐ-BHXH, người lao động nghỉ việc không hưởng lương từ <strong>14 ngày làm việc trở lên</strong> trong tháng thì tháng đó cả NLĐ và Doanh nghiệp đều <strong>không phải đóng BHXH, BHYT, BHTN</strong> (tiền trích bảo hiểm hiển thị 0 đ).
                      </p>
                    </div>
                  </div>

                  {/* 3. Giảm trừ gia cảnh & Phân loại HĐLĐ */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <User size={16} className="text-blue-600 dark:text-blue-400" />
                        <span>Giảm trừ gia cảnh &amp; Phân loại Hợp đồng lao động</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        NQ 954/2020 &amp; Điều 25 TT 111/2013
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                      <p>
                        • <strong>Mức giảm trừ gia cảnh (Nghị quyết 954/2020/UBTVQH14):</strong>
                        <br />
                        - <em>Giảm trừ bản thân:</em> <strong>11.000.000 đ/tháng</strong> (132.000.000 đ/năm).
                        <br />
                        - <em>Giảm trừ người phụ thuộc:</em> <strong>4.400.000 đ/người/tháng</strong> (áp dụng khi có đăng ký MST người phụ thuộc và nộp hồ sơ chứng minh hợp lệ theo quy định).
                      </p>
                      <p>
                        • <strong>Phân loại hợp đồng &amp; Phương pháp tính thuế TNCN:</strong>
                        <br />
                        - <em>Hợp đồng lao động chính thức ($\ge$ 3 tháng):</em> Tính thuế theo <strong>Biểu lũy tiến từng phần 7 bậc</strong> (từ 5% đến 35%) trên thu nhập tính thuế sau khi đã trừ BH bắt buộc và các khoản giảm trừ gia cảnh.
                        <br />
                        - <em>Hợp đồng Thử việc / Vãng lai / Dưới 3 tháng:</em> Khấu trừ thuế TNCN <strong>10% tại nguồn</strong> đối với mỗi lần chi trả thu nhập từ <strong>2.000.000 đ trở lên</strong> (theo Điều 25 Thông tư 111/2013/TT-BTC), không được áp dụng giảm trừ gia cảnh người phụ thuộc.
                      </p>
                    </div>
                  </div>

                  {/* 4. Phụ cấp miễn thuế TNCN & Không tính BHXH */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <ForkKnife size={16} className="text-teal-600 dark:text-teal-400" />
                        <span>Định mức Phụ cấp được MIỄN THUẾ TNCN &amp; KHÔNG TÍNH BHXH</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                        TT 26/2015 &amp; TT 111/2013 &amp; TT 59/2015
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                      <p>
                        • <strong>Tiền ăn trưa / ăn giữa ca:</strong> Miễn thuế TNCN tối đa <strong>730.000 đ/tháng</strong> (Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC) và không tính đóng BHXH (Khoản 3 Điều 30 Thông tư 59/2015/TT-BLĐTBXH). Phần chi vượt mức 730.000 đ sẽ tính vào thu nhập chịu thuế TNCN.
                      </p>
                      <p>
                        • <strong>Phụ cấp điện thoại, xăng xe, công tác phí:</strong> Miễn thuế TNCN theo mức khoán chi công việc hợp lý quy định trong quy chế tài chính nội bộ công ty (Tiết đ.4 Điểm đ Khoản 2 Điều 2 TT 111/2013).
                      </p>
                      <p>
                        • <strong>Phụ cấp trang phục:</strong> Chi bằng tiền tối đa không quá <strong>5.000.000 đ/người/năm</strong> (bình quân khoảng 416.000 đ/tháng theo Khoản 4 Điều 22 TT 26/2015). Nếu cấp bằng hiện vật được miễn toàn bộ.
                      </p>
                    </div>
                  </div>

                  {/* 5. Tạm ứng lương EWA */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <Receipt size={16} className="text-purple-600 dark:text-purple-400" />
                        <span>Tạm ứng lương linh hoạt (Earned Wage Access - EWA)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        Khoản 2 Điều 8 TT 111/2013 &amp; Đối soát EWA
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-300 leading-relaxed space-y-1.5 text-[11px] sm:text-xs">
                      <p>
                        • <strong>Bản chất khấu trừ chuyển khoản:</strong> Số tiền tạm ứng được cấn trừ trực tiếp khi giải ngân chuyển khoản cuối kỳ theo công thức: <code>Thực Lĩnh = Lương NET - Tạm ứng EWA - Khấu trừ khác</code>.
                      </p>
                      <p>
                        • <strong>Nguyên tắc thuế TNCN (Khoản 2 Điều 8 Thông tư 111/2013/TT-BTC):</strong> Việc tạm ứng giữa tháng là nghiệp vụ thanh toán trước công nợ lương nội bộ, <strong>hoàn toàn không làm thay đổi thu nhập chịu thuế hoặc nghĩa vụ thuế TNCN</strong> của nhân sự trong kỳ. Toàn bộ tiền thuế TNCN chỉ được chốt một lần trên tổng thu nhập phát sinh cả tháng.
                      </p>
                      <p className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-900/50 text-rose-800 dark:text-rose-300 text-[10.5px]">
                        <strong>Cơ chế an toàn tài chính &amp; Nợ lương kỳ sau (Clawback):</strong> Trường hợp nhân viên đã tạm ứng vượt quá mức Lương Net thực nhận (do nửa cuối tháng nghỉ không lương, nghỉ ốm dài ngày, hoặc phát sinh các khoản bồi hoàn/kỷ luật), số dư nợ âm sẽ được hệ thống tự động ghi nhận và <strong>cấn trừ vào kỳ lương tháng tiếp theo</strong>. Lệnh chi trả ngân hàng kỳ này được giữ ở mức <strong>0 đ</strong> để bảo đảm an toàn quỹ doanh nghiệp.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Modal Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setIsPolicyGuideOpen(false)}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
                  >
                    Đã hiểu quy chế
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: XÁC NHẬN KHÓA CHỐT CÔNG & BẢNG LƯƠNG */}
      {showLockModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 flex flex-col gap-5">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-rose-100 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 shrink-0">
                <LockKey size={26} weight="fill" />
              </div>
              <div className="flex-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Khóa Chốt Kỳ Lương Tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Đóng băng toàn bộ số liệu tính lương, chấm công và tạm ứng của kỳ này.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLockModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-800 dark:text-rose-200 space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-900 dark:text-rose-100">
                <AlertTriangle size={16} weight="fill" className="shrink-0 text-rose-600" />
                <span>Hành động có hiệu lực trên toàn hệ thống ERP:</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[11.5px] leading-relaxed">
                <li>
                  <strong>Ngăn chặn mọi thay đổi:</strong> Không ai có thể Thêm, Sửa hoặc Xóa nhân sự trong bảng lương của kỳ này.
                </li>
                <li>
                  <strong>Khóa đồng bộ &amp; Tải file:</strong> Chức năng đồng bộ Chấm công - Tạm ứng và upload file Excel mới sẽ bị vô hiệu hóa.
                </li>
                <li>
                  <strong>Đóng băng Chấm công:</strong> Kỳ công của tháng này bên module Chấm công cũng sẽ đồng thời bị khóa chốt để phục vụ kiểm toán thuế.
                </li>
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowLockModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmLock}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 active:scale-95 text-white transition-all shadow-md shadow-rose-600/20 cursor-pointer"
              >
                <LockKey size={14} weight="fill" />
                <span>Xác nhận Khóa Chốt</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: MỞ KHÓA CHỐT KỲ CÔNG & LƯƠNG (GIẢI TRÌNH BẮT BUỘC) */}
      {showUnlockModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full p-6 flex flex-col gap-5">
            <div className="flex items-start gap-3.5">
              <div className="p-3 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-600 dark:text-amber-400 shrink-0">
                <LockKeyOpen size={26} weight="fill" />
              </div>
              <div className="flex-1">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Mở Khóa Chốt Kỳ Lương Tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Yêu cầu bắt buộc giải trình lý do mở khóa để ghi vết Nhật ký kiểm toán (Audit Log).
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowUnlockModal(false);
                  setUnlockReason("");
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-100">
                <AlertTriangle size={15} weight="fill" className="shrink-0 text-amber-600" />
                <span>Cảnh báo an toàn kiểm toán:</span>
              </div>
              <p className="text-[11.5px] leading-relaxed">
                Sau khi mở khóa, kế toán có thể điều chỉnh lại ngày công, thêm/sửa/xóa nhân viên hoặc chính sách phụ cấp. Toàn bộ thao tác và lý do giải trình sẽ được lưu vĩnh viễn vào hệ thống.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>Lý do mở khóa kỳ lương <span className="text-rose-500">*</span></span>
                <span className="text-[10px] text-slate-400">Tối thiểu 5 ký tự</span>
              </label>
              <textarea
                rows={3}
                value={unlockReason}
                onChange={(e) => setUnlockReason(e.target.value)}
                placeholder="Ví dụ: Bổ sung nhân sự mới vào làm ngày 28/02, đối soát lại giờ tăng ca thiếu sót của bộ phận Kỹ thuật..."
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-amber-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowUnlockModal(false);
                  setUnlockReason("");
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={!unlockReason.trim() || unlockReason.trim().length < 5}
                onClick={handleConfirmUnlock}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white transition-all shadow-md shadow-amber-600/20 cursor-pointer"
              >
                <LockKeyOpen size={14} weight="fill" />
                <span>Xác nhận Mở Khóa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: SỬA DỮ LIỆU NHÂN SỰ TRÊN BẢNG LƯƠNG */}
      {editingEmployee !== null && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="p-2.5 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400 rounded-2xl">
                  <PencilSimple size={22} weight="bold" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Sửa Dữ Liệu Lương: [{editingEmployee.employeeCode}]
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Cập nhật ngày công, lương cơ bản, thưởng, tạm ứng và giảm trừ
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Họ và tên</label>
                <input
                  type="text"
                  value={editEmpName}
                  onChange={(e) => setEditEmpName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Phòng ban</label>
                <input
                  type="text"
                  value={editEmpDept}
                  onChange={(e) => setEditEmpDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Lương cơ bản HĐ (VNĐ)</label>
                <CurrencyInput
                  value={editEmpBaseSalary}
                  onChange={(val) => setEditEmpBaseSalary(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Ngày công thực tế (ngày)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="31"
                  value={editEmpWorkDays}
                  onChange={(e) => setEditEmpWorkDays(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Nghỉ hưởng lương / Phép năm (ngày)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="31"
                  value={editEmpPaidLeaveDays}
                  onChange={(e) => setEditEmpPaidLeaveDays(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Giờ OT ngày thường (150%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtNormal}
                  onChange={(e) => setEditEmpOtNormal(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Giờ OT ngày nghỉ (200%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtWeekend}
                  onChange={(e) => setEditEmpOtWeekend(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Giờ OT ngày lễ (300%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtHoliday}
                  onChange={(e) => setEditEmpOtHoliday(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Giờ làm đêm 22h-06h (+30%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpNightHours}
                  onChange={(e) => setEditEmpNightHours(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">OT Đêm thường (210%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtNightNormal}
                  onChange={(e) => setEditEmpOtNightNormal(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">OT Đêm nghỉ (270%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtNightWeekend}
                  onChange={(e) => setEditEmpOtNightWeekend(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">OT Đêm lễ (390%)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={editEmpOtNightHoliday}
                  onChange={(e) => setEditEmpOtNightHoliday(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Thưởng hiệu quả / KPI (VNĐ)</label>
                <CurrencyInput
                  value={editEmpBonus}
                  onChange={(val) => setEditEmpBonus(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Tạm ứng lương EWA (VNĐ)</label>
                <CurrencyInput
                  value={editEmpAdvance}
                  onChange={(val) => setEditEmpAdvance(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Khấu trừ khác (VNĐ)</label>
                <CurrencyInput
                  value={editEmpOtherDeductions}
                  onChange={(val) => setEditEmpOtherDeductions(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Người phụ thuộc (NPT)</label>
                <input
                  type="number"
                  min="0"
                  max="15"
                  value={editEmpDependents}
                  onChange={(e) => setEditEmpDependents(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Loại hợp đồng</label>
                <select
                  value={editEmpContractType}
                  onChange={(e) => setEditEmpContractType(e.target.value as ContractType)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="OFFICIAL">Hợp đồng chính thức (Biểu lũy tiến + Trích BHXH)</option>
                  <option value="PROBATION">Thử việc / Vãng lai (Khấu trừ 10% + Miễn BHXH)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setEditingEmployee(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveEditEmployee}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 active:scale-95 text-white transition-all shadow-md shadow-blue-600/20 cursor-pointer"
              >
                <CheckCircle2 size={14} weight="bold" />
                <span>Lưu Thay Đổi</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: THÊM NHÂN SỰ VÀO BẢNG LƯƠNG */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150 print:hidden">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="p-2.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-2xl">
                  <Plus size={22} weight="bold" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Thêm Nhân Sự Vào Bảng Lương (Tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Nhập tay hoặc chọn nhanh nhân viên đã đăng ký từ Hồ sơ Công ty
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Select from companyEmployees */}
            {companyEmployees.length > 0 && (
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                  Chọn nhanh từ danh sách nhân viên công ty:
                </label>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) return;
                    const found = companyEmployees.find(
                      (emp) => (emp.employee_code || emp.attendanceCode || emp.attendance_code || emp.id) === val
                    );
                    if (found) {
                      const code = found.employee_code || found.attendanceCode || found.attendance_code || found.id;
                      setNewEmpCode(code);
                      setNewEmpName(found.full_name);
                      setNewEmpDept(found.department || "Phòng Kỹ Thuật");
                      setNewEmpBaseSalary(found.base_salary || found.salary || 10000000);
                      setNewEmpWorkDays(26);
                      setNewEmpBonus(0);
                      setNewEmpAdvance(0);
                      setNewEmpDependents(0);
                    }
                  }}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="">-- Chọn nhân viên để tự động điền thông tin --</option>
                  {companyEmployees.map((emp) => {
                    const code = emp.employee_code || emp.attendanceCode || emp.attendance_code || emp.id;
                    const salary = emp.base_salary || emp.salary || 0;
                    return (
                      <option key={emp.id} value={code}>
                        [{code}] {emp.full_name} {emp.department ? `- ${emp.department}` : ""} {salary > 0 ? `(${formatVND(salary)})` : ""}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Mã nhân viên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newEmpCode}
                  onChange={(e) => setNewEmpCode(e.target.value.toUpperCase())}
                  placeholder="NV001..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none uppercase"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Họ và tên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  placeholder="Nguyễn Văn A..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Phòng ban</label>
                <input
                  type="text"
                  value={newEmpDept}
                  onChange={(e) => setNewEmpDept(e.target.value)}
                  placeholder="Phòng Kỹ Thuật..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Lương cơ bản HĐ (VNĐ)</label>
                <CurrencyInput
                  value={newEmpBaseSalary}
                  onChange={(val) => setNewEmpBaseSalary(val)}
                  placeholder="10,000,000"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Ngày công thực tế (ngày)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="31"
                  value={newEmpWorkDays}
                  onChange={(e) => setNewEmpWorkDays(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Thưởng hiệu quả / KPI (VNĐ)</label>
                <CurrencyInput
                  value={newEmpBonus}
                  onChange={(val) => setNewEmpBonus(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Tạm ứng lương EWA (VNĐ)</label>
                <CurrencyInput
                  value={newEmpAdvance}
                  onChange={(val) => setNewEmpAdvance(val)}
                  placeholder="0"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Người phụ thuộc (NPT)</label>
                <input
                  type="number"
                  min="0"
                  max="15"
                  value={newEmpDependents}
                  onChange={(e) => setNewEmpDependents(parseInt(e.target.value, 10) || 0)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 font-mono font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">Loại hợp đồng</label>
                <select
                  value={newEmpContractType}
                  onChange={(e) => setNewEmpContractType(e.target.value as ContractType)}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                >
                  <option value="OFFICIAL">Hợp đồng chính thức (Biểu lũy tiến 7 bậc + Trích BHXH 10.5%)</option>
                  <option value="PROBATION">Thử việc / Vãng lai (Khấu trừ thuế 10% + Miễn đóng BHXH)</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleAddEmployee}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
              >
                <Plus size={14} weight="bold" />
                <span>Thêm Vào Bảng Lương</span>
              </button>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
