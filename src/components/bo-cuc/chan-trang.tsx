"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Footer() {
  const pathname = usePathname();
  if (
    pathname === "/dang-nhap" ||
    pathname === "/login" ||
    pathname === "/quan-ly-nhan-su" ||
    pathname.startsWith("/quan-ly-nhan-su") ||
    pathname === "/quan-tri/diem-quet-qr" ||
    pathname.startsWith("/admin/qr-kiosk")
  ) {
    return null;
  }

  return (
    <footer className="hidden md:block print:hidden bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/80 mt-auto transition-colors">
      <div className="w-full mx-auto py-8 px-3 sm:px-5 lg:px-6 2xl:px-8 3xl:px-10">
        <div className="md:flex md:items-center md:justify-between gap-6">
          {/* Quick Links */}
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 md:order-2">
            <Link
              href="/huong-dan"
              className="text-xs sm:text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors font-medium"
            >
              Hướng dẫn & FAQ
            </Link>
            <Link
              href="/huong-dan/dang-ky-npt"
              className="text-xs sm:text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors font-medium"
            >
              Đăng ký NPT
            </Link>
            <Link
              href="/huong-dan/quyet-toan"
              className="text-xs sm:text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors font-medium"
            >
              Quyết toán Thuế
            </Link>
            <Link
              href="/nhat-ky-thu-nhap"
              className="text-xs sm:text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors font-medium"
            >
              Nhật ký Thu nhập
            </Link>
          </div>

          {/* Legal and Disclaimer */}
          <div className="mt-6 md:mt-0 md:order-1 text-center md:text-left">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              &copy; 2026 VietTaxHelper. Trợ lý Thuế & Quản trị Thu nhập Cá nhân.
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Dữ liệu tính toán bám sát Luật Thuế TNCN sửa đổi 2025 (hiệu lực 2026) và quy định BHXH mới nhất.
            </p>
            <div className="flex flex-wrap justify-center md:justify-start items-center gap-2 mt-3">
              <span className="inline-flex items-center text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60 px-2.5 py-0.5 rounded-full font-medium">
                📈 SDG 8: Việc làm tốt & Tăng trưởng bền vững
              </span>
              <span className="inline-flex items-center text-[11px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/90 border border-slate-200/60 dark:border-slate-700/60 px-2.5 py-0.5 rounded-full font-medium">
                ⚖️ SDG 10: Giảm bất bình đẳng thu nhập
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
