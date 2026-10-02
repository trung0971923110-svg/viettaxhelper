"use client";

import { useState, useRef, useEffect, useCallback } from "react";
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
} from "@phosphor-icons/react";
import {
  RawEmployeeRow,
  ValidationError,
  CalculatedEmployeePayroll,
  PayrollBatchSummary,
} from "@/types/batch-payroll";
import { Period } from "@/types/salary";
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

// CỤM MENU EXCEL THÔNG MINH GỘP TẤT CẢ TÁC VỤ EXCEL (XUẤT BÁO CÁO, TẢI MẪU NHẬP LIỆU, MẪU TEST)
interface ExcelActionsMenuProps {
  onExport: () => void;
  onDownloadTemplate: () => void;
  onLoadSample?: () => void;
  canExport: boolean;
  variant?: "primary" | "secondary";
}

function ExcelActionsMenu({
  onExport,
  onDownloadTemplate,
  onLoadSample,
  canExport,
  variant = "primary",
}: ExcelActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block text-left" ref={menuRef}>
      {variant === "primary" ? (
        <div className="inline-flex rounded-xl shadow-lg shadow-emerald-600/20 overflow-hidden">
          {/* Nút hành động chính: Xuất Báo Cáo Excel Đầy Đủ */}
          <button
            type="button"
            onClick={onExport}
            disabled={!canExport}
            title={canExport ? "Bấm để xuất Báo Cáo Excel Đầy Đủ" : "Cần có dữ liệu để xuất báo cáo"}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs sm:text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
          >
            <FileDown size={18} />
            <span>Xuất Báo Cáo Excel Đầy Đủ (.xlsx)</span>
          </button>

          {/* Mũi tên mở Dropdown Menu thao tác Excel gộp */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="px-3 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white border-l border-emerald-500/40 transition-colors cursor-pointer"
            title="Thêm tùy chọn Excel: Tải mẫu trống, Nạp mẫu test..."
          >
            <CaretDown size={14} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
          </button>
        </div>
      ) : (
        /* Nút phụ gọn gàng ở thanh thiết lập (Col 4) */
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between gap-1.5 py-1.5 px-3 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <FileSpreadsheet size={14} />
            <span>Thao tác Excel</span>
          </span>
          <CaretDown size={12} className={`transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
        </button>
      )}

      {/* POPUP MENU CÁC TÙY CHỌN EXCEL */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 sm:w-80 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Tùy chọn thao tác Excel
          </div>

          <div className="flex flex-col gap-1 mt-1">
            {/* 1. Xuất báo cáo kết quả đầy đủ */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onExport();
              }}
              disabled={!canExport}
              className={`w-full flex items-start gap-3 p-2.5 rounded-xl text-left transition-all ${
                canExport
                  ? "hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-800 dark:text-slate-200 cursor-pointer group"
                  : "opacity-50 cursor-not-allowed text-slate-400"
              }`}
            >
              <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 shrink-0">
                <FileDown size={18} />
              </div>
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-700 dark:group-hover:text-emerald-300">
                  Xuất Báo Cáo Excel Đầy Đủ (.xlsx)
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Bảng lương chi tiết, phiếu lương từng người &amp; tổng quỹ lương
                </p>
              </div>
            </button>

            {/* 2. Tải file mẫu trống để nhập dữ liệu */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onDownloadTemplate();
              }}
              className="w-full flex items-start gap-3 p-2.5 rounded-xl text-left hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer group transition-all"
            >
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 shrink-0">
                <FileSpreadsheet size={18} />
              </div>
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400">
                  Tải file mẫu Excel trống (.xlsx)
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Mẫu bảng lương chuẩn để điền dữ liệu nhân viên mới
                </p>
              </div>
            </button>

            {/* 3. Nạp mẫu test demo */}
            {onLoadSample && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onLoadSample();
                }}
                className="w-full flex items-start gap-3 p-2.5 rounded-xl text-left hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 cursor-pointer group transition-all border-t border-slate-100 dark:border-slate-800 mt-0.5 pt-2"
              >
                <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 shrink-0">
                  <Sparkles size={18} />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400">
                    Nạp dữ liệu mẫu thử nghiệm
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Nạp thử 6 nhân sự mẫu để trải nghiệm
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function BatchPayrollPage() {
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [companyName, setCompanyName] = useState<string>("CÔNG TY CỔ PHẦN CÔNG NGHỆ & THƯƠNG MẠI");
  const currentMonthStr = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthStr());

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
    } catch (err: any) {
      if (!silent) {
        setSyncMessage({
          type: "error",
          text: err.message || "Lỗi khi trích xuất dữ liệu từ hệ thống",
        });
      }
    } finally {
      isSyncingRef.current = false;
      if (!silent) {
        setIsSyncingERP(false);
      }
    }
  }, [selectedMonth, period]);

  // 1. Tự động đồng bộ ngay khi vào trang hoặc khi đổi tháng / kỳ tính thuế
  useEffect(() => {
    if (dataSource === "system") {
      fetchPayrollFromERP(false);
    }
  }, [selectedMonth, period, dataSource, fetchPayrollFromERP]);

  // 2. Tự động cập nhật ngầm liên tục khi có thay đổi từ Chấm công, Quản lý nhân sự hoặc Tạm ứng lương
  useEffect(() => {
    if (dataSource !== "system" || !isAutoSyncEnabled) return;

    // Polling định kỳ mỗi 5 giây
    const interval = setInterval(() => {
      fetchPayrollFromERP(true);
    }, 5000);

    // Khi người dùng quay lại tab này (từ tab Chấm công / Quét QR / Tạm ứng)
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchPayrollFromERP(true);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // Khi có sự kiện storage từ cửa sổ/tab khác
    const handleStorage = () => {
      fetchPayrollFromERP(true);
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      clearInterval(interval);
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
    } catch (err: any) {
      alert("Không thể tạo file mẫu: " + (err?.message || "Lỗi không xác định"));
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

  // 3. Xử lý khi upload file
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
      
      // Reset kết quả tính cũ nếu có
      setCalculatedList([]);
      setSummary(null);
    } catch (err: any) {
      alert("Lỗi khi đọc file Excel: " + (err?.message || "Vui lòng kiểm tra định dạng file"));
    } finally {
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
    } catch (err: any) {
      alert("Lỗi trong quá trình tính toán: " + (err?.message || ""));
    } finally {
      setIsProcessing(false);
    }
  };

  // 5. Xuất file kết quả
  const handleExportExcel = async () => {
    if (calculatedList.length === 0 || !summary) return;
    try {
      await exportPayrollExcel(calculatedList, summary, companyName);
    } catch (err: any) {
      alert("Lỗi khi xuất file Excel: " + (err?.message || ""));
    }
  };

  // Danh sách các phòng ban duy nhất để lọc
  const departments = Array.from(
    new Set(rawEmployees.map((r) => r.department).filter(Boolean))
  );

  // Lọc dữ liệu kết quả để hiển thị bảng
  const filteredCalculated = calculatedList.filter((item) => {
    const matchSearch =
      item.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.employeeCode.toLowerCase().includes(searchTerm.toLowerCase());
    const matchDept = selectedDept === "all" || item.department === selectedDept;
    return matchSearch && matchDept;
  });

  const totalErrors = validationErrors.filter((e) => e.severity === "error").length;
  const totalWarnings = validationErrors.filter((e) => e.severity === "warning").length;

  return (
    <div className="w-full space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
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

      {/* THANH TRẠNG THÁI ĐỒNG BỘ REALTIME TỪ CÁC PHÂN HỆ */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 p-3.5 bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-50 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-sm">
        <div className="flex items-center gap-3">
          {dataSource === "system" ? (
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                    Tự động đồng bộ thời gian thực
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700">
                    Live ERP
                  </span>
                </div>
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
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5">
              <span className="h-3 w-3 rounded-full bg-amber-500 shrink-0"></span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                    Đang xem file ngoại bộ ({fileName || "File tải lên"})
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700">
                    Tải lên thủ công
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  Đã tạm dừng tự động đồng bộ để bạn xử lý file Excel riêng.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {dataSource === "custom_file" && (
            <button
              onClick={handleExtractFromAttendanceAndAdvances}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Quay lại Dữ liệu Hệ thống</span>
            </button>
          )}

          {dataSource === "system" && (
            <button
              onClick={() => fetchPayrollFromERP(false)}
              disabled={isSyncingERP}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-slate-800 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-semibold shadow-sm transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} className={isSyncingERP ? "animate-spin text-emerald-600" : ""} />
              <span>{isSyncingERP ? "Đang đồng bộ..." : "Đồng bộ ngay"}</span>
            </button>
          )}
        </div>
      </div>

      {/* THÔNG BÁO KẾT QUẢ ĐỒNG BỘ */}
      {syncMessage && (
        <div
          className={`mt-4 p-3.5 rounded-2xl border text-xs flex items-center justify-between gap-3 ${
            syncMessage.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
              : "bg-red-50 dark:bg-red-950/30 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200"
          }`}
        >
          <div className="flex items-center gap-2">
            {syncMessage.type === "success" ? (
              <CheckCircle2 size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <XCircle size={18} className="shrink-0 text-red-600 dark:text-red-400" />
            )}
            <span className="font-medium">{syncMessage.text}</span>
          </div>
          <button
            onClick={() => setSyncMessage(null)}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs px-2 py-1 rounded hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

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

        <MonthCalendarPicker
          label="Tháng chốt công ERP"
          value={selectedMonth}
          onChange={(val) => setSelectedMonth(val)}
        />

        <div className="flex flex-col justify-end gap-1.5">
          <button
            onClick={handleExtractFromAttendanceAndAdvances}
            disabled={isSyncingERP}
            title="Tự động quét công, làm thêm giờ và tiền tạm ứng của toàn bộ nhân viên để tính bảng lương"
            className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {isSyncingERP ? (
              <>
                <RefreshCw size={15} className="animate-spin" />
                <span>Đang đồng bộ ERP...</span>
              </>
            ) : (
              <>
                <CalendarCheck size={15} />
                <span>Đồng bộ Chấm công &amp; Tạm ứng</span>
              </>
            )}
          </button>

          <ExcelActionsMenu
            onExport={handleExportExcel}
            onDownloadTemplate={handleDownloadTemplate}
            onLoadSample={handleLoadSampleData}
            canExport={calculatedList.length > 0}
            variant="secondary"
          />
        </div>
      </div>

      {/* BƯỚC 1 & 2: KHUNG TẢI FILE & KIỂM TRA LỖI */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KHUNG KÉO THẢ TẢI LÊN */}
        <div className="lg:col-span-1">
          <div
            onClick={() => fileInputRef.current?.click()}
            className="h-full min-h-[220px] p-6 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-400 rounded-3xl bg-white dark:bg-slate-900/50 flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleFileUpload}
              className="hidden"
            />
            <div className="size-14 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
              <Upload size={28} />
            </div>
            <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Kéo thả hoặc Chọn file Excel bảng lương
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Hỗ trợ định dạng .xlsx, .xls (Tối đa 10.000 nhân viên)
            </p>

            {fileName && (
              <div className="mt-4 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <FileSpreadsheet size={15} />
                <span className="font-semibold truncate max-w-[180px]">{fileName}</span>
                <span className="text-[10px] text-slate-400">({fileSize})</span>
              </div>
            )}
          </div>
        </div>

        {/* BẢNG TÓM TẮT DỮ LIỆU ĐỌC ĐƯỢC & KIỂM TRA LỖI (DATA VALIDATION) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ShieldCheck size={20} className="text-emerald-500" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Kiểm tra tính hợp lệ dữ liệu (Data Validation)
                </h3>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-lg">
                Tổng nhân sự: {rawEmployees.length}
              </span>
            </div>

            {rawEmployees.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                <Info size={32} className="mx-auto mb-2 opacity-50" />
                Chưa có dữ liệu. Vui lòng tải lên file Excel hoặc bấm "Nạp mẫu test" để trải nghiệm.
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {/* Trạng thái Validation */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 rounded-xl">
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">Hợp lệ</p>
                    <p className="text-xl font-bold font-mono tabular-nums text-emerald-800 dark:text-emerald-300">
                      {rawEmployees.length - totalErrors}
                    </p>
                  </div>

                  <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 rounded-xl">
                    <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium">Cảnh báo</p>
                    <p className="text-xl font-bold font-mono tabular-nums text-amber-800 dark:text-amber-300">
                      {totalWarnings}
                    </p>
                  </div>

                  <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 rounded-xl">
                    <p className="text-[11px] text-red-700 dark:text-red-400 font-medium">Lỗi dữ liệu</p>
                    <p className="text-xl font-bold font-mono tabular-nums text-red-800 dark:text-red-300">
                      {totalErrors}
                    </p>
                  </div>
                </div>

                {/* Danh sách lỗi/cảnh báo nếu có */}
                {validationErrors.length > 0 && (
                  <div className="max-h-28 overflow-y-auto flex flex-col gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/40 rounded-xl text-xs">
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
            )}
          </div>

          {/* NÚT KÍCH HOẠT TÍNH TOÁN */}
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
            <div className="text-xs">
              {totalErrors > 0 ? (
                <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                  <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                  <span>Có lỗi dữ liệu. Các dòng lỗi sẽ bị bỏ qua hoặc tính 0đ.</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                  <span>Dữ liệu hợp lệ, sẵn sàng tính toán.</span>
                </div>
              )}
            </div>

            <button
              onClick={handleStartCalculation}
              disabled={rawEmployees.length === 0 || isProcessing}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 text-white rounded-xl text-sm font-bold shadow-md transition-all shrink-0 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <RefreshCw size={16} className="animate-spin" />
                  <span>Đang tính ({progress}%)...</span>
                </>
              ) : (
                <>
                  <Play size={16} />
                  <span>Bắt đầu tính toán hàng loạt</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* THANH TIẾN TRÌNH KHI ĐANG TÍNH (PROGRESS BAR) */}
      {isProcessing && (
        <div className="mt-6 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-sm animate-pulse">
          <div className="flex justify-between text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-1.5">
            <span>Đang xử lý thuật toán tính thuế & bảo hiểm trên Worker...</span>
            <span>{progress}%</span>
          </div>
          <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 transition-all duration-150 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* BƯỚC 3: TỔNG QUAN TÀI CHÍNH TOÀN CÔNG TY (KPI DASHBOARD) */}
      {summary && (
        <div className="mt-8 flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart3 className="size-5 text-emerald-600 dark:text-emerald-400" />
                <span>Tổng hợp Quỹ Lương & Thuế Toàn Doanh Nghiệp</span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300">
                  {summary.totalEmployees} nhân sự
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Kỳ áp dụng: {summary.period === "H1_2026" ? "6 tháng đầu năm 2026" : "6 tháng cuối năm 2026"}
              </p>
            </div>

            {/* Cụm Menu Thao Tác Excel Thông Minh */}
            <ExcelActionsMenu
              onExport={handleExportExcel}
              onDownloadTemplate={handleDownloadTemplate}
              onLoadSample={handleLoadSampleData}
              canExport={calculatedList.length > 0}
              variant="primary"
            />
          </div>

          {/* 7 THẺ KPI TỔNG HỢP QUỸ LƯƠNG GROSS - NET TOÀN DOANH NGHIỆP */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {/* 1. Tổng Gross */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-semibold text-slate-400 block mb-1">
                1. TỔNG QUỸ GROSS
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                {formatVND(summary.totalGross)}
              </p>
              <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                OT: {formatVND(summary.totalOTAmount)}
              </span>
            </div>

            {/* 2. Tổng BH NLĐ */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 block mb-1">
                2. BH NLĐ (10.5%)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300 truncate">
                {formatVND(summary.totalEmployeeInsurance)}
              </p>
              <span className="text-[10px] text-slate-400">Trích nộp BHXH/YT/TN</span>
            </div>

            {/* 3. Tổng Thuế TNCN */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 block mb-1">
                3. THUẾ TNCN
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-purple-700 dark:text-purple-300 truncate">
                {formatVND(summary.totalPIT)}
              </p>
              <span className="text-[10px] text-slate-400">Nộp Ngân sách NN</span>
            </div>

            {/* 4. Tổng Lương NET (Gross - BH - Thuế) */}
            <div className="p-3.5 bg-blue-50/80 dark:bg-blue-950/30 rounded-2xl border border-blue-200 dark:border-blue-800 shadow-sm">
              <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400 block mb-1">
                4. TỔNG LƯƠNG NET
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-blue-800 dark:text-blue-300 truncate">
                {formatVND(summary.totalNet)}
              </p>
              <span className="text-[10px] text-blue-600 dark:text-blue-400">Gross - BH - Thuế</span>
            </div>

            {/* 5. Tổng Tạm Ứng */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-semibold text-red-600 dark:text-red-400 block mb-1">
                5. TẠM ỨNG (EWA)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-red-700 dark:text-red-400 truncate">
                {formatVND(summary.totalAdvance)}
              </p>
              <span className="text-[10px] text-slate-400">Đã chi giữa kỳ</span>
            </div>

            {/* 6. Tổng Thực Lĩnh (Net - Tạm ứng) */}
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/30 rounded-2xl border border-emerald-300 dark:border-emerald-800 shadow-sm">
              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 block mb-1">
                6. THỰC LĨNH CK
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-emerald-800 dark:text-emerald-300 truncate">
                {formatVND(summary.totalFinalTakeHome)}
              </p>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">Net - Tạm ứng</span>
            </div>

            {/* 7. Chi Phí Doanh Nghiệp */}
            <div className="p-3.5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 block mb-1">
                7. CHI PHÍ DN (22%)
              </span>
              <p className="text-base lg:text-lg font-extrabold font-mono tabular-nums text-slate-900 dark:text-white truncate">
                {formatVND(summary.totalEmployerCost)}
              </p>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                BH: {formatVND(summary.totalEmployerInsurance)}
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
  );
}
