"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import {
  Lock,
  User,
  Eye,
  EyeSlash as EyeOff,
  CircleNotch as Loader2,
  WarningCircle as AlertCircle,
  CheckCircle as CheckCircle2,
  Calculator,
  ShieldCheck,
  Sun,
  Moon,
  SignOut as LogOut,
  ArrowRight,
  IconContext,
  Envelope,
  Phone,
  Buildings,
  IdentificationCard,
  UserPlus,
  SignIn,
} from "@phosphor-icons/react";

export default function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect") || "/";

  const { user, loading: authLoading, signIn, signUp, signOut } = useAuth();

  // Chế độ: 'login' (Đăng nhập) hoặc 'register' (Đăng ký tài khoản)
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  // State form Đăng nhập
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // State form Đăng ký
  const [regFullName, setRegFullName] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regDept, setRegDept] = useState("Phòng Kỹ Thuật");
  const [regPosition, setRegPosition] = useState("Nhân viên");
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const regFullNameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setMounted(true);
    setIsDark(document.documentElement.classList.contains("dark"));
    if (!user) {
      setTimeout(() => usernameRef.current?.focus(), 200);
    }
  }, [user]);

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  // Xử lý đăng nhập
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim()) {
      setErrorMsg("Vui lòng nhập Tên đăng nhập");
      return;
    }
    if (!password) {
      setErrorMsg("Vui lòng nhập Mật khẩu");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const { data, error } = await signIn(username.trim(), password);

      if (error || !data) {
        setErrorMsg(error?.message || "Tên đăng nhập hoặc mật khẩu không chính xác");
      } else {
        setSuccessMsg("Đăng nhập thành công! Đang chuyển hướng...");
        setTimeout(() => {
          router.push(redirectParam);
          router.refresh();
        }, 400);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi xử lý xác thực");
    } finally {
      setLoading(false);
    }
  };

  // Xử lý đăng ký tài khoản mới (đồng bộ trực tiếp Supabase)
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!regFullName.trim()) {
      setErrorMsg("Vui lòng nhập Họ và tên.");
      return;
    }
    if (!regUsername.trim()) {
      setErrorMsg("Vui lòng nhập Tên đăng nhập.");
      return;
    }
    if (!regPassword || regPassword.length < 6) {
      setErrorMsg("Mật khẩu phải có ít nhất 6 ký tự.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không trùng khớp.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const { data, error } = await signUp({
        username: regUsername.trim().toLowerCase(),
        password: regPassword,
        full_name: regFullName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim(),
        department: regDept,
        position: regPosition.trim() || "Nhân viên",
      });

      if (error || !data) {
        setErrorMsg(error?.message || "Đăng ký tài khoản không thành công.");
      } else {
        setSuccessMsg("Đăng ký tài khoản thành công! Dữ liệu đã đồng bộ lên Supabase. Đang chuyển hướng...");
        setTimeout(() => {
          router.push(redirectParam);
          router.refresh();
        }, 600);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Lỗi xử lý đăng ký tài khoản");
    } finally {
      setLoading(false);
    }
  };

  // Loading skeleton khi khởi tạo
  if (authLoading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-8 text-emerald-600 animate-spin" />
          <p className="text-sm text-slate-500">Đang tải...</p>
        </div>
      </div>
    );
  }

  // Trường hợp đã đăng nhập
  if (user) {
    return (
      <div className="min-h-[75vh] flex flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 p-8 text-center">
          <div className="size-16 mx-auto mb-4 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xl font-mono">
            {(user.username || "NV").slice(0, 2).toUpperCase()}
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Bạn đã đăng nhập
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Tài khoản: <strong className="text-slate-800 dark:text-slate-200">{user.username}</strong> ({user.role === "admin" || user.role === "SUPER_ADMIN" ? "Quản trị viên" : "Nhân viên"})
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <button
              onClick={() => router.push(redirectParam)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2"
            >
              <span>Tiếp tục vào hệ thống</span>
              <ArrowRight size={16} />
            </button>
            <button
              onClick={() => signOut()}
              className="w-full py-2.5 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 active:scale-[0.98] cursor-pointer rounded-2xl font-semibold text-xs transition-colors flex items-center justify-center gap-2"
            >
              <LogOut size={14} />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Giao diện Đăng nhập / Đăng ký
  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 relative">
        {/* Nút chuyển đổi sáng/tối tinh tế góc trên bên phải */}
        <div className="w-full max-w-md flex justify-end mb-4">
          <button
            onClick={toggleDarkMode}
            aria-label={isDark ? "Giao diện sáng" : "Giao diện tối"}
            title={isDark ? "Giao diện sáng" : "Giao diện tối"}
            className="p-2.5 rounded-2xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-white dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 active:scale-[0.98] cursor-pointer transition-all shadow-xs"
          >
            {mounted && isDark ? (
              <Sun size={18} className="text-amber-400" />
            ) : (
              <Moon size={18} className="text-slate-600 dark:text-slate-300" />
            )}
          </button>
        </div>

        {/* 1. LOGO TRUNG TÂM */}
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="flex items-center gap-3 mb-2">
            <div className="relative flex items-center justify-center size-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white shadow-lg shadow-emerald-500/30">
              <Calculator className="size-6 text-white" />
              <div className="absolute -bottom-0.5 -right-0.5 size-3.5 bg-amber-400 rounded-full border-2 border-white dark:border-slate-900 flex items-center justify-center">
                <span className="size-1.5 bg-white rounded-full"></span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-2xl sm:text-3xl tracking-tight text-slate-900 dark:text-white">
                VietTax<span className="text-emerald-600 dark:text-emerald-400">Helper</span>
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-extrabold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80 font-mono">
                2026
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Hệ Thống Quản Trị Lương, Chấm Công & Thuế Nội Bộ
          </p>
        </div>

        {/* 2. KHỐI FORM CHÍNH */}
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 sm:p-8">
            {/* Tab chuyển đổi Đăng nhập / Đăng ký */}
            <div className="flex bg-slate-100 dark:bg-slate-900/80 p-1.5 rounded-2xl mb-6 border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("login");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                }}
                className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  authMode === "login"
                    ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                }`}
              >
                <SignIn size={16} />
                <span>Đăng Nhập</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode("register");
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setTimeout(() => regFullNameRef.current?.focus(), 150);
                }}
                className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  authMode === "register"
                    ? "bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-sm"
                    : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                }`}
              >
                <UserPlus size={16} />
                <span>Đăng Ký Tài Khoản</span>
              </button>
            </div>

            <div className="mb-5 text-center">
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                {authMode === "login" ? "Đăng Nhập Hệ Thống" : "Tạo Tài Khoản Mới"}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {authMode === "login"
                  ? "Nhập tên đăng nhập và mật khẩu để tiếp tục"
                  : "Dữ liệu đăng ký được đồng bộ 2 chiều trực tiếp với Supabase"}
              </p>
            </div>

            {/* Thông báo lỗi / thành công */}
            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-2xl text-xs text-red-600 dark:text-red-400 flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{successMsg}</span>
              </div>
            )}

            {/* A. FORM ĐĂNG NHẬP */}
            {authMode === "login" ? (
              <form onSubmit={handleLogin} className="flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tên đăng nhập hoặc Email
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-3.5 text-slate-400"
                      size={18}
                    />
                    <input
                      ref={usernameRef}
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Nhập tên đăng nhập hoặc email"
                      className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Mật khẩu
                  </label>
                  <div className="relative">
                    <Lock
                      className="absolute left-3.5 top-3.5 text-slate-400"
                      size={18}
                    />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu"
                      className="w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                      tabIndex={-1}
                      aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>Đang xác thực...</span>
                    </>
                  ) : (
                    <span>Đăng nhập</span>
                  )}
                </button>
              </form>
            ) : (
              /* B. FORM ĐĂNG KÝ TÀI KHOẢN MỚI */
              <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Họ và tên <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <IdentificationCard
                      className="absolute left-3.5 top-3.5 text-slate-400"
                      size={18}
                    />
                    <input
                      ref={regFullNameRef}
                      type="text"
                      required
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Văn An"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                    Tên đăng nhập <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <User
                      className="absolute left-3.5 top-3.5 text-slate-400"
                      size={18}
                    />
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                      placeholder="Ví dụ: nguyenvana"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Mật khẩu <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={18}
                      />
                      <input
                        type={showRegPassword ? "text" : "password"}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Tối thiểu 6 ký tự"
                        className="w-full pl-10 pr-9 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRegPassword(!showRegPassword)}
                        className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5"
                        tabIndex={-1}
                      >
                        {showRegPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Xác nhận mật khẩu <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={18}
                      />
                      <input
                        type={showRegPassword ? "text" : "password"}
                        required
                        value={regConfirmPassword}
                        onChange={(e) => setRegConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Email
                    </label>
                    <div className="relative">
                      <Envelope
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={18}
                      />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="email@company.vn"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Số điện thoại
                    </label>
                    <div className="relative">
                      <Phone
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={18}
                      />
                      <input
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0912..."
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Phòng ban
                    </label>
                    <div className="relative">
                      <Buildings
                        className="absolute left-3.5 top-3.5 text-slate-400"
                        size={18}
                      />
                      <select
                        value={regDept}
                        onChange={(e) => setRegDept(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white appearance-none"
                      >
                        <option value="Phòng Kỹ Thuật">Phòng Kỹ Thuật</option>
                        <option value="Phòng Kế Toán - Tài Chính">Phòng Kế Toán - Tài Chính</option>
                        <option value="Phòng Kinh Doanh">Phòng Kinh Doanh</option>
                        <option value="Hành chính">Hành chính</option>
                        <option value="Ban Giám Đốc">Ban Giám Đốc</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Chức vụ
                    </label>
                    <input
                      type="text"
                      value={regPosition}
                      onChange={(e) => setRegPosition(e.target.value)}
                      placeholder="Ví dụ: Nhân viên"
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer disabled:opacity-50 text-white rounded-2xl font-bold text-sm transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 size={18} className="animate-spin" />
                      <span>Đang tạo tài khoản & đồng bộ Supabase...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={18} />
                      <span>Đăng Ký Tài Khoản</span>
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Chuyển nhanh giữa 2 form */}
            <div className="mt-5 text-center">
              {authMode === "login" ? (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("register");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setTimeout(() => regFullNameRef.current?.focus(), 150);
                  }}
                  className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Chưa có tài khoản? Đăng ký tài khoản nhân viên mới
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("login");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                  }}
                  className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Đã có tài khoản? Quay lại đăng nhập
                </button>
              )}
            </div>

            {/* Bảo mật nội bộ */}
            <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-700 flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>Đồng bộ dữ liệu hai chiều trực tiếp với Supabase Database</span>
            </div>
          </div>
        </div>
      </div>
    </IconContext.Provider>
  );
}
