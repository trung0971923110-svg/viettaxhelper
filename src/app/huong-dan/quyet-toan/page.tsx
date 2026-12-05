"use client";

import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  AlertTriangle,
  ArrowUpRight,
  Download,
  ShieldCheck,
  Building,
  UserCheck,
  Briefcase,
  Banknote,
  Scale,
  Calculator,
  Clock,
} from "lucide-react";
import { OFFICIAL_TAX_TEMPLATES } from "@/lib/tinh-thue/dong-co-toi-uu-thue";

export default function TaxSettlementGuidePage() {
  const handleDownloadTemplate = (templateId: string) => {
    const tpl = OFFICIAL_TAX_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const blob = new Blob([tpl.rawText], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = tpl.downloadFileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-4xl mx-auto py-6 sm:py-8 px-3.5 sm:px-6 space-y-5 sm:space-y-6 pb-28 sm:pb-12">
      {/* Breadcrumbs & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Link
            href="/huong-dan"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:border-emerald-300 transition-all shadow-2xs"
          >
            <ArrowLeft size={14} className="shrink-0" />
            <span>Quay lại Hướng dẫn</span>
          </Link>
          <Link
            href="/du-phong-thue"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 transition-all shadow-2xs"
          >
            <Calculator size={14} className="shrink-0" />
            <span>Bộ tính Quyết toán</span>
          </Link>
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Cẩm nang Quyết toán Thuế TNCN &bull; Luật Quản lý thuế số 38/2019/QH14
        </span>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-4 sm:p-8 space-y-6 sm:space-y-8">
        {/* Title */}
        <div className="border-b border-slate-100 dark:border-slate-700 pb-5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-xs font-bold mb-2.5 border border-emerald-200/60 dark:border-emerald-800/60">
            <ShieldCheck size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>Quy Trình Pháp Lý Quyết Toán Chuẩn Thuế Việt Nam</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hướng dẫn Tự Quyết toán Thuế TNCN
          </h1>
        </div>

        {/* 2 DEADLINE CARDS: DẠNG LƯỚI 2 CỘT SONG HÀNH ĐỐI CHIẾU TRÊN MOBILE */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
          {/* Thẻ 31/03: Ủy quyền Doanh nghiệp */}
          <div className="bg-amber-50/70 dark:bg-amber-950/40 p-3 sm:p-5 rounded-2xl border border-amber-200 dark:border-amber-800/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center text-amber-900 dark:text-amber-300 font-bold text-xs sm:text-sm mb-1.5 sm:mb-2">
                <Building className="mr-1.5 shrink-0 text-amber-700 dark:text-amber-400" size={16} />
                <span className="leading-tight">Hạn Ủy quyền (Qua công ty)</span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-amber-950 dark:text-amber-200 font-mono tracking-tight">
                31/03 hàng năm
              </p>
              <p className="text-[11px] sm:text-xs text-amber-900/90 dark:text-amber-200/90 mt-1.5 sm:mt-2 leading-relaxed">
                Áp dụng khi người lao động chỉ ký hợp đồng lao động &ge; 3 tháng tại 1 đơn vị duy nhất trong cả năm dương lịch và thực tế đang làm việc tại thời điểm ủy quyền.
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-amber-200/60 dark:border-amber-800/40">
              <span className="text-[10px] sm:text-[11px] font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
                ✓ Doanh nghiệp quyết toán thay
              </span>
            </div>
          </div>

          {/* Thẻ 30/04: Cá nhân tự quyết toán */}
          <div className="bg-emerald-50/70 dark:bg-emerald-950/40 p-3 sm:p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex flex-col justify-between">
            <div>
              <div className="flex items-center text-emerald-900 dark:text-emerald-300 font-bold text-xs sm:text-sm mb-1.5 sm:mb-2">
                <UserCheck className="mr-1.5 shrink-0 text-emerald-700 dark:text-emerald-400" size={16} />
                <span className="leading-tight">Hạn Cá nhân tự quyết toán</span>
              </div>
              <p className="text-xl sm:text-3xl font-black text-emerald-950 dark:text-emerald-200 font-mono tracking-tight">
                30/04 hàng năm
              </p>
              <p className="text-[11px] sm:text-xs text-emerald-900/90 dark:text-emerald-200/90 mt-1.5 sm:mt-2 leading-relaxed">
                Áp dụng khi có thu nhập từ 2 công ty trở lên hoặc có số thuế nộp thừa muốn làm thủ tục nhận lại tiền hoàn thuế trực tiếp vào tài khoản ngân hàng.
              </p>
            </div>
            <div className="mt-2.5 pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40">
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-800 dark:text-emerald-300 inline-flex items-center gap-1">
                ✓ Tự nộp online qua eTax Mobile
              </span>
            </div>
          </div>
        </div>

        {/* CÁC TRƯỜNG HỢP CẦN QUYẾT TOÁN (PHÂN TẦNG ICON & Ý NGHĨA RÕ RỆT) */}
        <div className="space-y-3.5">
          <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <UserCheck size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Khi nào bạn bắt buộc phải Tự quyết toán?</span>
          </h2>
          <div className="grid gap-2.5 sm:gap-3">
            {/* Trường hợp 1: Thu nhập 2 nơi */}
            <div className="flex items-start gap-3 p-3 sm:p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/60">
              <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                <Briefcase size={16} />
              </div>
              <div className="space-y-0.5 text-xs sm:text-sm">
                <span className="font-bold uppercase tracking-wider text-[11px] text-blue-700 dark:text-blue-300 block">
                  Thu nhập đa nguồn
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Có thu nhập tiền lương, tiền công từ hai công ty trở lên trong năm (không đủ điều kiện ủy quyền công ty quyết toán thay).
                </p>
              </div>
            </div>

            {/* Trường hợp 2: Hoàn thuế nộp thừa */}
            <div className="flex items-start gap-3 p-3 sm:p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-800/50">
              <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <Banknote size={16} />
              </div>
              <div className="space-y-0.5 text-xs sm:text-sm">
                <span className="font-bold uppercase tracking-wider text-[11px] text-emerald-700 dark:text-emerald-300 block">
                  Được hoàn tiền nộp thừa
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Có số tiền thuế đã nộp lớn hơn số thuế thực tế phải nộp và muốn hoàn tiền nộp thừa về tài khoản ngân hàng cá nhân.
                </p>
              </div>
            </div>

            {/* Trường hợp 3: Nộp thiếu thuế */}
            <div className="flex items-start gap-3 p-3 sm:p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/70 dark:border-amber-800/50">
              <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle size={16} />
              </div>
              <div className="space-y-0.5 text-xs sm:text-sm">
                <span className="font-bold uppercase tracking-wider text-[11px] text-amber-800 dark:text-amber-300 block">
                  Bắt buộc nộp bổ sung
                </span>
                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  Có số thuế tạm nộp trong năm chưa đủ (nộp thiếu) và cần nộp bổ sung vào ngân sách nhà nước trước thời hạn quy định.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* BỘ HỒ SƠ CẦN CHUẨN BỊ (INTERACTIVE DOCUMENT CARDS) */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText size={18} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <span>Bộ hồ sơ cần chuẩn bị</span>
            </h2>
            <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
              4 tài liệu bắt buộc
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {/* Thẻ 1 */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between space-y-2.5">
              <div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-[10px] font-black">1</span>
                  <span>Chứng từ khấu trừ thuế TNCN điện tử</span>
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Liên hệ bộ phận Kế toán / Nhân sự của tất cả các công ty bạn đã làm việc trong năm để cấp file PDF chứng từ khấu trừ có ký số điện tử.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800 px-2 py-1 rounded-lg border border-slate-200/70 dark:border-slate-700/60 w-fit">
                <Clock size={11} className="text-amber-500" />
                <span>Yêu cầu DN cấp chậm nhất ngày 15/03</span>
              </span>
            </div>

            {/* Thẻ 2 */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between space-y-2.5">
              <div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-[10px] font-black">2</span>
                  <span>Thư xác nhận thu nhập / Mẫu 08/UQ</span>
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Nếu ủy quyền qua DN: Dùng Mẫu 08/UQ-QTT-TNCN. Nếu có thu nhập vãng lai: Xin Thư xác nhận thu nhập (Mẫu 20/TXN-TNCN).
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadTemplate("mau-08-uq-qtt")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-emerald-300/80 dark:border-emerald-700/80 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
              >
                <Download size={13} className="shrink-0" />
                <span>Tải Mẫu 08/UQ-QTT (.doc)</span>
              </button>
            </div>

            {/* Thẻ 3 */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between space-y-2.5">
              <div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-[10px] font-black">3</span>
                  <span>Cam kết thu nhập NPT (Mẫu 08/CK)</span>
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Bản cam kết người phụ thuộc có thu nhập bình quân tháng không vượt quá 1.000.000 đồng theo quy định Thông tư 80/2021.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadTemplate("mau-08-ck-npt")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs border border-emerald-300/80 dark:border-emerald-700/80 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
              >
                <Download size={13} className="shrink-0" />
                <span>Tải Mẫu 08/CK-TNCN (.doc)</span>
              </button>
            </div>

            {/* Thẻ 4 */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-700 flex flex-col justify-between space-y-2.5">
              <div>
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-[10px] font-black">4</span>
                  <span>Tài khoản ngân hàng &amp; eTax Mobile</span>
                </span>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                  Tài khoản ngân hàng chính chủ trùng CCCD nhận tiền hoàn thuế tự động; Tài khoản VNeID Mức 2 để đăng nhập ứng dụng eTax Mobile.
                </p>
              </div>
              <a
                href="https://canhan.gdt.gov.vn"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
              >
                <span>Mở Cổng Thuế Điện Tử</span>
                <ArrowUpRight size={13} className="shrink-0" />
              </a>
            </div>
          </div>
        </div>

        {/* LƯU Ý HOÀN THUẾ vs NỘP THIẾU (CẢNH BÁO PHÁP LÝ RÕ RÀNG VỚI ICON SCALE) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-300/80 dark:border-amber-800/70 flex items-start gap-3">
          <Scale className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed space-y-2.5">
            <p className="font-bold text-amber-950 dark:text-amber-100 text-xs sm:text-sm">
              Lưu ý đặc biệt quan trọng về chế tài chậm nộp &amp; thời hạn hoàn thuế:
            </p>
            <div className="space-y-2 text-xs sm:text-sm">
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 shrink-0 mt-1.5"></span>
                <p>
                  <strong className="text-emerald-800 dark:text-emerald-300">Trường hợp hoàn thuế (nộp thừa):</strong> Pháp luật về quản lý thuế quy định bạn có thể nộp hồ sơ quyết toán <span className="font-bold underline">bất kỳ lúc nào sau ngày 30/04</span> (thậm chí nhiều năm sau) mà <strong className="text-emerald-800 dark:text-emerald-300">tuyệt đối không bị xử phạt vi phạm hành chính</strong> hay phạt chậm nộp.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 dark:bg-rose-400 shrink-0 mt-1.5"></span>
                <p>
                  <strong className="text-rose-800 dark:text-rose-300">Trường hợp nộp thiếu thuế (phải nộp thêm):</strong> Bắt buộc phải hoàn thành nộp tờ khai và nộp số thuế còn thiếu vào ngân sách chậm nhất trước <span className="font-bold underline">30/04</span>. Nếu quá hạn sẽ bị tính tiền phạt chậm nộp <span className="font-black text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/80 px-1 py-0.5 rounded">0.03%/ngày</span> trên số tiền thuế chậm nộp.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* NÚT LIÊN KẾT eTax & BỘ TÍNH */}
        <div className="pt-2 flex flex-col sm:flex-row gap-3">
          <a
            href="https://canhan.gdt.gov.vn"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-bold text-xs sm:text-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
          >
            <span>Đăng nhập Cổng Thuế Điện Tử (gdt.gov.vn)</span>
            <ArrowUpRight size={16} />
          </a>
          <Link
            href="/du-phong-thue"
            className="w-full py-3 px-4 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-2xl font-bold text-xs sm:text-sm transition-colors text-center inline-flex items-center justify-center gap-2"
          >
            <Calculator size={16} className="text-purple-600 dark:text-purple-400 shrink-0" />
            <span>Mở bộ tính Dự phòng &amp; Quyết toán thuế</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
