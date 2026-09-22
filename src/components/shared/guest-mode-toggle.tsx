"use client";

import { useState } from "react";
import { User, LogIn, LogOut, ShieldCheck, Cloud, Laptop } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import AuthModal from "./auth-modal";

export default function GuestModeToggle() {
  const { user, isGuest, signOut, switchToGuestMode } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <>
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 text-xs font-medium">
        {/* 1. NÚT CHỌN CHẾ ĐỘ KHÁCH RIÊNG */}
        <button
          onClick={switchToGuestMode}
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
            title="Đăng nhập để đồng bộ dữ liệu lên Supabase Cloud và xem lại trên điện thoại"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-all shadow-sm"
          >
            <LogIn size={14} />
            <span>Đăng nhập</span>
          </button>
        ) : (
          /* TRẠNG THÁI ĐÃ ĐĂNG NHẬP */
          <div className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 font-semibold shadow-sm border border-emerald-200 dark:border-emerald-800"
            >
              <Cloud size={14} className="text-emerald-500" />
              <span className="max-w-[100px] truncate">
                {user.user_metadata?.full_name || user.email?.split("@")[0] || "Tài khoản"}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
            </button>

            {/* Dropdown Menu của User */}
            {showUserMenu && (
              <div className="absolute top-full right-0 mt-2 w-56 p-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-xl z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-700 mb-1">
                  <p className="text-[11px] text-slate-400">Đã đăng nhập qua Cloud</p>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                    {user.email}
                  </p>
                </div>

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
