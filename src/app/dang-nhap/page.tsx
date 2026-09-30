import type { Metadata } from "next";
import { Suspense } from "react";
import LoginPageContent from "./login-content";
import { CircleNotch as Loader2 } from "@phosphor-icons/react/dist/ssr";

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
            <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
            <p className="text-sm text-slate-500">Đang tải trang đăng nhập...</p>
          </div>
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
