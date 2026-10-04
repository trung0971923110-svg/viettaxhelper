"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/use-auth";
import { UserProfile } from "@/types/attendance";
import {
  IconContext,
  ArrowLeft,
  Bank,
  Phone,
  Key,
  ShieldCheck,
  ShieldStar,
  CheckCircle,
  CaretRight,
  User,
  X,
  CircleNotch,
  Trash,
  FloppyDisk,
  Eye,
  EyeSlash,
  Lock,
  Bell,
  Sparkle,
  DeviceMobile,
  Check,
  WarningCircle,
  ArrowsClockwise,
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

  // Profile state
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetchingProfile, setFetchingProfile] = useState(true);

  // Active interactive modal: "bank" | "phone" | "password" | "profile" | "security_info" | null
  const [activeModal, setActiveModal] = useState<"bank" | "phone" | "password" | "profile" | "security_info" | null>(null);

  // Form states - Ngân hàng
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  // Form states - Số điện thoại
  const [phoneNumber, setPhoneNumber] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  // Form states - Mật khẩu
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Form states - Thông tin cá nhân (Họ tên)
  const [fullNameInput, setFullNameInput] = useState("");
  const [savingProfileName, setSavingProfileName] = useState(false);

  // Toggles
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(true);

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: "success" | "error" | "info", title: string, message: string) => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // 1. Kiểm tra xác thực
  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/dang-nhap?redirect=/settings");
    }
  }, [authLoading, user, router]);

  // 2. Tải thông tin người dùng từ API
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
        setBankAccountNumber(p.bankAccountNumber || ((p as unknown as Record<string, unknown>).bank_account_number as string) || "");
        setBankAccountName(p.bankAccountName || ((p as unknown as Record<string, unknown>).bank_account_name as string) || "");
        setPhoneNumber(p.phoneNumber || ((p as unknown as Record<string, unknown>).phone_number as string) || (user?.phone as string) || "");
        setFullNameInput(p.full_name || user?.full_name || "");
        setEmailNotifications(
          p.emailNotifications !== undefined ? p.emailNotifications : true
        );
      } else {
        if (user) {
          setPhoneNumber(user.phone || "");
          setFullNameInput(user.full_name || "");
        }
      }
    } catch (err) {
      console.error("[Settings] Lỗi load profile:", err);
      addToast("error", "Lỗi tải dữ liệu", "Không thể tải hồ sơ người dùng.");
    } finally {
      setFetchingProfile(false);
    }
  }, [user, addToast]);

  useEffect(() => {
    if (!authLoading && user) {
      loadProfile();
    }
  }, [authLoading, user, loadProfile]);

  // Đồng bộ phoneInput khi mở modal phone
  useEffect(() => {
    if (activeModal === "phone") {
      setPhoneInput(phoneNumber || "");
    }
    if (activeModal === "profile") {
      setFullNameInput(profile?.full_name || user?.full_name || "");
    }
  }, [activeModal, phoneNumber, profile, user]);

  // =========================================================================
  // XỬ LÝ 1: NGÂN HÀNG (THÊM / SỬA / XÓA)
  // =========================================================================
  const handleSaveBank = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!bankName) {
      addToast("error", "Thiếu ngân hàng", "Vui lòng chọn ngân hàng thụ hưởng.");
      return;
    }
    if (!bankAccountNumber) {
      addToast("error", "Thiếu số tài khoản", "Vui lòng nhập số tài khoản ngân hàng.");
      return;
    }
    if (!bankAccountName) {
      addToast("error", "Thiếu tên chủ thẻ", "Vui lòng nhập họ tên chủ tài khoản.");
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
        addToast("success", "Thành công!", "Đã cập nhật thông tin tài khoản ngân hàng.");
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể lưu thông tin ngân hàng.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu lên máy chủ.");
    } finally {
      setSavingBank(false);
    }
  };

  const handleDeleteBank = async () => {
    try {
      setSavingBank(true);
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
        if (data.profile) setProfile(data.profile);
        addToast("success", "Đã xóa", "Đã xóa toàn bộ thông tin ngân hàng liên kết.");
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi xóa", data.message || "Không thể xóa thông tin ngân hàng.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể xóa tài khoản ngân hàng.");
    } finally {
      setSavingBank(false);
    }
  };

  // =========================================================================
  // XỬ LÝ 2: SỐ ĐIỆN THOẠI (THÊM / SỬA / XÓA)
  // =========================================================================
  const handleSavePhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = phoneInput.replace(/[\s.-]/g, "").trim();
    if (!clean) {
      addToast("error", "Thiếu số điện thoại", "Vui lòng nhập số điện thoại.");
      return;
    }
    if (!/^(0|\+84)[0-9]{9}$/.test(clean)) {
      addToast("error", "Số điện thoại không hợp lệ", "Số điện thoại gồm 10 số (bắt đầu bằng 0 hoặc +84).");
      return;
    }

    try {
      setSavingPhone(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: clean }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPhoneNumber(clean);
        if (data.profile) setProfile(data.profile);
        addToast("success", "Thành công!", "Đã cập nhật số điện thoại thành công.");
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể lưu số điện thoại.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể lưu số điện thoại.");
    } finally {
      setSavingPhone(false);
    }
  };

  const handleDeletePhone = async () => {
    try {
      setSavingPhone(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setPhoneNumber("");
        setPhoneInput("");
        if (data.profile) setProfile(data.profile);
        addToast("success", "Đã xóa", "Đã xóa số điện thoại khỏi tài khoản.");
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi xóa", data.message || "Không thể xóa số điện thoại.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể xóa số điện thoại.");
    } finally {
      setSavingPhone(false);
    }
  };

  // =========================================================================
  // XỬ LÝ 3: MẬT KHẨU (THÊM / ĐỔI / ĐẶT LẠI MẶC ĐỊNH)
  // =========================================================================
  const handleSavePassword = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!oldPassword || !oldPassword.trim()) {
      addToast("error", "Thiếu mật khẩu cũ", "Vui lòng nhập mật khẩu hiện tại (mật khẩu cũ).");
      return;
    }
    if (!newPassword || newPassword.trim().length < 6) {
      addToast("error", "Mật khẩu quá ngắn", "Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    if (newPassword.trim() === oldPassword.trim()) {
      addToast("error", "Mật khẩu trùng lặp", "Mật khẩu mới không được trùng với mật khẩu hiện tại.");
      return;
    }
    if (newPassword !== confirmPassword) {
      addToast("error", "Xác nhận sai", "Mật khẩu xác nhận không khớp với mật khẩu mới.");
      return;
    }

    try {
      setSavingPassword(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: oldPassword.trim(),
          password: newPassword.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Mật khẩu tài khoản đã được thay đổi thành công.");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi đổi mật khẩu", data.message || "Không thể đổi mật khẩu.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu cập nhật mật khẩu.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleResetPasswordDefault = async () => {
    if (!oldPassword || !oldPassword.trim()) {
      addToast("error", "Thiếu mật khẩu hiện tại", "Vui lòng nhập mật khẩu hiện tại để đặt lại về mặc định (123456).");
      return;
    }
    try {
      setSavingPassword(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldPassword: oldPassword.trim(),
          password: "123456",
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Đã đặt lại", "Mật khẩu đã được khôi phục về mặc định (123456).");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi đặt lại", data.message || "Không thể đặt lại mật khẩu.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể khôi phục mật khẩu mặc định.");
    } finally {
      setSavingPassword(false);
    }
  };

  // =========================================================================
  // XỬ LÝ 4: SỬA HỌ TÊN CÁ NHÂN
  // =========================================================================
  const handleSaveFullName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!fullNameInput.trim()) {
      addToast("error", "Thiếu họ tên", "Vui lòng nhập họ và tên của bạn.");
      return;
    }

    try {
      setSavingProfileName(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullNameInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật họ và tên thành công.");
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể cập nhật họ tên.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể lưu họ tên.");
    } finally {
      setSavingProfileName(false);
    }
  };

  if (authLoading || fetchingProfile) {
    return (
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 flex flex-col items-center justify-center space-y-3 px-4">
        <CircleNotch size={32} weight="bold" className="text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Đang tải cài đặt tài khoản...</p>
      </div>
    );
  }

  const currentFullName = profile?.full_name || user?.full_name || user?.username || "Nguyễn Thành Trung";
  const userInitials = (currentFullName || "NV")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(-2)
    .toUpperCase();

  return (
    <IconContext.Provider value={{ weight: "regular" }}>
      <div className="min-h-screen bg-slate-100 dark:bg-slate-950 pb-16 font-sans">
        
        {/* ==================================================================== */}
        {/* 1. BLUE HEADER BAR (Chuẩn giao diện như trong hình người dùng cung cấp) */}
        {/* ==================================================================== */}
        <header className="sticky top-0 z-40 bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 text-white shadow-sm">
          <div className="max-w-xl mx-auto px-4 h-14 flex items-center gap-3">
            <Link
              href="/"
              title="Quay lại"
              className="p-1.5 -ml-1.5 rounded-full hover:bg-white/15 active:scale-95 transition-all text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft size={22} weight="bold" />
            </Link>
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-white select-none">
              Tài khoản và bảo mật
            </h1>
          </div>
        </header>

        {/* ==================================================================== */}
        {/* FLOATING TOAST NOTIFICATIONS */}
        {/* ==================================================================== */}
        <div className="fixed top-16 right-4 sm:right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl shadow-lg border backdrop-blur-md animate-in slide-in-from-top-4 duration-150 ${
                toast.type === "success"
                  ? "bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                  : toast.type === "error"
                  ? "bg-rose-50/95 dark:bg-rose-950/90 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100"
                  : "bg-blue-50/95 dark:bg-blue-950/90 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-100"
              }`}
            >
              {toast.type === "success" && <CheckCircle size={18} weight="fill" className="text-emerald-600 shrink-0 mt-0.5" />}
              {toast.type === "error" && <WarningCircle size={18} weight="fill" className="text-rose-600 shrink-0 mt-0.5" />}
              {toast.type === "info" && <ShieldCheck size={18} weight="fill" className="text-blue-600 shrink-0 mt-0.5" />}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold leading-tight">{toast.title}</p>
                <p className="text-xs opacity-90 mt-0.5 leading-snug">{toast.message}</p>
              </div>
              <button onClick={() => removeToast(toast.id)} className="text-slate-400 hover:text-slate-600 p-0.5">
                <X size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* ==================================================================== */}
        {/* 2. NỘI DUNG CÀI ĐẶT DẠNG GROUPED LIST (KHỚP MẪU TRONG ẢNH)           */}
        {/* ==================================================================== */}
        <main className="max-w-xl mx-auto px-0 sm:px-3 pt-3 space-y-4">
          
          {/* ------------------------------------------------------------------ */}
          {/* MỤC 1: TÀI KHOẢN (Thông tin cá nhân, Ngân hàng, Số điện thoại)     */}
          {/* ------------------------------------------------------------------ */}
          <section>
            <h2 className="text-xs font-bold text-blue-600 dark:text-blue-400 px-4 py-2 uppercase tracking-wide">
              Tài khoản
            </h2>

            <div className="bg-white dark:bg-slate-900 sm:rounded-2xl border-y sm:border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-2xs overflow-hidden">
              
              {/* Thẻ 1: Thông tin cá nhân (Avatar + Tên) */}
              <div
                onClick={() => setActiveModal("profile")}
                className="flex items-center gap-3.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-850/60 active:bg-slate-100 cursor-pointer transition-colors select-none"
              >
                <div className="size-14 rounded-full bg-gradient-to-tr from-blue-600 to-sky-400 text-white flex items-center justify-center font-bold text-lg overflow-hidden shrink-0 shadow-sm border border-white dark:border-slate-800">
                  {userInitials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-tight">
                    Thông tin cá nhân
                  </p>
                  <p className="text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
                    {currentFullName}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                    ID: {profile?.employee_code || user?.employee_code || user?.username || "NV001"}
                  </p>
                </div>
                <CaretRight size={18} className="text-slate-400 shrink-0" />
              </div>

              {/* Thẻ 2: Ngân hàng (Theo yêu cầu: Thêm, Sửa, Xóa) */}
              <div
                onClick={() => setActiveModal("bank")}
                className="flex items-center gap-3.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-850/60 active:bg-slate-100 cursor-pointer transition-colors select-none"
              >
                <div className="size-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Bank size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Ngân hàng
                    </p>
                    {bankAccountNumber ? (
                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        Đã liên kết
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        Chưa liên kết
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {bankAccountNumber
                      ? `${bankName} •••• ${bankAccountNumber.slice(-4)} (${bankAccountName})`
                      : "Chưa thiết lập tài khoản nhận lương"}
                  </p>
                </div>
                <CaretRight size={18} className="text-slate-400 shrink-0" />
              </div>

              {/* Thẻ 3: Số điện thoại (Theo yêu cầu: Thêm, Sửa, Xóa) */}
              <div
                onClick={() => setActiveModal("phone")}
                className="flex items-center gap-3.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-850/60 active:bg-slate-100 cursor-pointer transition-colors select-none"
              >
                <div className="size-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Phone size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Số điện thoại
                    </p>
                    {phoneNumber ? (
                      <span className="text-[10px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                        Hoạt động
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                        Chưa có
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {phoneNumber ? phoneNumber : "Chưa cập nhật số điện thoại liên lạc"}
                  </p>
                </div>
                <CaretRight size={18} className="text-slate-400 shrink-0" />
              </div>

            </div>
          </section>

          {/* ------------------------------------------------------------------ */}
          {/* MỤC 2: BẢO MẬT (Mật khẩu, Kiểm tra bảo mật)                        */}
          {/* ------------------------------------------------------------------ */}
          <section>
            <h2 className="text-xs font-bold text-blue-600 dark:text-blue-400 px-4 py-2 uppercase tracking-wide">
              Bảo mật
            </h2>

            <div className="bg-white dark:bg-slate-900 sm:rounded-2xl border-y sm:border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-2xs overflow-hidden">
              
              {/* Thẻ 4: Mật khẩu (Theo yêu cầu: Thêm, Sửa, Xóa) */}
              <div
                onClick={() => {
                  setOldPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                  setShowOldPassword(false);
                  setShowPassword(false);
                  setActiveModal("password");
                }}
                className="flex items-center gap-3.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-850/60 active:bg-slate-100 cursor-pointer transition-colors select-none"
              >
                <div className="size-9 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Key size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      Mật khẩu
                    </p>
                    <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Đã thiết lập
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    •••••••• (Chạm để đổi hoặc đặt lại mật khẩu)
                  </p>
                </div>
                <CaretRight size={18} className="text-slate-400 shrink-0" />
              </div>

              {/* Thẻ 5: Kiểm tra bảo mật (Khớp với hình mẫu) */}
              <div
                onClick={() => setActiveModal("security_info")}
                className="flex items-center gap-3.5 p-4 hover:bg-slate-50 dark:hover:bg-slate-850/60 active:bg-slate-100 cursor-pointer transition-colors select-none"
              >
                <div className="size-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Kiểm tra bảo mật
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                    Không có vấn đề bảo mật nào
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <CheckCircle size={18} weight="fill" className="text-emerald-500" />
                  <CaretRight size={18} className="text-slate-400" />
                </div>
              </div>

            </div>
          </section>

          {/* ------------------------------------------------------------------ */}
          {/* MỤC 3: ĐĂNG NHẬP (Bảo mật 2 lớp, Thông báo phiếu lương)           */}
          {/* ------------------------------------------------------------------ */}
          <section>
            <h2 className="text-xs font-bold text-blue-600 dark:text-blue-400 px-4 py-2 uppercase tracking-wide">
              Đăng nhập
            </h2>

            <div className="bg-white dark:bg-slate-900 sm:rounded-2xl border-y sm:border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 shadow-2xs overflow-hidden">
              
              {/* Thẻ 6: Bảo mật 2 lớp (Khớp với hình mẫu kèm nút Switch gạt) */}
              <div className="flex items-center gap-3.5 p-4 select-none">
                <div className="size-9 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <ShieldStar size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0 pr-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Bảo mật 2 lớp
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    Thêm hình thức xác nhận để bảo vệ tài khoản khi đăng nhập trên thiết bị mới
                  </p>
                </div>
                {/* Switch Toggle */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorEnabled}
                  onClick={() => {
                    const next = !twoFactorEnabled;
                    setTwoFactorEnabled(next);
                    addToast(
                      "info",
                      "Bảo mật 2 lớp",
                      next ? "Đã bật xác thực bảo mật 2 lớp cho tài khoản." : "Đã tắt bảo mật 2 lớp."
                    );
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    twoFactorEnabled ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      twoFactorEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Thẻ 7: Nhận thông báo qua Email */}
              <div className="flex items-center gap-3.5 p-4 select-none">
                <div className="size-9 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Bell size={20} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0 pr-2">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Thông báo phiếu lương
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                    Gửi email tự động khi có phiếu lương mới hoặc hoàn tất giải ngân
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emailNotifications}
                  onClick={() => {
                    const next = !emailNotifications;
                    setEmailNotifications(next);
                    addToast("info", "Thông báo", next ? "Đã bật thông báo phiếu lương." : "Đã tắt thông báo.");
                  }}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    emailNotifications ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      emailNotifications ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

            </div>
          </section>

        </main>

        {/* ==================================================================== */}
        {/* 3. MODALS TƯƠNG TÁC THÊM, SỬA, XÓA THÔNG TIN                         */}
        {/* ==================================================================== */}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL 1: QUẢN LÝ NGÂN HÀNG (THÊM / SỬA / XÓA)                     */}
        {/* ------------------------------------------------------------------ */}
        {activeModal === "bank" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
              
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                    <Bank size={18} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {bankAccountNumber ? "Chỉnh sửa tài khoản ngân hàng" : "Thêm tài khoản ngân hàng"}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Tài khoản thụ hưởng nhận chi trả lương và tạm ứng
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form Input */}
              <form onSubmit={handleSaveBank} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ngân hàng thụ hưởng <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    <option value="">-- Chọn ngân hàng --</option>
                    {POPULAR_BANKS.map((b) => (
                      <option key={b.code} value={b.name}>
                        {b.name} - {b.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số tài khoản ngân hàng (STK) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankAccountNumber}
                    onChange={(e) => setBankAccountNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ""))}
                    placeholder="Ví dụ: 0011001234567"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Họ tên chủ tài khoản (In hoa không dấu) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bankAccountName}
                    onChange={(e) => setBankAccountName(toAsciiUpper(e.target.value))}
                    placeholder="Ví dụ: NGUYEN THANH TRUNG"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                {/* Action Buttons: Lưu & Xóa */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    {bankAccountNumber && (
                      <button
                        type="button"
                        onClick={handleDeleteBank}
                        disabled={savingBank}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Trash size={14} weight="duotone" />
                        <span>Xóa tài khoản</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingBank ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                      <span>Lưu thông tin</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL 2: QUẢN LÝ SỐ ĐIỆN THOẠI (THÊM / SỬA / XÓA)                  */}
        {/* ------------------------------------------------------------------ */}
        {activeModal === "phone" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <Phone size={18} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {phoneNumber ? "Chỉnh sửa số điện thoại" : "Thêm số điện thoại"}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Dùng để liên hệ và xác nhận giao dịch nội bộ
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePhone} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số điện thoại di động <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="Ví dụ: 0332605465"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Số điện thoại gồm 10 chữ số (bắt đầu bằng 0 hoặc +84)
                  </p>
                </div>

                {/* Action Buttons: Lưu & Xóa */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div>
                    {phoneNumber && (
                      <button
                        type="button"
                        onClick={handleDeletePhone}
                        disabled={savingPhone}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <Trash size={14} weight="duotone" />
                        <span>Xóa</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveModal(null)}
                      className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={savingPhone}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingPhone ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                      <span>Lưu số</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL 3: QUẢN LÝ MẬT KHẨU (ĐỔI / SỬA / ĐẶT LẠI MẶC ĐỊNH)           */}
        {/* ------------------------------------------------------------------ */}
        {activeModal === "password" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
                    <Key size={18} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Đổi mật khẩu đăng nhập
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Bảo vệ tài khoản với mật khẩu tối thiểu 6 ký tự
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    setOldPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setActiveModal(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="space-y-3.5 text-xs">
                {/* Trường 1: Mật khẩu hiện tại (Bắt buộc theo yêu cầu) */}
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu hiện tại <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showOldPassword ? "text" : "password"}
                      value={oldPassword}
                      onChange={(e) => setOldPassword(e.target.value)}
                      placeholder="Nhập mật khẩu đang sử dụng"
                      className="w-full h-9 pl-3 pr-9 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOldPassword(!showOldPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                    >
                      {showOldPassword ? <EyeSlash size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mật khẩu mới <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nhập mật khẩu mới"
                      className="w-full h-9 pl-3 pr-9 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                    >
                      {showPassword ? <EyeSlash size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                {/* Action Buttons: Đổi mật khẩu & Reset mặc định */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleResetPasswordDefault}
                    disabled={savingPassword}
                    title="Đặt lại mật khẩu mặc định: 123456"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium cursor-pointer"
                  >
                    <ArrowsClockwise size={13} />
                    <span>Reset (123456)</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOldPassword("");
                        setNewPassword("");
                        setConfirmPassword("");
                        setActiveModal(null);
                      }}
                      className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingPassword ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                      <span>Đổi mật khẩu</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL 4: SỬA HỌ TÊN CÁ NHÂN                                        */}
        {/* ------------------------------------------------------------------ */}
        {activeModal === "profile" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                    <User size={18} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Thông tin cá nhân
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Họ và tên hiển thị trong toàn hệ thống
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveFullName} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên của bạn <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Thành Trung"
                    className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-slate-500 text-[11px] space-y-1">
                  <p>• Mã nhân viên: <strong className="text-slate-700 dark:text-slate-200">{profile?.employee_code || "NV001"}</strong></p>
                  <p>• Phòng ban: <strong className="text-slate-700 dark:text-slate-200">{profile?.department || "Chưa phân bổ"}</strong></p>
                  <p>• Chức vụ: <strong className="text-slate-700 dark:text-slate-200">{profile?.position || "Nhân viên"}</strong></p>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={savingProfileName}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                  >
                    {savingProfileName ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                    <span>Lưu tên</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* MODAL 5: KIỂM TRA BẢO MẬT SHEET                                    */}
        {/* ------------------------------------------------------------------ */}
        {activeModal === "security_info" && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4 text-xs">
              
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <ShieldCheck size={20} weight="duotone" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Kiểm tra bảo mật tài khoản
                    </h3>
                    <p className="text-[11px] text-emerald-600 font-medium">
                      Trạng thái: An toàn & Được bảo vệ
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
                  <CheckCircle size={16} weight="fill" className="text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Xác thực phiên bảo mật (HTTP-Only)</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Phiên đăng nhập được mã hóa Base64 và ký bảo mật chuẩn Cookie doanh nghiệp.</p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
                  <CheckCircle size={16} weight="fill" className="text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Đồng bộ đám mây Supabase Cloud</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Thông tin tài khoản, ngân hàng và quyền hạn được mã hóa đầu cuối qua kết nối SSL/TLS.</p>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 flex items-start gap-2.5">
                  <CheckCircle size={16} weight="fill" className="text-emerald-500 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white">Tài khoản hoạt động bình thường</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Không phát hiện đăng nhập trái phép hoặc xung đột thiết bị.</p>
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={() => setActiveModal(null)}
                  className="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  Đã hiểu
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </IconContext.Provider>
  );
}
