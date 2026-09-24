import Link from "next/link";
import { ArrowLeft, Calendar, FileText, CheckCircle2, AlertCircle, ArrowUpRight, HelpCircle } from "lucide-react";

export default function TaxSettlementGuidePage() {
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-6">
      {/* Back button */}
      <Link
        href="/huong-dan"
        className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors"
      >
        <ArrowLeft size={16} className="mr-2" /> Quay lại Hướng dẫn
      </Link>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 sm:p-10 space-y-8">
        {/* Title */}
        <div className="border-b border-slate-100 dark:border-slate-700 pb-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hướng dẫn Tự Quyết toán Thuế TNCN
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Tổng hợp các mốc thời gian pháp lý bắt buộc, hồ sơ hoàn thuế nộp thừa và quy trình nộp hồ sơ online 100% qua eTax Mobile.
          </p>
        </div>

        {/* 2 DEADLINE CARDS VỚI CONTRAST CHUẨN */}
        <div className="grid md:grid-cols-2 gap-5">
          <div className="bg-amber-50/70 dark:bg-amber-950/40 p-5 rounded-2xl border border-amber-200 dark:border-amber-800/60">
            <div className="flex items-center text-amber-800 dark:text-amber-400 font-bold text-sm mb-2">
              <Calendar className="mr-2 shrink-0" size={18} />
              <span>Hạn chót Ủy quyền (Qua công ty)</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-amber-900 dark:text-amber-300">31/03 hàng năm</p>
            <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-1 leading-relaxed">
              Áp dụng khi người lao động chỉ ký hợp đồng lao động ≥ 3 tháng tại 1 đơn vị duy nhất trong cả năm dương lịch.
            </p>
          </div>

          <div className="bg-emerald-50/70 dark:bg-emerald-950/40 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60">
            <div className="flex items-center text-emerald-800 dark:text-emerald-400 font-bold text-sm mb-2">
              <Calendar className="mr-2 shrink-0" size={18} />
              <span>Hạn chót Cá nhân tự quyết toán</span>
            </div>
            <p className="text-2xl sm:text-3xl font-black text-emerald-900 dark:text-emerald-300">30/04 hàng năm</p>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-1 leading-relaxed">
              Áp dụng khi có thu nhập từ 2 công ty trở lên hoặc có số thuế nộp thừa muốn làm thủ tục nhận lại tiền hoàn thuế.
            </p>
          </div>
        </div>

        {/* CÁC TRƯỜNG HỢP CẦN QUYẾT TOÁN */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Khi nào bạn bắt buộc phải Tự quyết toán?
          </h2>
          <div className="grid gap-3">
            {[
              "Có thu nhập tiền lương, tiền công từ hai công ty trở lên trong năm (không đủ điều kiện ủy quyền công ty).",
              "Có số tiền thuế đã nộp lớn hơn số thuế thực tế phải nộp và muốn hoàn tiền vào tài khoản ngân hàng.",
              "Có số thuế tạm nộp trong năm chưa đủ (nộp thiếu) và cần nộp bổ sung vào ngân sách nhà nước.",
            ].map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/60"
              >
                <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{item}</span>
              </div>
            ))}
          </div>
        </div>

        {/* HỒ SƠ CẦN CHUẨN BỊ */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
            Bộ hồ sơ cần chuẩn bị
          </h2>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-700">
            <ul className="space-y-3 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">1.</span>
                <span><strong>Chứng từ khấu trừ thuế TNCN điện tử:</strong> Yêu cầu bộ phận nhân sự/kế toán các công ty cấp file PDF có chữ ký số.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">2.</span>
                <span><strong>Thư xác nhận thu nhập (Mẫu 20/TXN-TNCN):</strong> Nếu có thu nhập vãng lai hoặc không ký hợp đồng dài hạn.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">3.</span>
                <span><strong>Tài khoản ngân hàng chính chủ:</strong> Cần trùng khớp họ tên với CCCD để nhận tiền hoàn thuế tự động.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0">4.</span>
                <span><strong>Tài khoản eTax Mobile / Thuế điện tử:</strong> Đăng nhập bằng tài khoản định danh điện tử VNeID Mức 2.</span>
              </li>
            </ul>
          </div>
        </div>

        {/* LƯU Ý HOÀN THUẾ vs NỘP THIẾU */}
        <div className="p-5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 flex items-start gap-3.5">
          <HelpCircle className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-blue-900 dark:text-blue-200 leading-relaxed space-y-1">
            <p className="font-bold text-blue-950 dark:text-blue-100">
              Lưu ý quan trọng về thời hạn hoàn thuế:
            </p>
            <p>
              Nếu bạn có <strong>số thuế nộp thừa (được nhận tiền hoàn)</strong>, pháp luật quy định bạn có thể nộp hồ sơ quyết toán <strong>bất kỳ lúc nào sau 30/04</strong> mà không bị phạt vi phạm hành chính hay chậm nộp.
            </p>
            <p>
              Ngược lại, nếu bạn <strong>nộp thiếu thuế</strong>, bắt buộc phải nộp hồ sơ và nộp tiền chậm nhất trước <strong>30/04</strong> để tránh bị phạt 0.03%/ngày tiền chậm nộp.
            </p>
          </div>
        </div>

        {/* NÚT LIÊN KẾT eTax */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <a
            href="https://canhan.gdt.gov.vn"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-sm transition-all shadow-sm flex items-center justify-center gap-2"
          >
            <span>Đăng nhập Cổng Thuế Điện Tử</span>
            <ArrowUpRight size={16} />
          </a>
          <Link
            href="/du-phong-thue"
            className="py-3 px-5 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-2xl font-semibold text-sm transition-colors text-center"
          >
            Mở bộ tính Dự phòng & Quyết toán thuế
          </Link>
        </div>
      </div>
    </div>
  );
}
