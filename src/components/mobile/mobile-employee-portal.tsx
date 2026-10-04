"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  House,
  QrCode,
  CalendarCheck,
  Clock,
  Receipt,
  Wallet,
  IdentificationCard,
  CalendarPlus,
  Calculator,
  ChartBar,
  ShieldCheck,
  PiggyBank,
  Sparkle,
  BookOpenText,
  Compass,
  Gear,
  SignOut,
  Bell,
  CheckCircle,
  Megaphone,
  ClockCounterClockwise,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";
import QrScannerModal from "@/components/attendance/qr-scanner-modal";

export default function MobileEmployeePortal() {
  const { user, signOut, isAdmin, isSuperAdmin } = useAuth();
  const [currentDateStr, setCurrentDateStr] = useState("");
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);

  useEffect(() => {
    const now = new Date();
    const days = [
      "Chủ Nhật",
      "Thứ Hai",
      "Thứ Ba",
      "Thứ Tư",
      "Thứ Năm",
      "Thứ Sáu",
      "Thứ Bảy",
    ];
    const dayName = days[now.getDay()];
    const dateFormatted = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()}`;
    setCurrentDateStr(`${dayName}, ${dateFormatted}`);
  }, []);

  // Danh sách 16 chức năng cốt lõi (Lưới 4x4 chuẩn Mobile Portal như thiết kế)
  const PORTAL_ITEMS = [
    {
      id: "home",
      name: "Trang chủ",
      href: "/",
      icon: House,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/50",
    },
    {
      id: "qr",
      name: "Quét mã QR",
      href: "/admin/qr-kiosk",
      icon: QrCode,
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-50 dark:bg-indigo-950/50",
      badge: "Vào/Ra",
    },
    {
      id: "schedule",
      name: "Lịch làm việc",
      href: "/cham-cong",
      icon: CalendarCheck,
      color: "text-sky-600 dark:text-sky-400",
      bgColor: "bg-sky-50 dark:bg-sky-950/50",
    },
    {
      id: "attendance",
      name: isAdmin || isSuperAdmin || user?.role === "ACCOUNTANT" ? "Bảng chấm công" : "Lịch sử chấm công",
      href: "/cham-cong",
      icon: isAdmin || isSuperAdmin || user?.role === "ACCOUNTANT" ? Clock : ClockCounterClockwise,
      color: "text-blue-700 dark:text-blue-300",
      bgColor: "bg-blue-50 dark:bg-blue-950/50",
    },
    isAdmin || isSuperAdmin || user?.role === "ACCOUNTANT"
      ? {
          id: "payslip",
          name: "Bảng lương",
          href: "/bang-luong-hang-loat",
          icon: Receipt,
          color: "text-emerald-600 dark:text-emerald-400",
          bgColor: "bg-emerald-50 dark:bg-emerald-950/50",
          badge: "Quản lý",
        }
      : {
          id: "absence",
          name: "Chấm công vắng",
          href: "/cham-cong?tab=cham-cong-vang",
          icon: CalendarPlus,
          color: "text-rose-600 dark:text-rose-400",
          bgColor: "bg-rose-50 dark:bg-rose-950/50",
          badge: "Nghỉ phép",
        },
    {
      id: "advance",
      name: "Tạm ứng lương",
      href: "/tam-ung-luong",
      icon: Wallet,
      color: "text-emerald-700 dark:text-emerald-300",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/50",
    },
    {
      id: "profile",
      name: "Thông tin NV",
      href: "/quan-ly-nhan-su",
      icon: IdentificationCard,
      color: "text-cyan-600 dark:text-cyan-400",
      bgColor: "bg-cyan-50 dark:bg-cyan-950/50",
    },
    {
      id: "leave",
      name: "Đơn xin nghỉ",
      href: "/cham-cong",
      icon: CalendarPlus,
      color: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-950/50",
    },
    {
      id: "calc",
      name: "Tính Gross ⇄ Net",
      href: "/gross-net",
      icon: Calculator,
      color: "text-teal-600 dark:text-teal-400",
      bgColor: "bg-teal-50 dark:bg-teal-950/50",
    },
    {
      id: "income",
      name: "Nhật ký thu nhập",
      href: "/nhat-ky-thu-nhap",
      icon: ChartBar,
      color: "text-violet-600 dark:text-violet-400",
      bgColor: "bg-violet-50 dark:bg-violet-950/50",
    },
    {
      id: "deduction",
      name: "Tối ưu thuế",
      href: "/toi-uu-thue",
      icon: ShieldCheck,
      color: "text-indigo-600 dark:text-indigo-400",
      bgColor: "bg-indigo-50 dark:bg-indigo-950/50",
    },
    {
      id: "tax-reserve",
      name: "Dự phòng thuế",
      href: "/du-phong-thue",
      icon: PiggyBank,
      color: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-950/50",
    },
    {
      id: "ai",
      name: "Trợ lý AI",
      href: "/tro-ly-ai",
      icon: Sparkle,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/50",
      badge: "AI 2026",
    },
    {
      id: "announcements",
      name: "Thông báo",
      href: "/thong-bao",
      icon: Megaphone,
      color: "text-rose-600 dark:text-rose-400",
      bgColor: "bg-rose-50 dark:bg-rose-950/50",
      badge: "Mới",
    },
    {
      id: "guides",
      name: "Hướng dẫn thuế",
      href: "/huong-dan",
      icon: Compass,
      color: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/50",
    },
    {
      id: "settings",
      name: "Cài đặt",
      href: "/settings",
      icon: Gear,
      color: "text-slate-600 dark:text-slate-400",
      bgColor: "bg-slate-100 dark:bg-slate-800",
    },
  ];

  return (
    <div className="w-full max-w-md mx-auto min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col pb-24 font-sans select-none">
      {/* 1. HEADER NGƯỜI DÙNG & DOANH NGHIỆP */}
      <div className="bg-white dark:bg-slate-900 px-5 pt-4 pb-4 border-b border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 via-indigo-600 to-sky-500 text-white flex items-center justify-center font-bold text-base shadow-md shadow-blue-500/20">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : "NV"}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-1">
                  {user?.full_name || "Nhân viên"}
                </h2>
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {user?.role === "ACCOUNTANT"
                    ? "Kế toán"
                    : user?.role === "DEPARTMENT_HEAD"
                    ? "Trưởng phòng"
                    : "Nhân sự"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {user?.department || "Bộ phận vận hành"} • Mã: {user?.employee_code || "NV2026"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setIsQrScannerOpen(true)}
              className="p-2 rounded-xl text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer active:scale-90"
              title="Nhấn vào đây để quét mã QR Chấm công"
            >
              <QrCode size={22} weight="bold" />
            </button>
            <button
              onClick={() => signOut()}
              className="p-2 rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              title="Đăng xuất"
            >
              <SignOut size={20} />
            </button>
          </div>
        </div>

        {/* Thẻ trạng thái ca làm việc hôm nay */}
        <div className="mt-3.5 p-3 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-100 dark:border-blue-900/40 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-600 text-white rounded-lg">
              <CheckCircle size={14} weight="bold" />
            </span>
            <div>
              <p className="text-[11px] font-bold text-blue-950 dark:text-blue-200">
                Ca hành chính: 08:00 - 17:00
              </p>
              <p className="text-[10px] text-blue-700/80 dark:text-blue-400">
                {currentDateStr || "Hôm nay"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsQrScannerOpen(true)}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white rounded-xl text-xs font-bold shadow-sm shadow-blue-600/30 transition-all cursor-pointer flex items-center gap-1.5"
            title="Quét mã QR Chấm công"
          >
            <QrCode size={16} weight="bold" />
            <span>Quét mã QR</span>
          </button>
        </div>
      </div>

      {/* 2. LƯỚI 16 CHỨC NĂNG (4 CỘT CHUẨN XÁC THEO HÌNH ẢNH MẪU) */}
      <div className="px-3 py-5">
        <div className="grid grid-cols-4 gap-y-5 gap-x-2">
          {PORTAL_ITEMS.map((item) => {
            const Icon = item.icon;

            if (item.id === "qr") {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setIsQrScannerOpen(true)}
                  className="flex flex-col items-center text-center justify-start group cursor-pointer active:scale-90 transition-transform"
                >
                  {/* Khung Icon bo tròn */}
                  <div className="relative">
                    <div
                      className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl ${item.bgColor} ${item.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}
                    >
                      <Icon size={26} weight="duotone" />
                    </div>
                    {item.badge && (
                      <span className="absolute -top-1.5 -right-2 px-1 py-0.2 rounded-full text-[8px] font-bold bg-rose-500 text-white shadow-xs">
                        {item.badge}
                      </span>
                    )}
                  </div>

                  {/* Tên chức năng (1-2 dòng, rõ ràng, căn giữa) */}
                  <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 text-center leading-tight line-clamp-2 px-0.5">
                    {item.name}
                  </span>
                </button>
              );
            }

            return (
              <Link
                key={item.id}
                href={item.href}
                className="flex flex-col items-center text-center justify-start group cursor-pointer active:scale-90 transition-transform"
              >
                {/* Khung Icon bo tròn */}
                <div className="relative">
                  <div
                    className={`w-13 h-13 sm:w-14 sm:h-14 rounded-2xl ${item.bgColor} ${item.color} flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}
                  >
                    <Icon size={26} weight="duotone" />
                  </div>
                  {item.badge && (
                    <span className="absolute -top-1.5 -right-2 px-1 py-0.2 rounded-full text-[8px] font-bold bg-rose-500 text-white shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </div>

                {/* Tên chức năng (1-2 dòng, rõ ràng, căn giữa) */}
                <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 mt-1.5 text-center leading-tight line-clamp-2 px-0.5">
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* 3. MODAL QUÉT CAMERA QR CHẤM CÔNG TRỰC TIẾP */}
      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        currentUser={user}
      />
    </div>
  );
}
