"use client";

import Link from "next/link";
import {
  FileText,
  UsersThree as Users,
  Question as HelpCircle,
  ArrowRight,
  CaretDown as ChevronDown,
  BookOpen,
  Newspaper,
} from "@phosphor-icons/react";
import { useState } from "react";

export default function GuidePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "Lương Gross và Net khác nhau như thế nào?",
      a: "Lương Gross là tổng thu nhập bạn được nhận trước khi trừ đi các khoản bảo hiểm bắt buộc (8% BHXH, 1.5% BHYT, 1% BHTN) và thuế TNCN. Lương Net là số tiền thực tế bạn nhận về tài khoản sau khi đã khấu trừ đầy đủ các nghĩa vụ trên.",
    },
    {
      q: "Người phụ thuộc bao gồm những đối tượng nào?",
      a: "Bao gồm: (1) Con đẻ/con nuôi dưới 18 tuổi; (2) Con từ 18 tuổi trở lên đang học đại học/cao đẳng và không có thu nhập hoặc thu nhập dưới 1 triệu đ/tháng; (3) Vợ/chồng, cha mẹ đẻ/cha mẹ chồng ngoài độ tuổi lao động không có thu nhập hoặc thu nhập bình quân dưới 1 triệu đ/tháng.",
    },
    {
      q: "Mức giảm trừ gia cảnh theo quy định mới 2026 là bao nhiêu?",
      a: "Theo lộ trình Luật Thuế TNCN sửa đổi hiệu lực từ năm 2026: Mức giảm trừ cho bản thân người nộp thuế dự kiến nâng lên 15.5 triệu VNĐ/tháng (186 triệu/năm) và mỗi người phụ thuộc là 6.2 triệu VNĐ/tháng (thay vì 11 triệu và 4.4 triệu như giai đoạn trước).",
    },
    {
      q: "Ai là người bắt buộc phải tự quyết toán thuế TNCN?",
      a: "Cá nhân có thu nhập từ 2 công ty trở lên trong năm không đủ điều kiện ủy quyền, hoặc cá nhân có số thuế nộp thừa muốn nhận hoàn thuế, hoặc có số thuế nộp thiếu cần nộp thêm vào ngân sách nhà nước.",
    },
  ];

  return (
    <div className="flex flex-col gap-10 py-6 w-full max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="text-center flex flex-col items-center gap-3">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
          <BookOpen size={14} />
          <span>Trung tâm Tra cứu & Hướng dẫn</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Cẩm nang Thuế & Thủ tục TNCN 2026
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Tài liệu chuẩn hóa về hồ sơ người phụ thuộc, quy trình tự quyết toán eTax và giải đáp các khúc mắc lương thưởng theo Luật 2026.
        </p>
      </div>

      {/* Guide Cards Grid */}
      <div className="grid md:grid-cols-3 gap-6">
        <Link
          href="/thong-tin-luat-thue"
          className="group relative bg-white dark:bg-slate-800/90 rounded-3xl shadow-sm hover:shadow-xl border border-red-200/80 dark:border-red-900/50 p-6 sm:p-7 hover:border-red-500 active:scale-[0.98] cursor-pointer transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="bg-red-100 dark:bg-red-900/40 size-12 rounded-2xl flex items-center justify-center text-red-600 dark:text-red-400 group-hover:scale-105 transition-transform">
                <Newspaper size={24} />
              </div>
              <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 border border-red-200/60 dark:border-red-800 flex items-center gap-1">
                <span className="size-1.5 rounded-full bg-red-500 animate-ping"></span>
                Live Realtime
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold mb-2.5 text-slate-900 dark:text-white group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
              Tin tức & Bộ Luật Thuế
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
              Tra cứu văn bản pháp quy, nghị quyết Quốc hội về biểu thuế 5 bậc, mức giảm trừ 15.5tr và tin tức thời sự thuế thời gian thực.
            </p>
          </div>
          <div className="flex items-center text-xs sm:text-sm font-semibold text-red-600 dark:text-red-400 pt-4 border-t border-slate-100 dark:border-slate-700/60">
            <span>Tra cứu văn bản luật</span>
            <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/huong-dan/dang-ky-npt"
          className="group relative bg-white dark:bg-slate-800/90 rounded-3xl shadow-sm hover:shadow-xl border border-slate-200 dark:border-slate-700/80 p-6 sm:p-7 hover:border-emerald-500 active:scale-[0.98] cursor-pointer transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="bg-emerald-100 dark:bg-emerald-900/40 size-12 rounded-2xl flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:scale-105 transition-transform">
                <Users size={24} />
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800">
                Thủ tục NPT
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold mb-2.5 text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
              Đăng ký Người phụ thuộc
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
              Bộ hồ sơ pháp lý, biểu mẫu chuẩn Mẫu 02/ĐK-NPT-TNCN và điều kiện để giảm ngay 6.2 triệu đ/người/tháng.
            </p>
          </div>
          <div className="flex items-center text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 pt-4 border-t border-slate-100 dark:border-slate-700/60">
            <span>Xem hướng dẫn chi tiết</span>
            <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link
          href="/huong-dan/quyet-toan"
          className="group relative bg-white dark:bg-slate-800/90 rounded-3xl shadow-sm hover:shadow-xl border border-slate-200 dark:border-slate-700/80 p-6 sm:p-7 hover:border-emerald-500 active:scale-[0.98] cursor-pointer transition-all flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-5">
              <div className="bg-blue-100 dark:bg-blue-900/40 size-12 rounded-2xl flex items-center justify-center text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform">
                <FileText size={24} />
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800">
                Hạn chót 30/04
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold mb-2.5 text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
              Quyết toán Thuế TNCN
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
              Lộ trình 4 bước tự quyết toán online qua Cổng Thuế điện tử / eTax Mobile, cách xin hoàn thuế nộp thừa nhanh chóng.
            </p>
          </div>
          <div className="flex items-center text-xs sm:text-sm font-semibold text-blue-600 dark:text-blue-400 pt-4 border-t border-slate-100 dark:border-slate-700/60">
            <span>Xem quy trình hoàn thuế</span>
            <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      {/* FAQ Accordion Section */}
      <div className="bg-white dark:bg-slate-800/90 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700/80 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-700">
          <div className="size-10 rounded-2xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <HelpCircle size={22} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Câu hỏi thường gặp (FAQ)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Giải đáp nhanh các thắc mắc về thuế thu nhập cá nhân</p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {faqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="border border-slate-200/80 dark:border-slate-700/80 rounded-2xl overflow-hidden transition-all"
              >
                <button
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left font-semibold text-sm sm:text-base text-slate-800 dark:text-slate-100 flex justify-between items-center bg-slate-50/70 dark:bg-slate-800/50 hover:bg-slate-100/80 dark:hover:bg-slate-700/50 active:scale-[0.99] cursor-pointer transition-all"
                >
                  <span className="pr-4">{faq.q}</span>
                  <ChevronDown
                    size={18}
                    className={`shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-emerald-600 dark:text-emerald-400" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 py-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-800 border-t border-slate-100 dark:border-slate-700/70">
                    {faq.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
