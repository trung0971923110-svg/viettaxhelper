"use client";

import { useState } from "react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region, Period } from "@/types/salary";
import { MonthlyIncome, AnnualForecastResult } from "@/types/forecast";
import { calculateAnnualForecast } from "@/lib/forecast/annual-forecast";
import { formatVND } from "@/lib/utils/currency-formatter";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer } from "recharts";
import { Copy, Warning as AlertTriangle, CheckCircle, Info, IconContext } from "@phosphor-icons/react";

const INITIAL_MONTHS: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  baseSalary: 0,
  bonus: 0,
  otExempt: 0,
  otTaxable: 0,
  otherIncome: 0,
}));

export default function TaxForecastPage() {
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState(0);
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [months, setMonths] = useState<MonthlyIncome[]>(INITIAL_MONTHS);
  const [result, setResult] = useState<AnnualForecastResult | null>(null);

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
    const newMonths = months.map((m, i) => i === 0 ? m : {
      ...m,
      baseSalary: first.baseSalary,
      bonus: first.bonus,
      otExempt: first.otExempt,
      otTaxable: first.otTaxable,
      otherIncome: first.otherIncome,
    });
    setMonths(newMonths);
  };

  const handleCalculate = () => {
    const forecast = calculateAnnualForecast(months, region, dependents, period);
    setResult(forecast);
  };

  const chartData = result?.cumulativeData.map(m => ({
    name: `T${m.month}`,
    "Thu nhập lũy kế": m.cumulativeGross,
    "Thuế lũy kế": m.cumulativeTax,
    "Thực nhận lũy kế": m.cumulativeNet,
  })) || [];

  const totalNet = result ? (result.totalGrossIncome - result.totalInsurance - result.annualTaxOwed) : 0;

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
    <div className="flex flex-col gap-8 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Dự phòng Thuế TNCN cả năm</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2">Tính toán lũy kế thu nhập và ước tính thuế quyết toán cuối năm</p>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
        <div className="grid md:grid-cols-3 gap-6 mb-6">
          <div>
            <label className="block text-sm font-medium mb-2">Vùng lương</label>
            <RegionSelector value={region} onChange={setRegion} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Số người phụ thuộc</label>
            <input
              type="number"
              min="0"
              max="10"
              value={dependents}
              onChange={(e) => setDependents(Number(e.target.value) || 0)}
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800 font-mono tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-2">Kỳ tính áp dụng</label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as Period)}
              className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800 cursor-pointer"
            >
              <option value="H1_2026">Nửa đầu 2026 (Lương cơ sở 2.34tr)</option>
              <option value="H2_2026">Nửa cuối 2026 (Lương cơ sở 2.53tr & Biểu thuế 5 bậc)</option>
            </select>
          </div>
        </div>

        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Bảng thu nhập 12 tháng</h2>
          <button 
            onClick={autofillAll}
            className="text-sm text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 font-medium cursor-pointer"
          >
            Điền nhanh cả năm từ Tháng 1
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/50">
              <tr>
                <th className="px-4 py-3 min-w-[80px]">Tháng</th>
                <th className="px-4 py-3 min-w-[150px]">Lương cơ bản</th>
                <th className="px-4 py-3 min-w-[150px]">Thưởng KPI/Lễ</th>
                <th className="px-4 py-3 min-w-[150px]">Làm thêm giờ (OT)</th>
                <th className="px-4 py-3 min-w-[150px]">Thu nhập khác</th>
                <th className="px-4 py-3 min-w-[60px]"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {months.map((m, index) => (
                <tr key={m.month} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="px-4 py-3 font-medium">Tháng {m.month}</td>
                  <td className="px-4 py-2">
                    <CurrencyInput value={m.baseSalary} onChange={(val) => updateMonth(index, "baseSalary", val)} className="py-1.5" />
                  </td>
                  <td className="px-4 py-2">
                    <CurrencyInput value={m.bonus} onChange={(val) => updateMonth(index, "bonus", val)} className="py-1.5" />
                  </td>
                  <td className="px-4 py-2">
                    <CurrencyInput value={m.otExempt} onChange={(val) => updateMonth(index, "otExempt", val)} className="py-1.5" />
                  </td>
                  <td className="px-4 py-2">
                    <CurrencyInput value={m.otherIncome} onChange={(val) => updateMonth(index, "otherIncome", val)} className="py-1.5" />
                  </td>
                  <td className="px-4 py-2 text-center">
                    {index > 0 && (
                      <button 
                        onClick={() => copyFromPrevious(index)}
                        title="Sao chép từ tháng trước"
                        className="p-1.5 text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg transition-colors cursor-pointer"
                      >
                        <Copy size={16} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6">
          <button
            onClick={handleCalculate}
            className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold rounded-2xl px-6 py-3.5 transition-all shadow-sm cursor-pointer"
          >
            Tính dự phóng & Quyết toán thuế
          </button>
        </div>
      </div>

      {result && (
        <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="grid md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Tổng thu nhập năm</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(result.totalGrossIncome)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Tổng BH đã đóng</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">{formatVND(result.totalInsurance)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Thuế đã tạm nộp</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">{formatVND(result.totalMonthlyTaxPaid)}</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/40 p-5 rounded-2xl shadow-sm border border-emerald-200 dark:border-emerald-800">
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mb-1">Tổng Net cả năm (dự kiến)</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">{formatVND(totalNet)}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className={`col-span-1 p-6 rounded-3xl shadow-sm border ${
              result.taxDifference > 0 ? "bg-red-50/60 border-red-200 dark:bg-red-950/20 dark:border-red-900" 
              : result.taxDifference < 0 ? "bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900"
              : "bg-slate-50 border-slate-200 dark:bg-slate-800 dark:border-slate-700"
            }`}>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center">
                {result.taxDifference > 0 ? <AlertTriangle className="mr-2 text-red-500" /> 
                 : result.taxDifference < 0 ? <CheckCircle className="mr-2 text-emerald-500" /> 
                 : <Info className="mr-2 text-slate-500" />}
                Quyết toán cuối năm
              </h3>
              
              <div className="flex flex-col gap-4">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Thuế thực tế cả năm:</span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(result.annualTaxOwed)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Đã tạm nộp từng tháng:</span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(result.totalMonthlyTaxPaid)}</span>
                </div>
                
                <div className="pt-4 border-t border-slate-200/50 dark:border-slate-700">
                  <p className="text-xs mb-1 font-semibold text-slate-600 dark:text-slate-400">
                    {result.taxDifference > 0 ? "Bạn cần nộp thêm:" : result.taxDifference < 0 ? "Bạn được hoàn lại:" : "Không phát sinh chênh lệch"}
                  </p>
                  <p className={`text-3xl font-extrabold font-mono tabular-nums ${
                    result.taxDifference > 0 ? "text-red-600 dark:text-red-400" 
                    : result.taxDifference < 0 ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-600 dark:text-slate-300"
                  }`}>
                    {formatVND(Math.abs(result.taxDifference))}
                  </p>
                </div>
              </div>
            </div>

            <div className="col-span-2 bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Biểu đồ Lũy kế Thu nhập & Thuế</h3>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#64748b30" />
                    <XAxis dataKey="name" stroke="#64748b" />
                    <YAxis yAxisId="left" stroke="#64748b" tickFormatter={(v) => `${(v/1000000).toFixed(0)}M`} />
                    <YAxis yAxisId="right" orientation="right" stroke="#ef4444" tickFormatter={(v) => `${(v/1000000).toFixed(0)}M`} />
                    <RechartsTooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        borderColor: "#334155",
                        borderRadius: "0.75rem",
                        color: "#f8fafc",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.3)",
                      }}
                      formatter={(val: unknown) => [formatVND(Number(val) || 0), ""]}
                    />
                    <Legend
                      formatter={(value) => (
                        <span className="text-slate-700 dark:text-slate-300 text-xs font-medium">
                          {value}
                        </span>
                      )}
                    />
                    <Line yAxisId="left" type="monotone" dataKey="Thu nhập lũy kế" stroke="#059669" strokeWidth={3} activeDot={{ r: 8 }} />
                    <Line yAxisId="left" type="monotone" dataKey="Thực nhận lũy kế" stroke="#0ea5e9" strokeWidth={2.5} strokeDasharray="4 4" />
                    <Line yAxisId="right" type="monotone" dataKey="Thuế lũy kế" stroke="#ef4444" strokeWidth={2.5} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </IconContext.Provider>
  );
}
