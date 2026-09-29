"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  IconContext,
  SignIn as LogIn,
  SignOut as LogOut,
  Shield,
  CaretDown as ChevronDown,
  UserCheck,
  Clock,
  UsersThree as Users,
  Key as KeyRound,
  Gear as Settings,
  Buildings as Building2,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";

export default function GuestModeToggle() {
  const { user, loading, signOut } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    if (showUserMenu) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showUserMenu]);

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

  const isSuperAdmin = user.role === "SUPER_ADMIN" || user.role === "admin";
  const isAccountant = user.role === "ACCOUNTANT" || user.role === "accountant";
  const isDeptHead = user.role === "DEPARTMENT_HEAD" || user.role === "manager";
  const initials = (user.username || "NV").slice(0, 2).toUpperCase();

  const roleLabel = isSuperAdmin
    ? "SUPER ADMIN"
    : isAccountant
    ? "KẾ TOÁN"
    : isDeptHead
    ? "TRƯỞNG PHÒNG"
    : "NHÂN VIÊN";

  const roleAvatarBg = isSuperAdmin
    ? "bg-purple-600"
    : isAccountant
    ? "bg-blue-600"
    : isDeptHead
    ? "bg-amber-500"
    : "bg-emerald-600";

  // Khi đã đăng nhập (Hiển thị tài khoản công ty)
  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="relative" ref={menuRef}>
      <button
        onClick={() => setShowUserMenu(!showUserMenu)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold shadow-sm border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all text-xs"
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
          className={`text-slate-400 transition-transform ${showUserMenu ? "rotate-180" : ""}`}
        />
      </button>

      {/* Dropdown Menu của User */}
      {showUserMenu && (
        <div className="absolute top-full right-0 mt-2 w-64 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-700 mb-1">
            <div className="flex items-center gap-2.5">
              <div className={`w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold text-sm ${roleAvatarBg}`}>
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user.full_name || "Nhân viên công ty"}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  @{user.username} • {roleLabel}
                </p>
              </div>
            </div>
            <div className={`mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold border ${
              isSuperAdmin
                ? "bg-purple-50 dark:bg-purple-950/40 border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300"
                : isAccountant
                ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/60 text-blue-700 dark:text-blue-300"
                : isDeptHead
                ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200/60 dark:border-amber-800/60 text-amber-700 dark:text-amber-300"
                : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300"
            }`}>
              <Shield size={12} />
              <span>
                {isSuperAdmin
                  ? "Toàn quyền quản trị hệ thống"
                  : isAccountant
                  ? "Kế toán (Lương & Chấm công)"
                  : isDeptHead
                  ? "Trưởng phòng (Duyệt công)"
                  : "Quyền: Chấm công & Xem lương"}
              </span>
            </div>
          </div>

          {/* Lối tắt Chấm công */}
          <Link
            href="/cham-cong"
            onClick={() => setShowUserMenu(false)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors font-medium"
          >
            <Clock size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span>Chấm công cá nhân</span>
          </Link>

          {/* Lối tắt Quản lý nhân sự - SUPER_ADMIN, ACCOUNTANT, DEPT_HEAD */}
          {(isSuperAdmin || isAccountant || isDeptHead) && (
            <Link
              href="/quan-ly-nhan-su"
              onClick={() => setShowUserMenu(false)}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl transition-colors font-semibold"
            >
              <Users size={14} className="text-slate-600 dark:text-slate-400" />
              <span>Trung tâm Quản trị</span>
            </Link>
          )}

          {/* Lối tắt Nhân sự & Phòng ban Master-Detail - SUPER_ADMIN */}
          {isSuperAdmin && (
            <Link
              href="/admin/organization"
              onClick={() => setShowUserMenu(false)}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-purple-950/40 rounded-xl transition-colors font-bold"
            >
              <Building2 size={14} className="text-purple-600 dark:text-purple-400" />
              <span>Nhân sự & Phòng ban</span>
            </Link>
          )}

          {/* Lối tắt Cài đặt tài khoản & Nhận thông báo */}
          <Link
            href="/settings"
            onClick={() => setShowUserMenu(false)}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 rounded-xl transition-colors font-semibold"
          >
            <Settings size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span>Cài đặt & Nhận thông báo</span>
          </Link>

          <button
            onClick={() => {
              setShowUserMenu(false);
              signOut();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-xl transition-colors font-semibold"
          >
            <LogOut size={14} />
            <span>Đăng xuất khỏi hệ thống</span>
          </button>
        </div>
      )}
      </div>
    </IconContext.Provider>
  );
}
