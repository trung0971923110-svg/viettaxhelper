"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { UserProfile } from "@/types/attendance";
import {
  IconContext,
  Gear as Settings,
  CreditCard,
  Bell,
  EnvelopeSimple as Mail,
  PhoneCall as Phone,
  ShieldCheck,
  CheckCircle as CheckCircle2,
  WarningCircle as AlertCircle,
  X,
  CircleNotch as Loader2,
  Trash as Trash2,
  FloppyDisk as Save,
  Buildings as Building2,
  ArrowLeft,
  CaretRight as ChevronRight,
  User,
  Bank as Landmark,
  Sparkle as Sparkles,
  DeviceMobile as Smartphone,
  ShieldWarning as ShieldAlert,
  ArrowCounterClockwise as RotateCcw,
} from "@phosphor-icons/react";

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message: string;
}

// Danh sách các ngân hàng phổ biến tại Việt Nam
const POPULAR_BANKS = [
  { code: "VCB", name: "Vietcombank (VCB)", fullName: "Ngân hàng TMCP Ngoại Thương Việt Nam" },
  { code: "MB", name: "MB Bank (MB)", fullName: "Ngân hàng TMCP Quân Đội" },
  { code: "TCB", name: "Techcombank (TCB)", fullName: "Ngân hàng TMCP Kỹ Thương Việt Nam" },
  { code: "VPB", name: "VPBank", fullName: "Ngân hàng TMCP Việt Nam Thịnh Vượng" },
  { code: "ACB", name: "ACB", fullName: "Ngân hàng TMCP Á Châu" },
  { code: "BIDV", name: "BIDV", fullName: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam" },
  { code: "CTG", name: "VietinBank (CTG)", fullName: "Ngân hàng TMCP Công Thương Việt Nam" },
  { code: "TPB", name: "TPBank", fullName: "Ngân hàng TMCP Tiên Phong" },
  { code: "HDB", name: "HDBank", fullName: "Ngân hàng TMCP Phát triển TP.HCM" },
  { code: "STB", name: "Sacombank", fullName: "Ngân hàng TMCP Sài Gòn Thương Tín" },
  { code: "VIB", name: "VIB", fullName: "Ngân hàng TMCP Quốc Tế Việt Nam" },
  { code: "VBA", name: "Agribank", fullName: "Ngân hàng Nông nghiệp & PTNT Việt Nam" },
  { code: "SHB", name: "SHB", fullName: "Ngân hàng TMCP Sài Gòn - Hà Nội" },
  { code: "OCB", name: "OCB", fullName: "Ngân hàng TMCP Phương Đông" },
  { code: "MSB", name: "MSB", fullName: "Ngân hàng TMCP Hàng Hải Việt Nam" },
  { code: "SEAB", name: "SeABank", fullName: "Ngân hàng TMCP Đông Nam Á" },
];

/**
 * Hàm loại bỏ dấu tiếng Việt và chuyển sang in hoa (chuẩn định dạng ngân hàng)
 */
function toAsciiUpper(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toUpperCase();
}

export default function SettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  // Loading states
  const [fetchingProfile, setFetchingProfile] = useState(true);
  const [savingBank, setSavingBank] = useState(false);
  const [savingNotify, setSavingNotify] = useState(false);
  const [deletingBank, setDeletingBank] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Profile data
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Form states - Khối 1: Ngân hàng
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");

  // Form states - Khối 2: Liên lạc & Thông báo
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [smsNotifications, setSmsNotifications] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: "success" | "error" | "info", title: string, message: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Kiểm tra xác thực đăng nhập
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/dang-nhap?redirect=/settings");
    }
  }, [authLoading, user, router]);

  // 2. Tải thông tin cá nhân từ API GET /api/user/profile
  const loadProfile = useCallback(async () => {
    try {
      setFetchingProfile(true);
      const res = await fetch("/api/user/profile", {
        headers: { "Cache-Control": "no-cache" },
      });
      const data = await res.json();

      if (res.ok && data.success && data.profile) {
        const p = data.profile as UserProfile;
        setProfile(p);
        setBankName(p.bankName || p.bank_name || "");
        setBankAccountNumber(p.bankAccountNumber || (p as any).bank_account_number || "");
        setBankAccountName(p.bankAccountName || (p as any).bank_account_name || "");
        setEmail(p.email || (user?.email as string) || "");
        setPhoneNumber(p.phoneNumber || (p as any).phone_number || (user?.phone as string) || "");
        setEmailNotifications(
          p.emailNotifications !== undefined
            ? p.emailNotifications
            : (p as any).email_notifications !== undefined
            ? (p as any).email_notifications
            : true
        );
        setSmsNotifications(
          p.smsNotifications !== undefined
            ? p.smsNotifications
            : (p as any).sms_notifications !== undefined
            ? (p as any).sms_notifications
            : false
        );
      } else {
        // Fallback dùng thông tin từ useAuth()
        if (user) {
          setEmail(user.email || "");
          setPhoneNumber(user.phone || "");
        }
      }
    } catch (err: any) {
      console.error("[Settings] Lỗi load profile:", err);
      addToast("error", "Lỗi tải dữ liệu", "Không thể tải hồ sơ cá nhân. Vui lòng thử lại sau.");
    } finally {
      setFetchingProfile(false);
    }
  }, [user, addToast]);

  useEffect(() => {
    if (!authLoading && user) {
      loadProfile();
    }
  }, [authLoading, user, loadProfile]);

  // 3. Xử lý lưu Khối 1: Thông tin thanh toán nhận lương
  const handleSaveBankInfo = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!bankName && (bankAccountNumber || bankAccountName)) {
      addToast("error", "Thiếu thông tin", "Vui lòng chọn ngân hàng thụ hưởng.");
      return;
    }

    if (bankAccountNumber && !bankAccountName) {
      addToast("error", "Thiếu thông tin", "Vui lòng nhập họ tên chủ tài khoản.");
      return;
    }

    try {
      setSavingBank(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: bankName.trim(),
          bankAccountNumber: bankAccountNumber.trim(),
          bankAccountName: toAsciiUpper(bankAccountName.trim()),
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        addToast(
          "success",
          "Lưu thành công!",
          "Thông tin tài khoản ngân hàng nhận lương đã được cập nhật thành công."
        );
        if (data.profile) {
          setProfile(data.profile);
          setBankName(data.profile.bankName || "");
          setBankAccountNumber(data.profile.bankAccountNumber || "");
          setBankAccountName(data.profile.bankAccountName || "");
        }
      } else {
        addToast("error", "Cập nhật thất bại", data.message || "Không thể lưu thông tin tài khoản.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu lên máy chủ. Vui lòng kiểm tra lại mạng.");
    } finally {
      setSavingBank(false);
    }
  };

  // 4. Xử lý xóa thông tin tài khoản ngân hàng
  const handleDeleteBankInfo = async () => {
    try {
      setDeletingBank(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bankName: "",
          bankAccountNumber: "",
          bankAccountName: "",
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        setBankName("");
        setBankAccountNumber("");
        setBankAccountName("");
        setShowDeleteConfirm(false);
        addToast("success", "Đã xóa tài khoản", "Đã xóa toàn bộ thông tin tài khoản ngân hàng liên kết.");
      } else {
        addToast("error", "Lỗi xóa tài khoản", data.message || "Không thể xóa thông tin tài khoản.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể xóa thông tin tài khoản ngân hàng.");
    } finally {
      setDeletingBank(false);
    }
  };

  // 5. Xử lý lưu Khối 2: Thông tin liên lạc & Nhận thông báo
  const handleSaveNotificationSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    // Kiểm tra định dạng số điện thoại nếu người dùng nhập
    if (phoneNumber && phoneNumber.trim().length > 0) {
      const cleanPhone = phoneNumber.replace(/[\s.-]/g, "");
      if (!/^(0|\+84)[0-9]{9}$/.test(cleanPhone)) {
        addToast(
          "error",
          "Số điện thoại không hợp lệ",
          "Số điện thoại cần có 10 chữ số bắt đầu bằng 0 hoặc +84."
        );
        return;
      }
    }

    try {
      setSavingNotify(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phoneNumber: phoneNumber.trim(),
          emailNotifications,
          smsNotifications,
        }),
      });

      const data = await res.json();

      if (res.ok && data.success) {
        addToast(
          "success",
          "Lưu cài đặt thành công!",
          "Tùy chọn nhận thông báo và liên lạc đã được đồng bộ với hệ thống."
        );
        if (data.profile) {
          setProfile(data.profile);
          setPhoneNumber(data.profile.phoneNumber || "");
          setEmailNotifications(data.profile.emailNotifications);
          setSmsNotifications(data.profile.smsNotifications);
        }
      } else {
        addToast("error", "Cập nhật thất bại", data.message || "Không thể lưu cài đặt thông báo.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu lên máy chủ.");
    } finally {
      setSavingNotify(false);
    }
  };

  // Đang kiểm tra đăng nhập
  if (authLoading || fetchingProfile) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center space-y-4 px-4">
        <div className="relative flex items-center justify-center w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 shadow-md">
          <Loader2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 animate-spin" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Đang tải thông tin cài đặt...
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hệ thống đang đồng bộ hồ sơ thanh toán và tùy chọn thông báo của bạn.
          </p>
        </div>
      </div>
    );
  }

  // Tên viết tắt đại diện
  const initials = (user?.username || "NV").slice(0, 2).toUpperCase();

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="min-h-screen bg-slate-50/60 dark:bg-slate-950 py-8 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* ==================================================================== */}
      {/* FLOATING TOAST NOTIFICATIONS */}
      {/* ==================================================================== */}
      <div className="fixed top-20 right-4 sm:right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl shadow-xl border backdrop-blur-md animate-in slide-in-from-top-4 duration-200 transition-all ${
              toast.type === "success"
                ? "bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                : toast.type === "error"
                ? "bg-red-50/95 dark:bg-red-950/90 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100"
                : "bg-blue-50/95 dark:bg-blue-950/90 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-100"
            }`}
          >
            {toast.type === "success" && (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            {toast.type === "error" && (
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            )}
            {toast.type === "info" && (
              <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            )}

            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-tight">{toast.title}</p>
              <p className="text-xs opacity-90 mt-0.5 leading-snug">{toast.message}</p>
            </div>

            <button
              onClick={() => removeToast(toast.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>

      {/* ==================================================================== */}
      {/* HEADER SECTION & BREADCRUMB */}
      {/* ==================================================================== */}
      <div className="bg-white dark:bg-slate-900 p-6 sm:p-7 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Link href="/" className="hover:text-emerald-600 transition-colors flex items-center gap-1">
                <ArrowLeft size={13} />
                <span>Trang chủ</span>
              </Link>
              <ChevronRight size={12} className="text-slate-400" />
              <span className="text-slate-700 dark:text-slate-300 font-bold">Cài đặt tài khoản & Thông báo</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
                <Settings size={22} />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                  Cài đặt tài khoản & Nhận thông báo
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Quản lý tài khoản ngân hàng nhận chi trả lương và cấu hình thông báo phiếu lương điện tử.
                </p>
              </div>
            </div>
          </div>

          {/* User mini badge */}
          {user && (
            <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/70 dark:border-slate-700/60 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white font-black text-sm flex items-center justify-center shadow-sm">
                {initials}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {profile?.full_name || user.full_name || user.username}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                  <User size={11} />
                  <span>@{user.username}</span>
                  <span className="text-slate-300 dark:text-slate-600">•</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {profile?.role || user.role}
                  </span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* ==================================================================== */}
        {/* KHỐI 1: THÔNG TIN THANH TOÁN NHẬN LƯƠNG (COL-SPAN-7) */}
        {/* ==================================================================== */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            {/* Header Khối 1 */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-emerald-50/50 via-teal-50/30 to-transparent dark:from-emerald-950/20 dark:via-teal-950/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                    <CreditCard size={20} />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Khối 1: Thông tin thanh toán nhận lương
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tài khoản ngân hàng thụ hưởng nhận lương tháng và tạm ứng lương (EWA).
                    </p>
                  </div>
                </div>

                {bankAccountNumber && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    <CheckCircle2 size={12} />
                    <span>Đã liên kết</span>
                  </span>
                )}
              </div>
            </div>

            {/* Virtual ATM Card Preview */}
            <div className="px-6 pt-6">
              <div className="relative overflow-hidden rounded-2xl bg-gradient-to-tr from-slate-900 via-slate-800 to-emerald-900 text-white p-5 shadow-lg border border-slate-700/60">
                <div className="absolute top-0 right-0 -mt-4 -mr-4 w-36 h-36 bg-emerald-500/20 rounded-full blur-2xl pointer-events-none" />
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-2">
                    <Landmark size={20} className="text-emerald-400" />
                    <span className="font-black text-sm tracking-wide text-emerald-300">
                      {bankName ? bankName : "CHƯA CHỌN NGÂN HÀNG"}
                    </span>
                  </div>
                  <div className="px-2 py-0.5 rounded text-[10px] font-mono font-bold tracking-widest bg-white/10 text-white/80 border border-white/20">
                    NAPAS 247
                  </div>
                </div>

                <div className="my-5 flex items-center justify-between">
                  <div className="w-9 h-7 rounded bg-amber-400/90 border border-amber-300 flex items-center justify-center shadow-inner">
                    <div className="w-5 h-4 border border-amber-600/60 rounded-xs" />
                  </div>
                  <p className="font-mono text-base sm:text-lg font-bold tracking-widest text-slate-100">
                    {bankAccountNumber
                      ? bankAccountNumber.replace(/(\d{4})/g, "$1 ").trim()
                      : "•••• •••• •••• ••••"}
                  </p>
                </div>

                <div className="flex justify-between items-end text-xs">
                  <div>
                    <p className="text-[10px] uppercase text-slate-400 font-semibold tracking-wider">
                      Chủ tài khoản
                    </p>
                    <p className="font-mono font-bold text-sm tracking-wide text-white mt-0.5">
                      {bankAccountName ? toAsciiUpper(bankAccountName) : "HO VA TEN CHU THE"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase text-slate-400 font-semibold">Tình trạng</p>
                    <p className="font-bold text-emerald-400 text-xs mt-0.5">
                      {bankAccountNumber ? "Sẵn sàng nhận lương" : "Chờ nhập thông tin"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Form Fields Khối 1 */}
            <form onSubmit={handleSaveBankInfo} className="p-6 space-y-4">
              {/* 1. Chọn Ngân hàng */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Ngân hàng thụ hưởng <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full pl-3.5 pr-8 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none"
                  >
                    <option value="">-- Chọn ngân hàng trong danh sách --</option>
                    {POPULAR_BANKS.map((bank) => (
                      <option key={bank.code} value={bank.name}>
                        {bank.name} - {bank.fullName}
                      </option>
                    ))}
                  </select>
                  <div className="absolute inset-y-0 right-0 flex items-center px-2.5 pointer-events-none text-slate-400">
                    <ChevronRight size={16} className="rotate-90" />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Hỗ trợ hệ thống chuyển khoản nhanh 24/7 NAPAS, nhận tiền trong vài giây.
                </p>
              </div>

              {/* 2. Số tài khoản ngân hàng */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Số tài khoản ngân hàng (STK) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => {
                      // Chỉ cho phép số và ký tự không dấu
                      const val = e.target.value.replace(/[^0-9a-zA-Z]/g, "");
                      setBankAccountNumber(val);
                    }}
                    placeholder="Ví dụ: 0011001234567 hoặc 1903..."
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-mono font-medium focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
                  />
                  {bankAccountNumber && (
                    <button
                      type="button"
                      onClick={() => setBankAccountNumber("")}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Nhập số tài khoản ngân hàng của bạn, không nhập số thẻ ATM in dập nổi.
                </p>
              </div>

              {/* 3. Tên chủ tài khoản */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Tên chủ tài khoản (In hoa không dấu) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(toAsciiUpper(e.target.value))}
                    placeholder="Ví dụ: NGUYEN VAN A"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-mono font-bold uppercase focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all tracking-wider"
                  />
                  {bankAccountName && (
                    <button
                      type="button"
                      onClick={() => setBankAccountName("")}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Tự động chuyển đổi in hoa không dấu chuẩn định dạng ngân hàng đối soát.
                </p>
              </div>

              {/* Nút hành động Khối 1: Lưu & Xóa */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                {/* Nút Xóa tài khoản */}
                <div>
                  {(bankAccountNumber || bankName || bankAccountName) && (
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(true)}
                      disabled={deletingBank || savingBank}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-900/60 transition-all disabled:opacity-50"
                    >
                      <Trash2 size={14} />
                      <span>Xóa tài khoản</span>
                    </button>
                  )}
                </div>

                {/* Nút Lưu thông tin tài khoản */}
                <button
                  type="submit"
                  disabled={savingBank || deletingBank}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all disabled:opacity-50"
                >
                  {savingBank ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Đang lưu thông tin...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Lưu thông tin tài khoản</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* ==================================================================== */}
        {/* KHỐI 2: THÔNG TIN LIÊN LẠC & NHẬN THÔNG BÁO (COL-SPAN-5) */}
        {/* ==================================================================== */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
            {/* Header Khối 2 */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 bg-gradient-to-r from-blue-50/50 via-indigo-50/30 to-transparent dark:from-blue-950/20 dark:via-indigo-950/10">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 flex items-center justify-center">
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Khối 2: Liên lạc & Nhận thông báo
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Cấu hình nhận thông báo phiếu lương và biên nhận chuyển khoản.
                  </p>
                </div>
              </div>
            </div>

            {/* Form Fields Khối 2 */}
            <form onSubmit={handleSaveNotificationSettings} className="p-6 space-y-5">
              {/* 1. Email (kèm hiển thị trạng thái đã xác thực) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Mail size={13} className="text-slate-400" />
                    <span>Hộp thư Email cá nhân</span>
                  </label>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/80">
                    <CheckCircle2 size={11} />
                    <span>Đã xác thực</span>
                  </span>
                </div>
                <input
                  type="email"
                  value={email}
                  readOnly
                  title="Email gắn liền với định danh tài khoản nội bộ"
                  className="w-full px-3.5 py-2.5 bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium cursor-not-allowed select-all"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Email chính dùng để nhận bảng lương chi tiết và thông báo pháp lý thuế.
                </p>
              </div>

              {/* 2. Số điện thoại */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  <span className="flex items-center gap-1.5">
                    <Phone size={13} className="text-slate-400" />
                    <span>Số điện thoại di động</span>
                  </span>
                </label>
                <div className="relative">
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="Ví dụ: 0912345678"
                    className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all font-mono"
                  />
                  {phoneNumber && (
                    <button
                      type="button"
                      onClick={() => setPhoneNumber("")}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Dùng để nhận mã OTP và tin nhắn SMS thông báo khi lương vào tài khoản.
                </p>
              </div>

              {/* Phân cách */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800" />

              {/* 3. Nút gạt 1: Nhận hóa đơn chuyển lương và phiếu lương điện tử qua Email */}
              <div className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 transition-colors">
                <div className="space-y-0.5 flex-1 pr-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    Nhận hóa đơn chuyển lương và phiếu lương điện tử qua Email
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Tự động gửi tệp PDF chi tiết các khoản Gross, Net, giảm trừ gia cảnh & thuế TNCN ngay khi chốt lương.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emailNotifications}
                  onClick={() => setEmailNotifications(!emailNotifications)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 ${
                    emailNotifications ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                      emailNotifications ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* 4. Nút gạt 2: Nhận thông báo khi lương đã chuyển qua SMS/Zalo */}
              <div className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 transition-colors">
                <div className="space-y-0.5 flex-1 pr-2">
                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    Nhận thông báo khi lương đã chuyển qua SMS/Zalo
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Nhận tin nhắn thông báo tức thời ngay khi lệnh chuyển khoản lương tháng hoặc ứng lương EWA hoàn tất.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={smsNotifications}
                  onClick={() => setSmsNotifications(!smsNotifications)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                    smsNotifications ? "bg-blue-600" : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${
                      smsNotifications ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* 5. Nút "Lưu cài đặt thông báo" */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                <button
                  type="submit"
                  disabled={savingNotify}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 transition-all disabled:opacity-50"
                >
                  {savingNotify ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      <span>Đang lưu cài đặt...</span>
                    </>
                  ) : (
                    <>
                      <Save size={16} />
                      <span>Lưu cài đặt thông báo</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Hộp mẹo bảo mật */}
          <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 text-amber-900 dark:text-amber-200">
            <div className="flex gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">Lưu ý về bảo mật tài khoản:</p>
                <p className="text-amber-800/90 dark:text-amber-300/80 mt-1">
                  Chỉ chính bạn mới có thể chỉnh sửa thông tin tài khoản ngân hàng và liên lạc cá nhân.
                  Kế toán viên chỉ có thể xem số tài khoản để thực hiện lệnh chuyển lương, không có quyền thay đổi thông tin này của bạn.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL XÁC NHẬN XÓA TÀI KHOẢN NGÂN HÀNG */}
      {/* ==================================================================== */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-950/70 text-red-600 dark:text-red-400 flex items-center justify-center">
              <Trash2 size={24} />
            </div>

            <div className="space-y-1">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Xác nhận xóa tài khoản ngân hàng?
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Toàn bộ thông tin ngân hàng thụ hưởng ({bankName || "Đã lưu"} - {bankAccountNumber || "STK"}) sẽ bị xóa khỏi hồ sơ trả lương. Bạn có thể thêm lại bất cứ lúc nào.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deletingBank}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleDeleteBankInfo}
                disabled={deletingBank}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-md shadow-red-600/20 transition-all disabled:opacity-50"
              >
                {deletingBank ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={14} />
                    <span>Xác nhận xóa</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </IconContext.Provider>
  );
}
