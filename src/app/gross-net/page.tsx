"use client";

import { useState, useEffect } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { calculateSalary } from "@/lib/tax/tax-engine";
import { formatVND } from "@/lib/utils/currency-formatter";
import { Region, SalaryResult, Period } from "@/types/salary";
import { ArrowRightLeft, CloudUpload, Check, AlertCircle, FileSpreadsheet, Building2, User } from "lucide-react";
import Link from "next/link";
import { saveSalaryRecord } from "@/lib/supabaseClient";
import RealtimeSalaryHistory from "@/components/shared/realtime-salary-history";

export default function GrossNetPage() {
  const [isGrossToNet, setIsGrossToNet] = useState(true);
  const [income, setIncome] = useState(0);
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState(0);
  const [period, setPeriod] = useState<Period>("H1_2026");
  const [result, setResult] = useState<SalaryResult | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Live instant calculation: Tính toán tức thì ngay tại Client khi người dùng kéo slider hoặc gõ số
  useEffect(() => {
    if (income > 0) {
      const calcResult = calculateSalary({
        amount: income,
        direction: isGrossToNet ? "gross-to-net" : "net-to-gross",
        region,
        dependents,
        period,
      });
      setResult(calcResult);
      setSaveSuccess(false);
      setSaveError(null);
    } else {
      setResult(null);
    }
  }, [income, isGrossToNet, region, dependents, period]);

  const handleCalculate = () => {
    if (income <= 0) return;
    const calcResult = calculateSalary({
      amount: income,
      direction: isGrossToNet ? "gross-to-net" : "net-to-gross",
      region,
      dependents,
      period,
    });
    setResult(calcResult);
  };

  const setPresetSalary = (amount: number) => {
    setIncome(amount);
  };

  const handleSaveToSupabase = async () => {
    if (!result) return;
    try {
      setIsSaving(true);
      setSaveError(null);
      const { error } = await saveSalaryRecord({
        gross_salary: result.gross,
        net_salary: result.netSalary,
        insurance_amount: result.insurance.total,
        tax_amount: result.taxAmount,
        dependents,
        region,
        period,
        calculation_direction: isGrossToNet ? "gross-to-net" : "net-to-gross",
        note: `Tính lương ${isGrossToNet ? "Gross → Net" : "Net → Gross"} Vùng ${region}`,
      });

      if (error) {
        setSaveError((error as any)?.message || "Không thể lưu lên Supabase");
      } else {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 4000);
      }
    } catch (err: any) {
      setSaveError(err?.message || "Lỗi lưu dữ liệu");
    } finally {
      setIsSaving(false);
    }
  };

  const chartData = result ? [
    { name: "Thực nhận (Net)", value: result.netSalary, color: "#059669" },
    { name: "Bảo hiểm NLĐ", value: result.insurance.total, color: "#3b82f6" },
    { name: "Thuế TNCN", value: result.taxAmount, color: "#ef4444" },
  ] : [];

  return (
    <div className="space-y-8 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Tính lương Gross ⇄ Net</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2">
          Động cơ Decimal.js tính tức thì (0ms độ trễ) theo biểu thuế 5 bậc và bảo hiểm 2026
        </p>
      </div>

      {/* Chuyển đổi Chế độ Cá nhân ⇄ Doanh nghiệp */}
      <div className="flex justify-center">
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
          <button
            type="button"
            className="flex items-center gap-2 px-5 py-2 rounded-xl bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 font-bold text-xs shadow-sm"
          >
            <User size={15} />
            <span>Cá nhân (Tính nhanh)</span>
          </button>
          <Link
            href="/bang-luong-hang-loat"
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold text-xs transition-colors"
          >
            <Building2 size={15} />
            <span>Doanh nghiệp (Batch Excel)</span>
            <span className="px-1.5 py-0.2 text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-full">
              HOT
            </span>
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 md:p-8">
        {/* Toggle Tab */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl mb-8 max-w-sm mx-auto">
          <button
            onClick={() => setIsGrossToNet(true)}
            className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
              isGrossToNet
                ? "bg-white dark:bg-slate-800 text-emerald-600 shadow-sm font-bold"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            Gross → Net
          </button>
          <button
            onClick={() => setIsGrossToNet(false)}
            className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition-all ${
              !isGrossToNet
                ? "bg-white dark:bg-slate-800 text-emerald-600 shadow-sm font-bold"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            Net → Gross
          </button>
        </div>

        {/* Input Form */}
        <div className="space-y-6 mb-8">
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2">
                {isGrossToNet ? "Mức lương Gross (VNĐ)" : "Mức lương Net mong muốn (VNĐ)"}
              </label>
              <CurrencyInput value={income} onChange={setIncome} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Vùng lương</label>
              <RegionSelector value={region} onChange={setRegion} />
            </div>
          </div>

          {/* THANH TRƯỢT SLIDER MƯỢT MÀ TÍNH TOÁN 0MS */}
          <div className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex justify-between items-center mb-2">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Kéo thanh trượt để thử nghiệm nhanh (5M - 120M)
              </span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                {formatVND(income || 0)}
              </span>
            </div>
            <input
              type="range"
              min={5000000}
              max={120000000}
              step={1000000}
              value={income || 5000000}
              onChange={(e) => setIncome(Number(e.target.value))}
              className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />
            {/* Nút chọn nhanh */}
            <div className="flex flex-wrap items-center gap-2 mt-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-400">Chọn nhanh:</span>
              {[15000000, 25000000, 35000000, 50000000, 80000000].map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setPresetSalary(amt)}
                  className={`text-xs px-2.5 py-1 rounded-lg transition-colors ${
                    income === amt
                      ? "bg-emerald-600 text-white font-semibold"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {(amt / 1000000).toFixed(0)} Triệu
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium mb-2">Số người phụ thuộc (NPT)</label>
              <input
                type="number"
                min="0"
                max="10"
                value={dependents}
                onChange={(e) => setDependents(Number(e.target.value) || 0)}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Kỳ tính áp dụng</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800"
              >
                <option value="H1_2026">Nửa đầu 2026 (Lương cơ sở 2.34tr)</option>
                <option value="H2_2026">Nửa cuối 2026 (Lương cơ sở 2.53tr & Biểu thuế 5 bậc)</option>
              </select>
            </div>
          </div>
        </div>

        <button
          onClick={handleCalculate}
          disabled={income <= 0}
          className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl px-6 py-4 text-lg transition-colors flex items-center justify-center shadow-sm"
        >
          <ArrowRightLeft className="mr-2" size={20} />
          {result ? "Đã tính toán tức thì (0ms)" : "Tính ngay"}
        </button>
      </div>

      {/* Results Section */}
      {result && (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Lương Gross</p>
              <p className="text-xl font-bold">{formatVND(result.gross)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Trừ Bảo hiểm (NLĐ)</p>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400">-{formatVND(result.insurance.total)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Thuế TNCN</p>
              <p className="text-xl font-bold text-red-600 dark:text-red-400">-{formatVND(result.taxAmount)}</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-4 rounded-xl shadow-sm border border-emerald-200 dark:border-emerald-800">
              <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium mb-1">Lương Net thực nhận</p>
              <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatVND(result.netSalary)}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
              <h3 className="text-lg font-semibold mb-4 w-full">Cơ cấu thu nhập</h3>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={90}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: any) => formatVND(Number(value) || 0)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Deductions */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-lg font-semibold mb-4">Chi tiết giảm trừ</h3>
              <div className="space-y-4">
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                  <span className="text-slate-600 dark:text-slate-400">Bản thân</span>
                  <span className="font-medium">{formatVND(result.personalDeduction)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                  <span className="text-slate-600 dark:text-slate-400">Người phụ thuộc ({dependents})</span>
                  <span className="font-medium">{formatVND(result.dependentDeduction)}</span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700">
                  <span className="text-slate-600 dark:text-slate-400">Bảo hiểm bắt buộc</span>
                  <span className="font-medium">{formatVND(result.insurance.total)}</span>
                </div>
                <div className="flex justify-between items-center py-2 text-lg font-bold">
                  <span>Tổng giảm trừ gia cảnh</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{formatVND(result.totalDeduction)}</span>
                </div>
                <div className="flex justify-between items-center py-2 text-lg font-bold pt-4 border-t-2 border-slate-200 dark:border-slate-600">
                  <span>Thu nhập tính thuế</span>
                  <span>{formatVND(result.taxableIncome)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Insurance Table */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
              <h3 className="text-lg font-semibold mb-4">Chi tiết Bảo hiểm bắt buộc</h3>
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/50 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-3">Loại</th>
                    <th className="px-4 py-3 text-right">NLĐ đóng</th>
                    <th className="px-4 py-3 text-right">Doanh nghiệp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium">BHXH (8% | 17.5%)</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.insurance.bhxh)}</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.employerInsurance.bhxh)}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium">BHYT (1.5% | 3%)</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.insurance.bhyt)}</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.employerInsurance.bhyt)}</td>
                  </tr>
                  <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-4 py-3 font-medium">BHTN (0.9% | 0.9%)</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.insurance.bhtn)}</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.employerInsurance.bhtn)}</td>
                  </tr>
                  <tr className="font-bold bg-slate-50 dark:bg-slate-900/50">
                    <td className="px-4 py-3">Tổng cộng</td>
                    <td className="px-4 py-3 text-right text-blue-600 dark:text-blue-400">{formatVND(result.insurance.total)}</td>
                    <td className="px-4 py-3 text-right">{formatVND(result.employerInsurance.total)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Tax Brackets Table */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto">
              <h3 className="text-lg font-semibold mb-4">Bóc tách Thuế TNCN từng bậc</h3>
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/50 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-3">Bậc</th>
                    <th className="px-4 py-3">Thuế suất</th>
                    <th className="px-4 py-3 text-right">Thu nhập chịu thuế</th>
                    <th className="px-4 py-3 text-right">Số thuế</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {result.taxBrackets.map((bracket) => (
                    <tr 
                      key={bracket.bracket} 
                      className={`${bracket.taxAmount > 0 ? 'bg-red-50/50 dark:bg-red-900/10 font-medium' : 'text-slate-500 dark:text-slate-400'} hover:bg-slate-50 dark:hover:bg-slate-800/50`}
                    >
                      <td className="px-4 py-3">Bậc {bracket.bracket}</td>
                      <td className="px-4 py-3">{(bracket.rate * 100).toFixed(0)}%</td>
                      <td className="px-4 py-3 text-right">{formatVND(bracket.taxableInBracket)}</td>
                      <td className="px-4 py-3 text-right text-red-600 dark:text-red-400">
                        {formatVND(bracket.taxAmount)}
                      </td>
                    </tr>
                  ))}
                  <tr className="font-bold bg-slate-50 dark:bg-slate-900/50">
                    <td className="px-4 py-3" colSpan={3}>Tổng thuế TNCN</td>
                    <td className="px-4 py-3 text-right text-red-600 dark:text-red-400">{formatVND(result.taxAmount)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Cloud Sync Action Banner */}
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-slate-800 p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CloudUpload className="text-emerald-600" size={20} />
                Lưu trữ & Đồng bộ 2 chiều qua Supabase Realtime
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                Lưu lại bảng tính này lên Cloud để theo dõi trên điện thoại hoặc các thiết bị khác tức thì.
              </p>
              {saveError && (
                <p className="text-xs text-red-600 dark:text-red-400 mt-1 flex items-center gap-1">
                  <AlertCircle size={12} /> {saveError}
                </p>
              )}
            </div>

            <button
              onClick={handleSaveToSupabase}
              disabled={isSaving || saveSuccess}
              className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-all shadow-sm flex items-center gap-2 shrink-0 ${
                saveSuccess
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {saveSuccess ? (
                <>
                  <Check size={16} /> Đã đồng bộ lên Supabase!
                </>
              ) : isSaving ? (
                "Đang lưu..."
              ) : (
                <>
                  <CloudUpload size={16} /> Lưu kết quả này lên Cloud
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Realtime History Section */}
      <div className="max-w-6xl mx-auto pt-6">
        <RealtimeSalaryHistory />
      </div>
    </div>
  );
}
