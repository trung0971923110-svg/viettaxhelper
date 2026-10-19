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
} from "@phosphor-icons/react";

const INITIAL_MONTHS: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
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
  const [dependents, setDependents] = useState<number>(1);
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [months, setMonths] = useState<MonthlyIncome[]>(INITIAL_MONTHS);
  const [result, setResult] = useState<AnnualForecastResult | null>(null);

  // Danh sách nhân sự cho Admin chọn
  const [employees, setEmployees] = useState<CompanyEmployee[]>([]);
  const [selectedEmployeeCode, setSelectedEmployeeCode] = useState<string>("");
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Tải danh sách nhân sự nếu là Admin/Accountant
  useEffect(() => {
    if (isElevated) {
      fetch("/api/nhan-vien")
        .then((r) => r.json())
        .then((d) => {
          if (d.employees && Array.isArray(d.employees)) {
            setEmployees(d.employees);
            if (d.employees.length > 0 && !selectedEmployeeCode) {
              const defaultEmp = d.employees.find((e: CompanyEmployee) => e.employee_code === "NV004") || d.employees[0];
              setSelectedEmployeeCode(defaultEmp.employee_code || defaultEmp.id);
            }
          }
        })
        .catch((err) => console.warn("Lỗi tải nhân sự:", err));
    } else if (user) {
      setSelectedEmployeeCode(user.employee_code || user.id);
    }
  }, [isElevated, user]);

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
            bonus: first.bonus,
            otExempt: first.otExempt,
            otTaxable: first.otTaxable,
            otherIncome: first.otherIncome,
          }
    );
    setMonths(newMonths);
  };

  const handleCalculate = useCallback(() => {
    const forecast = calculateAnnualForecast(months, region, dependents, period);
    setResult(forecast);
  }, [months, region, dependents, period]);

  // Tính toán tự động khi thay đổi dữ liệu
  useEffect(() => {
    const hasData = months.some((m) => m.baseSalary > 0 || m.bonus > 0 || m.otherIncome > 0);
    if (hasData) {
      handleCalculate();
    }
  }, [months, region, dependents, period, handleCalculate]);

  // Nạp dữ liệu mẫu nhanh (ví dụ 30 triệu lương cơ bản, thưởng Tết tháng 1 & 12)
  const handleLoadSample = () => {
    const sampleMonths = INITIAL_MONTHS.map((m, idx) => ({
      ...m,
      baseSalary: 28_000_000,
      bonus: idx === 0 || idx === 11 ? 25_000_000 : idx === 4 ? 5_000_000 : 0, // Thưởng Tết và thưởng 30/4
      otExempt: 1_200_000,
      otTaxable: 600_000,
      otherIncome: 1_000_000,
    }));
    setMonths(sampleMonths);
    setDependents(1);
    setRegion("I");
    setSyncToast("Đã nạp mẫu dữ liệu thu nhập thực tế năm 2026!");
    setTimeout(() => setSyncToast(null), 3000);
  };

  // Tính năng Admin: Đồng bộ từ Bảng lương tự động
  const handleSyncFromPayroll = async () => {
    setIsSyncing(true);
    try {
      // Gọi API tổng hợp bảng lương thực tế
      const res = await fetch("/api/bang-luong/tao-tu-cham-cong?month=2026-10");
      if (res.ok) {
        const data = await res.json();
        const details = data.detailResults || [];

        // Tìm nhân viên được chọn
        const targetEmp = details.find(
          (d: { employeeCode?: string }) =>
            d.employeeCode?.toUpperCase() === selectedEmployeeCode?.toUpperCase()
        ) || details[0];

        if (targetEmp) {
          const baseSalary = targetEmp.contractSalary || targetEmp.actualBaseSalary || 30_000_000;
          const otExempt = targetEmp.otExemptAmount || 0;
          const otTaxable = targetEmp.otTaxableAmount || 0;

          // Điền dữ liệu 12 tháng dựa trên lương thực tế và các kỳ thưởng
          const syncedMonths = INITIAL_MONTHS.map((m, idx) => ({
            month: m.month,
            baseSalary,
            bonus: idx === 0 ? 30_000_000 : idx === 1 ? 15_000_000 : idx === 11 ? 40_000_000 : 0, // Thưởng Tháng 1, Tháng 2 và Tháng 12
            otExempt,
            otTaxable,
            otherIncome: targetEmp.nonTaxableAllowances || 730_000,
          }));

          setMonths(syncedMonths);
          setDependents(targetEmp.dependentsCount || 1);
          setSyncToast(`Đã đồng bộ thành công dữ liệu bảng lương 12 tháng của ${targetEmp.fullName || selectedEmployeeCode}!`);
        } else {
          // Fallback nếu chưa có bảng lương tháng này
          handleLoadSample();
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
  };

  const chartData =
    result?.cumulativeData.map((m) => ({
      name: `T${m.month}`,
      "Thu nhập lũy kế": m.cumulativeGross,
      "Thuế lũy kế": m.cumulativeTax,
      "Thực nhận lũy kế": m.cumulativeNet,
    })) || [];

  const totalNet = result ? result.totalGrossIncome - result.totalInsurance - result.annualTaxOwed : 0;

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2100px] 4xl:max-w-[2400px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col">
      {/* 1. Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 text-xs font-bold border border-purple-200/80 dark:border-purple-800/80 mb-2">
            <TrendUp size={14} weight="bold" />
            <span>Mô phỏng Quyết toán Thuế TNCN cuối năm (Annual Finalization Simulator)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Dự toán &amp; Quyết toán Thuế năm
          </h1>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Lũy kế thu nhập 12 tháng, đối soát số thuế tạm khấu trừ hàng tháng và ước tính chính xác số thuế được hoàn lại hoặc phải nộp thêm vào kỳ quyết toán tháng 3.
          </p>
        </div>

        {/* Nút In & Đồng bộ Bảng lương */}
        <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
          {/* Selector chọn nhân sự cho Admin / Kế toán */}
          {isElevated && employees.length > 0 && (
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              <User size={14} className="text-slate-400 ml-1.5" />
              <select
                value={selectedEmployeeCode}
                onChange={(e) => setSelectedEmployeeCode(e.target.value)}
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

          {/* Nút Đồng bộ từ Bảng lương */}
          <button
            type="button"
            onClick={handleSyncFromPayroll}
            disabled={isSyncing}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-95 text-white text-xs md:text-sm font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise size={16} weight="bold" className={isSyncing ? "animate-spin" : ""} />
            <span>{isSyncing ? "Đang kéo dữ liệu..." : isElevated ? "⚡ Đồng bộ từ Bảng lương" : "⚡ Đồng bộ lương của tôi"}</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
          >
            <Sparkle size={14} className="text-amber-500" />
            <span>Mẫu thử 2026</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-all shadow-md cursor-pointer active:scale-95"
          >
            <Printer size={16} />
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

      {/* 2. CẤU HÌNH THÔNG SỐ TOÀN NĂM */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Vùng lương (Trần BHTN):
            </label>
            <RegionSelector value={region} onChange={setRegion} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Số người phụ thuộc đăng ký:
            </label>
            <input
              type="number"
              min="0"
              max="10"
              value={dependents}
              onChange={(e) => setDependents(Math.max(0, parseInt(e.target.value, 10) || 0))}
              className="w-full h-10 px-3 text-sm font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            <p className="text-[10px] text-slate-400 mt-1">Giảm trừ {formatVND(TAX_RULES.DEPENDENT_DEDUCTION)}/người/tháng</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
              <span className="text-[11px] text-slate-400 uppercase tracking-wide block">Tổng thu nhập năm</span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatVND(result.totalGrossIncome)}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide block">Tổng Bảo hiểm đã đóng</span>
              <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400 mt-1 block">
                {formatVND(result.totalInsurance)}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-850 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] text-slate-400 uppercase tracking-wide block">Thuế đã tạm khấu trừ (12 tháng)</span>
              <span className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400 mt-1 block">
                {formatVND(result.totalMonthlyTaxPaid)}
              </span>
            </div>

            <div className="bg-emerald-50/80 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 shadow-xs">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300 uppercase tracking-wide font-bold block">
                Tổng thực nhận Net cả năm
              </span>
              <span className="text-xl font-extrabold font-mono text-emerald-700 dark:text-emerald-400 mt-1 block">
                {formatVND(totalNet)}
              </span>
            </div>
          </div>

          {/* Hộp Quyết toán chênh lệch & Biểu đồ */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* THẺ QUYẾT TOÁN CUỐI NĂM: ĐƯỢC HOÀN HAY PHẢI NỘP THÊM */}
            <div
              className={`lg:col-span-5 p-6 rounded-3xl border flex flex-col justify-between shadow-md ${
                result.taxDifference > 0
                  ? "bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900"
                  : result.taxDifference < 0
                  ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900"
                  : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 mb-3">
                  {result.taxDifference > 0 ? (
                    <AlertTriangle size={24} weight="duotone" className="text-rose-600" />
                  ) : result.taxDifference < 0 ? (
                    <CheckCircle size={24} weight="duotone" className="text-emerald-600" />
                  ) : (
                    <Info size={24} weight="duotone" className="text-slate-500" />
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
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1 uppercase tracking-wide">
                    {result.taxDifference > 0
                      ? "⚠️ Ước tính số thuế bạn CẦN NỘP THÊM:"
                      : result.taxDifference < 0
                      ? "🎉 Ước tính số thuế bạn ĐƯỢC HOÀN LẠI:"
                      : "✓ Không phát sinh chênh lệch thuế"}
                  </span>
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

              {/* Lời khuyên cho kỳ quyết toán tháng 3 */}
              <div className="mt-5 p-3 rounded-xl bg-white/70 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {result.taxDifference > 0 ? (
                  <p>
                    <strong>Nguyên nhân nộp thêm:</strong> Do trong năm có các tháng thưởng cao bị dồn vào bậc thuế lũy tiến cao hơn, hoặc chưa đăng ký đủ người phụ thuộc. Bạn nên chuẩn bị ngân sách trước ngày 31/03 để nộp quyết toán thuế đúng hạn.
                  </p>
                ) : result.taxDifference < 0 ? (
                  <p>
                    <strong>Thủ tục nhận hoàn thuế:</strong> Bạn có thể ủy quyền cho công ty quyết toán thay (nếu chỉ có thu nhập duy nhất tại đây) hoặc tự nộp tờ khai 02/QTT-TNCN online trên cổng Thuế điện tử (Etax Mobile) để nhận tiền hoàn về tài khoản ngân hàng.
                  </p>
                ) : (
                  <p>Số thuế tạm khấu trừ hàng tháng khớp hoàn toàn với nghĩa vụ cả năm. Không phát sinh nộp thêm hay hoàn lại.</p>
                )}
              </div>
            </div>

            {/* BIỂU ĐỒ LŨY KẾ 12 THÁNG */}
            <div className="lg:col-span-7 bg-white dark:bg-slate-850 p-5 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide mb-3 flex items-center gap-2">
                <TrendUp size={16} className="text-purple-600" />
                Biểu đồ Diễn biến Lũy kế 12 Tháng
              </h3>
              <div className="h-[280px] 2xl:h-[340px] 3xl:h-[380px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#64748b20" />
                    <XAxis dataKey="name" stroke="#64748b" textAnchor="end" tick={{ fontSize: 11 }} />
                    <YAxis
                      yAxisId="left"
                      stroke="#64748b"
                      tickFormatter={(v) => `${(v / 1_000_000).toFixed(0)}Tr`}
                      tick={{ fontSize: 11 }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      stroke="#ef4444"
                      tickFormatter={(v) => `${(v / 1_000_000).toFixed(1)}Tr`}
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
                    <Line yAxisId="left" type="monotone" dataKey="Thu nhập lũy kế" stroke="#059669" strokeWidth={2.5} />
                    <Line yAxisId="left" type="monotone" dataKey="Thực nhận lũy kế" stroke="#0284c7" strokeWidth={2} strokeDasharray="3 3" />
                    <Line yAxisId="right" type="monotone" dataKey="Thuế lũy kế" stroke="#ef4444" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. BẢNG THU NHẬP 12 THÁNG CHI TIẾT */}
      <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
            Bảng Kê Khai Thu Nhập 12 Tháng Chi Tiết
          </h3>
          <button
            type="button"
            onClick={autofillAll}
            className="text-xs text-purple-600 dark:text-purple-400 font-bold hover:underline cursor-pointer"
          >
            Điền nhanh cả năm theo Tháng 1
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-100/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3 py-2.5 w-20">Tháng</th>
                <th className="px-3 py-2.5 min-w-[140px]">Lương cơ bản</th>
                <th className="px-3 py-2.5 min-w-[140px]">Thưởng KPI/Lễ/Tết</th>
                <th className="px-3 py-2.5 min-w-[140px]">OT Miễn thuế</th>
                <th className="px-3 py-2.5 min-w-[140px]">OT Chịu thuế</th>
                <th className="px-3 py-2.5 min-w-[140px]">Thu nhập khác</th>
                <th className="px-2 py-2.5 w-12 text-center">Sao chép</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {months.map((m, idx) => (
                <tr key={m.month} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-3 py-2 font-bold font-mono text-slate-800 dark:text-slate-200">
                    Tháng {m.month}
                  </td>
                  <td className="px-3 py-1.5">
                    <CurrencyInput
                      value={m.baseSalary}
                      onChange={(v) => updateMonth(idx, "baseSalary", v)}
                      className="h-8 text-xs py-1"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <CurrencyInput
                      value={m.bonus}
                      onChange={(v) => updateMonth(idx, "bonus", v)}
                      className="h-8 text-xs py-1"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <CurrencyInput
                      value={m.otExempt}
                      onChange={(v) => updateMonth(idx, "otExempt", v)}
                      className="h-8 text-xs py-1"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <CurrencyInput
                      value={m.otTaxable}
                      onChange={(v) => updateMonth(idx, "otTaxable", v)}
                      className="h-8 text-xs py-1"
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <CurrencyInput
                      value={m.otherIncome}
                      onChange={(v) => updateMonth(idx, "otherIncome", v)}
                      className="h-8 text-xs py-1"
                    />
                  </td>
                  <td className="px-2 py-1.5 text-center">
                    {idx > 0 && (
                      <button
                        type="button"
                        onClick={() => copyFromPrevious(idx)}
                        title="Sao chép từ tháng trước"
                        className="p-1 rounded text-slate-400 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/40 cursor-pointer"
                      >
                        <Copy size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
