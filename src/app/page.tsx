"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Calculator,
  TrendingUp,
  ShieldCheck,
  CreditCard,
  ArrowRight,
  FileSpreadsheet,
  BookOpen,
  Newspaper,
  Building2,
  Sparkles,
  Bot,
  Zap,
  CheckCircle2,
  Clock,
} from "lucide-react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region } from "@/types/salary";
import { calculateSalaryDecimal } from "@/lib/tax/tax-engine-decimal";
import { formatVND } from "@/lib/utils/currency-formatter";
import TermHelp from "@/components/shared/term-help";
import { useAuth } from "@/hooks/use-auth";
import MobileEmployeePortal from "@/components/mobile/mobile-employee-portal";

export default function Home() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const [gross, setGross] = useState<number>(0);
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState<number>(0);
  const [netResult, setNetResult] = useState<number | null>(null);
  const [previewMobileOnDesktop, setPreviewMobileOnDesktop] = useState(false);

  // Tài khoản từ dưới admin trở xuống (Nhân sự, Kế toán, Trưởng phòng, v.v.)
  const isAccountBelowAdmin = !isAdmin && !isSuperAdmin;

  const handleQuickCalc = () => {
    if (gross <= 0) return;
    const result = calculateSalaryDecimal({
      amount: gross,
      direction: "gross-to-net",
      region,
      dependents,
      period: "H1_2026",
    });
    setNetResult(result.netSalary);
  };

  return (
    <>
      {/* 1. GIAO DIỆN TRÊN ĐIỆN THOẠI CỦA CÁC TÀI KHOẢN TỪ DƯỚI ADMIN TRỞ XUỐNG */}
      <div className={`${previewMobileOnDesktop ? "block" : "block md:hidden"} w-full`}>
        {/* Nút chuyển đổi xem trước trên máy tính (nếu đang bật) */}
        {previewMobileOnDesktop && (
          <div className="hidden md:flex items-center justify-between p-3 mb-4 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl text-xs">
            <span className="font-semibold text-blue-800 dark:text-blue-300">
              Đang mô phỏng Giao diện Điện thoại (Tài khoản Nhân viên / Dưới Admin)
            </span>
            <button
              onClick={() => setPreviewMobileOnDesktop(false)}
              className="px-3 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Quay lại giao diện máy tính
            </button>
          </div>
        )}
        <MobileEmployeePortal />
      </div>

      {/* 2. GIAO DIỆN TRÊN MÁY TÍNH (DESKTOP) */}
      <div className={`${previewMobileOnDesktop ? "hidden" : "hidden md:flex"} flex-col gap-12 sm:gap-16 py-4 sm:py-6`}>
        {/* Nút xem thử giao diện điện thoại trên máy tính */}
        <div className="flex justify-end -mb-6">
          <button
            onClick={() => setPreviewMobileOnDesktop(true)}
            className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <span>📱 Xem giao diện điện thoại (Nhân sự)</span>
          </button>
        </div>

        {/* Hero Section */}
        <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-800 to-slate-900 text-white shadow-xl border border-emerald-600/30">
        <div className="relative z-10 px-6 py-12 md:py-16 md:px-12 flex flex-col md:flex-row items-center justify-between gap-10">
          <div className="flex-1 flex flex-col gap-4 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-emerald-200 text-xs font-semibold self-start shadow-xs">
              <Sparkles size={14} className="text-amber-300" />
              <span>Luật Thuế TNCN & BHXH Mới Nhất 2026</span>
            </div>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-none text-white">
              VietTaxHelper
            </h1>
            <p className="text-base sm:text-xl font-semibold text-emerald-100/90 leading-snug">
              Nền tảng Quản trị Thuế TNCN & Bảng Lương Chuẩn Pháp Luật 2026
            </p>
            <p className="text-emerald-100/80 text-xs sm:text-sm max-w-xl leading-relaxed">
              Tính lương Gross ⇄ Net chính xác 100% bằng động cơ tài chính Decimal.js. Dự phòng thuế lũy tiến năm, tối ưu chi phí tuân thủ và xuất bảng lương Excel chuẩn kế toán.
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <Link
                href="/cham-cong"
                className="inline-flex items-center justify-center px-6 py-3 text-sm font-bold text-emerald-950 bg-white hover:bg-emerald-50 rounded-xl shadow-md transition-all active:scale-[0.98] duration-150 cursor-pointer"
              >
                <span>Hệ thống Chấm công</span>
                <ArrowRight className="ml-2 size-4" />
              </Link>
              <Link
                href="/bang-luong-hang-loat"
                className="inline-flex items-center justify-center px-5 py-3 text-sm font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-xl transition-all active:scale-[0.98] duration-150 cursor-pointer"
              >
                <FileSpreadsheet className="mr-2 size-4 text-emerald-300" />
                <span>Bảng lương Doanh nghiệp</span>
              </Link>
            </div>
          </div>

          {/* Quick Calculator Widget */}
          <div className="w-full md:w-[380px] shrink-0 bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-6 text-slate-900 dark:text-slate-100 border border-slate-200/80 dark:border-slate-700">
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100 dark:border-slate-700/80">
              <h3 className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-white">
                <Calculator className="size-4 text-emerald-600 dark:text-emerald-400" />
                <span>Tính nhanh Lương Net</span>
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 font-mono">
                0ms Latency
              </span>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center">
                  <span>Lương Gross hàng tháng (VNĐ)</span>
                  <TermHelp term="GROSS" size="sm" />
                </label>
                <CurrencyInput value={gross} onChange={setGross} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Khu vực
                  </label>
                  <RegionSelector value={region} onChange={setRegion} />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex items-center">
                    <span>Người phụ thuộc</span>
                    <TermHelp term="NPT" size="sm" />
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={dependents}
                    onChange={(e) => setDependents(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono tabular-nums text-sm font-semibold focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 focus:outline-none transition-all"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleQuickCalc}
                disabled={gross <= 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl px-4 py-2.5 text-sm transition-all active:scale-[0.98] duration-150 shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Tính Thực nhận (Net)</span>
              </button>

              {netResult !== null && (
                <div className="pt-3 mt-1 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center">
                    <span>Thực nhận (Net):</span>
                    <TermHelp term="NET" size="sm" />
                  </span>
                  <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums">
                    {formatVND(netResult)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-700">
          <div className="pt-3 md:pt-0">
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">100%</p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Chính xác theo Luật Thuế 2026</p>
          </div>
          <div className="pt-3 md:pt-0">
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">&lt; 1s</p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Tính toán tức thì</p>
          </div>
          <div className="pt-3 md:pt-0">
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">0 VNĐ</p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Hoàn toàn miễn phí</p>
          </div>
          <div className="pt-3 md:pt-0 flex flex-col items-center justify-center">
            <ShieldCheck className="h-7 w-7 text-emerald-600 dark:text-emerald-400 mb-1" />
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Bảo mật dữ liệu tuyệt đối</p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section>
        <div className="text-center mb-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Bộ giải pháp toàn diện cho Thu nhập của bạn
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Đầy đủ công cụ từ tính toán lương, dự phòng thuế đến trợ lý AI và xử lý bảng lương doanh nghiệp
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Link
            href="/cham-cong"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <Clock size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Hệ thống Chấm công & Vào/Ra
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Quét mã QR Chấm Công thời gian thực, tự động bóc tách giờ vào/ra, tính công chuẩn xác và tổng hợp báo cáo.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Mở chấm công</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/du-phong-thue"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <TrendingUp size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Dự phòng Thuế lũy tiến
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Lập kế hoạch thu nhập 12 tháng, dự báo trước số thuế nộp thừa hoặc nợ thuế cuối năm kèm biểu đồ trực quan.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Lập kế hoạch</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/nhat-ky-thu-nhap"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <BookOpen size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Nhật ký Thu nhập
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Ghi chép và theo dõi lương chính, thưởng dự án, làm thêm giờ và các nguồn thu nhập tự do (Freelance) qua từng tháng.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Mở nhật ký</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/toi-uu-thue"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <ShieldCheck size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Tối ưu hóa Giảm trừ
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Đề xuất giải pháp hợp pháp: đăng ký người phụ thuộc, quỹ hưu trí tự nguyện và đóng góp từ thiện để giảm số thuế phải nộp.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Xem giải pháp</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/tam-ung-luong"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <CreditCard size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Tạm ứng Lương an toàn (EWA)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Kiểm soát dòng tiền, tính toán tỷ lệ an toàn của số tiền đã ứng so với ngày công thực tế, tránh sốc tài chính ngày nhận lương.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Kiểm tra hạn mức</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/huong-dan"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 hover:shadow-lg hover:border-emerald-500/80 transition-all active:scale-[0.99] duration-150 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="bg-slate-100 dark:bg-slate-900/80 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950/60 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 size-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-105 transition-all duration-200">
                <BookOpen size={22} />
              </div>
              <h3 className="text-base sm:text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Cẩm nang & Hỏi đáp
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tra cứu thủ tục đăng ký người phụ thuộc, quy trình tự quyết toán eTax Mobile và cẩm nang quyền lợi lao động.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700/80 text-xs font-semibold text-slate-600 dark:text-slate-400 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 flex items-center transition-colors">
              <span>Tra cứu cẩm nang</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        {/* 2 Banner B2B & AI lớn ở dưới */}
        <div className="grid md:grid-cols-2 gap-6 mt-6">
          <Link
            href="/bang-luong-hang-loat"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 sm:p-7 hover:border-emerald-500 hover:shadow-lg transition-all active:scale-[0.99] duration-150 cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <div className="bg-blue-600 text-white size-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <FileSpreadsheet size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                    <Building2 size={18} className="text-blue-600 dark:text-blue-400" />
                    <span>Bảng Lương Doanh Nghiệp (Excel)</span>
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                    B2B SaaS
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed">
                  Tải file mẫu Excel chuẩn, kéo-thả nhập liệu hàng trăm nhân viên. Tự động kiểm tra lỗi validation, tính OT miễn thuế và xuất báo cáo Excel định dạng chuẩn kế toán.
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/tro-ly-ai"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 sm:p-7 hover:border-emerald-500 hover:shadow-lg transition-all active:scale-[0.99] duration-150 cursor-pointer"
          >
            <div className="flex items-start gap-4">
              <div className="bg-emerald-600 text-white size-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <Bot size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                    <Sparkles size={18} className="text-emerald-600 dark:text-emerald-400" />
                    <span>Trợ lý AI & Bóc tách Phiếu lương</span>
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 font-mono">
                    Gemini AI
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed">
                  Tư vấn luật thuế chuyên sâu 24/7 và chụp ảnh phiếu lương để AI tự động trích xuất, đối soát xem doanh nghiệp khấu trừ thuế đúng hay thừa/thiếu.
                </p>
              </div>
            </div>
          </Link>
        </div>

        {/* Banner Cổng Thông Tin & Bộ Luật Thuế Cập Nhật Thời Gian Thực */}
        <div className="mt-6">
          <Link
            href="/thong-tin-luat-thue"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200/90 dark:border-slate-700/80 p-6 sm:p-7 hover:border-emerald-500 hover:shadow-lg transition-all active:scale-[0.99] duration-150 cursor-pointer"
          >
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="bg-slate-900 dark:bg-slate-700 text-white size-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <Newspaper size={24} className="text-emerald-400" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                      <span>Cổng Thông Tin & Bộ Luật Thuế Realtime</span>
                    </h3>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 flex items-center gap-1">
                      <span className="size-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                      Realtime Live
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed max-w-2xl">
                    Theo dõi các Nghị quyết Quốc hội, Nghị định Chính phủ, văn bản Tổng cục Thuế mới nhất về mức giảm trừ 15.5tr, biểu thuế 5 bậc, điều kiện NPT cha mẹ có lương hưu và miễn thuế OT.
                  </p>
                </div>
              </div>
              <div className="px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white group-hover:bg-emerald-600 dark:group-hover:bg-emerald-600 text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors shadow-xs">
                <span>Tra cứu bộ luật ngay</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        </div>
      </section>
      </div>
    </>
  );
}
