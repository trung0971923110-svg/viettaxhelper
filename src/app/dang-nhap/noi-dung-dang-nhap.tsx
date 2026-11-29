"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/dung-xac-thuc";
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
  SignOut as LogOut,
  ArrowRight,
  ArrowLeft,
  Key,
  IdentificationCard,
  Building,
  Info,
  Phone,
  Clock,
  ArrowClockwise,
} from "@phosphor-icons/react";

interface VerifiedEmployee {
  id: string;
  username: string;
  fullName: string;
  employeeCode: string;
  department: string;
  position?: string;
  phone?: string;
  phoneMasked?: string;
}

export default function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect") || "/";

  const { user, loading: authLoading, signIn, signOut } = useAuth();

  // Chế độ hiển thị: 'login' (Đăng nhập) hoặc 'forgot_password' (Quên mật khẩu)
  const [authView, setAuthView] = useState<"login" | "forgot_password">("login");

  // State form Đăng nhập
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // State form Quên mật khẩu
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [forgotIdentifier, setForgotIdentifier] = useState("");
  const [verifiedEmployee, setVerifiedEmployee] = useState<VerifiedEmployee | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);

  // State cho Bước 3 (Xác thực mã OTP 6 số từ điện thoại)
  const [otpDigits, setOtpDigits] = useState<string[]>(["", "", "", "", "", ""]);
  const [countdown, setCountdown] = useState<number>(60);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [phoneMasked, setPhoneMasked] = useState<string>("033 *** **65");

  // Thông báo & loading
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  const usernameRef = useRef<HTMLInputElement>(null);
  const forgotIdentifierRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Validation cú pháp theo thời gian thực (Real-time Inline Validation) cho Mã NV / Email
  const identifierValidation = useMemo<{
    status: "idle" | "valid" | "warning";
    message: string;
    type: "email" | "code" | "admin" | "empty";
  }>(() => {
    const val = forgotIdentifier.trim();
    if (!val) {
      return { status: "idle", message: "", type: "empty" };
    }

    // 1. Trường hợp Email (chứa ký tự '@')
    if (val.includes("@")) {
      const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
      if (emailRegex.test(val)) {
        return {
          status: "valid",
          message: "Định dạng Email hợp lệ (sẵn sàng xác thực)",
          type: "email",
        };
      }
      return {
        status: "warning",
        message: "Email chưa đúng định dạng chuẩn (Ví dụ: nhanvien@company.vn)",
        type: "email",
      };
    }

    // 2. Trường hợp Mã nhân sự / Tên đăng nhập
    const upper = val.toUpperCase();

    // Tài khoản Super Admin
    if (upper === "ADMIN" || upper === "ADMIN01" || upper.startsWith("ADMIN")) {
      return {
        status: "valid",
        message: "Tài khoản Quản trị viên (Super Admin) hợp lệ",
        type: "admin",
      };
    }

    // Tiền tố chuẩn: NV (Nhân viên), KT (Kế toán), TP (Trưởng phòng)
    const validPrefixes = ["NV", "KT", "TP"];
    const prefixMatch = validPrefixes.find((p) => upper.startsWith(p));

    if (!prefixMatch) {
      if (upper.length === 1 && ["N", "K", "T"].includes(upper)) {
        return {
          status: "warning",
          message: `Đang nhập tiền tố... Gợi ý: ${upper === "N" ? "NV" : upper === "K" ? "KT" : "TP"} (Ví dụ: ${upper === "N" ? "NV004" : upper === "K" ? "KT001" : "TP001"})`,
          type: "code",
        };
      }
      return {
        status: "warning",
        message: "Mã nhân sự cần bắt đầu bằng tiền tố NV, KT hoặc TP (Ví dụ: NV004, KT001, TP001)",
        type: "code",
      };
    }

    // Kiểm tra phần số sau tiền tố
    const suffix = upper.slice(2);
    if (suffix.length === 0) {
      return {
        status: "warning",
        message: `Tiền tố ${prefixMatch} hợp lệ. Vui lòng nhập tiếp 3 chữ số (Ví dụ: ${prefixMatch}004)`,
        type: "code",
      };
    }

    if (!/^\d+$/.test(suffix)) {
      return {
        status: "warning",
        message: `Sau tiền tố ${prefixMatch} chỉ bao gồm chữ số (Ví dụ: ${prefixMatch}004)`,
        type: "code",
      };
    }

    if (suffix.length < 3) {
      return {
        status: "warning",
        message: `Đang nhập mã: ${upper}... Vui lòng nhập đủ 3 chữ số (Ví dụ: ${prefixMatch}004)`,
        type: "code",
      };
    }

    if (suffix.length === 3) {
      return {
        status: "valid",
        message: `Mã nhân sự ${upper} đúng định dạng ERP chuẩn`,
        type: "code",
      };
    }

    return {
      status: "warning",
      message: `Mã nhân sự chuẩn gồm tiền tố và 3 chữ số (Ví dụ: ${upper.slice(0, 5)})`,
      type: "code",
    };
  }, [forgotIdentifier]);

  // Bộ đếm ngược 60 giây cho phiên mã OTP
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (forgotStep === 3 && isTimerRunning && countdown > 0) {
      timer = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            setIsTimerRunning(false);
            setErrorMsg(
              "Cập nhật mật khẩu thất bại. Đã quá thời gian chờ 60s, vui lòng gửi lại mã."
            );
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [forgotStep, isTimerRunning, countdown]);

  useEffect(() => {
    setMounted(true);
    try {
      const savedUser = localStorage.getItem("viettax_remember_username");
      if (savedUser) {
        setUsername(savedUser.toUpperCase());
        setRememberMe(true);
      }
    } catch {}
    if (!user) {
      setTimeout(() => usernameRef.current?.focus(), 200);
    }
  }, [user]);

  // 1. Xử lý đăng nhập tài khoản
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!username.trim()) {
      setErrorMsg("Vui lòng nhập Tên đăng nhập hoặc Mã nhân viên.");
      return;
    }
    if (!password) {
      setErrorMsg("Vui lòng nhập Mật khẩu.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const { data, error } = await signIn(username.trim(), password);

      if (error || !data) {
        setErrorMsg(error?.message || "Tên đăng nhập hoặc mật khẩu không chính xác.");
      } else {
        try {
          if (rememberMe && username.trim()) {
            localStorage.setItem("viettax_remember_username", username.trim().toUpperCase());
          } else {
            localStorage.removeItem("viettax_remember_username");
          }
        } catch {}
        setSuccessMsg("Đăng nhập thành công! Đang tự động tải lại hệ thống...");
        setTimeout(() => {
          let targetUrl = "/bang-luong-hang-loat";
          if (redirectParam && redirectParam !== "/dang-nhap" && redirectParam !== "/login" && redirectParam !== "/") {
            targetUrl = redirectParam;
          }
          window.location.href = targetUrl;
        }, 200);
      }
    } catch (err: unknown) {
      setErrorMsg((err instanceof Error ? err.message : undefined) || "Lỗi xử lý xác thực đăng nhập.");
    } finally {
      setLoading(false);
    }
  };

  // 2. Xử lý kiểm tra tài khoản khi Quên mật khẩu (Bước 1)
  const handleVerifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!forgotIdentifier.trim()) {
      setErrorMsg("Vui lòng nhập Tên đăng nhập, Mã nhân viên hoặc Email.");
      return;
    }

    if (identifierValidation.status === "warning") {
      setErrorMsg(identifierValidation.message);
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await fetch("/api/xac-thuc/quen-mat-khau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          identifier: forgotIdentifier.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success && data.employee) {
        setVerifiedEmployee(data.employee);
        if (data.employee.phoneMasked) {
          setPhoneMasked(data.employee.phoneMasked);
        }
        setForgotStep(2);
        setSuccessMsg("Đã tìm thấy thông tin tài khoản nhân viên. Vui lòng nhập mật khẩu mới.");
        setTimeout(() => newPasswordRef.current?.focus(), 200);
      } else {
        setErrorMsg(data.message || "Không tìm thấy thông tin tài khoản nhân viên trong hệ thống.");
      }
    } catch (err: unknown) {
      setErrorMsg((err instanceof Error ? err.message : undefined) || "Lỗi kết nối máy chủ khi kiểm tra tài khoản.");
    } finally {
      setLoading(false);
    }
  };

  // 3. Xử lý sau khi nhập mật khẩu mới: Gửi mã OTP 6 số (Chuyển sang Bước 3)
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newPassword || newPassword.length < 6) {
      setErrorMsg("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("Mật khẩu xác nhận không trùng khớp với mật khẩu mới.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await fetch("/api/xac-thuc/quen-mat-khau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_otp",
          identifier: verifiedEmployee?.username || forgotIdentifier.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.phoneMasked) {
          setPhoneMasked(data.phoneMasked);
        }
        if (data.otp) {
          setDemoOtp(data.otp);
        }
        setOtpDigits(["", "", "", "", "", ""]);
        setCountdown(60);
        setIsTimerRunning(true);
        setForgotStep(3);
        setSuccessMsg(
          `Mã OTP xác thực 6 số đã được gửi tới số điện thoại ${data.phoneMasked || phoneMasked}. Vui lòng nhập mã để hoàn tất!`
        );
        setTimeout(() => otpInputRefs.current[0]?.focus(), 250);
      } else {
        setErrorMsg(data.message || "Không thể gửi mã OTP xác thực. Vui lòng thử lại.");
      }
    } catch (err: unknown) {
      setErrorMsg((err instanceof Error ? err.message : undefined) || "Lỗi kết nối máy chủ khi gửi mã OTP.");
    } finally {
      setLoading(false);
    }
  };

  // 4. Xử lý gửi lại mã OTP (Reset đồng hồ đếm ngược 60 giây)
  const handleResendOtp = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await fetch("/api/xac-thuc/quen-mat-khau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_otp",
          identifier: verifiedEmployee?.username || forgotIdentifier.trim(),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        if (data.phoneMasked) {
          setPhoneMasked(data.phoneMasked);
        }
        if (data.otp) {
          setDemoOtp(data.otp);
        }
        setOtpDigits(["", "", "", "", "", ""]);
        setCountdown(60);
        setIsTimerRunning(true);
        setSuccessMsg(
          `Đã gửi lại mã OTP mới tới số ${data.phoneMasked || phoneMasked}. Thời gian hiệu lực: 60 giây.`
        );
        setTimeout(() => otpInputRefs.current[0]?.focus(), 200);
      } else {
        setErrorMsg(data.message || "Không thể gửi lại mã OTP. Vui lòng thử lại sau.");
      }
    } catch (err: unknown) {
      setErrorMsg((err instanceof Error ? err.message : undefined) || "Lỗi kết nối khi gửi lại mã OTP.");
    } finally {
      setLoading(false);
    }
  };

  // 5. Xử lý xác thực OTP 6 số và cập nhật mật khẩu mới (Bước 3)
  const handleVerifyOtpAndReset = async (e: React.FormEvent) => {
    e.preventDefault();

    if (countdown <= 0) {
      setErrorMsg("Cập nhật mật khẩu thất bại. Đã quá thời gian chờ 60s, vui lòng gửi lại mã.");
      return;
    }

    const fullOtp = otpDigits.join("").trim();
    if (fullOtp.length < 6) {
      setErrorMsg("Vui lòng nhập đầy đủ 6 chữ số mã OTP xác thực.");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await fetch("/api/xac-thuc/quen-mat-khau", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset",
          identifier: verifiedEmployee?.username || forgotIdentifier.trim(),
          newPassword: newPassword.trim(),
          confirmPassword: confirmPassword.trim(),
          otp: fullOtp,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setIsTimerRunning(false);
        setSuccessMsg("Cập nhật mật khẩu mới thành công! Bạn có thể sử dụng mật khẩu mới để đăng nhập.");
        if (verifiedEmployee?.username) {
          setUsername(verifiedEmployee.username);
        }
        setPassword("");

        // Chuyển lại về màn hình đăng nhập sau 1.5 giây
        setTimeout(() => {
          setAuthView("login");
          setForgotStep(1);
          setVerifiedEmployee(null);
          setNewPassword("");
          setConfirmPassword("");
          setOtpDigits(["", "", "", "", "", ""]);
          setDemoOtp(null);
          setSuccessMsg("Đã cập nhật mật khẩu mới! Vui lòng nhập mật khẩu vừa tạo để đăng nhập.");
        }, 1500);
      } else {
        setErrorMsg(data.message || "Cập nhật mật khẩu thất bại, gửi lại mã.");
      }
    } catch (err: unknown) {
      setErrorMsg((err instanceof Error ? err.message : undefined) || "Lỗi xử lý xác thực OTP và đặt lại mật khẩu.");
    } finally {
      setLoading(false);
    }
  };

  // Thao tác vi mô nhập mã OTP 6 số
  const handleOtpChange = (index: number, val: string) => {
    const cleanDigit = val.replace(/\D/g, "").slice(-1);
    const updated = [...otpDigits];
    updated[index] = cleanDigit;
    setOtpDigits(updated);

    if (cleanDigit && index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    const updated = [...otpDigits];
    for (let i = 0; i < 6; i++) {
      updated[i] = pasted[i] || "";
    }
    setOtpDigits(updated);

    const nextIndex = Math.min(pasted.length, 5);
    otpInputRefs.current[nextIndex]?.focus();
  };

  // Loading skeleton khi kiểm tra session khởi tạo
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

  // Trường hợp người dùng đã đăng nhập từ trước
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
              onClick={() => {
                const targetUrl = redirectParam && redirectParam !== "/dang-nhap" && redirectParam !== "/" ? redirectParam : "/bang-luong-hang-loat";
                window.location.href = targetUrl;
              }}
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

  // GIAO DIỆN CHÍNH (ĐĂNG NHẬP / QUÊN MẬT KHẨU)
  return (
    <div className="w-full">
      <div className="min-h-[85vh] flex flex-col items-center justify-center px-4 py-8 relative">
        {/* 1. LOGO TRUNG TÂM */}
        <div className="flex flex-col items-center mb-6 text-center">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex items-center justify-center size-12 rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white shadow-xl shadow-emerald-500/35 ring-2 ring-emerald-500/25 dark:ring-emerald-400/30">
              <Calculator className="size-6 text-white" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-black text-2xl sm:text-3xl tracking-tight text-slate-950 dark:text-white drop-shadow-2xs">
                VietTax<span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 dark:from-emerald-400 dark:via-emerald-300 dark:to-teal-300 font-black">Helper</span>
              </span>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-black bg-gradient-to-r from-emerald-100 to-teal-100 dark:from-emerald-950/90 dark:to-teal-950/90 text-emerald-800 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-700/80 font-mono shadow-2xs">
                2026
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Hệ Thống Quản Trị Lương, Chấm Công & Thuế Nội Bộ
          </p>
        </div>

        {/* 2. KHỐI THẺ CHÍNH */}
        <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="p-6 sm:px-8 sm:py-6">
            {/* THÔNG BÁO LỖI HOẶC THÀNH CÔNG */}
            {errorMsg && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-2xl text-xs text-red-600 dark:text-red-400 flex items-start gap-2 animate-in fade-in-50">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl text-xs text-emerald-700 dark:text-emerald-300 flex items-start gap-2 animate-in fade-in-50">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{successMsg}</span>
              </div>
            )}

            {/* TRƯỜNG HỢP A: FORM ĐĂNG NHẬP (DUY NHẤT) */}
            {authView === "login" && (
              <div>
                <div className="mb-6 text-center">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                    Đăng Nhập Hệ Thống
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Nhập tên đăng nhập hoặc mã nhân viên và mật khẩu để tiếp tục
                  </p>
                </div>

                <form onSubmit={handleLogin} className="flex flex-col gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                      Tên đăng nhập, Mã NV hoặc Email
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
                        onChange={(e) => {
                          const val = e.target.value;
                          setUsername(val.includes("@") ? val : val.toUpperCase());
                        }}
                        placeholder="Ví dụ: ADMIN, NV004 hoặc KT001"
                        className={`w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white placeholder:normal-case ${
                          !username.includes("@") ? "uppercase" : "normal-case"
                        }`}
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
                        className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5 cursor-pointer"
                        tabIndex={-1}
                        aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {/* DÒNG TIỆN ÍCH DƯỚI Ô MẬT KHẨU: GHI NHỚ ĐĂNG NHẬP (TRÁI) & QUÊN MẬT KHẨU (PHẢI) */}
                  <div className="flex items-center justify-between pt-0.5">
                    <label className="flex items-center gap-2 cursor-pointer group select-none">
                      <input
                        type="checkbox"
                        id="remember-me"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded-md border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 accent-emerald-600 cursor-pointer"
                      />
                      <span className="text-xs text-slate-600 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-slate-200 font-medium transition-colors">
                        Ghi nhớ thông tin đăng nhập
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthView("forgot_password");
                        setForgotStep(1);
                        setVerifiedEmployee(null);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                        setForgotIdentifier(username.trim().toUpperCase());
                        setTimeout(() => forgotIdentifierRef.current?.focus(), 150);
                      }}
                      className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 active:scale-[0.98] cursor-pointer disabled:opacity-50 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 rounded-2xl font-semibold text-sm transition-all border border-slate-900 dark:border-white shadow-xs flex items-center justify-center gap-2 mt-2"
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

                {/* Ghi chú về tài khoản nội bộ cấp bởi Admin */}
                <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-700/80 text-center space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tài khoản và mật khẩu do Ban Quản trị (Admin) cấp và quản lý.
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    Nếu chưa có tài khoản, vui lòng liên hệ phòng Nhân sự / Kế toán.
                  </p>
                </div>
              </div>
            )}

            {/* TRƯỜNG HỢP B: QUÊN MẬT KHẨU (KHÔI PHỤC MẬT KHẨU) */}
            {authView === "forgot_password" && (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthView("login");
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setTimeout(() => usernameRef.current?.focus(), 150);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 mb-4 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Quay lại đăng nhập</span>
                </button>

                <div className="mb-5 text-center">
                  <div className="size-10 mx-auto mb-2 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <Key size={20} />
                  </div>
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                    Khôi Phục Mật Khẩu
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {forgotStep === 1
                      ? "Xác thực tài khoản nhân viên để đặt lại mật khẩu"
                      : forgotStep === 2
                      ? "Thiết lập mật khẩu mới cho tài khoản của bạn"
                      : "Nhập mã OTP 6 số từ điện thoại để hoàn tất cập nhật"}
                  </p>
                </div>

                {/* BƯỚC 1: NHẬP THÔNG TIN TÀI KHOẢN ĐỂ XÁC THỰC */}
                {forgotStep === 1 && (
                  <form onSubmit={handleVerifyAccount} className="space-y-5">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Tên đăng nhập, Mã NV hoặc Email
                        </label>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                          (e.g. KT001, NV001, TP001)
                        </span>
                      </div>
                      <div className="relative">
                        <User
                          className="absolute left-3.5 top-3.5 text-slate-400"
                          size={18}
                        />
                        <input
                          ref={forgotIdentifierRef}
                          type="text"
                          required
                          value={forgotIdentifier}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setForgotIdentifier(raw.includes("@") ? raw : raw.toUpperCase());
                          }}
                          placeholder="Ví dụ: ADMIN, KT001 hoặc NV004"
                          className={`w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-900/60 border rounded-2xl text-sm focus:outline-none transition-all font-medium text-slate-900 dark:text-white placeholder:normal-case ${
                            !forgotIdentifier.includes("@") ? "uppercase" : "normal-case"
                          } ${
                            identifierValidation.status === "valid"
                              ? "border-emerald-500/80 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 bg-emerald-50/20"
                              : identifierValidation.status === "warning"
                              ? "border-amber-400/80 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/30 bg-amber-50/20"
                              : "border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-emerald-500/40"
                          }`}
                        />
                        {/* Biểu tượng trạng thái validation bên phải ô input */}
                        {identifierValidation.status === "valid" && (
                          <div className="absolute right-3.5 top-3.5 pointer-events-none text-emerald-500 animate-in fade-in zoom-in-75">
                            <CheckCircle2 size={18} weight="fill" />
                          </div>
                        )}
                        {identifierValidation.status === "warning" && (
                          <div className="absolute right-3.5 top-3.5 pointer-events-none text-amber-500 animate-in fade-in zoom-in-75">
                            <AlertCircle size={18} weight="fill" />
                          </div>
                        )}
                      </div>

                      {/* DÒNG INLINE VALIDATION THEO THỜI GIAN THỰC */}
                      {identifierValidation.status !== "idle" && (
                        <div
                          className={`flex items-center gap-1.5 text-[11px] font-semibold mt-2 px-2.5 py-1 rounded-xl transition-all ${
                            identifierValidation.status === "valid"
                              ? "text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/60"
                              : "text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60"
                          }`}
                        >
                          {identifierValidation.status === "valid" ? (
                            <CheckCircle2 size={14} weight="fill" className="shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <AlertCircle size={14} weight="fill" className="shrink-0 text-amber-600 dark:text-amber-400" />
                          )}
                          <span>{identifierValidation.message}</span>
                        </div>
                      )}

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2 leading-relaxed flex items-start gap-1.5">
                        <Info size={14} className="shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                        <span>Mã xác thực (OTP) hoặc liên kết đặt lại sẽ được gửi về Email/SĐT đã đăng ký trong hồ sơ nhân sự của mã này.</span>
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !forgotIdentifier.trim() || identifierValidation.status === "warning"}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-2xl font-bold text-sm transition-all shadow-md flex items-center justify-center gap-2"
                    >
                      {loading ? (
                        <>
                          <Loader2 size={18} className="animate-spin" />
                          <span>Đang kiểm tra...</span>
                        </>
                      ) : (
                        <>
                          <span>Kiểm tra tài khoản</span>
                          <ArrowRight size={16} />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* BƯỚC 2: ĐẶT MẬT KHẨU MỚI CHO TÀI KHOẢN ĐÃ TÌM THẤY */}
                {forgotStep === 2 && verifiedEmployee && (
                  <form onSubmit={handleRequestOtp} className="flex flex-col gap-4 animate-in fade-in-50">
                    {/* THẺ THÔNG TIN NHÂN VIÊN ĐÃ XÁC NHẬN */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm">
                          {(verifiedEmployee.username || "NV").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                            {verifiedEmployee.fullName}
                          </p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-2 mt-0.5">
                            <span>Mã: <strong>{verifiedEmployee.employeeCode}</strong></span>
                            <span>•</span>
                            <span>{verifiedEmployee.department}</span>
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/70 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                          Hợp lệ
                        </span>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Mật khẩu mới <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock
                          className="absolute left-3.5 top-3.5 text-slate-400"
                          size={18}
                        />
                        <input
                          ref={newPasswordRef}
                          type={showNewPassword ? "text" : "password"}
                          required
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Tối thiểu 6 ký tự"
                          className="w-full pl-10 pr-10 py-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-0.5 cursor-pointer"
                          tabIndex={-1}
                          aria-label={showNewPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                        >
                          {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                        Xác nhận mật khẩu mới <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <Lock
                          className="absolute left-3.5 top-3.5 text-slate-400"
                          size={18}
                        />
                        <input
                          type={showNewPassword ? "text" : "password"}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Nhập lại mật khẩu mới"
                          className="w-full pl-10 pr-4 py-3 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 rounded-2xl text-sm focus:ring-2 focus:ring-emerald-500/40 focus:outline-none transition-all font-medium text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotStep(1);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        Đổi tài khoản khác
                      </button>

                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer disabled:opacity-50 text-white rounded-2xl font-bold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            <span>Đang xử lý...</span>
                          </>
                        ) : (
                          <>
                            <span>Cập nhật mật khẩu mới</span>
                            <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* BƯỚC 3: NHẬP MÃ XÁC THỰC OTP 6 SỐ TỪ ĐIỆN THOẠI */}
                {forgotStep === 3 && verifiedEmployee && (
                  <form onSubmit={handleVerifyOtpAndReset} className="flex flex-col gap-4 animate-in fade-in-50">
                    {/* THẺ THÔNG TIN SỐ ĐIỆN THOẠI NHẬN MÃ OTP */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/80">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                          <Phone size={20} weight="fill" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                            Mã xác thực gửi về Điện thoại
                          </p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mt-0.5">
                            <span>SĐT:</span>
                            <strong className="font-mono tracking-wider">{phoneMasked}</strong>
                            <span>•</span>
                            <span className="truncate">{verifiedEmployee.fullName}</span>
                          </p>
                        </div>
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-200/70 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                          60s OTP
                        </span>
                      </div>
                    </div>

                    {/* KHỐI 6 Ô NHẬP MÃ OTP */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                          Mã OTP 6 số <span className="text-red-500">*</span>
                        </label>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">
                          Nhập từng chữ số
                        </span>
                      </div>

                      <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputRefs.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            onPaste={handleOtpPaste}
                            aria-label={`Chữ số OTP thứ ${idx + 1}`}
                            className={`size-11 sm:size-12 text-center text-lg sm:text-xl font-bold font-mono rounded-xl border bg-slate-50 dark:bg-slate-900/80 text-slate-900 dark:text-white focus:outline-none transition-all ${
                              countdown <= 0
                                ? "border-red-300 dark:border-red-800 bg-red-50/40 text-red-600 focus:ring-2 focus:ring-red-400"
                                : digit
                                ? "border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/20"
                                : "border-slate-200 dark:border-slate-700 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/40"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* ĐỒNG HỒ ĐẾM NGƯỢC 60 GIÂY & NÚT GỬI LẠI MÃ */}
                    <div className="flex items-center justify-between px-1 text-xs">
                      <div className="flex items-center gap-1.5 font-medium">
                        <Clock
                          size={15}
                          className={
                            countdown > 15
                              ? "text-emerald-600 dark:text-emerald-400"
                              : countdown > 0
                              ? "text-amber-500 animate-pulse"
                              : "text-red-500"
                          }
                        />
                        <span className="text-slate-500 dark:text-slate-400">Thời gian chờ:</span>
                        <span
                          className={`font-mono font-bold ${
                            countdown > 15
                              ? "text-emerald-600 dark:text-emerald-400"
                              : countdown > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-red-600 dark:text-red-400"
                          }`}
                        >
                          00:{countdown < 10 ? `0${countdown}` : countdown}s
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={loading}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        <ArrowClockwise size={13} className={loading ? "animate-spin" : ""} />
                        <span>Gửi lại mã</span>
                      </button>
                    </div>

                    {/* BÁO LỖI QUÁ HẠN 60 GIÂY */}
                    {countdown <= 0 && (
                      <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl text-xs text-red-600 dark:text-red-400 flex items-center justify-between gap-2 animate-in fade-in-50">
                        <div className="flex items-center gap-2">
                          <AlertCircle size={16} className="shrink-0 text-red-600" />
                          <span>Đã quá thời gian chờ 60s. Vui lòng gửi lại mã.</span>
                        </div>
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs shrink-0 cursor-pointer transition-colors"
                        >
                          Gửi lại mã
                        </button>
                      </div>
                    )}

                    {/* BANNER GIẢ LẬP TIN NHẮN SMS HỖ TRỢ KIỂM THỬ */}
                    {demoOtp && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/80 text-[11px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Phone size={14} className="text-amber-600 shrink-0" />
                          <span className="truncate">
                            SMS giả lập: Mã OTP là{" "}
                            <strong className="font-mono text-xs text-amber-800 dark:text-amber-300">
                              {demoOtp}
                            </strong>
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpDigits(demoOtp.split(""));
                            setTimeout(() => otpInputRefs.current[5]?.focus(), 50);
                          }}
                          className="shrink-0 px-2 py-1 bg-amber-200/80 hover:bg-amber-300 dark:bg-amber-900/60 dark:hover:bg-amber-800/60 text-amber-950 dark:text-amber-100 rounded-lg font-bold text-[10px] transition-colors cursor-pointer"
                        >
                          Điền nhanh
                        </button>
                      </div>
                    )}

                    {/* NÚT ĐIỀU HƯỚNG BƯỚC 3 */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setForgotStep(2);
                          setErrorMsg(null);
                          setSuccessMsg(null);
                        }}
                        className="py-3 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        Quay lại
                      </button>

                      <button
                        type="submit"
                        disabled={loading || otpDigits.join("").length < 6}
                        className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] cursor-pointer disabled:opacity-50 text-white rounded-2xl font-bold text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2"
                      >
                        {loading ? (
                          <>
                            <Loader2 size={16} className="animate-spin" />
                            <span>Đang xác thực...</span>
                          </>
                        ) : (
                          <>
                            <span>Xác nhận & Cập nhật</span>
                            <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* BẢO MẬT & ĐỒNG BỘ NỘI BỘ */}
            <div className="mt-5 pt-3.5 border-t border-slate-100 dark:border-slate-700 flex items-center justify-center gap-1.5 text-xs text-slate-400 dark:text-slate-500">
              <ShieldCheck size={14} className="text-emerald-600 dark:text-emerald-400" />
              <span>Đồng bộ bảo mật trực tiếp với cơ sở dữ liệu nội bộ</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
