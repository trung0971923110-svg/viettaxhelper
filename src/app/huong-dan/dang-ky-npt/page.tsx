import Link from "next/link";
import { ArrowLeft, CheckCircle2, Download, AlertTriangle, Info, FileSpreadsheet, ShieldCheck } from "lucide-react";

export default function DependentGuidePage() {
  return (
    <div className="max-w-4xl mx-auto py-8 space-y-6">
      {/* Breadcrumb Navigation */}
      <Link
        href="/huong-dan"
        className="inline-flex items-center text-sm font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 transition-colors"
      >
        <ArrowLeft size={16} className="mr-2" /> Quay lại Hướng dẫn
      </Link>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 sm:p-10 space-y-8">
        {/* Title Block */}
        <div className="border-b border-slate-100 dark:border-slate-700 pb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-xs font-semibold mb-3">
            <ShieldCheck size={14} />
            <span>Giảm trừ gia cảnh Luật 2026</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Hướng dẫn Đăng ký Người phụ thuộc (NPT)
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Đăng ký người phụ thuộc hợp pháp giúp giảm trừ <strong>4.4 triệu VNĐ/người/tháng</strong> theo quy định hiện hành (NQ 954/2020/UBTVQH14; dự thảo sửa đổi đề xuất 6.2 triệu VNĐ/tháng) trực tiếp vào thu nhập chịu thuế trước khi tính thuế lũy tiến.
          </p>
        </div>

        {/* CẢNH BÁO QUAN TRỌNG: TRÁNH BỊ PHẠT TRUY THU */}
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-start gap-3 text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-relaxed space-y-1">
            <p className="font-bold text-amber-950 dark:text-amber-100">
              Quy tắc vàng: 1 Người phụ thuộc chỉ được tính cho 1 Người nộp thuế!
            </p>
            <p>
              Nếu cha mẹ hoặc con cái đã được vợ/chồng hoặc anh/chị/em đăng ký giảm trừ, bạn <strong>tuyệt đối không được đăng ký trùng</strong>. Cơ quan thuế sẽ quét số CCCD trên hệ thống TMS và phạt truy thu thuế cùng tiền chậm nộp 0,03%/ngày.
            </p>
          </div>
        </div>

        {/* MỤC 1: ĐỐI TƯỢNG */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold flex items-center text-slate-900 dark:text-white">
            <span className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mr-3 text-sm font-bold">
              1
            </span>
            Đối tượng được xem là Người phụ thuộc
          </h2>
          <div className="grid gap-3 pt-1">
            {[
              "Con dưới 18 tuổi (tính đủ theo tháng khai sinh).",
              "Con từ 18 tuổi trở lên đang theo học đại học, cao đẳng, trung cấp... không có thu nhập hoặc thu nhập bình quân tháng trong năm không quá 1.000.000 VNĐ.",
              "Vợ/Chồng ngoài độ tuổi lao động (hoặc bị khuyết tật, mất khả năng lao động) không có thu nhập hoặc thu nhập dưới 1 triệu VNĐ/tháng.",
              "Cha đẻ, mẹ đẻ, cha mẹ vợ/chồng ngoài độ tuổi lao động (Nam ≥ 62 tuổi, Nữ ≥ 60 tuổi theo lộ trình) không có thu nhập hoặc thu nhập dưới 1 triệu VNĐ/tháng.",
            ].map((text, i) => (
              <div
                key={i}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/60"
              >
                <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* MỤC 2: HỒ SƠ CHUẨN BỊ */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold flex items-center text-slate-900 dark:text-white">
            <span className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mr-3 text-sm font-bold">
              2
            </span>
            Hồ sơ chứng minh người phụ thuộc
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                👶 Đối với con cái:
              </h3>
              <ul className="text-xs sm:text-sm space-y-2 text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>Bản sao Căn cước công dân hoặc Giấy khai sinh.</li>
                <li>Thẻ sinh viên / Giấy xác nhận đang theo học (nếu con trên 18 tuổi).</li>
                <li>Giấy xác nhận khuyết tật (nếu con bị tật nguyền không có khả năng lao động).</li>
              </ul>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                👴 Đối với Cha mẹ / Vợ chồng:
              </h3>
              <ul className="text-xs sm:text-sm space-y-2 text-slate-600 dark:text-slate-300 list-disc pl-5">
                <li>Bản sao CCCD gắn chip của người phụ thuộc.</li>
                <li>Giấy tờ chứng minh quan hệ (Giấy khai sinh của NNT hoặc Sổ hộ khẩu điện tử VNeID).</li>
                <li>Cam kết thu nhập bình quân không vượt quá 1 triệu đ/tháng (Mẫu 02/ĐK-NPT).</li>
              </ul>
            </div>
          </div>
        </div>

        {/* MỤC 3: TẢI BIỂU MẪU & CỔNG KHAI BÁO ONLINE */}
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold flex items-center text-slate-900 dark:text-white">
            <span className="w-7 h-7 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mr-3 text-sm font-bold">
              3
            </span>
            Khai báo Online hoặc Tải biểu mẫu
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <a
              href="https://canhan.gdt.gov.vn"
              target="_blank"
              rel="noopener noreferrer"
              className="p-4 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100/60 dark:hover:bg-emerald-900/40 transition-colors flex items-center gap-3.5 group"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Info size={20} />
              </div>
              <div>
                <p className="font-bold text-sm text-emerald-900 dark:text-emerald-200 group-hover:underline">
                  Đăng ký trực tiếp qua eTax ↗
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  Cổng thông tin canhan.gdt.gov.vn
                </p>
              </div>
            </a>

            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/40 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <FileSpreadsheet size={20} />
                </div>
                <div>
                  <p className="font-bold text-sm text-slate-900 dark:text-white">Mẫu 02/ĐK-NPT-TNCN</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Tờ khai đăng ký người phụ thuộc</p>
                </div>
              </div>
              <a
                href="https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-105-2020-TT-BTC-huong-dan-dang-ky-thue-446736.aspx"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-sm shrink-0"
              >
                <Download size={14} />
                <span>Xem mẫu</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
