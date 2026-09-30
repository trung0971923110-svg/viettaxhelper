"use client";

import { useState } from "react";
import CurrencyInput from "@/components/shared/currency-input";
import { calculateAdvanceLimit } from "@/lib/ewa/advance-limit";
import { formatVND } from "@/lib/utils/currency-formatter";
import { WarningCircle as AlertCircle, CheckCircle, Warning as AlertTriangle, Clock, IconContext } from "@phosphor-icons/react";
import { EWAResult } from "@/types/ewa";
import TermHelp from "@/components/shared/term-help";

export default function EWAPage() {
  const [monthlySalary, setMonthlySalary] = useState(0);
  const [totalWorkdays, setTotalWorkdays] = useState(22);
  const [workdaysWorked, setWorkdaysWorked] = useState(0);
  const [previousAdvances, setPreviousAdvances] = useState(0);
  const [result, setResult] = useState<EWAResult | null>(null);

  const handleCalculate = () => {
    if (monthlySalary <= 0 || totalWorkdays <= 0) return;
    const today = new Date().toISOString().split("T")[0];
    const res = calculateAdvanceLimit({
      monthlySalary,
      payPeriodStart: today,
      payPeriodEnd: today,
      currentDate: today,
      workdaysWorked,
      totalWorkdaysInPeriod: totalWorkdays,
      previousAdvances,
      maxAdvancePercent: 0.7,
    });
    setResult(res);
  };

  // Tính tỷ lệ đã tạm ứng thực tế so với lương tích lũy theo ngày công
  const advanceUsedRatio = result && result.earnedWage > 0
    ? previousAdvances / result.earnedWage
    : 0;

  return (
    <div className="flex flex-col gap-8 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center justify-center gap-1.5 flex-wrap">
          <span>Tạm ứng Lương an toàn (EWA)</span>
          <TermHelp term="EWA" size="md" />
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
          Earned Wage Access – Hỗ trợ tính hạn mức tạm ứng an toàn, tránh bẫy tài chính và thâm hụt lương cuối tháng
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 sm:p-8">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 border-b border-slate-100 dark:border-slate-700 pb-3">
            Thông tin ngày công & Lương
          </h2>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center">
                <span>Lương tháng dự kiến (Gross)</span>
                <TermHelp term="GROSS" size="sm" />
              </label>
              <CurrencyInput 
                value={monthlySalary} 
                onChange={setMonthlySalary} 
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tổng ngày công tháng
                </label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={totalWorkdays}
                  onChange={(e) => setTotalWorkdays(Number(e.target.value) || 22)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 focus:outline-none transition-all font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Số ngày công đã làm
                </label>
                <input
                  type="number"
                  min="0"
                  max={totalWorkdays}
                  value={workdaysWorked}
                  onChange={(e) => setWorkdaysWorked(Number(e.target.value) || 0)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 focus:outline-none transition-all font-mono tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Số tiền đã tạm ứng trong kỳ (nếu có)
              </label>
              <CurrencyInput 
                value={previousAdvances} 
                onChange={setPreviousAdvances} 
              />
            </div>
            <button
              onClick={handleCalculate}
              disabled={monthlySalary <= 0 || totalWorkdays <= 0}
              className="w-full bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 text-white font-bold rounded-2xl px-4 py-3.5 transition-all mt-4 shadow-sm cursor-pointer"
            >
              Kiểm tra hạn mức an toàn
            </button>
          </div>
        </div>

        {result ? (
          <div className="flex flex-col gap-6 animate-in fade-in duration-500">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 sm:p-8">
              <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 border-b border-slate-100 dark:border-slate-700 pb-3">
                Hạn mức Tạm ứng an toàn
              </h2>
              
              <div className="flex flex-col gap-3 mb-6">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Lương đã tích lũy theo ngày công:</span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(result.earnedWage)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">Trần tạm ứng tối đa (70%):</span>
                  <span className="font-bold font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(result.maxAdvanceLimit)}</span>
                </div>
                <div className="flex justify-between items-center py-2 px-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                  <span className="text-emerald-800 dark:text-emerald-300 font-semibold text-sm">Hạn mức có thể tạm ứng thêm:</span>
                  <span className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{formatVND(result.availableAdvance)}</span>
                </div>
              </div>
              
              <div className="mb-6">
                <div className="flex justify-between items-end mb-1.5">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Điểm an toàn dòng tiền</span>
                  <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">{result.safetyScore.toFixed(0)} / 100</span>
                </div>
                <div className="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-3 mb-2.5 overflow-hidden">
                  <div 
                    className={`h-3 rounded-full transition-all ${
                      result.safetyScore >= 50
                        ? "bg-emerald-500"
                        : result.safetyScore >= 20
                        ? "bg-amber-500"
                        : "bg-red-500"
                    }`}
                    style={{ width: `${Math.min(Math.max(result.safetyScore, 5), 100)}%` }}
                  ></div>
                </div>
                <div className="text-xs flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  {result.safetyScore >= 50 ? (
                    <>
                      <CheckCircle size={15} className="text-emerald-500 shrink-0" />
                      <span>An toàn: Tạm ứng nằm trong ngưỡng an toàn ({Math.round(advanceUsedRatio * 100)}% lương công nhật), dòng tiền lành mạnh.</span>
                    </>
                  ) : result.safetyScore >= 20 ? (
                    <>
                      <AlertTriangle size={15} className="text-amber-500 shrink-0" />
                      <span>Cảnh báo: Đã ứng {Math.round(advanceUsedRatio * 100)}% lương công nhật, hãy cân nhắc chi tiêu đầu kỳ tới.</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={15} className="text-red-500 shrink-0" />
                      <span>Rủi ro cao: Đã ứng {Math.round(advanceUsedRatio * 100)}% lương công nhật, sắp chạm trần tạm ứng (70%).</span>
                    </>
                  )}
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-900/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-3 flex items-center">
                  <Clock size={16} className="mr-1.5 text-emerald-600 dark:text-emerald-400" />
                  Mô phỏng bảng lương bù trừ cuối tháng
                </h3>
                <div className="flex flex-col gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Lương thỏa thuận cả tháng</span>
                    <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(result.reconciliation.grossSalary)}</span>
                  </div>
                  <div className="flex justify-between text-blue-600 dark:text-blue-400">
                    <span>Ước tính Bảo hiểm bắt buộc</span>
                    <span className="font-mono tabular-nums">- {formatVND(result.reconciliation.insuranceDeduction)}</span>
                  </div>
                  <div className="flex justify-between text-red-500 dark:text-red-400">
                    <span>Tổng tạm ứng (Đã ứng + Dự kiến mới)</span>
                    <span className="font-mono tabular-nums">- {formatVND(result.reconciliation.totalAdvances)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 font-bold text-base">
                    <span className="text-slate-900 dark:text-white">Dự kiến thực nhận ngày trả lương</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                      {formatVND(result.reconciliation.netAfterDeductions)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
            <Clock size={48} className="text-slate-300 dark:text-slate-600 mb-4" />
            <h3 className="text-xl font-medium text-slate-500 dark:text-slate-400">Nhập ngày công để tính hạn mức</h3>
            <p className="text-slate-400 mt-2 max-w-sm">Hệ thống sẽ tính toán mức tạm ứng an toàn theo tỷ lệ ngày công thực tế.</p>
          </div>
        )}
      </div>
    </div>
  );
}
