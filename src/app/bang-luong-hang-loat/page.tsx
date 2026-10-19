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
  Buildings as Building2,
  UsersThree as Users,
  CurrencyDollar as DollarSign,
  TrendDown as TrendingDown,
  ShieldCheck,
  MagnifyingGlass as Search,
  Funnel as Filter,
  ArrowsClockwise as RefreshCw,
  Sparkle as Sparkles,
  Info,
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
} from "@phosphor-icons/react";
import { Clock, Timer } from "lucide-react";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import {
  RawEmployeeRow,
  ValidationError,
  CalculatedEmployeePayroll,
  PayrollBatchSummary,
} from "@/types/bang-luong-hang-loat";
import { Period } from "@/types/tien-luong";
import { CompanyEmployee } from "@/types/cham-cong";
import AttendanceEmployeeTree from "@/components/cham-cong/cay-nhan-vien-cham-cong";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";
import {
  downloadPayrollTemplate,
  parsePayrollExcel,
  validatePayrollData,
  exportPayrollExcel,
  SAMPLE_EMPLOYEES_DATA,
} from "@/lib/excel/bang-luong-excel";
import { calculatePayrollBatchAsync } from "@/lib/tinh-thue/dong-co-bang-luong-hang-loat";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import MonthCalendarPicker from "@/components/dung-chung/chon-thang-lich";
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
    taxLimitNote: "Chịu thuế TNCN 100%, không trích BHXH",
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

import { isManagerOrAbove } from "@/lib/tinh-thue/tinh-phu-cap";
export { isManagerOrAbove };

function applyAllowancesToEmployees(
  employees: RawEmployeeRow[],
  allowances: CompanyAllowanceSetting[],
  companyEmployees?: CompanyEmployee[]
): RawEmployeeRow[] {
  const activeAllowances = allowances.filter((a) => a.enabled && a.amount > 0);
  const companyCodes = new Set(allowances.map((a) => a.code));

  return employees.map((emp) => {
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

    // Gán các phụ cấp công ty hợp lệ
    const updatedItems = [
      ...existingCustomItems,
      ...applicableAllowances.map((a) => ({
        code: a.code,
        amount: a.amount,
        customName: a.name,
        note: a.legalBasis,
      })),
    ];

    return {
      ...emp,
      allowanceItems: updatedItems,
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

export default function BatchPayrollPage() {
  const { user, loading: authLoading, isAdmin, isSuperAdmin } = useAuth();
  const isElevated = Boolean(
    isAdmin ||
    isSuperAdmin ||
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [companyName, setCompanyName] = useState<string>("CÔNG TY CỔ PHẦN CÔNG NGHỆ & THƯƠNG MẠI");

  const currentMonthStr = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  const prevMonthStr = useMemo(() => {
    const d = new Date();
    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  // Mặc định chọn tháng hiện tại
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });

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

  // Bộ lọc bảng xem trước
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");

  // State Cây cơ cấu nhân sự & phòng ban (AttendanceEmployeeTree)
  const [companyEmployees, setCompanyEmployees] = useState<CompanyEmployee[]>([]);
  const companyEmployeesRef = useRef<CompanyEmployee[]>([]);
  const [treeSelectedEmpId, setTreeSelectedEmpId] = useState<string | null>(null);
  const [treeSelectedDept, setTreeSelectedDept] = useState<string | null>(null);
  const [treeSelectedEmp, setTreeSelectedEmp] = useState<CompanyEmployee | null>(null);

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

  useEffect(() => {
    companyAllowancesRef.current = companyAllowances;
  }, [companyAllowances]);

  useEffect(() => {
    companyEmployeesRef.current = companyEmployees;
  }, [companyEmployees]);

  // Áp dụng phụ cấp và tính toán lại toàn bộ bảng lương tức thì (Live Reactive Decimal.js)
  const applyAndRecalculate = useCallback(
    async (
      newAllowances: CompanyAllowanceSetting[],
      currentRaw: RawEmployeeRow[]
    ) => {
      const updatedEmployees = applyAllowancesToEmployees(currentRaw, newAllowances, companyEmployeesRef.current);
      setRawEmployees(updatedEmployees);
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
      if (!isElevated) return;
      const next = companyAllowances.map((item) =>
        item.code === code ? { ...item, enabled: !item.enabled } : item
      );
      setCompanyAllowances(next);
      companyAllowancesRef.current = next;
      await applyAndRecalculate(next, rawEmployees);
    },
    [isElevated, companyAllowances, rawEmployees, applyAndRecalculate]
  );

  const handleChangeAllowanceAmount = useCallback(
    async (code: string, newAmount: number) => {
      if (!isElevated) return;
      const next = companyAllowances.map((item) =>
        item.code === code ? { ...item, amount: Math.max(0, newAmount) } : item
      );
      setCompanyAllowances(next);
      companyAllowancesRef.current = next;
      await applyAndRecalculate(next, rawEmployees);
    },
    [isElevated, companyAllowances, rawEmployees, applyAndRecalculate]
  );

  const handleResetAllowances = useCallback(async () => {
    if (!isElevated) return;
    const next = DEFAULT_COMPANY_ALLOWANCES;
    setCompanyAllowances(next);
    companyAllowancesRef.current = next;
    await applyAndRecalculate(next, rawEmployees);
  }, [isElevated, rawEmployees, applyAndRecalculate]);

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
      position: "Nhân viên",
      role: "EMPLOYEE" as const,
      permissions: ["ALL"],
      status: "active" as const,
      created_at: new Date().toISOString(),
    }));
  }, [companyEmployees, rawEmployees]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 0. Hàm trích xuất & tính toán tự động từ Chấm công, Nhân sự và Tạm ứng ERP
  const fetchPayrollFromERP = useCallback(async (silent = false) => {
    if (isSyncingRef.current) return;
    isSyncingRef.current = true;
    if (!silent) {
      setIsSyncingERP(true);
      setSyncMessage(null);
    }
    try {
      const res = await fetch("/api/bang-luong/tao-tu-cham-cong", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          month: selectedMonth,
          period,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Không thể trích xuất dữ liệu từ hệ thống ERP");
      }

      const rawWithAllowances = applyAllowancesToEmployees(data.rawEmployees, companyAllowancesRef.current, companyEmployeesRef.current);
      setRawEmployees(rawWithAllowances);
      setFileName(`Bang_Luong_HeThong_${selectedMonth}.xlsx`);
      setFileSize(`${rawWithAllowances.length} nhân sự`);
      
      // Gán trực tiếp kết quả tính toán siêu tốc từ Rule Engine (Decimal.js) kết hợp chính sách phụ cấp
      const { calculatedList: cList, summary: cSum } = await calculatePayrollBatchAsync(rawWithAllowances, period);
      setCalculatedList(cList);
      setSummary(cSum);
      setValidationErrors([]);
      setLastSyncedAt(new Date());

      if (!silent) {
        setSyncMessage({
          type: "success",
          text: `Đã tự động trích xuất và tính toán bảng lương cho ${rawWithAllowances.length} nhân sự từ dữ liệu Chấm công & Tạm ứng tháng ${selectedMonth}.`,
        });
      }
    } catch (err: unknown) {
      if (!silent) {
        setSyncMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Lỗi khi trích xuất dữ liệu từ hệ thống",
        });
      }
    } finally {
      isSyncingRef.current = false;
      if (!silent) {
        setIsSyncingERP(false);
      }
    }
  }, [selectedMonth, period]);

  // 1. Tự động đồng bộ khi vào trang hoặc khi đổi tháng / kỳ tính thuế / nguồn dữ liệu (KHÔNG để rawEmployees vào deps để tránh loop)
  useEffect(() => {
    if (dataSource === "system") {
      fetchPayrollFromERP(false);
    }
  }, [selectedMonth, period, dataSource, fetchPayrollFromERP]);

  // 2. Tự động tính lại khi đổi kỳ thuế H1/H2 nếu đang dùng file Excel tải lên
  useEffect(() => {
    if (dataSource === "custom_file" && rawEmployees.length > 0) {
      calculatePayrollBatchAsync(rawEmployees, period)
        .then(({ calculatedList: rList, summary: rSum }) => {
          setCalculatedList(rList);
          setSummary(rSum);
        })
        .catch(() => {});
    }
  }, [period]);

  // 3. Tự động cập nhật ngầm khi người dùng quay lại tab hoặc khi có thay đổi từ Chấm công / Tạm ứng
  useEffect(() => {
    if (dataSource !== "system" || !isAutoSyncEnabled) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchPayrollFromERP(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    const handleStorage = () => {
      fetchPayrollFromERP(true);
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("storage", handleStorage);
    };
  }, [dataSource, isAutoSyncEnabled, fetchPayrollFromERP]);

  const handleExtractFromAttendanceAndAdvances = () => {
    setDataSource("system");
    fetchPayrollFromERP(false);
  };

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

  // Danh sách các phòng ban duy nhất để lọc
  const departments = Array.from(
    new Set(rawEmployees.map((r) => r.department).filter(Boolean))
  );

  // Lọc dữ liệu kết quả để hiển thị bảng theo Cây nhân sự & Phòng ban
  const filteredCalculated = useMemo(() => {
    return calculatedList.filter((item: CalculatedEmployeePayroll) => {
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
  }, [calculatedList, searchTerm, treeSelectedEmpId, treeSelectedDept, treeSelectedEmp, selectedDept]);

  // Tổng hợp quỹ lương động theo kết quả lọc (Cây nhân sự / Bộ phận / Tìm kiếm)
  const displaySummary = useMemo((): PayrollBatchSummary | null => {
    if (!summary) return null;
    if (isElevated && !treeSelectedEmpId && !treeSelectedDept && selectedDept === "all" && !searchTerm) {
      return summary;
    }
    const totalGross = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.grossSalary, 0);
    const totalBaseSalary = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.baseSalary, 0);
    const totalOTAmount = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.totalOTAmount, 0);
    const totalOTExempt = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.otExemptAmount, 0);
    const totalEmployeeInsurance = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.totalInsuranceEmployee, 0);
    const totalEmployerInsurance = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.totalInsuranceEmployer, 0);
    const totalPIT = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.pitAmount, 0);
    const totalNet = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.netSalary, 0);
    const totalAdvance = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.advanceAmount, 0);
    const totalFinalTakeHome = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.finalTakeHome, 0);
    const totalEmployerCost = filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.totalEmployerCost, 0);

    const departments: { [dept: string]: number } = {};
    filteredCalculated.forEach((emp) => {
      departments[emp.department] = (departments[emp.department] || 0) + 1;
    });

    return {
      period: summary.period,
      totalEmployees: filteredCalculated.length,
      totalGross,
      totalBaseSalary,
      totalAllowances: filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + (item.totalAllowances || 0), 0),
      totalTaxExemptAllowances: filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.nonTaxableAllowances, 0),
      totalTaxableAllowances: filteredCalculated.reduce((sum: number, item: CalculatedEmployeePayroll) => sum + item.taxableAllowances, 0),
      totalOTAmount,
      totalOTExempt,
      totalEmployeeInsurance,
      totalEmployerInsurance,
      totalEmployerCost,
      totalPIT,
      totalAdvance,
      totalNet,
      totalFinalTakeHome,
      departments,
    };
  }, [summary, filteredCalculated, treeSelectedEmpId, treeSelectedDept, selectedDept, searchTerm]);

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

  return (
    <div className="w-full mx-auto px-1 sm:px-2 md:px-3 py-2 space-y-5">
      {/* HEADER SECTION (FULL WIDTH MÀN HÌNH 22" ĐẾN 32") */}
      <div className="w-full mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="p-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-xl">
              <Building2 size={24} />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5 flex-wrap">
              <span>{isElevated ? "Bảng Lương Doanh Nghiệp & Kế Toán (Batch Excel)" : "Bảng Lương & Thu Nhập Cá Nhân"}</span>
            </h1>
            <button
              type="button"
              onClick={() => setIsPolicyGuideOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
              title="Xem hướng dẫn quy chế bóc tách OT, trích nộp bảo hiểm, khấu trừ tạm ứng và quyết toán thuế"
            >
              <Info size={15} weight="bold" />
              <span>Hướng dẫn quy chế</span>
            </button>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Giải pháp tính toán hàng loạt bảng lương hàng trăm/hàng nghìn nhân viên trong tích tắc:
            Tự động bóc tách OT miễn thuế, trích nộp BHXH/YT/TN, khấu trừ tạm ứng và xuất file Excel chuẩn Kế toán.
          </p>
        </div>
      </div>

      {/* THANH THIẾT LẬP KỲ ÁP DỤNG & CÔNG TY & TRÍCH XUẤT ERP & THAO TÁC EXCEL */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 mt-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Tên Doanh nghiệp / Tổ chức
          </label>
          <div className="h-[38px] flex items-center">
            <div
              className="w-full h-full px-3 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-800/80 rounded-xl flex items-center gap-2 text-xs font-bold shadow-2xs select-all"
              title={`Đơn vị chi trả thu nhập: ${companyName}`}
            >
              <Building2 size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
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
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPeriod("H1_2026")}
              className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-all truncate ${
                period === "H1_2026"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              H1 2026 (CS 2.34tr)
            </button>
            <button
              type="button"
              onClick={() => setPeriod("H2_2026")}
              className={`py-2 px-2 text-xs font-semibold rounded-xl border transition-all truncate ${
                period === "H2_2026"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              H2 2026 (CS 2.53tr)
            </button>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Tháng chốt công ERP
          </label>
          <MonthCalendarPicker
            value={selectedMonth}
            onChange={(val) => setSelectedMonth(val)}
            label=""
            className="w-full"
          />
        </div>

        <div className="flex flex-col justify-end">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Đồng bộ dữ liệu
          </label>
          <button
            type="button"
            onClick={handleExtractFromAttendanceAndAdvances}
            disabled={isSyncingERP}
            title="Đồng bộ dữ liệu mới nhất từ Chấm công, Hồ sơ nhân sự và Tạm ứng lương để tính toán bảng lương"
            className="w-full h-[38px] flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-50/70 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50 active:scale-[0.98]"
          >
            <RefreshCw size={14} className={`shrink-0 ${isSyncingERP ? "animate-spin text-emerald-600 dark:text-emerald-400" : "text-emerald-600 dark:text-emerald-400"}`} />
            <span className="truncate">{isSyncingERP ? "Đang đồng bộ..." : "Đồng bộ dữ liệu mới nhất"}</span>
          </button>
        </div>

        {/* CỘT 5: THAO TÁC EXCEL DROPDOWN (GOM NHÓM: TẢI MẪU, TẢI FILE KHÁC, XUẤT FILE BÁO CÁO) */}
        <div className="relative flex flex-col justify-end" ref={excelDropdownRef}>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Thao tác tệp bảng lương
          </label>
          <button
            type="button"
            onClick={() => setIsExcelDropdownOpen((prev) => !prev)}
            className="w-full h-[38px] flex items-center justify-between gap-1.5 py-2 px-3 bg-white dark:bg-slate-900 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700/80 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            aria-expanded={isExcelDropdownOpen}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="truncate">Thao tác Excel</span>
            </div>
            <CaretDown
              size={13}
              className={`shrink-0 transition-transform duration-200 text-emerald-600 dark:text-emerald-400 ${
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
                <div className="p-2 rounded-lg bg-emerald-100/70 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 group-hover:bg-emerald-200/70 shrink-0 mt-0.5">
                  <FileSpreadsheet size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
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
                <div className="p-2 rounded-lg bg-blue-100/70 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 group-hover:bg-blue-200/70 shrink-0 mt-0.5">
                  <Upload size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-blue-700 dark:group-hover:text-blue-400">
                    Tải file Excel khác
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Nhập dữ liệu ngoài (.xlsx, .xls, .csv)
                  </div>
                </div>
              </button>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

              {/* 3. Xuất file báo cáo */}
              <button
                type="button"
                onClick={() => {
                  handleExportExcel();
                  setIsExcelDropdownOpen(false);
                }}
                disabled={calculatedList.length === 0}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <div className="p-2 rounded-lg bg-emerald-600 text-white group-hover:bg-emerald-700 shrink-0 mt-0.5 shadow-xs">
                  <FileDown size={16} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 group-hover:text-emerald-700 dark:group-hover:text-emerald-400">
                    Xuất file báo cáo (.xlsx)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                    Bảng lương đầy đủ Gross - Net &amp; Thuế
                  </div>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* BỐ CỤC CHÍNH: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TRÁI) + BẢNG LƯƠNG & KPI (PHẢI) */}
      <div className="mt-6 flex flex-col lg:flex-row gap-6 items-start">
        {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (CỐ ĐỊNH W-72 SHRINK-0, CUỘN ĐỘC LẬP) - CHỈ CHO ADMIN */}
        {isAdmin && (
          <div className="w-full lg:w-72 2xl:w-80 3xl:w-88 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto scrollbar-thin">
            <AttendanceEmployeeTree
              employees={treeEmployees}
              selectedEmployeeId={treeSelectedEmpId}
              selectedDept={treeSelectedDept}
              onSelectEmployee={handleSelectTreeEmployee}
              onSelectDepartment={handleSelectTreeDepartment}
              onSelectAll={handleSelectAllTree}
              onRefresh={fetchCompanyEmployees}
              title="Cơ cấu Lương & Nhân sự"
              isAdmin={isAdmin}
            />
          </div>
        )}

        {/* CỘT PHẢI: BANNER PHẠM VI LỌC + BẢNG LƯƠNG & KPI (TỰ ĐỘNG LẤP ĐẦY KHÔNG GIAN CÒN LẠI) */}
        <div className="flex-1 min-w-0 space-y-6 w-full min-h-[calc(100vh-180px)]">
          {/* BANNER PHẠM VI LỌC (NẾU ĐANG CHỌN PHÒNG BAN HOẶC NHÂN VIÊN TỪ CÂY) */}
          {isAdmin && (treeSelectedDept || treeSelectedEmp) && (
            <div className="flex items-center justify-between gap-3 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Đang lọc bảng lương theo:
                </span>
                {treeSelectedDept && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-emerald-700 dark:text-emerald-300 font-bold">
                    <Folder size={14} />
                    {treeSelectedDept}
                  </span>
                )}
                {treeSelectedEmp && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-emerald-700 dark:text-emerald-300 font-bold">
                    <User size={14} />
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
                className="px-3 py-1 bg-white dark:bg-slate-900 hover:bg-emerald-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-300 dark:border-emerald-700 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                Bỏ lọc cây (Xem tất cả)
              </button>
            </div>
          )}

          {/* DẢI TRẠNG THÁI HỢP NHẤT: LIVE ERP / NGUỒN DỮ LIỆU + KIỂM TRA DỮ LIỆU (GỘP TẦNG 3 & TẦNG 5) */}
          <div className="bg-gradient-to-r from-emerald-50/70 via-teal-50/50 to-emerald-50/70 dark:from-emerald-950/30 dark:via-teal-950/20 dark:to-emerald-950/30 rounded-2xl border border-emerald-200/80 dark:border-emerald-800/80 p-3 shadow-xs text-xs">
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
                    {/* Badge trạng thái Live ERP */}
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                      </span>
                      <span className="font-bold text-emerald-900 dark:text-emerald-200">
                        Live ERP
                      </span>
                    </div>

                    <span className="text-emerald-300 dark:text-emerald-700 hidden sm:inline">|</span>

                    {/* Dữ liệu Chấm công & Tạm ứng ERP */}
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white/80 dark:bg-slate-900/80 border border-emerald-200 dark:border-emerald-800/80 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-300 shadow-2xs">
                      <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Dữ liệu Chấm công &amp; Tạm ứng ERP ({rawEmployees.length} nhân sự)</span>
                    </span>

                    {/* Nội dung kết quả đồng bộ hoặc thời gian */}
                    {syncMessage ? (
                      <span className={`inline-flex items-center gap-1 font-medium ${syncMessage.type === "error" ? "text-red-600 dark:text-red-400" : "text-emerald-800 dark:text-emerald-300"}`}>
                        {syncMessage.type === "error" ? (
                          <XCircle size={14} className="shrink-0 text-red-600 dark:text-red-400" />
                        ) : (
                          <CheckCircle2 size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                        )}
                        <span className="truncate max-w-xs">{syncMessage.text}</span>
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
                  </div>
                )}
              </div>

              {/* Bên phải: Thống kê tính hợp lệ dữ liệu tinh gọn (Data Validation Badges) */}
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-0.5 hidden sm:inline">
                  Kiểm tra dữ liệu:
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white/90 dark:bg-slate-900/90 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 shadow-2xs">
                  <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Hợp lệ: {Math.max(0, rawEmployees.length - totalErrors)}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white/90 dark:bg-slate-900/90 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 shadow-2xs">
                  <AlertTriangle size={13} className="text-amber-500" />
                  <span>Cảnh báo: {totalWarnings}</span>
                </span>
                {totalErrors > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white/90 dark:bg-slate-900/90 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-800/80 shadow-2xs">
                    <XCircle size={13} className="text-red-500" />
                    <span>Lỗi: {totalErrors}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold font-mono tabular-nums bg-white/90 dark:bg-slate-900/90 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shadow-2xs">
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
            <div className="p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center flex flex-col items-center justify-center gap-2">
              <Info size={28} className="text-slate-400 opacity-60" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Chưa có dữ liệu bảng lương cho tháng {selectedMonth}
              </p>
              <p className="text-xs text-slate-400 max-w-md">
                Vui lòng chọn tháng khác bằng bộ chọn tháng phía trên hoặc bấm "Tải file Excel khác" để tính toán ngay.
              </p>
            </div>
          )}
{/* BƯỚC 3: TỔNG QUAN TÀI CHÍNH TOÀN CÔNG TY (KPI DASHBOARD) */}
      {activeSummary && (
        <div className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="size-5 text-emerald-600 dark:text-emerald-400" />
                <span>{isElevated ? "Tổng hợp Quỹ Lương & Thuế Toàn Doanh Nghiệp" : "Tổng hợp Thu Nhập & Thuế Cá Nhân"}</span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                  {activeSummary.totalEmployees} nhân sự {treeSelectedDept || treeSelectedEmp ? `(Đã lọc / ${calculatedList.length})` : ""}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kỳ áp dụng: {activeSummary.period === "H1_2026" ? "6 tháng đầu năm 2026" : "6 tháng cuối năm 2026"}
              </p>
            </div>

            {/* Nút hành động */}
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
                    {myPayslip.fullName} ({myPayslip.employeeCode})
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
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {/* 1. Tổng Gross */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-400 block truncate">
                1. TỔNG QUỸ GROSS
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalGross)}
              </p>
              <span className="text-[10px] text-slate-400 font-mono tabular-nums truncate block">
                OT: {formatVND(activeSummary.totalOTAmount)}
              </span>
            </div>

            {/* 2. Tổng BH NLĐ */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 block truncate">
                2. BH NLĐ (10.5%)
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-amber-700 dark:text-amber-300 truncate my-1">
                {formatVND(activeSummary.totalEmployeeInsurance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Trích nộp BHXH/YT/TN</span>
            </div>

            {/* 3. Tổng Thuế TNCN */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 block truncate">
                3. THUẾ TNCN
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-purple-700 dark:text-purple-300 truncate my-1">
                {formatVND(activeSummary.totalPIT)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Nộp Ngân sách NN</span>
            </div>

            {/* 4. Tổng Lương NET (Gross - BH - Thuế) */}
            <div className="p-3.5 pb-3.5 bg-blue-50/80 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 block truncate">
                4. TỔNG LƯƠNG NET
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-blue-800 dark:text-blue-300 truncate my-1">
                {formatVND(activeSummary.totalNet)}
              </p>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 truncate block">Gross - BH - Thuế</span>
            </div>

            {/* 5. Tổng Tạm Ứng */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 block truncate">
                5. TẠM ỨNG (EWA)
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-red-700 dark:text-red-400 truncate my-1">
                {formatVND(activeSummary.totalAdvance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Đã chi giữa kỳ</span>
            </div>

            {/* 6. Tổng Thực Lĩnh (Net - Tạm ứng) */}
            <div className="p-3.5 pb-3.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-300 dark:border-emerald-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 block truncate">
                6. THỰC LĨNH CK
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-emerald-800 dark:text-emerald-300 truncate my-1">
                {formatVND(activeSummary.totalFinalTakeHome)}
              </p>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium truncate block">Net - Tạm ứng</span>
            </div>

            {/* 7. Chi Phí Doanh Nghiệp */}
            <div className="p-3.5 pb-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0 flex flex-col justify-between">
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block truncate">
                7. CHI PHÍ DN (22%)
              </span>
              <p className="text-lg font-bold tracking-tight font-mono tabular-nums text-slate-900 dark:text-white truncate my-1">
                {formatVND(activeSummary.totalEmployerCost)}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate block">
                BH: {formatVND(activeSummary.totalEmployerInsurance)}
              </span>
            </div>
          </div>

          {/* BƯỚC 3.5: CẤU HÌNH CHÍNH SÁCH PHỤ CẤP & PHÚC LỢI DOANH NGHIỆP (KHÚC GIỮA) */}
          {!isAllowanceConfigExpanded ? (
            /* THANH TÓM TẮT CHÍNH SÁCH PHỤ CẤP (DẠNG THU GỌN - MẶC ĐỊNH) */
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3 sm:px-4 shadow-xs transition-all hover:border-emerald-300 dark:hover:border-emerald-700/80">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div 
                  className="flex items-center gap-2.5 min-w-0 cursor-pointer select-none flex-1"
                  onClick={() => setIsAllowanceConfigExpanded(true)}
                  title="Bấm để mở rộng tùy chỉnh chính sách phụ cấp"
                >
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-center shrink-0 shadow-2xs">
                    <Sliders size={16} weight="bold" />
                  </div>
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
                      Chính sách phụ cấp:
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                      Đang áp dụng {companyAllowances.filter((a) => a.enabled).length}/{companyAllowances.length} mục
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      ({companyAllowances.filter((a) => a.enabled).map((a) => a.shortName.split("/")[0].trim()).join(", ")})
                    </span>
                    <span className="hidden md:inline-block text-xs text-slate-400 dark:text-slate-500">•</span>
                    <span className="hidden md:inline-block text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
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
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Bật/tắt ô kiểm để áp dụng hoặc sửa số tiền phụ cấp cho toàn bộ nhân sự theo thời gian thực.
                    </p>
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
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm overflow-hidden">
            {/* THANH TÌM KIẾM & BỘ LỌC */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Tìm theo Mã NV hoặc Tên..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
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
              </div>

              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 self-end sm:self-center">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                  <Receipt size={14} className="text-emerald-500" />
                  <span>Bấm vào nhân sự để xem Phiếu lương Gross - Net</span>
                </span>
                <span>
                  Hiển thị <strong>{filteredCalculated.length}</strong> / {calculatedList.length} nhân sự
                </span>
              </div>
            </div>

            {/* BẢNG DỮ LIỆU CUỘN NGANG ĐẦY ĐỦ GROSS - NET */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm scroll-smooth min-h-[380px] 2xl:min-h-[520px] 3xl:min-h-[660px]">
              <table className="w-full min-w-[1360px] text-left text-xs whitespace-nowrap border-separate border-spacing-0">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="px-1.5 py-2.5 w-16 min-w-16 text-center sticky left-0 bg-slate-50 dark:bg-slate-800 z-30 font-bold border-b border-slate-200 dark:border-slate-700">Mã NV</th>
                    <th className="px-2.5 py-2.5 min-w-[140px] max-w-[170px] sticky left-16 bg-slate-50 dark:bg-slate-800 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] font-bold border-b border-slate-200 dark:border-slate-700">Họ và Tên</th>
                    <th className="px-2.5 py-2.5 min-w-[110px] max-w-[140px] border-b border-slate-200 dark:border-slate-700">Bộ Phận</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Lương CB</th>

                    {/* CỤM CỘT PHỤ CẤP & HỖ TRỢ (3 NHÓM CHUẨN THUẾ) */}
                    {!isAllowanceColumnExpanded ? (
                      <th className="px-2.5 py-2.5 text-right pr-3 min-w-[145px] border-b border-slate-200 dark:border-slate-700 bg-amber-50/40 dark:bg-amber-950/20">
                        <div className="flex items-center justify-end gap-1.5">
                          <span title="Phụ cấp & Hỗ trợ (Ăn trưa, ĐT, Chuyên cần, Trách nhiệm...)">Phụ Cấp &amp; Hỗ Trợ</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsAllowanceColumnExpanded(true);
                            }}
                            title="Bung cột chi tiết: PC Miễn thuế (Ăn trưa, ĐT...) và PC Chịu thuế (Chức vụ, CC...)"
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/60 text-[10px] text-amber-800 dark:text-amber-200 transition-all cursor-pointer font-bold"
                          >
                            <Plus size={10} weight="bold" />
                            <span>Bung</span>
                          </button>
                        </div>
                      </th>
                    ) : (
                      <>
                        <th className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] border-b border-slate-200 dark:border-slate-700 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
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
                              <Minus size={10} weight="bold" />
                            </button>
                          </div>
                        </th>
                        <th className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] border-b border-slate-200 dark:border-slate-700 bg-purple-50/70 dark:bg-purple-950/40 text-purple-800 dark:text-purple-300">
                          <span title="Nhóm 2: Chuyên cần, Trách nhiệm/Chức vụ, Thâm niên...">PC Chịu Thuế</span>
                        </th>
                      </>
                    )}

                    <th className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Tiền OT</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-bold text-slate-900 dark:text-white bg-slate-100/70 dark:bg-slate-800/70 min-w-[125px] border-b border-slate-200 dark:border-slate-700">
                      Tổng Gross
                    </th>
                    <th className="px-2.5 py-2.5 text-right pr-3 text-amber-600 dark:text-amber-400 min-w-[125px] border-b border-slate-200 dark:border-slate-700">BH NLĐ (10.5%)</th>
                    <th className="px-1.5 py-2.5 text-center w-16 min-w-16 border-b border-slate-200 dark:border-slate-700">NPT</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 text-purple-600 dark:text-purple-400 font-bold min-w-[125px] border-b border-slate-200 dark:border-slate-700">Thuế TNCN</th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-bold text-blue-700 dark:text-blue-400 bg-blue-100/70 dark:bg-blue-950/60 min-w-[125px] border-b border-slate-200 dark:border-slate-700">
                      Lương NET
                    </th>
                    <th className="px-2.5 py-2.5 text-right pr-3 font-bold text-red-600 dark:text-red-400 bg-red-100/70 dark:bg-red-950/60 min-w-[125px] border-b border-slate-200 dark:border-slate-700">
                      Tạm Ứng
                    </th>
                    <th className="px-3 py-2.5 text-right pr-3 font-extrabold text-emerald-800 dark:text-emerald-300 bg-[#d1fae5] dark:bg-[#064e3b] sticky right-0 z-30 shadow-[-3px_0_6px_-2px_rgba(0,0,0,0.08)] min-w-[130px] whitespace-nowrap border-b border-slate-200 dark:border-slate-700">
                      Thực Lĩnh
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCalculated.length === 0 ? (
                    <tr>
                      <td colSpan={isAllowanceColumnExpanded ? 13 : 12} className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm border-b border-slate-100 dark:border-slate-800">
                        Không tìm thấy nhân sự phù hợp với điều kiện tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredCalculated.map((emp) => (
                      <tr
                        key={emp.rowNumber}
                        onClick={() => setSelectedEmployeeForPayslip(emp)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group"
                      >
                        <td className="px-1.5 py-2.5 w-16 min-w-16 text-center font-mono text-[11px] font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/50 z-20 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.employeeCode}
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[140px] max-w-[170px] truncate font-semibold text-slate-800 dark:text-slate-200 sticky left-16 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/50 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] border-b border-slate-100 dark:border-slate-800/80">
                          {emp.fullName}
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[110px] max-w-[140px] truncate text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800/80" title={emp.department}>
                          {emp.department}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.baseSalary)}
                        </td>

                        {/* HIỂN THỊ CỤM CỘT PHỤ CẤP & HỖ TRỢ */}
                        {!isAllowanceColumnExpanded ? (
                          <td className="px-2.5 py-2.5 text-right pr-3 min-w-[145px] font-mono tabular-nums text-slate-800 dark:text-slate-200 border-b border-slate-100 dark:border-slate-800/80">
                            {(emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances)) > 0 ? (
                              <span className="font-semibold text-slate-900 dark:text-white">
                                {formatVND(emp.totalAllowances ?? (emp.taxableAllowances + emp.nonTaxableAllowances))}
                              </span>
                            ) : (
                              <span className="text-slate-300 dark:text-slate-600">-</span>
                            )}
                          </td>
                        ) : (
                          <>
                            <td className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 bg-emerald-50/20 dark:bg-emerald-950/10 border-b border-slate-100 dark:border-slate-800/80">
                              {emp.nonTaxableAllowances > 0 ? formatVND(emp.nonTaxableAllowances) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                            </td>
                            <td className="px-2.5 py-2.5 text-right pr-3 min-w-[135px] font-mono tabular-nums text-purple-700 dark:text-purple-400 bg-purple-50/20 dark:bg-purple-950/10 border-b border-slate-100 dark:border-slate-800/80">
                              {emp.taxableAllowances > 0 ? formatVND(emp.taxableAllowances) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                            </td>
                          </>
                        )}

                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.totalOTAmount > 0 ? (
                            <span title={`Miễn thuế: ${formatVND(emp.otExemptAmount)}`}>
                              {formatVND(emp.totalOTAmount)}
                            </span>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.grossSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums text-amber-600 dark:text-amber-400 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.totalInsuranceEmployee > 0 ? formatVND(emp.totalInsuranceEmployee) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-1.5 py-2.5 text-center w-16 min-w-16 text-slate-700 dark:text-slate-300 font-mono tabular-nums border-b border-slate-100 dark:border-slate-800/80">
                          {emp.dependentsCount}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-purple-600 dark:text-purple-400 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.pitAmount > 0 ? formatVND(emp.pitAmount) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20 border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.netSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right pr-3 min-w-[125px] font-mono tabular-nums font-bold text-red-600 dark:text-red-400 bg-red-50/40 dark:bg-red-950/20 border-b border-slate-100 dark:border-slate-800/80">
                          {emp.advanceAmount > 0 ? formatVND(emp.advanceAmount) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right pr-3 sticky right-0 z-20 shadow-[-3px_0_6px_-2px_rgba(0,0,0,0.08)] bg-[#ecfdf5] dark:bg-[#062016] group-hover:bg-[#d1fae5] dark:group-hover:bg-[#064e3b] font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap min-w-[130px] border-b border-slate-100 dark:border-slate-800/80">
                          {formatVND(emp.finalTakeHome)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* MODAL XEM PHIẾU LƯƠNG CÁ NHÂN CHI TIẾT (PAYSLIP GROSS - NET) */}
          {selectedEmployeeForPayslip && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
                {/* Modal Header */}
                <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <span className="p-2.5 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-2xl">
                      <Receipt size={24} />
                    </span>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                        Phiếu Lương Chi Tiết Gross - Net
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {selectedEmployeeForPayslip.fullName} ({selectedEmployeeForPayslip.employeeCode}) • {selectedEmployeeForPayslip.department}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedEmployeeForPayslip(null)}
                    className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X size={20} />
                  </button>
                </div>

                {/* Payslip Waterfall Body */}
                {(() => {
                  const actualWorkDays = selectedEmployeeForPayslip.actualWorkDays !== undefined ? selectedEmployeeForPayslip.actualWorkDays : 26;
                  const standardWorkDays = selectedEmployeeForPayslip.standardWorkDays || 26;
                  const actualWorkHours = selectedEmployeeForPayslip.actualWorkHours !== undefined ? selectedEmployeeForPayslip.actualWorkHours : Math.round(actualWorkDays * 8 * 10) / 10;
                  const otNormalHours = selectedEmployeeForPayslip.otNormalHours ?? 0;
                  const otWeekendHours = selectedEmployeeForPayslip.otWeekendHours ?? 0;
                  const otHolidayHours = selectedEmployeeForPayslip.otHolidayHours ?? 0;
                  const totalOTHours = selectedEmployeeForPayslip.totalOTHours ?? (otNormalHours + otWeekendHours + otHolidayHours);
                  const totalWorkHours = selectedEmployeeForPayslip.totalWorkHours ?? Math.round((actualWorkHours + totalOTHours) * 10) / 10;

                  return (
                    <div className="flex flex-col gap-4 text-xs">
                      {/* Khối I: Thu nhập Gross */}
                      <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                        <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                          <span>I. TỔNG THU NHẬP GROSS</span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400">
                            {formatVND(selectedEmployeeForPayslip.grossSalary)}
                          </span>
                        </div>

                        {/* THẺ THỐNG KÊ TỔNG GIỜ LÀM VIỆC & SỐ GIỜ TĂNG CA */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 bg-white dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-700/60 mb-3 shadow-2xs">
                          <div className="flex flex-col">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                              Tổng giờ làm việc
                            </span>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <Clock size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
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
                              <Timer size={16} className={totalOTHours > 0 ? "text-amber-500 shrink-0" : "text-slate-400 shrink-0"} />
                              <span className={`text-sm font-bold font-mono ${totalOTHours > 0 ? "text-amber-600 dark:text-amber-400" : "text-slate-700 dark:text-slate-300"}`}>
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
                            <div className="text-sm font-bold text-slate-900 dark:text-white font-mono mt-0.5">
                              {formatVND(selectedEmployeeForPayslip.hourlyRate)}
                            </div>
                            <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                              Chuẩn {standardWorkDays * 8}h / tháng
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2.5 text-slate-600 dark:text-slate-300">
                          <div>
                            <div className="flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                              <span>1. Lương cơ bản theo ngày công:</span>
                              <span className="font-mono">{formatVND(selectedEmployeeForPayslip.baseSalary)}</span>
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pl-2 mt-0.5">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-400 font-medium text-[10px]">
                                <Clock size={11} />
                                {actualWorkDays}/{standardWorkDays} công ({actualWorkHours} giờ)
                              </span>
                              <span>•</span>
                              <span>Tổng giờ làm: <strong className="font-mono text-slate-700 dark:text-slate-300">{totalWorkHours}h</strong> (gồm {actualWorkHours}h chuẩn + {totalOTHours}h OT)</span>
                            </div>
                          </div>

                          {/* CỤM PHỤ CẤP & HỖ TRỢ THEO 3 NHÓM CHUẨN THUẾ & BHXH */}
                          <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1.5">
                            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                              <span>2. Phụ cấp &amp; Hỗ trợ (Tổng cộng):</span>
                              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                {formatVND(selectedEmployeeForPayslip.totalAllowances ?? (selectedEmployeeForPayslip.taxableAllowances + selectedEmployeeForPayslip.nonTaxableAllowances))}
                              </span>
                            </div>

                            {/* NHÓM 1: CÁC PHỤ CẤP MIỄN THUẾ TNCN */}
                            <div className="pl-2 space-y-1">
                              <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold text-[11px]">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                  <span>Nhóm 1: Phụ cấp miễn thuế TNCN (Ăn trưa, ĐT, Trang phục, Xăng xe...):</span>
                                </span>
                                <span className="font-mono">{formatVND(selectedEmployeeForPayslip.nonTaxableAllowances)}</span>
                              </div>

                              {selectedEmployeeForPayslip.allowanceBreakdown && selectedEmployeeForPayslip.allowanceBreakdown.some(a => a.category === "tax_exempt") ? (
                                <div className="pl-4 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {selectedEmployeeForPayslip.allowanceBreakdown
                                    .filter(a => a.category === "tax_exempt")
                                    .map((a, i) => (
                                      <div key={i} className="flex justify-between">
                                        <span>• {a.name}:</span>
                                        <span className="font-mono">
                                          {formatVND(a.totalAmount)}
                                          {a.excessTaxableAmount > 0 && (
                                            <span className="text-rose-500 ml-1">
                                              (Vượt hạn mức +{formatVND(a.excessTaxableAmount)} tính thuế)
                                            </span>
                                          )}
                                        </span>
                                      </div>
                                    ))}
                                </div>
                              ) : (
                                <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span>• Tiền ăn trưa, điện thoại, công tác phí miễn thuế theo hạn mức quy định</span>
                                </div>
                              )}
                            </div>

                            {/* NHÓM 2: PHỤ CẤP THEO HIỆU SUẤT & PHÚC LỢI (CHỊU THUẾ TNCN) */}
                            <div className="pl-2 space-y-1">
                              <div className="flex justify-between text-purple-700 dark:text-purple-400 font-semibold text-[11px]">
                                <span className="flex items-center gap-1.5">
                                  <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                                  <span>Nhóm 2: Phụ cấp hiệu suất &amp; phúc lợi (Chịu thuế TNCN):</span>
                                </span>
                                <span className="font-mono">{formatVND(selectedEmployeeForPayslip.taxableAllowances)}</span>
                              </div>

                              {selectedEmployeeForPayslip.allowanceBreakdown && selectedEmployeeForPayslip.allowanceBreakdown.some(a => a.category === "taxable") ? (
                                <div className="pl-4 space-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  {selectedEmployeeForPayslip.allowanceBreakdown
                                    .filter(a => a.category === "taxable")
                                    .map((a, i) => (
                                      <div key={i} className="flex justify-between items-center">
                                        <span className="flex items-center gap-1">
                                          <span>• {a.name}</span>
                                          {a.isInsuranceSubject && (
                                            <span className="px-1 py-0.2 rounded text-[9px] font-bold bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                                              Đóng BHXH
                                            </span>
                                          )}:
                                        </span>
                                        <span className="font-mono">{formatVND(a.totalAmount)}</span>
                                      </div>
                                    ))}
                                </div>
                              ) : (
                                <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400">
                                  <span>• Phụ cấp trách nhiệm, chuyên cần, chức vụ</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* NHÓM 3: TIỀN LÀM THÊM GIỜ & LÀM ĐÊM (OT) */}
                          <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1.5">
                            <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                              <span className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                                <span>3. Nhóm 3: Tiền làm thêm giờ (OT 150%, 200%, 300%):</span>
                                <span className="ml-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300">
                                  {totalOTHours > 0 ? `${totalOTHours} giờ tăng ca` : `0 giờ tăng ca`}
                                </span>
                              </span>
                              <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.totalOTAmount)}</span>
                            </div>

                            {selectedEmployeeForPayslip.totalOTAmount > 0 || totalOTHours > 0 ? (
                              <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
                                {/* Khối bóc tách chi tiết số giờ tăng ca theo quy định */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-800/50 text-[10px]">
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
                                </div>

                                <div className="flex justify-between">
                                  <span>• Phần trả theo giờ bình thường (chịu thuế TNCN):</span>
                                  <span className="font-mono">{formatVND(selectedEmployeeForPayslip.otTaxableAmount)}</span>
                                </div>
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                                  <span>• Phần trả cao hơn do làm thêm giờ (MIỄN THUẾ TNCN theo Điều 9 TT 111/2013):</span>
                                  <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.otExemptAmount)}</span>
                                </div>
                              </div>
                            ) : (
                              <div className="pl-4 text-[11px] text-slate-400 flex items-center gap-1.5">
                                <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                                <span>Số giờ tăng ca: <strong className="text-slate-600 dark:text-slate-400">0 giờ</strong> • Không phát sinh giờ làm thêm trong kỳ</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                  {/* Khối II: Các khoản giảm trừ theo luật */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span>II. BẢO HIỂM NLĐ &amp; NGHĨA VỤ THUẾ TNCN</span>
                      <span className="font-mono text-purple-600 dark:text-purple-400">
                        {formatDeductionVND(selectedEmployeeForPayslip.totalInsuranceEmployee + selectedEmployeeForPayslip.pitAmount)}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between text-amber-700 dark:text-amber-400 font-semibold">
                        <span>Tổng bảo hiểm bắt buộc NLĐ đóng (10.5%):</span>
                        <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.totalInsuranceEmployee)}</span>
                      </div>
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

                      <div className="flex justify-between pt-1">
                        <span>Giảm trừ gia cảnh bản thân:</span>
                        <span className="font-mono">{formatVND(selectedEmployeeForPayslip.personalDeduction)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Giảm trừ {selectedEmployeeForPayslip.dependentsCount} người phụ thuộc:</span>
                        <span className="font-mono">{formatVND(selectedEmployeeForPayslip.dependentDeduction)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Thu nhập tính thuế:</span>
                        <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.assessableIncome)}</span>
                      </div>
                      <div className="flex justify-between text-purple-700 dark:text-purple-400 font-semibold">
                        <span>Thuế TNCN phải nộp (Biểu lũy tiến từng phần):</span>
                        <span className="font-mono">{formatDeductionVND(selectedEmployeeForPayslip.pitAmount)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Khối III: Lương Net & Thực lĩnh */}
                  <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-200 dark:border-blue-900/50">
                    <div className="flex justify-between items-center font-extrabold text-blue-900 dark:text-blue-300 text-sm mb-2 pb-2 border-b border-blue-200 dark:border-blue-800">
                      <span>III. LƯƠNG NET (Gross - BH NLĐ - Thuế TNCN)</span>
                      <span className="font-mono text-base">{formatVND(selectedEmployeeForPayslip.netSalary)}</span>
                    </div>

                    <div className="space-y-1.5 text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between text-red-600 dark:text-red-400">
                        <span>Khấu trừ tạm ứng lương trong kỳ (EWA / Advance):</span>
                        <span className="font-mono font-medium">{formatDeductionVND(selectedEmployeeForPayslip.advanceAmount)}</span>
                      </div>
                    </div>

                    <div className="mt-3 p-3 bg-emerald-600 text-white rounded-xl flex justify-between items-center shadow-md">
                      <div>
                        <span className="text-xs font-semibold block opacity-90">IV. THỰC LĨNH CHUYỂN KHOẢN</span>
                        <span className="text-[10px] opacity-80">(Net trừ Tạm ứng)</span>
                      </div>
                      <span className="text-2xl font-extrabold tabular-nums tracking-tight">
                        {formatVND(selectedEmployeeForPayslip.finalTakeHome)}
                      </span>
                    </div>
                  </div>

                  {/* Khối IV: Chi phí Doanh nghiệp đóng (Thông tin quản trị) */}
                  <div className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] text-slate-500 dark:text-slate-400 flex justify-between items-center">
                    <span>Chi phí Doanh nghiệp bảo hiểm đóng thêm (22% BHXH, YT, TN, TNLĐ):</span>
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      {formatVND(selectedEmployeeForPayslip.totalInsuranceEmployer)} • Tổng chi phí DN: {formatVND(selectedEmployeeForPayslip.totalEmployerCost)}
                    </span>
                  </div>
                </div>
              );
            })()}

                {/* Modal Footer */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-semibold transition-colors"
                  >
                    <Printer size={15} />
                    <span>In Phiếu Lương</span>
                  </button>
                  <button
                    onClick={() => setSelectedEmployeeForPayslip(null)}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* MODAL HƯỚNG DẪN QUY CHẾ TÍNH LƯƠNG & BẢO HIỂM & THUẾ (ERP STANDARD) */}
          {isPolicyGuideOpen && (
            <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
                {/* Modal Header */}
                <div className="flex items-start justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/80 flex items-center justify-center shrink-0 shadow-2xs">
                      <Info size={22} weight="bold" />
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
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <Clock size={16} className="text-emerald-600 dark:text-emerald-400" />
                        <span>Làm thêm giờ (OT) &amp; Phần phụ trội miễn thuế TNCN</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        Điểm i Khoản 1 Điều 3 TT 111/2013
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Lương làm thêm giờ trả theo tỷ lệ luật định: Ngày thường tối thiểu <strong>150%</strong>, Ngày nghỉ tuần <strong>200%</strong>, Ngày lễ/Tết <strong>300%</strong>. Phần tiền phụ trội vượt trên mức lương làm việc bình thường (50%, 100%, 200%) được <strong>miễn 100% thuế TNCN</strong>; chỉ phần lương 100% cơ bản tính vào thu nhập chịu thuế.
                    </p>
                  </div>

                  {/* 2. Bảo hiểm bắt buộc */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <ShieldCheck size={16} className="text-amber-600 dark:text-amber-400" />
                        <span>Trích nộp Bảo hiểm bắt buộc (BHXH, BHYT, BHTN)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                        QĐ 595/QĐ-BHXH &amp; Luật BHXH
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      • <strong>Người lao động trích 10.5%</strong>: BHXH 8%, BHYT 1.5%, BHTN 1%. Khoản này được trừ toàn bộ khỏi thu nhập trước khi tính thuế TNCN.<br />
                      • <strong>Doanh nghiệp đóng thêm 21.5% - 22%</strong>: BHXH 17.5%, BHYT 3%, BHTN 1%, BHTNLĐ 0.5% (tính vào chi phí hợp lý của doanh nghiệp).
                    </p>
                  </div>

                  {/* 3. Tạm ứng lương EWA */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <Receipt size={16} className="text-purple-600 dark:text-purple-400" />
                        <span>Tạm ứng lương linh hoạt (Earned Wage Access - EWA)</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        Khấu trừ chuyển khoản
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Số tiền tạm ứng được khấu trừ trực tiếp khi giải ngân chuyển khoản cuối kỳ: <code>Thực Lĩnh = Lương NET - Tạm ứng EWA</code>. Việc tạm ứng giữa tháng hoàn toàn không làm thay đổi thu nhập chịu thuế hoặc nghĩa vụ thuế TNCN của nhân sự.
                    </p>
                  </div>

                  {/* 4. Batch Excel Engine */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                        <FileSpreadsheet size={16} className="text-blue-600 dark:text-blue-400" />
                        <span>Tính lương hàng loạt &amp; Xuất tệp Excel chuẩn Kế toán</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        Decimal.js 100%
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      Toàn bộ phép tính tài chính được xử lý chính xác tuyệt đối qua engine Decimal.js (chống sai số dấu phẩy động). Hỗ trợ tải file mẫu chuẩn, kiểm tra lỗi hợp lệ tự động và xuất file Excel chi tiết cho phòng Kế toán.
                    </p>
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
        </div>
      </div>
    </div>
  );
}
