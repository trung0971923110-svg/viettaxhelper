import type { Metadata } from "next";
import { Suspense } from "react";
import LoginPageContent from "./login-content";

export const metadata: Metadata = {
  title: "Đăng nhập & Đăng ký | VietTaxHelper",
  description:
    "Đăng nhập hoặc đăng ký tài khoản VietTaxHelper để đồng bộ đám mây dữ liệu tính thuế TNCN, bảng lương và kế hoạch tài chính cá nhân.",
};

export default function DangNhapPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3">
            <svg
              className="w-8 h-8 text-emerald-600 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <p className="text-sm text-slate-500">Đang tải trang đăng nhập...</p>
          </div>
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
