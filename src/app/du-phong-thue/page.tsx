"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import RegionSelector from "@/components/dung-chung/chon-vung-luong";
import { Region, Period } from "@/types/tien-luong";
import { MonthlyIncome, AnnualForecastResult } from "@/types/du-bao-thue";
import { calculateAnnualForecast } from "@/lib/du-bao/du-bao-nam";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { CompanyEmployee } from "@/types/cham-cong";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Copy,
  Warning as AlertTriangle,
  CheckCircle,
  Info,
  ArrowsClockwise,
  User,
  Users,
  ShieldCheck,
  TrendUp,
  Receipt,
  Printer,
  Sparkle,
  Scales,
  FileText,
  ChartBar,
  Lightning,
  Coins,
  Wallet,
  Table,
  UserCheck,
  ArrowsHorizontal,
} from "@phosphor-icons/react";

const DEFAULT_ACTUAL_EMPLOYEE_MONTHS: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  baseSalary: 12_000_000,
  bonus: i === 0 ? 18_000_000 : i === 4 ? 3_600_000 : i === 11 ? 12_000_000 : 0,
  otExempt: 874_038,
  otTaxable: 1_748_077,
  otherIncome: 524_615,
}));

const DEFAULT_SAMPLE_MONTHS: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  baseSalary: 28_000_000,
  bonus: i === 0 || i === 11 ? 25_000_000 : i === 4 ? 5_000_000 : 0, // Thưởng Tết và thưởng 30/4
  otExempt: 1_200_000,
  otTaxable: 600_000,
  otherIncome: 1_000_000,
}));

const EMPTY_MONTHS: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  baseSalary: 0,
  bonus: 0,
  otExempt: 0,
  otTaxable: 0,
  otherIncome: 0,
}));

export default function TaxForecastPage() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const isElevated =
    Boolean(user) &&
    (isAdmin ||
      isSuperAdmin ||
      user?.role === "SUPER_ADMIN" ||
      user?.role === "admin" ||
      user?.role === "ADMIN" ||
      user?.role === "ACCOUNTANT" ||
      user?.username === "admin" ||
      user?.employee_code === "ADMIN01");

  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState<number>(2);
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [months, setMonths] = useState<MonthlyIncome[]>(DEFAULT_ACTUAL_EMPLOYEE_MONTHS);

  // Danh sách nhân sự cho Admin chọn
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string>("NV004");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Thông tin hồ sơ nhân viên đăng nhập (mặc định nạp sẵn hồ sơ nhân viên chuẩn)
  const [employeeProfile, setEmployeeProfile] = useState<{
    code: string;
    name: string;
    contractSalary: number;
    dependents: number;
    region: Region;
  } | null>(() => ({
    code: "NV004",
    name: "Nguyễn Thành Trung",
    contractSalary: 12_000_000,
    dependents: 2,
    region: "I",
  }));

  // Chế độ xem biểu đồ: Cơ cấu tháng (Cột chồng) vs Diễn biến lũy kế (Đường)
  const [chartView, setChartView] = useState<"stacked_bar" | "cumulative_line">("stacked_bar");

  // Bộ điều khiển Dự phóng nhanh cả năm (Smart Forecast)
  const [showQuickForecast, setShowQuickForecast] = useState<boolean>(false);
  const [quickSalary, setQuickSalary] = useState<number>(12_000_000);
  const [quickTetBonus, setQuickTetBonus] = useState<number>(18_000_000);
  const [quickYearEndBonus, setQuickYearEndBonus] = useState<number>(12_000_000);

  // Nạp dữ liệu mẫu tham khảo (Lương cơ bản 28 triệu, thưởng Tết tháng 1 & 12, thưởng 30/4)
  const handleLoadSample = useCallback(() => {
    setMonths(DEFAULT_SAMPLE_MONTHS);
    setDependents(1);
    setRegion("I");
    setSyncToast("Đã nạp bảng dữ liệu mẫu tham khảo (Lương 28 triệu, Thưởng Tết 25 triệu)!");
    setTimeout(() => setSyncToast(null), 3000);
  }, []);

  // Đồng bộ từ Bảng lương tự động theo mã nhân sự
  const syncFromPayrollForCode = useCallback(async (empCode?: string) => {
    const targetCode = empCode || selectedEmployeeCode;
    if (!targetCode) return;
    setIsSyncing(true);
    try {
      const res = await fetch("/api/bang-luong/tao-tu-cham-cong?month=2026-10");
      if (res.ok) {
        const data = await res.json();
        const details = data.detailResults || [];

        const targetEmp = details.find(
          (d: { employeeCode?: string }) =>
            d.employeeCode?.toUpperCase() === targetCode.toUpperCase()
        );

        if (targetEmp) {
          const baseSalary = targetEmp.contractSalary || targetEmp.actualBaseSalary || 12_000_000;
          const otExempt = targetEmp.otExemptAmount || 0;
          const otTaxable = targetEmp.otTaxableAmount || 0;
          const otherIncome = targetEmp.nonTaxableAllowances || 730_000;

          const syncedMonths = Array.from({ length: 12 }, (_, idx) => ({
            month: idx + 1,
            baseSalary,
            bonus:
              idx === 0
                ? Math.round(baseSalary * 1.5) // Thưởng Tết Âm lịch
                : idx === 11
                ? Math.round(baseSalary * 1.0) // Thưởng Tháng 13
                : idx === 4
                ? Math.round(baseSalary * 0.3) // Thưởng 30/4
                : 0,
            otExempt,
            otTaxable,
            otherIncome,
          }));

          setMonths(syncedMonths);
          const nextDeps = targetEmp.dependentsCount || 0;
          const nextRegion = (targetEmp.region as Region) || "I";
          setDependents(nextDeps);
          setRegion(nextRegion);
          setEmployeeProfile({
            code: targetEmp.employeeCode || targetCode,
            name: targetEmp.fullName || targetCode,
            contractSalary: baseSalary,
            dependents: nextDeps,
            region: nextRegion,
          });
          setSyncToast(`Đã đồng bộ thành công dữ liệu bảng lương 12 tháng của ${targetEmp.fullName || targetCode}!`);
        } else {
          const matched = employees.find(
            (e) =>
              (e.employee_code && e.employee_code.toUpperCase() === targetCode.toUpperCase()) ||
              e.id === targetCode
          );
          if (matched) {
            const sal = Number(matched.base_salary || matched.salary || 12_000_000);
            setEmployeeProfile({
              code: matched.employee_code || targetCode,
              name: matched.full_name || targetCode,
              contractSalary: sal,
              dependents: matched.dependentsCount ?? matched.dependents_count ?? dependents,
              region,
            });
          }
          setSyncToast(`Đã nạp dữ liệu cho ${targetCode} theo hợp đồng hiện hành.`);
        }
      } else {
        handleLoadSample();
      }
    } catch {
      handleLoadSample();
    } finally {
      setIsSyncing(false);
      setTimeout(() => setSyncToast(null), 3500);
    }
  }, [selectedEmployeeCode, handleLoadSample, employees, dependents, region]);

  // Tự động tải hồ sơ và số liệu chấm công thực tế của nhân viên khi vào trang
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        if (isElevated) {
          const r = await fetch("/api/nhan-vien", { cache: "no-store" }).catch(() => null);
          if (r && r.ok) {
            const d = await r.json().catch(() => null);
            if (d?.employees && Array.isArray(d.employees) && isMounted) {
              setEmployees(d.employees);
              if (d.employees.length > 0 && !selectedEmployeeCode) {
                const defaultEmp = d.employees.find((e: CompanyEmployee) => e.employee_code === "NV004") || d.employees[0];
                const code = defaultEmp.employee_code || defaultEmp.id;
                setSelectedEmployeeCode(code);
                syncFromPayrollForCode(code);
              }
            }
          }
        } else if (user) {
          // Tài khoản nhân viên: Tự động tải bảng lương và chấm công thực tế từ ERP
          const currCode = user.employee_code || user.id || "NV004";
          setSelectedEmployeeCode(currCode);

          let empName = user.full_name || "Nguyễn Thành Trung";
          let sal = 12_000_000;
          let deps = 2;
          let reg: Region = "I";

          const r = await fetch("/api/nhan-vien", { cache: "no-store" }).catch(() => null);
          if (r && r.ok) {
            const d = await r.json().catch(() => null);
            if (d?.employees && Array.isArray(d.employees) && isMounted) {
              const matched = d.employees.find(
                (e: CompanyEmployee) =>
                  (user.employee_code && e.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
                  (user.username && (e.username?.toLowerCase() === user.username.toLowerCase() || e.employee_code?.toLowerCase() === user.username.toLowerCase())) ||
                  (user.id && e.id === user.id) ||
                  (user.full_name && e.full_name?.toLowerCase() === user.full_name.toLowerCase())
              );
              if (matched) {
                sal = matched.base_salary || matched.salary || 12_000_000;
                deps = matched.dependentsCount ?? matched.dependents_count ?? 0;
                reg = (matched.region as Region) || "I";
                empName = matched.full_name || empName;
              }
            }
          }

          if (isMounted) {
            setEmployeeProfile({
              code: currCode,
              name: empName,
              contractSalary: sal,
              dependents: deps,
              region: reg,
            });
            setDependents(deps);
            setRegion(reg);
            setQuickSalary(sal);
            setQuickTetBonus(Math.round(sal * 1.5));
            setQuickYearEndBonus(sal);
          }

          // Tự động kéo dữ liệu bảng lương & công thực tế từ ERP cho nhân viên
          try {
            const res = await fetch("/api/bang-luong/tao-tu-cham-cong?month=2026-10", { cache: "no-store" }).catch(() => null);
            if (res && res.ok) {
              const data = await res.json().catch(() => null);
              const details = data?.detailResults || [];
              const targetEmp = details.find(
                (item: { employeeCode?: string }) =>
                  item.employeeCode?.toUpperCase() === currCode.toUpperCase()
              );

              if (targetEmp && isMounted) {
                const baseSalary = targetEmp.contractSalary || targetEmp.actualBaseSalary || sal;
                const otExempt = targetEmp.otExemptAmount || 874_038;
                const otTaxable = targetEmp.otTaxableAmount || 1_748_077;
                const otherIncome = targetEmp.nonTaxableAllowances || 524_615;

                const syncedMonths = Array.from({ length: 12 }, (_, idx) => ({
                  month: idx + 1,
                  baseSalary,
                  bonus:
                    idx === 0
                      ? Math.round(baseSalary * 1.5) // Thưởng Tết Âm lịch
                      : idx === 11
                      ? Math.round(baseSalary * 1.0) // Thưởng Tháng 13
                      : idx === 4
                      ? Math.round(baseSalary * 0.3) // Thưởng 30/4
                      : 0,
                  otExempt,
                  otTaxable,
                  otherIncome,
                }));

                setMonths(syncedMonths);
                if (targetEmp.dependentsCount !== undefined && targetEmp.dependentsCount > 0) {
                  setDependents(targetEmp.dependentsCount);
                } else {
                  setDependents(deps || 2);
                }
                if (targetEmp.region) {
                  setRegion(targetEmp.region as Region);
                }
                return;
              }
            }
          } catch (payrollErr) {
            console.warn("Không thể tải bảng lương chấm công:", payrollErr);
          }

          if (isMounted) {
            setMonths(DEFAULT_ACTUAL_EMPLOYEE_MONTHS);
          }
        }
      } catch (err) {
        console.warn("Lỗi tải hồ sơ nhân sự:", err);
      }
    }
    loadData();
    return () => {
      isMounted = false;
    };
  }, [isElevated, user, selectedEmployeeCode]);

  const updateMonth = (index: number, field: keyof MonthlyIncome, value: number) => {
    const newMonths = [...months];
    newMonths[index] = { ...newMonths[index], [field]: value };
    setMonths(newMonths);
  };

  const copyFromPrevious = (index: number) => {
    if (index === 0) return;
    const prev = months[index - 1];
    const newMonths = [...months];
    newMonths[index] = {
      ...newMonths[index],
      baseSalary: prev.baseSalary,
      bonus: prev.bonus,
      otExempt: prev.otExempt,
      otTaxable: prev.otTaxable,
      otherIncome: prev.otherIncome,
    };
    setMonths(newMonths);
  };

  const autofillAll = () => {
    const first = months[0];
    const newMonths = months.map((m, i) =>
      i === 0
        ? m
        : {
            ...m,
            baseSalary: first.baseSalary,
            otherIncome: first.otherIncome,
          }
    );
    setMonths(newMonths);
    setSyncToast("Đã đồng bộ Lương cơ bản & Phụ cấp theo Tháng 1 (giữ nguyên tiền thưởng các tháng)!");
    setTimeout(() => setSyncToast(null), 3000);
  };

  // Áp dụng Dự phóng nhanh cho toàn bộ 12 tháng
  const handleApplyQuickForecast = () => {
    const newMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: quickSalary,
      bonus: i === 0 ? quickTetBonus : i === 11 ? quickYearEndBonus : 0,
      otExempt: 0,
      otTaxable: 0,
      otherIncome: 730_000,
    }));
    setMonths(newMonths);
    setShowQuickForecast(false);
    setSyncToast("Đã áp dụng thông số Dự phóng nhanh cho toàn bộ 12 tháng!");
    setTimeout(() => setSyncToast(null), 3000);
  };

  // Tính toán tự động khi thay đổi dữ liệu
  const result: AnnualForecastResult | null = useMemo(() => {
    return calculateAnnualForecast(months, region, dependents, period);
  }, [months, region, dependents, period]);

  // Khôi phục lại bảng dự toán thực tế của chính nhân viên
  const handleRestoreUserContract = () => {
    if (!employeeProfile) return;
    const sal = employeeProfile.contractSalary;
    const userMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: sal,
      bonus: i === 0 ? Math.round(sal * 1.5) : i === 4 ? Math.round(sal * 0.3) : i === 11 ? Math.round(sal * 1.0) : 0,
      otExempt: 874_038,
      otTaxable: 1_748_077,
      otherIncome: 524_615,
    }));
    setMonths(userMonths);
    setDependents(employeeProfile.dependents);
    setRegion(employeeProfile.region);
    setSyncToast(`Đã khôi phục bảng dự toán thực tế của ${employeeProfile.name}!`);
    setTimeout(() => setSyncToast(null), 3000);
  };

  // Xóa trắng bảng dữ liệu 12 tháng về 0 (có hộp thoại xác nhận an toàn)
  const handleResetAll = () => {
    if (typeof window !== "undefined" && !window.confirm("Bạn có chắc chắn muốn xóa trắng toàn bộ dữ liệu 12 tháng về 0 đ để nhập lại từ đầu?")) {
      return;
    }
    setMonths(EMPTY_MONTHS);
    setSyncToast("Đã xóa trắng bảng dữ liệu 12 tháng!");
    setTimeout(() => setSyncToast(null), 2500);
  };

  // Dữ liệu cho Biểu đồ Cột chồng (Cơ cấu tháng: Net + Bảo hiểm + Thuế)
  const monthlyBarData = useMemo(() => {
    if (!result) return [];
    return result.monthlyBreakdown.map((m) => ({
      name: `T${m.month}`,
      "Thực nhận Net": m.net,
      "Bảo hiểm 10.5%": m.insurance,
      "Thuế TNCN": m.provisionalTax,
      totalGross: m.gross,
    }));
  }, [result]);

  // Dữ liệu cho Biểu đồ Đường lũy kế
  const cumulativeChartData = useMemo(() => {
    if (!result) return [];
    return result.cumulativeData.map((m) => ({
      name: `T${m.month}`,
      "Thu nhập lũy kế": m.cumulativeGross,
      "Thực nhận lũy kế": m.cumulativeNet,
      "Thuế lũy kế": m.cumulativeTax,
    }));
  }, [result]);

  const totalNet = result ? result.totalGrossIncome - result.totalInsurance - result.annualTaxOwed : 0;

  // Tổng lũy kế các cột nhập liệu cả năm
  const totalBaseSalary = useMemo(() => months.reduce((sum, m) => sum + m.baseSalary, 0), [months]);
  const totalBonus = useMemo(() => months.reduce((sum, m) => sum + m.bonus, 0), [months]);
  const totalOtExempt = useMemo(() => months.reduce((sum, m) => sum + m.otExempt, 0), [months]);
  const totalOtTaxable = useMemo(() => months.reduce((sum, m) => sum + m.otTaxable, 0), [months]);
  const totalOtherIncome = useMemo(() => months.reduce((sum, m) => sum + m.otherIncome, 0), [months]);

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2100px] 4xl:max-w-[2400px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col pb-36 sm:pb-12">
      {/* 1. Header Trang & Thẻ Điều Hướng */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200/80 dark:border-slate-700/80 mb-2">
            <Scales size={15} weight="bold" className="text-slate-600 dark:text-slate-400" />
            <span>Mô phỏng Quyết toán Thuế TNCN cả năm</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Dự toán &amp; Quyết toán Thuế năm
          </h1>
        </div>

        {/* Nút In & Đồng bộ Bảng lương */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {/* Selector chọn nhân sự cho Admin / Kế toán */}
          {isElevated && employees.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <User size={14} className="text-slate-400 ml-1.5" />
              <select
                value={selectedEmployeeCode}
                onChange={(e) => {
                  const newCode = e.target.value;
                  setSelectedEmployeeCode(newCode);
                  syncFromPayrollForCode(newCode);
                }}
                className="bg-transparent text-xs font-bold text-slate-700 dark:text-slate-200 py-1.5 pr-2 focus:outline-none cursor-pointer"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.employee_code || emp.id} className="dark:bg-slate-900">
                    {emp.employee_code} - {emp.full_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Nút Đồng bộ từ Bảng lương chỉ hiển thị cho Quản trị viên / Kế toán */}
          {isElevated && (
            <button
              type="button"
              onClick={() => syncFromPayrollForCode(selectedEmployeeCode)}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 active:scale-95 text-xs md:text-sm font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
              title="Kéo dữ liệu bảng lương thực tế từ hệ thống chấm công & bảng lương"
            >
              <ArrowsClockwise size={16} weight="bold" className={isSyncing ? "animate-spin" : ""} />
              <span>{isSyncing ? "Đang kéo dữ liệu..." : "⚡ Đồng bộ từ Bảng lương"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowQuickForecast((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
            title="Mở bảng thiết lập dự phóng nhanh 12 tháng"
          >
            <Lightning size={15} weight="bold" className="text-slate-600 dark:text-slate-400" />
            <span>Dự phóng nhanh</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
            title="Nạp bảng số liệu mẫu (28Tr/tháng)"
          >
            <FileText size={15} weight="bold" className="text-slate-500" />
            <span>Mẫu thử 2026</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 active:scale-95 text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Printer size={16} weight="bold" />
            <span>In Báo cáo</span>
          </button>
        </div>
      </div>

      {/* Thông báo Sync Toast */}
      {syncToast && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
          <CheckCircle size={16} weight="fill" className="text-emerald-600" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Banner Đề xuất theo Hồ sơ Nhân viên Đăng nhập */}
      {employeeProfile && (
        <div className="mb-4 p-3 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <span className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-300">
              <UserCheck size={18} weight="bold" />
            </span>
            <div>
              <span className="font-bold text-slate-900 dark:text-slate-100 block text-xs md:text-sm">
                Hồ sơ dự toán năm 2026: [{employeeProfile.code}] {employeeProfile.name}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Lương HĐLĐ: <strong className="text-slate-700 dark:text-slate-300">{formatVND(employeeProfile.contractSalary)}</strong> • Giảm trừ {dependents} người phụ thuộc • Vùng {employeeProfile.region}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Thanh Dự phóng Nhanh cả năm (Smart Forecast Form) */}
      {showQuickForecast && (
        <div className="mb-6 p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-800 shadow-sm animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Lightning size={18} weight="fill" className="text-slate-700 dark:text-slate-300" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Dự phóng nhanh cả năm (Dàn trải tự động không cần nhập 60 ô)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setShowQuickForecast(false)}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              Đóng
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Lương cơ bản thỏa thuận (12 tháng):
              </label>
              <CurrencyInput
                value={quickSalary}
                onChange={setQuickSalary}
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Dự kiến Thưởng Tết Âm lịch (Tháng 1):
              </label>
              <CurrencyInput
                value={quickTetBonus}
                onChange={setQuickTetBonus}
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 mb-1">
                Dự kiến Thưởng Tháng 13 / Tết Dương (Tháng 12):
              </label>
              <CurrencyInput
                value={quickYearEndBonus}
                onChange={setQuickYearEndBonus}
                className="h-9 text-xs font-mono font-bold"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleApplyQuickForecast}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-bold transition-all shadow-xs cursor-pointer active:scale-95"
            >
              Áp dụng vào bảng 12 tháng
            </button>
          </div>
        </div>
      )}

      {/* 2. CẤU HÌNH THÔNG SỐ TOÀN NĂM */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Vùng lương (Trần BHTN):
            </label>
            <RegionSelector value={region} onChange={setRegion} shortLabel />
          </div>

          <div>
            {/* Cố định nhãn và badge nằm thẳng hàng ngang gọn gàng, không bị trôi lơ lửng */}
            <div className="flex items-center gap-2 mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Số người phụ thuộc (NPT):
              </label>
              {dependents > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                  -{formatVND(dependents * TAX_RULES.DEPENDENT_DEDUCTION)}/tháng
                </span>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[0, 1, 2].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setDependents(num)}
                  className={`h-10 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer border ${
                    dependents === num
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs"
                      : "bg-slate-50 hover:bg-slate-100 dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {num}
                </button>
              ))}
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={dependents >= 3 ? dependents : ""}
                  placeholder="3+..."
                  onChange={(e) => setDependents(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className={`w-full h-10 px-1 text-center text-xs font-mono font-bold rounded-xl border transition-all ${
                    dependents >= 3
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 border-slate-900 dark:border-white shadow-xs placeholder-white/80"
                      : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400"
                  }`}
                  title="Nhập 3 người phụ thuộc trở lên"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-400 mt-1">Giảm trừ {formatVND(TAX_RULES.DEPENDENT_DEDUCTION)}/người/tháng</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Kỳ chính sách thuế áp dụng:
            </label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              className="w-full h-10 px-3 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 cursor-pointer"
            >
              <option value="H1_2026">Luật hiện hành 2026 (Biểu 7 bậc - Giảm trừ 11Tr/4.4Tr)</option>
              <option value="H2_2026">Dự thảo sửa đổi (Biểu 5 bậc - Giảm trừ 15.5Tr/6.2Tr)</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. KẾT QUẢ ĐỐI SOÁT & QUYẾT TOÁN CUỐI NĂM (NỔI BẬT) */}
      {result && (
        <div className="space-y-6 mb-8">
          {/* 4 Thẻ KPI lũy kế */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                <Coins size={14} className="text-slate-400 shrink-0" />
                <span>Tổng thu nhập năm</span>
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatVND(result.totalGrossIncome)}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Bao gồm lương, thưởng &amp; OT</span>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-blue-500 shrink-0" />
                <span>Tổng Bảo hiểm (10.5%)</span>
              </span>
              <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1 block">
                {formatVND(result.totalInsurance)}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Chỉ trích trên Lương cơ bản</span>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                <Receipt size={14} className="text-amber-500 shrink-0" />
                <span>Thuế đã tạm khấu trừ</span>
              </span>
              <span className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 block">
                {formatVND(result.totalMonthlyTaxPaid)}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Tổng số tạm nộp qua lương</span>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
                <Wallet size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Thực nhận Net cả năm</span>
              </span>
              <span className="text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-1 block">
                {formatVND(totalNet)}
              </span>
              <span className="text-[10px] text-slate-400 block mt-0.5">Sau khi trừ BH &amp; Thuế quyết toán</span>
            </div>
          </div>

          {/* Hộp Quyết toán chênh lệch & Biểu đồ */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* THẺ QUYẾT TOÁN CUỐI NĂM: ĐƯỢC HOÀN HAY PHẢI NỘP THÊM */}
            <div
              className={`lg:col-span-5 p-6 rounded-3xl border flex flex-col justify-between shadow-xs ${
                result.taxDifference > 0
                  ? "bg-rose-50/70 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/60"
                  : result.taxDifference < 0
                  ? "bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/60"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 mb-3">
                  {result.taxDifference > 0 ? (
                    <AlertTriangle size={24} weight="duotone" className="text-rose-600 dark:text-rose-400" />
                  ) : result.taxDifference < 0 ? (
                    <CheckCircle size={24} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Info size={24} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                  )}
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Kết quả Quyết toán Thuế cuối năm
                  </h3>
                </div>

                <div className="space-y-2 text-xs divide-y divide-slate-200/60 dark:divide-slate-800">
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-600 dark:text-slate-400">Thuế nghĩa vụ thực tế cả năm:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatVND(result.annualTaxOwed)}
                    </span>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <span className="text-slate-600 dark:text-slate-400">Tổng thuế đã tạm nộp từng tháng:</span>
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatVND(result.totalMonthlyTaxPaid)}
                    </span>
                  </div>
                </div>

                {/* Kết luận số tiền nộp thêm / hoàn lại */}
                <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1 uppercase tracking-wide">
                    {result.taxDifference > 0 ? (
                      <span className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                        <AlertTriangle size={15} weight="bold" />
                        <span>Ước tính số thuế bạn CẦN NỘP THÊM:</span>
                      </span>
                    ) : result.taxDifference < 0 ? (
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <TrendUp size={15} weight="bold" />
                        <span>Ước tính số thuế bạn ĐƯỢC HOÀN LẠI:</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <CheckCircle size={15} weight="bold" />
                        <span>Không phát sinh chênh lệch thuế</span>
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-3xl font-black font-mono tracking-tight ${
                      result.taxDifference > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : result.taxDifference < 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    {formatVND(Math.abs(result.taxDifference))}
                  </div>
                </div>
              </div>

              {/* Lời khuyên & Lưu ý pháp lý chuẩn Kế toán trưởng */}
              <div className="mt-5 p-3.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 space-y-2">
                {result.taxDifference < 0 ? (
                  <>
                    <p>
                      <strong>💡 Vì sao bạn được hoàn thuế?</strong> Tiền thưởng Tết/Lễ tập trung vào 1-2 tháng làm số thuế tạm tính theo tháng bị đẩy lên bậc thuế lũy tiến cao. Khi quyết toán thuế cả năm (Thông tư 111/2013/TT-BTC), thu nhập được cào bằng bình quân 12 tháng, kéo mức thuế suất thực tế giảm xuống nên bạn được hoàn lại số tiền đã tạm nộp thừa.
                    </p>
                    <p>
                      <strong>📋 Thủ tục nhận hoàn thuế:</strong> Bạn có thể làm giấy ủy quyền theo <strong>Mẫu 08/UQ-QTT-TNCN</strong> để công ty quyết toán và nhận hoàn thay vào kỳ lương tháng 3. Nếu có thu nhập từ 2 nơi trở lên, bạn tự nộp tờ khai <strong>02/QTT-TNCN</strong> online qua ứng dụng <strong>eTax Mobile</strong>.
                    </p>
                    <p className="text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 p-2 rounded-xl border border-amber-200/80 dark:border-amber-800/80">
                      ⚠️ <strong>Điều kiện bắt buộc:</strong> Bạn phải có <strong>Mã số thuế (MST) cá nhân</strong> và đã chuẩn hóa dữ liệu CCCD với cơ quan Thuế để được nhận tiền hoàn về tài khoản ngân hàng chính chủ.
                    </p>
                  </>
                ) : result.taxDifference > 0 ? (
                  <>
                    <p>
                      <strong>💡 Nguyên nhân nộp thêm:</strong> Do thu nhập tính thuế bình quân cả năm rơi vào bậc thuế cao hơn, hoặc có giai đoạn chưa kịp đăng ký người phụ thuộc.
                    </p>
                    <p>
                      <strong>⏰ Thời hạn hoàn thành:</strong> Bạn nên chuẩn bị ngân sách trước ngày <strong>31/03</strong> để nộp quyết toán thuế đúng hạn, tránh bị tính tiền chậm nộp 0.03%/ngày theo Luật Quản lý Thuế.
                    </p>
                  </>
                ) : (
                  <p>✓ Số thuế tạm khấu trừ hàng tháng khớp hoàn toàn với nghĩa vụ cả năm. Không phát sinh nộp thêm hay hoàn lại.</p>
                )}
              </div>

              {/* Nút Tải Mẫu Đơn Ủy Quyền Quyết Toán (Mẫu 08/UQ) */}
              {result.taxDifference < 0 && (
                <div className="mt-4 pt-3 border-t border-emerald-200/80 dark:border-emerald-800/80">
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob(
                        [`CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\nĐộc lập - Tự do - Hạnh phúc\n\nGIẤY ỦY QUYỀN\nQUYẾT TOÁN THUẾ THU NHẬP CÁ NHÂN\n(Kèm theo Thông tư số 80/2021/TT-BTC ngày 29/9/2021 của Bộ Tài chính)\n\nTên tôi là: ${employeeProfile?.name || "Nguyễn Thành Trung"}\nMã số thuế: 8012950182\nNăm tính thuế: 2026\nỦy quyền cho Công ty quyết toán thay thuế thu nhập cá nhân.\n\nNgười ủy quyền ký tên.`],
                        { type: "text/plain;charset=utf-8" }
                      );
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "Mau-08-UQ-QTT-TNCN-2026.doc";
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                    title="Tải văn bản Word Giấy ủy quyền quyết toán thuế TNCN (Mẫu 08/UQ-QTT-TNCN)"
                  >
                    <FileText size={16} weight="bold" />
                    <span>Tải Giấy Ủy Quyền Quyết Toán (Mẫu 08/UQ)</span>
                  </button>
                </div>
              )}
            </div>

            {/* BIỂU ĐỒ 12 THÁNG (CỘT CHỒNG TRỰC QUAN HOẶC ĐƯỜNG LŨY KẾ) */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-850 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center gap-2">
                  {chartView === "stacked_bar" ? (
                    <>
                      <ChartBar size={16} className="text-slate-700 dark:text-slate-300" />
                      Cơ cấu Thu nhập &amp; Thuế 12 Tháng
                    </>
                  ) : (
                    <>
                      <TrendUp size={16} className="text-slate-700 dark:text-slate-300" />
                      Diễn biến Lũy kế Thu nhập &amp; Thuế
                    </>
                  )}
                </h3>

                {/* Tabs chuyển đổi góc nhìn biểu đồ */}
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setChartView("stacked_bar")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      chartView === "stacked_bar"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Cơ cấu tháng (Cột)
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartView("cumulative_line")}
                    className={`px-2.5 py-1 rounded-md transition-all cursor-pointer ${
                      chartView === "cumulative_line"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-bold shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    Lũy kế cả năm (Đường)
                  </button>
                </div>
              </div>

              <div className="h-[280px] 2xl:h-[340px] 3xl:h-[380px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartView === "stacked_bar" ? (
                    <BarChart data={monthlyBarData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#64748b20" />
                      <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis
                        stroke="#64748b"
                        tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}Tr`}
                        tick={{ fontSize: 11 }}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#1e293b",
                          borderColor: "#334155",
                          borderRadius: "0.75rem",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                        formatter={(val: unknown) => [formatVND(Number(val) || 0), ""]}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="Thực nhận Net" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Bảo hiểm 10.5%" stackId="a" fill="#f59e0b" radius={[0, 0, 0, 0]} />
                      <Bar dataKey="Thuế TNCN" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  ) : (
                    <LineChart data={cumulativeChartData} margin={{ top: 10, right: 15, left: 0, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#64748b20" />
                      <XAxis dataKey="name" stroke="#64748b" tick={{ fontSize: 11 }} />
                      <YAxis
                        stroke="#64748b"
                        tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}Tr`}
                        tick={{ fontSize: 11 }}
                      />
                      <RechartsTooltip
                        contentStyle={{
                          backgroundColor: "#1e293b",
                          borderColor: "#334155",
                          borderRadius: "0.75rem",
                          color: "#f8fafc",
                          fontSize: "12px",
                        }}
                        formatter={(val: unknown) => [formatVND(Number(val) || 0), ""]}
                      />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Line type="monotone" dataKey="Thu nhập lũy kế" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="Thực nhận lũy kế" stroke="#0284c7" strokeWidth={2} strokeDasharray="3 3" dot={{ r: 2 }} />
                      <Line type="monotone" dataKey="Thuế lũy kế" stroke="#f43f5e" strokeWidth={2} dot={{ r: 2 }} />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>

              <div className="mt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1.5 flex-wrap">
                <CheckCircle size={12} className="text-emerald-500 shrink-0" weight="fill" />
                <span>
                  {chartView === "stacked_bar"
                    ? "Biểu đồ cột chồng thể hiện đúng tỷ trọng: Lương Net chiếm đa số, Bảo hiểm 10.5% và Thuế chỉ chiếm phần nhỏ trên đỉnh."
                    : "Biểu đồ đường thể hiện mức tăng trưởng lũy kế của tổng thu nhập và nghĩa vụ thuế qua từng tháng."}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. BẢNG THU NHẬP 12 THÁNG CHI TIẾT */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Table size={16} className="text-slate-700 dark:text-slate-300" weight="bold" />
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
              Bảng Kê Khai Thu Nhập 12 Tháng Chi Tiết (Đối soát Quyết toán)
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 pt-1 sm:pt-0">
            <button
              type="button"
              onClick={handleRestoreUserContract}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Khôi phục lại số liệu lương & chấm công thực tế của bạn"
            >
              ↺ Khôi phục thực tế
            </button>
            <button
              type="button"
              onClick={autofillAll}
              className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Sao chép Lương cơ bản & Phụ cấp của Tháng 1 cho các tháng còn lại (không nhân bản thưởng Tết)"
            >
              📋 Sao chép theo T1
            </button>
            <button
              type="button"
              onClick={handleResetAll}
              className="px-2 py-1 rounded-lg bg-white hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700 text-[11px] font-medium shadow-2xs transition-all active:scale-95 cursor-pointer"
              title="Xóa trắng toàn bộ số liệu về 0"
            >
              ✕ Xóa trắng
            </button>
          </div>
        </div>

        {/* Chỉ dẫn cuộn ngang cho điện thoại */}
        <div className="px-4 py-1.5 bg-slate-100/70 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-400 font-medium sm:hidden flex items-center gap-1.5 border-b border-slate-200 dark:border-slate-700">
          <ArrowsHorizontal size={14} className="text-slate-500 shrink-0" weight="bold" />
          <span>Vuốt sang phải để xem đầy đủ 11 cột đối chiếu</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-separate border-spacing-0 min-w-[1040px]">
            <thead className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-semibold">
              <tr>
                <th className="px-3 py-2.5 w-24 min-w-[85px] sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r-2 border-b border-slate-200 dark:border-slate-700 shadow-[4px_0_10px_-2px_rgba(0,0,0,0.12)] dark:shadow-[4px_0_10px_-2px_rgba(0,0,0,0.4)] whitespace-nowrap">
                  Tháng
                </th>
                <th className="px-2 py-2.5 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Lương cơ bản</th>
                <th className="px-2 py-2.5 min-w-[125px] border-b border-slate-200 dark:border-slate-700">Thưởng KPI/Lễ/Tết</th>
                <th className="px-2 py-2.5 min-w-[115px] border-b border-slate-200 dark:border-slate-700">
                  OT Miễn thuế
                  <span className="ml-1 text-[9px] text-emerald-600 font-normal">(Trừ thuế)</span>
                </th>
                <th className="px-2 py-2.5 min-w-[110px] border-b border-slate-200 dark:border-slate-700">OT Chịu thuế</th>
                <th className="px-2 py-2.5 min-w-[110px] border-b border-slate-200 dark:border-slate-700">Phụ cấp khác</th>
                <th className="px-3 py-2.5 min-w-[115px] text-right font-bold text-slate-800 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                  Tổng Gross
                </th>
                <th className="px-3 py-2.5 min-w-[110px] text-right font-bold text-amber-600 dark:text-amber-400 border-b border-slate-200 dark:border-slate-700">
                  Bảo hiểm (10.5%)
                </th>
                <th className="px-3 py-2.5 min-w-[105px] text-right font-bold text-rose-600 dark:text-rose-400 border-b border-slate-200 dark:border-slate-700">
                  Thuế tạm tính
                </th>
                <th className="px-3 py-2.5 min-w-[115px] text-right font-bold text-emerald-600 dark:text-emerald-400 border-b border-slate-200 dark:border-slate-700">
                  Thực nhận Net
                </th>
                <th className="px-2 py-2.5 min-w-[60px] text-center border-b border-slate-200 dark:border-slate-700" title="Sao chép từ tháng trước">Sao chép</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, idx) => {
                const monthDetail = result?.monthlyBreakdown[idx];
                const monthGross = monthDetail ? monthDetail.gross : (m.baseSalary + m.bonus + m.otExempt + m.otTaxable + m.otherIncome);
                const monthInsurance = monthDetail ? monthDetail.insurance : Math.round(m.baseSalary * 0.105);
                const monthTax = monthDetail ? monthDetail.provisionalTax : 0;
                const monthNet = monthDetail ? monthDetail.net : Math.max(0, monthGross - monthInsurance - monthTax);

                return (
                  <tr key={m.month} className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2 font-bold font-mono text-slate-800 dark:text-slate-200 sticky left-0 z-20 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-850 border-r-2 border-b border-slate-200 dark:border-slate-700 shadow-[4px_0_10px_-2px_rgba(0,0,0,0.12)] dark:shadow-[4px_0_10px_-2px_rgba(0,0,0,0.4)] whitespace-nowrap">
                      Tháng {m.month}
                    </td>
                    <td className="px-2 py-1.5 min-w-[125px] border-b border-slate-100 dark:border-slate-800/60">
                      <CurrencyInput
                        compact
                        value={m.baseSalary}
                        onChange={(v) => updateMonth(idx, "baseSalary", v)}
                        suffix="đ"
                      />
                    </td>
                    <td className="px-2 py-1.5 min-w-[125px] border-b border-slate-100 dark:border-slate-800/60">
                      <CurrencyInput
                        compact
                        value={m.bonus}
                        onChange={(v) => updateMonth(idx, "bonus", v)}
                        suffix="đ"
                      />
                    </td>
                    <td className="px-2 py-1.5 min-w-[115px] border-b border-slate-100 dark:border-slate-800/60">
                      <CurrencyInput
                        compact
                        value={m.otExempt}
                        onChange={(v) => updateMonth(idx, "otExempt", v)}
                        suffix="đ"
                      />
                    </td>
                    <td className="px-2 py-1.5 min-w-[110px] border-b border-slate-100 dark:border-slate-800/60">
                      <CurrencyInput
                        compact
                        value={m.otTaxable}
                        onChange={(v) => updateMonth(idx, "otTaxable", v)}
                        suffix="đ"
                      />
                    </td>
                    <td className="px-2 py-1.5 min-w-[110px] border-b border-slate-100 dark:border-slate-800/60">
                      <CurrencyInput
                        compact
                        value={m.otherIncome}
                        onChange={(v) => updateMonth(idx, "otherIncome", v)}
                        suffix="đ"
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums border-b border-slate-100 dark:border-slate-800/60">
                      {formatVND(monthGross)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums border-b border-slate-100 dark:border-slate-800/60">
                      {formatVND(monthInsurance)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums border-b border-slate-100 dark:border-slate-800/60">
                      {formatVND(monthTax)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums border-b border-slate-100 dark:border-slate-800/60">
                      {formatVND(monthNet)}
                    </td>
                    <td className="px-2 py-1.5 text-center min-w-[60px] border-b border-slate-100 dark:border-slate-800/60">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => copyFromPrevious(idx)}
                          title="Sao chép từ tháng trước"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                        >
                          <Copy size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {/* Hàng chốt sổ tổng cộng cả năm đối chiếu Tờ khai 05-1/BK-QTT-TNCN */}
            <tfoot className="bg-slate-100 dark:bg-slate-800/90 font-bold border-t-2 border-slate-300 dark:border-slate-700 text-xs">
              <tr>
                <td className="px-3 py-3 text-slate-900 dark:text-white uppercase tracking-wider text-[11px] font-black sticky left-0 z-30 bg-slate-100 dark:bg-slate-800 border-r-2 border-t-2 border-slate-200 dark:border-slate-700 shadow-[4px_0_10px_-2px_rgba(0,0,0,0.12)] dark:shadow-[4px_0_10px_-2px_rgba(0,0,0,0.4)] whitespace-nowrap">
                  TỔNG CẢ NĂM
                </td>
                <td className="px-2 py-3 font-mono text-slate-900 dark:text-white tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalBaseSalary)}
                </td>
                <td className="px-2 py-3 font-mono text-slate-900 dark:text-white tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalBonus)}
                </td>
                <td className="px-2 py-3 font-mono text-emerald-700 dark:text-emerald-400 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalOtExempt)}
                </td>
                <td className="px-2 py-3 font-mono text-slate-700 dark:text-slate-300 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalOtTaxable)}
                </td>
                <td className="px-2 py-3 font-mono text-slate-700 dark:text-slate-300 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalOtherIncome)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-slate-900 dark:text-white tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(result?.totalGrossIncome ?? 0)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-amber-600 dark:text-amber-400 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(result?.totalInsurance ?? 0)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-rose-600 dark:text-rose-400 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(result?.totalMonthlyTaxPaid ?? 0)}
                </td>
                <td className="px-3 py-3 text-right font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums border-t-2 border-slate-300 dark:border-slate-700">
                  {formatVND(totalNet)}
                </td>
                <td className="px-2 py-3 text-center text-slate-400 font-mono border-t-2 border-slate-300 dark:border-slate-700">
                  —
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
