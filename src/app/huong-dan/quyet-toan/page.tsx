import Link from "next/link";
import { ArrowLeft, Calendar, FileText, CheckCircle } from "lucide-react";

export default function TaxSettlementGuidePage() {
  return (
    <div className="max-w-4xl mx-auto py-8">
      <Link href="/huong-dan" className="inline-flex items-center text-slate-500 hover:text-emerald-600 mb-6 font-medium transition-colors">
        <ArrowLeft size={16} className="mr-2" /> Quay lại Hướng dẫn
      </Link>
      
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 md:p-10">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-6">Quyết toán Thuế TNCN</h1>
        
        <div className="flex flex-col md:flex-row gap-6 mb-10">
          <div className="flex-1 bg-amber-50 dark:bg-amber-900/20 p-5 rounded-xl border border-amber-200 dark:border-amber-800/50">
            <div className="flex items-center text-amber-700 dark:text-amber-500 font-bold mb-2">
              <Calendar className="mr-2" size={20} />
              Hạn chót Ủy quyền (Qua công ty)
            </div>
            <p className="text-2xl font-extrabold text-amber-800 dark:text-amber-400">31/03 hàng năm</p>
            <p className="text-sm mt-1 text-amber-700/80 dark:text-amber-500/80">Áp dụng khi bạn chỉ có thu nhập từ 1 công ty duy nhất trong năm.</p>
          </div>
          
          <div className="flex-1 bg-emerald-50 dark:bg-emerald-900/20 p-5 rounded-xl border border-emerald-200 dark:border-emerald-800/50">
            <div className="flex items-center text-emerald-700 dark:text-emerald-500 font-bold mb-2">
              <Calendar className="mr-2" size={20} />
              Hạn chót Tự quyết toán (Cá nhân)
            </div>
            <p className="text-2xl font-extrabold text-emerald-800 dark:text-emerald-400">30/04 hàng năm</p>
            <p className="text-sm mt-1 text-emerald-700/80 dark:text-emerald-500/80">Áp dụng khi bạn có thu nhập từ 2 nơi trở lên hoặc tự quyết toán để hoàn thuế.</p>
          </div>
        </div>

        <div className="prose dark:prose-invert max-w-none">
          <h2 className="text-2xl font-bold mb-4">Các trường hợp cần Tự quyết toán</h2>
          <ul className="space-y-3 mb-8">
            <li className="flex items-start">
              <CheckCircle size={20} className="text-emerald-500 mr-3 mt-1 shrink-0" /> 
              <span>Có thu nhập từ tiền lương, tiền công từ <strong>hai nơi trở lên</strong> trong năm.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle size={20} className="text-emerald-500 mr-3 mt-1 shrink-0" /> 
              <span>Có số thuế nộp thừa và muốn yêu cầu <strong>hoàn thuế</strong> hoặc bù trừ vào kỳ khai thuế tiếp theo.</span>
            </li>
            <li className="flex items-start">
              <CheckCircle size={20} className="text-emerald-500 mr-3 mt-1 shrink-0" /> 
              <span>Chưa nộp đủ số thuế phải nộp trong năm.</span>
            </li>
          </ul>

          <h2 className="text-2xl font-bold mb-4">Hồ sơ Tự quyết toán Online (eTax)</h2>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-xl mb-8 border border-slate-200 dark:border-slate-700">
            <ul className="list-decimal pl-5 space-y-3 text-slate-700 dark:text-slate-300">
              <li><strong>Chứng từ khấu trừ thuế TNCN</strong> (Do các công ty bạn đã làm việc cấp).</li>
              <li><strong>Thư xác nhận thu nhập</strong> từ các tổ chức chi trả (nếu có).</li>
              <li>Bản sao Căn cước công dân.</li>
              <li>Tài khoản ngân hàng chính chủ (để nhận tiền hoàn thuế).</li>
              <li>Mật khẩu đăng nhập ứng dụng eTax Mobile hoặc Cổng thông tin điện tử Tổng cục Thuế (thuedientu.gdt.gov.vn).</li>
            </ul>
          </div>

          <div className="bg-blue-50 dark:bg-blue-900/20 p-5 rounded-xl border border-blue-200 dark:border-blue-800/50 text-blue-800 dark:text-blue-300">
            <h4 className="font-bold mb-1 flex items-center">
              <FileText className="mr-2" size={18} /> Mẹo nhỏ
            </h4>
            <p className="text-sm">Nếu số thuế nộp thừa và bạn muốn hoàn thuế, bạn có thể nộp hồ sơ quyết toán sau ngày 30/04 mà không bị phạt chậm nộp. Tuy nhiên, nếu bạn nộp thiếu thuế, bắt buộc phải nộp hồ sơ trước 30/04 để tránh tiền phạt chậm nộp.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
