"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

export interface CompanyUser {
  id: string;
  username: string;
  role: string;
  full_name: string;
  email: string;
  phone?: string | null;
  phoneNumber?: string | null;
  department?: string;
  position?: string;
  permissions?: string[];
  user_metadata?: {
    full_name?: string;
    name?: string;
    role?: string;
    avatar_url?: string | null;
  };
}

export function useAuth() {
  const router = useRouter();
  const [user, setUser] = useState<CompanyUser | null>(null);
  const [loading, setLoading] = useState(true);

  // 1. Kiểm tra session hiện tại khi tải trang
  const checkSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated && data.user) {
          const u: CompanyUser = {
            ...data.user,
            user_metadata: {
              full_name: data.user.full_name || "Quản trị viên (Admin)",
              name: data.user.full_name || "Quản trị viên",
              role: data.user.role || "admin",
            },
          };
          setUser(u);
          return u;
        }
      }
      setUser(null);
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  // 2. Đăng nhập bằng Tên đăng nhập và Mật khẩu (Dành riêng cho công ty)
  const signIn = useCallback(
    async (username: string, password: string) => {
      try {
        setLoading(true);
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username, password }),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          const u: CompanyUser = {
            ...data.user,
            user_metadata: {
              full_name: data.user.full_name || "Quản trị viên (Admin)",
              name: data.user.full_name || "Quản trị viên",
              role: data.user.role || "admin",
            },
          };
          setUser(u);
          return { data: u, error: null };
        } else {
          return { data: null, error: { message: data.message || "Tên đăng nhập hoặc mật khẩu không đúng" } };
        }
      } catch (err: any) {
        return { data: null, error: { message: err?.message || "Lỗi kết nối máy chủ" } };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 3. Đăng xuất tài khoản nội bộ
  const signOut = useCallback(async () => {
    try {
      setLoading(true);
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      router.push("/dang-nhap");
      router.refresh();
    } catch (err) {
      console.error("Lỗi khi đăng xuất:", err);
    } finally {
      setLoading(false);
    }
  }, [router]);

  return {
    user,
    session: user ? { user } : null,
    loading,
    isGuest: false,
    isAdmin: user?.role === "SUPER_ADMIN" || user?.role === "admin",
    isSuperAdmin: user?.role === "SUPER_ADMIN" || user?.role === "admin",
    isAccountant: user?.role === "ACCOUNTANT" || user?.role === "accountant",
    isDeptHead: user?.role === "DEPARTMENT_HEAD" || user?.role === "manager",
    isEmployee: !!user && (user?.role === "EMPLOYEE" || user?.role === "employee" || (!(user?.role === "SUPER_ADMIN" || user?.role === "admin") && !(user?.role === "ACCOUNTANT" || user?.role === "accountant") && !(user?.role === "DEPARTMENT_HEAD" || user?.role === "manager"))),
    isAuthenticated: !!user,
    signIn,
    signInWithEmail: signIn,
    signOut,
    checkSession,
    // Google & Magic Link đã được gỡ bỏ cho hệ thống nội bộ công ty
    signInWithGoogle: async () => ({
      data: null,
      error: { message: "Đăng nhập Google đã bị vô hiệu hóa vì hệ thống dành riêng cho công ty." },
    }),
    signUpWithEmail: async () => ({
      data: null,
      error: { message: "Hệ thống nội bộ không hỗ trợ tự đăng ký. Vui lòng liên hệ Admin để cấp tài khoản." },
    }),
    signInWithMagicLink: async () => ({
      data: null,
      error: { message: "Tính năng Magic Link không khả dụng trên hệ thống nội bộ." },
    }),
    switchToGuestMode: () => {},
  };
}
