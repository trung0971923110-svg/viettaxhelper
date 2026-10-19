"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { CircleNotch as Loader2 } from "@phosphor-icons/react";

export default function MainContainer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, loading } = useAuth();

  const isPublicPage = pathname === "/dang-nhap" || pathname === "/login";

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

  const isFullScreenPage =
    pathname === "/quan-ly-nhan-su" || pathname.startsWith("/quan-ly-nhan-su");

  if (isFullScreenPage) {
    return (
      <main className="flex-1 flex flex-col w-full h-[calc(100dvh-65px)] sm:h-[calc(100dvh-69px)] overflow-hidden p-0 m-0">
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col w-full mx-auto px-2.5 sm:px-4 lg:px-6 2xl:px-8 3xl:px-10 py-3 sm:py-4">
      {children}
    </main>
  );
}
