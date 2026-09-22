"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabaseClient";
import { User, Session } from "@supabase/supabase-js";
import { useSettingsStore } from "@/stores/settings-store";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const { guestMode, setGuestMode } = useSettingsStore();

  useEffect(() => {
    // 1. Kiểm tra session hiện tại khi load trang
    const checkSession = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          setSession(data.session);
          setUser(data.session.user);
          setGuestMode(false);
        } else {
          setGuestMode(true);
        }
      } catch (err) {
        console.error("Lỗi khi kiểm tra session:", err);
      } finally {
        setLoading(false);
      }
    };

    checkSession();

    // 2. Lắng nghe thay đổi trạng thái đăng nhập (Realtime Auth Listener)
    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          setGuestMode(false);
        } else {
          setGuestMode(true);
        }
        setLoading(false);
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [setGuestMode]);

  // Đăng nhập bằng Google OAuth
  const signInWithGoogle = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // Đăng nhập bằng Email & Mật khẩu
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // Đăng ký tài khoản mới bằng Email & Mật khẩu
  const signUpWithEmail = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // Đăng nhập bằng Magic Link (gửi email đăng nhập nhanh)
  const signInWithMagicLink = useCallback(async (email: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        },
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // Đăng xuất và chuyển về chế độ khách
  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      setGuestMode(true);
    } catch (err) {
      console.error("Lỗi khi đăng xuất:", err);
    }
  }, [setGuestMode]);

  // Chuyển sang Chế độ Khách chủ động
  const switchToGuestMode = useCallback(() => {
    setGuestMode(true);
  }, [setGuestMode]);

  return {
    user,
    session,
    loading,
    isGuest: guestMode && !user,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithMagicLink,
    signOut,
    switchToGuestMode,
  };
}
