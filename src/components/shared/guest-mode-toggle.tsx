"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  IconContext,
  SignIn as LogIn,
  SignOut as LogOut,
  Shield,
  CaretDown as ChevronDown,
  Clock,
  UsersThree as Users,
  Gear,
  Key,
  Bank,
  Phone,
  CaretRight,
  User,
  CircleNotch,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";
import { UserProfile } from "@/types/attendance";
import SettingsCenterModal, { SettingsTabId } from "@/components/settings/settings-center-modal";

export default function GuestModeToggle() {
  const { user, loading, signOut, isAdmin, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Profile data
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetchingProfile, setFetchingProfile] = useState(false);

  // Center Modal Settings state (Zalo Desktop Master-Detail)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [settingsActiveTab, setSettingsActiveTab] = useState<SettingsTabId>("general");

  // Load profile from API
  const loadProfile = useCallback(async () => {
    try {
      setFetchingProfile(true);
      const res = await fetch("/api/user/profile", {
        headers: { "Cache-Control": "no-cache" },
      });
      const data = await res.json();

      if (res.ok && data.success && data.profile) {
        setProfile(data.profile as UserProfile);
      }
    } catch (err) {
      console.error("[GuestModeToggle] Lỗi load profile:", err);
    } finally {
      setFetchingProfile(false);
    }
  }, []);

  // Load profile when user changes
  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user, loadProfile]);

  // Listen to custom event or URL query to open user settings modal
  useEffect(() => {
    const handleOpenSettings = () => {
      setIsSettingsOpen(true);
      setSettingsActiveTab("general");
    };
    window.addEventListener("open-settings-popover", handleOpenSettings);

    if (typeof window !== "undefined" && window.location.search.includes("open_settings")) {
      setIsSettingsOpen(true);
      setSettingsActiveTab("general");
    }

    return () => {
      window.removeEventListener("open-settings-popover", handleOpenSettings);
    };
  }, []);

  // Đóng dropdown khi click ra ngoài hoặc phím Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowUserMenu(false);
      }
    };

    if (showUserMenu) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showUserMenu]);

  const openSettingsWithTab = (tab: SettingsTabId) => {
    setShowUserMenu(false);
    setSettingsActiveTab(tab);
    setIsSettingsOpen(true);
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 animate-pulse">
        <div className="h-8 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl" />
      </div>
    );
  }

  // Nếu chưa đăng nhập
  if (!user) {
    return (
      <Link
        href="/dang-nhap"
        className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-sm"
      >
        <LogIn size={15} />
        <span>Đăng nhập</span>
      </Link>
    );
  }

  const isSuperAdmin = Boolean(authIsSuperAdmin || user.role === "SUPER_ADMIN" || user.role === "admin" || user.role === "ADMIN");
  const canAccessManagement = Boolean(
    isSuperAdmin ||
    isAdmin ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
  const isAccountant = user.role === "ACCOUNTANT" || user.role === "accountant";
  const isDeptHead = user.role === "DEPARTMENT_HEAD" || user.role === "manager";

  const roleLabel = isSuperAdmin
    ? "SUPER ADMIN"
    : isAccountant
    ? "KẾ TOÁN"
    : isDeptHead
    ? "TRƯỞNG PHÒNG"
    : "NHÂN VIÊN";

  const roleDisplay = isSuperAdmin
    ? "Super Admin"
    : isAccountant
    ? "Kế toán"
    : isDeptHead
    ? "Trưởng phòng"
    : "Nhân viên";

  const roleAvatarBg = isSuperAdmin
    ? "bg-purple-600"
    : isAccountant
    ? "bg-blue-600"
    : isDeptHead
    ? "bg-amber-500"
    : "bg-emerald-600";

  const roleBadgeStyle = isSuperAdmin
    ? "bg-purple-50 dark:bg-purple-950/40 border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300"
    : isAccountant
    ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/60 text-blue-700 dark:text-blue-300"
    : isDeptHead
    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200/60 dark:border-amber-800/60 text-amber-700 dark:text-amber-300"
    : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300";

  const roleDescription = isSuperAdmin
    ? "Toàn quyền quản trị hệ thống"
    : isAccountant
    ? "Kế toán (Lương & Chấm công)"
    : isDeptHead
    ? "Trưởng phòng (Duyệt công)"
    : "Quyền: Chấm công & Xem lương";

  const currentFullName = profile?.full_name || user.full_name || user.username || "Nhân viên";
  const initials = (currentFullName || user.username || "NV").slice(0, 2).toUpperCase();
  const userInitial = (currentFullName || "A").trim().charAt(0).toUpperCase();
  const employeeCode = profile?.employee_code || user.employee_code || user.username || "ADMIN01";
  const phoneNumber = profile?.phoneNumber || ((profile as unknown as Record<string, unknown>)?.phone_number as string) || user.phone || "";
  const bankAccountNumber = profile?.bankAccountNumber || ((profile as unknown as Record<string, unknown>)?.bank_account_number as string) || "";
  const bankName = profile?.bankName || profile?.bank_name || "";
  const bankAccountName = profile?.bankAccountName || ((profile as unknown as Record<string, unknown>)?.bank_account_name as string) || "";

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="relative" ref={menuRef}>
        {/* Nút bấm User trên Header */}
        <button
          onClick={() => {
            const next = !showUserMenu;
            setShowUserMenu(next);
            if (next) loadProfile();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold shadow-sm border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all text-xs cursor-pointer select-none"
          aria-expanded={showUserMenu}
        >
          <div className={`w-6 h-6 rounded-lg text-white flex items-center justify-center font-bold text-[10px] ${roleAvatarBg}`}>
            {initials}
          </div>
          <div className="flex flex-col items-start leading-tight">
            <span className="font-bold text-xs max-w-[80px] truncate">{user.username}</span>
            <span className={`text-[10px] font-extrabold ${
              isSuperAdmin
                ? "text-purple-600 dark:text-purple-400"
                : isAccountant
                ? "text-blue-600 dark:text-blue-400"
                : isDeptHead
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}>
              {roleLabel}
            </span>
          </div>
          <ChevronDown
            size={13}
            className={`text-slate-400 transition-transform duration-200 ${showUserMenu ? "rotate-180" : ""}`}
          />
        </button>

        {/* ==================================================================== */}
        {/* DROPDOWN USER MENU NHANH                                             */}
        {/* ==================================================================== */}
        {showUserMenu && (
          <div className="absolute top-full right-0 mt-2 w-[340px] sm:w-[380px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-5rem)] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 divide-y divide-slate-100 dark:divide-slate-800/80">
            {/* KHỐI 1: HEADER THÔNG TIN NGƯỜI DÙNG */}
            <div className="px-3 py-2.5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0 ${roleAvatarBg}`}>
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {currentFullName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    @{user.username} • {roleDisplay}
                  </p>
                </div>
              </div>
              <div className={`mt-2 flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold border ${roleBadgeStyle}`}>
                <Shield size={12} weight="duotone" />
                <span>{roleDescription}</span>
              </div>
            </div>

            {/* KHỐI 2: LỐI TẮT ĐIỀU HƯỚNG NHANH */}
            <div className="py-1.5 space-y-0.5">
              {/* Lối tắt Chấm công cá nhân */}
              <Link
                href="/cham-cong"
                onClick={() => setShowUserMenu(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors font-medium select-none"
              >
                <Clock size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="flex-1">Chấm công cá nhân</span>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </Link>

              {/* Lối tắt Quản lý nhân sự (Chỉ Admin / SuperAdmin) */}
              {canAccessManagement && (
                <Link
                  href="/quan-ly-nhan-su"
                  onClick={() => setShowUserMenu(false)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors font-medium select-none"
                >
                  <Users size={16} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="flex-1">Quản lý nhân sự &amp; phòng ban</span>
                  <CaretRight size={14} className="text-slate-400 shrink-0" />
                </Link>
              )}
            </div>

            {/* KHỐI 3: CÁC MỤC CÀI ĐẶT -> MỞ KHUNG CÀI ĐẶT TRUNG TÂM (ZALO STYLE) */}
            <div className="py-2 space-y-1">
              <div className="px-3 pb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Cài đặt tài khoản
                </span>
                {fetchingProfile && (
                  <CircleNotch size={12} className="animate-spin text-blue-600 shrink-0" />
                )}
              </div>

              {/* Mở toàn bộ cài đặt chung */}
              <div
                onClick={() => openSettingsWithTab("general")}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-blue-50/70 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center shrink-0">
                  <Gear size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold">
                    Cài đặt chung &amp; Tùy chọn
                  </p>
                  <p className="text-[10px] opacity-80 truncate mt-0.5">
                    Mở khung cài đặt hệ thống ở giữa màn hình
                  </p>
                </div>
                <CaretRight size={14} className="opacity-70 shrink-0" />
              </div>

              {/* Mục 1: Thông tin cá nhân */}
              <div
                onClick={() => openSettingsWithTab("profile")}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-full bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {userInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                    Thông tin cá nhân
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-medium">
                    {currentFullName} ({roleDisplay})
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    ID: {employeeCode}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 2: Số điện thoại */}
              <div
                onClick={() => openSettingsWithTab("phone")}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-900/50">
                  <Phone size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Số điện thoại
                    </p>
                    {phoneNumber ? (
                      <span className="text-[9px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                        Hoạt động
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                        Chưa có
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {phoneNumber || "Chưa cập nhật số điện thoại"}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 3: Mật khẩu */}
              <div
                onClick={() => openSettingsWithTab("security")}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-100 dark:border-amber-900/50">
                  <Key size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Mật khẩu &amp; Bảo mật
                    </p>
                    <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Đã thiết lập
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    •••••••• (Bấm để đổi mật khẩu)
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 4: Tài khoản ngân hàng */}
              <div
                onClick={() => openSettingsWithTab("bank")}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                  <Bank size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Tài khoản ngân hàng
                    </p>
                    {bankAccountNumber ? (
                      <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        Đã liên kết
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                        Chưa liên kết
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {bankAccountNumber
                      ? `${bankName} •••• ${bankAccountNumber.slice(-4)} (${bankAccountName})`
                      : "Chưa thiết lập tài khoản nhận lương"}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>
            </div>

            {/* KHỐI 4: ĐĂNG XUẤT */}
            <div className="pt-1.5">
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  signOut();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors font-semibold cursor-pointer"
              >
                <LogOut size={16} weight="bold" />
                <span>Đăng xuất khỏi hệ thống</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* KHUNG MODAL CÀI ĐẶT TRUNG TÂM (ZALO STYLE 2 CỘT MASTER-DETAIL)        */}
        {/* ==================================================================== */}
        <SettingsCenterModal
          isOpen={isSettingsOpen}
          onClose={() => {
            setIsSettingsOpen(false);
            loadProfile(); // Làm mới profile sau khi đóng modal
          }}
          initialTab={settingsActiveTab}
        />
      </div>
    </IconContext.Provider>
  );
}
