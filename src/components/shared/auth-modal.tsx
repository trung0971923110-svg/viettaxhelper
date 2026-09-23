"use client";

import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import {
  X,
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
} from "lucide-react";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGuest?: () => void;
}

export default function AuthModal({
  isOpen,
  onClose,
  onSelectGuest,
}: AuthModalProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, signInWithMagicLink } =
    useAuth();

  const [authMethod, setAuthMethod] = useState<"password" | "magic_link">("password");
  const [isSignUp, setIsSignUp] = useState(false);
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

  // Auto focus email khi mở modal
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => emailRef.current?.focus(), 200);
    }
  }, [isOpen]);

  // Reset form khi chuyển đổi đăng nhập ↔ đăng ký
  useEffect(() => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPassword("");
    setConfirmPassword("");
  }, [isSignUp, authMethod]);

  if (!isOpen) return null;

  // === 1. Đăng nhập bằng Google ===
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
      // Nếu thành công, trình duyệt sẽ redirect sang Google → không cần tắt loading
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi đăng nhập Google");
      setGoogleLoading(false);
    }
  };

  // === 2. Đăng nhập / Đăng ký bằng Email & Mật khẩu ===
  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate cơ bản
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

    // Kiểm tra xác nhận mật khẩu khi đăng ký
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
        // ĐĂNG KÝ: Thông tin sẽ được lưu vào Supabase auth.users
        // Trigger handle_new_user() sẽ tự tạo profile trong bảng profiles
        const { error } = await signUpWithEmail(email, password, fullName || undefined);
        if (error) {
          setErrorMsg(
            (error as any)?.message || "Đăng ký không thành công. Vui lòng thử lại."
          );
        } else {
          setSuccessMsg(
            "🎉 Tạo tài khoản thành công! Vui lòng kiểm tra hộp thư email để kích hoạt tài khoản."
          );
        }
      } else {
        // ĐĂNG NHẬP
        const { error } = await signInWithEmail(email, password);
        if (error) {
          // Phiên dịch lỗi Supabase sang tiếng Việt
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
          setSuccessMsg("✅ Đăng nhập thành công!");
          setTimeout(() => {
            onClose();
          }, 800);
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi xử lý xác thực");
    } finally {
      setLoading(false);
    }
  };

  // === 3. Đăng nhập qua Magic Link ===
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
          "📧 Đã gửi liên kết đăng nhập vào email của bạn! Kiểm tra hộp thư (kể cả thư rác)."
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi gửi liên kết");
    } finally {
      setLoading(false);
    }
  };

  // Close modal khi click ngoài
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={handleBackdropClick}
    >
      <div className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden max-h-[95vh] overflow-y-auto">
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
              {isSignUp ? "Tạo tài khoản mới" : "Đăng nhập VietTaxHelper"}
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {isSignUp
                ? "Đăng ký để lưu trữ và đồng bộ dữ liệu lương trên Cloud"
                : "Đồng bộ dữ liệu lương, dự phóng thuế và tạm ứng trên Cloud"}
            </p>
          </div>

          {/* Thông báo Alert */}
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-xl text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* ═══════════ GOOGLE OAUTH ═══════════ */}
          <button
            onClick={handleGoogleSignIn}
            disabled={googleLoading || loading}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 rounded-xl font-medium shadow-sm transition-all text-sm mb-2 group disabled:opacity-50"
          >
            {googleLoading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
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
            )}
            <span>
              {googleLoading ? "Đang chuyển đến Google..." : "Tiếp tục với Google"}
            </span>
          </button>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 text-center mb-5">
            Nếu đã đăng nhập Google trước đó, hệ thống sẽ hiện đề xuất tài khoản có sẵn
          </p>

          {/* Đường kẻ phân cách */}
          <div className="relative flex items-center justify-center mb-5">
            <div className="border-t border-slate-200 dark:border-slate-800 w-full"></div>
            <span className="absolute bg-white dark:bg-slate-900 px-3 text-xs text-slate-400 uppercase tracking-wider font-semibold">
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

          {/* ═══════════ EMAIL & PASSWORD ═══════════ */}
          {authMethod === "password" ? (
            <form onSubmit={handleEmailAuth} className="space-y-3">
              {/* Trường Họ tên — chỉ hiện khi đăng ký */}
              {isSignUp && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-3 text-slate-400"
                      size={16}
                    />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn A"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Địa chỉ Email
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-3.5 top-3 text-slate-400"
                    size={16}
                  />
                  <input
                    ref={emailRef}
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
                  <Lock
                    className="absolute left-3.5 top-3 text-slate-400"
                    size={16}
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    minLength={6}
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Trường Xác nhận mật khẩu — chỉ hiện khi đăng ký */}
              {isSignUp && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Xác nhận mật khẩu
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-3 text-slate-400"
                      size={16}
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu"
                      minLength={6}
                      className={`w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800/80 border rounded-xl text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none ${
                        confirmPassword && confirmPassword !== password
                          ? "border-red-400 dark:border-red-600"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    />
                  </div>
                  {confirmPassword && confirmPassword !== password && (
                    <p className="text-[11px] text-red-500 mt-1">
                      Mật khẩu không khớp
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
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Đang xử lý...</span>
                  </>
                ) : isSignUp ? (
                  "Tạo tài khoản"
                ) : (
                  "Đăng nhập"
                )}
              </button>

              <div className="text-center pt-1">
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
            /* ═══════════ MAGIC LINK ═══════════ */
            <form onSubmit={handleMagicLink} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nhập Email để nhận liên kết đăng nhập nhanh
                </label>
                <div className="relative">
                  <Mail
                    className="absolute left-3.5 top-3 text-slate-400"
                    size={16}
                  />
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
                  Hệ thống sẽ gửi một liên kết an toàn vào email. Bạn chỉ cần nhấp vào
                  liên kết để vào web ngay lập tức mà không cần tạo mật khẩu.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl font-semibold text-sm transition-colors shadow-sm flex items-center justify-center gap-2"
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
