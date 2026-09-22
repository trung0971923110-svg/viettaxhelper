"use client";

import Link from "next/link";
import { FileText, Users, HelpCircle, ArrowRight, ChevronDown } from "lucide-react";
import { useState } from "react";

export default function GuidePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      q: "Lương Gross và Net khác nhau như thế nào?",
      a: "Lương Gross là tổng thu nhập bạn được nhận trước khi trừ đi các khoản bảo hiểm và thuế TNCN. Lương Net là số tiền thực tế bạn nhận về tay sau khi đã trừ đi các khoản trên."
    },
    {
      q: "Người phụ thuộc bao gồm những ai?",
      a: "Người phụ thuộc bao gồm con cái (dưới 18 tuổi hoặc đang học đại học/khuyết tật), vợ/chồng không có khả năng lao động, cha mẹ già ngoài độ tuổi lao động không có thu nhập hoặc thu nhập dưới 1 triệu/tháng."
    },
    {
      q: "Mức giảm trừ gia cảnh hiện nay là bao nhiêu?",
      a: "Theo quy định hiện hành, mức giảm trừ cho bản thân là 11 triệu VNĐ/tháng (dự kiến 15.5 triệu vào cuối 2026) và mỗi người phụ thuộc là 4.4 triệu VNĐ/tháng (dự kiến 6.2 triệu vào cuối 2026)."
    }
  ];

  return (
    <div className="space-y-8 py-6 max-w-5xl mx-auto">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Hướng dẫn & Checklist</h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2">Các tài liệu tham khảo và thủ tục liên quan đến thuế TNCN</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Link href="/huong-dan/dang-ky-npt" className="group bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all flex flex-col justify-between h-full">
          <div>
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <Users size={24} />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">Đăng ký Người phụ thuộc</h3>
            <p className="text-slate-600 dark:text-slate-400 mb-4">Hướng dẫn hồ sơ, thủ tục và các bước để đăng ký người phụ thuộc nhằm giảm trừ thuế TNCN hợp pháp.</p>
          </div>
          <div className="flex items-center text-emerald-600 font-medium mt-auto">
            Xem chi tiết <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        <Link href="/huong-dan/quyet-toan" className="group bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 hover:shadow-md hover:border-emerald-500 transition-all flex flex-col justify-between h-full">
          <div>
            <div className="bg-emerald-100 dark:bg-emerald-900/30 w-12 h-12 rounded-xl flex items-center justify-center mb-4 text-emerald-600 dark:text-emerald-400">
              <FileText size={24} />
            </div>
            <h3 className="text-xl font-bold mb-2 text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">Quyết toán Thuế TNCN</h3>
            <p className="text-slate-600 dark:text-slate-400 mb-4">Các mốc thời gian quan trọng, giấy tờ cần chuẩn bị và quy trình tự quyết toán hoặc ủy quyền.</p>
          </div>
          <div className="flex items-center text-emerald-600 font-medium mt-auto">
            Xem chi tiết <ArrowRight size={16} className="ml-2 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>

      <div className="mt-12 bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-8">
        <div className="flex items-center mb-6">
          <HelpCircle className="text-emerald-600 mr-3" size={28} />
          <h2 className="text-2xl font-bold">Câu hỏi thường gặp</h2>
        </div>
        
        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <div key={idx} className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
              <button 
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-6 py-4 text-left font-semibold flex justify-between items-center bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                {faq.q}
                <ChevronDown size={20} className={`transform transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
              </button>
              {openFaq === idx && (
                <div className="px-6 py-4 text-slate-600 dark:text-slate-400 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
