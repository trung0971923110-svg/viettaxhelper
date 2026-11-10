"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  IconContext,
  List as Menu,
  X,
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
  ArrowRight,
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"tools" | null>(null);

  const toolsDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    document.documentElement.classList.remove("dark");
    try {
      localStorage.removeItem("theme");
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
        setIsMobileMenuOpen(false);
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
    setIsMobileMenuOpen(false);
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
      iconColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/60",
    },
    {
      name: "Dự toán & Quyết toán Thuế năm",
      href: "/du-phong-thue",
      desc: "Lũy kế 12 tháng, đối soát nộp thừa/thiếu & hoàn thuế",
      icon: TrendingUp,
      iconColor: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-950/60",
    },
    {
      name: "Quản lý Người phụ thuộc & Giảm trừ",
      href: "/toi-uu-thue",
      desc: "Hồ sơ NPT, thước đo tiết kiệm thuế & chiến lược giảm trừ",
      icon: Users,
      iconColor: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      name: "Thuế Thu nhập Vãng lai / Thời vụ",
      href: "/thue-vang-lai",
      desc: "Khấu trừ 10% - 20%, cam kết mẫu 08/CK-TNCN TT80/2021",
      icon: FileText,
      iconColor: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-950/60",
    },
  ];

  // Danh sách lối tắt dịch vụ cá nhân dành cho Nhân viên (EMPLOYEE)
  const employeeNavItems = [
    {
      name: "Phiếu lương của tôi",
      href: "/bang-luong-hang-loat",
      desc: "Xem chi tiết lương Gross, Net, bảo hiểm & thuế TNCN",
      icon: FileText,
      iconColor: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      name: "Tạm ứng lương",
      href: "/tam-ung-luong",
      desc: "Hạn mức ứng lương linh hoạt theo ngày công thực tế",
      icon: Wallet,
      iconColor: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-950/60",
    },
    {
      name: "Lịch sử công",
      href: "/cham-cong",
      desc: "Tra cứu ca làm việc, giờ vào/ra & gửi giải trình công",
      icon: Clock,
      iconColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/60",
    },
  ];

  const isPersonnelActive =
    canAccessManagement &&
    (pathname.startsWith("/quan-ly-nhan-su") ||
      pathname.startsWith("/quan-ly") ||
      pathname.startsWith("/admin"));

  const isSystemActive = canAccessManagement && pathname.startsWith("/he-thong");

  const isToolsActive = advancedTools.some((t) => isActive(t.href));

  const isLoginPage = pathname === "/dang-nhap" || pathname === "/login";
  if (isLoginPage) {
    return null;
  }

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 transition-all duration-200 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.03)]">
      <div className="w-full mx-auto px-3 sm:px-5 lg:px-6 2xl:px-8 3xl:px-10">
        <div className="flex justify-between h-16 sm:h-[4.25rem] items-center gap-3">
          
          {/* 1. Logo & Brand Identity */}
          <div className="flex-shrink-0 flex items-center">
            <Link href="/cham-cong" className="flex items-center gap-2.5 sm:gap-3.5 group focus:outline-none">
              <div className="relative flex items-center justify-center w-10 h-10 min-[360px]:w-11 sm:w-12 min-[360px]:h-11 sm:h-12 rounded-xl min-[360px]:rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white shadow-[0_4px_20px_rgba(16,185,129,0.38)] ring-2 ring-emerald-400/40 dark:ring-emerald-400/50 group-hover:scale-105 group-hover:shadow-[0_6px_28px_rgba(16,185,129,0.6)] group-hover:ring-emerald-400/70 transition-all duration-300 shrink-0 overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none" />
                <Calculator className="w-5 h-5 min-[360px]:w-6 sm:w-6.5 min-[360px]:h-6 sm:h-6.5 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.25)]" />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-black text-lg min-[360px]:text-2xl sm:text-[1.75rem] tracking-tight leading-none text-slate-950 dark:text-white drop-shadow-xs dark:drop-shadow-[0_2px_14px_rgba(255,255,255,0.25)] truncate">
                    VietTax<span className="bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 dark:from-emerald-400 dark:via-teal-300 dark:to-cyan-300 bg-clip-text text-transparent font-black drop-shadow-[0_0_22px_rgba(16,185,129,0.5)] dark:drop-shadow-[0_0_30px_rgba(52,211,153,0.65)]">Helper</span>
                  </span>
                  <span className="hidden min-[380px]:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black font-mono tracking-wider bg-emerald-500/15 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-300 border border-emerald-400/60 dark:border-emerald-500/60 shadow-[0_0_12px_rgba(16,185,129,0.3)] group-hover:shadow-[0_0_18px_rgba(16,185,129,0.5)] transition-all shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_6px_#10b981]" />
                    <span>2026</span>
                  </span>
                </div>
                <div className="hidden sm:flex items-center gap-1.5 mt-1">
                  <span className="text-[11px] sm:text-[11.5px] font-bold text-slate-700 dark:text-slate-200 tracking-wide flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0 shadow-[0_0_4px_#10b981]" />
                    <span>Chuẩn Luật Thuế TNCN Mới Nhất</span>
                  </span>
                  <span className="hidden xl:inline-block px-1.5 py-0.5 rounded text-[9.5px] font-extrabold uppercase bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 tracking-wider font-mono">
                    LIVE ERP
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* 2. Desktop Navigation Menu */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5">
            {/* Mục Bảng lương: Hiển thị cho TẤT CẢ các tài khoản */}
            <Link
              href="/bang-luong-hang-loat"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                isActive("/bang-luong-hang-loat")
                  ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <FileSpreadsheet
                size={16}
                className={
                  isActive("/bang-luong-hang-loat")
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-emerald-500/70 dark:text-emerald-400/70"
                }
              />
              <span>Bảng lương</span>
              {canAccessManagement ? (
                <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 rounded-md">
                  Excel
                </span>
              ) : (
                <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-md">
                  Cá nhân
                </span>
              )}
            </Link>

            {/* Mục Chấm công */}
            <Link
              href="/cham-cong"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                isActive("/cham-cong")
                  ? "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/70 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Clock
                size={16}
                className={
                  isActive("/cham-cong")
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-slate-400 dark:text-slate-500"
                }
              />
              <span>Chấm công</span>
            </Link>

            {/* Mục Tạm ứng lương: Hiển thị TRỰC TIẾP trên thanh menu header */}
            <Link
              href="/tam-ung-luong"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                isActive("/tam-ung-luong")
                  ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 border border-amber-200/70 dark:border-amber-800/70 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Wallet
                size={16}
                className={
                  isActive("/tam-ung-luong")
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-amber-500/70 dark:text-amber-400/70"
                }
              />
              <span>Tạm ứng lương</span>
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 rounded-md">
                EWA
              </span>
            </Link>

            {/* MỤC QUẢN LÝ NHÂN SỰ (Link Trực Tiếp Trên Header - DÀNH CHO ADMIN) */}
            {canAccessManagement && (
              <Link
                href="/quan-ly-nhan-su"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                  isPersonnelActive
                    ? "text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/70 border border-purple-200/70 dark:border-purple-800/70 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Users
                  size={16}
                  className={
                    isPersonnelActive
                      ? "text-purple-600 dark:text-purple-400"
                      : "text-purple-500/80 dark:text-purple-400/80"
                  }
                />
                <span>Tài khoản &amp; Nhân sự</span>
                <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 rounded-md">
                  Admin
                </span>
              </Link>
            )}

            {/* Dropdown: Công cụ nâng cao */}
            <div className="relative" ref={toolsDropdownRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "tools" ? null : "tools")}
                className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                  isToolsActive || openDropdown === "tools"
                    ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70"
                    : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <span>Công cụ thuế</span>
                <ChevronDown
                  size={14}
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
                              ? "bg-emerald-50/80 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/80"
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
                                  ? "text-emerald-700 dark:text-emerald-300"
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
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                  isSystemActive
                    ? "text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/70 dark:border-indigo-800/70 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Gear
                  size={16}
                  className={
                    isSystemActive
                      ? "text-indigo-600 dark:text-indigo-400"
                      : "text-indigo-500/80 dark:text-indigo-400/80"
                  }
                />
                <span>Hệ thống</span>
                <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 rounded-md">
                  ERP
                </span>
              </Link>
            )}

            {/* Link: Thông báo & Sự kiện Công ty (ẩn tại trang /admin/qr-kiosk) */}
            {!pathname?.startsWith("/admin/qr-kiosk") && (
              <Link
                href="/thong-bao"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                  isActive("/thong-bao")
                    ? "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/70 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Megaphone
                  size={16}
                  className={
                    isActive("/thong-bao")
                      ? "text-blue-600 dark:text-blue-400"
                      : "text-blue-500/70 dark:text-blue-400/70"
                  }
                />
                <span>Thông báo</span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                </span>
              </Link>
            )}
          </nav>

          {/* 3. Desktop Actions */}
          <div className="hidden md:flex items-center space-x-2">
            {canAccessManagement && (
              <Link
                href="/admin/qr-kiosk"
                target="_blank"
                rel="noopener noreferrer"
                title="Màn hình Dynamic QR Chấm công (Kiosk phát mã)"
                className="p-2 rounded-xl text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/60 border border-slate-200/70 dark:border-slate-700/70 transition-colors cursor-pointer"
              >
                <QrCode size={18} />
              </Link>
            )}
            <GuestModeToggle />
          </div>

          {/* 4. Mobile Trigger Buttons */}
          <div className="flex items-center lg:hidden space-x-1.5">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label={isMobileMenuOpen ? "Đóng menu điều hướng" : "Mở menu điều hướng"}
              className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 focus:outline-none transition-colors"
            >
              {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </div>

      {/* 5. Mobile Drawer Menu */}
      {isMobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl shadow-2xl animate-in slide-in-from-top-2 duration-200 max-h-[calc(100vh-4.25rem)] overflow-y-auto">
          <div className="px-4 py-4 flex flex-col gap-4">
            
            {/* PHÂN HỆ QUẢN LÝ NHÂN SỰ (Chỉ dành cho Admin/SuperAdmin) */}
            {canAccessManagement && (
              <div className="flex flex-col gap-1.5">
                <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400">
                  Quản trị hệ thống
                </p>
                <Link
                  href="/quan-ly-nhan-su"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    isActive("/quan-ly-nhan-su")
                      ? "bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80 font-bold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-purple-100/70 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400">
                      <Users size={18} />
                    </div>
                    <div className="flex flex-col">
                      <span className="leading-tight font-bold">Tài khoản &amp; Nhân sự</span>
                      <span className="text-[10px] text-slate-400 font-normal">Quản lý hồ sơ nhân viên, phân quyền &amp; chấm công</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-full bg-purple-100 dark:bg-purple-900/80 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80">
                    {isSuperAdmin ? "SUPER_ADMIN" : "ADMIN"}
                  </span>
                </Link>

                <Link
                  href="/he-thong"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    isActive("/he-thong")
                      ? "bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80 font-bold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-indigo-100/70 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
                      <Gear size={18} />
                    </div>
                    <div className="flex flex-col">
                      <span className="leading-tight font-bold">Cấu hình Hệ thống</span>
                      <span className="text-[10px] text-slate-400 font-normal">Khai báo ca, lịch trình, ngày lễ &amp; CSDL</span>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-full bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 border border-indigo-200/80 dark:border-indigo-800/80">
                    ERP
                  </span>
                </Link>
              </div>
            )}

            {/* NHÓM 2: TÍNH TOÁN CỐT LÕI */}
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Tính toán cốt lõi
              </p>
              <div className="flex flex-col gap-1">
                <Link
                  href="/bang-luong-hang-loat"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    isActive("/bang-luong-hang-loat")
                      ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 font-bold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-emerald-100/70 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
                      <FileSpreadsheet size={18} />
                    </div>
                    <span>{canAccessManagement ? "Bảng lương Doanh nghiệp" : "Bảng lương cá nhân"}</span>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-md">
                    {canAccessManagement ? "Excel" : "Cá nhân"}
                  </span>
                </Link>

                <Link
                  href="/cham-cong"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    isActive("/cham-cong")
                      ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80 font-bold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-blue-100/70 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                      <Clock size={18} />
                    </div>
                    <span>Chấm công</span>
                  </div>
                  <ArrowRight size={14} className="text-slate-400" />
                </Link>

                <Link
                  href="/tam-ung-luong"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                    isActive("/tam-ung-luong")
                      ? "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80 font-bold"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-amber-100/70 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400">
                      <Wallet size={18} />
                    </div>
                    <span>Tạm ứng lương (EWA)</span>
                  </div>
                  <ArrowRight size={14} className="text-slate-400" />
                </Link>
              </div>
            </div>

            {/* NHÓM 3: CÔNG CỤ TÀI CHÍNH NÂNG CAO */}
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Công cụ nâng cao
              </p>
              <div className="flex flex-col gap-1">
                {advancedTools.map((tool) => {
                  const active = isActive(tool.href);
                  const Icon = tool.icon;
                  return (
                    <Link
                      key={tool.href}
                      href={tool.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${tool.bgColor} ${tool.iconColor}`}>
                          <Icon size={16} />
                        </div>
                        <span>{tool.name}</span>
                      </div>
                      <ArrowRight size={14} className="text-slate-400" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* NHÓM 4: THÔNG TIN & THÔNG BÁO */}
            {!pathname?.startsWith("/admin/qr-kiosk") && (
              <div className="flex flex-col gap-1.5">
                <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Thông tin &amp; Sự kiện
                </p>
                <div className="flex flex-col gap-1">
                  <Link
                    href="/thong-bao"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                      isActive("/thong-bao")
                        ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-blue-100/70 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                        <Megaphone size={18} />
                      </div>
                      <span>Thông báo &amp; Sự kiện</span>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-md flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-ping"></span>
                      Mới
                    </span>
                  </Link>
                </div>
              </div>
            )}

            {/* Chân trang Mobile Drawer (Auth & Khách) */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-center pb-2">
              <GuestModeToggle />
            </div>
          </div>
        </div>
      )}
      </header>
    </IconContext.Provider>
  );
}
