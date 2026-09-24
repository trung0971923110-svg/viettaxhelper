"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import {
  Mail,
  Lock,
  User,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Shield,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  ArrowLeft,
  Cloud,
  Check,
  Laptop,
  LogOut,
  Calculator,
  FileSpreadsheet,
  Bot,
  UserCheck,
} from "lucide-react";

export default function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("tab") === "signup";
  const redirectParam = searchParams.get("redirect") || "/";

  const {
    user,
    loading: authLoading,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signInWithMagicLink,
    signOut,
    switchToGuestMode,
  } = useAuth();

  const [authMethod, setAuthMethod] = useState<"password" | "magic_link">("password");
  const [isSignUp, setIsSignUp] = useState(initialMode);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);

  // Cập nhật khi param tab thay đổi
  useEffect(() => {
    if (searchParams.get("tab") === "signup") {
      setIsSignUp(true);
    } else if (searchParams.get("tab") === "login") {
      setIsSignUp(false);
    }
  }, [searchParams]);

  // Reset form khi chuyển đổi đăng nhập ↔ đăng ký hoặc phương thức
  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword("");
    setConfirmPassword("");
  }, [isSignUp, authMethod]);

  // Auto focus email khi load
  useEffect(() => {
    if (!user) {
      setTimeout(() => emailRef.current?.focus(), 250);
    }
  }, [user]);

  // === 1. Đăng nhập Google ===
  const handleGoogleSignIn = async () => {
    try {
      setGoogleLoading(true);
      setErrorMsg(null);
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(
          (error as any)?.message || "Không thể kết nối Google. Vui lòng thử lại."
        );
        setGoogleLoading(false);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi đăng nhập Google");
      setGoogleLoading(false);
    }
  };

  // === 2. Đăng nhập / Đăng ký Email & Password ===
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      setErrorMsg("Vui lòng nhập địa chỉ Email");
      return;
    }
    if (!password) {
      setErrorMsg("Vui lòng nhập Mật khẩu");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Mật khẩu phải có ít nhất 6 ký tự");
      return;
    }

    if (isSignUp) {
      if (!confirmPassword) {
        setErrorMsg("Vui lòng xác nhận lại Mật khẩu");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Mật khẩu xác nhận không khớp");
        return;
      }
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      if (isSignUp) {
        const { error } = await signUpWithEmail(email, password, fullName || undefined);
        if (error) {
          setErrorMsg(
            (error as any)?.message || "Đăng ký không thành công. Vui lòng thử lại."
          );
        } else {
          setSuccessMsg(
            "🎉 Tạo tài khoản thành công! Vui lòng kiểm tra hộp thư email để kích hoạt tài khoản của bạn."
          );
        }
      } else {
        const { error } = await signInWithEmail(email, password);
        if (error) {
          const msg = (error as any)?.message || "";
          if (msg.includes("Invalid login credentials")) {
            setErrorMsg("Email hoặc mật khẩu không chính xác");
          } else if (msg.includes("Email not confirmed")) {
            setErrorMsg(
              "Email chưa được kích hoạt. Vui lòng kiểm tra hộp thư và nhấn link xác nhận."
            );
          } else {
            setErrorMsg(msg || "Đăng nhập không thành công");
          }
        } else {
          setSuccessMsg("✅ Đăng nhập thành công! Đang chuyển hướng...");
          setTimeout(() => {
            router.push(redirectParam);
            router.refresh();
          }, 800);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi xử lý xác thực");
    } finally {
      setLoading(false);
    }
  };

  // === 3. Magic Link ===
  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErrorMsg("Vui lòng nhập địa chỉ Email của bạn");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      const { error } = await signInWithMagicLink(email);
      if (error) {
        setErrorMsg(
          (error as any)?.message || "Không thể gửi email đăng nhập nhanh"
        );
      } else {
        setSuccessMsg(
          "📧 Đã gửi liên kết đăng nhập vào email của bạn! Vui lòng kiểm tra hộp thư."
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi gửi liên kết");
    } finally {
      setLoading(false);
    }
  };

  // === 4. Tiếp tục với Chế độ Khách ===
  const handleContinueAsGuest = () => {
    switchToGuestMode();
    router.push(redirectParam);
  };

  // SKELETON KHI KIỂM TRA SESSION
  if (authLoading) {
    return (
      <div className="flex-1 flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
          <p className="text-sm text-slate-500">Đang kiểm tra trạng thái đăng nhập...</p>
        </div>
      </div>
    );
  }

  // NẾU NGƯỜI DÙNG ĐÃ ĐĂNG NHẬP
  if (user) {
    return (
      <div className="w-full max-w-2xl mx-auto py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 mb-6 transition-colors"
        >
          <ArrowLeft size={16} /> Quay lại trang chủ
        </Link>

        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xl p-6 sm:p-10">
          <div className="text-center pb-6 border-b border-slate-100 dark:border-slate-700">
            <div className="inline-flex items-center justify-center p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 mb-4">
              <UserCheck size={36} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Bạn đã đăng nhập!
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
              Tài khoản hiện đang được kết nối và đồng bộ dữ liệu với Supabase Cloud.
            </p>
          </div>

          <div className="my-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700 flex items-center gap-4">
            {user.user_metadata?.avatar_url || user.user_metadata?.picture ? (
              <img
                src={user.user_metadata?.avatar_url || user.user_metadata?.picture}
                alt="Avatar"
                className="w-14 h-14 rounded-full border-2 border-emerald-500 shrink-0"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-14 h-14 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl shrink-0">
                {(user.user_metadata?.full_name || user.email || "U")[0].toUpperCase()}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white truncate">
                {user.user_metadata?.full_name || user.user_metadata?.name || "Người dùng VietTaxHelper"}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.email}
              </p>
              <div className="flex items-center gap-1.5 mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                <Cloud size={13} />
                <span>Trạng thái: Đã đồng bộ Đám mây</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Lối tắt nhanh
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Link
                href="/gross-net"
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-slate-700/50 transition-all flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Calculator size={18} className="text-emerald-600 shrink-0" />
                <span>Tính lương Gross/Net</span>
              </Link>
              <Link
                href="/bang-luong-hang-loat"
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-slate-700/50 transition-all flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <FileSpreadsheet size={18} className="text-emerald-600 shrink-0" />
                <span>Bảng lương Excel</span>
              </Link>
              <Link
                href="/tro-ly-ai"
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 hover:bg-emerald-50/50 dark:hover:bg-slate-700/50 transition-all flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200"
              >
                <Bot size={18} className="text-emerald-600 shrink-0" />
                <span>Trợ lý AI Thuế</span>
              </Link>
            </div>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700 flex flex-col sm:flex-row gap-3">
            <Link
              href="/"
              className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm text-center"
            >
              Về Trang chủ
            </Link>
            <button
              onClick={() => signOut()}
              className="py-3 px-5 border border-slate-300 dark:border-slate-600 hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:hover:bg-red-950/40 text-slate-700 dark:text-slate-300 rounded-xl font-semibold text-sm transition-all flex items-center justify-center gap-2"
            >
              <LogOut size={16} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // GIAO DIỆN FORM ĐĂNG NHẬP / ĐĂNG KÝ
  return (
    <div className="w-full max-w-5xl mx-auto py-6 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 mb-8 transition-colors"
      >
        <ArrowLeft size={16} /> Quay lại trang chủ
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        {/* CỘT TRÁI: GIỚI THIỆU & LỢI ÍCH TÀI KHOẢN */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 text-xs font-semibold mb-3">
              <Shield size={14} />
              <span>Tài khoản VietTaxHelper</span>
            </div>
            <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Quản lý Lương & Thuế <br />
              <span className="text-emerald-600 dark:text-emerald-400">
                An toàn & Đồng bộ
              </span>
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Tạo tài khoản hoặc đăng nhập để lưu trữ dữ liệu cá nhân hóa, tự động dự phòng số thuế cuối năm và không bỏ lỡ quyền lợi giảm trừ thuế TNCN.
            </p>
          </div>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Cloud size={20} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Đồng bộ Đám mây Đa thiết bị
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Dữ liệu bảng lương, dự phòng thuế được đồng bộ tự động giữa điện thoại và máy tính.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Bot size={20} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Lưu lịch sử Trợ lý Thuế AI
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Lưu lại các cuộc hội thoại tư vấn luật thuế, phân tích phiếu lương để tra cứu khi cần.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 shadow-sm">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Shield size={20} />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Bảo mật & Riêng tư cấp cao
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Mã hóa AES-256 an toàn, bảo vệ dữ liệu tài chính của bạn trước mọi truy cập trái phép.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-3">
            <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-xs text-emerald-800 dark:text-emerald-300 font-medium">
              Hoàn toàn miễn phí, không phát sinh chi phí cho người lao động.
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KHỐI FORM ĐĂNG NHẬP / ĐĂNG KÝ */}
        <div className="lg:col-span-7">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            {/* TAB CHUYỂN ĐỔI ĐĂNG NHẬP ↔ ĐĂNG KÝ */}
            <div className="grid grid-cols-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/50">
              <button
                type="button"
                onClick={() => setIsSignUp(false)}
                className={`py-4 text-sm font-bold transition-all relative ${
                  !isSignUp
                    ? "text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-800"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-700/50"
                }`}
              >
                Đăng nhập
                {!isSignUp && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsSignUp(true)}
                className={`py-4 text-sm font-bold transition-all relative ${
                  isSignUp
                    ? "text-emerald-600 dark:text-emerald-400 bg-white dark:bg-slate-800"
                    : "text-slate-500 hover:text-slate-700 dark:text-slate-400 hover:bg-slate-100/50 dark:hover:bg-slate-700/50"
                }`}
              >
                Tạo tài khoản
                {isSignUp && (
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 dark:bg-emerald-400" />
                )}
              </button>
            </div>

            <div className="p-6 sm:p-8">
              {/* THÔNG BÁO ALERT */}
              {errorMsg && (
                <div className="mb-5 p-3.5 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-2xl text-xs text-red-600 dark:text-red-400 flex items-start gap-2.5">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMsg}</span>
                </div>
              )}
              {successMsg && (
                <div className="mb-5 p-3.5 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{successMsg}</span>
                </div>
              )}

              {/* 1. NÚT ĐĂNG NHẬP GOOGLE OAUTH */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-2xl font-semibold shadow-sm transition-all text-sm mb-3 group disabled:opacity-50"
              >
                {googleLoading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    />
                  </svg>
                )}
                <span>
                  {googleLoading
                    ? "Đang chuyển đến Google..."
                    : isSignUp
                    ? "Đăng ký nhanh với Google"
                    : "Tiếp tục với Google"}
                </span>
              </button>
              <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center mb-6">
                Hỗ trợ đăng nhập nhanh bằng tài khoản Google có sẵn trên trình duyệt
              </p>

              {/* ĐƯỜNG KẺ PHÂN CÁCH */}
              <div className="relative flex items-center justify-center mb-6">
                <div className="border-t border-slate-200 dark:border-slate-700 w-full" />
                <span className="absolute bg-white dark:bg-slate-800 px-3 text-xs text-slate-400 uppercase tracking-wider font-semibold">
                  Hoặc bằng email
                </span>
              </div>

              {/* CHỌN PHƯƠNG THỨC EMAIL (MẬT KHẨU vs MAGIC LINK) */}
              <div className="flex p-1 bg-slate-100 dark:bg-slate-700/60 rounded-2xl mb-5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAuthMethod("password")}
                  className={`flex-1 py-2 rounded-xl transition-all ${
                    authMethod === "password"
                      ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  Mật khẩu
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMethod("magic_link")}
                  className={`flex-1 py-2 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                    authMethod === "magic_link"
                      ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  <Sparkles size={13} />
                  <span>Magic Link (Không cần mật khẩu)</span>
                </button>
              </div>

              {/* FORM MẬT KHẨU */}
              {authMethod === "password" ? (
                <form onSubmit={handleEmailAuth} className="space-y-4">
                  {isSignUp && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Họ và tên
                      </label>
                      <div className="relative">
                        <User
                          className="absolute left-3.5 top-3 text-slate-400"
                          size={18}
                        />
                        <input
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ví dụ: Nguyễn Văn A"
                          className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Địa chỉ Email
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-3 text-slate-400"
                        size={18}
                      />
                      <input
                        ref={emailRef}
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tenban@email.com"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Mật khẩu
                      </label>
                      {!isSignUp && (
                        <button
                          type="button"
                          onClick={() => setAuthMethod("magic_link")}
                          className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
                        >
                          Quên mật khẩu?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-3 text-slate-400"
                        size={18}
                      />
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        minLength={6}
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  {isSignUp && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                        Xác nhận lại mật khẩu
                      </label>
                      <div className="relative">
                        <Lock
                          className="absolute left-3.5 top-3 text-slate-400"
                          size={18}
                        />
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Nhập lại mật khẩu"
                          minLength={6}
                          className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all ${
                            confirmPassword && confirmPassword !== password
                              ? "border-red-400 dark:border-red-600"
                              : "border-slate-200 dark:border-slate-700"
                          }`}
                        />
                      </div>
                      {confirmPassword && confirmPassword !== password && (
                        <p className="text-[11px] text-red-500 mt-1">
                          Mật khẩu xác nhận không khớp
                        </p>
                      )}
                      {confirmPassword && confirmPassword === password && password.length >= 6 && (
                        <p className="text-[11px] text-emerald-500 mt-1 flex items-center gap-1">
                          <CheckCircle2 size={12} /> Mật khẩu khớp
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 mt-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Đang xử lý...</span>
                      </>
                    ) : isSignUp ? (
                      "Hoàn tất đăng ký"
                    ) : (
                      "Đăng nhập vào hệ thống"
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setIsSignUp(!isSignUp)}
                      className="text-xs text-emerald-600 dark:text-emerald-400 font-medium hover:underline"
                    >
                      {isSignUp
                        ? "Đã có tài khoản? Nhấn vào đây để đăng nhập"
                        : "Chưa có tài khoản? Đăng ký hoàn toàn miễn phí"}
                    </button>
                  </div>
                </form>
              ) : (
                /* FORM MAGIC LINK */
                <form onSubmit={handleMagicLink} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Địa chỉ Email nhận liên kết đăng nhập
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-3 text-slate-400"
                        size={18}
                      />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="tenban@email.com"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none transition-all"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      Hệ thống sẽ gửi một liên kết bảo mật vào email. Bạn chỉ cần nhấp vào
                      liên kết trong thư để đăng nhập ngay mà không cần nhớ mật khẩu.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={16} className="animate-spin" />
                        <span>Đang gửi liên kết...</span>
                      </>
                    ) : (
                      "Gửi liên kết đăng nhập vào Email"
                    )}
                  </button>
                </form>
              )}

              {/* LỰA CHỌN CHUYỂN SANG CHẾ ĐỘ KHÁCH */}
              <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-700 text-center">
                <button
                  type="button"
                  onClick={handleContinueAsGuest}
                  className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-medium py-1.5 px-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/60 transition-colors"
                >
                  <Laptop size={14} />
                  <span>Tiếp tục dùng dưới Chế độ Khách (Offline / Ẩn danh)</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
