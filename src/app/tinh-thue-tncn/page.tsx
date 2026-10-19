"use client";

import { useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Calculator,
  ArrowsLeftRight,
  Printer,
  ShieldCheck,
  Info,
  CheckCircle,
  FileText,
  User,
  Users,
  Building,
  TrendUp,
  Receipt,
  DownloadSimple,
} from "@phosphor-icons/react";
import { Region } from "@/types/tien-luong";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import RegionSelector from "@/components/dung-chung/chon-vung-luong";
import {
  Share2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Utensils,
  Shirt,
  Phone,
  Car,
  Home,
  Award,
  Briefcase,
  Baby,
  Clock,
  RotateCcw,
} from "lucide-react";
import Decimal from "decimal.js";
import { calculateAllowances } from "@/lib/tinh-thue/tinh-phu-cap";

export default function TaxCalculatorGrossNetPage() {
  // Chế độ tính: "gross-to-net" (Gross ➔ Net) hoặc "net-to-gross" (Net ➔ Gross)
  const [direction, setDirection] = useState<"gross-to-net" | "net-to-gross">("gross-to-net");
  const [amount, setAmount] = useState<number>(30_000_000);
  const [dependents, setDependents] = useState<number>(1);
  const [isCopiedShare, setIsCopiedShare] = useState(false);
  const [showAllBrackets, setShowAllBrackets] = useState(false);
  const [region, setRegion] = useState<Region>("I");
  const [insuranceMode, setInsuranceMode] = useState<"actual" | "custom">("actual");
  const [customInsuranceSalary, setCustomInsuranceSalary] = useState<number>(TAX_RULES.BASE_SALARY);

  // Phụ cấp 3 nhóm theo Luật Thuế TNCN & BHXH Việt Nam (2026)
  const [allowances, setAllowances] = useState<Record<string, number>>({
    MEAL: 730_000,
    UNIFORM: 0,
    PHONE: 0,
    TRANSPORT: 0,
    HOUSING: 0,
    ATTENDANCE: 0,
    RESPONSIBILITY: 0,
    SENIORITY: 0,
    CHILD_CARE: 0,
  });

  // Làm thêm giờ OT (Nhóm 3)
  const [overtime, setOvertime] = useState<{
    normal: number;
    weekend: number;
    holiday: number;
  }>({
    normal: 0,
    weekend: 0,
    holiday: 0,
  });

  const [isAllowanceOpen, setIsAllowanceOpen] = useState(true);
  const [activeAllowanceTab, setActiveAllowanceTab] = useState<"group1" | "group2" | "group3">("group1");

  const handleUpdateAllowance = (code: string, value: number) => {
    setAllowances((prev) => ({
      ...prev,
      [code]: Math.max(0, value),
    }));
  };

  const handleResetAllowances = () => {
    setAllowances({
      MEAL: 730_000,
      UNIFORM: 0,
      PHONE: 0,
      TRANSPORT: 0,
      HOUSING: 0,
      ATTENDANCE: 0,
      RESPONSIBILITY: 0,
      SENIORITY: 0,
      CHILD_CARE: 0,
    });
    setOvertime({
      normal: 0,
      weekend: 0,
      holiday: 0,
    });
  };

  // Thực hiện tính toán bằng Decimal.js
  const result = useMemo(() => {
    const rawSalary = Math.max(0, amount || 0);
    const depCount = Math.max(0, dependents || 0);

    const computeGrossToNetCore = (baseGross: number) => {
      const baseGrossD = new Decimal(baseGross);
      const hourlyRateD = baseGrossD.dividedBy(26 * 8);

      // 1. Làm thêm giờ OT (Nhóm 3)
      const otNormalHD = new Decimal(Math.max(0, overtime.normal || 0));
      const otWeekendHD = new Decimal(Math.max(0, overtime.weekend || 0));
      const otHolidayHD = new Decimal(Math.max(0, overtime.holiday || 0));

      const otNormalAmtD = otNormalHD.times(hourlyRateD).times(1.5).round();
      const otWeekendAmtD = otWeekendHD.times(hourlyRateD).times(2.0).round();
      const otHolidayAmtD = otHolidayHD.times(hourlyRateD).times(3.0).round();
      const totalOTAmtD = otNormalAmtD.plus(otWeekendAmtD).plus(otHolidayAmtD);

      const otNormalTaxableD = otNormalHD.times(hourlyRateD).times(1.0).round();
      const otWeekendTaxableD = otWeekendHD.times(hourlyRateD).times(1.0).round();
      const otHolidayTaxableD = otHolidayHD.times(hourlyRateD).times(1.0).round();
      const otTaxableD = otNormalTaxableD.plus(otWeekendTaxableD).plus(otHolidayTaxableD);
      const otExemptD = totalOTAmtD.minus(otTaxableD);

      // 2. Tính phụ cấp bóc tách 3 nhóm
      const nonHousingTaxableEstimate =
        (allowances.ATTENDANCE || 0) +
        (allowances.RESPONSIBILITY || 0) +
        (allowances.SENIORITY || 0) +
        (allowances.CHILD_CARE || 0);
      const otherTaxableIncome = baseGrossD.plus(otTaxableD).plus(nonHousingTaxableEstimate).toNumber();

      const alwRes = calculateAllowances(allowances, otherTaxableIncome);
      const totalAllowancesD = new Decimal(alwRes.totalAmount);
      const exemptAllowancesD = new Decimal(alwRes.totalTaxExempt);
      const taxableAllowancesD = new Decimal(alwRes.totalTaxable);
      const insuranceAllowancesD = new Decimal(alwRes.totalInsuranceSubject);

      // 3. Tổng thu nhập Gross = Lương thỏa thuận + Phụ cấp + Tiền OT
      const totalGrossD = baseGrossD.plus(totalAllowancesD).plus(totalOTAmtD);

      // 4. Mức lương căn cứ đóng BHXH/BHYT/BHTN
      let insBaseD = baseGrossD.plus(insuranceAllowancesD);
      if (insuranceMode === "custom") {
        insBaseD = new Decimal(Math.max(0, customInsuranceSalary || 0));
      }

      const bhxhCapD = new Decimal(TAX_RULES.BASE_SALARY * 20); // 46.800.000 đ
      const bhtnCapD = new Decimal(TAX_RULES.REGIONAL_MIN_WAGE[region] * 20);

      const bhxhBaseD = Decimal.min(insBaseD, bhxhCapD);
      const bhtnBaseD = Decimal.min(insBaseD, bhtnCapD);

      // Bảo hiểm NLĐ (10.5%)
      const bhxhD = bhxhBaseD.times(0.08).round();
      const bhytD = bhxhBaseD.times(0.015).round();
      const bhtnD = bhtnBaseD.times(0.01).round();
      const employeeInsuranceD = bhxhD.plus(bhytD).plus(bhtnD);

      // Bảo hiểm DN (22%)
      const empBhxhD = bhxhBaseD.times(0.175).round();
      const empBhytD = bhxhBaseD.times(0.03).round();
      const empBhtnD = bhtnBaseD.times(0.01).round();
      const empBhtnldD = bhxhBaseD.times(0.005).round();
      const employerInsuranceD = empBhxhD.plus(empBhytD).plus(empBhtnD).plus(empBhtnldD);

      // 5. Thu nhập chịu thuế = Gross - (Phụ cấp miễn thuế + OT miễn thuế)
      const exemptIncomeD = exemptAllowancesD.plus(otExemptD);
      const taxableIncomeD = Decimal.max(0, totalGrossD.minus(exemptIncomeD));

      // 6. Giảm trừ gia cảnh
      const personalDeductionD = new Decimal(TAX_RULES.PERSONAL_DEDUCTION);
      const dependentDeductionD = new Decimal(TAX_RULES.DEPENDENT_DEDUCTION).times(depCount);
      const totalDeductionsD = personalDeductionD.plus(dependentDeductionD);

      // 7. Thu nhập tính thuế (TNTT)
      const assessableIncomeD = Decimal.max(0, taxableIncomeD.minus(employeeInsuranceD).minus(totalDeductionsD));

      // 8. Biểu thuế lũy tiến 7 bậc
      let totalTaxD = new Decimal(0);
      const brackets: { bracket: number; rate: number; taxableInBracket: number; taxAmount: number }[] = [];

      for (let i = 0; i < TAX_RULES.BRACKETS_7.length; i++) {
        const b = TAX_RULES.BRACKETS_7[i];
        const bMinD = new Decimal(b.min);
        const bMaxD = new Decimal(b.max);
        const rateD = new Decimal(b.rate);

        if (assessableIncomeD.greaterThan(bMinD)) {
          const taxableInBracketD = Decimal.min(assessableIncomeD, bMaxD).minus(bMinD);
          const taxAmountD = taxableInBracketD.times(rateD).round();

          brackets.push({
            bracket: b.bracket,
            rate: b.rate,
            taxableInBracket: taxableInBracketD.toNumber(),
            taxAmount: taxAmountD.toNumber(),
          });

          totalTaxD = totalTaxD.plus(taxAmountD);
        }
      }

      // 9. Lương Net thực nhận
      const netSalaryD = totalGrossD.minus(employeeInsuranceD).minus(totalTaxD);

      const effectiveTaxRate = totalGrossD.greaterThan(0)
        ? totalTaxD.dividedBy(totalGrossD).times(100).toDecimalPlaces(2).toNumber()
        : 0;

      return {
        baseSalary: baseGrossD.toNumber(),
        gross: totalGrossD.toNumber(),
        netSalary: netSalaryD.toNumber(),
        totalAllowances: totalAllowancesD.toNumber(),
        exemptAllowances: exemptAllowancesD.toNumber(),
        taxableAllowances: taxableAllowancesD.toNumber(),
        insuranceAllowances: insuranceAllowancesD.toNumber(),
        allowanceDetails: alwRes.items,
        otSummary: {
          normalHours: otNormalHD.toNumber(),
          weekendHours: otWeekendHD.toNumber(),
          holidayHours: otHolidayHD.toNumber(),
          totalHours: otNormalHD.plus(otWeekendHD).plus(otHolidayHD).toNumber(),
          totalAmount: totalOTAmtD.toNumber(),
          taxableAmount: otTaxableD.toNumber(),
          exemptAmount: otExemptD.toNumber(),
        },
        insurance: {
          bhxh: bhxhD.toNumber(),
          bhyt: bhytD.toNumber(),
          bhtn: bhtnD.toNumber(),
          total: employeeInsuranceD.toNumber(),
          baseSalaryForInsurance: bhxhBaseD.toNumber(),
        },
        employerInsurance: {
          bhxh: empBhxhD.toNumber(),
          bhyt: empBhytD.toNumber(),
          bhtn: empBhtnD.toNumber(),
          bhtnld: empBhtnldD.toNumber(),
          total: employerInsuranceD.toNumber(),
          baseSalaryForInsurance: bhxhBaseD.toNumber(),
        },
        personalDeduction: personalDeductionD.toNumber(),
        dependentDeduction: dependentDeductionD.toNumber(),
        totalDeduction: totalDeductionsD.toNumber(),
        taxableIncome: assessableIncomeD.toNumber(),
        totalTaxableIncome: taxableIncomeD.toNumber(),
        preTaxIncome: Decimal.max(0, totalGrossD.minus(employeeInsuranceD)).toNumber(),
        taxAmount: totalTaxD.toNumber(),
        taxBrackets: brackets,
        effectiveTaxRate,
      };
    };

    if (direction === "gross-to-net") {
      return computeGrossToNetCore(rawSalary);
    } else {
      // Net to Gross: Binary Search
      let low = 0;
      let high = Math.max(rawSalary * 3, 50_000_000);
      let mid = rawSalary;
      let iterations = 0;
      const maxIterations = 60;

      while (iterations < maxIterations) {
        mid = Math.round((low + high) / 2);
        const testRes = computeGrossToNetCore(mid);

        if (Math.abs(testRes.netSalary - rawSalary) <= 1) {
          return testRes;
        }

        if (testRes.netSalary < rawSalary) {
          low = mid;
        } else {
          high = mid;
        }
        iterations++;
      }

      return computeGrossToNetCore(mid);
    }
  }, [direction, amount, dependents, region, insuranceMode, customInsuranceSalary, allowances, overtime]);

  // Xử lý in / xuất PDF
  const handlePrint = () => {
    window.print();
  };

  // Xử lý chia sẻ kết quả tính toán (Copy tóm tắt vào clipboard)
  const handleShareResult = async () => {
    try {
      const summaryText = `VietTaxHelper - Phiếu tính Thuế TNCN (2026):
• Chiều tính: ${direction === "gross-to-net" ? "Gross ➔ Net" : "Net ➔ Gross"}
• Lương cơ bản: ${formatVND(result.baseSalary)}
• Phụ cấp & Hỗ trợ: ${formatVND(result.totalAllowances)} (Miễn thuế: ${formatVND(result.exemptAllowances)})
${result.otSummary.totalHours > 0 ? `• Làm thêm giờ OT: ${formatVND(result.otSummary.totalAmount)} (${result.otSummary.totalHours} giờ, Miễn thuế: ${formatVND(result.otSummary.exemptAmount)})\n` : ""}• Lương Gross: ${formatVND(result.gross)}
• Lương Net thực nhận: ${formatVND(result.netSalary)}
• Thuế TNCN: ${formatVND(result.taxAmount)} (Thuế suất thực tế: ${result.effectiveTaxRate}%)
• BHXH/BHYT/BHTN (10.5%): ${formatVND(result.insurance.total)}
• Số NPT: ${dependents} người (Vùng ${region})
Xem chi tiết tại: ${typeof window !== "undefined" ? window.location.href : ""}`;
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(summaryText);
        setIsCopiedShare(true);
        setTimeout(() => setIsCopiedShare(false), 2500);
      }
    } catch (err) {
      console.error("Failed to copy share result", err);
    }
  };

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2100px] 4xl:max-w-[2400px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col">
      {/* 1. Header Trang & Thẻ Điều Hướng */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200/80 dark:border-emerald-800/80 mb-2">
            <Calculator size={14} weight="bold" />
            <span>Công cụ tính thuế TNCN chuẩn Luật 2026 (Decimal.js)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Máy tính Thuế TNCN (Gross ⇄ Net & Lũy tiến)
          </h1>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Quy đổi hai chiều chuẩn xác từng đồng theo Biểu thuế lũy tiến 7 bậc, Nghị quyết 954 và Nghị định 73/74/2024. Phục vụ nhân viên kiểm tra phiếu lương và HR đàm phán tuyển dụng.
          </p>
        </div>

        {/* Nút Hành động cấp trang: Chia sẻ kết quả & In / Xuất PDF */}
        <div className="flex items-center gap-2.5 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleShareResult}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-95"
            title="Sao chép kết quả tính thuế & lương vào clipboard để chia sẻ"
          >
            {isCopiedShare ? (
              <>
                <CheckCircle size={16} weight="fill" className="text-emerald-500" />
                <span className="text-emerald-600 dark:text-emerald-400">Đã sao chép!</span>
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>Chia sẻ kết quả</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs md:text-sm font-bold transition-all shadow-md cursor-pointer active:scale-95"
          >
            <Printer size={16} weight="bold" />
            <span>In / Xuất PDF Phiếu tính</span>
          </button>
        </div>
      </div>

      {/* 2. KHUNG NỘI DUNG CHÍNH (GRID 12 CỘT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 2xl:gap-8 items-start flex-1">
        {/* CỘT TRÁI: FORM NHẬP LIỆU THÔNG SỐ (5 CỘT) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 print:hidden">
          {/* Tabs chuyển đổi Gross ➔ Net / Net ➔ Gross */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setDirection("gross-to-net")}
              className={`py-2 text-xs md:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                direction === "gross-to-net"
                  ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Gross ➔ Net (Từ Gross)
            </button>
            <button
              type="button"
              onClick={() => setDirection("net-to-gross")}
              className={`py-2 text-xs md:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                direction === "net-to-gross"
                  ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-400 shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Net ➔ Gross (Từ Net)
            </button>
          </div>

          {/* Trường 1: Thu nhập đầu vào */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
              {direction === "gross-to-net" ? "Lương Gross thỏa thuận (VNĐ):" : "Lương Net mong muốn nhận (VNĐ):"}
            </label>
            <div className="relative">
              <input
                type="text"
                inputMode="numeric"
                value={amount > 0 ? new Intl.NumberFormat("vi-VN").format(amount) : ""}
                onChange={(e) => {
                  const rawDigits = e.target.value.replace(/\D/g, "");
                  setAmount(rawDigits ? parseInt(rawDigits, 10) : 0);
                }}
                placeholder="Ví dụ: 30.000.000"
                className="w-full h-11 px-3.5 pr-12 text-base font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all shadow-2xs"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                đ
              </span>
            </div>
            {/* Quick buttons */}
            <div className="flex flex-wrap gap-1.5 mt-2">
              {[15_000_000, 25_000_000, 35_000_000, 50_000_000, 80_000_000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setAmount(val)}
                  className="px-2 py-1 rounded-md text-[11px] font-mono bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {val / 1_000_000}Tr
                </button>
              ))}
            </div>
          </div>

          {/* Trường 2: Số người phụ thuộc & Vùng lương */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Số người phụ thuộc (NPT):
              </label>
              <div className="flex items-center">
                <input
                  type="number"
                  min="0"
                  max="10"
                  value={dependents}
                  onChange={(e) => setDependents(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full h-10 px-3 text-center text-sm font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 shadow-2xs"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1">Giảm 4.4Tr/người/tháng</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Vùng lương (Trần BHTN):
              </label>
              <RegionSelector value={region} onChange={setRegion} />
              <p className="text-[10px] text-slate-400 mt-1">Trần: {formatVND(TAX_RULES.REGIONAL_MIN_WAGE[region] * 20)}</p>
            </div>
          </div>

          {/* Trường 3: Mức đóng bảo hiểm */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Mức đóng Bảo hiểm bắt buộc:
            </label>
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="insMode"
                  checked={insuranceMode === "actual"}
                  onChange={() => setInsuranceMode("actual")}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                <span>Đóng theo lương thực tế (tối đa bằng mức trần 46.8Tr)</span>
              </label>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="radio"
                  name="insMode"
                  checked={insuranceMode === "custom"}
                  onChange={() => setInsuranceMode("custom")}
                  className="text-emerald-600 focus:ring-emerald-500"
                />
                <span>Đóng theo mức lương quy định / thỏa thuận khác</span>
              </label>
            </div>

            {insuranceMode === "custom" && (
              <div className="mt-2.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={customInsuranceSalary > 0 ? new Intl.NumberFormat("vi-VN").format(customInsuranceSalary) : ""}
                  onChange={(e) => {
                    const rawDigits = e.target.value.replace(/\D/g, "");
                    setCustomInsuranceSalary(rawDigits ? parseInt(rawDigits, 10) : 0);
                  }}
                  placeholder="Nhập mức lương đóng BH (Ví dụ: 5.000.000)..."
                  className="w-full h-9 px-3 text-xs font-mono font-bold rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            )}
          </div>

          {/* Trường 4: Cụm Cấu hình Phụ cấp & Làm thêm giờ (3 Nhóm theo Luật 2026) */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/60 overflow-hidden shadow-2xs">
              {/* Header Accordion */}
              <div
                onClick={() => setIsAllowanceOpen(!isAllowanceOpen)}
                className="p-3 flex items-center justify-between cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition-colors select-none"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Phụ cấp &amp; Làm thêm giờ (3 Nhóm)
                      </span>
                      {(result.totalAllowances > 0 || result.otSummary.totalAmount > 0) && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          +{formatVND(result.totalAllowances + result.otSummary.totalAmount)}
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      Bóc tách Miễn thuế, Chịu thuế &amp; Lương đóng BHXH theo Luật
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0 ml-2">
                  {(result.totalAllowances > 0 || result.otSummary.totalAmount > 0) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleResetAllowances();
                      }}
                      title="Đặt lại phụ cấp mặc định"
                      className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                  <span className="text-slate-400">
                    {isAllowanceOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </span>
                </div>
              </div>

              {/* Nội dung khi mở rộng */}
              {isAllowanceOpen && (
                <div className="p-3 pt-0 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
                  {/* 3 Sub-tabs */}
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/60 dark:bg-slate-800/80 rounded-lg text-[11px] font-semibold mt-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveAllowanceTab("group1")}
                      className={`py-1.5 px-1 rounded-md transition-all text-center truncate cursor-pointer ${
                        activeAllowanceTab === "group1"
                          ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      1. Miễn thuế ({[allowances.MEAL, allowances.UNIFORM, allowances.PHONE, allowances.TRANSPORT, allowances.HOUSING].filter((v) => v > 0).length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAllowanceTab("group2")}
                      className={`py-1.5 px-1 rounded-md transition-all text-center truncate cursor-pointer ${
                        activeAllowanceTab === "group2"
                          ? "bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-2xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      2. Chịu thuế ({[allowances.ATTENDANCE, allowances.RESPONSIBILITY, allowances.SENIORITY, allowances.CHILD_CARE].filter((v) => v > 0).length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveAllowanceTab("group3")}
                      className={`py-1.5 px-1 rounded-md transition-all text-center truncate cursor-pointer ${
                        activeAllowanceTab === "group3"
                          ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs font-bold"
                          : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      3. Làm thêm ({overtime.normal + overtime.weekend + overtime.holiday}h)
                    </button>
                  </div>

                  {/* Tab 1: Nhóm 1 - Miễn thuế TNCN */}
                  {activeAllowanceTab === "group1" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="p-2 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/40 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-1.5">
                        <Info size={14} className="shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          Các khoản phụ cấp này <strong>không phải đóng BHXH</strong> và được <strong>miễn thuế TNCN</strong> theo định mức quy định.
                        </span>
                      </div>

                      {/* 1.1 Tiền ăn trưa */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Utensils size={13} className="text-emerald-600" />
                            Ăn trưa / giữa ca (MEAL)
                          </span>
                          <span className="text-[10px] text-slate-400">Trần miễn: 730k/tháng</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.MEAL > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.MEAL) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("MEAL", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("MEAL", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("MEAL", 730_000)}
                            className="px-2 py-1 text-[10px] font-mono font-bold rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-emerald-800 dark:text-emerald-300 cursor-pointer"
                          >
                            730k
                          </button>
                        </div>
                        {allowances.MEAL > 730_000 && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                            ⚠️ Vượt trần: +{formatVND(allowances.MEAL - 730_000)} sẽ tính vào thu nhập chịu thuế
                          </p>
                        )}
                      </div>

                      {/* 1.2 Trang phục */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Shirt size={13} className="text-emerald-600" />
                            Trang phục (UNIFORM)
                          </span>
                          <span className="text-[10px] text-slate-400">Trần miễn: 5tr/năm (~416k/th)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.UNIFORM > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.UNIFORM) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("UNIFORM", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("UNIFORM", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("UNIFORM", 416_000)}
                            className="px-2 py-1 text-[10px] font-mono font-bold rounded bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 cursor-pointer"
                          >
                            416k
                          </button>
                        </div>
                        {allowances.UNIFORM > 416_667 && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                            ⚠️ Vượt trần: +{formatVND(allowances.UNIFORM - 416_667)} sẽ tính vào thu nhập chịu thuế
                          </p>
                        )}
                      </div>

                      {/* 1.3 Điện thoại */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Phone size={13} className="text-emerald-600" />
                            Điện thoại / Liên lạc (PHONE)
                          </span>
                          <span className="text-[10px] text-slate-400">Khoán chi miễn 100%</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.PHONE > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.PHONE) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("PHONE", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("PHONE", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("PHONE", 300_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            300k
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("PHONE", 500_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            500k
                          </button>
                        </div>
                      </div>

                      {/* 1.4 Xăng xe / Đi lại */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Car size={13} className="text-emerald-600" />
                            Xăng xe / Đi lại (TRANSPORT)
                          </span>
                          <span className="text-[10px] text-slate-400">Khoán công tác có chứng từ</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.TRANSPORT > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.TRANSPORT) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("TRANSPORT", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("TRANSPORT", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("TRANSPORT", 500_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            500k
                          </button>
                        </div>
                      </div>

                      {/* 1.5 Nhà ở */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Home size={13} className="text-emerald-600" />
                            Hỗ trợ Nhà ở / Thuê nhà (HOUSING)
                          </span>
                          <span className="text-[10px] text-slate-400">Tính thuế tối đa 15% TNCT khác</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.HOUSING > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.HOUSING) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("HOUSING", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("HOUSING", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("HOUSING", 3_000_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            3Tr
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tab 2: Nhóm 2 - Chịu thuế TNCN */}
                  {activeAllowanceTab === "group2" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="p-2 rounded-lg bg-purple-50/60 dark:bg-purple-950/30 border border-purple-200/60 dark:border-purple-900/40 text-[11px] text-purple-800 dark:text-purple-300 flex items-start gap-1.5">
                        <Info size={14} className="shrink-0 mt-0.5 text-purple-600 dark:text-purple-400" />
                        <span>
                          Các khoản này <strong>chịu thuế TNCN</strong>. Riêng Trách nhiệm và Thâm niên sẽ <strong>tính vào lương đóng BHXH</strong>.
                        </span>
                      </div>

                      {/* 2.1 Chuyên cần */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Award size={13} className="text-purple-600" />
                            Chuyên cần (ATTENDANCE)
                          </span>
                          <span className="text-[10px] text-slate-400">Chịu thuế • Không đóng BH</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.ATTENDANCE > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.ATTENDANCE) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("ATTENDANCE", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("ATTENDANCE", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("ATTENDANCE", 500_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            500k
                          </button>
                        </div>
                      </div>

                      {/* 2.2 Trách nhiệm / Chức vụ */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Briefcase size={13} className="text-amber-600" />
                            Trách nhiệm / Chức vụ (RESPONSIBILITY)
                          </span>
                          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                            CÓ đóng BHXH
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.RESPONSIBILITY > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.RESPONSIBILITY) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("RESPONSIBILITY", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("RESPONSIBILITY", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("RESPONSIBILITY", 1_000_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            1Tr
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("RESPONSIBILITY", 2_000_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            2Tr
                          </button>
                        </div>
                      </div>

                      {/* 2.3 Thâm niên / Kỹ năng */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Award size={13} className="text-amber-600" />
                            Thâm niên / Kỹ năng (SENIORITY)
                          </span>
                          <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.5 rounded">
                            CÓ đóng BHXH
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.SENIORITY > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.SENIORITY) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("SENIORITY", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-amber-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("SENIORITY", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("SENIORITY", 500_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            500k
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("SENIORITY", 1_000_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            1Tr
                          </button>
                        </div>
                      </div>

                      {/* 2.4 Nuôi con nhỏ / Giữ trẻ */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                            <Baby size={13} className="text-purple-600" />
                            Nuôi con nhỏ / Giữ trẻ (CHILD_CARE)
                          </span>
                          <span className="text-[10px] text-slate-400">Chịu thuế • Không đóng BH</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={allowances.CHILD_CARE > 0 ? new Intl.NumberFormat("vi-VN").format(allowances.CHILD_CARE) : ""}
                            onChange={(e) => {
                              const raw = e.target.value.replace(/\D/g, "");
                              handleUpdateAllowance("CHILD_CARE", raw ? parseInt(raw, 10) : 0);
                            }}
                            placeholder="0 đ"
                            className="flex-1 h-8 px-2.5 text-xs font-mono font-medium rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("CHILD_CARE", 0)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            0 đ
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateAllowance("CHILD_CARE", 500_000)}
                            className="px-2 py-1 text-[10px] font-mono rounded bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                          >
                            500k
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Tab 3: Nhóm 3 - Làm thêm giờ OT */}
                  {activeAllowanceTab === "group3" && (
                    <div className="space-y-2.5 pt-1">
                      <div className="p-2 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/40 text-[11px] text-blue-800 dark:text-blue-300 flex items-start gap-1.5">
                        <Clock size={14} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                        <span>
                          Căn cứ <strong>Điều 9 Thông tư 111/2013/TT-BTC</strong>: Phần tiền lương trả cao hơn do làm thêm giờ được <strong>MIỄN THUẾ TNCN</strong> (50% ngày thường, 100% cuối tuần, 200% ngày lễ).
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate" title="Ngày thường (150%)">
                            Ngày thường (150%)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={overtime.normal || ""}
                              onChange={(e) => setOvertime((prev) => ({ ...prev, normal: Math.max(0, parseFloat(e.target.value) || 0) }))}
                              placeholder="0"
                              className="w-full h-8 px-2 pr-5 text-xs text-center font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">h</span>
                          </div>
                          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 block text-center">Miễn thuế 50%</span>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate" title="Cuối tuần (200%)">
                            Cuối tuần (200%)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={overtime.weekend || ""}
                              onChange={(e) => setOvertime((prev) => ({ ...prev, weekend: Math.max(0, parseFloat(e.target.value) || 0) }))}
                              placeholder="0"
                              className="w-full h-8 px-2 pr-5 text-xs text-center font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">h</span>
                          </div>
                          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 block text-center">Miễn thuế 100%</span>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate" title="Lễ, Tết (300%)">
                            Lễ, Tết (300%)
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={overtime.holiday || ""}
                              onChange={(e) => setOvertime((prev) => ({ ...prev, holiday: Math.max(0, parseFloat(e.target.value) || 0) }))}
                              placeholder="0"
                              className="w-full h-8 px-2 pr-5 text-xs text-center font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">h</span>
                          </div>
                          <span className="text-[9px] text-emerald-600 dark:text-emerald-400 block text-center">Miễn thuế 200%</span>
                        </div>
                      </div>

                      {result.otSummary.totalAmount > 0 && (
                        <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] flex items-center justify-between font-mono">
                          <span className="text-slate-600 dark:text-slate-300">Tiền OT: {formatVND(result.otSummary.totalAmount)}</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold">Miễn thuế: +{formatVND(result.otSummary.exemptAmount)}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Thẻ nhắc pháp lý quy tắc tập trung */}
          <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-900/60 text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
            <Info size={16} weight="duotone" className="shrink-0 mt-0.5 text-blue-600" />
            <div className="text-[11px] leading-relaxed">
              <strong>Định mức áp dụng:</strong> Giảm trừ bản thân {formatVND(TAX_RULES.PERSONAL_DEDUCTION)}/tháng. Giảm trừ người phụ thuộc {formatVND(TAX_RULES.DEPENDENT_DEDUCTION)}/tháng. Trần BHXH/BHYT {formatVND(TAX_RULES.MAX_INSURANCE_BASE)}.
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: KẾT QUẢ BREAKDOWN TỪNG BẬC THUẾ & PHIẾU TÍNH (7 CỘT) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Phiếu kết quả tổng quan (Card Summary) */}
          <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white rounded-2xl shadow-xl border border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-bold tracking-wider uppercase text-emerald-400 block mb-1">
                  {direction === "gross-to-net" ? "Kết quả quy đổi Gross ➔ Net" : "Kết quả quy đổi Net ➔ Gross"}
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    Lương Thực Nhận (NET): {formatVND(result.netSalary)}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-xs">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    <span>Thuế suất thực tế:</span>
                    <strong className="font-mono text-white text-sm">{result.effectiveTaxRate}%</strong>
                  </span>
                </div>
              </div>
              <div className="text-left sm:text-right flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-center border-t sm:border-t-0 pt-2 sm:pt-0 border-slate-800">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Lương Gross</span>
                <span className="text-lg font-mono font-bold text-slate-100">{formatVND(result.gross)}</span>
                {(result.totalAllowances > 0 || result.otSummary.totalAmount > 0) && (
                  <span className="text-[10px] text-slate-400 block font-mono">
                    (CB: {formatVND(result.baseSalary)}{result.totalAllowances > 0 ? ` + PC: ${formatVND(result.totalAllowances)}` : ""}{result.otSummary.totalAmount > 0 ? ` + OT: ${formatVND(result.otSummary.totalAmount)}` : ""})
                  </span>
                )}
              </div>
            </div>

            {/* 4 Chỉ số cốt lõi */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Bảo hiểm NLĐ (10.5%)</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-amber-400 mt-0.5 block">
                  {formatDeductionVND(result.insurance.total)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Thuế TNCN</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-rose-400 mt-0.5 block">
                  {formatDeductionVND(result.taxAmount)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Giảm trừ gia cảnh</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-emerald-400 mt-0.5 block">
                  {formatVND(result.totalDeduction)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Doanh nghiệp trả</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-blue-400 mt-0.5 block">
                  {formatVND(result.gross + result.employerInsurance.total)}
                </span>
              </div>
            </div>
          </div>

          {/* BẢNG DIỄN GIẢI CHI TIẾT CÁC KHOẢN (PAYSLIP BREAKDOWN) */}
          <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt size={16} weight="duotone" className="text-emerald-600" />
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                  Chi tiết Khấu trừ & Nghĩa vụ Thuế
                </h4>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/60">
                Thuế suất thực tế: <strong className="font-mono">{result.effectiveTaxRate}%</strong>
              </span>
            </div>

            <div className="p-4 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {/* 1. Lương cơ bản theo thỏa thuận */}
              <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white">
                <span>1. Lương cơ bản theo thỏa thuận</span>
                <span className="font-mono text-sm">{formatVND(result.baseSalary)}</span>
              </div>

              {/* 2. Phụ cấp & Hỗ trợ (3 Nhóm theo Luật) */}
              {result.totalAllowances > 0 && (
                <div className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                    <span>2. Phụ cấp &amp; Hỗ trợ (3 Nhóm theo Luật)</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">+{formatVND(result.totalAllowances)}</span>
                  </div>
                  <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                    {result.exemptAllowances > 0 && (
                      <div className="flex justify-between items-center">
                        <span>• Nhóm 1 (Được miễn thuế TNCN):</span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-medium">+{formatVND(result.exemptAllowances)}</span>
                      </div>
                    )}
                    {result.taxableAllowances > 0 && (
                      <div className="flex justify-between items-center">
                        <span>• Nhóm 2 (Chịu thuế TNCN):</span>
                        <span className="font-mono text-purple-600 dark:text-purple-400 font-medium">+{formatVND(result.taxableAllowances)}</span>
                      </div>
                    )}
                    {result.insuranceAllowances > 0 && (
                      <div className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                        ↳ Gồm {formatVND(result.insuranceAllowances)} (Trách nhiệm/Thâm niên) tính vào lương đóng BHXH
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Tiền làm thêm giờ OT (Nhóm 3) */}
              {result.otSummary.totalAmount > 0 && (
                <div className="py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                    <span>3. Tiền làm thêm giờ (OT - {result.otSummary.totalHours}h)</span>
                    <span className="font-mono text-blue-600 dark:text-blue-400 font-bold">+{formatVND(result.otSummary.totalAmount)}</span>
                  </div>
                  <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                    <div className="flex justify-between items-center">
                      <span>• Phần trả bằng giờ bình thường (chịu thuế):</span>
                      <span className="font-mono">{formatVND(result.otSummary.taxableAmount)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>• Phần trả cao hơn quy định (MIỄN THUẾ TT 111):</span>
                      <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">+{formatVND(result.otSummary.exemptAmount)}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. Tổng thu nhập Gross */}
              <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 px-2 rounded-lg my-1">
                <span>4. Tổng thu nhập Gross</span>
                <span className="font-mono text-sm">{formatVND(result.gross)}</span>
              </div>

              {/* 5. Bảo hiểm bắt buộc phần Người lao động (10.5%) */}
              <div className="py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-slate-700 dark:text-slate-300 font-semibold">
                  <span>5. Bảo hiểm bắt buộc phần Người lao động (10.5%)</span>
                  <span className="font-mono text-amber-600 dark:text-amber-400">{formatDeductionVND(result.insurance.total)}</span>
                </div>
                <div className="pl-4 space-y-1 text-slate-500 text-[11px]">
                  <div className="flex justify-between">
                    <span>• Lương căn cứ đóng BH:</span>
                    <span className="font-mono font-medium">{formatVND(result.insurance.baseSalaryForInsurance)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• BHXH (8.0%):</span>
                    <span className="font-mono">{formatVND(result.insurance.bhxh)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• BHYT (1.5%):</span>
                    <span className="font-mono">{formatVND(result.insurance.bhyt)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• BHTN (1.0%):</span>
                    <span className="font-mono">{formatVND(result.insurance.bhtn)}</span>
                  </div>
                </div>
              </div>

              {/* 6. Thu nhập trước thuế */}
              <div className="py-2 flex items-center justify-between font-semibold text-slate-800 dark:text-slate-200">
                <span>6. Thu nhập trước thuế (Gross - Bảo hiểm)</span>
                <span className="font-mono">{formatVND(result.preTaxIncome)}</span>
              </div>

              {/* 7. Giảm trừ gia cảnh */}
              <div className="py-2.5 space-y-1 text-slate-600 dark:text-slate-400">
                <div className="flex justify-between font-semibold text-slate-700 dark:text-slate-300">
                  <span>7. Giảm trừ gia cảnh</span>
                  <span className="font-mono text-emerald-600 dark:text-emerald-400">{formatDeductionVND(result.totalDeduction)}</span>
                </div>
                <div className="pl-4 space-y-1 text-[11px] text-slate-500">
                  <div className="flex justify-between">
                    <span>• Giảm trừ bản thân người nộp thuế:</span>
                    <span className="font-mono">{formatVND(result.personalDeduction)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• Giảm trừ người phụ thuộc ({dependents} người x 4.4Tr):</span>
                    <span className="font-mono">{formatVND(result.dependentDeduction)}</span>
                  </div>
                </div>
              </div>

              {/* 8. Thu nhập tính thuế (TNTT) */}
              <div className="py-2 flex items-center justify-between font-bold text-slate-900 dark:text-white bg-slate-50/70 dark:bg-slate-800/40 px-2 rounded-lg my-1">
                <span>8. Thu nhập tính thuế (TNTT)</span>
                <span className="font-mono text-purple-600 dark:text-purple-400 text-sm">
                  {formatVND(result.taxableIncome)}
                </span>
              </div>

              {/* 9. Thuế thu nhập cá nhân (TNCN) */}
              <div className="py-2.5 space-y-2.5">
                <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                  <span>9. Thuế thu nhập cá nhân (TNCN)</span>
                  <span className="font-mono text-rose-600 dark:text-rose-400 text-sm">
                    {formatDeductionVND(result.taxAmount)}
                  </span>
                </div>

                {/* 6.1. THƯỚC ĐO TIẾN TRÌNH BẬC THUẾ LŨY TIẾN (7 SEGMENTS FINTECH PROGRESS GAUGE) */}
                {(() => {
                  const activeBrackets = result.taxBrackets.filter((tb) => tb.taxableInBracket > 0);
                  const maxActiveBracket = activeBrackets.length > 0
                    ? Math.max(...activeBrackets.map((b) => b.bracket))
                    : 0;

                  return (
                    <div className="p-3 bg-purple-50/70 dark:bg-purple-950/30 rounded-xl border border-purple-200/80 dark:border-purple-900/60 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 font-bold text-purple-900 dark:text-purple-200">
                          <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                          <span>Tiến trình bậc thuế:</span>
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-600 text-white text-[11px] font-mono font-bold shadow-2xs">
                            {maxActiveBracket > 0
                              ? `Đang chạm Bậc ${maxActiveBracket} (Thuế suất biên ${Math.round(TAX_RULES.BRACKETS_7[maxActiveBracket - 1].rate * 100)}%)`
                              : "Miễn thuế TNCN (0%)"}
                          </span>
                        </div>
                        <span className="text-[11px] text-purple-700 dark:text-purple-300 font-medium hidden sm:inline">
                          Thuế suất thực tế: <strong className="font-mono font-bold">{result.effectiveTaxRate}%</strong>
                        </span>
                      </div>

                      {/* Thanh tiến trình 7 đoạn (7-Segment Track) */}
                      <div className="grid grid-cols-7 gap-1 h-2.5 rounded-full overflow-hidden bg-slate-200/80 dark:bg-slate-800 p-0.5">
                        {TAX_RULES.BRACKETS_7.map((b) => {
                          const inB = result.taxBrackets.find((tb) => tb.bracket === b.bracket);
                          const tAmt = inB ? inB.taxableInBracket : 0;
                          const span = b.max === Infinity ? 50_000_000 : (b.max - b.min);
                          const pct = Math.min(100, Math.round((tAmt / span) * 100));
                          const isFull = pct >= 100;

                          return (
                            <div
                              key={b.bracket}
                              className="h-full rounded-sm overflow-hidden bg-slate-100 dark:bg-slate-750 relative"
                              title={`Bậc ${b.bracket} (${Math.round(b.rate * 100)}%): ${pct}%`}
                            >
                              {pct > 0 && (
                                <div
                                  style={{ width: `${pct}%` }}
                                  className={`h-full transition-all duration-500 ${
                                    isFull
                                      ? "bg-purple-600 dark:bg-purple-500"
                                      : "bg-gradient-to-r from-purple-500 to-amber-500"
                                  }`}
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Chú thích 7 bậc */}
                      <div className="grid grid-cols-7 text-[10px] text-center font-mono text-slate-500 dark:text-slate-400">
                        {TAX_RULES.BRACKETS_7.map((b) => {
                          const isReached = b.bracket <= maxActiveBracket && maxActiveBracket > 0;
                          const isCurrent = b.bracket === maxActiveBracket;
                          return (
                            <div key={b.bracket} className="flex flex-col items-center">
                              <span className={`font-semibold ${isCurrent ? "text-purple-700 dark:text-purple-300 font-bold" : isReached ? "text-purple-600/80 dark:text-purple-400/80" : ""}`}>
                                B{b.bracket}
                              </span>
                              <span className={`text-[9px] ${isCurrent ? "text-purple-700 dark:text-purple-300 font-bold" : "text-slate-400"}`}>
                                {Math.round(b.rate * 100)}%
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}

                {/* 6.2. BẢNG CHI TIẾT TỪNG BẬC THUẾ (HIỂN THỊ THÔNG MINH, TRÁNH DÒNG 0 Đ KÉO DÀI) */}
                {(() => {
                  const activeBrackets = result.taxBrackets.filter((tb) => tb.taxableInBracket > 0);
                  const maxActiveBracket = activeBrackets.length > 0
                    ? Math.max(...activeBrackets.map((b) => b.bracket))
                    : 0;

                  return (
                    <div className="mt-2 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <table className="w-full text-left text-[11px] border-collapse bg-white dark:bg-slate-900">
                        <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            <th className="px-2.5 py-1.5">Bậc thuế</th>
                            <th className="px-2.5 py-1.5">Thu nhập tính thuế</th>
                            <th className="px-2.5 py-1.5 text-center">Thuế suất</th>
                            <th className="px-2.5 py-1.5 text-right">Tiền thuế</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {/* CÁC BẬC CÓ PHÁT SINH THUẾ (ACTIVE BRACKETS) */}
                          {TAX_RULES.BRACKETS_7.filter(
                            (b) => showAllBrackets || b.bracket <= Math.max(1, maxActiveBracket)
                          ).map((b) => {
                            const inBracket = result.taxBrackets.find((tb) => tb.bracket === b.bracket);
                            const taxableAmt = inBracket ? inBracket.taxableInBracket : 0;
                            const taxAmt = inBracket ? inBracket.taxAmount : 0;
                            const isActive = taxableAmt > 0;
                            const span = b.max === Infinity ? 50_000_000 : (b.max - b.min);
                            const pct = Math.min(100, Math.round((taxableAmt / span) * 100));

                            return (
                              <tr
                                key={b.bracket}
                                className={`transition-colors ${
                                  isActive
                                    ? "bg-purple-50/50 dark:bg-purple-950/20 font-medium text-slate-900 dark:text-slate-100"
                                    : "text-slate-400 dark:text-slate-500"
                                }`}
                              >
                                <td className="px-2.5 py-1.5">
                                  <div className="flex items-center gap-1.5">
                                    <span>Bậc {b.bracket} ({b.description})</span>
                                    {isActive && (
                                      <span className={`px-1.5 py-0.2 rounded text-[9px] font-mono font-bold ${
                                        pct >= 100
                                          ? "bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
                                          : "bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300"
                                      }`}>
                                        {pct >= 100 ? "Đầy 100%" : `Đạt ${pct}%`}
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="px-2.5 py-1.5 font-mono">
                                  {taxableAmt > 0 ? (
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                      {formatVND(taxableAmt)}
                                    </span>
                                  ) : (
                                    "0 đ"
                                  )}
                                </td>
                                <td className="px-2.5 py-1.5 text-center font-bold">
                                  {Math.round(b.rate * 100)}%
                                </td>
                                <td className="px-2.5 py-1.5 text-right font-mono font-bold">
                                  {taxAmt > 0 ? (
                                    <span className="text-rose-600 dark:text-rose-400">
                                      {formatVND(taxAmt)}
                                    </span>
                                  ) : (
                                    "0 đ"
                                  )}
                                </td>
                              </tr>
                            );
                          })}

                          {/* DÒNG TÓM TẮT THÔNG MINH CHO CÁC BẬC CHƯA PHÁT SINH (TRÁNH BẢNG KÉO DÀI THỤ ĐỘNG) */}
                          {!showAllBrackets && maxActiveBracket < 7 && (
                            <tr className="bg-slate-50/70 dark:bg-slate-850/50 text-slate-500 dark:text-slate-400">
                              <td colSpan={4} className="px-2.5 py-2">
                                <div className="flex items-center justify-between gap-2 text-[11px]">
                                  <div className="flex items-center gap-1.5">
                                    <span className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-600 shrink-0"></span>
                                    <span>
                                      {maxActiveBracket === 0 ? (
                                        "Toàn bộ 7 bậc thuế: Chưa phát sinh nghĩa vụ nộp thuế (0 đ)"
                                      ) : (
                                        <>
                                          <strong>Bậc {maxActiveBracket + 1} → Bậc 7 ({Math.round(TAX_RULES.BRACKETS_7[maxActiveBracket].rate * 100)}% – 35%):</strong> Chưa chạm ngưỡng (0 đ)
                                        </>
                                      )}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setShowAllBrackets(true)}
                                    className="inline-flex items-center gap-0.5 text-[10px] text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold underline underline-offset-2 shrink-0 cursor-pointer"
                                  >
                                    <span>Hiện {maxActiveBracket === 0 ? "7 bậc" : `${7 - maxActiveBracket} bậc còn lại`}</span>
                                    <ChevronDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}

                          {showAllBrackets && maxActiveBracket < 7 && (
                            <tr className="bg-slate-50/50 dark:bg-slate-850/30 text-slate-500">
                              <td colSpan={4} className="px-2.5 py-1 text-center">
                                <button
                                  type="button"
                                  onClick={() => setShowAllBrackets(false)}
                                  className="inline-flex items-center gap-0.5 text-[10px] text-purple-600 hover:text-purple-700 dark:text-purple-400 font-semibold underline underline-offset-2 cursor-pointer"
                                >
                                  <span>Thu gọn các bậc 0 đ</span>
                                  <ChevronUp className="w-3 h-3" />
                                </button>
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  );
                })()}
              </div>


              <div className="py-3 flex items-center justify-between font-black text-slate-900 dark:text-white bg-emerald-50/80 dark:bg-emerald-950/50 px-3 rounded-xl mt-2 border border-emerald-200 dark:border-emerald-800">
                <span className="text-sm">LƯƠNG THỰC NHẬN (NET)</span>
                <span className="font-mono text-lg text-emerald-700 dark:text-emerald-400">
                  {formatVND(result.netSalary)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
