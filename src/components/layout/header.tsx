"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef, useMemo } from "react";
import {
  IconContext,
  List as Menu,
  X,
  Sun,
  Moon,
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
  Gear as Settings,
} from "@phosphor-icons/react";
import GuestModeToggle from "../shared/guest-mode-toggle";
import TermHelp from "../shared/term-help";
import { useAuth } from "@/hooks/use-auth";

export default function Header() {
  const pathname = usePathname();
  const { user, loading: authLoading, isSuperAdmin, isAccountant, isDeptHead, isEmployee } = useAuth();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<"admin" | "tools" | "guides" | null>(null);

  const adminDropdownRef = useRef<HTMLDivElement>(null);
  const toolsDropdownRef = useRef<HTMLDivElement>(null);
  const guidesDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);
  }, []);

  // Đóng dropdown khi click bên ngoài
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        openDropdown === "admin" &&
        adminDropdownRef.current &&
        !adminDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
      if (
        openDropdown === "tools" &&
        toolsDropdownRef.current &&
        !toolsDropdownRef.current.contains(target)
      ) {
        setOpenDropdown(null);
      }
      if (
        openDropdown === "guides" &&
        guidesDropdownRef.current &&
        !guidesDropdownRef.current.contains(target)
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

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  };

  // Danh sách công cụ nâng cao trong Dropdown
  const advancedTools = [
    {
      name: "Dự phòng thuế lũy tiến",
      href: "/du-phong-thue",
      desc: "Mô phỏng nghĩa vụ thuế cả 12 tháng theo thu nhập thực tế",
      icon: TrendingUp,
      iconColor: "text-purple-600 dark:text-purple-400",
      bgColor: "bg-purple-50 dark:bg-purple-950/60",
    },
    {
      name: "Tối ưu hóa giảm trừ",
      href: "/toi-uu-thue",
      desc: "Chiến lược giảm thuế hợp pháp: NPT, hưu trí, từ thiện",
      icon: ShieldCheck,
      iconColor: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      name: "Tạm ứng lương an toàn (EWA)",
      href: "/tam-ung-luong",
      desc: "Tính toán hạn mức ứng lương an toàn theo ngày công",
      icon: Wallet,
      iconColor: "text-amber-600 dark:text-amber-400",
      bgColor: "bg-amber-50 dark:bg-amber-950/60",
    },
    {
      name: "Nhật ký thu nhập đa nguồn",
      href: "/nhat-ky-thu-nhap",
      desc: "Theo dõi dòng tiền lương, dự án freelance và thưởng",
      icon: Layers,
      iconColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/60",
    },
  ];

  // Danh sách tài liệu hướng dẫn trong Dropdown
  const guides = [
    {
      name: "Cẩm nang Thuế TNCN 2026",
      href: "/huong-dan",
      desc: "Chi tiết lộ trình biểu thuế 5 bậc và lương cơ sở 2026",
      icon: BookOpen,
      iconColor: "text-emerald-600 dark:text-emerald-400",
      bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
    },
    {
      name: "Đăng ký Người phụ thuộc",
      href: "/huong-dan/dang-ky-npt",
      desc: "Điều kiện, hồ sơ chứng minh và mẫu biểu kê khai mới",
      icon: Users,
      iconColor: "text-teal-600 dark:text-teal-400",
      bgColor: "bg-teal-50 dark:bg-teal-950/60",
    },
    {
      name: "Tự quyết toán thuế TNCN",
      href: "/huong-dan/quyet-toan",
      desc: "Quy trình nộp tờ khai online & nhận hoàn thuế nhanh",
      icon: CheckCircle2,
      iconColor: "text-blue-600 dark:text-blue-400",
      bgColor: "bg-blue-50 dark:bg-blue-950/60",
    },
    {
      name: "Tin tức & Luật thuế Realtime",
      href: "/thong-tin-luat-thue",
      desc: "Văn bản pháp quy, nghị định & tin tức đối soát thời gian thực",
      icon: Newspaper,
      iconColor: "text-red-600 dark:text-red-400",
      bgColor: "bg-red-50 dark:bg-red-950/60",
    },
  ];

  // Danh sách lối tắt dịch vụ cá nhân dành cho Nhân viên (EMPLOYEE)
  const employeeNavItems = [
    {
      name: "Phiếu lương của tôi",
      href: "/gross-net",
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

  // Danh sách các mục Quản lý theo quyền hạn RBAC
  const managementData = useMemo(() => {
    if (!mounted || authLoading || !user) {
      return { hasAccess: false, label: "", groups: [] };
    }

    if (isSuperAdmin) {
      return {
        hasAccess: true,
        label: "Quản lý",
        groups: [
          {
            title: "Cơ cấu & Tổ chức",
            subtitle: "Nhân sự & Phòng ban",
            icon: Users,
            color: "text-purple-600 dark:text-purple-400",
            items: [
              {
                name: "Nhân sự & Phòng ban",
                href: "/admin/organization",
                desc: "Cây phòng ban & danh sách nhân sự tích hợp (Master-Detail)",
                icon: Building2,
                iconColor: "text-purple-600 dark:text-purple-400",
                bgColor: "bg-purple-50 dark:bg-purple-950/60",
              },
            ],
          },
          {
            title: "Nghiệp vụ & Số liệu",
            subtitle: "Công & Lương EWA",
            icon: FileSpreadsheet,
            color: "text-blue-600 dark:text-blue-400",
            items: [
              {
                name: "Chấm công",
                href: "/quan-ly-nhan-su?tab=cham-cong",
                desc: "Bảng công tổng hợp, import Excel & duyệt giải trình",
                icon: Clock,
                iconColor: "text-blue-600 dark:text-blue-400",
                bgColor: "bg-blue-50 dark:bg-blue-950/60",
              },
              {
                name: "Lương & Tạm ứng",
                href: "/quan-ly-nhan-su?tab=luong-tam-ung",
                desc: "Bảng chốt lương tháng, tính thuế TNCN & duyệt tạm ứng EWA",
                icon: Wallet,
                iconColor: "text-emerald-600 dark:text-emerald-400",
                bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
              },
            ],
          },
        ],
      };
    }

    if (isAccountant) {
      return {
        hasAccess: true,
        label: "Quản lý",
        groups: [
          {
            title: "Nghiệp vụ Kế toán",
            subtitle: "Công & Lương EWA",
            icon: FileSpreadsheet,
            color: "text-blue-600 dark:text-blue-400",
            items: [
              {
                name: "Chấm công",
                href: "/quan-ly-nhan-su?tab=cham-cong",
                desc: "Bảng công tổng hợp, import Excel & duyệt giải trình quẹt thẻ",
                icon: Clock,
                iconColor: "text-blue-600 dark:text-blue-400",
                bgColor: "bg-blue-50 dark:bg-blue-950/60",
              },
              {
                name: "Lương & Tạm ứng",
                href: "/quan-ly-nhan-su?tab=luong-tam-ung",
                desc: "Bảng chốt lương tháng, tính thuế TNCN và duyệt tạm ứng EWA",
                icon: Wallet,
                iconColor: "text-emerald-600 dark:text-emerald-400",
                bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
              },
            ],
          },
        ],
      };
    }

    if (isDeptHead) {
      return {
        hasAccess: true,
        label: "Quản lý Phòng",
        groups: [
          {
            title: "Duyệt công nội bộ",
            subtitle: "Phòng ban phụ trách",
            icon: Clock,
            color: "text-amber-600 dark:text-amber-400",
            items: [
              {
                name: "Chấm công phòng ban",
                href: "/quan-ly-nhan-su?tab=cham-cong",
                desc: "Xem bảng công & duyệt giải trình của thành viên trong phòng",
                icon: Clock,
                iconColor: "text-amber-600 dark:text-amber-400",
                bgColor: "bg-amber-50 dark:bg-amber-950/60",
              },
            ],
          },
        ],
      };
    }

    return { hasAccess: false, label: "", groups: [] };
  }, [mounted, authLoading, user, isSuperAdmin, isAccountant, isDeptHead]);

  const isManagementActive =
    managementData.hasAccess &&
    (pathname.startsWith("/quan-ly-nhan-su") ||
      pathname.startsWith("/quan-ly") ||
      pathname.startsWith("/admin"));

  const isToolsActive = advancedTools.some((t) => isActive(t.href));
  const isGuidesActive = guides.some((g) => isActive(g.href));

  const isLoginPage = pathname === "/dang-nhap" || pathname === "/login";
  if (isLoginPage) {
    return null;
  }

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 transition-all duration-200 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.03)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 sm:h-[4.25rem] items-center gap-3">
          
          {/* 1. Logo & Brand Identity */}
          <div className="flex-shrink-0 flex items-center">
            <Link href="/" className="flex items-center gap-3 group focus:outline-none">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white shadow-md shadow-emerald-500/25 group-hover:shadow-emerald-500/40 group-hover:scale-105 transition-all duration-200">
                <Calculator className="w-5 h-5 text-white" />
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-amber-400 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center">
                  <span className="w-1.5 h-1.5 bg-white rounded-full"></span>
                </div>
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-white">
                    VietTax<span className="text-emerald-600 dark:text-emerald-400">Helper</span>
                  </span>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
                    2026
                  </span>
                </div>
                <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block tracking-wide -mt-0.5">
                  Chuẩn Luật Thuế TNCN Mới Nhất
                </span>
              </div>
            </Link>
          </div>

          {/* 2. Desktop Navigation Menu */}
          <nav className="hidden lg:flex items-center space-x-1 xl:space-x-1.5">
            {/* VAI TRÒ QUẢN LÝ: SUPER_ADMIN, ACCOUNTANT, DEPARTMENT_HEAD */}
            {mounted && managementData.hasAccess && (
              <div className="relative" ref={adminDropdownRef}>
                <button
                  type="button"
                  onClick={() => setOpenDropdown(openDropdown === "admin" ? null : "admin")}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                    isManagementActive || openDropdown === "admin"
                      ? "text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/70 border border-purple-200/70 dark:border-purple-800/70 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-purple-600 dark:hover:text-purple-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <Shield
                    size={16}
                    className={
                      isManagementActive
                        ? "text-purple-600 dark:text-purple-400"
                        : "text-purple-500/70 dark:text-purple-400/70"
                    }
                  />
                  <span>{managementData.label || "Quản lý"}</span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${
                      openDropdown === "admin" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {/* Popover Card Quản lý */}
                {openDropdown === "admin" && (
                  <div className="absolute top-full left-0 mt-2.5 w-96 p-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
                    {managementData.groups.map((group, gIdx) => {
                      const GroupIcon = group.icon;
                      return (
                        <div key={group.title} className={gIdx > 0 ? "mt-2 pt-2 border-t border-slate-100 dark:border-slate-800" : ""}>
                          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <p className={`text-[11px] font-extrabold ${group.color} uppercase tracking-wider flex items-center gap-1.5`}>
                              <GroupIcon size={12} />
                              <span>{group.title}</span>
                            </p>
                            <span className="text-[10px] text-slate-400 font-medium">{group.subtitle}</span>
                          </div>
                          <div className="space-y-1 py-1">
                            {group.items.map((item) => {
                              const Icon = item.icon;
                              const [basePath, searchParams] = item.href.split("?");
                              const active = pathname.startsWith(basePath) && (!searchParams || pathname.includes(searchParams));

                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={() => setOpenDropdown(null)}
                                  className={`flex items-start gap-3 p-2.5 rounded-2xl transition-all ${
                                    active
                                      ? "bg-purple-50/80 dark:bg-purple-950/60 border border-purple-200/80 dark:border-purple-800/80"
                                      : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                                  }`}
                                >
                                  <div className={`p-2 rounded-xl shrink-0 ${item.bgColor} ${item.iconColor}`}>
                                    <Icon size={18} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                      {item.desc}
                                    </p>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* VAI TRÒ NHÂN VIÊN (EMPLOYEE): Chỉ hiển thị menu cá nhân: Phiếu lương, Tạm ứng, Lịch sử công */}
            {mounted && user && isEmployee ? (
              <>
                <Link
                  href="/gross-net"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                    isActive("/gross-net")
                      ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <FileText size={16} className={isActive("/gross-net") ? "text-emerald-600 dark:text-emerald-400" : "text-emerald-500/70 dark:text-emerald-400/70"} />
                  <span>Phiếu lương của tôi</span>
                </Link>

                <Link
                  href="/tam-ung-luong"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                    isActive("/tam-ung-luong")
                      ? "text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 border border-amber-200/70 dark:border-amber-800/70 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <Wallet size={16} className={isActive("/tam-ung-luong") ? "text-amber-600 dark:text-amber-400" : "text-amber-500/70 dark:text-amber-400/70"} />
                  <span>Tạm ứng lương</span>
                </Link>

                <Link
                  href="/cham-cong"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                    isActive("/cham-cong")
                      ? "text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/70 border border-blue-200/70 dark:border-blue-800/70 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <Clock size={16} className={isActive("/cham-cong") ? "text-blue-600 dark:text-blue-400" : "text-blue-500/70 dark:text-blue-400/70"} />
                  <span>Lịch sử công</span>
                </Link>
              </>
            ) : (
              /* DÀNH CHO KHÁCH (CHƯA ĐĂNG NHẬP) HOẶC CẤP QUẢN LÝ */
              <>
                {/* Link: Gross ⇄ Net */}
                <div className="flex items-center">
                  <Link
                    href="/gross-net"
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                      isActive("/gross-net")
                        ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <Calculator size={16} className={isActive("/gross-net") ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"} />
                    <span>Gross ⇄ Net</span>
                  </Link>
                  <TermHelp term="GROSS" size="sm" className="-ml-1" />
                </div>

                {/* Link: Bảng lương Doanh nghiệp */}
                <Link
                  href="/bang-luong-hang-loat"
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                    isActive("/bang-luong-hang-loat")
                      ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                      : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <FileSpreadsheet size={16} className={isActive("/bang-luong-hang-loat") ? "text-blue-600 dark:text-blue-400" : "text-blue-500/70 dark:text-blue-400/70"} />
                  <span>Bảng lương</span>
                  <span className="px-1.5 py-0.2 text-[10px] font-extrabold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 rounded-md">
                    Excel
                  </span>
                </Link>
              </>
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

            {/* Dropdown: Hướng dẫn & Cẩm nang */}
            <div className="relative" ref={guidesDropdownRef}>
              <button
                type="button"
                onClick={() => setOpenDropdown(openDropdown === "guides" ? null : "guides")}
                className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                  isGuidesActive || openDropdown === "guides"
                    ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70"
                    : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <span>Hướng dẫn</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${
                    openDropdown === "guides" ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Popover Card Hướng dẫn */}
              {openDropdown === "guides" && (
                <div className="absolute top-full left-0 mt-2.5 w-80 p-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
                  <div className="px-3 py-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Cẩm nang & Quy trình thuế
                    </p>
                  </div>
                  <div className="space-y-1">
                    {guides.map((guide) => {
                      const active = isActive(guide.href);
                      const Icon = guide.icon;
                      return (
                        <Link
                          key={guide.href}
                          href={guide.href}
                          onClick={() => setOpenDropdown(null)}
                          className={`flex items-start gap-3 p-2.5 rounded-2xl transition-all ${
                            active
                              ? "bg-emerald-50/80 dark:bg-emerald-950/60 border border-emerald-200/80 dark:border-emerald-800/80"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800/70"
                          }`}
                        >
                          <div
                            className={`p-2 rounded-xl shrink-0 ${guide.bgColor} ${guide.iconColor}`}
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
                              {guide.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                              {guide.desc}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Link: Tin tức & Luật thuế Thời gian thực (Đã chuyển xuống cuối cùng) */}
            <Link
              href="/thong-tin-luat-thue"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                isActive("/thong-tin-luat-thue")
                  ? "text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/70 border border-red-200/70 dark:border-red-800/70 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Newspaper
                size={16}
                className={
                  isActive("/thong-tin-luat-thue")
                    ? "text-red-600 dark:text-red-400"
                    : "text-red-500/70 dark:text-red-400/70"
                }
              />
              <span>Luật & Tin tức</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
              </span>
            </Link>

            {/* Link: Cài đặt (Hiển thị cho mọi tài khoản sau khi đăng nhập) */}
            {mounted && user && (
              <Link
                href="/settings"
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 ${
                  isActive("/settings")
                    ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                }`}
              >
                <Settings
                  size={16}
                  className={
                    isActive("/settings")
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-slate-400 dark:text-slate-500"
                  }
                />
                <span>Cài đặt</span>
              </Link>
            )}
          </nav>

          {/* 3. Desktop Actions (Guest Mode & Dark Mode) */}
          <div className="hidden md:flex items-center space-x-2.5">
            <GuestModeToggle />

            {/* Toggle Sáng / Tối */}
            <button
              onClick={toggleDarkMode}
              aria-label={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
              title={isDark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
              className="p-2.5 rounded-2xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 transition-all shadow-2xs"
            >
              {mounted && isDark ? (
                <Sun size={18} className="text-amber-400 animate-in spin-in-180 duration-200" />
              ) : (
                <Moon size={18} className="text-slate-600 dark:text-slate-300" />
              )}
            </button>
          </div>

          {/* 4. Mobile Trigger Buttons */}
          <div className="flex items-center lg:hidden space-x-1.5">
            <button
              onClick={toggleDarkMode}
              aria-label="Đổi giao diện sáng/tối"
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 focus:outline-none"
            >
              {mounted && isDark ? (
                <Sun size={18} className="text-amber-400" />
              ) : (
                <Moon size={18} className="text-slate-600 dark:text-slate-300" />
              )}
            </button>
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
          <div className="px-4 py-4 space-y-4">
            {/* TRƯỜNG HỢP 1: VAI TRÒ QUẢN LÝ (SUPER_ADMIN, ACCOUNTANT, DEPARTMENT_HEAD) */}
            {managementData.hasAccess && (
              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2 flex items-center gap-1.5">
                  <Shield size={13} />
                  <span>{managementData.label || "Nghiệp vụ Quản trị"}</span>
                </p>
                <div className="space-y-1">
                  {managementData.groups.flatMap((g) => g.items).map((item) => {
                    const Icon = item.icon;
                    const [basePath, searchParams] = item.href.split("?");
                    const active = pathname.startsWith(basePath) && (!searchParams || pathname.includes(searchParams));

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                          active
                            ? "bg-purple-50 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80"
                            : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-xl ${item.bgColor} ${item.iconColor}`}>
                            <Icon size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-bold leading-tight">{item.name}</p>
                            <p className="text-[10px] text-slate-400 font-normal">{item.desc}</p>
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TRƯỜNG HỢP 2: VAI TRÒ NHÂN VIÊN (EMPLOYEE) - Dịch vụ Cá nhân */}
            {user && isEmployee && (
              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
                  <UserCheck size={13} />
                  <span>Dịch vụ Cá nhân</span>
                </p>
                <div className="space-y-1">
                  {employeeNavItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                          active
                            ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-xl ${item.bgColor} ${item.iconColor}`}>
                            <Icon size={18} />
                          </div>
                          <div>
                            <p className="text-xs font-bold leading-tight">{item.name}</p>
                            <p className="text-[10px] text-slate-400 font-normal">{item.desc}</p>
                          </div>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TRƯỜNG HỢP 3: CHƯA ĐĂNG NHẬP HOẶC CẤP QUẢN LÝ - Tính toán cốt lõi */}
            {(!user || !isEmployee) && (
              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Tính toán cốt lõi
                </p>
                <div className="space-y-1">
                  <Link
                    href="/gross-net"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                      isActive("/gross-net")
                        ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-emerald-100/70 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
                        <Calculator size={18} />
                      </div>
                      <span>Gross ⇄ Net</span>
                    </div>
                    <ArrowRight size={14} className="text-slate-400" />
                  </Link>

                  <Link
                    href="/bang-luong-hang-loat"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                      isActive("/bang-luong-hang-loat")
                        ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-blue-100/70 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400">
                        <FileSpreadsheet size={18} />
                      </div>
                      <span>Bảng lương Doanh nghiệp</span>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-md">
                      Excel
                    </span>
                  </Link>

                </div>
              </div>
            )}

            {/* Nhóm 2: Công cụ tài chính mở rộng (Dành cho khách hoặc Quản trị viên) */}
            {(!user || !isEmployee) && (
              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Công cụ nâng cao
                </p>
                <div className="space-y-1">
                  {advancedTools.map((tool) => {
                    const active = isActive(tool.href);
                    const Icon = tool.icon;
                    return (
                      <Link
                        key={tool.href}
                        href={tool.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                          active
                            ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                            : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-xl ${tool.bgColor} ${tool.iconColor}`}>
                            <Icon size={18} />
                          </div>
                          <span>{tool.name}</span>
                        </div>
                        <ArrowRight size={14} className="text-slate-400" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Nhóm 3: Hướng dẫn & Quy trình */}
            <div>
              <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Cẩm nang & Hướng dẫn
              </p>
              <div className="space-y-1">
                {guides.map((guide) => {
                  const active = isActive(guide.href);
                  const Icon = guide.icon;
                  return (
                    <Link
                      key={guide.href}
                      href={guide.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${guide.bgColor} ${guide.iconColor}`}>
                          <Icon size={18} />
                        </div>
                        <span>{guide.name}</span>
                      </div>
                      <ArrowRight size={14} className="text-slate-400" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Nhóm 4: Tin tức & Luật thuế Thời gian thực (Xuống cuối cùng) */}
            <div>
              <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                Thông tin & Pháp lý
              </p>
              <div className="space-y-1">
                <Link
                  href="/thong-tin-luat-thue"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                    isActive("/thong-tin-luat-thue")
                      ? "bg-red-50 dark:bg-red-950/70 text-red-700 dark:text-red-300 border border-red-200/80 dark:border-red-800/80"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-red-100/70 dark:bg-red-900/50 text-red-600 dark:text-red-400">
                      <Newspaper size={18} />
                    </div>
                    <span>Tin tức & Luật thuế Realtime</span>
                  </div>
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-300 rounded-md flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping"></span>
                    Live
                  </span>
                </Link>
              </div>
            </div>

            {/* Nhóm 5: Cài đặt tài khoản & Thông báo (Dành cho tài khoản đã đăng nhập) */}
            {user && (
              <div>
                <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
                  Cá nhân & Cài đặt
                </p>
                <div className="space-y-1">
                  <Link
                    href="/settings"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                      isActive("/settings")
                        ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl bg-emerald-100/70 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
                        <Settings size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-bold leading-tight">Cài đặt tài khoản</p>
                        <p className="text-[10px] text-slate-400 font-normal">Tài khoản nhận lương & cài đặt thông báo</p>
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-slate-400" />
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
