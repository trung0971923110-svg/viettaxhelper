import Link from "next/link";
import { ArrowLeft, CheckCircle, Download } from "lucide-react";

export default function DependentGuidePage() {
  return (
    <div className="max-w-4xl mx-auto py-8">
      <Link href="/huong-dan" className="inline-flex items-center text-slate-500 hover:text-emerald-600 mb-6 font-medium transition-colors">
        <ArrowLeft size={16} className="mr-2" /> Quay lại Hướng dẫn
      </Link>
      
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-8 md:p-10">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-6">Hướng dẫn đăng ký Người phụ thuộc</h1>
        
        <div className="prose dark:prose-invert max-w-none">
          <p className="text-lg text-slate-600 dark:text-slate-400 mb-8">
            Việc đăng ký người phụ thuộc giúp bạn được giảm trừ gia cảnh khi tính thuế TNCN (Mức giảm trừ mới theo Luật 2026 dự kiến là 6.2 triệu VNĐ/người/tháng).
          </p>

          <h3 className="text-xl font-bold mb-4 flex items-center text-emerald-700 dark:text-emerald-400">
            <span className="bg-emerald-100 dark:bg-emerald-900 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">1</span>
            Đối tượng được xem là Người phụ thuộc
          </h3>
          <ul className="space-y-2 mb-8 list-none">
            <li className="flex"><CheckCircle size={20} className="text-emerald-500 mr-3 shrink-0" /> <span>Con cái dưới 18 tuổi.</span></li>
            <li className="flex"><CheckCircle size={20} className="text-emerald-500 mr-3 shrink-0" /> <span>Con từ 18 tuổi trở lên đang học đại học, cao đẳng... và không có thu nhập hoặc thu nhập dưới 1 triệu VNĐ/tháng.</span></li>
            <li className="flex"><CheckCircle size={20} className="text-emerald-500 mr-3 shrink-0" /> <span>Vợ/Chồng, Cha mẹ đẻ, Cha mẹ vợ/chồng ngoài độ tuổi lao động không có thu nhập hoặc dưới 1 triệu VNĐ/tháng.</span></li>
          </ul>

          <h3 className="text-xl font-bold mb-4 flex items-center text-emerald-700 dark:text-emerald-400">
            <span className="bg-emerald-100 dark:bg-emerald-900 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">2</span>
            Hồ sơ cần chuẩn bị
          </h3>
          <div className="bg-slate-50 dark:bg-slate-900/50 p-6 rounded-xl mb-8 border border-slate-200 dark:border-slate-700">
            <h4 className="font-semibold mb-2">Đối với con cái:</h4>
            <ul className="list-disc pl-5 mb-4 space-y-1 text-slate-600 dark:text-slate-400">
              <li>Bản sao Giấy khai sinh hoặc Căn cước công dân.</li>
              <li>Thẻ sinh viên / Giấy xác nhận của trường (nếu con trên 18 tuổi đang đi học).</li>
            </ul>
            
            <h4 className="font-semibold mb-2">Đối với Cha/Mẹ/Vợ/Chồng:</h4>
            <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
              <li>Bản sao Căn cước công dân.</li>
              <li>Giấy tờ chứng minh mối quan hệ (Sổ hộ khẩu / Giấy chứng nhận kết hôn / Giấy khai sinh của NNT).</li>
              <li>Mẫu 02/ĐK-NPT-TNCN.</li>
            </ul>
          </div>

          <h3 className="text-xl font-bold mb-4 flex items-center text-emerald-700 dark:text-emerald-400">
            <span className="bg-emerald-100 dark:bg-emerald-900 w-8 h-8 rounded-full flex items-center justify-center mr-3 text-sm">3</span>
            Biểu mẫu tải xuống
          </h3>
          <div className="flex flex-col sm:flex-row gap-4 mt-4">
            <button className="flex items-center justify-center px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium transition-colors border border-slate-200 dark:border-slate-700">
              <Download size={18} className="mr-2" />
              Mẫu 20-ĐK-TCT (ĐK Mã số thuế)
            </button>
            <button className="flex items-center justify-center px-4 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg font-medium transition-colors border border-slate-200 dark:border-slate-700">
              <Download size={18} className="mr-2" />
              Mẫu 02/ĐK-NPT-TNCN
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
