"use client";

import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Gear,
  Shield,
  User,
  Phone,
  Bank,
  Key,
  Bell,
  Palette,
  CircleNotch,
  FloppyDisk,
  Trash,
  Eye,
  EyeSlash,
  CheckCircle,
  WarningCircle,
  ShieldCheck,
  ArrowsClockwise,
  Globe,
  CalendarBlank,
  DeviceMobile,
  Info,
  Clock,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { UserProfile } from "@/types/cham-cong";

export type SettingsTabId =
  | "general"
  | "profile"
  | "phone"
  | "security"
  | "bank"
  | "notifications"
  | "appearance";

interface SettingsCenterModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTabId;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message: string;
}

export const POPULAR_BANKS = [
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

export default function SettingsCenterModal({
  isOpen,
  onClose,
  initialTab = "general",
}: SettingsCenterModalProps) {
  const { user, isSuperAdmin: authIsSuperAdmin, isAdmin } = useAuth();
  const [mounted, setMounted] = useState(false);
  const isSuperAdmin = Boolean(authIsSuperAdmin || user?.role === "SUPER_ADMIN" || user?.role === "admin" || user?.role === "ADMIN");
  const [activeTab, setActiveTab] = useState<SettingsTabId>(isSuperAdmin && initialTab === "bank" ? "general" : initialTab);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isSuperAdmin && activeTab === "bank") {
      setActiveTab("general");
    }
  }, [isSuperAdmin, activeTab]);

  // Profile data
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fetchingProfile, setFetchingProfile] = useState(false);

  // Form states - Thông tin cá nhân
  const [fullNameInput, setFullNameInput] = useState("");
  const [savingProfileName, setSavingProfileName] = useState(false);

  // Form states - Số điện thoại
  const [phoneNumber, setPhoneNumber] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [savingPhone, setSavingPhone] = useState(false);

  // Form states - Mật khẩu & Bảo mật
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Form states - Ngân hàng
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  // Form states - Cài đặt chung & Tùy chọn (LocalStorage persisted)
  const [language, setLanguage] = useState("vi");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [rememberLogin, setRememberLogin] = useState(true);
  const [attendanceReminder, setAttendanceReminder] = useState(true);

  // Load General Settings from LocalStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedLang = localStorage.getItem("setting_language");
      if (savedLang) setLanguage(savedLang);

      const savedDateFormat = localStorage.getItem("setting_date_format");
      if (savedDateFormat) setDateFormat(savedDateFormat);

      const savedRemember = localStorage.getItem("setting_remember_login");
      if (savedRemember !== null) setRememberLogin(savedRemember === "true");

      const savedReminder = localStorage.getItem("setting_attendance_reminder");
      if (savedReminder !== null) setAttendanceReminder(savedReminder === "true");
    } catch {
      // Bỏ qua nếu môi trường chặn localStorage
    }
  }, []);

  const handleLanguageChange = (newLang: string) => {
    setLanguage(newLang);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_language", newLang);
    }
    addToast("info", "Ngôn ngữ", newLang === "vi" ? "Đã chuyển ngôn ngữ sang Tiếng Việt." : "Language changed to English (US).");
  };

  const handleDateFormatChange = (newFormat: string) => {
    setDateFormat(newFormat);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_date_format", newFormat);
    }
    addToast("info", "Định dạng ngày", `Đã lưu định dạng ngày tháng: ${newFormat}`);
  };

  const handleToggleRememberLogin = () => {
    const nextVal = !rememberLogin;
    setRememberLogin(nextVal);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_remember_login", String(nextVal));
    }
    addToast("info", "Ghi nhớ đăng nhập", nextVal ? "Đã bật ghi nhớ tài khoản trên thiết bị này." : "Đã tắt ghi nhớ tài khoản.");
  };

  const handleToggleAttendanceReminder = () => {
    const nextVal = !attendanceReminder;
    setAttendanceReminder(nextVal);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_attendance_reminder", String(nextVal));
    }
    addToast("info", "Nhắc nhở chấm công", nextVal ? "Đã bật nhắc nhở chấm công trước ca làm 10 phút." : "Đã tắt nhắc nhở chấm công.");
  };

  // Form states - Thông báo
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [soundNotifications, setSoundNotifications] = useState(true);
  const [popupAttendanceNotice, setPopupAttendanceNotice] = useState(true);

  // Form states - Giao diện
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">("light");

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

  // Cập nhật tab khi prop initialTab thay đổi
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Load profile from API
  const loadProfile = useCallback(async () => {
    try {
      setFetchingProfile(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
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
        const pPhone =
          p.phoneNumber ||
          ((p as unknown as Record<string, unknown>).phone_number as string) ||
          user?.phone ||
          "";
        setPhoneNumber(pPhone);
        setPhoneInput(pPhone);
        const pName = p.full_name || user?.full_name || "";
        setFullNameInput(pName);
        setEmailNotifications(
          p.emailNotifications !== undefined ? p.emailNotifications : true
        );
      } else if (user) {
        setPhoneNumber(user.phone || "");
        setPhoneInput(user.phone || "");
        setFullNameInput(user.full_name || "");
      }
    } catch (err) {
      console.error("[SettingsCenterModal] Lỗi load profile:", err);
    } finally {
      setFetchingProfile(false);
    }
  }, [user]);

  useEffect(() => {
    if (isOpen) {
      loadProfile();
      // Detect current theme
      if (typeof window !== "undefined") {
        if (document.documentElement.classList.contains("dark")) {
          setThemeMode("dark");
        } else {
          setThemeMode("light");
        }
      }
    }
  }, [isOpen, loadProfile]);

  // Phím Escape để thoát modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  // Save Full Name
  const handleSaveFullName = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!fullNameInput.trim()) {
      addToast("error", "Thiếu họ tên", "Vui lòng nhập họ và tên của bạn.");
      return;
    }
    try {
      setSavingProfileName(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName: fullNameInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật họ và tên thành công.");
        if (data.profile) setProfile(data.profile);
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể cập nhật họ tên.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể lưu họ tên.");
    } finally {
      setSavingProfileName(false);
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
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: cleanPhone }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật số điện thoại liên lạc.");
        setPhoneNumber(cleanPhone);
        if (data.profile) setProfile(data.profile);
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
      const res = await fetch("/api/nguoi-dung/ho-so", {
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
      } else {
        addToast("error", "Lỗi", "Không thể xóa số điện thoại.");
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
      const res = await fetch("/api/nguoi-dung/ho-so", {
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
      } else {
        addToast("error", "Lỗi đổi mật khẩu", data.message || "Không thể đổi mật khẩu.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu cập nhật mật khẩu.");
    } finally {
      setSavingPassword(false);
    }
  };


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
      const res = await fetch("/api/nguoi-dung/ho-so", {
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
      const res = await fetch("/api/nguoi-dung/ho-so", {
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
      } else {
        addToast("error", "Lỗi", "Không thể xóa tài khoản ngân hàng.");
      }
    } catch {
      addToast("error", "Lỗi", "Không thể xóa tài khoản ngân hàng.");
    } finally {
      setSavingBank(false);
    }
  };

  // Toggle Email Notification
  const handleToggleEmailNotification = async () => {
    const nextVal = !emailNotifications;
    setEmailNotifications(nextVal);
    try {
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailNotifications: nextVal }),
      });
      if (res.ok) {
        addToast("info", "Thông báo", nextVal ? "Đã bật gửi phiếu lương qua email." : "Đã tắt gửi email thông báo.");
      }
    } catch {
      setEmailNotifications(!nextVal);
      addToast("error", "Lỗi", "Không thể cập nhật tùy chọn thông báo.");
    }
  };

  // Switch Theme
  const handleThemeChange = (mode: "light" | "dark") => {
    setThemeMode(mode);
    if (typeof window !== "undefined") {
      if (mode === "dark") {
        document.documentElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
      }
      addToast("info", "Giao diện", mode === "dark" ? "Đã chuyển sang chế độ Tối (Dark mode)." : "Đã chuyển sang chế độ Sáng (Light mode).");
    }
  };

  if (!isOpen || !mounted) return null;

  const isAccountant = user?.role === "ACCOUNTANT" || user?.role === "accountant";
  const isDeptHead = user?.role === "DEPARTMENT_HEAD" || user?.role === "manager";

  const roleDisplay = isSuperAdmin
    ? "Super Admin"
    : isAccountant
    ? "Kế toán"
    : isDeptHead
    ? "Trưởng phòng"
    : "Nhân viên";

  const employeeCode = profile?.employee_code || user?.employee_code || user?.username || "ADMIN01";
  const currentFullName = profile?.full_name || user?.full_name || user?.username || "Người dùng";
  const userInitial = (currentFullName || "A").trim().charAt(0).toUpperCase();

  const navTabs: { id: SettingsTabId; label: string; icon: React.ReactNode }[] = [
    { id: "general", label: "Cài đặt chung", icon: <Gear size={17} weight={activeTab === "general" ? "fill" : "regular"} /> },
    { id: "profile", label: "Thông tin cá nhân", icon: <User size={17} weight={activeTab === "profile" ? "fill" : "regular"} /> },
    { id: "phone", label: "Số điện thoại", icon: <Phone size={17} weight={activeTab === "phone" ? "fill" : "regular"} /> },
    { id: "security", label: "Tài khoản & bảo mật", icon: <Key size={17} weight={activeTab === "security" ? "fill" : "regular"} /> },
    // Quản trị viên (Super Admin) không phải đối tượng nhận lương nhân viên -> ẩn mục Tài khoản ngân hàng
    ...(!isSuperAdmin
      ? [{ id: "bank" as SettingsTabId, label: "Tài khoản ngân hàng", icon: <Bank size={17} weight={activeTab === "bank" ? "fill" : "regular"} /> }]
      : []),
    { id: "notifications", label: "Thông báo", icon: <Bell size={17} weight={activeTab === "notifications" ? "fill" : "regular"} /> },
    { id: "appearance", label: "Giao diện", icon: <Palette size={17} weight={activeTab === "appearance" ? "fill" : "regular"} /> },
  ];

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      {/* KHUNG MODAL CHÍNH ZALO STYLE Ở GIỮA */}
      <div className="relative w-full max-w-4xl h-[620px] max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 flex flex-col overflow-hidden text-slate-800 dark:text-slate-100">
        
        {/* HEADER MODAL */}
        <div className="h-14 px-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Cài đặt
            </h2>
            {fetchingProfile && (
              <CircleNotch size={14} className="animate-spin text-blue-600" />
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
          >
            <X size={18} weight="bold" />
          </button>
        </div>

        {/* BODY MODAL: 2 CỘT MASTER-DETAIL */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* CỘT TRÁI: DANH SÁCH TABS CÀI ĐẶT */}
          <div className="w-56 sm:w-64 border-r border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-2 sm:p-3 flex flex-col gap-1 overflow-y-auto shrink-0 select-none">
            {navTabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-[13px] font-medium transition-all text-left cursor-pointer ${
                    isActive
                      ? "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-bold shadow-2xs"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200"
                  }`}
                >
                  <span className={`shrink-0 ${isActive ? "text-blue-600 dark:text-blue-400" : "text-slate-500"}`}>
                    {tab.icon}
                  </span>
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* CỘT PHẢI: KHUNG CHI TIẾT TỪNG MỤC CÀI ĐẶT */}
          <div className="flex-1 bg-white dark:bg-slate-900 p-5 sm:p-7 overflow-y-auto">
            
            {/* ======================================================== */}
            {/* TAB 1: CÀI ĐẶT CHUNG (NGÔN NGỮ, THIẾT BỊ, HỆ THỐNG)       */}
            {/* ======================================================== */}
            {activeTab === "general" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                
                {/* NHÓM 1: NGÔN NGỮ & ĐỊNH DẠNG */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Globe size={16} className="text-blue-600 dark:text-blue-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ngôn ngữ &amp; Định dạng
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tùy chỉnh ngôn ngữ hiển thị và cấu hình hiển thị thời gian trong hệ thống
                  </p>
                  
                  <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-3.5">
                    {/* Ngôn ngữ hiển thị */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Ngôn ngữ hiển thị
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                          Ngôn ngữ sử dụng trong giao diện bảng công và thông báo
                        </span>
                      </div>
                      <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 shrink-0"
                      >
                        <option value="vi">Tiếng Việt</option>
                        <option value="en">English (US)</option>
                      </select>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800" />

                    {/* Định dạng ngày tháng */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <CalendarBlank size={14} className="text-slate-400 shrink-0" />
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Định dạng ngày tháng
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                          Chuẩn hiển thị ngày công và lịch làm việc
                        </span>
                      </div>
                      <select
                        value={dateFormat}
                        onChange={(e) => handleDateFormatChange(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 shrink-0"
                      >
                        <option value="DD/MM/YYYY">DD/MM/YYYY (Việt Nam)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (ISO 8601)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (Hoa Kỳ)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* NHÓM 2: THIẾT BỊ & ĐĂNG NHẬP */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <DeviceMobile size={16} className="text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Thiết bị &amp; Đăng nhập
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bảo mật phiên đăng nhập và các tiện ích hỗ trợ chấm công trên thiết bị
                  </p>
                  
                  <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-3.5">
                    {/* Ghi nhớ tài khoản */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Ghi nhớ tài khoản đăng nhập trên thiết bị này
                        </span>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                          Duy trì đăng nhập tự động an toàn trong 30 ngày
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rememberLogin}
                        onClick={handleToggleRememberLogin}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          rememberLogin ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            rememberLogin ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800" />

                    {/* Nhắc nhở chấm công */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Clock size={14} className="text-slate-400 shrink-0" />
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Nhắc nhở chấm công trước ca làm 10 phút
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 block mt-0.5">
                          Gửi thông báo nhắc quét mã QR vào ca khi chuẩn bị đến giờ
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={attendanceReminder}
                        onClick={handleToggleAttendanceReminder}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          attendanceReminder ? "bg-emerald-600" : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            attendanceReminder ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                {/* NHÓM 3: DỮ LIỆU & HỆ THỐNG */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Info size={16} className="text-slate-500 dark:text-slate-400" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Dữ liệu &amp; Hệ thống
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Thông tin phiên bản ứng dụng và trạng thái kết nối
                  </p>

                  <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                        Phiên bản ứng dụng
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Phiên bản v1.0.0 (Bản dành cho Nhân viên)
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800">
                      Ổn định (Stable)
                    </span>
                  </div>
                </div>

              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 2: THÔNG TIN CÁ NHÂN                                  */}
            {/* ======================================================== */}
            {activeTab === "profile" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Thông tin cá nhân</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Họ tên và định danh của bạn hiển thị trên toàn bộ phiếu chấm công và bảng lương
                  </p>
                </div>

                <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
                    {userInitial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {currentFullName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Tài khoản: <strong className="font-mono text-slate-700 dark:text-slate-300">@{user?.username}</strong> • {roleDisplay}
                    </p>
                    <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50">
                      Mã NV: {employeeCode}
                    </span>
                  </div>
                </div>

                <form onSubmit={handleSaveFullName} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Họ và tên hiển thị <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={fullNameInput}
                      onChange={(e) => setFullNameInput(e.target.value)}
                      placeholder="Nhập họ và tên đầy đủ"
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-slate-50/60 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/60 text-xs">
                    <div>
                      <span className="text-slate-400">Phòng ban:</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {profile?.department || "Văn phòng trung tâm"}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-400">Chức vụ:</span>
                      <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                        {profile?.position || roleDisplay}
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={savingProfileName}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingProfileName ? <CircleNotch size={15} className="animate-spin" /> : <FloppyDisk size={15} weight="duotone" />}
                      <span>Lưu thông tin</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 3: SỐ ĐIỆN THOẠI                                     */}
            {/* ======================================================== */}
            {activeTab === "phone" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Số điện thoại liên lạc</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Số điện thoại dùng để nhận mã OTP xác thực và liên hệ nội bộ
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400">Số hiện tại trong hệ thống:</span>
                    <p className="text-sm font-bold font-mono text-slate-900 dark:text-white mt-0.5">
                      {phoneNumber || "Chưa cập nhật số điện thoại"}
                    </p>
                  </div>
                  {phoneNumber ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      Đã xác thực
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                      Chưa liên kết
                    </span>
                  )}
                </div>

                <form onSubmit={handleSavePhone} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Cập nhật số điện thoại mới <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="Ví dụ: 0332605465"
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                    <p className="text-[11px] text-slate-400">
                      Bao gồm 10 chữ số (bắt đầu bằng số 0 hoặc +84)
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div>
                      {phoneNumber && (
                        <button
                          type="button"
                          onClick={handleDeletePhone}
                          disabled={savingPhone}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <Trash size={14} weight="duotone" />
                          <span>Gỡ số điện thoại</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={savingPhone}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingPhone ? <CircleNotch size={15} className="animate-spin" /> : <FloppyDisk size={15} weight="duotone" />}
                      <span>Lưu số điện thoại</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 4: TÀI KHOẢN & BẢO MẬT (ĐỔI MẬT KHẨU, RESET 123456)   */}
            {/* ======================================================== */}
            {activeTab === "security" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tài khoản &amp; Bảo mật</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Đổi mật khẩu tài khoản và quản lý độ an toàn bảo mật
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-9 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Key size={18} weight="duotone" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Mật khẩu đăng nhập</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">•••••••• (Tối thiểu 6 ký tự)</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-800/60 text-[11px] font-semibold">
                    <ShieldCheck size={13} weight="bold" />
                    Được mã hóa an toàn
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-800/40 text-[11px] text-blue-700 dark:text-blue-300 flex items-start gap-2">
                  <Info size={15} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                  <span>
                    <strong>Lưu ý bảo mật:</strong> Không chia sẻ mật khẩu cho bất kỳ ai. Để bảo vệ tài khoản, bạn nên đặt mật khẩu có chữ hoa, chữ thường và chữ số. Nếu quên mật khẩu, vui lòng liên hệ <strong>Quản trị viên (Admin)</strong> để được cấp lại an toàn.
                  </span>
                </div>

                <form onSubmit={handleSavePassword} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Mật khẩu hiện tại <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showOldPassword ? "text" : "password"}
                        value={oldPassword}
                        onChange={(e) => setOldPassword(e.target.value)}
                        placeholder="Nhập mật khẩu đang dùng"
                        className="w-full h-10 pl-3.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword(!showOldPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                      >
                        {showOldPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Mật khẩu mới <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Nhập mật khẩu mới (tối thiểu 6 ký tự)"
                        className="w-full h-10 pl-3.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeSlash size={16} /> : <Eye size={16} />}
                      </button>
                    </div>
                    {newPassword && (
                      <div className="pt-1 space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400">Độ mạnh mật khẩu:</span>
                          <span
                            className={
                              newPassword.length < 6
                                ? "text-rose-500 font-bold"
                                : /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/.test(newPassword) && newPassword.length >= 8
                                ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                : "text-amber-500 font-bold"
                            }
                          >
                            {newPassword.length < 6
                              ? "Quá ngắn (Yếu)"
                              : /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/.test(newPassword) && newPassword.length >= 8
                              ? "Rất mạnh"
                              : "Trung bình"}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden flex">
                          <div
                            className={`h-full transition-all duration-300 ${
                              newPassword.length < 6
                                ? "w-1/3 bg-rose-500"
                                : /(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])/.test(newPassword) && newPassword.length >= 8
                                ? "w-full bg-emerald-500"
                                : "w-2/3 bg-amber-500"
                            }`}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingPassword ? <CircleNotch size={15} className="animate-spin" /> : <FloppyDisk size={15} weight="duotone" />}
                      <span>Đổi mật khẩu</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 5: TÀI KHOẢN NGÂN HÀNG (CHI TRẢ LƯƠNG & TẠM ỨNG)        */}
            {/* ======================================================== */}
            {!isSuperAdmin && activeTab === "bank" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tài khoản ngân hàng</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Thông tin tài khoản thụ hưởng để phòng kế toán chuyển khoản chi trả lương và tạm ứng EWA
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <Bank size={20} weight="duotone" />
                    </div>
                    <div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Tài khoản hiện tại:</span>
                      <p className="text-xs font-bold text-slate-900 dark:text-white mt-0.5 font-mono">
                        {bankAccountNumber
                          ? `${bankName} •••• ${bankAccountNumber.slice(-4)} (${bankAccountName})`
                          : "Chưa thiết lập tài khoản nhận lương"}
                      </p>
                    </div>
                  </div>
                  {bankAccountNumber ? (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                      Đã liên kết
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500">
                      Chưa liên kết
                    </span>
                  )}
                </div>

                <form onSubmit={handleSaveBank} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Ngân hàng thụ hưởng <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all cursor-pointer"
                    >
                      <option value="">-- Chọn ngân hàng thụ hưởng --</option>
                      {POPULAR_BANKS.map((b) => (
                        <option key={b.code} value={b.name}>
                          {b.name} - {b.fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Số tài khoản ngân hàng (STK) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={bankAccountNumber}
                      onChange={(e) => setBankAccountNumber(e.target.value.replace(/[^0-9a-zA-Z]/g, ""))}
                      placeholder="Ví dụ: 0011001234567"
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Họ tên chủ tài khoản (In hoa không dấu) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={bankAccountName}
                      onChange={(e) => setBankAccountName(toAsciiUpper(e.target.value))}
                      placeholder="Ví dụ: NGUYEN THANH TRUNG"
                      className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div>
                      {bankAccountNumber && (
                        <button
                          type="button"
                          onClick={handleDeleteBank}
                          disabled={savingBank}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-medium cursor-pointer transition-colors disabled:opacity-50"
                        >
                          <Trash size={14} weight="duotone" />
                          <span>Gỡ tài khoản</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={savingBank}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50"
                    >
                      {savingBank ? <CircleNotch size={15} className="animate-spin" /> : <FloppyDisk size={15} weight="duotone" />}
                      <span>Lưu thông tin</span>
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 6: THÔNG BÁO (EMAIL PHIẾU LƯƠNG, POPUP CHẤM CÔNG)     */}
            {/* ======================================================== */}
            {activeTab === "notifications" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cài đặt thông báo</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Quản lý các thông báo nhận qua email và hiển thị tại trình duyệt
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Email phiếu lương tự động</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Nhận bảng lương chi tiết qua email mỗi khi kỳ lương được chốt
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={emailNotifications}
                      onClick={handleToggleEmailNotification}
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

                  <div className="border-t border-slate-100 dark:border-slate-800" />

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Âm thanh chấm công thành công</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Phát âm báo ding-dong khi camera quét mã QR thành công
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={soundNotifications}
                      onClick={() => setSoundNotifications(!soundNotifications)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        soundNotifications ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          soundNotifications ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800" />

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">Popup nhắc nhở ca làm việc</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Hiển thị banner nhắc nhở chấm công vào đầu giờ và cuối giờ
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={popupAttendanceNotice}
                      onClick={() => setPopupAttendanceNotice(!popupAttendanceNotice)}
                      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        popupAttendanceNotice ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          popupAttendanceNotice ? "translate-x-4" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 7: GIAO DIỆN (SÁNG / TỐI)                              */}
            {/* ======================================================== */}
            {activeTab === "appearance" && (
              <div className="space-y-6 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Giao diện người dùng</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Tùy chỉnh chế độ hiển thị sáng hoặc tối phù hợp với mắt làm việc
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {/* Option Sáng */}
                  <div
                    onClick={() => handleThemeChange("light")}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-3 ${
                      themeMode === "light"
                        ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="h-20 rounded-xl bg-slate-100 border border-slate-200 p-2 flex flex-col gap-1.5 shadow-2xs">
                      <div className="h-3 w-1/3 bg-slate-300 rounded-sm" />
                      <div className="h-2 w-full bg-slate-200 rounded-xs" />
                      <div className="h-2 w-2/3 bg-slate-200 rounded-xs" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Giao diện Sáng</span>
                      <input
                        type="radio"
                        checked={themeMode === "light"}
                        onChange={() => handleThemeChange("light")}
                        className="w-4 h-4 text-blue-600"
                      />
                    </div>
                  </div>

                  {/* Option Tối */}
                  <div
                    onClick={() => handleThemeChange("dark")}
                    className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-3 ${
                      themeMode === "dark"
                        ? "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="h-20 rounded-xl bg-slate-900 border border-slate-800 p-2 flex flex-col gap-1.5 shadow-2xs">
                      <div className="h-3 w-1/3 bg-slate-700 rounded-sm" />
                      <div className="h-2 w-full bg-slate-800 rounded-xs" />
                      <div className="h-2 w-2/3 bg-slate-800 rounded-xs" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">Giao diện Tối</span>
                      <input
                        type="radio"
                        checked={themeMode === "dark"}
                        onChange={() => handleThemeChange("dark")}
                        className="w-4 h-4 text-blue-600"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>

      </div>

      {/* FLOATING TOAST NOTIFICATIONS */}
      <div className="fixed top-16 right-4 sm:right-6 z-[120] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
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
    </div>,
    document.body
  );
}
