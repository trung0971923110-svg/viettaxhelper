"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  ArrowsLeftRight as ArrowRightLeft,
  Buildings as Building2,
  User,
  CloudArrowUp as CloudUpload,
  Check,
  WarningCircle as AlertCircle,
} from "@phosphor-icons/react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import RealtimeSalaryHistory from "@/components/shared/realtime-salary-history";
import { Region, Period } from "@/types/salary";
import { calculateSalaryDecimal } from "@/lib/tax/tax-engine-decimal";
import { formatVND } from "@/lib/utils/currency-formatter";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import { useAuth } from "@/hooks/use-auth";
import { supabase, saveSalaryRecord } from "@/lib/supabaseClient";
import TermHelp from "@/components/shared/term-help";

export default function GrossNetPage() {
  const [income, setIncome] = useState<number>(0);
  const [isGrossToNet, setIsGrossToNet] = useState<boolean>(true);
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState<number>(0);
  const [period, setPeriod] = useState<Period>("H1_2026");

  // State lưu kết quả lên Supabase
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { user } = useAuth();

  // ĐỘNG CƠ TÍNH TOÁN 0MS (Realtime Instant Compute)
  const result = useMemo(() => {
    if (!income || income <= 0) return null;
    return calculateSalaryDecimal({
      amount: income,
      direction: isGrossToNet ? "gross-to-net" : "net-to-gross",
      region,
      dependents,
      period,
    });
  }, [income, isGrossToNet, region, dependents, period]);

  const handleCalculate = () => {
    // Không cần tính lại vì useMemo đã tính tức thì 0ms
  };

  const setPresetSalary = (amount: number) => {
    setIncome(amount);
  };

  // Lưu lịch sử tính lương lên Supabase Cloud
  const handleSaveToSupabase = async () => {
    if (!result) return;
    try {
      setIsSaving(true);
      setSaveError(null);

      const payload = {
        user_id: user?.id || null,
        gross_salary: result.gross,
        net_salary: result.netSalary,
        tax_amount: result.taxAmount,
        insurance_amount: result.insurance.total,
        region,
        dependents,
        period,
        calculation_direction: isGrossToNet ? ("gross-to-net" as const) : ("net-to-gross" as const),
        note: `Tính lương ${isGrossToNet ? "Gross → Net" : "Net → Gross"} (Vùng ${region})`,
      };

      const { data, error } = await saveSalaryRecord(payload);

      if (error) {
        setSaveError("Không thể lưu: " + ((error instanceof Error ? error.message : undefined) || "Lỗi không xác định"));
      } else {
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err: unknown) {
      setSaveError((err instanceof Error ? err.message : undefined) || "Lỗi lưu dữ liệu");
    } finally {
      setIsSaving(false);
    }
  };

  const chartData = useMemo(() => {
    if (!result) return [];
    return [
      { name: "Lương Net", value: result.netSalary, color: "#10b981" },
      { name: "Bảo hiểm", value: result.insurance.total, color: "#3b82f6" },
      { name: "Thuế TNCN", value: result.taxAmount, color: "#ef4444" },
    ].filter((item) => item.value > 0);
  }, [result]);

  return (
    <div className="space-y-10 py-6 max-w-6xl mx-auto">
      <div className="text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center justify-center flex-wrap gap-1">
          <span>Tính Lương Gross</span>
          <TermHelp term="GROSS" size="md" />
          <span>⇄ Net</span>
          <TermHelp term="NET" size="md" />
          <span>Chuẩn Xác 2026</span>
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
          Động cơ Decimal.js tính tức thì (0ms độ trễ) theo biểu thuế 7 bậc hiện hành & Dự thảo 2026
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
            <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-full">
              HOT
            </span>
          </Link>
        </div>
      </div>

      <div className="max-w-4xl mx-auto bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 md:p-8">
        {/* Toggle Tab */}
        <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-2xl mb-8 max-w-sm mx-auto">
          <button
            type="button"
            onClick={() => setIsGrossToNet(true)}
            className={`flex-1 py-2.5 text-sm rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer ${
              isGrossToNet
                ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <span>Gross → Net</span>
          </button>
          <button
            type="button"
            onClick={() => setIsGrossToNet(false)}
            className={`flex-1 py-2.5 text-sm rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer ${
              !isGrossToNet
                ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm font-bold"
                : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            <span>Net → Gross</span>
          </button>
        </div>

        {/* Input Form */}
        <div className="space-y-6 mb-8">
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                {isGrossToNet ? (
                  <span className="flex items-center">
                    Mức lương Gross (VNĐ) <TermHelp term="GROSS" size="sm" />
                  </span>
                ) : (
                  <span className="flex items-center">
                    Mức lương Net mong muốn (VNĐ) <TermHelp term="NET" size="sm" />
                  </span>
                )}
              </label>
              <CurrencyInput value={income} onChange={setIncome} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">Vùng lương</label>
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
                      ? "bg-emerald-600 text-white font-semibold shadow-sm"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {(amt / 1000000).toFixed(0)} Triệu
                </button>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center">
                <span>Số người phụ thuộc (NPT)</span>
                <TermHelp term="NPT" size="sm" />
              </label>
              <input
                type="number"
                min="0"
                max="10"
                value={dependents}
                onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 focus:outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Kỳ tính áp dụng
              </label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as Period)}
                className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 focus:outline-none cursor-pointer transition-all"
              >
                <option value="H1_2026" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  Quy định hiện hành (Giảm trừ 11tr, NPT 4.4tr, Biểu 7 bậc - Chuẩn thực tế)
                </option>
                <option value="H2_2026" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">
                  Dự thảo đề xuất mới 2026 (Giảm trừ 15.5tr, NPT 6.2tr, Biểu 5 bậc)
                </option>
              </select>
            </div>
          </div>
        </div>

        <button
          onClick={handleCalculate}
          disabled={income <= 0}
          className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-2xl px-6 py-3.5 text-base transition-all flex items-center justify-center shadow-sm"
        >
          <ArrowRightLeft className="mr-2" size={18} />
          {result ? "Đã tính toán tức thì (0ms)" : "Tính ngay"}
        </button>
      </div>

      {/* Results Section */}
      {result && (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center">
                <span>Lương Gross</span>
                <TermHelp term="GROSS" size="sm" />
              </p>
              <p className="text-xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">{formatVND(result.gross)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center">
                <span>Trừ Bảo hiểm (NLĐ)</span>
                <TermHelp term="BHXH" size="sm" />
              </p>
              <p className="text-xl font-bold text-blue-600 dark:text-blue-400 font-mono tabular-nums">-{formatVND(result.insurance.total)}</p>
            </div>
            <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 flex items-center">
                <span>Thuế TNCN</span>
                <TermHelp term="PIT" size="sm" />
              </p>
              <p className="text-xl font-bold text-red-600 dark:text-red-400 font-mono tabular-nums">-{formatVND(result.taxAmount)}</p>
            </div>
            <div className="bg-emerald-50 dark:bg-emerald-950/40 p-5 rounded-2xl shadow-sm border border-emerald-200 dark:border-emerald-800">
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold mb-1 flex items-center">
                <span>Lương Net thực nhận</span>
                <TermHelp term="NET" size="sm" />
              </p>
              <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">{formatVND(result.netSalary)}</p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Chart */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4 w-full">Cơ cấu thu nhập</h3>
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
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#1e293b",
                        borderColor: "#334155",
                        borderRadius: "0.75rem",
                        color: "#f8fafc",
                        boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.3)",
                      }}
                      formatter={(value: unknown) => [formatVND(Number(value) || 0), "Số tiền"]}
                    />
                    <Legend
                      formatter={(value) => (
                        <span className="text-slate-700 dark:text-slate-300 text-xs font-medium">
                          {value}
                        </span>
                      )}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Deductions */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">Chi tiết giảm trừ</h3>
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700/80">
                  <span className="text-slate-600 dark:text-slate-400 text-sm">Bản thân</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-sm font-mono tabular-nums">
                    {formatVND(result.personalDeduction)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700/80">
                  <span className="text-slate-600 dark:text-slate-400 text-sm">Người phụ thuộc ({dependents})</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-sm font-mono tabular-nums">
                    {formatVND(result.dependentDeduction)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100 dark:border-slate-700/80">
                  <span className="text-slate-600 dark:text-slate-400 text-sm">Bảo hiểm bắt buộc</span>
                  <span className="font-semibold text-slate-900 dark:text-white text-sm font-mono tabular-nums">
                    {formatVND(result.insurance.total)}
                  </span>
                </div>
                <div className="flex justify-between items-center py-2 text-base font-bold">
                  <span className="text-slate-800 dark:text-slate-200">Tổng giảm trừ gia cảnh</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">{formatVND(result.totalDeduction)}</span>
                </div>
                <div className="flex justify-between items-center py-2 text-base font-bold pt-4 border-t-2 border-slate-200 dark:border-slate-600">
                  <span className="text-slate-800 dark:text-slate-200">Thu nhập tính thuế</span>
                  <span className="text-slate-900 dark:text-white font-mono tabular-nums">{formatVND(result.taxableIncome)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Insurance Table */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Chi tiết Bảo hiểm bắt buộc</h3>
              <div className="overflow-x-auto mt-3">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/60 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-4 py-3">Loại</th>
                      <th className="px-4 py-3 text-right">NLĐ đóng</th>
                      <th className="px-4 py-3 text-right">Doanh nghiệp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 flex items-center">
                        <span>BHXH (8% | 17.5%)</span>
                        <TermHelp term="BHXH" size="sm" />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300 font-mono tabular-nums">{formatVND(result.insurance.bhxh)}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400 font-mono tabular-nums">{formatVND(result.employerInsurance.bhxh)}</td>
                    </tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 flex items-center">
                        <span>BHYT (1.5% | 3%)</span>
                        <TermHelp term="BHYT" size="sm" />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300 font-mono tabular-nums">{formatVND(result.insurance.bhyt)}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400 font-mono tabular-nums">{formatVND(result.employerInsurance.bhyt)}</td>
                    </tr>
                    <tr className="hover:bg-slate-50 dark:hover:bg-slate-700/30">
                      <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 flex items-center">
                        <span>BHTN (0.9% | 0.9%)</span>
                        <TermHelp term="BHTN" size="sm" />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300 font-mono tabular-nums">{formatVND(result.insurance.bhtn)}</td>
                      <td className="px-4 py-3 text-right text-slate-500 dark:text-slate-400 font-mono tabular-nums">{formatVND(result.employerInsurance.bhtn)}</td>
                    </tr>
                    <tr className="font-bold bg-slate-50 dark:bg-slate-900/60">
                      <td className="px-4 py-3 text-slate-900 dark:text-white">Tổng cộng</td>
                      <td className="px-4 py-3 text-right text-blue-600 dark:text-blue-400 font-mono tabular-nums">{formatVND(result.insurance.total)}</td>
                      <td className="px-4 py-3 text-right text-slate-700 dark:text-slate-300 font-mono tabular-nums">{formatVND(result.employerInsurance.total)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tax Brackets Table */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700">
              <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">Bóc tách Thuế TNCN từng bậc</h3>
              <div className="overflow-x-auto mt-3">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/60 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                    <tr>
                      <th className="px-4 py-3">Bậc</th>
                      <th className="px-4 py-3">Thuế suất</th>
                      <th className="px-4 py-3 text-right">Thu nhập tính thuế</th>
                      <th className="px-4 py-3 text-right">Số thuế</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {result.taxBrackets.map((bracket) => (
                      <tr 
                        key={bracket.bracket} 
                        className={`${
                          bracket.taxAmount > 0 
                            ? "bg-red-50/50 dark:bg-red-950/20 font-medium" 
                            : "text-slate-400 dark:text-slate-500"
                        } hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors`}
                      >
                        <td className="px-4 py-3 text-slate-800 dark:text-slate-200 font-medium">Bậc {bracket.bracket}</td>
                        <td className="px-4 py-3 font-mono font-semibold">{(bracket.rate * 100).toFixed(0)}%</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{formatVND(bracket.taxableInBracket)}</td>
                        <td className={`px-4 py-3 text-right font-mono tabular-nums ${bracket.taxAmount > 0 ? "text-red-600 dark:text-red-400 font-bold" : "text-slate-400 dark:text-slate-500"}`}>
                          {formatVND(bracket.taxAmount)}
                        </td>
                      </tr>
                    ))}
                    <tr className="font-bold bg-slate-50 dark:bg-slate-900/60">
                      <td className="px-4 py-3 text-slate-900 dark:text-white" colSpan={3}>Tổng thuế TNCN</td>
                      <td className="px-4 py-3 text-right text-red-600 dark:text-red-400 font-mono tabular-nums">{formatVND(result.taxAmount)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Cloud Sync Action Banner */}
          <div className="bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-slate-800/80 p-6 rounded-3xl border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <div>
              <h4 className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <CloudUpload className="text-emerald-600 dark:text-emerald-400" size={20} />
                Lưu trữ & Đồng bộ dữ liệu qua Supabase Cloud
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
              className={`px-5 py-2.5 rounded-2xl font-bold text-xs sm:text-sm transition-all shadow-sm flex items-center gap-2 shrink-0 ${
                saveSuccess
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-70 disabled:cursor-not-allowed"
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
