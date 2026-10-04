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
  User,
  Folder,
} from "@phosphor-icons/react";
import {
  RawEmployeeRow,
  ValidationError,
  CalculatedEmployeePayroll,
  PayrollBatchSummary,
} from "@/types/batch-payroll";
import { Period } from "@/types/salary";
import { CompanyEmployee } from "@/types/attendance";
import AttendanceEmployeeTree from "@/components/attendance/attendance-employee-tree";
import {
  downloadPayrollTemplate,
  parsePayrollExcel,
  validatePayrollData,
  exportPayrollExcel,
  SAMPLE_EMPLOYEES_DATA,
} from "@/lib/excel/excel-payroll";
import { calculatePayrollBatchAsync } from "@/lib/tax/batch-payroll-engine";
import { formatVND } from "@/lib/utils/currency-formatter";
import TermHelp from "@/components/shared/term-help";
import MonthCalendarPicker from "@/components/shared/month-calendar-picker";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";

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

  // Mặc định đối với tài khoản từ Admin trở xuống: chỉ xem tháng trước (đã chốt kỳ)
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const d = new Date();
    const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  });

  // Nếu là Admin, tự động chuyển về tháng hiện tại
  useEffect(() => {
    if (!authLoading && isElevated && selectedMonth === prevMonthStr) {
      setSelectedMonth(currentMonthStr);
    }
  }, [authLoading, isElevated, currentMonthStr, prevMonthStr]);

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

  // Bộ lọc bảng xem trước
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");

  // State Cây cơ cấu nhân sự & phòng ban (AttendanceEmployeeTree)
  const [companyEmployees, setCompanyEmployees] = useState<CompanyEmployee[]>([]);
  const [treeSelectedEmpId, setTreeSelectedEmpId] = useState<string | null>(null);
  const [treeSelectedDept, setTreeSelectedDept] = useState<string | null>(null);
  const [treeSelectedEmp, setTreeSelectedEmp] = useState<CompanyEmployee | null>(null);

  const fetchCompanyEmployees = useCallback(async () => {
    try {
      const res = await fetch("/api/employees");
      const data = await res.json();
      if (data?.employees && Array.isArray(data.employees)) {
        setCompanyEmployees(data.employees);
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
      const res = await fetch("/api/payroll/generate-from-attendance", {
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

      setRawEmployees(data.rawEmployees);
      setFileName(`Bang_Luong_HeThong_${selectedMonth}.xlsx`);
      setFileSize(`${data.rawEmployees.length} nhân sự`);
      
      // Gán trực tiếp kết quả tính toán siêu tốc từ Rule Engine (Decimal.js)
      setCalculatedList(data.calculatedList);
      setSummary(data.summary);
      setValidationErrors([]);
      setLastSyncedAt(new Date());

      if (!silent) {
        setSyncMessage({
          type: "success",
          text: `Đã tự động trích xuất và tính toán bảng lương cho ${data.rawEmployees.length} nhân sự từ dữ liệu Chấm công & Tạm ứng tháng ${selectedMonth}.`,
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
    setRawEmployees(formattedSample);
    setDataSource("custom_file");
    setFileName("Du_Lieu_Mau_Doanh_Nghiep.xlsx");
    setFileSize("14.5 KB");
    const errors = validatePayrollData(formattedSample);
    setValidationErrors(errors);
    setCalculatedList([]);
    setSummary(null);
  };

  // 3. Xử lý khi upload file (Tự động tính toán bảng lương ngay lập tức)
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setFileName(file.name);
      setFileSize((file.size / 1024).toFixed(1) + " KB");
      const rows = await parsePayrollExcel(file);
      setRawEmployees(rows);
      setDataSource("custom_file");
      
      const errors = validatePayrollData(rows);
      setValidationErrors(errors);
      
      // Tự động tính toán tức thì ngay khi nạp file
      setIsProcessing(true);
      const { calculatedList: resultList, summary: resultSummary } =
        await calculatePayrollBatchAsync(rows, period, (percent) => {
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

      return matchSearch && matchTree && matchDept;
    });
  }, [calculatedList, searchTerm, treeSelectedEmpId, treeSelectedDept, treeSelectedEmp, selectedDept]);

  // Tổng hợp quỹ lương động theo kết quả lọc (Cây nhân sự / Bộ phận / Tìm kiếm)
  const displaySummary = useMemo((): PayrollBatchSummary | null => {
    if (!summary) return null;
    if (!treeSelectedEmpId && !treeSelectedDept && selectedDept === "all" && !searchTerm) {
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
    return (
      calculatedList.find(
        (c) =>
          (user.employee_code && c.employeeCode === user.employee_code) ||
          (user.username && (c.employeeCode === user.username || c.fullName === user.full_name)) ||
          (user.id && c.employeeCode === user.id)
      ) || calculatedList[0]
    );
  }, [user, calculatedList]);

  // Quyền truy cập: Tài khoản từ Admin trở xuống (Nhân viên) chỉ xem được Bảng lương cá nhân và chỉ xem được tháng trước (đã chốt kỳ công)
  if (!authLoading && !isElevated) {
    if (!user) {
      return (
        <div className="w-full max-w-xl mx-auto py-24 px-4 text-center space-y-4 font-sans">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto shadow-xs">
            <Receipt size={32} weight="bold" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Vui lòng đăng nhập để xem Phiếu lương cá nhân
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

    // Nếu người dùng chọn tháng hiện tại (đang diễn ra, chưa kết thúc tháng)
    const isOngoingMonth = selectedMonth >= currentMonthStr;

    return (
      <div className="w-full max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 py-6 space-y-6">
        {/* Tiêu đề & Bộ chọn tháng */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-xl">
                <Receipt size={22} weight="bold" />
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                Bảng Lương Cá Nhân (Phiếu Lương Điện Tử)
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Tra cứu thu nhập Gross - Net, chi tiết bảo hiểm, giảm trừ gia cảnh &amp; thuế TNCN theo luật hiện hành.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Bộ chọn tháng cho nhân viên */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 pl-2">Kỳ lương:</span>
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-bold rounded-xl px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 shadow-2xs focus:outline-hidden cursor-pointer"
              >
                <option value={prevMonthStr}>
                  Tháng {prevMonthStr.split("-")[1]}/{prevMonthStr.split("-")[0]} (Đã chốt)
                </option>
                <option value="2026-08">
                  Tháng 08/2026 (Đã chốt)
                </option>
                <option value="2026-07">
                  Tháng 07/2026 (Đã chốt)
                </option>
                <option value={currentMonthStr}>
                  Tháng {currentMonthStr.split("-")[1]}/{currentMonthStr.split("-")[0]} (Chưa chốt kỳ)
                </option>
              </select>
            </div>

            {!isOngoingMonth && myPayslip && (
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                <Printer size={16} />
                <span>In Phiếu Lương</span>
              </button>
            )}
          </div>
        </div>

        {/* TH1: Người dùng chọn tháng hiện tại hoặc tương lai (chưa kết thúc tháng -> chưa chốt) */}
        {isOngoingMonth ? (
          <div className="p-8 sm:p-12 rounded-3xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-center space-y-4 shadow-sm animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto shadow-xs">
              <CalendarCheck size={32} weight="bold" />
            </div>
            <div className="max-w-xl mx-auto space-y-2">
              <span className="px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider rounded-full bg-amber-200/80 dark:bg-amber-900/80 text-amber-800 dark:text-amber-200">
                Kỳ lương đang diễn ra • Chưa chốt công
              </span>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white pt-1">
                Kỳ lương Tháng {selectedMonth.split("-")[1]}/{selectedMonth.split("-")[0]} chưa đến ngày chốt
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Theo quy chế tính lương doanh nghiệp, bảng lương tháng chỉ được xuất hoàn thiện sau khi kết thúc ngày cuối cùng của tháng, khi toàn bộ dữ liệu chấm công, đăng ký nghỉ phép, tăng ca OT và các khoản tạm ứng EWA được phòng Kế toán - Nhân sự đối soát chuẩn xác.
              </p>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Bạn chỉ có thể xem bảng lương hoàn thiện của các kỳ đã kết thúc (tháng trước: Tháng {prevMonthStr.split("-")[1]}/{prevMonthStr.split("-")[0]}).
              </p>
            </div>
            <div className="pt-2 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setSelectedMonth(prevMonthStr)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm shadow-emerald-600/25 flex items-center gap-1.5 cursor-pointer"
              >
                <Receipt size={16} />
                <span>Xem bảng lương tháng trước (Tháng {prevMonthStr.split("-")[1]}/{prevMonthStr.split("-")[0]})</span>
              </button>
              <Link
                href="/cham-cong"
                className="px-4 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition-all"
              >
                Xem lịch sử chấm công
              </Link>
            </div>
          </div>
        ) : (
          /* TH2: Xem bảng lương hoàn thiện của tháng trước */
          <div className="space-y-6">
            {isSyncingERP && !myPayslip ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
                <RefreshCw size={28} className="animate-spin text-emerald-600" />
                <p className="text-xs font-medium">Đang tải phiếu lương kỳ Tháng {selectedMonth}...</p>
              </div>
            ) : myPayslip ? (
              <>
                {/* 1. Header Card Thông tin Nhân viên & Kỳ lương */}
                <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-50 via-teal-50/50 to-blue-50 dark:from-emerald-950/40 dark:via-slate-900 dark:to-blue-950/40 border border-emerald-200/80 dark:border-emerald-800/80 flex flex-col md:flex-row md:items-center justify-between gap-5 shadow-xs">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-lg shadow-md shadow-emerald-600/20">
                      {(myPayslip.fullName || "NV").slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                          {myPayslip.fullName}
                        </h2>
                        <span className="px-2 py-0.5 text-[10px] font-mono font-bold bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-300">
                          {myPayslip.employeeCode}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/80 text-emerald-800 dark:text-emerald-200 rounded-full flex items-center gap-1">
                          <CheckCircle2 size={12} weight="fill" />
                          <span>Đã chốt lương hoàn thiện</span>
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        Phòng ban: <strong className="text-slate-700 dark:text-slate-200">{myPayslip.department}</strong> • Người phụ thuộc: <strong className="text-slate-700 dark:text-slate-200">{myPayslip.dependentsCount} người</strong> • Vùng: <strong className="text-slate-700 dark:text-slate-200">Vùng {myPayslip.region}</strong>
                      </p>
                    </div>
                  </div>

                  {/* Thẻ Thực lĩnh nổi bật */}
                  <div className="px-5 py-3.5 rounded-2xl bg-emerald-600 text-white flex flex-col justify-center items-start md:items-end shadow-md shadow-emerald-600/25">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-100">
                      THỰC LĨNH CHUYỂN KHOẢN
                    </span>
                    <span className="text-2xl font-black font-mono tracking-tight tabular-nums">
                      {formatVND(myPayslip.finalTakeHome)}
                    </span>
                    <span className="text-[10px] text-emerald-100/90 mt-0.5">
                      Đã quyết toán &amp; thanh toán
                    </span>
                  </div>
                </div>

                {/* 2. 4 Thẻ KPI Tóm Tắt */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 block">
                      Tổng thu nhập Gross
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                      {formatVND(myPayslip.grossSalary)}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Lương HĐ + Phụ cấp + OT
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 block">
                      Bảo hiểm NLĐ đóng (10.5%)
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-amber-600 dark:text-amber-400 mt-1 block">
                      -{formatVND(myPayslip.totalInsuranceEmployee)}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      BHXH 8%, BHYT 1.5%, BHTN 1%
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 block">
                      Thuế TNCN khấu trừ
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-purple-600 dark:text-purple-400 mt-1 block">
                      -{formatVND(myPayslip.pitAmount)}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Lũy tiến 7 bậc (Nghị quyết 2026)
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs">
                    <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 block">
                      Tạm ứng EWA đã nhận
                    </span>
                    <span className="text-base sm:text-lg font-black font-mono text-rose-600 dark:text-rose-400 mt-1 block">
                      -{formatVND(myPayslip.advanceAmount)}
                    </span>
                    <span className="text-[10px] text-slate-400 mt-0.5 block">
                      Khấu trừ trong kỳ lương
                    </span>
                  </div>
                </div>

                {/* 3. Bảng Bóc Tách Chi Tiết Waterfall */}
                <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5 text-xs">
                  <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <FileSpreadsheet size={18} className="text-emerald-600" />
                      <span>Chi tiết Bảng Lương (Waterfall Breakdown)</span>
                    </h3>
                    <span className="text-[11px] font-medium text-slate-400">
                      Đơn vị tính: VNĐ
                    </span>
                  </div>

                  {/* Khối I: Thu nhập Gross */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between items-center font-bold text-slate-900 dark:text-white text-sm mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span>I. TỔNG THU NHẬP GROSS</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        {formatVND(myPayslip.grossSalary)}
                      </span>
                    </div>
                    <div className="space-y-2 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between">
                        <span>Lương cơ bản hợp đồng đóng BHXH:</span>
                        <span className="font-mono font-medium">{formatVND(myPayslip.baseSalary)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Phụ cấp chịu thuế (trách nhiệm, chức vụ):</span>
                        <span className="font-mono font-medium">{formatVND(myPayslip.taxableAllowances)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Phụ cấp miễn thuế (ăn trưa, xăng xe, điện thoại):</span>
                        <span className="font-mono font-medium">{formatVND(myPayslip.nonTaxableAllowances)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tiền làm thêm giờ OT (Tổng cộng):</span>
                        <span className="font-mono font-medium">{formatVND(myPayslip.totalOTAmount)}</span>
                      </div>
                      {myPayslip.totalOTAmount > 0 && (
                        <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                          <div className="flex justify-between">
                            <span>• Phần chịu thuế:</span>
                            <span className="font-mono">{formatVND(myPayslip.otTaxableAmount)}</span>
                          </div>
                          <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                            <span>• Phần miễn thuế (Điều 9 TT 111/2013):</span>
                            <span className="font-mono">-{formatVND(myPayslip.otExemptAmount)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Khối II: Bảo hiểm & Thuế TNCN */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between items-center font-bold text-slate-900 dark:text-white text-sm mb-2.5 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span>II. BẢO HIỂM NLĐ &amp; THUẾ TNCN</span>
                      <span className="font-mono text-purple-600 dark:text-purple-400">
                        -{formatVND(myPayslip.totalInsuranceEmployee + myPayslip.pitAmount)}
                      </span>
                    </div>
                    <div className="space-y-2 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-400">
                        <span>Tổng bảo hiểm bắt buộc NLĐ đóng (10.5%):</span>
                        <span className="font-mono">-{formatVND(myPayslip.totalInsuranceEmployee)}</span>
                      </div>
                      <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                        <div className="flex justify-between">
                          <span>• BHXH (8%):</span>
                          <span className="font-mono">-{formatVND(myPayslip.bhxhEmployee)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>• BHYT (1.5%):</span>
                          <span className="font-mono">-{formatVND(myPayslip.bhytEmployee)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>• BHTN (1%):</span>
                          <span className="font-mono">-{formatVND(myPayslip.bhtnEmployee)}</span>
                        </div>
                      </div>

                      <div className="flex justify-between pt-1">
                        <span>Giảm trừ gia cảnh bản thân:</span>
                        <span className="font-mono">{formatVND(myPayslip.personalDeduction)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Giảm trừ {myPayslip.dependentsCount} người phụ thuộc:</span>
                        <span className="font-mono">{formatVND(myPayslip.dependentDeduction)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Thu nhập tính thuế:</span>
                        <span className="font-mono font-medium">{formatVND(myPayslip.assessableIncome)}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-purple-700 dark:text-purple-400">
                        <span>Thuế TNCN khấu trừ (Biểu lũy tiến 7 bậc):</span>
                        <span className="font-mono">-{formatVND(myPayslip.pitAmount)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Khối III: Lương Net & Thực lĩnh */}
                  <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-200 dark:border-blue-900/50">
                    <div className="flex justify-between items-center font-extrabold text-blue-900 dark:text-blue-300 text-sm mb-2.5 pb-2 border-b border-blue-200 dark:border-blue-800">
                      <span>III. LƯƠNG NET &amp; THỰC LĨNH CHUYỂN KHOẢN</span>
                      <span className="font-mono text-base">{formatVND(myPayslip.netSalary)}</span>
                    </div>

                    <div className="space-y-2 text-slate-700 dark:text-slate-300">
                      <div className="flex justify-between text-rose-600 dark:text-rose-400 font-medium">
                        <span>Khấu trừ tạm ứng lương trong kỳ (EWA / Advance):</span>
                        <span className="font-mono">-{formatVND(myPayslip.advanceAmount)}</span>
                      </div>
                    </div>

                    <div className="mt-3 p-4 bg-emerald-600 text-white rounded-2xl flex justify-between items-center shadow-md">
                      <div>
                        <span className="text-xs font-bold block opacity-95">IV. SỐ TIỀN THỰC LĨNH CHUYỂN KHOẢN</span>
                        <span className="text-[10px] opacity-80">(Lương Net sau khi trừ các khoản tạm ứng)</span>
                      </div>
                      <span className="text-xl sm:text-2xl font-black font-mono tabular-nums">
                        {formatVND(myPayslip.finalTakeHome)}
                      </span>
                    </div>
                  </div>

                  {/* Khối IV: Chi phí Doanh nghiệp đóng */}
                  <div className="p-3.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span>Chi phí Doanh nghiệp bảo hiểm đóng thêm (22% BHXH, YT, TN, TNLĐ):</span>
                    <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                      {formatVND(myPayslip.totalInsuranceEmployer)} • Tổng chi phí DN: {formatVND(myPayslip.totalEmployerCost)}
                    </span>
                  </div>
                </div>

                {/* Ghi chú & Đối soát */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
                  <p className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Info size={14} className="text-blue-600" />
                    <span>Quy định đối soát &amp; Giải quyết khiếu nại tiền lương:</span>
                  </p>
                  <p>
                    • Mọi thắc mắc liên quan đến số giờ công, tăng ca OT hoặc các khoản khấu trừ thuế &amp; bảo hiểm, người lao động vui lòng liên hệ bộ phận Kế toán / Nhân sự trong vòng 03 ngày làm việc kể từ ngày công bố phiếu lương.
                  </p>
                  <p>
                    • Bảng lương tháng hiện tại ({currentMonthStr.split("-")[1]}/{currentMonthStr.split("-")[0]}) sẽ được công bố ngay sau khi hết tháng và hoàn tất chốt bảng công.
                  </p>
                </div>
              </>
            ) : (
              <div className="py-20 text-center space-y-3">
                <FileSpreadsheet size={40} className="mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs text-slate-500">Chưa tìm thấy dữ liệu phiếu lương của bạn trong kỳ {selectedMonth}.</p>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1680px] mx-auto px-4 md:px-6 lg:px-8 py-4 space-y-6">
      {/* HEADER SECTION (ĐỒNG BỘ MAX-W-[1680PX] THẲNG HÀNG DỌC TUYỆT ĐỐI) */}
      <div className="w-full max-w-[1680px] mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-xl">
              <Building2 size={24} />
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
              <span>Bảng Lương Doanh Nghiệp & Kế Toán (Batch Excel)</span>
              <TermHelp term="BATCH" size="md" />
            </h1>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-3xl">
            Giải pháp tính toán hàng loạt bảng lương hàng trăm/hàng nghìn nhân viên trong tích tắc:
            Tự động bóc tách OT <TermHelp term="OT" size="sm" /> miễn thuế, trích nộp BHXH/YT/TN <TermHelp term="BHXH" size="sm" />, khấu trừ tạm ứng <TermHelp term="EWA" size="sm" /> và xuất file Excel chuẩn Kế toán.
          </p>
        </div>
      </div>

      {/* THANH ĐỒNG BỘ THỜI GIAN THỰC & THÔNG BÁO KẾT QUẢ (1 DÒNG DUY NHẤT) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-xs text-xs">
        <div className="flex items-center gap-2.5 flex-wrap min-w-0">
          {dataSource === "system" ? (
            <>
              {/* Trạng thái Live ERP */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
                <span className="font-bold text-emerald-900 dark:text-emerald-200">
                  Tự động đồng bộ thời gian thực
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700">
                  Live ERP
                </span>
              </div>

              {/* Ngăn cách */}
              <span className="text-emerald-300 dark:text-emerald-700 hidden sm:inline">|</span>

              {/* Nội dung kết quả đồng bộ hoặc mô tả */}
              {syncMessage ? (
                <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-200 font-medium">
                  {syncMessage.type === "success" ? (
                    <CheckCircle2 size={15} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <XCircle size={15} className="shrink-0 text-red-600 dark:text-red-400" />
                  )}
                  <span>{syncMessage.text}</span>
                  {lastSyncedAt && (
                    <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px] ml-1">
                      ({lastSyncedAt.toLocaleTimeString("vi-VN")})
                    </span>
                  )}
                </div>
              ) : (
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Dữ liệu tự động cập nhật liên tục từ{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Chấm công</span>,{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Hồ sơ Nhân sự</span> và{" "}
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">Tạm ứng lương</span>.
                  {lastSyncedAt && (
                    <span className="ml-1 text-slate-500 dark:text-slate-400 font-mono">
                      (Đã đồng bộ: {lastSyncedAt.toLocaleTimeString("vi-VN")})
                    </span>
                  )}
                </p>
              )}
            </>
          ) : (
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0"></span>
              <span className="font-bold text-amber-900 dark:text-amber-200">
                Đang xem file ngoại bộ ({fileName || "File tải lên"})
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700">
                Tải lên thủ công
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">|</span>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Đã tạm dừng tự động đồng bộ để bạn xử lý file Excel riêng.
              </p>
            </div>
          )}
        </div>

        {/* Nút bấm bên phải */}
        <div className="flex items-center gap-2 shrink-0">
          {dataSource === "custom_file" && (
            <button
              onClick={handleExtractFromAttendanceAndAdvances}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Quay lại Dữ liệu Hệ thống</span>
            </button>
          )}

          {dataSource === "system" && (
            <button
              onClick={() => fetchPayrollFromERP(false)}
              disabled={isSyncingERP}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} className={isSyncingERP ? "animate-spin text-emerald-600" : ""} />
              <span>{isSyncingERP ? "Đang đồng bộ..." : "Đồng bộ ngay"}</span>
            </button>
          )}
        </div>
      </div>

      {/* THANH THIẾT LẬP KỲ ÁP DỤNG & CÔNG TY & TRÍCH XUẤT ERP */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Tên Doanh nghiệp / Tổ chức
          </label>
          <input
            type="text"
            value={companyName}
            onChange={(e) => setCompanyName(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            placeholder="Nhập tên công ty hiển thị trên file xuất..."
          />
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
          <div className="flex items-center gap-2">
            <MonthCalendarPicker
              value={selectedMonth}
              onChange={(val) => setSelectedMonth(val)}
              label=""
              className="w-32 sm:w-36 shrink-0"
            />
            <button
              type="button"
              onClick={handleDownloadTemplate}
              title="Tải file mẫu Excel bảng lương trống để điền dữ liệu"
              className="flex-1 h-[38px] flex items-center justify-center gap-1.5 py-2 px-2.5 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700/80 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet size={16} />
              <span>Tải mẫu</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-end">
          <button
            type="button"
            onClick={handleExtractFromAttendanceAndAdvances}
            disabled={isSyncingERP}
            title="Tự động quét công, làm thêm giờ và tiền tạm ứng của toàn bộ nhân viên để tính bảng lương"
            className="w-full h-[38px] flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSyncingERP ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>Đang đồng bộ ERP...</span>
              </>
            ) : (
              <>
                <CalendarCheck size={16} />
                <span>Đồng bộ Chấm công &amp; Tạm ứng</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* BỐ CỤC CHÍNH: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (TRÁI) + BẢNG LƯƠNG & KPI (PHẢI) */}
      <div className="mt-6 flex flex-col lg:flex-row gap-6 items-start">
        {/* CỘT TRÁI: CÂY CƠ CẤU NHÂN SỰ & PHÒNG BAN (CỐ ĐỊNH W-72 SHRINK-0, CUỘN ĐỘC LẬP) - CHỈ CHO ADMIN */}
        {isAdmin && (
          <div className="w-full lg:w-72 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto scrollbar-thin">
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
        <div className="flex-1 min-w-0 space-y-6 w-full">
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
                    {treeSelectedEmp.employee_code} - {treeSelectedEmp.full_name}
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

          {/* THANH TRẠNG THÁI DỮ LIỆU & TẢI FILE TINH GỌN (COMPACT DATA VALIDATION & IMPORT) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Bên trái: Nguồn dữ liệu & Nút Tải file */}
              <div className="flex items-center gap-2.5 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition-all cursor-pointer"
                  title="Nhập dữ liệu từ file Excel ngoài (Hỗ trợ .xlsx, .xls)"
                >
                  <Upload size={14} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Tải file Excel khác</span>
                </button>

                {dataSource === "custom_file" ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-xs font-medium text-amber-800 dark:text-amber-300">
                    <FileSpreadsheet size={14} />
                    <span className="font-semibold truncate max-w-[180px]">{fileName}</span>
                    <span className="text-[10px] text-slate-400">({fileSize})</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-medium text-emerald-800 dark:text-emerald-300">
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    <span>Dữ liệu Chấm công &amp; Tạm ứng ERP ({rawEmployees.length} nhân sự)</span>
                  </span>
                )}
              </div>

              {/* Bên phải: Thống kê tính hợp lệ dữ liệu tinh gọn (Data Validation Badges) */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1 hidden sm:inline">
                  Kiểm tra dữ liệu:
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  <span>Hợp lệ: {Math.max(0, rawEmployees.length - totalErrors)}</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  <AlertTriangle size={13} className="text-amber-500" />
                  <span>Cảnh báo: {totalWarnings}</span>
                </span>
                {totalErrors > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800">
                    <XCircle size={13} className="text-red-500" />
                    <span>Lỗi: {totalErrors}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                    <span>Lỗi: 0</span>
                  </span>
                )}

                {(isSyncingERP || isProcessing) && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-lg text-xs font-semibold">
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
                <span>Tổng hợp Quỹ Lương & Thuế Toàn Doanh Nghiệp</span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                  {activeSummary.totalEmployees} nhân sự {treeSelectedDept || treeSelectedEmp ? `(Đã lọc / ${calculatedList.length})` : ""}
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kỳ áp dụng: {activeSummary.period === "H1_2026" ? "6 tháng đầu năm 2026" : "6 tháng cuối năm 2026"}
              </p>
            </div>

            {/* Nút Xuất Bảng Lương Đầy Đủ */}
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={calculatedList.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-sm font-bold shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              <FileDown size={18} />
              <span>Xuất Bảng Lương Đầy Đủ (.xlsx)</span>
            </button>
          </div>

          {/* 7 THẺ KPI TỔNG HỢP QUỸ LƯƠNG GROSS - NET TOÀN DOANH NGHIỆP */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {/* 1. Tổng Gross */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-slate-400 block mb-1 truncate">
                1. TỔNG QUỸ GROSS
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                {formatVND(activeSummary.totalGross)}
              </p>
              <span className="text-[10px] text-slate-400 font-mono tabular-nums truncate block">
                OT: {formatVND(activeSummary.totalOTAmount)}
              </span>
            </div>

            {/* 2. Tổng BH NLĐ */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 block mb-1 truncate">
                2. BH NLĐ (10.5%)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300 truncate">
                {formatVND(activeSummary.totalEmployeeInsurance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Trích nộp BHXH/YT/TN</span>
            </div>

            {/* 3. Tổng Thuế TNCN */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 block mb-1 truncate">
                3. THUẾ TNCN
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-purple-700 dark:text-purple-300 truncate">
                {formatVND(activeSummary.totalPIT)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Nộp Ngân sách NN</span>
            </div>

            {/* 4. Tổng Lương NET (Gross - BH - Thuế) */}
            <div className="p-3.5 bg-blue-50/80 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 block mb-1 truncate">
                4. TỔNG LƯƠNG NET
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-blue-800 dark:text-blue-300 truncate">
                {formatVND(activeSummary.totalNet)}
              </p>
              <span className="text-[10px] text-blue-600 dark:text-blue-400 truncate block">Gross - BH - Thuế</span>
            </div>

            {/* 5. Tổng Tạm Ứng */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 block mb-1 truncate">
                5. TẠM ỨNG (EWA)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400 truncate">
                {formatVND(activeSummary.totalAdvance)}
              </p>
              <span className="text-[10px] text-slate-400 truncate block">Đã chi giữa kỳ</span>
            </div>

            {/* 6. Tổng Thực Lĩnh (Net - Tạm ứng) */}
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-300 dark:border-emerald-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 block mb-1 truncate">
                6. THỰC LĨNH CK
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 truncate">
                {formatVND(activeSummary.totalFinalTakeHome)}
              </p>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium truncate block">Net - Tạm ứng</span>
            </div>

            {/* 7. Chi Phí Doanh Nghiệp */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm min-w-0">
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-1 truncate">
                7. CHI PHÍ DN (22%)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                {formatVND(activeSummary.totalEmployerCost)}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate block">
                BH: {formatVND(activeSummary.totalEmployerInsurance)}
              </span>
            </div>
          </div>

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
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm">
              <table className="w-full text-left text-xs whitespace-nowrap border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-2.5 py-2.5 w-[70px] min-w-[70px] sticky left-0 bg-slate-50 dark:bg-slate-800 z-20 font-bold">Mã NV</th>
                    <th className="px-2.5 py-2.5 min-w-[140px] max-w-[170px] sticky left-[70px] bg-slate-50 dark:bg-slate-800 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)] font-bold">Họ và Tên</th>
                    <th className="px-2.5 py-2.5 min-w-[110px] max-w-[140px]">Bộ Phận</th>
                    <th className="px-2.5 py-2.5 text-right min-w-[90px]">Lương CB</th>
                    <th className="px-2.5 py-2.5 text-right min-w-[75px]">Tiền OT</th>
                    <th className="px-2.5 py-2.5 text-right font-bold text-slate-900 dark:text-white bg-slate-100/70 dark:bg-slate-800/70 min-w-[100px]">
                      Tổng Gross
                    </th>
                    <th className="px-2.5 py-2.5 text-right text-amber-600 dark:text-amber-400 min-w-[95px]">BH NLĐ (10.5%)</th>
                    <th className="px-1.5 py-2.5 text-center w-[40px] min-w-[40px]">NPT</th>
                    <th className="px-2.5 py-2.5 text-right text-purple-600 dark:text-purple-400 font-bold min-w-[90px]">Thuế TNCN</th>
                    <th className="px-2.5 py-2.5 text-right font-bold text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/30 min-w-[105px]">
                      Lương NET
                    </th>
                    <th className="px-2.5 py-2.5 text-right text-red-500 dark:text-red-400 min-w-[80px]">Tạm Ứng</th>
                    <th className="px-3 py-2.5 text-right font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/50 min-w-[125px] whitespace-nowrap">
                      Thực Lĩnh
                    </th>
                    <th className="px-2 py-2.5 text-center w-[48px] min-w-[48px]">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCalculated.length === 0 ? (
                    <tr>
                      <td colSpan={13} className="py-12 text-center text-slate-400 dark:text-slate-500 text-sm">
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
                        <td className="px-2.5 py-2.5 w-[70px] min-w-[70px] font-mono text-[11px] font-medium text-slate-600 dark:text-slate-400 sticky left-0 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/50 z-10">
                          {emp.employeeCode}
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[140px] max-w-[170px] truncate font-semibold text-slate-800 dark:text-slate-200 sticky left-[70px] bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800/50 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.06)]">
                          {emp.fullName}
                        </td>
                        <td className="px-2.5 py-2.5 min-w-[110px] max-w-[140px] truncate text-slate-500 dark:text-slate-400" title={emp.department}>
                          {emp.department}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatVND(emp.baseSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {emp.totalOTAmount > 0 ? (
                            <span title={`Miễn thuế: ${formatVND(emp.otExemptAmount)}`}>
                              {formatVND(emp.totalOTAmount)}
                            </span>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-600">-</span>
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40">
                          {formatVND(emp.grossSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                          {emp.totalInsuranceEmployee > 0 ? formatVND(emp.totalInsuranceEmployee) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-1.5 py-2.5 text-center text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                          {emp.dependentsCount}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums font-bold text-purple-600 dark:text-purple-400">
                          {emp.pitAmount > 0 ? formatVND(emp.pitAmount) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400 bg-blue-50/40 dark:bg-blue-950/20">
                          {formatVND(emp.netSalary)}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono tabular-nums text-red-500 dark:text-red-400">
                          {emp.advanceAmount > 0 ? formatVND(emp.advanceAmount) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 whitespace-nowrap">
                          {formatVND(emp.finalTakeHome)}
                        </td>
                        <td className="px-2 py-2.5 text-center w-[48px] min-w-[48px]">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEmployeeForPayslip(emp);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                            title="Xem chi tiết phiếu lương Gross - Net"
                          >
                            <Eye size={16} />
                          </button>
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
                <div className="flex flex-col gap-4 text-xs">
                  {/* Khối I: Thu nhập Gross */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span>I. TỔNG THU NHẬP GROSS</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400">
                        {formatVND(selectedEmployeeForPayslip.grossSalary)}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between">
                        <span>Lương cơ bản hợp đồng:</span>
                        <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.baseSalary)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Phụ cấp chịu thuế (chức vụ, trách nhiệm):</span>
                        <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.taxableAllowances)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Phụ cấp miễn thuế (ăn trưa, xăng xe, điện thoại):</span>
                        <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.nonTaxableAllowances)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Tiền làm thêm giờ OT (Tổng cộng):</span>
                        <span className="font-mono font-medium">{formatVND(selectedEmployeeForPayslip.totalOTAmount)}</span>
                      </div>
                      {selectedEmployeeForPayslip.totalOTAmount > 0 && (
                        <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                          <div className="flex justify-between">
                            <span>• Phần chịu thuế:</span>
                            <span className="font-mono">{formatVND(selectedEmployeeForPayslip.otTaxableAmount)}</span>
                          </div>
                          <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-medium">
                            <span>• Phần miễn thuế (Điều 9 TT 111/2013):</span>
                            <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.otExemptAmount)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Khối II: Các khoản giảm trừ theo luật */}
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                      <span>II. BẢO HIỂM NLĐ &amp; NGHĨA VỤ THUẾ TNCN</span>
                      <span className="font-mono text-purple-600 dark:text-purple-400">
                        -{formatVND(selectedEmployeeForPayslip.totalInsuranceEmployee + selectedEmployeeForPayslip.pitAmount)}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-slate-600 dark:text-slate-300">
                      <div className="flex justify-between text-amber-700 dark:text-amber-400 font-semibold">
                        <span>Tổng bảo hiểm bắt buộc NLĐ đóng (10.5%):</span>
                        <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.totalInsuranceEmployee)}</span>
                      </div>
                      <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                        <div className="flex justify-between">
                          <span>• BHXH (8%):</span>
                          <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.bhxhEmployee)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>• BHYT (1.5%):</span>
                          <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.bhytEmployee)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>• BHTN (1%):</span>
                          <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.bhtnEmployee)}</span>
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
                        <span className="font-mono">-{formatVND(selectedEmployeeForPayslip.pitAmount)}</span>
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
                        <span className="font-mono font-medium">-{formatVND(selectedEmployeeForPayslip.advanceAmount)}</span>
                      </div>
                    </div>

                    <div className="mt-3 p-3 bg-emerald-600 text-white rounded-xl flex justify-between items-center shadow-md">
                      <div>
                        <span className="text-xs font-semibold block opacity-90">IV. THỰC LĨNH CHUYỂN KHOẢN</span>
                        <span className="text-[10px] opacity-80">(Net trừ Tạm ứng)</span>
                      </div>
                      <span className="text-xl font-extrabold font-mono tabular-nums">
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
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
