"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  CalendarCheck,
  Sparkle,
  Receipt,
  User,
  Clock,
  Bell,
  ClockCounterClockwise,
  Wallet,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, isAdmin, isSuperAdmin } = useAuth();

  // Ẩn thanh bottom nav trên trang đăng nhập
  const isLoginPage = pathname === "/dang-nhap" || pathname === "/login";
  if (isLoginPage) return null;

  // Thanh điều hướng đáy dành cho tài khoản dưới admin (hoặc tất cả nhân sự trên điện thoại)
  const isAccountBelowAdmin = !isAdmin && !isSuperAdmin;

  const NAV_ITEMS = [
    {
      id: "home",
      label: "Trang chủ",
      href: "/",
      icon: House,
      active: pathname === "/",
    },
    isAccountBelowAdmin
      ? {
          id: "attendance-history",
          label: "Lịch sử công",
          href: "/cham-cong",
          icon: ClockCounterClockwise,
          active: pathname.startsWith("/cham-cong"),
        }
      : {
          id: "attendance",
          label: "Chấm công",
          href: "/cham-cong",
          icon: CalendarCheck,
          active: pathname.startsWith("/cham-cong"),
        },
    {
      id: "announcements",
      label: "Thông báo",
      href: "/thong-bao",
      icon: Bell,
      active: pathname.startsWith("/thong-bao"),
      badge: "Mới",
    },
    isAccountBelowAdmin
      ? {
          id: "advance",
          label: "Tạm ứng EWA",
          href: "/tam-ung-luong",
          icon: Wallet,
          active: pathname.startsWith("/tam-ung-luong"),
        }
      : {
          id: "payroll",
          label: "Bảng lương",
          href: "/bang-luong-hang-loat",
          icon: Receipt,
          active: pathname.startsWith("/bang-luong-hang-loat"),
        },
    {
      id: "profile",
      label: "Cá nhân",
      href: isAccountBelowAdmin ? "/quan-ly-nhan-su" : "/settings",
      icon: User,
      active: pathname.startsWith("/quan-ly-nhan-su") || pathname.startsWith("/settings"),
    },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] px-2 py-1.5 safe-area-bottom">
      <div className="flex items-center justify-around max-w-md mx-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.id}
              href={item.href}
              className={`flex-1 flex flex-col items-center justify-center py-1 transition-all active:scale-95 ${
                item.active
                  ? "text-blue-600 dark:text-blue-400 font-bold"
                  : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium"
              }`}
            >
              <div className="relative">
                <Icon
                  size={22}
                  weight={item.active ? "fill" : "duotone"}
                  className={item.active ? "scale-110 transition-transform" : ""}
                />
                {item.badge && (
                  <span className="absolute -top-1 -right-2 px-1 py-0.2 rounded-full text-[8px] font-bold bg-rose-500 text-white shadow-xs">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
