import Link from "next/link";

export default function Footer() {
  return (
    <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 mt-auto">
      <div className="max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
        <div className="md:flex md:items-center md:justify-between">
          <div className="flex justify-center space-x-6 md:order-2">
            <Link href="#" className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300">
              Giới thiệu
            </Link>
            <Link href="#" className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300">
              Bảo mật
            </Link>
            <Link href="#" className="text-slate-400 hover:text-slate-500 dark:hover:text-slate-300">
              Liên hệ
            </Link>
          </div>
          <div className="mt-8 md:mt-0 md:order-1">
            <p className="text-center text-sm text-slate-500 dark:text-slate-400">
              &copy; 2026 VietTaxHelper. Bảo lưu mọi quyền.
            </p>
            <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-2">
              Dữ liệu được tính toán dựa trên Luật Thuế TNCN 2025 (hiệu lực 2026).
            </p>
            <div className="flex justify-center items-center space-x-4 mt-4">
              <span className="flex items-center text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                📈 SDG 8: Việc làm tốt & Tăng trưởng
              </span>
              <span className="flex items-center text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded">
                ⚖️ SDG 10: Giảm bất bình đẳng
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
