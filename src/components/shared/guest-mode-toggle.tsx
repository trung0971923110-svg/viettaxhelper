"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  IconContext,
  SignIn as LogIn,
  SignOut as LogOut,
  Shield,
  CaretDown as ChevronDown,
  Clock,
  UsersThree as Users,
  Key,
  Bank,
  Phone,
  CaretRight,
  User,
  X,
  CircleNotch,
  Trash,
  FloppyDisk,
  Eye,
  EyeSlash,
  Bell,
  CheckCircle,
  WarningCircle,
  ShieldCheck,
  ArrowsClockwise,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";
import { UserProfile } from "@/types/attendance";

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

export default function GuestModeToggle() {
  const { user, loading, signOut, isAdmin, isSuperAdmin: authIsSuperAdmin } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Profile data
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetchingProfile, setFetchingProfile] = useState(false);

  // Active modal
  const [activeModal, setActiveModal] = useState<"bank" | "phone" | "password" | "profile" | null>(null);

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

  // Form states - Thông tin cá nhân
  const [fullNameInput, setFullNameInput] = useState("");
  const [savingProfileName, setSavingProfileName] = useState(false);

  // Form states - Thông báo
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

  // Load profile from API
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
        setBankAccountNumber(
          p.bankAccountNumber ||
            ((p as unknown as Record<string, unknown>).bank_account_number as string) ||
            ""
        );
        setBankAccountName(
          p.bankAccountName ||
            ((p as unknown as Record<string, unknown>).bank_account_name as string) ||
            ""
        );
        setPhoneNumber(
          p.phoneNumber ||
            ((p as unknown as Record<string, unknown>).phone_number as string) ||
            (user?.phone as string) ||
            ""
        );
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
      console.error("[GuestModeToggle] Lỗi load profile:", err);
    } finally {
      setFetchingProfile(false);
    }
  }, [user]);

  // Load profile when user changes
  useEffect(() => {
    if (user) {
      loadProfile();
    }
  }, [user, loadProfile]);

  // Listen to custom event or URL query to open user settings menu
  useEffect(() => {
    const handleOpenSettings = () => {
      setShowUserMenu(true);
      loadProfile();
    };
    window.addEventListener("open-settings-popover", handleOpenSettings);

    if (typeof window !== "undefined" && window.location.search.includes("open_settings")) {
      setShowUserMenu(true);
      loadProfile();
    }

    return () => {
      window.removeEventListener("open-settings-popover", handleOpenSettings);
    };
  }, [loadProfile]);

  // Đóng dropdown khi click ra ngoài hoặc phím Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (activeModal !== null) return;
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (activeModal !== null) {
          setActiveModal(null);
        } else {
          setShowUserMenu(false);
        }
      }
    };

    if (showUserMenu || activeModal !== null) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showUserMenu, activeModal]);

  // Sync inputs when opening modals
  useEffect(() => {
    if (activeModal === "phone") {
      setPhoneInput(phoneNumber || "");
    }
    if (activeModal === "profile") {
      setFullNameInput(profile?.full_name || user?.full_name || "");
    }
  }, [activeModal, phoneNumber, profile, user]);

  // Save Bank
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
          bankName,
          bankAccountNumber: bankAccountNumber.trim(),
          bankAccountName: bankAccountName.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật thông tin tài khoản ngân hàng nhận lương.");
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi lưu tài khoản", data.message || "Không thể lưu thông tin ngân hàng.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu đến máy chủ.");
    } finally {
      setSavingBank(false);
    }
  };

  // Delete Bank
  const handleDeleteBank = async () => {
    if (!confirm("Bạn có chắc chắn muốn xóa tài khoản ngân hàng liên kết nhận lương?")) return;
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
        addToast("info", "Đã xóa", "Đã gỡ bỏ liên kết tài khoản ngân hàng.");
        setBankName("");
        setBankAccountNumber("");
        setBankAccountName("");
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      }
    } catch {
      addToast("error", "Lỗi", "Không thể xóa tài khoản ngân hàng.");
    } finally {
      setSavingBank(false);
    }
  };

  // Save Phone
  const handleSavePhone = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPhone = phoneInput.trim().replace(/\s+/g, "");
    if (!cleanPhone) {
      addToast("error", "Thiếu số điện thoại", "Vui lòng nhập số điện thoại liên lạc.");
      return;
    }
    const phoneRegex = /^(0|\+84)[3|5|7|8|9][0-9]{8}$/;
    if (!phoneRegex.test(cleanPhone)) {
      addToast("error", "Số điện thoại không hợp lệ", "Số điện thoại phải gồm 10 chữ số hợp lệ tại Việt Nam.");
      return;
    }

    try {
      setSavingPhone(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: cleanPhone }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật số điện thoại liên lạc.");
        setPhoneNumber(cleanPhone);
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể cập nhật số điện thoại.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu cập nhật số điện thoại.");
    } finally {
      setSavingPhone(false);
    }
  };

  // Delete Phone
  const handleDeletePhone = async () => {
    if (!confirm("Bạn có chắc chắn muốn xóa số điện thoại liên lạc khỏi hồ sơ?")) return;
    try {
      setSavingPhone(true);
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("info", "Đã xóa", "Đã xóa số điện thoại liên lạc.");
        setPhoneNumber("");
        setPhoneInput("");
        if (data.profile) setProfile(data.profile);
        setActiveModal(null);
      }
    } catch {
      addToast("error", "Lỗi", "Không thể xóa số điện thoại.");
    } finally {
      setSavingPhone(false);
    }
  };

  // Save Password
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

  // Reset Password Default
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

  // Save Full Name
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

  // Toggle Notification
  const handleToggleNotification = async () => {
    const nextVal = !emailNotifications;
    setEmailNotifications(nextVal);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailNotifications: nextVal }),
      });
      if (res.ok) {
        addToast("info", "Thông báo", nextVal ? "Đã bật thông báo phiếu lương qua email." : "Đã tắt thông báo qua email.");
      }
    } catch {
      setEmailNotifications(!nextVal);
      addToast("error", "Lỗi", "Không thể cập nhật tùy chọn thông báo.");
    }
  };

  // Loading skeleton
  if (loading) {
    return (
      <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 animate-pulse">
        <div className="h-8 w-28 bg-slate-200 dark:bg-slate-700 rounded-xl" />
      </div>
    );
  }

  // Nếu chưa đăng nhập
  if (!user) {
    return (
      <Link
        href="/dang-nhap"
        className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-all shadow-sm"
      >
        <LogIn size={15} />
        <span>Đăng nhập</span>
      </Link>
    );
  }

  const isSuperAdmin = Boolean(authIsSuperAdmin || user.role === "SUPER_ADMIN" || user.role === "admin" || user.role === "ADMIN");
  const canAccessManagement = Boolean(
    isSuperAdmin ||
    isAdmin ||
    user.username === "admin" ||
    user.employee_code === "ADMIN01"
  );
  const isAccountant = user.role === "ACCOUNTANT" || user.role === "accountant";
  const isDeptHead = user.role === "DEPARTMENT_HEAD" || user.role === "manager";

  const roleLabel = isSuperAdmin
    ? "SUPER ADMIN"
    : isAccountant
    ? "KẾ TOÁN"
    : isDeptHead
    ? "TRƯỞNG PHÒNG"
    : "NHÂN VIÊN";

  const roleDisplay = isSuperAdmin
    ? "Super Admin"
    : isAccountant
    ? "Kế toán"
    : isDeptHead
    ? "Trưởng phòng"
    : "Nhân viên";

  const roleAvatarBg = isSuperAdmin
    ? "bg-purple-600"
    : isAccountant
    ? "bg-blue-600"
    : isDeptHead
    ? "bg-amber-500"
    : "bg-emerald-600";

  const roleBadgeStyle = isSuperAdmin
    ? "bg-purple-50 dark:bg-purple-950/40 border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300"
    : isAccountant
    ? "bg-blue-50 dark:bg-blue-950/40 border-blue-200/60 dark:border-blue-800/60 text-blue-700 dark:text-blue-300"
    : isDeptHead
    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200/60 dark:border-amber-800/60 text-amber-700 dark:text-amber-300"
    : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/60 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300";

  const roleDescription = isSuperAdmin
    ? "Toàn quyền quản trị hệ thống"
    : isAccountant
    ? "Kế toán (Lương & Chấm công)"
    : isDeptHead
    ? "Trưởng phòng (Duyệt công)"
    : "Quyền: Chấm công & Xem lương";

  const currentFullName = profile?.full_name || user.full_name || user.username || "Nhân viên";
  const initials = (currentFullName || user.username || "NV").slice(0, 2).toUpperCase();
  const userInitial = (currentFullName || "A").trim().charAt(0).toUpperCase();
  const employeeCode = profile?.employee_code || user.employee_code || user.username || "ADMIN01";
  const displayNameWithRole = `${currentFullName} (${roleDisplay})`;

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="relative" ref={menuRef}>
        {/* Nút bấm User trên Header */}
        <button
          onClick={() => {
            const next = !showUserMenu;
            setShowUserMenu(next);
            if (next) loadProfile();
          }}
          className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold shadow-sm border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 transition-all text-xs cursor-pointer select-none"
          aria-expanded={showUserMenu}
        >
          <div className={`w-6 h-6 rounded-lg text-white flex items-center justify-center font-bold text-[10px] ${roleAvatarBg}`}>
            {initials}
          </div>
          <div className="flex flex-col items-start leading-tight">
            <span className="font-bold text-xs max-w-[80px] truncate">{user.username}</span>
            <span className={`text-[10px] font-extrabold ${
              isSuperAdmin
                ? "text-purple-600 dark:text-purple-400"
                : isAccountant
                ? "text-blue-600 dark:text-blue-400"
                : isDeptHead
                ? "text-amber-600 dark:text-amber-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}>
              {roleLabel}
            </span>
          </div>
          <ChevronDown
            size={13}
            className={`text-slate-400 transition-transform duration-200 ${showUserMenu ? "rotate-180" : ""}`}
          />
        </button>

        {/* ==================================================================== */}
        {/* DROPDOWN MENU HỢP NHẤT: THÔNG TIN TÀI KHOẢN + CÀI ĐẶT CON CHI TIẾT  */}
        {/* ==================================================================== */}
        {showUserMenu && (
          <div className="absolute top-full right-0 mt-2 w-[340px] sm:w-[380px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-5rem)] overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl sm:rounded-3xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150 divide-y divide-slate-100 dark:divide-slate-800/80">
            {/* KHỐI 1: HEADER THÔNG TIN NGƯỜI DÙNG */}
            <div className="px-3 py-2.5 pb-3">
              <div className="flex items-center gap-2.5">
                <div className={`w-10 h-10 rounded-2xl text-white flex items-center justify-center font-bold text-sm shadow-sm shrink-0 ${roleAvatarBg}`}>
                  {initials}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {currentFullName}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    @{user.username} • {roleDisplay}
                  </p>
                </div>
              </div>
              <div className={`mt-2 flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[10px] font-bold border ${roleBadgeStyle}`}>
                <Shield size={12} weight="duotone" />
                <span>{roleDescription}</span>
              </div>
            </div>

            {/* KHỐI 2: LỐI TẮT ĐIỀU HƯỚNG NHANH */}
            <div className="py-1.5 space-y-0.5">
              {/* Lối tắt Chấm công cá nhân */}
              <Link
                href="/cham-cong"
                onClick={() => setShowUserMenu(false)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors font-medium select-none"
              >
                <Clock size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="flex-1">Chấm công cá nhân</span>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </Link>

              {/* Lối tắt Quản lý nhân sự (Chỉ Admin / SuperAdmin) */}
              {canAccessManagement && (
                <Link
                  href="/quan-ly-nhan-su"
                  onClick={() => setShowUserMenu(false)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-xl transition-colors font-medium select-none"
                >
                  <Users size={16} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="flex-1">Quản lý nhân sự &amp; phòng ban</span>
                  <CaretRight size={14} className="text-slate-400 shrink-0" />
                </Link>
              )}
            </div>

            {/* KHỐI 3: TOÀN BỘ CÁC MỤC CON CÀI ĐẶT TÀI KHOẢN (ĐƯỢC GỘP VÀO ĐÂY) */}
            <div className="py-2 space-y-1">
              <div className="px-3 pb-1 flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                  Cài đặt tài khoản
                </span>
                {fetchingProfile && (
                  <CircleNotch size={12} className="animate-spin text-emerald-600 shrink-0" />
                )}
              </div>

              {/* Mục 1: Thông tin cá nhân */}
              <div
                onClick={() => {
                  setShowUserMenu(false);
                  setActiveModal("profile");
                }}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-full bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {userInitial}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                    Thông tin cá nhân
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-medium">
                    {displayNameWithRole}
                  </p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    ID: {employeeCode}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 2: Số điện thoại */}
              <div
                onClick={() => {
                  setShowUserMenu(false);
                  setActiveModal("phone");
                }}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-900/50">
                  <Phone size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Số điện thoại
                    </p>
                    {phoneNumber ? (
                      <span className="text-[9px] font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-1.5 py-0.5 rounded-full border border-blue-200 dark:border-blue-800">
                        Hoạt động
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                        Chưa có
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {phoneNumber || "Chưa cập nhật số điện thoại"}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 3: Mật khẩu */}
              <div
                onClick={() => {
                  setOldPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                  setShowOldPassword(false);
                  setShowPassword(false);
                  setShowUserMenu(false);
                  setActiveModal("password");
                }}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 border border-amber-100 dark:border-amber-900/50">
                  <Key size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Mật khẩu
                    </p>
                    <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      Đã thiết lập
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    •••••••• (Chạm để đổi mật khẩu)
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 4: Tài khoản ngân hàng */}
              <div
                onClick={() => {
                  setShowUserMenu(false);
                  setActiveModal("bank");
                }}
                className="flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/80 active:bg-slate-100 dark:active:bg-slate-800 cursor-pointer transition-colors select-none"
              >
                <div className="size-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                  <Bank size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                      Tài khoản ngân hàng
                    </p>
                    {bankAccountNumber ? (
                      <span className="text-[9px] font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                        Đã liên kết
                      </span>
                    ) : (
                      <span className="text-[9px] font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full">
                        Chưa liên kết
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5 font-mono">
                    {bankAccountNumber
                      ? `${bankName} •••• ${bankAccountNumber.slice(-4)} (${bankAccountName})`
                      : "Chưa thiết lập tài khoản nhận lương"}
                  </p>
                </div>
                <CaretRight size={14} className="text-slate-400 shrink-0" />
              </div>

              {/* Mục 5: Thông báo phiếu lương */}
              <div className="flex items-center gap-3 px-3 py-2 rounded-xl select-none">
                <div className="size-8 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0 border border-teal-100 dark:border-teal-900/50">
                  <Bell size={16} weight="duotone" />
                </div>
                <div className="flex-1 min-w-0 pr-1">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                    Thông báo phiếu lương
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
                    Email tự động khi có phiếu lương mới
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={emailNotifications}
                  onClick={handleToggleNotification}
                  className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    emailNotifications ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                      emailNotifications ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* KHỐI 4: ĐĂNG XUẤT */}
            <div className="pt-1.5">
              <button
                onClick={() => {
                  setShowUserMenu(false);
                  signOut();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors font-semibold cursor-pointer"
              >
                <LogOut size={16} weight="bold" />
                <span>Đăng xuất khỏi hệ thống</span>
              </button>
            </div>
          </div>
        )}

        {/* ==================================================================== */}
        {/* FLOATING TOAST NOTIFICATIONS                                         */}
        {/* ==================================================================== */}
        <div className="fixed top-16 right-4 sm:right-6 z-[110] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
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
              <button
                type="button"
                onClick={() => removeToast(toast.id)}
                className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>

        {/* ==================================================================== */}
        {/* MODALS TƯƠNG TÁC THÊM, SỬA, XÓA                                      */}
        {/* ==================================================================== */}

        {/* MODAL 1: NGÂN HÀNG */}
        {activeModal === "bank" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 flex flex-col gap-4">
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
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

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

        {/* MODAL 2: SỐ ĐIỆN THOẠI */}
        {activeModal === "phone" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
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
                      Dùng để liên hệ và nhận mã xác thực
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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

        {/* MODAL 3: MẬT KHẨU */}
        {activeModal === "password" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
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
                  type="button"
                  onClick={() => {
                    setOldPassword("");
                    setNewPassword("");
                    setConfirmPassword("");
                    setActiveModal(null);
                  }}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSavePassword} className="space-y-3.5 text-xs">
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

        {/* MODAL 4: HỌ TÊN CÁ NHÂN */}
        {activeModal === "profile" && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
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
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                  <p>• Mã nhân viên: <strong className="text-slate-700 dark:text-slate-200">{employeeCode}</strong></p>
                  <p>• Phòng ban: <strong className="text-slate-700 dark:text-slate-200">{profile?.department || "Chưa phân bổ"}</strong></p>
                  <p>• Chức vụ: <strong className="text-slate-700 dark:text-slate-200">{profile?.position || roleDisplay}</strong></p>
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
      </div>
    </IconContext.Provider>
  );
}
