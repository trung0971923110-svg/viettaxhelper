"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Calculator, TrendingUp, ShieldCheck, CreditCard, FileSpreadsheet, Building2 } from "lucide-react";
import CurrencyInput from "@/components/shared/currency-input";
import RegionSelector from "@/components/shared/region-selector";
import { Region } from "@/types/salary";
import { calculateSalary } from "@/lib/tax/tax-engine";
import { formatVND } from "@/lib/utils/currency-formatter";

export default function LandingPage() {
  const [gross, setGross] = useState(0);
  const [region, setRegion] = useState<Region>("I");
  const [dependents, setDependents] = useState(0);
  const [netResult, setNetResult] = useState<number | null>(null);

  const handleQuickCalc = () => {
    if (gross <= 0) return;
    const result = calculateSalary({
      amount: gross,
      direction: "gross-to-net",
      region: region,
      dependents: dependents,
      period: "H1_2026",
    });
    setNetResult(result.netSalary);
  };

  return (
    <div className="space-y-16 py-8">
      {/* Hero Section */}
      <section className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-emerald-600 to-teal-800 text-white shadow-xl">
        <div className="absolute inset-0 bg-[url('/noise.png')] opacity-10 mix-blend-overlay"></div>
        <div className="relative z-10 px-6 py-16 md:py-24 md:px-12 flex flex-col md:flex-row items-center gap-12">
          <div className="flex-1 space-y-6">
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-tight">
              VietTaxHelper
            </h1>
            <p className="text-xl md:text-2xl font-medium text-emerald-100">
              Trợ lý Thuế TNCN & Lương thông minh
            </p>
            <p className="text-emerald-50 text-lg max-w-xl">
              Tính lương Gross ⇄ Net chính xác 100%. Dự phòng thuế năm. Tối ưu giảm trừ hợp pháp theo Luật Thuế 2026.
            </p>
            <div className="pt-4">
              <Link
                href="/gross-net"
                className="inline-flex items-center justify-center px-8 py-3.5 text-base font-semibold text-emerald-700 bg-white hover:bg-emerald-50 rounded-xl shadow-sm transition-all hover:scale-105"
              >
                Tính lương ngay <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </div>
          </div>

          {/* Quick Calculator Widget */}
          <div className="w-full md:w-[400px] bg-white dark:bg-slate-800 rounded-2xl shadow-2xl p-6 text-slate-900 dark:text-slate-100">
            <h3 className="text-lg font-bold mb-4 flex items-center">
              <Calculator className="w-5 h-5 mr-2 text-emerald-600" /> Tính nhanh Net
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Lương Gross (VNĐ)</label>
                <CurrencyInput value={gross} onChange={setGross} />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">Vùng</label>
                  <RegionSelector value={region} onChange={setRegion} className="py-2" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1">NPT</label>
                  <input
                    type="number"
                    min="0"
                    value={dependents}
                    onChange={(e) => setDependents(Number(e.target.value) || 0)}
                    className="w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <button
                onClick={handleQuickCalc}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg px-4 py-2.5 transition"
              >
                Tính ngay
              </button>
              
              {netResult !== null && (
                <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-700">
                  <p className="text-sm text-slate-500 dark:text-slate-400 mb-1">Thực nhận (Net):</p>
                  <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{formatVND(netResult)}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Stats Bar */}
      <section className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap justify-center gap-8 md:gap-16 text-center">
          <div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">100%</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Chính xác theo Luật</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">&lt; 5s</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Kết quả tức thì</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white">0đ</p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Hoàn toàn miễn phí</p>
          </div>
          <div>
            <p className="text-3xl font-bold text-slate-900 dark:text-white"><ShieldCheck className="mx-auto h-8 w-8 text-emerald-600" /></p>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Bảo mật dữ liệu</p>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section>
        <h2 className="text-2xl md:text-3xl font-bold text-center mb-10 text-slate-900 dark:text-white">
          Giải pháp toàn diện cho thu nhập của bạn
        </h2>
        <div className="grid md:grid-cols-2 gap-6">
          <Link href="/gross-net" className="group block bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all">
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <Calculator size={24} />
            </div>
            <h3 className="text-xl font-semibold mb-2 group-hover:text-emerald-600 transition-colors">Gross ⇄ Net</h3>
            <p className="text-slate-600 dark:text-slate-400">Bóc tách chi tiết thuế & bảo hiểm. Hỗ trợ đầy đủ các quy định mới nhất có hiệu lực từ 2026.</p>
          </Link>
          
          <Link href="/du-phong-thue" className="group block bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all">
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <TrendingUp size={24} />
            </div>
            <h3 className="text-xl font-semibold mb-2 group-hover:text-emerald-600 transition-colors">Dự phòng Thuế</h3>
            <p className="text-slate-600 dark:text-slate-400">Tính toán lũy kế thu nhập qua các tháng, cảnh báo sớm nguy cơ thiếu thuế hoặc hoàn thuế cuối năm.</p>
          </Link>

          <Link href="/toi-uu-thue" className="group block bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all">
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck size={24} />
            </div>
            <h3 className="text-xl font-semibold mb-2 group-hover:text-emerald-600 transition-colors">Tối ưu Thuế</h3>
            <p className="text-slate-600 dark:text-slate-400">Gợi ý các phương án giảm trừ hợp pháp: đăng ký NPT, bảo hiểm hưu trí tự nguyện, đóng góp từ thiện.</p>
          </Link>

          <Link href="/tam-ung-luong" className="group block bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all">
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-lg flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <CreditCard size={24} />
            </div>
            <h3 className="text-xl font-semibold mb-2 group-hover:text-emerald-600 transition-colors">Tạm ứng Lương</h3>
            <p className="text-slate-600 dark:text-slate-400">Kiểm soát dòng tiền an toàn. Tính toán hạn mức tạm ứng tối đa mà không gây thâm hụt vào ngày nhận lương.</p>
          </Link>

          <Link href="/bang-luong-hang-loat" className="group block md:col-span-2 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-slate-800 dark:to-slate-850 rounded-xl shadow-sm border border-blue-200 dark:border-blue-900/60 p-6 hover:shadow-md hover:border-blue-500 transition-all">
            <div className="flex items-start gap-4">
              <div className="bg-blue-600 text-white w-12 h-12 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                <FileSpreadsheet size={24} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-bold group-hover:text-blue-600 transition-colors">
                    🏢 Bảng Lương Doanh Nghiệp & Kế Toán (Batch Excel)
                  </h3>
                  <span className="text-xs font-extrabold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                    B2B SaaS
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-sm">
                  Tải file mẫu Excel chuẩn, kéo-thả nhập liệu hàng trăm/hàng nghìn nhân viên. Hệ thống tự động kiểm tra lỗi (Validation), bóc tách OT miễn thuế, trích nộp bảo hiểm và xuất báo cáo Excel (.xlsx) định dạng chuyên nghiệp.
                </p>
              </div>
            </div>
          </Link>

          <Link href="/tro-ly-ai" className="group block md:col-span-2 bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-950/20 dark:to-slate-800 rounded-xl shadow-sm border border-emerald-300 dark:border-emerald-800 p-6 hover:shadow-md hover:border-emerald-500 transition-all">
            <div className="flex items-start gap-4">
              <div className="bg-emerald-600 text-white w-12 h-12 rounded-lg flex items-center justify-center shrink-0 shadow-sm">
                <span className="text-xl">🤖</span>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                    ✨ Trợ lý AI & Bóc tách Phiếu lương
                  </h3>
                  <span className="text-xs bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 font-bold px-2 py-0.5 rounded-full">
                    Mới
                  </span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 text-sm">
                  Hỏi đáp tình huống pháp luật thuế thực tế 24/7 (thưởng Tết, người phụ thuộc, OT) và tải ảnh phiếu lương để AI tự động bóc tách, đối soát xem công ty tính thuế đúng hay thừa/thiếu.
                </p>
              </div>
            </div>
          </Link>
        </div>
      </section>
    </div>
  );
}
