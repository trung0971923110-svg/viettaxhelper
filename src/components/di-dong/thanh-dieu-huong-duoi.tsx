"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  CalendarCheck,
  Receipt,
  Wallet,
  Bell,
  User,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/dung-xac-thuc";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, isAdmin, isSuperAdmin } = useAuth();

  // Ẩn thanh bottom nav trên trang đăng nhập và màn hình Kiosk QR
  const isLoginPage =
    pathname === "/dang-nhap" ||
    pathname === "/login" ||
    pathname === "/quan-tri/diem-quet-qr" ||
    pathname.startsWith("/admin/qr-kiosk");
  if (isLoginPage) return null;

  // Thanh điều hướng đáy dành cho tài khoản dưới admin (hoặc tất cả nhân sự trên điện thoại & tablet)
  const isAccountBelowAdmin = !isAdmin && !isSuperAdmin;

  interface NavItem {
    id: string;
    label: string;
    href: string;
    icon: React.ElementType;
    active: boolean;
    badge?: string;
  }

  const NAV_ITEMS: NavItem[] = [
    {
      id: "home",
      label: "Trang chủ",
      href: "/",
      icon: House,
      active: pathname === "/",
    },
    {
      id: "attendance",
      label: "Chấm công",
      href: "/cham-cong",
      icon: CalendarCheck,
      active: pathname.startsWith("/cham-cong"),
    },
    {
      id: "payroll",
      label: "Bảng lương",
      href: "/bang-luong-hang-loat",
      icon: Receipt,
      active:
        pathname.startsWith("/bang-luong") ||
        pathname.startsWith("/phieu-luong") ||
        pathname.startsWith("/payroll"),
    },
    {
      id: "announcements",
      label: "Thông báo",
      href: "/thong-bao",
      icon: Bell,
      active: pathname.startsWith("/thong-bao"),
      badge: "Mới",
    },
    {
      id: "profile",
      label: "Cá nhân",
      href: "/quan-ly-nhan-su",
      icon: User,
      active: pathname.startsWith("/quan-ly-nhan-su"),
    },
  ];

  return (
    <div
      className={`print:hidden ${
        isAccountBelowAdmin ? "lg:hidden" : "md:hidden"
      } fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-1 sm:px-2 py-1 sm:py-1.5 safe-area-bottom`}
    >
      <div className="flex items-center justify-around w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex-1 flex flex-col items-center justify-center py-0.5 sm:py-1 min-h-[44px] min-w-0 rounded-xl focus-visible:ring-2 focus-visible:ring-slate-400 outline-none transition-all active:scale-95 ${
                item.active
                  ? "text-slate-900 dark:text-white font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
              }`}
            >
              <div className="relative">
                <Icon
                  size={21}
                  weight={item.active ? "fill" : "duotone"}
                  className={item.active ? "scale-110 transition-transform" : ""}
                />
                {item.badge && (
                  <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full text-[7px] min-[360px]:text-[8px] font-bold bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[9px] min-[360px]:text-[10px] mt-0.5 tracking-tight truncate max-w-full px-0.5">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
