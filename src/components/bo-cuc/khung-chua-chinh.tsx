"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { CircleNotch as Loader2 } from "@phosphor-icons/react";
import MobileBackHeader from "@/components/di-dong/thanh-tieu-de-di-dong";

export default function MainContainer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading, isAdmin, isSuperAdmin } = useAuth();

  const isPublicPage = pathname === "/dang-nhap" || pathname === "/login";
  const isAccountBelowAdmin = !isAdmin && !isSuperAdmin;

  // Bảo vệ client-side: Nếu chưa đăng nhập và không phải trang đăng nhập, chuyển hướng ngay về /dang-nhap
  useEffect(() => {
    if (!loading && !user && !isPublicPage) {
      const redirectUrl = `/dang-nhap?redirect=${encodeURIComponent(pathname)}`;
      window.location.href = redirectUrl;
    }
  }, [loading, user, isPublicPage, pathname]);

  // Nếu là trang yêu cầu đăng nhập mà người dùng chưa xác thực
  if (!isPublicPage && !user) {
    if (loading) {
      return (
        <main className="flex-1 flex flex-col items-center justify-center min-h-[60vh] w-full">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="size-8 text-emerald-600 animate-spin" />
            <p className="text-xs text-slate-500 font-medium">Đang kiểm tra quyền truy cập hệ thống...</p>
          </div>
        </main>
      );
    }
    return null;
  }

  const isKioskPage =
    pathname === "/quan-tri/diem-quet-qr" ||
    pathname.startsWith("/admin/qr-kiosk");

  if (isKioskPage) {
    return (
      <main className="flex-1 flex flex-col w-full max-w-full min-w-0 min-h-screen p-0 m-0 overflow-x-hidden">
        {children}
      </main>
    );
  }

  const isFullScreenPage =
    pathname === "/quan-ly-nhan-su" || pathname.startsWith("/quan-ly-nhan-su");

  if (isFullScreenPage) {
    return (
      <main className="flex-1 flex flex-col w-full min-h-[calc(100dvh-65px)] md:h-[calc(100dvh-69px)] overflow-y-auto md:overflow-hidden p-0 m-0 pb-16 md:pb-0">
        <Suspense fallback={null}>
          <div className="px-3 pt-2">
            <MobileBackHeader />
          </div>
        </Suspense>
        {children}
      </main>
    );
  }

  return (
    <main
      className={`flex-1 flex flex-col w-full mx-auto overflow-x-hidden px-2 min-[360px]:px-2.5 sm:px-4 lg:px-6 2xl:px-8 3xl:px-10 pt-2.5 sm:pt-4 ${
        isAccountBelowAdmin ? "pb-24 lg:pb-6" : "pb-20 md:pb-4"
      }`}
    >
      <Suspense fallback={null}>
        <MobileBackHeader />
      </Suspense>
      {children}
    </main>
  );
}
