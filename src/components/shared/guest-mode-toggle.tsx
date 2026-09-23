"use client";

import { useState, useRef, useEffect } from "react";
import { LogIn, LogOut, Cloud, Laptop, ChevronDown, UserCircle2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import AuthModal from "./auth-modal";

export default function GuestModeToggle() {
  const { user, isGuest, loading, signOut, switchToGuestMode } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Đóng dropdown khi click bên ngoài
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

  // Skeleton loading khi đang kiểm tra session
  if (loading) {
    return (
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 animate-pulse">
        <div className="h-8 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl" />
        <div className="h-8 w-24 bg-slate-200 dark:bg-slate-700 rounded-xl" />
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-medium">
        {/* 1. NÚT CHỌN CHẾ ĐỘ KHÁCH RIÊNG */}
        <button
          onClick={() => {
            if (user) {
              // Nếu đang đăng nhập, chỉ chuyển giao diện sang Guest mode (không sign out)
              switchToGuestMode();
            }
          }}
          title="Chế độ Khách: Dữ liệu chỉ lưu trong trình duyệt của bạn (Offline / Ẩn danh)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition-all ${
            isGuest && !user
              ? "bg-white dark:bg-slate-700 text-amber-700 dark:text-amber-400 shadow-sm font-semibold border border-amber-200/60 dark:border-amber-900/50"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
          }`}
        >
          <Laptop size={14} />
          <span>Chế độ Khách</span>
          {isGuest && !user && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          )}
        </button>

        {/* 2. NÚT CHỌN CHẾ ĐỘ ĐĂNG NHẬP RIÊNG */}
        {!user ? (
          <button
            onClick={() => setIsAuthModalOpen(true)}
            title="Đăng nhập để đồng bộ dữ liệu lên Supabase Cloud"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm"
          >
            <LogIn size={14} />
            <span>Đăng nhập</span>
          </button>
        ) : (
          /* TRẠNG THÁI ĐÃ ĐĂNG NHẬP */
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 font-semibold shadow-sm border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-slate-600 transition-colors"
            >
              {/* Avatar Google */}
              {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                <img
                  src={user.user_metadata?.avatar_url || user.user_metadata?.picture}
                  alt="Avatar"
                  className="w-6 h-6 rounded-full border border-emerald-300 dark:border-emerald-700"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <UserCircle2 size={18} className="text-emerald-500" />
              )}
              <span className="max-w-[90px] truncate text-xs">
                {user.user_metadata?.full_name ||
                  user.user_metadata?.name ||
                  user.email?.split("@")[0] ||
                  "Tài khoản"}
              </span>
              <ChevronDown
                size={12}
                className={`transition-transform ${showUserMenu ? "rotate-180" : ""}`}
              />
            </button>

            {/* Dropdown Menu của User */}
            {showUserMenu && (
              <div className="absolute top-full right-0 mt-2 w-64 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                {/* Thông tin user */}
                <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-700 mb-1 flex items-center gap-3">
                  {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
                    <img
                      src={user.user_metadata?.avatar_url || user.user_metadata?.picture}
                      alt="Avatar"
                      className="w-10 h-10 rounded-full border-2 border-emerald-300 dark:border-emerald-700"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center">
                      <UserCircle2 size={24} className="text-emerald-500" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                      {user.user_metadata?.full_name ||
                        user.user_metadata?.name ||
                        "Người dùng"}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {user.email}
                    </p>
                    <div className="flex items-center gap-1 mt-0.5">
                      <Cloud size={10} className="text-emerald-500" />
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                        Đã đồng bộ Cloud
                      </span>
                    </div>
                  </div>
                </div>

                {/* Nút Dùng chế độ Khách */}
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    switchToGuestMode();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-lg text-left transition-colors"
                >
                  <Laptop size={14} />
                  <span>Dùng tạm Chế độ Khách</span>
                </button>

                {/* Nút Đăng xuất */}
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    signOut();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg text-left transition-colors"
                >
                  <LogOut size={14} />
                  <span>Đăng xuất tài khoản</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* POPUP MODAL ĐĂNG NHẬP VỚI CÁC HÌNH THỨC */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSelectGuest={() => {
          switchToGuestMode();
          setIsAuthModalOpen(false);
        }}
      />
    </>
  );
}
