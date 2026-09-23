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
      async (event, newSession) => {
        setSession(newSession);
        setUser(newSession?.user ?? null);
        if (newSession?.user) {
          setGuestMode(false);

          // Khi đăng nhập thành công (bao gồm Google OAuth),
          // đảm bảo profile được tạo/cập nhật trong DB
          if (event === "SIGNED_IN" || event === "USER_UPDATED") {
            await upsertProfile(newSession.user);
          }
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

  // === Lưu / Cập nhật profile người dùng vào Supabase ===
  const upsertProfile = async (authUser: User) => {
    try {
      const profileData = {
        id: authUser.id,
        email: authUser.email || "",
        full_name:
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          authUser.email?.split("@")[0] ||
          "",
        avatar_url:
          authUser.user_metadata?.avatar_url ||
          authUser.user_metadata?.picture ||
          null,
        updated_at: new Date().toISOString(),
      };

      const { error } = await supabase
        .from("profiles")
        .upsert(profileData, { onConflict: "id" });

      if (error) {
        // Nếu trigger đã tạo profile rồi thì không sao — chỉ log cảnh báo
        console.warn("Lưu profile (upsert):", error.message);
      }
    } catch (err) {
      console.warn("Ngoại lệ khi upsert profile:", err);
    }
  };

  // === Đăng nhập bằng Google OAuth ===
  // Redirect đến trang đăng nhập Google. Nếu đã đăng nhập Google trước đó
  // thì Google sẽ tự hiện popup chọn tài khoản (account chooser).
  const signInWithGoogle = useCallback(async () => {
    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          // Redirect về /auth/callback để exchange code → session
          redirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback`
              : undefined,
          queryParams: {
            // Luôn hiện popup chọn tài khoản Google (nếu đã login nhiều tài khoản)
            prompt: "select_account",
            access_type: "offline",
          },
        },
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // === Đăng nhập bằng Email & Mật khẩu ===
  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        return { data, error };
      } catch (err: any) {
        return { data: null, error: err };
      }
    },
    []
  );

  // === Đăng ký tài khoản mới bằng Email & Mật khẩu ===
  // Thông tin sẽ được lưu vào auth.users của Supabase
  // và trigger on_auth_user_created sẽ tạo profile tự động
  const signUpWithEmail = useCallback(
    async (email: string, password: string, fullName?: string) => {
      try {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined"
                ? `${window.location.origin}/auth/callback`
                : undefined,
            data: {
              // Metadata sẽ được trigger handle_new_user() lưu vào profiles
              full_name: fullName || email.split("@")[0],
            },
          },
        });
        return { data, error };
      } catch (err: any) {
        return { data: null, error: err };
      }
    },
    []
  );

  // === Đăng nhập bằng Magic Link (gửi email đăng nhập nhanh) ===
  const signInWithMagicLink = useCallback(async (email: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo:
            typeof window !== "undefined"
              ? `${window.location.origin}/auth/callback`
              : undefined,
        },
      });
      return { data, error };
    } catch (err: any) {
      return { data: null, error: err };
    }
  }, []);

  // === Đăng xuất và chuyển về chế độ khách ===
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

  // === Chuyển sang Chế độ Khách chủ động ===
  const switchToGuestMode = useCallback(() => {
    setGuestMode(true);
  }, [setGuestMode]);

  return {
    user,
    session,
    loading,
    isGuest: guestMode && !user,
    isLoggedIn: !!user,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithMagicLink,
    signOut,
    switchToGuestMode,
  };
}
