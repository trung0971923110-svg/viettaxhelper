"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  UsersThree as Users,
  CalendarCheck as CalendarCheck2,
  FileText,
  Sparkle as Sparkles,
  ArrowRight,
  TrendDown as TrendingDown,
  CurrencyDollar as DollarSign,
  ForkKnife as Utensils,
  TShirt as Shirt,
  PhoneCall,
  Clock,
  Heart,
  GraduationCap,
  DownloadSimple as Download,
  Copy,
  Check,
  WarningCircle as AlertCircle,
  Question as HelpCircle,
  CaretRight as ChevronRight,
  Buildings as Building,
  Scales as Scale,
  User,
  Gift,
  Warning as AlertTriangle,
} from "@phosphor-icons/react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region, Period } from "@/types/salary";
import { formatVND } from "@/lib/utils/currency-formatter";
import {
  calculateIncomeRestructure,
  optimizeFamilyTax,
  calculateAnnualEqualizer,
  OFFICIAL_TAX_TEMPLATES,
  IncomeRestructureInput,
  IncomeRestructureResult,
  FamilyOptimizerInput,
  FamilyOptimizerResult,
  AnnualEqualizerInput,
  AnnualEqualizerResult,
} from "@/lib/tax/optimization-engine";

export default function TaxOptimizationPage() {
  const [activeTab, setActiveTab] = useState<
    "restructure" | "family" | "equalizer" | "templates"
  >("restructure");

  // ============================================================================
  // STATE 1: TÁI CƠ CẤU THU NHẬP & PHÚC LỢI MIỄN THUẾ (Mặc định 0 để người dùng tự điền)
  // ============================================================================
  const [resInput, setResInput] = useState<IncomeRestructureInput>({
    baseSalary: 0,
    region: "I",
    dependents: 0,
    period: "H1_2026",
    lunchAllowance: 0,
    isCompanyMeal: false,
    uniformAllowance: 0,
    telephoneTravelAllowance: 0,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    voluntaryPension: 0,
    charityDonation: 0,
    studyAndResearchFund: 0,
  });

  const [resResult, setResResult] = useState<IncomeRestructureResult>(() =>
    calculateIncomeRestructure({
      baseSalary: 0,
      region: "I",
      dependents: 0,
      period: "H1_2026",
      lunchAllowance: 0,
      isCompanyMeal: false,
      uniformAllowance: 0,
      telephoneTravelAllowance: 0,
      otNormalHours: 0,
      otWeekendHours: 0,
      otHolidayHours: 0,
      voluntaryPension: 0,
      charityDonation: 0,
      studyAndResearchFund: 0,
    })
  );

  const handleCalculateRestructure = () => {
    const result = calculateIncomeRestructure(resInput);
    setResResult(result);
  };

  const handleLoadSampleRestructure = () => {
    const sample: IncomeRestructureInput = {
      baseSalary: 30000000,
      region: "I",
      dependents: 1,
      period: "H1_2026",
      lunchAllowance: 1200000,
      isCompanyMeal: false,
      uniformAllowance: 600000,
      telephoneTravelAllowance: 1500000,
      otNormalHours: 10,
      otWeekendHours: 5,
      otHolidayHours: 0,
      voluntaryPension: 1000000,
      charityDonation: 500000,
      studyAndResearchFund: 500000,
    };
    setResInput(sample);
    setResResult(calculateIncomeRestructure(sample));
  };

  // ============================================================================
  // STATE 2: TỐI ƯU THUẾ CHO GIA ĐÌNH / CẶP ĐÔI (Mặc định 0 để người dùng tự điền)
  // ============================================================================
  const [famInput, setFamInput] = useState<FamilyOptimizerInput>({
    husbandGross: 0,
    husbandRegion: "I",
    wifeGross: 0,
    wifeRegion: "I",
    totalDependents: 0,
    period: "H1_2026",
  });

  const [famResult, setFamResult] = useState<FamilyOptimizerResult>(() =>
    optimizeFamilyTax({
      husbandGross: 0,
      husbandRegion: "I",
      wifeGross: 0,
      wifeRegion: "I",
      totalDependents: 0,
      period: "H1_2026",
    })
  );

  const handleCalculateFamily = () => {
    const result = optimizeFamilyTax(famInput);
    setFamResult(result);
  };

  const handleLoadSampleFamily = () => {
    const sample: FamilyOptimizerInput = {
      husbandGross: 45000000,
      husbandRegion: "I",
      wifeGross: 25000000,
      wifeRegion: "I",
      totalDependents: 2,
      period: "H1_2026",
    };
    setFamInput(sample);
    setFamResult(optimizeFamilyTax(sample));
  };

  // ============================================================================
  // STATE 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (Mặc định 0 để người dùng tự điền)
  // ============================================================================
  const [eqInput, setEqInput] = useState<AnnualEqualizerInput>({
    baseMonthlySalary: 0,
    region: "I",
    dependents: 0,
    period: "H1_2026",
    thirteenthMonthBonus: 0,
    performanceBonus: 0,
    bonusMonth: 12,
  });

  const [eqResult, setEqResult] = useState<AnnualEqualizerResult>(() =>
    calculateAnnualEqualizer({
      baseMonthlySalary: 0,
      region: "I",
      dependents: 0,
      period: "H1_2026",
      thirteenthMonthBonus: 0,
      performanceBonus: 0,
      bonusMonth: 12,
    })
  );

  const handleCalculateEqualizer = () => {
    const result = calculateAnnualEqualizer(eqInput);
    setEqResult(result);
  };

  const handleLoadSampleEqualizer = () => {
    const sample: AnnualEqualizerInput = {
      baseMonthlySalary: 35000000,
      region: "I",
      dependents: 1,
      period: "H1_2026",
      thirteenthMonthBonus: 35000000,
      performanceBonus: 40000000,
      bonusMonth: 12,
    };
    setEqInput(sample);
    setEqResult(calculateAnnualEqualizer(sample));
  };

  // ============================================================================
  // STATE 4: BIỂU MẪU & SAO CHÉP
  // ============================================================================
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyText = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const handleDownloadDoc = (fileName: string, content: string) => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    URL.revokeObjectURL(url);
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* HEADER SECTION */}
      <div className="text-center max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold mb-3">
          <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
          <span>Hệ Thống Hoạch Định Thuế Chuyên Sâu 2026</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Chiến Lược Tối Ưu Thuế TNCN Hợp Pháp
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-2">
          Áp dụng triệt để các quy định miễn thuế, phân bổ người phụ thuộc thông minh, cân bằng thu nhập đột biến và tải mẫu biểu chuẩn của Tổng cục Thuế.
        </p>
      </div>

      {/* TABS ĐIỀU HƯỚNG 4 CÔNG CỤ */}
      <div className="flex p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 max-w-4xl mx-auto overflow-x-auto">
        <button
          onClick={() => setActiveTab("restructure")}
          className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "restructure"
              ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <ShieldCheck size={16} />
          <span>Thu Nhập Miễn Thuế</span>
        </button>

        <button
          onClick={() => setActiveTab("family")}
          className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "family"
              ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <Users size={16} />
          <span>Tối Ưu Cặp Đôi / Gia Đình</span>
        </button>

        <button
          onClick={() => setActiveTab("equalizer")}
          className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "equalizer"
              ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <CalendarCheck2 size={16} />
          <span>Dự Phóng Quyết Toán & Hoàn Thuế</span>
        </button>

        <button
          onClick={() => setActiveTab("templates")}
          className={`flex-1 min-w-[170px] py-2.5 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 ${
            activeTab === "templates"
              ? "bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <FileText size={16} />
          <span>Hồ Sơ & Mẫu Biểu</span>
        </button>
      </div>

      {/* ==================================================================== */}
      {/* TAB 1: HOẠCH ĐỊNH THU NHẬP MIỄN THUẾ & PHÚC LỢI                         */}
      {/* ==================================================================== */}
      {activeTab === "restructure" && (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* CỘT NHẬP DỮ LIỆU */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <DollarSign size={18} className="text-emerald-600" />
                  <span>1. Lương Thỏa Thuận & Vùng Lương</span>
                </h2>
                <button
                  type="button"
                  onClick={handleLoadSampleRestructure}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  title="Điền dữ liệu mẫu thực tế để tham khảo nhanh"
                >
                  <Sparkles size={12} />
                  <span>Nạp dữ liệu mẫu</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lương cơ bản đóng BHXH (Hợp đồng lao động)
                  </label>
                  <CurrencyInput
                    value={resInput.baseSalary}
                    onChange={(val) => setResInput({ ...resInput, baseSalary: val })}
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Mức lương dùng làm căn cứ trích đóng BHXH, BHYT, BHTN
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={resInput.region}
                      onChange={(reg) => setResInput({ ...resInput, region: reg })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số người phụ thuộc
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={resInput.dependents}
                      onChange={(e) =>
                        setResInput({
                          ...resInput,
                          dependents: Math.max(0, parseInt(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* PHẦN PHỤ CẤP MIỄN THUẾ */}
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pt-3 pb-3">
                <ShieldCheck size={18} className="text-emerald-600" />
                <span>2. Bóc Tách Phụ Cấp Được Miễn Thuế</span>
              </h2>

              <div className="space-y-4">
                {/* Ăn trưa */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <Utensils size={14} className="text-amber-500" />
                      <span>Tiền ăn giữa ca / Ăn trưa (/tháng)</span>
                    </label>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-md">
                      Miễn tối đa 730k
                    </span>
                  </div>
                  <CurrencyInput
                    value={resInput.lunchAllowance}
                    onChange={(val) => setResInput({ ...resInput, lunchAllowance: val })}
                  />
                  <label className="flex items-center gap-2 mt-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={resInput.isCompanyMeal}
                      onChange={(e) =>
                        setResInput({ ...resInput, isCompanyMeal: e.target.checked })
                      }
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>Công ty tự nấu ăn / Mua suất ăn (Được miễn thuế 100%)</span>
                  </label>
                </div>

                {/* Trang phục & Điện thoại xăng xe */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <Shirt size={13} className="text-blue-500" />
                      <span>Trang phục (/tháng)</span>
                    </label>
                    <CurrencyInput
                      value={resInput.uniformAllowance}
                      onChange={(val) => setResInput({ ...resInput, uniformAllowance: val })}
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Trần: 5tr/năm (~416k/tháng)</p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                      <PhoneCall size={13} className="text-purple-500" />
                      <span>Điện thoại, xăng xe</span>
                    </label>
                    <CurrencyInput
                      value={resInput.telephoneTravelAllowance}
                      onChange={(val) =>
                        setResInput({ ...resInput, telephoneTravelAllowance: val })
                      }
                    />
                    <p className="text-[10px] text-slate-400 mt-1">Theo quy chế khoán chi</p>
                  </div>
                </div>

                {/* Làm thêm giờ OT */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700/80">
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2 flex items-center gap-1.5">
                    <Clock size={14} className="text-amber-500" />
                    <span>Làm thêm giờ (OT) - Chênh lệch được miễn thuế hoàn toàn</span>
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">Ngày thường (150%)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Số giờ"
                        value={resInput.otNormalHours}
                        onChange={(e) =>
                          setResInput({
                            ...resInput,
                            otNormalHours: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-center"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">Cuối tuần (200%)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Số giờ"
                        value={resInput.otWeekendHours}
                        onChange={(e) =>
                          setResInput({
                            ...resInput,
                            otWeekendHours: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-center"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-400 block mb-1">Ngày Lễ (300%)</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Số giờ"
                        value={resInput.otHolidayHours}
                        onChange={(e) =>
                          setResInput({
                            ...resInput,
                            otHolidayHours: Math.max(0, parseFloat(e.target.value) || 0),
                          })
                        }
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-center"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* CÁC KHOẢN GIẢM TRỪ HỢP PHÁP KHÁC */}
              <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700 pt-3 pb-3">
                <Heart size={18} className="text-rose-500" />
                <span>3. Giảm Trừ Bổ Sung (Hưu trí, Khuyến học, NCKH)</span>
              </h2>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bảo hiểm hưu trí tự nguyện (Tối đa 1.000.000đ/tháng)
                  </label>
                  <CurrencyInput
                    value={resInput.voluntaryPension}
                    onChange={(val) => setResInput({ ...resInput, voluntaryPension: val })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Từ thiện, nhân đạo
                    </label>
                    <CurrencyInput
                      value={resInput.charityDonation}
                      onChange={(val) => setResInput({ ...resInput, charityDonation: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Quỹ khuyến học, NCKH
                    </label>
                    <CurrencyInput
                      value={resInput.studyAndResearchFund}
                      onChange={(val) =>
                        setResInput({ ...resInput, studyAndResearchFund: val })
                      }
                    />
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCalculateRestructure}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 mt-4"
              >
                <Sparkles size={16} />
                <span>Mô Phỏng Tối Ưu Thuế Ngay</span>
              </button>
            </div>
          </div>

          {/* CỘT KẾT QUẢ SO SÁNH TRƯỚC VS SAU */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* THẺ TỔNG TIẾT KIỆM NỔI BẬT */}
            <div className="bg-gradient-to-br from-emerald-600 via-teal-600 to-emerald-800 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-white/10 rounded-full blur-2xl" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold mb-2">
                    <Sparkles className="size-3.5" />
                    <span>KẾT QUẢ TỐI ƯU HÓA</span>
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-black font-mono tabular-nums">
                    Tiết kiệm {formatVND(resResult.annualSavings)} / năm
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-100 mt-1">
                    Tương đương bạn giữ lại thêm ~ <span className="font-mono tabular-nums font-semibold">{formatVND(resResult.monthlySavings)}</span> vào tài khoản mỗi tháng
                  </p>
                </div>
                <div className="text-right sm:border-l sm:border-white/20 sm:pl-6 shrink-0">
                  <p className="text-xs text-emerald-200 font-medium">Thuế suất thực tế giảm</p>
                  <p className="text-2xl sm:text-3xl font-black mt-0.5 font-mono tabular-nums">
                    {resResult.effectiveTaxRateBefore}% → {resResult.effectiveTaxRateAfter}%
                  </p>
                </div>
              </div>
            </div>

            {/* BẢNG SO SÁNH 2 CỘT: TRƯỚC VS SAU */}
            <div className="grid sm:grid-cols-2 gap-4">
              {/* Cột Chưa tối ưu */}
              <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2.5">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Chưa bóc tách phúc lợi
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 rounded-md">
                    Bị đánh thuế cao
                  </span>
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Tổng Gross:</span>
                    <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.totalGrossIncome)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Thu nhập miễn thuế:</span>
                    <span className="font-semibold font-mono tabular-nums text-red-500">0 VNĐ</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Thu nhập tính thuế:</span>
                    <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.taxableIncomeBefore)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex justify-between items-center">
                    <span className="font-bold text-slate-700 dark:text-slate-300">
                      Thuế TNCN nộp:
                    </span>
                    <span className="text-base font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400">
                      {formatVND(resResult.taxAmountBefore)}/tháng
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Thực nhận (Net):</span>
                    <span className="font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {formatVND(resResult.netIncomeBefore)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Cột Đã tối ưu */}
              <div className="p-5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-3xl border border-emerald-300 dark:border-emerald-800 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between border-b border-emerald-200/80 dark:border-emerald-800/60 pb-2.5">
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
                    Đã tối ưu cấu trúc lương
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-600 text-white rounded-md">
                    Tối ưu chuẩn luật
                  </span>
                </div>
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Tổng Gross:</span>
                    <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.totalGrossIncome)}
                    </span>
                  </div>
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                    <span>Được miễn thuế:</span>
                    <span className="font-mono tabular-nums">- {formatVND(resResult.totalExemptIncome)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 dark:text-slate-400">
                    <span>Thu nhập tính thuế:</span>
                    <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {formatVND(resResult.taxableIncomeAfter)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800 flex justify-between items-center">
                    <span className="font-bold text-emerald-900 dark:text-emerald-200">
                      Thuế TNCN nộp:
                    </span>
                    <span className="text-base font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatVND(resResult.taxAmountAfter)}/tháng
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Thực nhận (Net):</span>
                    <span className="font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                      {formatVND(resResult.netIncomeAfter)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* BẢNG CHI TIẾT CÁC KHOẢN ĐƯỢC MIỄN THUẾ */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>Chi tiết các khoản thu nhập được loại trừ khỏi thuế TNCN</span>
                <span className="text-xs font-extrabold text-emerald-600">
                  Tổng: {formatVND(resResult.totalExemptIncome + resResult.totalExtraDeductions)}/tháng
                </span>
              </h3>

              <div className="divide-y divide-slate-100 dark:divide-slate-700 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Tiền ăn trưa / ăn giữa ca
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Miễn theo Thông tư 26/2015/TT-BLĐTBXH
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptLunch)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Tiền trang phục công sở
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Miễn tối đa 5 triệu đồng/năm theo TT 111/2013/TT-BTC
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptUniform)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Khoán chi điện thoại & công tác phí
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Quy định rõ trong quy chế tài chính nội bộ công ty
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptTelephoneTravel)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Phần chênh lệch tiền làm thêm giờ (OT)
                    </p>
                    <p className="text-[11px] text-slate-400">
                      50% ngày thường, 100% cuối tuần, 200% ngày lễ được miễn thuế hoàn toàn
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.exemptOT)}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      Hưu trí tự nguyện + Từ thiện + Quỹ NCKH
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Khấu trừ thẳng vào thu nhập chịu thuế trước khi tính lũy tiến
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-600">
                    {formatVND(resResult.totalExtraDeductions)}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <HelpCircle size={15} className="shrink-0 mt-0.5 text-amber-600" />
                <span>
                  <strong>Lời khuyên khi đàm phán lương:</strong> Thay vì nhận mức lương gộp hoàn toàn (100% tính thuế), bạn nên thỏa thuận với HR/Kế toán tách một phần thành phụ cấp ăn trưa 730k, phụ cấp trang phục 416k và khoán chi công việc để được miễn thuế tối đa.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: TỐI ƯU THUẾ CHO CẶP ĐÔI / GIA ĐÌNH (FAMILY TAX OPTIMIZER)        */}
      {/* ==================================================================== */}
      {activeTab === "family" && (
        <div className="space-y-8">
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Users size={22} className="text-emerald-600" />
                  <span>Thuật Toán Phân Bổ Người Phụ Thuộc (NPT Sharing Optimizer)</span>
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Đăng ký con cái/bố mẹ già cho ai để tổng số thuế cả 2 vợ chồng nộp về ngân sách là THẤP NHẤT?
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadSampleFamily}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5"
                  title="Điền dữ liệu mẫu thực tế của 2 vợ chồng"
                >
                  <Sparkles size={13} />
                  <span>Nạp mẫu test</span>
                </button>

                <button
                  type="button"
                  onClick={handleCalculateFamily}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md transition-all flex items-center gap-2 shrink-0"
                >
                  <Scale size={15} />
                  <span>Tìm Phương Án Tối Ưu</span>
                </button>
              </div>
            </div>

            {/* FORM NHẬP LƯƠNG CHỒNG VÀ VỢ */}
            <div className="grid md:grid-cols-3 gap-6 mt-6">
              {/* Thu nhập Chồng */}
              <div className="p-4 bg-blue-50/50 dark:bg-slate-900/60 rounded-2xl border border-blue-200 dark:border-slate-700">
                <span className="text-xs font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5 mb-2">
                  <User size={14} className="text-blue-600 dark:text-blue-400" />
                  <span>THU NHẬP CỦA CHỒNG</span>
                </span>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Lương Gross hàng tháng (VNĐ)
                    </label>
                    <CurrencyInput
                      value={famInput.husbandGross}
                      onChange={(val) => setFamInput({ ...famInput, husbandGross: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={famInput.husbandRegion}
                      onChange={(reg) => setFamInput({ ...famInput, husbandRegion: reg })}
                    />
                  </div>
                </div>
              </div>

              {/* Thu nhập Vợ */}
              <div className="p-4 bg-rose-50/50 dark:bg-slate-900/60 rounded-2xl border border-rose-200 dark:border-slate-700">
                <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5 mb-2">
                  <User size={14} className="text-rose-600 dark:text-rose-400" />
                  <span>THU NHẬP CỦA VỢ</span>
                </span>
                <div className="flex flex-col gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Lương Gross hàng tháng (VNĐ)
                    </label>
                    <CurrencyInput
                      value={famInput.wifeGross}
                      onChange={(val) => setFamInput({ ...famInput, wifeGross: val })}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={famInput.wifeRegion}
                      onChange={(reg) => setFamInput({ ...famInput, wifeRegion: reg })}
                    />
                  </div>
                </div>
              </div>

              {/* Số Người phụ thuộc */}
              <div className="p-4 bg-emerald-50/50 dark:bg-slate-900/60 rounded-2xl border border-emerald-200 dark:border-slate-700 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-2">
                    <Users size={14} className="text-emerald-600 dark:text-emerald-400" />
                    <span>NGƯỜI PHỤ THUỘC (NPT)</span>
                  </span>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Tổng số NPT gia đình cần đăng ký
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={famInput.totalDependents}
                    onChange={(e) =>
                      setFamInput({
                        ...famInput,
                        totalDependents: Math.max(1, parseInt(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-lg font-bold text-center font-mono tabular-nums text-emerald-600 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <p className="text-[11px] text-slate-400 mt-2">
                    Bao gồm con chung, con riêng, cha mẹ già hết tuổi lao động...
                  </p>
                </div>

                <div className="text-[11px] text-slate-500 bg-white/60 dark:bg-slate-800/80 p-2 rounded-xl border border-slate-200/60 dark:border-slate-700 mt-3">
                  Luật quy định mỗi NPT chỉ được tính giảm trừ cho <strong>duy nhất 1 người</strong> trong cùng 1 tháng.
                </div>
              </div>
            </div>
          </div>

          {/* KẾT QUẢ KHUYẾN NGHỊ PHÂN BỔ TỐI ƯU */}
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold">
                  <Sparkles size={13} className="text-amber-300" />
                  <span>PHƯƠNG ÁN KHUYẾN NGHỊ TỐI ƯU NHẤT</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-black mt-2 font-mono tabular-nums">
                  Chồng đăng ký: {famResult.optimalScenario.husbandDependents} NPT | Vợ đăng ký:{" "}
                  {famResult.optimalScenario.wifeDependents} NPT
                </h3>
                <p className="text-xs sm:text-sm text-emerald-100 mt-1 max-w-2xl leading-relaxed">
                  {famResult.recommendationNote}
                </p>
              </div>

              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-4 text-center shrink-0">
                <p className="text-xs text-emerald-100">Tiết kiệm tối đa cho gia đình</p>
                <p className="text-2xl sm:text-3xl font-black text-amber-300 font-mono tabular-nums">
                  {formatVND(famResult.maxAnnualSavings)} / năm
                </p>
                <p className="text-[11px] text-emerald-200 mt-0.5">So với kịch bản phân bổ kém nhất</p>
              </div>
            </div>
          </div>

          {/* SO SÁNH 3 KỊCH BẢN CHÍNH */}
          <div className="grid md:grid-cols-3 gap-4">
            {/* Kịch bản 1: Toàn bộ cho Chồng */}
            <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Kịch bản A: Chồng nhận hết
                </span>
                <span className="text-[10px] px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded font-mono tabular-nums">
                  {famInput.totalDependents} NPT
                </span>
              </div>
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Thuế Chồng nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.husbandOnlyScenario.husbandTax)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Thuế Vợ nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.husbandOnlyScenario.wifeTax)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex justify-between font-bold">
                  <span>Tổng thuế gia đình:</span>
                  <span className="text-red-600 dark:text-red-400 font-mono tabular-nums">
                    {formatVND(famResult.husbandOnlyScenario.totalFamilyTax)}/tháng
                  </span>
                </div>
              </div>
            </div>

            {/* Kịch bản 2: Toàn bộ cho Vợ */}
            <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Kịch bản B: Vợ nhận hết
                </span>
                <span className="text-[10px] px-2 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-500 rounded font-mono tabular-nums">
                  {famInput.totalDependents} NPT
                </span>
              </div>
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex justify-between text-slate-500">
                  <span>Thuế Chồng nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.wifeOnlyScenario.husbandTax)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Thuế Vợ nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.wifeOnlyScenario.wifeTax)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex justify-between font-bold">
                  <span>Tổng thuế gia đình:</span>
                  <span className="text-red-600 dark:text-red-400 font-mono tabular-nums">
                    {formatVND(famResult.wifeOnlyScenario.totalFamilyTax)}/tháng
                  </span>
                </div>
              </div>
            </div>

            {/* Kịch bản 3: Tối ưu thông minh */}
            <div className="p-5 bg-emerald-50 dark:bg-emerald-950/40 rounded-3xl border-2 border-emerald-500 shadow-md flex flex-col gap-3 relative overflow-hidden">
              <div className="absolute top-0 right-0 bg-emerald-600 text-white text-[9px] font-extrabold px-3 py-0.5 rounded-bl-lg">
                TỐT NHẤT
              </div>
              <div className="flex justify-between items-center border-b border-emerald-200 dark:border-emerald-800 pb-2">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Kịch bản C: Phân bổ tối ưu
                </span>
                <span className="text-[10px] px-2 py-0.5 bg-emerald-200 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200 rounded font-bold font-mono tabular-nums">
                  {famResult.optimalScenario.husbandDependents} - {famResult.optimalScenario.wifeDependents}
                </span>
              </div>
              <div className="flex flex-col gap-2 text-xs">
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Thuế Chồng nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.optimalScenario.husbandTax)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-500 dark:text-slate-400">
                  <span>Thuế Vợ nộp:</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    {formatVND(famResult.optimalScenario.wifeTax)}
                  </span>
                </div>
                <div className="pt-2 border-t border-emerald-200 dark:border-emerald-800 flex justify-between font-extrabold">
                  <span className="text-emerald-900 dark:text-emerald-200">Tổng thuế gia đình:</span>
                  <span className="text-emerald-600 dark:text-emerald-400 text-sm font-mono tabular-nums">
                    {formatVND(famResult.optimalScenario.totalFamilyTax)}/tháng
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* BẢNG TẤT CẢ KỊCH BẢN PHÂN BỔ */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
              Bảng ma trận kiểm tra tất cả các kịch bản phân bổ ({famResult.allScenarios.length} phương án)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="p-3">Phương án</th>
                    <th className="p-3 text-center">NPT Chồng</th>
                    <th className="p-3 text-center">NPT Vợ</th>
                    <th className="p-3 text-right">Thuế Chồng</th>
                    <th className="p-3 text-right">Thuế Vợ</th>
                    <th className="p-3 text-right font-bold text-slate-900 dark:text-white">
                      Tổng Thuế Cả Nhà
                    </th>
                    <th className="p-3 text-right text-emerald-600 font-bold">
                      Tổng Lương Net Gia Đình
                    </th>
                    <th className="p-3 text-center">Đánh giá</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {famResult.allScenarios.map((sc, i) => {
                    const isBest =
                      sc.husbandDependents === famResult.optimalScenario.husbandDependents;
                    return (
                      <tr
                        key={i}
                        className={
                          isBest
                            ? "bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        }
                      >
                        <td className="p-3">Phương án {i + 1}</td>
                        <td className="p-3 text-center font-mono tabular-nums">{sc.husbandDependents} người</td>
                        <td className="p-3 text-center font-mono tabular-nums">{sc.wifeDependents} người</td>
                        <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.husbandTax)}</td>
                        <td className="p-3 text-right font-mono tabular-nums">{formatVND(sc.wifeTax)}</td>
                        <td className="p-3 text-right font-mono tabular-nums font-bold text-red-600 dark:text-red-400">
                          {formatVND(sc.totalFamilyTax)}
                        </td>
                        <td className="p-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                          {formatVND(sc.totalFamilyNet)}
                        </td>
                        <td className="p-3 text-center">
                          {isBest ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold">
                              TỐI ƯU NHẤT
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Bình thường</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: DỰ PHÓNG CÂN BẰNG QUYẾT TOÁN NĂM (ANNUAL TAX EQUALIZER)          */}
      {/* ==================================================================== */}
      {activeTab === "equalizer" && (
        <div className="grid lg:grid-cols-12 gap-8">
          {/* CỘT NHẬP DỮ LIỆU THƯỞNG */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarCheck2 size={18} className="text-emerald-600" />
                  <span>Thiết Lập Lương & Thu Nhập Đột Biến</span>
                </h2>
                <button
                  type="button"
                  onClick={handleLoadSampleEqualizer}
                  className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                  title="Điền dữ liệu mẫu thực tế có thưởng Tết và KPI"
                >
                  <Sparkles size={12} />
                  <span>Nạp dữ liệu mẫu</span>
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lương cơ bản hàng tháng (Gross)
                  </label>
                  <CurrencyInput
                    value={eqInput.baseMonthlySalary}
                    onChange={(val) => setEqInput({ ...eqInput, baseMonthlySalary: val })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Vùng lương
                    </label>
                    <RegionSelector
                      value={eqInput.region}
                      onChange={(reg) => setEqInput({ ...eqInput, region: reg })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số người phụ thuộc
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={eqInput.dependents}
                      onChange={(e) =>
                        setEqInput({
                          ...eqInput,
                          dependents: Math.max(0, parseInt(e.target.value) || 0),
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="p-4 bg-amber-50/60 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-900/50 flex flex-col gap-3">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Gift size={14} className="text-amber-600 dark:text-amber-400" />
                    <span>CÁC KHOẢN THƯỞNG TRONG NĂM</span>
                  </span>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Lương tháng 13 / Thưởng Tết (VNĐ)
                    </label>
                    <CurrencyInput
                      value={eqInput.thirteenthMonthBonus}
                      onChange={(val) => setEqInput({ ...eqInput, thirteenthMonthBonus: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Thưởng KPI / Hoa hồng kinh doanh đột biến
                    </label>
                    <CurrencyInput
                      value={eqInput.performanceBonus}
                      onChange={(val) => setEqInput({ ...eqInput, performanceBonus: val })}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tháng nhận các khoản thưởng trên
                    </label>
                    <select
                      value={eqInput.bonusMonth}
                      onChange={(e) =>
                        setEqInput({ ...eqInput, bonusMonth: parseInt(e.target.value) || 12 })
                      }
                      className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none cursor-pointer"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                        <option key={m} value={m}>
                          Tháng {m} (Thường là Tháng 12 hoặc Tháng Tết)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCalculateEqualizer}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-bold rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 mt-4 cursor-pointer"
              >
                <CalendarCheck2 size={16} />
                <span>Dự Phóng Cân Bằng Thuế Cả Năm</span>
              </button>
            </div>
          </div>

          {/* CỘT HIỂN THỊ KẾT QUẢ HOÀN THUẾ / NỘP THÊM */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            {/* THẺ HOÀN THUẾ NỔI BẬT */}
            <div
              className={`rounded-3xl p-6 sm:p-8 text-white shadow-xl ${
                eqResult.isRefund
                  ? "bg-gradient-to-br from-emerald-600 to-teal-700"
                  : "bg-gradient-to-br from-amber-600 to-orange-700"
              }`}
            >
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 backdrop-blur rounded-lg text-xs font-bold">
                {eqResult.isRefund ? (
                  <>
                    <Sparkles size={13} className="text-emerald-200" />
                    <span>DỰ KIẾN ĐƯỢC HOÀN THUẾ</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle size={13} className="text-amber-200" />
                    <span>CẦN NỘP BỔ SUNG</span>
                  </>
                )}
              </span>
              <h3 className="text-3xl sm:text-4xl font-black mt-2 font-mono tabular-nums">
                {formatVND(eqResult.taxRefundOrDue)}
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100 mt-2 leading-relaxed">
                {eqResult.advice}
              </p>
            </div>

            {/* SO SÁNH 2 SỐ LIỆU QUYẾT TOÁN */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-2">
                <span className="text-[11px] font-bold text-slate-400 block">
                  TỔNG THUẾ TẠM NỘP 12 THÁNG
                </span>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-red-600 dark:text-red-400">
                  {formatVND(eqResult.totalAnnualTaxPaidMonthly)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Bị trừ theo biểu thuế từng tháng (tháng có thưởng bị nhảy bậc cao)
                </p>
              </div>

              <div className="p-5 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-2">
                <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 block">
                  THUẾ THỰC TẾ QUYẾT TOÁN CẢ NĂM
                </span>
                <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                  {formatVND(eqResult.annualOfficialTaxOwed)}
                </p>
                <p className="text-[11px] text-slate-500">
                  Lũy kế 12 tháng chia đều, thu nhập được san phẳng theo luật
                </p>
              </div>
            </div>

            {/* BẢNG DIỄN BIẾN 12 THÁNG */}
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Bảng phân bổ thu nhập & số thuế tạm khấu trừ từng tháng trong năm
              </h3>
              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-900 text-slate-500 font-semibold sticky top-0">
                    <tr>
                      <th className="p-2.5">Tháng</th>
                      <th className="p-2.5 text-right">Thu nhập Gross</th>
                      <th className="p-2.5 text-right">Thuế tạm nộp</th>
                      <th className="p-2.5 text-center">Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {eqResult.monthlyIncomes.map((inc, i) => (
                      <tr
                        key={i}
                        className={
                          i + 1 === eqInput.bonusMonth
                            ? "bg-amber-50/70 dark:bg-amber-950/30 font-bold"
                            : ""
                        }
                      >
                        <td className="p-2.5 font-medium">Tháng {i + 1}</td>
                        <td className="p-2.5 text-right font-mono tabular-nums">{formatVND(inc)}</td>
                        <td className="p-2.5 text-right font-mono tabular-nums text-red-500">
                          {formatVND(eqResult.monthlyTaxesPaid[i])}
                        </td>
                        <td className="p-2.5 text-center text-[10px]">
                          {i + 1 === eqInput.bonusMonth ? (
                            <span className="px-2 py-0.5 bg-amber-500 text-white rounded">
                              Tháng Thưởng Lớn
                            </span>
                          ) : (
                            <span className="text-slate-400">Đều đặn</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB 4: TRỢ LÝ HỒ SƠ & TẢI BIỂU MẪU CHUẨN CỦA TỔNG CỤC THUẾ             */}
      {/* ==================================================================== */}
      {activeTab === "templates" && (
        <div className="flex flex-col gap-8">
          {/* CHECKLIST HỒ SƠ CHUẨN BỊ CHO TỪNG ĐỐI TƯỢNG */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-6">
            <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileText size={22} className="text-emerald-600" />
                <span>Checklist Giấy Tờ Cần Chuẩn Bị Khi Đăng Ký Người Phụ Thuộc</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Theo Thông tư 111/2013/TT-BTC và Thông tư 80/2021/TT-BTC của Bộ Tài chính
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Con dưới 18 tuổi */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                  <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px]">
                    1
                  </span>
                  <span>Con dưới 18 tuổi</span>
                </div>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4">
                  <li>Bản sao Giấy khai sinh hoặc CCCD của con</li>
                  <li>Tờ khai mẫu 02/ĐK-NPT-TNCN</li>
                  <li>Không cần chứng minh thu nhập</li>
                </ul>
              </div>

              {/* Con từ 18 tuổi trở lên */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                  <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px]">
                    2
                  </span>
                  <span>Con học ĐH/Cao đẳng</span>
                </div>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4">
                  <li>Bản sao Giấy khai sinh/CCCD của con</li>
                  <li>Bản sao Thẻ sinh viên hoặc Giấy xác nhận của trường</li>
                  <li>Không có thu nhập hoặc thu nhập bình quân ≤ 1tr/tháng</li>
                </ul>
              </div>

              {/* Cha mẹ già */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                  <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px]">
                    3
                  </span>
                  <span>Cha mẹ ngoài độ tuổi LĐ</span>
                </div>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4">
                  <li>Bản sao CCCD của cha/mẹ</li>
                  <li>Giấy tờ chứng minh quan hệ (Khai sinh của NNT)</li>
                  <li>Bản cam kết thu nhập mẫu 08/CK-TNCN (thu nhập ≤ 1tr)</li>
                </ul>
              </div>

              {/* Người tàn tật / Người thân khác */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200 text-xs">
                  <span className="size-5 rounded-full bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 flex items-center justify-center text-[10px]">
                    4
                  </span>
                  <span>Người thân tàn tật / Nuôi dưỡng</span>
                </div>
                <ul className="text-[11px] text-slate-600 dark:text-slate-400 flex flex-col gap-1.5 list-disc pl-4">
                  <li>Bản sao CCCD người phụ thuộc</li>
                  <li>Giấy xác nhận khuyết tật / bệnh án của bệnh viện</li>
                  <li>Xác nhận nghĩa vụ nuôi dưỡng trực tiếp của UBND xã/phường</li>
                </ul>
              </div>
            </div>
          </div>

          {/* DANH SÁCH 3 BIỂU MẪU CHUẨN TỔNG CỤC THUẾ */}
          <div className="flex flex-col gap-4">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Download size={18} className="text-emerald-600" />
              <span>Tải & Sao Chép Biểu Mẫu Chuẩn Tổng Cục Thuế</span>
            </h3>

            <div className="grid md:grid-cols-3 gap-6">
              {OFFICIAL_TAX_TEMPLATES.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div>
                    <span className="px-2.5 py-1 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                      {tmpl.code}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-2">
                      {tmpl.title}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {tmpl.description}
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(tmpl.downloadFileName, tmpl.rawText)}
                      className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Download size={14} />
                      <span>Tải file mẫu văn bản (.doc)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyText(tmpl.id, tmpl.rawText)}
                      className="w-full py-2 bg-slate-100 hover:bg-slate-200 active:scale-[0.98] dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {copiedId === tmpl.id ? (
                        <>
                          <Check size={14} className="text-emerald-500" />
                          <span className="text-emerald-600 dark:text-emerald-400">Đã sao chép</span>
                        </>
                      ) : (
                        <>
                          <Copy size={14} />
                          <span>Sao chép nội dung mẫu</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
