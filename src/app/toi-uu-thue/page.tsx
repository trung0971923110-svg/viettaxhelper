"use client";

import { useState } from "react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region } from "@/types/salary";
import { grossToNet } from "@/lib/tax/tax-engine";
import { getCurrentPeriod } from "@/lib/tax/constants";
import { formatVND } from "@/lib/utils/currency-formatter";
import { ShieldCheck, PlusCircle, Heart, ArrowRight } from "lucide-react";

export default function TaxOptimizationPage() {
  const [salary, setSalary] = useState(0);
  const [region, setRegion] = useState<Region>("I");
  const [currentDependents, setCurrentDependents] = useState(0);

  const [addDependents, setAddDependents] = useState(0);
  const [pensionContrib, setPensionContrib] = useState(0);
  const [charityContrib, setCharityContrib] = useState(0);
  const [result, setResult] = useState<any>(null);

  const handleOptimize = () => {
    if (salary <= 0) return;
    const period = getCurrentPeriod();

    // Current tax
    const baseResult = grossToNet({
      amount: salary,
      direction: "gross-to-net",
      region,
      dependents: currentDependents,
      period,
    });
    const currentTax = baseResult.taxAmount;

    // Optimized tax with added dependents
    const optResult = grossToNet({
      amount: salary,
      direction: "gross-to-net",
      region,
      dependents: currentDependents + addDependents,
      period,
    });
    let newTax = optResult.taxAmount;

    // Estimate marginal tax rate from the optimized result for pension/charity calc
    // Pension deduction: max 1M/month reduces taxable income
    const pensionDeductible = Math.min(pensionContrib, 1_000_000);
    // Charity: 100% deductible
    const charityDeductible = charityContrib;
    const extraDeduction = pensionDeductible + charityDeductible;

    // Recalculate: simulate by reducing taxable income further
    // taxableIncome after optimization = optResult.taxableIncome - extraDeduction
    if (extraDeduction > 0 && optResult.taxableIncome > 0) {
      const adjustedTaxable = Math.max(0, optResult.taxableIncome - extraDeduction);
      // Recalculate tax on adjusted taxable income using progressive brackets
      const { calculateProgressiveTax } = require("@/lib/tax/tax-brackets");
      const reTax = calculateProgressiveTax(adjustedTaxable);
      newTax = reTax.totalTax;
    }

    const savingsMonthly = currentTax - newTax;

    setResult({
      currentTax,
      newTax,
      savingsMonthly: Math.max(0, savingsMonthly),
      savingsAnnual: Math.max(0, savingsMonthly * 12),
    });
  };

  return (
    <div className="space-y-8 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Tối ưu Thuế hợp pháp</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2">Các phương án giảm trừ để tối đa hóa thu nhập thực nhận</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-semibold mb-4 border-b pb-2">Thông tin hiện tại</h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Lương Gross (VNĐ)</label>
                <CurrencyInput value={salary} onChange={setSalary} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Vùng lương</label>
                <RegionSelector value={region} onChange={setRegion} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">NPT hiện tại</label>
                <input
                  type="number"
                  min="0"
                  value={currentDependents}
                  onChange={(e) => setCurrentDependents(Number(e.target.value) || 0)}
                  className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-2xl shadow-sm border border-emerald-200 dark:border-emerald-800 p-6">
            <h2 className="text-lg font-semibold mb-4 text-emerald-800 dark:text-emerald-400 border-b border-emerald-200 dark:border-emerald-800/50 pb-2 flex items-center">
              <ShieldCheck className="mr-2" size={20} />
              Phương án tối ưu
            </h2>
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium mb-1 flex items-center">
                  <PlusCircle size={16} className="mr-1.5 text-emerald-600" /> Thêm NPT mới
                </label>
                <input
                  type="number"
                  min="0"
                  value={addDependents}
                  onChange={(e) => setAddDependents(Number(e.target.value) || 0)}
                  className="w-full border border-emerald-300 dark:border-emerald-700 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 bg-white dark:bg-slate-800"
                  placeholder="Ví dụ: 1 (Cha mẹ già)"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">BH Hưu trí tự nguyện (/tháng)</label>
                <CurrencyInput value={pensionContrib} onChange={setPensionContrib} placeholder="Tối đa 1.000.000đ" />
                <p className="text-xs text-slate-500 mt-1">Được trừ tối đa 1tr/tháng</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 flex items-center">
                  <Heart size={16} className="mr-1.5 text-emerald-600" /> Từ thiện hợp lệ (/tháng)
                </label>
                <CurrencyInput value={charityContrib} onChange={setCharityContrib} />
              </div>
              <button
                onClick={handleOptimize}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg px-4 py-3 transition-colors mt-2"
              >
                Mô phỏng tối ưu
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {result ? (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-white dark:bg-slate-800 p-6 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 text-center">
                  <p className="text-slate-500 font-medium mb-2">Thuế hiện tại (Tháng)</p>
                  <p className="text-3xl font-bold text-slate-700 dark:text-slate-300">{formatVND(result.currentTax)}</p>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-900/20 p-6 rounded-xl shadow-sm border border-emerald-200 dark:border-emerald-800 text-center relative overflow-hidden">
                  <div className="absolute top-0 right-0 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg">Mới</div>
                  <p className="text-emerald-700 dark:text-emerald-400 font-medium mb-2">Thuế sau tối ưu (Tháng)</p>
                  <p className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">{formatVND(result.newTax)}</p>
                </div>
              </div>

              <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-xl shadow-md p-6 text-white flex flex-col md:flex-row items-center justify-between">
                <div>
                  <h3 className="text-xl font-bold mb-1">Tiết kiệm được</h3>
                  <p className="text-emerald-100">Số tiền thuế không phải nộp thêm mỗi năm</p>
                </div>
                <div className="mt-4 md:mt-0 text-right">
                  <p className="text-4xl font-extrabold">{formatVND(result.savingsAnnual)}</p>
                  <p className="text-emerald-100">~ {formatVND(result.savingsMonthly)} / tháng</p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h3 className="text-lg font-semibold mb-4">Hướng dẫn thực hiện</h3>
                <div className="space-y-4">
                  {addDependents > 0 && (
                    <div className="flex gap-4 p-4 border border-slate-100 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                      <div className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold">1</div>
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white">Đăng ký {addDependents} Người phụ thuộc</h4>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Chuẩn bị hồ sơ: CCCD, Giấy khai sinh, Xác nhận thu nhập dưới 1tr/tháng.</p>
                        <a href="/huong-dan/dang-ky-npt" className="inline-flex items-center text-sm text-emerald-600 hover:underline mt-2">Xem chi tiết <ArrowRight size={14} className="ml-1" /></a>
                      </div>
                    </div>
                  )}
                  {pensionContrib > 0 && (
                    <div className="flex gap-4 p-4 border border-slate-100 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                      <div className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold">2</div>
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white">Hưu trí tự nguyện</h4>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Cung cấp biên lai đóng quỹ hưu trí tự nguyện cho kế toán.</p>
                      </div>
                    </div>
                  )}
                  {charityContrib > 0 && (
                    <div className="flex gap-4 p-4 border border-slate-100 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                      <div className="bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 w-10 h-10 rounded-full flex items-center justify-center shrink-0 font-bold">3</div>
                      <div>
                        <h4 className="font-semibold text-slate-900 dark:text-white">Từ thiện hợp lệ</h4>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Đóng góp cho quỹ nhân đạo, khuyến học được nhà nước cấp phép.</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
              <ShieldCheck size={48} className="text-slate-300 dark:text-slate-600 mb-4" />
              <h3 className="text-xl font-medium text-slate-500 dark:text-slate-400">Nhập thông tin để xem kết quả tối ưu</h3>
              <p className="text-slate-400 mt-2 max-w-sm">Tìm hiểu cách giảm thuế hợp pháp theo Luật Thuế TNCN 2025.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
