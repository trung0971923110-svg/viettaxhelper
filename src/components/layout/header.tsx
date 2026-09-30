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
  SealCheck as BadgeCheck,
} from "@phosphor-icons/react";
import GuestModeToggle from "../shared/guest-mode-toggle";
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

  // Danh sách các mục Quản lý Doanh nghiệp & Nghiệp vụ
  const managementData = useMemo(() => {
    const fullGroups = [
      {
        title: "Nhân sự & Chức vụ",
        subtitle: "Hồ sơ & Phân quyền",
        icon: Users,
        color: "text-purple-600 dark:text-purple-400",
        items: [
          {
            name: "Tài khoản & Nhân sự",
            href: "/quan-ly-nhan-su",
            desc: "Quản lý hồ sơ nhân sự, chấm công & phân quyền",
            icon: Users,
            iconColor: "text-purple-600 dark:text-purple-400",
            bgColor: "bg-purple-50 dark:bg-purple-950/60",
          },
          {
            name: "Khai báo Chức vụ",
            href: "/quan-ly-nhan-su?tab=khai-bao-chuc-vu",
            desc: "Quản lý danh mục chức vụ, chức danh nghề nghiệp",
            icon: BadgeCheck,
            iconColor: "text-blue-600 dark:text-blue-400",
            bgColor: "bg-blue-50 dark:bg-blue-950/60",
          },
        ],
      },
      {
        title: "Vận hành & Nghiệp vụ",
        subtitle: "Lương & Tạm ứng EWA",
        icon: FileSpreadsheet,
        color: "text-blue-600 dark:text-blue-400",
        items: [
          {
            name: "Lương & Tạm ứng EWA",
            href: "/tam-ung-luong",
            desc: "Bảng chốt lương tháng, tính thuế TNCN 2026 & duyệt tạm ứng",
            icon: Wallet,
            iconColor: "text-emerald-600 dark:text-emerald-400",
            bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
          },
          {
            name: "Bảng lương Doanh nghiệp",
            href: "/bang-luong-hang-loat",
            desc: "Tính lương hàng loạt, BHXH & khấu trừ thuế TNCN 2026",
            icon: FileSpreadsheet,
            iconColor: "text-blue-600 dark:text-blue-400",
            bgColor: "bg-blue-50 dark:bg-blue-950/60",
          },
        ],
      },
    ];

    if (isSuperAdmin) {
      return {
        hasAccess: true,
        label: "Quản lý",
        roleTag: "SUPER_ADMIN",
        groups: fullGroups,
      };
    }

    if (isAccountant) {
      return {
        hasAccess: true,
        label: "Quản lý",
        roleTag: "KẾ TOÁN",
        groups: [
          {
            title: "Nghiệp vụ Kế toán & Thuế",
            subtitle: "Lương & Tạm ứng EWA",
            icon: FileSpreadsheet,
            color: "text-blue-600 dark:text-blue-400",
            items: [
              {
                name: "Bảng Lương & Tạm ứng",
                href: "/tam-ung-luong",
                desc: "Bảng chốt lương tháng, tính thuế TNCN 2026 & duyệt EWA",
                icon: Wallet,
                iconColor: "text-emerald-600 dark:text-emerald-400",
                bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
              },
              {
                name: "Quản lý Chấm công",
                href: "/cham-cong",
                desc: "Bảng công tổng hợp, ca làm việc & duyệt giải trình",
                icon: Clock,
                iconColor: "text-blue-600 dark:text-blue-400",
                bgColor: "bg-blue-50 dark:bg-blue-950/60",
              },
            ],
          },
          {
            title: "Hồ sơ & Nhân sự",
            subtitle: "Hệ thống Quản trị",
            icon: Users,
            color: "text-purple-600 dark:text-purple-400",
            items: [
              {
                name: "Danh sách Nhân sự",
                href: "/quan-ly-nhan-su",
                desc: "Xem hồ sơ nhân viên, chức danh & cây tổ chức",
                icon: Users,
                iconColor: "text-purple-600 dark:text-purple-400",
                bgColor: "bg-purple-50 dark:bg-purple-950/60",
              },
            ],
          },
        ],
      };
    }

    if (isDeptHead) {
      return {
        hasAccess: true,
        label: "Quản lý",
        roleTag: "TRƯỞNG PHÒNG",
        groups: [
          {
            title: "Quản lý Phòng ban",
            subtitle: "Hồ sơ & Cơ cấu",
            icon: Building2,
            color: "text-purple-600 dark:text-purple-400",
            items: [
              {
                name: "Nhân sự & Tổ chức",
                href: "/quan-ly-nhan-su",
                desc: "Hồ sơ nhân sự & cây tổ chức phòng ban",
                icon: Building2,
                iconColor: "text-indigo-600 dark:text-indigo-400",
                bgColor: "bg-indigo-50 dark:bg-indigo-950/60",
              },
            ],
          },
          {
            title: "Cá nhân",
            subtitle: "Phiếu lương",
            icon: UserCheck,
            color: "text-emerald-600 dark:text-emerald-400",
            items: [
              {
                name: "Phiếu Lương của tôi",
                href: "/gross-net",
                desc: "Xem chi tiết bảng lương Net, bảo hiểm & thuế TNCN",
                icon: FileText,
                iconColor: "text-emerald-600 dark:text-emerald-400",
                bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
              },
            ],
          },
        ],
      };
    }

    if (isEmployee) {
      return {
        hasAccess: true,
        label: "Quản lý",
        roleTag: "NHÂN VIÊN",
        groups: [
          {
            title: "Nghiệp vụ Doanh nghiệp",
            subtitle: "Trung tâm Quản trị",
            icon: Building2,
            color: "text-purple-600 dark:text-purple-400",
            items: [
              {
                name: "Hệ thống Quản trị Nhân sự",
                href: "/quan-ly-nhan-su",
                desc: "Hồ sơ nhân sự, cây tổ chức phòng ban & phân quyền",
                icon: Building2,
                iconColor: "text-purple-600 dark:text-purple-400",
                bgColor: "bg-purple-50 dark:bg-purple-950/60",
              },
            ],
          },
          {
            title: "Dịch vụ Cá nhân",
            subtitle: "Công & Lương của bạn",
            icon: UserCheck,
            color: "text-emerald-600 dark:text-emerald-400",
            items: [
              {
                name: "Tạm ứng lương (EWA)",
                href: "/tam-ung-luong",
                desc: "Ứng lương linh hoạt theo ngày công đã hoàn thành",
                icon: Wallet,
                iconColor: "text-amber-600 dark:text-amber-400",
                bgColor: "bg-amber-50 dark:bg-amber-950/60",
              },
            ],
          },
        ],
      };
    }

    // Khách / Chưa đăng nhập: Hiển thị đầy đủ chức năng doanh nghiệp
    return {
      hasAccess: true,
      label: "Quản lý",
      roleTag: "DOANH NGHIỆP",
      groups: fullGroups,
    };
  }, [user, isSuperAdmin, isAccountant, isDeptHead, isEmployee]);

  const isManagementActive =
    pathname.startsWith("/quan-ly-nhan-su") ||
    pathname.startsWith("/quan-ly") ||
    pathname.startsWith("/admin");

  const isToolsActive = advancedTools.some((t) => isActive(t.href));
  const isGuidesActive = guides.some((g) => isActive(g.href));

  const isLoginPage = pathname === "/dang-nhap" || pathname === "/login";
  if (isLoginPage) {
    return null;
  }

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <header className="sticky top-0 z-50 w-full backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-900/90 transition-all duration-200 shadow-[0_2px_15px_-3px_rgba(0,0,0,0.03)]">
      <div className="max-w-7xl xl:max-w-[1440px] 2xl:max-w-[1760px] 3xl:max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-8">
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
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5">
            {/* Link: Gross ⇄ Net */}
            <Link
              href="/gross-net"
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] ${
                isActive("/gross-net")
                  ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/70 dark:border-emerald-800/70 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
              }`}
            >
              <Calculator
                size={16}
                className={
                  isActive("/gross-net")
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-400 dark:text-slate-500"
                }
              />
              <span>Gross ⇄ Net</span>
            </Link>

            {/* Link: Bảng lương Doanh nghiệp */}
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
                    ? "text-blue-600 dark:text-blue-400"
                    : "text-blue-500/70 dark:text-blue-400/70"
                }
              />
              <span>Bảng lương</span>
              <span className="px-1.5 py-0.5 text-[10px] font-extrabold bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 rounded-md">
                Excel
              </span>
            </Link>

            {/* Link: Chấm công (Mục riêng trên thanh header menu theo yêu cầu) */}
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

            {/* MỤC QUẢN LÝ DOANH NGHIỆP & NGHIỆP VỤ (Dropdown Thường Trực) */}
            <div className="relative" ref={adminDropdownRef}>
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={openDropdown === "admin"}
                onClick={() => setOpenDropdown(openDropdown === "admin" ? null : "admin")}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs xl:text-sm font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer ${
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
                      : "text-purple-500/80 dark:text-purple-400/80"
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

              {/* Popover Card Quản lý (2 Cột Nghiệp vụ) */}
              {openDropdown === "admin" && (
                <div className="absolute top-full left-0 mt-2.5 w-[520px] p-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-800/90 rounded-3xl shadow-2xl ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-150 z-50">
                  {/* Header Popover */}
                  <div className="px-3 py-2 mb-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-purple-100 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400">
                        <Shield size={16} />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          Trung tâm Quản trị & Nghiệp vụ
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          Quản lý nhân sự, phòng ban, chấm công & bảng lương 2026
                        </p>
                      </div>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-extrabold uppercase rounded-full bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80">
                      {managementData.roleTag}
                    </span>
                  </div>

                  {/* Danh sách 2 Cột Nghiệp vụ */}
                  <div className="grid grid-cols-2 gap-2">
                    {managementData.groups.map((group) => {
                      const GroupIcon = group.icon;
                      return (
                        <div key={group.title} className="flex flex-col gap-1">
                          <div className="px-2 py-1 flex items-center gap-1.5">
                            <GroupIcon size={12} className={group.color} />
                            <p className={`text-[10px] font-extrabold ${group.color} uppercase tracking-wider`}>
                              {group.title}
                            </p>
                          </div>
                          <div className="flex flex-col gap-1">
                            {group.items.map((item) => {
                              const Icon = item.icon;
                              const [basePath, searchParams] = item.href.split("?");
                              const active =
                                pathname.startsWith(basePath) &&
                                (!searchParams || pathname.includes(searchParams));

                              return (
                                <Link
                                  key={item.href}
                                  href={item.href}
                                  onClick={() => setOpenDropdown(null)}
                                  className={`flex items-start gap-2.5 p-2 rounded-2xl transition-all duration-150 active:scale-[0.98] ${
                                    active
                                      ? "bg-purple-50/90 dark:bg-purple-950/70 border border-purple-200/90 dark:border-purple-800/90 text-purple-700 dark:text-purple-300 shadow-2xs"
                                      : "hover:bg-slate-50 dark:hover:bg-slate-800/70 border border-transparent text-slate-700 dark:text-slate-300"
                                  }`}
                                >
                                  <div className={`p-1.5 rounded-xl shrink-0 ${item.bgColor} ${item.iconColor}`}>
                                    <Icon size={16} />
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className="text-xs font-bold leading-tight text-slate-900 dark:text-white truncate">
                                      {item.name}
                                    </p>
                                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1 leading-snug">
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

                  {/* Chân Dropdown: Lối tắt vào trang Quản trị Toàn diện */}
                  <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <Link
                      href="/quan-ly-nhan-su"
                      onClick={() => setOpenDropdown(null)}
                      className="flex items-center justify-between w-full px-3 py-2 rounded-xl bg-purple-50/80 dark:bg-purple-950/50 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 transition-all duration-150 active:scale-[0.98] group"
                    >
                      <span className="text-xs font-bold flex items-center gap-1.5">
                        <Building2 size={14} className="text-purple-600 dark:text-purple-400" />
                        <span>Vào Trung tâm Quản trị Toàn diện</span>
                      </span>
                      <span className="text-[11px] font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                        <span>Mở trang</span>
                        <ArrowRight size={12} />
                      </span>
                    </Link>
                  </div>
                </div>
              )}
            </div>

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
          <div className="px-4 py-4 flex flex-col gap-4">
            
            {/* NHÓM 1: PHÂN HỆ QUẢN LÝ & DOANH NGHIỆP (Luôn hiển thị) */}
            <div className="p-3 rounded-2xl bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200/70 dark:border-purple-800/60 flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                  <Shield size={14} className="text-purple-600 dark:text-purple-400" />
                  <span>{managementData.label || "Quản trị & Doanh nghiệp"}</span>
                </p>
                <span className="px-2 py-0.5 text-[9px] font-extrabold uppercase rounded-full bg-purple-100 dark:bg-purple-900/80 text-purple-700 dark:text-purple-300 border border-purple-200/80 dark:border-purple-800/80">
                  {managementData.roleTag}
                </span>
              </div>

              {/* Lối tắt quản trị */}
              <div className="flex flex-col gap-1">
                <Link
                  href="/quan-ly-nhan-su"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-[0.98] ${
                    pathname === "/quan-ly-nhan-su"
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-white/80 dark:bg-slate-900/80 hover:bg-white dark:hover:bg-slate-800 text-purple-900 dark:text-purple-200 border border-purple-200/60 dark:border-purple-800/60"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Building2 size={16} />
                    <span>Trung tâm Quản trị Toàn diện</span>
                  </div>
                  <ArrowRight size={13} />
                </Link>

                {managementData.groups.flatMap((g) => g.items).map((item) => {
                  const Icon = item.icon;
                  const [basePath, searchParams] = item.href.split("?");
                  const active =
                    pathname.startsWith(basePath) &&
                    (!searchParams || pathname.includes(searchParams));

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                        active
                          ? "bg-purple-100/90 dark:bg-purple-900/60 text-purple-800 dark:text-purple-200 font-bold border border-purple-300/80 dark:border-purple-700/80"
                          : "text-slate-700 dark:text-slate-200 hover:bg-white/60 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`p-1.5 rounded-lg ${item.bgColor} ${item.iconColor}`}>
                          <Icon size={15} />
                        </div>
                        <div className="flex flex-col">
                          <span className="leading-tight">{item.name}</span>
                          <span className="text-[10px] text-slate-400 font-normal line-clamp-1">{item.desc}</span>
                        </div>
                      </div>
                      <ArrowRight size={13} className="text-slate-400 shrink-0" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* NHÓM 2: TÍNH TOÁN CỐT LÕI */}
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Tính toán cốt lõi
              </p>
              <div className="flex flex-col gap-1">
                <Link
                  href="/gross-net"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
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
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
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

            {/* NHÓM 4: CẨM NANG & HƯỚNG DẪN */}
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Cẩm nang & Hướng dẫn
              </p>
              <div className="flex flex-col gap-1">
                {guides.map((guide) => {
                  const active = isActive(guide.href);
                  const Icon = guide.icon;
                  return (
                    <Link
                      key={guide.href}
                      href={guide.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className={`flex items-center justify-between px-3.5 py-2 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
                        active
                          ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-xl ${guide.bgColor} ${guide.iconColor}`}>
                          <Icon size={16} />
                        </div>
                        <span>{guide.name}</span>
                      </div>
                      <ArrowRight size={14} className="text-slate-400" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* NHÓM 5: THÔNG TIN & PHÁP LÝ */}
            <div className="flex flex-col gap-1.5">
              <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Thông tin & Pháp lý
              </p>
              <div className="flex flex-col gap-1">
                <Link
                  href="/thong-tin-luat-thue"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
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

            {/* NHÓM 6: CÀI ĐẶT TÀI KHOẢN (Đã đăng nhập) */}
            {user && (
              <div className="flex flex-col gap-1.5">
                <p className="px-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Cá nhân & Cài đặt
                </p>
                <div className="flex flex-col gap-1">
                  <Link
                    href="/settings"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all duration-150 active:scale-[0.98] ${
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
                        <p className="text-[10px] text-slate-400 font-normal">Tài khoản nhận lương & thông báo</p>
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
