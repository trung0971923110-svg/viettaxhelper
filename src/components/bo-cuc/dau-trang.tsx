"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  IconContext,
  Calculator,
  Table as FileSpreadsheet,
  CaretDown as ChevronDown,
  TrendUp as TrendingUp,
  ShieldCheck,
  Wallet,
  Stack as Layers,
  BookOpenText as BookOpen,
  UsersThree as Users,
  CheckCircle as CheckCircle2,
  Newspaper,
  Scales as Scale,
  Clock,
  Buildings as Building2,
  Shield,
  CalendarCheck as CalendarCheck2,
  Key as KeyRound,
  FileText,
  UserCheck,
  Megaphone,
  ClockCounterClockwise,
  Gear,
} from "@phosphor-icons/react";
import { QrCode } from "lucide-react";
import GuestModeToggle from "../dung-chung/chuyen-doi-che-do-khach";
import { useAuth } from "@/hooks/dung-xac-thuc";

export default function Header() {
  const pathname = usePathname();
  const { user, loading: authLoading, isSuperAdmin, isAccountant, isDeptHead, isEmployee, isAdmin } = useAuth();
  const canManagePayroll = isSuperAdmin || isAccountant || isAdmin || user?.role === "ADMIN" || user?.role === "SUPER_ADMIN" || user?.role === "ACCOUNTANT";
  const canAccessManagement = Boolean(
    isSuperAdmin ||
    isAdmin ||
    user?.role === "ADMIN" ||
    user?.role === "SUPER_ADMIN" ||
    user?.username === "admin" ||
    user?.employee_code === "ADMIN01"
  );
  const [mounted, setMounted] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"tools" | null>(null);

  const toolsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem("theme");
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      if (saved === "dark" || (saved === "system" && prefersDark)) {
        document.documentElement.classList.add("dark");
        document.documentElement.style.colorScheme = "dark";
      } else {
        document.documentElement.classList.remove("dark");
        document.documentElement.style.colorScheme = "light";
      }
    } catch {}
  }, []);

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        openDropdown === "tools" &&
        toolsDropdownRef.current &&
        !toolsDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenDropdown(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openDropdown]);

  // Đóng mobile menu khi chuyển trang
  useEffect(() => {
    setOpenDropdown(null);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  // Danh sách 4 công cụ thuế cốt lõi trong Dropdown (loại bỏ EWA vì đã có tab trực tiếp trên Header)
  const advancedTools = [
    {
      name: "Máy tính Thuế TNCN (Gross ⇄ Net)",
      href: "/tinh-thue-tncn",
      desc: "Quy đổi 2 chiều, phân rã 7 bậc thuế & xuất phiếu tính PDF",
      icon: Calculator,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      name: "Dự toán & Quyết toán Thuế năm",
      href: "/du-phong-thue",
      desc: "Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế",
      icon: TrendingUp,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      name: "Quản lý Người phụ thuộc & Giảm trừ",
      href: "/toi-uu-thue",
      desc: "Hồ sơ NPT, thước đo tiết kiệm thuế & chiến lược giảm trừ",
      icon: Users,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      name: "Thuế Thu nhập Vãng lai / Thời vụ",
      href: "/thue-vang-lai",
      desc: "Khấu trừ 10% - 20%, cam kết mẫu 08/CK-TNCN TT80/2021",
      icon: FileText,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
  ];

  // Danh sách lối tắt dịch vụ cá nhân dành cho Nhân viên (EMPLOYEE)
  const employeeNavItems = [
    {
      name: "Phiếu lương của tôi",
      href: "/bang-luong-hang-loat",
      desc: "Xem chi tiết lương Gross, Net, bảo hiểm & thuế TNCN",
      icon: FileText,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
    },
    {
      name: "Tạm ứng lương",
      href: "/tam-ung-luong",
      desc: "Hạn mức ứng lương linh hoạt theo ngày công thực tế",
      icon: Wallet,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
    },
    {
      name: "Lịch sử công",
      href: "/cham-cong",
      desc: "Tra cứu ca làm việc, giờ vào/ra & gửi giải trình công",
      icon: Clock,
      iconColor: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700",
    },
  ];

  const isPersonnelActive =
    canAccessManagement &&
    (pathname.startsWith("/quan-ly-nhan-su") ||
      pathname.startsWith("/quan-ly") ||
      pathname.startsWith("/admin"));

  const isSystemActive = canAccessManagement && pathname.startsWith("/he-thong");

  const isToolsActive = advancedTools.some((t) => isActive(t.href));

  const isLoginPage =
    pathname === "/dang-nhap" ||
    pathname === "/login" ||
    pathname === "/quan-tri/diem-quet-qr" ||
    pathname?.startsWith("/admin/qr-kiosk");
  if (isLoginPage) {
    return null;
  }

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 transition-all duration-200 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.03)]">
      <div className="w-full mx-auto px-3 sm:px-4 lg:px-5 2xl:px-8 3xl:px-10">
        <div className="flex justify-between h-16 sm:h-[4.25rem] items-center gap-2 xl:gap-3">
          
          {/* 1. Logo & Brand Identity */}
          <div className="flex-shrink-0 flex items-center">
            <Link href="/cham-cong" className="flex items-center gap-2 xl:gap-3 group focus:outline-none">
              <div className="relative flex items-center justify-center w-10 h-10 min-[360px]:w-11 min-[360px]:h-11 rounded-xl min-[360px]:rounded-2xl bg-slate-900 dark:bg-slate-800 text-white shadow-xs ring-1 ring-slate-900/10 dark:ring-slate-700/60 group-hover:scale-105 transition-all duration-200 shrink-0 overflow-hidden">
                <Calculator className="w-5 h-5 min-[360px]:w-6 min-[360px]:h-6 text-white" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-bold text-lg min-[360px]:text-xl 2xl:text-2xl tracking-tight leading-none text-slate-950 dark:text-white truncate">
                    VietTax<span className="text-emerald-600 dark:text-emerald-400 font-extrabold">Helper</span>
                  </span>
                  <span className="hidden min-[1380px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500" />
                    <span>2026</span>
                  </span>
                </div>
                <div className="hidden 2xl:flex items-center gap-1.5 mt-1">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
                    <span>Chuẩn Luật Thuế TNCN Mới Nhất</span>
                  </span>
                  <span className="hidden min-[1600px]:inline-block px-1.5 py-0.5 rounded text-[9.5px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 tracking-wider font-mono">
                    LIVE ERP
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* 2. Desktop Navigation Menu */}
          <nav className="hidden md:flex items-center justify-center gap-0.5 min-[1360px]:gap-1 min-w-0 flex-1 overflow-x-auto scrollbar-none">
            {/* Mục Bảng lương: Hiển thị cho TẤT CẢ các tài khoản */}
            <Link
              href="/bang-luong-hang-loat"
              className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                isActive("/bang-luong-hang-loat")
                  ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <FileSpreadsheet
                size={15}
                className={
                  isActive("/bang-luong-hang-loat")
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }
              />
              <span>Bảng lương</span>
              {canManagePayroll ? (
                <span className="hidden 2xl:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md">
                  Excel
                </span>
              ) : (
                <span className="hidden 2xl:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md">
                  Cá nhân
                </span>
              )}
            </Link>

            {/* Mục Chấm công */}
            <Link
              href="/cham-cong"
              className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                isActive("/cham-cong")
                  ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Clock
                size={15}
                className={
                  isActive("/cham-cong")
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }
              />
              <span>Chấm công</span>
            </Link>

            {/* Mục Tạm ứng lương: Hiển thị TRỰC TIẾP trên thanh menu header */}
            <Link
              href="/tam-ung-luong"
              className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                isActive("/tam-ung-luong")
                  ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Wallet
                size={15}
                className={
                  isActive("/tam-ung-luong")
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }
              />
              <span>Tạm ứng lương</span>
              <span className="hidden 2xl:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md">
                EWA
              </span>
            </Link>

            {/* MỤC QUẢN LÝ NHÂN SỰ (Link Trực Tiếp Trên Header - DÀNH CHO ADMIN) */}
            {canAccessManagement && (
              <Link
                href="/quan-ly-nhan-su"
                className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                  isPersonnelActive
                    ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Users
                  size={15}
                  className={
                    isPersonnelActive
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-slate-400"
                  }
                />
                <span>Tài khoản &amp; Nhân sự</span>
                <span className="hidden 2xl:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md">
                  Admin
                </span>
              </Link>
            )}

            {/* Dropdown: Công cụ nâng cao */}
            <div className="relative shrink-0" ref={toolsDropdownRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "tools" ? null : "tools")}
                className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                  isToolsActive || openDropdown === "tools"
                    ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <span>Công cụ thuế</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-200 ${
                    openDropdown === "tools" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Popover Card Công cụ */}
              {openDropdown === "tools" && (
                <div className="absolute top-full left-0 mt-2.5 w-84 p-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
                  <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Công cụ tài chính & tối ưu
                    </p>
                  </div>
                  <div className="space-y-1">
                    {advancedTools.map((tool) => {
                      const active = isActive(tool.href);
                      const Icon = tool.icon;
                      return (
                        <Link
                          key={tool.href}
                          href={tool.href}
                          onClick={() => setOpenDropdown(null)}
                          className={`flex items-start gap-3 p-2.5 rounded-2xl transition-all ${
                            active
                              ? "bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl shrink-0 ${tool.bgColor} ${tool.iconColor}`}
                          >
                            <Icon size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-xs font-bold leading-tight ${
                                active
                                  ? "text-slate-900 dark:text-white"
                                  : "text-slate-900 dark:text-white"
                              }`}
                            >
                              {tool.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                              {tool.desc}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* MỤC HỆ THỐNG ERP (Ca, Lịch trình, Ngày lễ & CSDL - DÀNH CHO ADMIN) */}
            {canAccessManagement && (
              <Link
                href="/he-thong"
                className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 active:scale-[0.98] ${
                  isSystemActive
                    ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Gear
                  size={15}
                  className={
                    isSystemActive
                      ? "text-slate-900 dark:text-white"
                      : "text-slate-500 dark:text-slate-400"
                  }
                />
                <span>Hệ thống</span>
                <span className="hidden 2xl:inline-flex px-1.5 py-0.5 text-[10px] font-bold bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-md">
                  ERP
                </span>
              </Link>
            )}

            {/* Link: Thông báo & Sự kiện Công ty */}
            <Link
              href="/thong-bao"
              className={`flex items-center gap-1 px-1.5 min-[1360px]:px-2 2xl:px-3 py-1.5 xl:py-2 rounded-xl text-[11px] min-[1360px]:text-xs 2xl:text-sm font-semibold whitespace-nowrap shrink-0 transition-all duration-150 ${
                isActive("/thong-bao")
                  ? "text-slate-900 dark:text-white bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Megaphone
                size={15}
                className={
                  isActive("/thong-bao")
                    ? "text-slate-900 dark:text-white"
                    : "text-slate-500 dark:text-slate-400"
                }
              />
              <span>Thông báo</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-500"></span>
              </span>
            </Link>
          </nav>

          {/* 3. Desktop Actions */}
          <div className="hidden md:flex items-center space-x-2 shrink-0">
            {canAccessManagement && (
              <Link
                href="/quan-tri/diem-quet-qr"
                target="_blank"
                rel="noopener noreferrer"
                title="Màn hình Dynamic QR Chấm công (Kiosk phát mã)"
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              >
                <QrCode size={18} />
              </Link>
            )}
            <GuestModeToggle />
          </div>

          {/* 4. Mobile Trigger: Đã gỡ bỏ nút hamburger theo yêu cầu người dùng */}
        </div>
      </div>

      </header>
    </IconContext.Provider>
  );
}
