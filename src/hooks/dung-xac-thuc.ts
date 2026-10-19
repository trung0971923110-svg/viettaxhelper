"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";

export interface CompanyUser {
  id: string;
  username: string;
  role: string;
  full_name: string;
  employee_code?: string;
  email: string;
  phone?: string | null;
  phoneNumber?: string | null;
  department?: string;
  position?: string;
  permissions?: string[];
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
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
      const res = await fetch("/api/xac-thuc/thong-tin-ca-nhan", { cache: "no-store" });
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
        const res = await fetch("/api/xac-thuc/dang-nhap", {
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
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Lỗi kết nối máy chủ";
        return { data: null, error: { message } };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 3. Đăng ký tài khoản nội bộ mới (đồng bộ 2 chiều với Supabase)
  const signUp = useCallback(
    async (payload: {
      username: string;
      password: string;
      full_name: string;
      email?: string;
      phone?: string;
      department?: string;
      position?: string;
    }) => {
      try {
        setLoading(true);
        const res = await fetch("/api/xac-thuc/dang-ky", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.ok && data.success) {
          const u: CompanyUser = {
            ...data.user,
            user_metadata: {
              full_name: data.user.full_name || "Nhân viên",
              name: data.user.full_name || "Nhân viên",
              role: data.user.role || "EMPLOYEE",
            },
          };
          setUser(u);
          return { data: u, error: null };
        } else {
          return { data: null, error: { message: data.error || data.message || "Đăng ký tài khoản không thành công" } };
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Lỗi kết nối máy chủ khi đăng ký";
        return { data: null, error: { message } };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // 4. Đăng xuất tài khoản nội bộ
  const signOut = useCallback(async () => {
    try {
      setLoading(true);
      await fetch("/api/xac-thuc/dang-xuat", { method: "POST" });
      setUser(null);
      if (typeof window !== "undefined") {
        try {
          sessionStorage.clear();
        } catch {}
        // Tự động tải lại toàn bộ trang (Hard reload / Shift+F5)
        if (window.location.pathname === "/dang-nhap") {
          window.location.reload();
        } else {
          window.location.href = "/dang-nhap";
        }
      }
    } catch (err) {
      console.error("Lỗi khi đăng xuất:", err);
      if (typeof window !== "undefined") {
        if (window.location.pathname === "/dang-nhap") {
          window.location.reload();
        } else {
          window.location.href = "/dang-nhap";
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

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
    signUp,
    signUpWithEmail: signUp,
    signOut,
    checkSession,
    // Google & Magic Link đã được gỡ bỏ cho hệ thống nội bộ công ty
    signInWithGoogle: async () => ({
      data: null,
      error: { message: "Đăng nhập Google đã bị vô hiệu hóa vì hệ thống dành riêng cho công ty." },
    }),
    signInWithMagicLink: async () => ({
      data: null,
      error: { message: "Tính năng Magic Link không khả dụng trên hệ thống nội bộ." },
    }),
    switchToGuestMode: () => {},
  };
}
