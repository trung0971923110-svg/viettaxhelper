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
} from "lucide-react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region } from "@/types/salary";
import { calculateSalaryDecimal } from "@/lib/tax/tax-engine-decimal";
import { formatVND } from "@/lib/utils/currency-formatter";
import TermHelp from "@/components/shared/term-help";

export default function Home() {
  const [gross, setGross] = useState<number>(0);
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState<number>(0);
  const [netResult, setNetResult] = useState<number | null>(null);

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
    <div className="space-y-16 py-8">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-xl">
        <div className="relative z-10 px-6 py-14 md:py-20 md:px-12 flex flex-col md:flex-row items-center gap-10">
          <div className="flex-1 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur border border-white/20 text-emerald-100 text-xs font-semibold">
              <span>Luật Thuế TNCN & BHXH Mới Nhất 2026</span>
            </div>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tight leading-tight">
              VietTaxHelper
            </h1>
            <p className="text-lg sm:text-2xl font-semibold text-emerald-100">
              Trợ lý Thuế TNCN & Quản trị Thu nhập Cá nhân
            </p>
            <p className="text-emerald-50 text-sm sm:text-base max-w-xl leading-relaxed flex items-center flex-wrap gap-1">
              <span>Tính lương Gross</span>
              <TermHelp term="GROSS" size="sm" />
              <span>⇄ Net</span>
              <TermHelp term="NET" size="sm" />
              <span>chính xác 100%. Dự phòng thuế lũy tiến năm. Tối ưu giảm trừ hợp pháp và quản lý bảng lương Excel chuyên nghiệp.</span>
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/gross-net"
                className="inline-flex items-center justify-center px-7 py-3 text-sm sm:text-base font-bold text-emerald-800 bg-white hover:bg-emerald-50 rounded-xl shadow-md transition-all hover:scale-[1.02]"
              >
                Tính lương chi tiết <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
              <Link
                href="/bang-luong-hang-loat"
                className="inline-flex items-center justify-center px-6 py-3 text-sm sm:text-base font-semibold text-white bg-white/15 hover:bg-white/25 border border-white/25 rounded-xl transition-all"
              >
                Bảng lương Excel 🏢
              </Link>
            </div>
          </div>

          {/* Quick Calculator Widget */}
          <div className="w-full md:w-[380px] bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-6 text-slate-900 dark:text-slate-100 border border-slate-100 dark:border-slate-700">
            <h3 className="text-base font-bold mb-4 flex items-center text-slate-900 dark:text-white">
              <Calculator className="w-5 h-5 mr-2 text-emerald-600 dark:text-emerald-400" />
              <span>Tính nhanh Lương Net</span>
              <TermHelp term="NET" size="sm" />
            </h3>
            <div className="space-y-4">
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
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-xl px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-medium focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 focus:outline-none transition-all"
                  />
                </div>
              </div>
              <button
                onClick={handleQuickCalc}
                disabled={gross <= 0}
                className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl px-4 py-2.5 text-sm transition-all shadow-sm flex items-center justify-center gap-1.5"
              >
                <span>Tính Thực nhận (Net)</span>
                <TermHelp term="NET" size="sm" />
              </button>

              {netResult !== null && (
                <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-700 flex items-center justify-between">
                  <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center">
                    <span>Thực nhận (Net):</span>
                    <TermHelp term="NET" size="sm" />
                  </span>
                  <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400">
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
            href="/gross-net"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-emerald-100 dark:bg-emerald-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                <Calculator size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                Lương Gross ⇄ Net
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Bóc tách chi tiết BHXH, BHYT, BHTN và thuế TNCN theo từng bậc lũy tiến. Chuẩn xác theo cả 2 kỳ áp dụng của Luật 2026.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center">
              <span>Tính ngay</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/du-phong-thue"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-blue-100 dark:bg-blue-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                <TrendingUp size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                Dự phòng Thuế lũy tiến
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Lập kế hoạch thu nhập 12 tháng, dự báo trước số thuế nộp thừa hoặc nợ thuế cuối năm kèm biểu đồ trực quan.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center">
              <span>Lập kế hoạch</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/nhat-ky-thu-nhap"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-purple-100 dark:bg-purple-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-purple-600 dark:text-purple-400 group-hover:scale-105 transition-transform">
                <BookOpen size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                Nhật ký Thu nhập
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Ghi chép và theo dõi lương chính, thưởng dự án, làm thêm giờ và các nguồn thu nhập tự do (Freelance) qua từng tháng.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-purple-600 dark:text-purple-400 flex items-center">
              <span>Mở nhật ký</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/toi-uu-thue"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-amber-100 dark:bg-amber-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-amber-600 dark:text-amber-400 group-hover:scale-105 transition-transform">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">
                Tối ưu hóa Giảm trừ
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Đề xuất giải pháp hợp pháp: đăng ký người phụ thuộc, quỹ hưu trí tự nguyện và đóng góp từ thiện để giảm số thuế phải nộp.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center">
              <span>Xem giải pháp</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/tam-ung-luong"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-rose-100 dark:bg-rose-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-rose-600 dark:text-rose-400 group-hover:scale-105 transition-transform">
                <CreditCard size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition-colors">
                Tạm ứng Lương an toàn (EWA)
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Kiểm soát dòng tiền, tính toán tỷ lệ an toàn của số tiền đã ứng so với ngày công thực tế, tránh sốc tài chính ngày nhận lương.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center">
              <span>Kiểm tra hạn mức</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/huong-dan"
            className="group block bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-xl hover:border-emerald-500 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="bg-teal-100 dark:bg-teal-900/40 w-12 h-12 rounded-2xl flex items-center justify-center mb-4 text-teal-600 dark:text-teal-400 group-hover:scale-105 transition-transform">
                <BookOpen size={24} />
              </div>
              <h3 className="text-lg font-bold mb-2 text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                Cẩm nang & Hỏi đáp
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tra cứu thủ tục đăng ký người phụ thuộc, quy trình tự quyết toán eTax Mobile và cẩm nang quyền lợi lao động.
              </p>
            </div>
            <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700 text-xs font-semibold text-teal-600 dark:text-teal-400 flex items-center">
              <span>Tra cứu cẩm nang</span> <ArrowRight size={14} className="ml-1 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        {/* 2 Banner B2B & AI lớn ở dưới */}
        <div className="grid md:grid-cols-2 gap-6 mt-6">
          <Link
            href="/bang-luong-hang-loat"
            className="group block bg-gradient-to-br from-blue-50 to-indigo-50/80 dark:from-slate-800 dark:to-slate-900 rounded-3xl shadow-sm border border-blue-200 dark:border-blue-900/60 p-7 hover:shadow-xl hover:border-blue-500 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="bg-blue-600 text-white w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <FileSpreadsheet size={24} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                    🏢 Bảng Lương Doanh Nghiệp (Excel)
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    B2B SaaS
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed">
                  Tải file mẫu Excel chuẩn, kéo-thả nhập liệu hàng trăm nhân viên. Tự động kiểm tra lỗi validation, tính OT miễn thuế và xuất báo cáo Excel định dạng chuẩn.
                </p>
              </div>
            </div>
          </Link>

          <Link
            href="/tro-ly-ai"
            className="group block bg-gradient-to-br from-emerald-50 to-teal-50/80 dark:from-emerald-950/20 dark:to-slate-900 rounded-3xl shadow-sm border border-emerald-300 dark:border-emerald-800/80 p-7 hover:shadow-xl hover:border-emerald-500 transition-all"
          >
            <div className="flex items-start gap-4">
              <div className="bg-emerald-600 text-white w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                <span className="text-xl">🤖</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    ✨ Trợ lý AI & Bóc tách Phiếu lương
                  </h3>
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300">
                    AI Gemini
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
            className="group block bg-gradient-to-r from-red-50 via-amber-50/40 to-emerald-50/30 dark:from-red-950/20 dark:via-slate-800 dark:to-slate-900 rounded-3xl shadow-sm border border-red-200/80 dark:border-red-900/50 p-6 sm:p-7 hover:shadow-xl hover:border-red-400 transition-all"
          >
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="bg-red-600 text-white w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
                  <Newspaper size={24} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                      📰 Cổng Thông Tin & Bộ Luật Thuế Cập Nhật Thời Gian Thực
                    </h3>
                    <span className="text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                      Realtime Live
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm leading-relaxed max-w-2xl">
                    Theo dõi các Nghị quyết Quốc hội, Nghị định Chính phủ, văn bản Tổng cục Thuế mới nhất về mức giảm trừ 15.5tr, biểu thuế 5 bậc, điều kiện NPT cha mẹ có lương hưu và miễn thuế OT.
                  </p>
                </div>
              </div>
              <div className="px-5 py-2.5 rounded-xl bg-red-600 text-white group-hover:bg-red-700 text-xs font-bold shrink-0 flex items-center gap-1.5 transition-colors shadow-xs">
                <span>Tra cứu bộ luật ngay</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
