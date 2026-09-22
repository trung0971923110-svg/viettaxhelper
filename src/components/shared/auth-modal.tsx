"use client";

import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { X, Mail, Lock, Sparkles, AlertCircle, CheckCircle2, Shield, ArrowRight } from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGuest?: () => void;
}

export default function AuthModal({ isOpen, onClose, onSelectGuest }: AuthModalProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, signInWithMagicLink } = useAuth();
  
  const [authMethod, setAuthMethod] = useState<"password" | "magic_link">("password");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  // 1. Đăng nhập bằng Google
  const handleGoogleSignIn = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg((error as any)?.message || "Không thể kết nối Google OAuth");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi đăng nhập Google");
    } finally {
      setLoading(false);
    }
  };

  // 2. Đăng nhập / Đăng ký bằng Email & Mật khẩu
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Vui lòng nhập đầy đủ Email và Mật khẩu");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      if (isSignUp) {
        const { error } = await signUpWithEmail(email, password);
        if (error) {
          setErrorMsg((error as any)?.message || "Đăng ký không thành công");
        } else {
          setSuccessMsg("Tạo tài khoản thành công! Vui lòng kiểm tra hộp thư email để kích hoạt tài khoản (nếu có xác thực).");
        }
      } else {
        const { error } = await signInWithEmail(email, password);
        if (error) {
          setErrorMsg((error as any)?.message || "Email hoặc mật khẩu không chính xác");
        } else {
          setSuccessMsg("Đăng nhập thành công!");
          setTimeout(() => {
            onClose();
          }, 1000);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi xử lý xác thực");
    } finally {
      setLoading(false);
    }
  };

  // 3. Đăng nhập qua Magic Link
  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setErrorMsg("Vui lòng nhập địa chỉ Email của bạn");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      const { error } = await signInWithMagicLink(email);
      if (error) {
        setErrorMsg((error as any)?.message || "Không thể gửi email đăng nhập nhanh");
      } else {
        setSuccessMsg("Đã gửi liên kết đăng nhập vào email của bạn! Vui lòng kiểm tra hộp thư.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi gửi liên kết");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Nút đóng */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors z-10"
        >
          <X size={20} />
        </button>

        <div className="p-6 sm:p-8">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 mb-3">
              <Shield size={26} />
            </div>
            <h3 className="text-2xl font-bold text-slate-900 dark:text-white">
              Đăng nhập VietTaxHelper
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Đồng bộ dữ liệu lương, dự phóng thuế và tạm ứng trên Cloud
            </p>
          </div>

          {/* Thông báo Alert */}
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 size={16} className="shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* HÌNH THỨC 1: GOOGLE OAUTH */}
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl font-medium shadow-sm transition-all text-sm mb-5 group"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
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
            <span>Tiếp tục với Google</span>
          </button>

          {/* Đường kẻ phân cách */}
          <div className="relative flex items-center justify-center mb-5">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full"></div>
            <span className="bg-white dark:bg-slate-900 px-3 text-xs text-slate-400 uppercase tracking-wider font-semibold">
              Hoặc dùng Email
            </span>
          </div>

          {/* Tab chọn Email Password vs Magic Link */}
          <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl mb-4 text-xs font-medium">
            <button
              type="button"
              onClick={() => setAuthMethod("password")}
              className={`flex-1 py-1.5 rounded-lg transition-all ${
                authMethod === "password"
                  ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              Mật khẩu
            </button>
            <button
              type="button"
              onClick={() => setAuthMethod("magic_link")}
              className={`flex-1 py-1.5 rounded-lg transition-all flex items-center justify-center gap-1 ${
                authMethod === "magic_link"
                  ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
            >
              <Sparkles size={13} />
              <span>Magic Link (OTP)</span>
            </button>
          </div>

          {/* HÌNH THỨC 2: EMAIL & PASSWORD */}
          {authMethod === "password" ? (
            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Địa chỉ Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 text-slate-400" size={16} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tenban@email.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Mật khẩu
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 text-slate-400" size={16} />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm"
              >
                {loading ? "Đang xử lý..." : isSignUp ? "Đăng ký tài khoản" : "Đăng nhập"}
              </button>

              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setIsSignUp(!isSignUp)}
                  className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
                >
                  {isSignUp
                    ? "Đã có tài khoản? Đăng nhập ngay"
                    : "Chưa có tài khoản? Đăng ký miễn phí"}
                </button>
              </div>
            </form>
          ) : (
            /* HÌNH THỨC 3: MAGIC LINK (KHÔNG CẦN NHỚ PASS) */
            <form onSubmit={handleMagicLink} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nhập Email để nhận liên kết đăng nhập nhanh
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 text-slate-400" size={16} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tenban@email.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Hệ thống sẽ gửi một liên kết an toàn vào email. Bạn chỉ cần nhấp vào liên kết để vào web ngay lập tức mà không cần tạo mật khẩu.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm"
              >
                {loading ? "Đang gửi liên kết..." : "Gửi liên kết đăng nhập vào Email"}
              </button>
            </form>
          )}

          {/* LỰA CHỌN CHUYỂN SANG CHẾ ĐỘ KHÁCH */}
          <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSelectGuest?.();
              }}
              className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 font-medium py-1 px-3 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <span>Tiếp tục với tư cách Khách (Không lưu trên Cloud)</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
