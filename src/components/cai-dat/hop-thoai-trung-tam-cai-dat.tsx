"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Gear,
  Shield,
  User,
  Phone,
  Bank,
  Key,
  LockKey,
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
  IdentificationCard,
  MapPin,
  DeviceMobile,
  Desktop,
  Database,
  CloudCheck,
  CaretLeft,
  CaretRight,
  Info,
  Clock,
  EnvelopeSimple,
  FileText,
  TrendUp,
  Users,
  Sliders,
  Sun,
  Moon,
  UserCheck,
  SignOut,
  UserFocus,
  Camera,
} from "@phosphor-icons/react";
import HopThoaiDangKyFaceId from "@/components/ca-nhan/hop-thoai-dang-ky-faceid";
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
  const { user, isSuperAdmin: authIsSuperAdmin, isAdmin, signOut } = useAuth();
  const [mounted, setMounted] = useState(false);
  const isSuperAdmin = Boolean(authIsSuperAdmin || user?.role === "SUPER_ADMIN" || user?.role === "admin" || user?.role === "ADMIN");
  const [activeTab, setActiveTab] = useState<SettingsTabId>(
    isSuperAdmin && initialTab === "bank"
      ? "general"
      : initialTab === "phone"
      ? "profile"
      : initialTab
  );

  // Quản lý chế độ xem trên điện thoại di động: 'menu' (danh sách dọc) hoặc 'detail' (trang của mục được chọn)
  const [mobileView, setMobileView] = useState<"menu" | "detail">(
    initialTab && initialTab !== "general" ? "detail" : "menu"
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isSuperAdmin && activeTab === "bank") {
      setActiveTab("general");
    } else if (activeTab === "phone") {
      setActiveTab("profile");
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

  // Form states - Thông tin nhân sự mở rộng (Email, Ngày sinh, CCCD, Nơi ở)
  const [emailInput, setEmailInput] = useState("");
  const [birthDateInput, setBirthDateInput] = useState("");
  const [idCardInput, setIdCardInput] = useState("");
  const [addressInput, setAddressInput] = useState("");

  // Form states - Mật khẩu & Bảo mật
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [resettingFace, setResettingFace] = useState(false);
  const [isFaceEnrollOpen, setIsFaceEnrollOpen] = useState(false);

  // Form states - Ngân hàng
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountName, setBankAccountName] = useState("");
  const [savingBank, setSavingBank] = useState(false);

  // Form states - Cài đặt chung & Tùy chọn (LocalStorage persisted)
  const [language, setLanguage] = useState("vi");
  const [dateFormat, setDateFormat] = useState("DD/MM/YYYY");
  const [rememberLogin, setRememberLogin] = useState(true);
  const [autoLockSession, setAutoLockSession] = useState(true);
  const [attendanceReminder, setAttendanceReminder] = useState(true);
  const [clearingCache, setClearingCache] = useState(false);

  // Form states - Giao diện & Mật độ dữ liệu
  const [themeMode, setThemeMode] = useState<"light" | "dark" | "system">("light");
  const [compactDensity, setCompactDensity] = useState(false);
  const [monoNumbers, setMonoNumbers] = useState(true);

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

      const savedAutoLock = localStorage.getItem("setting_auto_lock_session");
      if (savedAutoLock !== null) setAutoLockSession(savedAutoLock === "true");

      const savedReminder = localStorage.getItem("setting_attendance_reminder");
      if (savedReminder !== null) setAttendanceReminder(savedReminder === "true");

      const savedCompact = localStorage.getItem("setting_compact_density");
      if (savedCompact !== null) setCompactDensity(savedCompact === "true");

      const savedMono = localStorage.getItem("setting_mono_numbers");
      if (savedMono !== null) setMonoNumbers(savedMono === "true");

      const savedTheme = localStorage.getItem("theme");
      if (savedTheme === "dark" || savedTheme === "light" || savedTheme === "system") {
        setThemeMode(savedTheme);
      }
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

  const handleToggleAutoLockSession = () => {
    const nextVal = !autoLockSession;
    setAutoLockSession(nextVal);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_auto_lock_session", String(nextVal));
    }
    addToast(
      "info",
      "Khóa màn hình tự động",
      nextVal
        ? "Đã bật tự động khóa màn hình làm việc sau 15 phút không thao tác."
        : "Đã tắt tự động khóa màn hình."
    );
  };

  const handleToggleAttendanceReminder = () => {
    const nextVal = !attendanceReminder;
    setAttendanceReminder(nextVal);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_attendance_reminder", String(nextVal));
    }
    addToast(
      "info",
      "Nhắc nhở chấm công",
      nextVal
        ? "Đã bật nhắc nhở chấm công trước ca làm 10 phút."
        : "Đã tắt nhắc nhở chấm công."
    );
  };

  const handleToggleAdminAttendanceLateNotice = () => {
    const nextVal = !adminAttendanceLateNotice;
    setAdminAttendanceLateNotice(nextVal);
    if (typeof window !== "undefined") {
      localStorage.setItem("setting_admin_late_notice", String(nextVal));
    }
    addToast(
      "info",
      "Cảnh báo chấm công",
      nextVal
        ? "Đã bật cảnh báo nhân viên quên quét thẻ hoặc đi muộn."
        : "Đã tắt cảnh báo chấm công."
    );
  };

  // Làm mới bộ nhớ đệm (Cache) cho Super Admin
  const handleClearCache = () => {
    setClearingCache(true);
    setTimeout(() => {
      try {
        if (typeof window !== "undefined") {
          const token = localStorage.getItem("auth_token");
          sessionStorage.clear();
          if (token) localStorage.setItem("auth_token", token);
        }
      } catch {
        // ignore
      }
      setClearingCache(false);
      addToast(
        "success",
        "Bộ nhớ đệm",
        "Đã làm mới bộ nhớ đệm và đồng bộ trạng thái hệ thống thành công."
      );
    }, 600);
  };

  // Form states - Thông báo quản trị viên (Super Admin)
  const [adminPayrollNotice, setAdminPayrollNotice] = useState(true);
  const [adminAttendanceLateNotice, setAdminAttendanceLateNotice] = useState(true);
  const [adminEwaRiskNotice, setAdminEwaRiskNotice] = useState(true);
  const [adminDependentAuditNotice, setAdminDependentAuditNotice] = useState(true);

  // Form states - Thông báo nhân viên
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [soundNotifications, setSoundNotifications] = useState(true);
  const [popupAttendanceNotice, setPopupAttendanceNotice] = useState(true);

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
      setActiveTab(initialTab === "phone" ? "profile" : initialTab);
      if (initialTab !== "general") {
        setMobileView("detail");
      }
    }
  }, [initialTab]);

  // Load profile from API
  const loadedProfileUserRef = useRef<string | null>(null);
  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    try {
      setFetchingProfile(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        headers: { "Cache-Control": "no-cache" },
        signal,
      });
      const data = await res.json();

      if (res.ok && data.success && data.profile) {
        const p = data.profile as UserProfile;
        setProfile(p);
        const pName = p.full_name || user?.full_name || "";
        setFullNameInput(pName);
        setBankName(p.bankName || p.bank_name || "");
        setBankAccountNumber(
          p.bankAccountNumber ||
            ((p as unknown as Record<string, unknown>).bank_account_number as string) ||
            ""
        );
        const officialName = toAsciiUpper(pName || user?.username || "");
        setBankAccountName(
          p.bankAccountName ||
            ((p as unknown as Record<string, unknown>).bank_account_name as string) ||
            officialName
        );
        const pPhone =
          p.phoneNumber ||
          ((p as unknown as Record<string, unknown>).phone_number as string) ||
          user?.phone ||
          "";
        setPhoneNumber(pPhone);
        setPhoneInput(pPhone);
        const pEmail = p.email || user?.email || "";
        setEmailInput(pEmail);
        const pDob = p.birthDate || p.birth_date || "";
        setBirthDateInput(pDob ? String(pDob).slice(0, 10) : "");
        const pIdCard = p.idCard || p.id_card || "";
        setIdCardInput(pIdCard);
        const pAddress = p.address || "";
        setAddressInput(pAddress);
        setEmailNotifications(
          p.emailNotifications !== undefined ? p.emailNotifications : true
        );
      } else if (user) {
        setPhoneNumber(user.phone || "");
        setPhoneInput(user.phone || "");
        setFullNameInput(user.full_name || "");
        setEmailInput(user.email || "");
        setBirthDateInput("");
        setIdCardInput("");
        setAddressInput("");
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("[SettingsCenterModal] Lỗi load profile:", err);
    } finally {
      setFetchingProfile(false);
    }
  }, [user]);

  // Listen to OS system color scheme changes
  useEffect(() => {
    if (typeof window === "undefined") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => {
      const saved = localStorage.getItem("theme");
      if (saved === "system" || !saved) {
        if (e.matches) {
          document.documentElement.classList.add("dark");
          document.documentElement.style.colorScheme = "dark";
        } else {
          document.documentElement.classList.remove("dark");
          document.documentElement.style.colorScheme = "light";
        }
      }
    };
    media.addEventListener("change", handler);
    return () => media.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const currentKey = user?.id || user?.username || "anon";
    if (loadedProfileUserRef.current !== currentKey) {
      loadedProfileUserRef.current = currentKey;
      void loadProfile();
    }
    // Detect current theme
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("theme");
      if (savedTheme === "system") {
        setThemeMode("system");
      } else if (savedTheme === "dark" || document.documentElement.classList.contains("dark")) {
        setThemeMode("dark");
      } else {
        setThemeMode("light");
      }
    }
  }, [isOpen, user?.id, user?.username, loadProfile]);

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

  // Save Profile (Hợp nhất Họ tên + SĐT + Email + Ngày sinh + Nơi ở + CCCD trong 1 lần lưu duy nhất)
  const handleSaveProfile = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!fullNameInput.trim()) {
      addToast("error", "Thiếu họ tên", "Vui lòng nhập họ và tên của bạn.");
      return;
    }

    const cleanPhone = phoneInput.trim().replace(/\s+/g, "");
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84)[3|5|7|8|9][0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        addToast("error", "Số điện thoại không hợp lệ", "Số điện thoại phải gồm 10 chữ số hợp lệ tại Việt Nam.");
        return;
      }
    }

    const cleanEmail = emailInput.trim();
    if (cleanEmail) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(cleanEmail)) {
        addToast("error", "Email không hợp lệ", "Vui lòng nhập địa chỉ email đúng định dạng.");
        return;
      }
    }

    const cleanIdCard = idCardInput.trim().replace(/\s+/g, "");
    if (cleanIdCard && !/^[0-9]{9,12}$/.test(cleanIdCard)) {
      addToast("error", "Số CCCD không hợp lệ", "Số CCCD/CMND phải gồm 9 đến 12 chữ số hợp lệ.");
      return;
    }

    try {
      setSavingProfileName(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullNameInput.trim(),
          phoneNumber: cleanPhone,
          email: cleanEmail,
          birthDate: birthDateInput || null,
          birth_date: birthDateInput || null,
          idCard: cleanIdCard || null,
          id_card: cleanIdCard || null,
          address: addressInput.trim() || null,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thành công!", "Đã cập nhật thông tin hồ sơ thành công.");
        setPhoneNumber(cleanPhone);
        if (data.profile) {
          const p = data.profile as UserProfile;
          setProfile(p);
          if (p.email) setEmailInput(p.email);
          const pDob = p.birthDate || p.birth_date || "";
          if (pDob) setBirthDateInput(String(pDob).slice(0, 10));
          const pId = p.idCard || p.id_card || "";
          if (pId) setIdCardInput(pId);
          const pAddr = p.address || "";
          if (pAddr) setAddressInput(pAddr);
        }
      } else {
        addToast("error", "Lỗi cập nhật", data.message || "Không thể cập nhật hồ sơ.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu cập nhật hồ sơ.");
    } finally {
      setSavingProfileName(false);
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

  // Reset FaceID
  const handleResetFaceId = async () => {
    if (!confirm("Bạn có chắc chắn muốn đặt lại mẫu khuôn mặt FaceID?")) return;
    try {
      setResettingFace(true);
      const res = await fetch("/api/cham-cong/dang-ky-khuon-mat", { method: "DELETE" });
      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Đã đặt lại FaceID", data.message || "Đã hủy dữ liệu FaceID thành công.");
        setProfile((prev) => (prev ? { ...prev, face_data: null, face_enrolled_at: null } : null));
      } else {
        addToast("error", "Lỗi", data.error || "Không thể đặt lại FaceID.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi yêu cầu đặt lại FaceID.");
    } finally {
      setResettingFace(false);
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
    const officialName = toAsciiUpper(profile?.full_name || user?.full_name || user?.username || bankAccountName || "NGUYEN THANH TRUNG");
    if (!officialName) {
      addToast("error", "Thiếu tên chủ thẻ", "Vui lòng cập nhật họ và tên trước khi liên kết ngân hàng.");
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
          bankAccountName: officialName,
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
    if (!confirm("Cảnh báo: Nếu gỡ tài khoản ngân hàng liên kết, bạn sẽ không thể nhận chuyển khoản chi trả lương và tạm khóa tính năng Tạm ứng lương (EWA). Bạn có chắc chắn muốn tiếp tục?")) return;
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
      } else {
        setEmailNotifications(!nextVal);
        const errJson = await res.json().catch(() => ({}));
        addToast("error", "Lỗi", errJson?.message || "Không thể cập nhật tùy chọn thông báo.");
      }
    } catch {
      setEmailNotifications(!nextVal);
      addToast("error", "Lỗi", "Không thể cập nhật tùy chọn thông báo.");
    }
  };

  // Switch Theme
  const handleThemeChange = (mode: "light" | "dark" | "system") => {
    setThemeMode(mode);
    if (typeof window !== "undefined") {
      if (mode === "dark") {
        document.documentElement.classList.add("dark");
        document.documentElement.style.colorScheme = "dark";
        localStorage.setItem("theme", "dark");
      } else if (mode === "light") {
        document.documentElement.classList.remove("dark");
        document.documentElement.style.colorScheme = "light";
        localStorage.setItem("theme", "light");
      } else {
        localStorage.setItem("theme", "system");
        const isSystemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        if (isSystemDark) {
          document.documentElement.classList.add("dark");
          document.documentElement.style.colorScheme = "dark";
        } else {
          document.documentElement.classList.remove("dark");
          document.documentElement.style.colorScheme = "light";
        }
      }
      window.dispatchEvent(new Event("themechange"));
      addToast(
        "info",
        "Giao diện",
        mode === "dark"
          ? "Đã chuyển sang chế độ Tối (Dark mode)."
          : mode === "light"
          ? "Đã chuyển sang chế độ Sáng (Light mode)."
          : "Đã thiết lập tự động theo hệ điều hành (System Sync)."
      );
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

  const navTabs: {
    id: SettingsTabId;
    label: string;
    shortLabel: string;
    description: string;
    icon: React.ReactNode;
    iconColorClass: string;
    iconBgClass: string;
  }[] = [
    {
      id: "general",
      label: "Cài đặt chung",
      shortLabel: "Chung",
      description: "Ngôn ngữ hiển thị, thiết bị & dữ liệu máy",
      icon: <Gear size={18} weight={activeTab === "general" ? "fill" : "regular"} />,
      iconColorClass: "text-blue-600 dark:text-blue-400",
      iconBgClass: "bg-slate-100 dark:bg-slate-800 text-blue-600 dark:text-blue-400 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "profile",
      label: "Thông tin cá nhân",
      shortLabel: "Hồ sơ",
      description: "Họ tên, mã nhân sự, phòng ban & chức vụ",
      icon: <User size={18} weight={activeTab === "profile" ? "fill" : "regular"} />,
      iconColorClass: "text-purple-600 dark:text-purple-400",
      iconBgClass: "bg-slate-100 dark:bg-slate-800 text-purple-600 dark:text-purple-400 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "security",
      label: "Tài khoản & bảo mật",
      shortLabel: "Bảo mật",
      description: "Đổi mật khẩu, mã OTP và bảo mật đăng nhập",
      icon: <LockKey size={18} weight={activeTab === "security" ? "fill" : "regular"} />,
      iconColorClass: "text-sky-600 dark:text-sky-400",
      iconBgClass: "bg-slate-100 dark:bg-slate-800 text-sky-600 dark:text-sky-400 border border-slate-200/80 dark:border-slate-700/80",
    },
    // Quản trị viên (Super Admin) không phải đối tượng nhận lương nhân viên -> ẩn mục Tài khoản ngân hàng
    ...(!isSuperAdmin
      ? [
          {
            id: "bank" as SettingsTabId,
            label: "Tài khoản ngân hàng",
            shortLabel: "Ngân hàng",
            description: "Số tài khoản nhận tiền lương & hoàn thuế",
            icon: <Bank size={18} weight={activeTab === "bank" ? "fill" : "regular"} />,
            iconColorClass: "text-emerald-600 dark:text-emerald-400",
            iconBgClass: "bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 border border-slate-200/80 dark:border-slate-700/80",
          },
        ]
      : []),
    {
      id: "notifications",
      label: "Cài đặt thông báo",
      shortLabel: "Thông báo",
      description: "Nhắc nhở chấm công, email và chuông âm thanh",
      icon: <Bell size={18} weight={activeTab === "notifications" ? "fill" : "regular"} />,
      iconColorClass: "text-amber-600 dark:text-amber-400",
      iconBgClass: "bg-slate-100 dark:bg-slate-800 text-amber-600 dark:text-amber-400 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "appearance",
      label: "Giao diện & hiển thị",
      shortLabel: "Giao diện",
      description: "Chế độ Sáng / Tối, mật độ bảng tính và font số",
      icon: <Sun size={18} weight={activeTab === "appearance" ? "fill" : "regular"} />,
      iconColorClass: "text-slate-600 dark:text-slate-400",
      iconBgClass: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200/80 dark:border-slate-700/80",
    },
  ];

  const personalTabs = [
    navTabs.find((t) => t.id === "profile"),
    navTabs.find((t) => t.id === "bank"),
    navTabs.find((t) => t.id === "security"),
  ].filter(Boolean) as typeof navTabs;
  const systemTabs = navTabs.filter((t) => ["notifications", "appearance", "general"].includes(t.id));

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-0 sm:p-5 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      {/* KHUNG MODAL CHÍNH ZALO STYLE Ở GIỮA */}
      <div className="relative w-full max-w-4xl h-full sm:h-[620px] max-h-screen sm:max-h-[92vh] bg-white dark:bg-slate-900 rounded-none sm:rounded-3xl shadow-2xl border-0 sm:border border-slate-200/90 dark:border-slate-800 flex flex-col overflow-hidden text-slate-800 dark:text-slate-100">
        
        {/* HEADER MODAL */}
        <div className="h-12 sm:h-14 px-3.5 sm:px-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-2">
            {/* Nút Quay lại trên Mobile khi đang ở trang chi tiết */}
            {mobileView === "detail" && (
              <button
                type="button"
                onClick={() => setMobileView("menu")}
                className="sm:hidden -ml-1 py-1 px-1.5 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 text-xs font-bold transition-colors cursor-pointer active:scale-95"
              >
                <CaretLeft size={18} weight="bold" className="text-blue-600 dark:text-blue-400" />
                <span className="text-blue-600 dark:text-blue-400">Danh mục</span>
              </button>
            )}
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span className={mobileView === "detail" ? "hidden sm:inline" : ""}>Cài đặt</span>
              {mobileView === "detail" && (
                <span className="sm:hidden text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 truncate max-w-[200px]">
                  • {navTabs.find((t) => t.id === activeTab)?.label}
                </span>
              )}
            </h2>
            {fetchingProfile && (
              <CircleNotch size={14} className={`animate-spin ${isSuperAdmin ? "text-purple-600" : "text-blue-600"}`} />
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

        {/* BODY MODAL: 2 CỘT MASTER-DETAIL TRÊN DESKTOP, DRILL-DOWN MENU DỌC TRÊN MOBILE */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          
          {/* CỘT TRÁI (DESKTOP ONLY): SIDEBAR DANH MỤC DỌC */}
          <div className="hidden sm:flex sm:flex-col justify-between w-56 md:w-64 border-r border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3 shrink-0 select-none overflow-y-auto">
            <div className="flex flex-col gap-1 w-full">
              {navTabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] transition-all text-left cursor-pointer whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold border border-slate-200/90 dark:border-slate-700 shadow-2xs"
                        : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200 font-medium"
                    }`}
                  >
                    <span className={`shrink-0 ${
                      isActive
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}>
                      {tab.icon}
                    </span>
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* CHÂN SIDEBAR DESKTOP */}
            <div className="mt-4 pt-3 border-t border-slate-200/60 dark:border-slate-800 px-2 py-1.5 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 truncate">
                  {roleDisplay}
                </span>
              </div>
              <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                v1.0.0
              </span>
            </div>
          </div>

          {/* MÀN HÌNH MENU DỌC (MOBILE ONLY): KHI MOBILE_VIEW === 'MENU' */}
          {mobileView === "menu" && (
            <div className="sm:hidden flex-1 bg-slate-50/50 dark:bg-slate-900/50 p-3.5 sm:p-4 overflow-y-auto overscroll-contain space-y-4">
              {/* Thẻ hiển thị thông tin nhân viên (Thông tin định danh cố định) */}
              <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 flex items-center gap-3 shadow-2xs select-none">
                <div className={`w-12 h-12 rounded-2xl text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0 ${
                  isSuperAdmin
                    ? "bg-gradient-to-tr from-purple-700 via-purple-600 to-indigo-500"
                    : "bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400"
                }`}>
                  {userInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {currentFullName}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{roleDisplay}</span>
                    {" • "}
                    <span>{profile?.department || "Phòng Kỹ Thuật"}</span>
                  </p>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/50 font-mono">
                    Mã NV: {employeeCode}
                  </span>
                </div>
              </div>

              {/* NHÓM 1: TÀI KHOẢN & QUYỀN LỢI (Hồ sơ -> Ngân hàng -> Bảo mật) */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                  Tài khoản & Quyền lợi
                </span>
                <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700/60 shadow-2xs">
                  {personalTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobileView("detail");
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 active:bg-slate-100 dark:active:bg-slate-700 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tab.iconBgClass}`}>
                          {tab.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 block truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {tab.label}
                          </span>
                          <span className="text-[11.5px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate leading-snug font-normal">
                            {tab.description}
                          </span>
                        </div>
                      </div>
                      <CaretRight size={16} weight="bold" className="text-slate-400 group-hover:text-blue-500 shrink-0 ml-2 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>

              {/* NHÓM 2: HỆ THỐNG & TIỆN ÍCH ỨNG DỤNG */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                  Hệ thống & Ứng dụng
                </span>
                <div className="rounded-2xl bg-white dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 overflow-hidden divide-y divide-slate-100 dark:divide-slate-700/60 shadow-2xs">
                  {systemTabs.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(tab.id);
                        setMobileView("detail");
                      }}
                      className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-700/50 active:bg-slate-100 dark:active:bg-slate-700 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${tab.iconBgClass}`}>
                          {tab.icon}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 block truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                            {tab.label}
                          </span>
                          <span className="text-[11.5px] text-slate-500 dark:text-slate-400 block mt-0.5 truncate leading-snug font-normal">
                            {tab.description}
                          </span>
                        </div>
                      </div>
                      <CaretRight size={16} weight="bold" className="text-slate-400 group-hover:text-blue-500 shrink-0 ml-2 transition-colors" />
                    </button>
                  ))}
                </div>
              </div>

              {/* CHÂN TRANG: NÚT ĐĂNG XUẤT AN TOÀN & TRẠNG THÁI HỆ THỐNG */}
              <div className="pt-2 pb-8 flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm("Bạn có chắc chắn muốn đăng xuất khỏi tài khoản làm việc này?")) {
                      signOut();
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-50/80 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/40 border border-rose-200/90 dark:border-rose-900 text-rose-700 dark:text-rose-300 font-bold text-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.99]"
                >
                  <SignOut size={16} weight="bold" className="text-rose-600 dark:text-rose-400" />
                  <span>Đăng xuất tài khoản</span>
                </button>

                <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 font-medium pt-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                  <span className="font-semibold text-slate-600 dark:text-slate-300">VietTaxHelper Live ERP</span>
                  <span>•</span>
                  <span>v1.0.0</span>
                </div>
              </div>
            </div>
          )}

          {/* CỘT PHẢI: KHUNG CHI TIẾT TỪNG MỤC CÀI ĐẶT (TRANG CON TRÊN MOBILE KHI ACTIVE) */}
          <div className={`flex-1 bg-white dark:bg-slate-900 p-3 pb-8 sm:py-3.5 sm:px-6 overflow-y-auto overscroll-contain ${
            mobileView === "detail" ? "block" : "hidden sm:block"
          }`}>
            
            {/* ======================================================== */}
            {/* TAB 1: CÀI ĐẶT CHUNG (NGÔN NGỮ, THIẾT BỊ, HỆ THỐNG)       */}
            {/* ======================================================== */}
            {activeTab === "general" && (
              <div className="space-y-2.5 max-w-xl animate-in fade-in duration-150">
                
                {/* NHÓM 1: NGÔN NGỮ & ĐỊNH DẠNG */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Globe size={16} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ngôn ngữ &amp; Định dạng
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Tùy chỉnh ngôn ngữ hiển thị và cấu hình hiển thị thời gian trong hệ thống
                  </p>
                  
                  <div className="py-2.5 px-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2.5">
                    {/* Ngôn ngữ hiển thị */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Ngôn ngữ hiển thị
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Ngôn ngữ sử dụng trong giao diện bảng công và thông báo
                        </span>
                      </div>
                      <select
                        value={language}
                        onChange={(e) => handleLanguageChange(e.target.value)}
                        className={`px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 shrink-0 ${
                          isSuperAdmin ? "focus:ring-purple-500/20" : "focus:ring-blue-500/20"
                        }`}
                      >
                        <option value="vi">Tiếng Việt</option>
                        <option value="en">English (US)</option>
                      </select>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800" />

                    {/* Định dạng ngày tháng - Căn lề trái thẳng hàng 100% */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Định dạng ngày tháng
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Chuẩn hiển thị ngày công và lịch làm việc
                        </span>
                      </div>
                      <select
                        value={dateFormat}
                        onChange={(e) => handleDateFormatChange(e.target.value)}
                        className={`px-2 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:ring-2 shrink-0 min-w-[130px] sm:min-w-0 ${
                          isSuperAdmin ? "focus:ring-purple-500/20" : "focus:ring-blue-500/20"
                        }`}
                      >
                        <option value="DD/MM/YYYY">DD/MM/YYYY (VN)</option>
                        <option value="YYYY-MM-DD">YYYY-MM-DD (Quốc tế)</option>
                        <option value="MM/DD/YYYY">MM/DD/YYYY (Mỹ)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* NHÓM 2: THIẾT BỊ & PHIÊN LÀM VIỆC */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <DeviceMobile size={16} className={`sm:hidden ${isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"}`} />
                    <Desktop size={16} className={`hidden sm:inline ${isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"}`} />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Thiết bị &amp; Phiên làm việc
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Bảo mật phiên đăng nhập và an toàn tài khoản trên thiết bị này
                  </p>
                  
                  <div className="py-2.5 px-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2.5">
                    {/* Ghi nhớ tài khoản */}
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                          Ghi nhớ tài khoản đăng nhập trên thiết bị này
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                          Duy trì đăng nhập tự động an toàn trong 30 ngày
                        </span>
                      </div>
                      <div className="flex items-center justify-center p-1 shrink-0">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={rememberLogin}
                          onClick={handleToggleRememberLogin}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            rememberLogin
                              ? "bg-blue-600"
                              : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              rememberLogin ? "translate-x-5" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800" />

                    {/* Tự động khóa màn hình (Super Admin) HOẶC Nhắc nhở chấm công (Nhân viên) */}
                    {isSuperAdmin ? (
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                            Tự động khóa phiên làm việc sau 15 phút không thao tác
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            Bảo vệ dữ liệu lương, thuế và ngăn ngừa truy cập trái phép khi rời máy
                          </span>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoLockSession}
                          onClick={handleToggleAutoLockSession}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            autoLockSession ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              autoLockSession ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                            Nhắc nhở chấm công trước ca làm 10 phút
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                            Gửi thông báo nhắc quét mã QR vào ca khi chuẩn bị đến giờ
                          </span>
                        </div>
                        <div className="flex items-center justify-center p-1 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={attendanceReminder}
                            onClick={handleToggleAttendanceReminder}
                            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                              attendanceReminder ? "bg-blue-600" : "bg-slate-200 dark:bg-slate-700"
                            }`}
                          >
                            <span
                              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                                attendanceReminder ? "translate-x-5" : "translate-x-0"
                              }`}
                            />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* NHÓM 3: DỮ LIỆU & HỆ THỐNG */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <CloudCheck size={16} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} weight="duotone" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Dữ liệu &amp; Hệ thống
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Thông tin phiên bản ứng dụng và công cụ bảo trì máy chủ
                  </p>

                  <div className="py-2.5 px-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2.5">
                    {/* Hàng 1: Phiên bản & Trạng thái Hệ thống */}
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block">
                          {isSuperAdmin
                            ? "Phiên bản Doanh nghiệp (Enterprise Admin v1.0.0)"
                            : `Phiên bản Doanh nghiệp v1.0.0 (${roleDisplay})`}
                        </span>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          <span>
                            {isSuperAdmin
                              ? "Supabase PostgreSQL Realtime • Độ trễ ~25ms"
                              : "Đang kết nối thời gian thực (Live ERP)"}
                          </span>
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border shrink-0 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800">
                        Hoạt động tốt
                      </span>
                    </div>

                    {!isSuperAdmin && (
                      <>
                        <div className="border-t border-slate-100 dark:border-slate-800" />
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                              Lưu trữ ngoại tuyến (Khi mất mạng)
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                              Đồng bộ phiếu lương, lịch chấm công và sẵn sàng quét mã QR khi không có mạng
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearCache}
                            disabled={clearingCache}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0 shadow-2xs active:scale-[0.98]"
                          >
                            <ArrowsClockwise size={13} className={clearingCache ? "animate-spin" : ""} />
                            <span>Đồng bộ ngay</span>
                          </button>
                        </div>
                      </>
                    )}

                    {isSuperAdmin && (
                      <>
                        <div className="border-t border-slate-100 dark:border-slate-800" />

                        {/* Hàng 2: Bảo trì & Làm mới Cache */}
                        <div className="flex items-center justify-between gap-4">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">
                              Bộ nhớ đệm giao diện (Cache)
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                              Làm mới dữ liệu nhân sự, bảng lương và đồng bộ cấu hình mới nhất
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleClearCache}
                            disabled={clearingCache}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-all cursor-pointer disabled:opacity-50 shrink-0 shadow-2xs active:scale-[0.98]"
                          >
                            <ArrowsClockwise size={13} className={clearingCache ? "animate-spin" : ""} />
                            <span>Làm mới cache</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* FOOTER MOBILE: NÚT ĐÓNG TIỆN ÍCH & THÔNG TIN HỆ THỐNG */}
                <div className="sm:hidden pt-4 pb-8 flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs active:scale-[0.99]"
                  >
                    <X size={14} weight="bold" />
                    <span>Đóng cửa sổ Cài đặt</span>
                  </button>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                    <span>VietTaxHelper v1.0.0</span>
                    <span>•</span>
                    <span>{employeeCode}</span>
                  </div>
                </div>

              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 2: THÔNG TIN CÁ NHÂN                                  */}
            {/* ======================================================== */}
            {activeTab === "profile" && (
              <div className="space-y-3 max-w-xl animate-in fade-in duration-150">
                {/* TIÊU ĐỀ TAB */}
                <div className="hidden sm:block">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Thông tin cá nhân</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isSuperAdmin
                      ? "Thông tin định danh và liên hệ quản trị dùng cho nhật ký hệ thống (Audit Logs) và nhận thông báo khẩn"
                      : "Họ tên và định danh của bạn hiển thị trên toàn bộ phiếu chấm công và bảng lương"}
                  </p>
                </div>

                {/* THẺ HỒ SƠ ĐỊNH DANH TỔNG HỢP (UNIFIED IDENTITY CARD) */}
                <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-11 h-11 rounded-xl text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0 ${
                      isSuperAdmin
                        ? "bg-gradient-to-tr from-purple-700 via-purple-600 to-indigo-500"
                        : "bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400"
                    }`}>
                      {userInitial}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {currentFullName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{roleDisplay}</span>{" • "}<span>{profile?.department || "Phòng Kỹ Thuật"}</span>
                      </p>
                      <span className={`inline-block mt-0.5 px-2 py-0.2 rounded-md text-[10px] font-bold border ${
                        isSuperAdmin
                          ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800/50"
                          : "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800/50"
                      }`}>
                        Mã NV: {employeeCode}
                      </span>
                    </div>
                  </div>

                  {/* KHỐI PHÒNG BAN & CHỨC VỤ READ-ONLY TÍCH HỢP */}
                  <div className="text-right shrink-0 hidden sm:block border-l border-slate-200/80 dark:border-slate-700/60 pl-3.5 space-y-0.5">
                    <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">Phòng ban:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[190px]">
                        {isSuperAdmin
                          ? (profile?.department || "Ban Quản trị Hệ thống / HĐQT")
                          : (profile?.department || "Văn phòng trung tâm")}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium">Chức vụ:</span>
                      <span className={`font-bold truncate max-w-[190px] ${
                        isSuperAdmin ? "text-purple-700 dark:text-purple-300" : "text-blue-600 dark:text-blue-400"
                      }`}>
                        {isSuperAdmin
                          ? (profile?.position || "Quản trị viên Toàn quyền (Root)")
                          : (profile?.position || roleDisplay)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* FORM NHẬP LIỆU 2 CỘT CÂN XỨNG VỚI 1 NÚT LƯU DUY NHẤT */}
                <form onSubmit={handleSaveProfile} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* CỘT 1: HỌ VÀ TÊN HIỂN THỊ */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <User size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                        <span>Họ và tên hiển thị</span> <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={fullNameInput}
                        onChange={(e) => setFullNameInput(e.target.value)}
                        placeholder="Nhập họ và tên đầy đủ"
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        {isSuperAdmin
                          ? "Tên hiển thị chính thức của bạn trên hệ thống"
                          : "Lưu ý: Phải trùng khớp 100% CCCD/HĐLĐ để quyết toán thuế TNCN"}
                      </p>
                    </div>

                    {/* CỘT 2: SỐ ĐIỆN THOẠI DI ĐỘNG LIÊN LẠC */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                          <DeviceMobile size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                          <span>Số điện thoại di động</span>
                        </label>
                        <div className="flex items-center gap-2">
                          {phoneNumber ? (
                            <>
                              <span className="px-2 py-0.2 rounded-full text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                Đã xác thực
                              </span>
                              <button
                                type="button"
                                onClick={handleDeletePhone}
                                disabled={savingPhone || savingProfileName}
                                className="text-[10.5px] font-semibold text-rose-500 hover:text-rose-600 dark:text-rose-400 hover:underline cursor-pointer disabled:opacity-50"
                              >
                                Gỡ số
                              </button>
                            </>
                          ) : (
                            <span className="px-2 py-0.2 rounded-full text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                              Chưa liên kết
                            </span>
                          )}
                        </div>
                      </div>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="Ví dụ: 0332605465"
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        10 chữ số (bắt đầu bằng 0 hoặc +84) nhận OTP/khẩn cấp
                      </p>
                    </div>

                    {/* CỘT 3: SỐ CCCD / CMND */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <IdentificationCard size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                        <span>Số CCCD / CMND</span>
                      </label>
                      <input
                        type="text"
                        value={idCardInput}
                        onChange={(e) => setIdCardInput(e.target.value.replace(/[^0-9]/g, "").slice(0, 12))}
                        placeholder="12 chữ số trên CCCD gắn chip"
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        Dùng đối soát hồ sơ thuế TNCN và đóng bảo hiểm
                      </p>
                    </div>

                    {/* CỘT 4: NGÀY SINH */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <CalendarBlank size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                        <span>Ngày sinh</span>
                      </label>
                      <input
                        type="date"
                        value={birthDateInput}
                        onChange={(e) => setBirthDateInput(e.target.value)}
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        Ngày / tháng / năm sinh theo giấy tờ tùy thân
                      </p>
                    </div>

                    {/* CỘT 5: EMAIL LIÊN LẠC & NHẬN PHIẾU LƯƠNG */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <EnvelopeSimple size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                        <span>Email nhận phiếu lương & thông báo</span>
                      </label>
                      <input
                        type="email"
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="Ví dụ: nv004@company.local"
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        Email nhận phiếu lương hàng tháng và thông báo nội bộ
                      </p>
                    </div>

                    {/* CỘT 6: NƠI Ở / ĐỊA CHỈ HIỆN TẠI */}
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <MapPin size={14} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} />
                        <span>Nơi ở / Địa chỉ hiện tại</span>
                      </label>
                      <input
                        type="text"
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP"
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <p className="text-[11px] text-slate-400">
                        Địa chỉ thường trú hoặc tạm trú hiện tại
                      </p>
                    </div>
                  </div>

                  {/* NÚT LƯU HỒ SƠ CHÍNH THỨC (PRIMARY CTA) */}
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="submit"
                      disabled={savingProfileName || savingPhone}
                      className={`w-full py-2.5 px-4 rounded-xl text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 ${
                        isSuperAdmin ? "bg-purple-600 hover:bg-purple-700" : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    >
                      {savingProfileName ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                      <span>Lưu & Cập nhật hồ sơ</span>
                    </button>
                  </div>
                </form>

                {/* KHỐI 3: PHÂN QUYỀN HỆ THỐNG & NHẬT KÝ QUẢN TRỊ (AUDIT TRAIL) */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={15} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} weight="duotone" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      {isSuperAdmin ? "Phân quyền Hệ thống & Nhật ký Quản trị" : "Thông tin Tài khoản & Quyền hạn"}
                    </h4>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2 text-xs">
                    {/* Hàng 1: Email nhận báo cáo & cảnh báo */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <EnvelopeSimple size={15} className="text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                            {isSuperAdmin
                              ? "Email nhận báo cáo duyệt & cảnh báo khẩn:"
                              : "Email nhận Phiếu lương điện tử & Thông báo cá nhân:"}
                          </span>
                          <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate block">
                            {emailInput || profile?.email || user?.email || "admin@viettaxhelper.website"}
                          </span>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${
                        isSuperAdmin
                          ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                          : "bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800"
                      }`}>
                        Mặc định
                      </span>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800/80" />

                    {/* Hàng 2: Thẩm quyền & Phạm vi truy cập */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 dark:text-slate-400 text-[11px]">Phạm vi thẩm quyền:</span>
                        <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 shrink-0 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          {isSuperAdmin ? "Cấp cao nhất (Root)" : "Đang hoạt động"}
                        </span>
                      </div>
                      <p className="font-medium text-slate-700 dark:text-slate-300 text-[11.5px] leading-relaxed">
                        {isSuperAdmin
                          ? "Toàn quyền phê duyệt bảng lương, quỹ tạm ứng EWA & quản trị thuế hệ thống"
                          : "Quyền nhân viên: Chấm công QR, đăng ký vắng, theo dõi phiếu lương & tạm ứng EWA"}
                      </p>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800/80" />

                    {/* Hàng 3: Phiên làm việc bảo mật */}
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <span className="truncate">
                          Thiết bị hiện tại: <strong className="text-slate-700 dark:text-slate-300 font-medium">Điện thoại di động</strong> • Kết nối thời gian thực
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] shrink-0 font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                        Phiên an toàn
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 3: TÀI KHOẢN & BẢO MẬT (ĐỔI MẬT KHẨU, AN TOÀN 2FA)     */}
            {/* ======================================================== */}
            {activeTab === "security" && (
              <div className="space-y-2.5 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tài khoản &amp; Bảo mật</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Đổi mật khẩu tài khoản và quản lý độ an toàn bảo mật
                  </p>
                </div>

                <div className="py-2.5 px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isSuperAdmin
                        ? "bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400"
                        : "bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400"
                    }`}>
                      <ShieldCheck size={18} weight="duotone" />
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

                <div className={`py-1.5 px-3 rounded-xl border text-[11px] flex items-center gap-2 ${
                  isSuperAdmin
                    ? "bg-purple-50/70 dark:bg-purple-950/30 border-purple-200/60 dark:border-purple-800/40 text-purple-800 dark:text-purple-300"
                    : "bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/60 dark:border-blue-800/40 text-blue-700 dark:text-blue-300"
                }`}>
                  <Info size={14} className={`shrink-0 ${isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"}`} />
                  <span>
                    <strong>Lưu ý:</strong> Không chia sẻ mật khẩu cho bất kỳ ai. Mật khẩu nên gồm chữ hoa, thường và số. {isSuperAdmin ? "Quên mật khẩu Super Admin cần liên hệ DevOps/IT Support can thiệp CSDL an toàn." : "Quên mật khẩu vui lòng liên hệ Admin cấp lại."}
                  </span>
                </div>

                {/* KHỐI BẢO MẬT SINH TRẮC HỌC FACEID */}
                <div className="py-2.5 px-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="size-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
                      <UserFocus size={18} weight="duotone" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">FaceID Sinh trắc học</p>
                        {profile?.face_data ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            <CheckCircle size={11} weight="fill" />
                            Đã kích hoạt
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                            <WarningCircle size={11} weight="fill" />
                            Chưa có
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {profile?.face_data
                          ? "Khuôn mặt đối chiếu chống chấm công hộ khi quét QR"
                          : "Đăng ký khuôn mặt chính chủ để chấm công an toàn"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsFaceEnrollOpen(true)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
                    >
                      <Camera size={14} weight="bold" />
                      <span>{profile?.face_data ? "Cập nhật" : "Thêm FaceID"}</span>
                    </button>
                    {profile?.face_data && (
                      <button
                        type="button"
                        onClick={handleResetFaceId}
                        disabled={resettingFace}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer active:scale-95 disabled:opacity-50"
                        title="Đặt lại khuôn mặt FaceID"
                      >
                        {resettingFace ? <CircleNotch size={13} className="animate-spin" /> : <ArrowsClockwise size={13} weight="bold" />}
                        <span>Đặt lại</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* THÔNG TIN BẢO MẬT & PHIÊN ĐĂNG NHẬP */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 py-2 px-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 text-xs">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" weight="duotone" />
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium">Trạng thái bảo mật</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">Mã hóa mật khẩu 1 chiều &amp; JWT</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Desktop size={16} className={`${isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} shrink-0`} weight="duotone" />
                    <div>
                      <span className="text-[10px] text-slate-400 block font-medium">Phiên đăng nhập</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">Máy tính này • Hoạt động</span>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSavePassword} className="space-y-2.5">
                  {/* HÀNG 1: MẬT KHẨU HIỆN TẠI */}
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
                        className={`w-full h-9 pl-3 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowOldPassword(!showOldPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                      >
                        {showOldPassword ? <EyeSlash size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>

                  {/* HÀNG 2: MẬT KHẨU MỚI & XÁC NHẬN MẬT KHẨU MỚI (GRID 2 CỘT ZERO-SCROLL) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Mật khẩu mới <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                          className={`w-full h-9 pl-3 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                            isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                        >
                          {showPassword ? <EyeSlash size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                      {newPassword && (
                        <div className="pt-0.5 space-y-0.5">
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-slate-500 dark:text-slate-400">Độ mạnh:</span>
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
                        className={`w-full h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 transition-all ${
                          isSuperAdmin ? "focus:ring-purple-500/20 focus:border-purple-500" : "focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                    </div>
                  </div>

                  {/* HÀNG 3: NÚT ĐỔI MẬT KHẨU NỔI RÕ RÀNG */}
                  <div className="flex justify-end pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold shadow-xs cursor-pointer active:scale-[0.98] transition-all disabled:opacity-50 ${
                        isSuperAdmin ? "bg-purple-600 hover:bg-purple-700" : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    >
                      {savingPassword ? <CircleNotch size={14} className="animate-spin" /> : <FloppyDisk size={14} weight="duotone" />}
                      <span>Đổi mật khẩu</span>
                    </button>
                  </div>
                </form>

                {/* KHỐI 3: QUY ĐỊNH CHI TRẢ LƯƠNG & TẠM ỨNG EWA DOANH NGHIỆP */}
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0" weight="duotone" />
                    <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                      Quy chế Chi trả Lương &amp; Tạm ứng EWA Doanh nghiệp
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <div className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">•</span>
                      <span><strong>Kỳ chi trả lương:</strong> Ngày 05 hàng tháng qua tài khoản ngân hàng chính chủ.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="text-blue-500 font-bold">•</span>
                      <span><strong>Hạn chốt thay đổi STK:</strong> Trước ngày 25 hàng tháng để áp dụng cho kỳ lương hiện tại.</span>
                    </div>
                    <div className="flex items-start gap-1.5 sm:col-span-2">
                      <span className="text-purple-500 font-bold">•</span>
                      <span><strong>Tiện ích Tạm ứng lương (EWA):</strong> Tối đa 70% công tích lũy, tiền về tài khoản trong 30 giây sau khi xác nhận.</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 5: TÀI KHOẢN NGÂN HÀNG (CHI TRẢ LƯƠNG & TẠM ỨNG)        */}
            {/* ======================================================== */}
            {!isSuperAdmin && activeTab === "bank" && (
              <div className="space-y-3 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Tài khoản ngân hàng</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Thông tin tài khoản thụ hưởng để phòng kế toán chuyển khoản chi trả lương và tạm ứng EWA
                  </p>
                </div>

                <div className="py-2.5 px-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/40 flex items-center justify-between">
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
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <UserCheck size={14} className="text-blue-600 dark:text-blue-400" />
                        <span>Họ tên chủ tài khoản (In hoa không dấu)</span> <span className="text-rose-500">*</span>
                      </label>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 flex items-center gap-1">
                        <CheckCircle size={11} weight="fill" />
                        Tài khoản chính chủ
                      </span>
                    </div>
                    <input
                      type="text"
                      value={toAsciiUpper(profile?.full_name || user?.full_name || user?.username || "NGUYEN THANH TRUNG")}
                      readOnly
                      title="Tên chủ tài khoản tự động khóa cứng theo hồ sơ nhân sự để đảm bảo tính hợp lệ của chi phí lương và quyết toán thuế TNCN"
                      className="w-full h-9 px-3.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold uppercase text-slate-700 dark:text-slate-300 cursor-not-allowed select-none"
                    />
                    <p className="text-[11px] text-slate-400">
                      Bắt buộc chính chủ người lao động theo quy định Thuế TNDN &amp; Ủy nhiệm chi (UNC)
                    </p>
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

                {/* KHỐI 3: QUY CHẾ CHI TRẢ LƯƠNG & TẠM ỨNG EWA DOANH NGHIỆP */}
                <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <Info size={15} className="text-blue-600 dark:text-blue-400 shrink-0" weight="duotone" />
                    <span className="font-bold text-slate-800 dark:text-slate-200 text-xs">
                      Quy chế Chi trả Lương &amp; Tạm ứng EWA Doanh nghiệp
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    <div className="flex items-start gap-1.5">
                      <span className="text-emerald-500 font-bold">•</span>
                      <span><strong>Kỳ chi trả lương:</strong> Ngày 05 hàng tháng qua tài khoản ngân hàng chính chủ.</span>
                    </div>
                    <div className="flex items-start gap-1.5">
                      <span className="text-blue-500 font-bold">•</span>
                      <span><strong>Hạn chốt đổi STK:</strong> Trước ngày 25 hàng tháng để áp dụng cho kỳ lương hiện tại.</span>
                    </div>
                    <div className="flex items-start gap-1.5 sm:col-span-2">
                      <span className="text-purple-500 font-bold">•</span>
                      <span><strong>Tiện ích Tạm ứng lương (EWA):</strong> Tối đa 70% công tích lũy, tiền về tài khoản trong 30 giây sau khi xác nhận.</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 4: THÔNG BÁO (QUẢN TRỊ ADMIN / NHÂN VIÊN)            */}
            {/* ======================================================== */}
            {activeTab === "notifications" && (
              <div className="space-y-3 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Cài đặt thông báo</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isSuperAdmin
                      ? "Cấu hình thông báo quản trị, phê duyệt bảng lương và cảnh báo kiểm soát rủi ro"
                      : "Quản lý các thông báo nhận qua email và hiển thị tại trình duyệt"}
                  </p>
                </div>

                {isSuperAdmin ? (
                  <>
                    <div className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-3">
                      {/* 1. Email thông báo bảng lương chờ duyệt */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <FileText size={17} className="text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" weight="duotone" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Email báo cáo phê duyệt Bảng lương</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Nhận thông báo khi kế toán hoàn tất tính toán bảng lương tháng chờ duyệt
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={adminPayrollNotice}
                          onClick={() => {
                            const next = !adminPayrollNotice;
                            setAdminPayrollNotice(next);
                            addToast("info", "Thông báo quản trị", next ? "Đã bật email báo cáo duyệt bảng lương." : "Đã tắt email duyệt bảng lương.");
                          }}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            adminPayrollNotice ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              adminPayrollNotice ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800" />

                      {/* 2. Cảnh báo nhân viên quên quét thẻ / đi muộn */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Clock size={17} className="text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" weight="duotone" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Cảnh báo nhân viên quên quét thẻ / đi muộn</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Gửi thông báo tổng hợp khi có nhân viên vào ca trễ hoặc quên quét thẻ ra về
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={adminAttendanceLateNotice}
                          onClick={handleToggleAdminAttendanceLateNotice}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            adminAttendanceLateNotice ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              adminAttendanceLateNotice ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800" />

                      {/* 3. Cảnh báo hạn mức Quỹ EWA */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <TrendUp size={17} className="text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" weight="bold" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Cảnh báo kiểm soát rủi ro Quỹ tạm ứng EWA</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Cảnh báo tự động khi tổng số tiền tạm ứng nhân viên vượt 70% hạn mức quỹ
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={adminEwaRiskNotice}
                          onClick={() => {
                            const next = !adminEwaRiskNotice;
                            setAdminEwaRiskNotice(next);
                            addToast("info", "Thông báo quản trị", next ? "Đã bật cảnh báo hạn mức Quỹ EWA." : "Đã tắt cảnh báo hạn mức Quỹ EWA.");
                          }}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            adminEwaRiskNotice ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              adminEwaRiskNotice ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="border-t border-slate-100 dark:border-slate-800" />

                      {/* 4. Thẩm định hồ sơ NPT mới */}
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <Users size={17} className="text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" weight="duotone" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white">Thẩm định hồ sơ Người phụ thuộc (NPT)</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Thông báo khi phát sinh hồ sơ giảm trừ gia cảnh mới nhân viên gửi lên
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={adminDependentAuditNotice}
                          onClick={() => {
                            const next = !adminDependentAuditNotice;
                            setAdminDependentAuditNotice(next);
                            addToast("info", "Thông báo quản trị", next ? "Đã bật thông báo thẩm định hồ sơ NPT." : "Đã tắt thông báo thẩm định NPT.");
                          }}
                          className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                            adminDependentAuditNotice ? "bg-purple-600" : "bg-slate-200 dark:bg-slate-700"
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                              adminDependentAuditNotice ? "translate-x-4" : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* KHỐI KÊNH NHẬN TIN & ĐỊA CHỈ EMAIL QUẢN TRỊ (LẤP ĐẦY KHÔNG GIAN) */}
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center gap-2">
                        <EnvelopeSimple size={15} className="text-purple-600 dark:text-purple-400" weight="duotone" />
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                          Kênh Gửi &amp; Nhận Báo Cáo Tự Động
                        </h4>
                      </div>

                      <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                              Địa chỉ Email nhận thông báo quản trị
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                              {user?.email || "admin@viettaxhelper.website"}
                            </span>
                          </div>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 shrink-0">
                            Email hệ thống
                          </span>
                        </div>

                        <div className="border-t border-slate-100 dark:border-slate-800" />

                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                              Thông báo đẩy trên trình duyệt (Browser Push Notification)
                            </span>
                            <span className="text-[11px] text-slate-400 block mt-0.5 truncate">
                              Nhận thông báo nổi ngay lập tức khi phát sinh sự vụ khẩn cấp (EWA vượt hạn mức, duyệt lương)
                            </span>
                          </div>
                          <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 shrink-0">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Đã kích hoạt
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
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
                )}
              </div>
            )}

            {/* ======================================================== */}
            {/* TAB 5: GIAO DIỆN (SÁNG / TỐI / TỰ ĐỘNG THEO HỆ THỐNG)     */}
            {/* ======================================================== */}
            {activeTab === "appearance" && (
              <div className="space-y-3 max-w-xl animate-in fade-in duration-150">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Giao diện người dùng</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Tùy chỉnh chế độ hiển thị sáng, tối hoặc tự động theo hệ thống
                  </p>
                </div>

                {/* 3 CHẾ ĐỘ THEME: SÁNG / TỐI / HỆ THỐNG */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {/* Option Sáng */}
                  <div
                    onClick={() => handleThemeChange("light")}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-2.5 ${
                      themeMode === "light"
                        ? isSuperAdmin
                          ? "border-purple-600 bg-purple-50/40 dark:bg-purple-950/20 shadow-xs"
                          : "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="h-16 rounded-xl bg-slate-100 border border-slate-200 p-2 flex flex-col gap-1 shadow-2xs">
                      <div className="h-2.5 w-1/3 bg-slate-300 rounded-sm" />
                      <div className="h-1.5 w-full bg-slate-200 rounded-xs" />
                      <div className="h-1.5 w-2/3 bg-slate-200 rounded-xs" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Sun size={14} className={themeMode === "light" ? (isSuperAdmin ? "text-purple-600" : "text-blue-600") : "text-slate-400"} weight="duotone" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">Sáng</span>
                      </div>
                      <input
                        type="radio"
                        checked={themeMode === "light"}
                        onChange={() => handleThemeChange("light")}
                        className={`w-3.5 h-3.5 ${isSuperAdmin ? "text-purple-600" : "text-blue-600"}`}
                      />
                    </div>
                  </div>

                  {/* Option Tối */}
                  <div
                    onClick={() => handleThemeChange("dark")}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-2.5 ${
                      themeMode === "dark"
                        ? isSuperAdmin
                          ? "border-purple-600 bg-purple-50/40 dark:bg-purple-950/20 shadow-xs"
                          : "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="h-16 rounded-xl bg-slate-900 border border-slate-800 p-2 flex flex-col gap-1 shadow-2xs">
                      <div className="h-2.5 w-1/3 bg-slate-700 rounded-sm" />
                      <div className="h-1.5 w-full bg-slate-800 rounded-xs" />
                      <div className="h-1.5 w-2/3 bg-slate-800 rounded-xs" />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Moon size={14} className={themeMode === "dark" ? (isSuperAdmin ? "text-purple-600" : "text-blue-600") : "text-slate-400"} weight="duotone" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">Tối</span>
                      </div>
                      <input
                        type="radio"
                        checked={themeMode === "dark"}
                        onChange={() => handleThemeChange("dark")}
                        className={`w-3.5 h-3.5 ${isSuperAdmin ? "text-purple-600" : "text-blue-600"}`}
                      />
                    </div>
                  </div>

                  {/* Option Tự động theo hệ thống */}
                  <div
                    onClick={() => handleThemeChange("system")}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all flex flex-col gap-2.5 ${
                      themeMode === "system"
                        ? isSuperAdmin
                          ? "border-purple-600 bg-purple-50/40 dark:bg-purple-950/20 shadow-xs"
                          : "border-blue-600 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="h-16 rounded-xl bg-gradient-to-r from-slate-100 to-slate-900 border border-slate-300 dark:border-slate-700 p-2 flex flex-col justify-center items-center gap-1 shadow-2xs">
                      <Desktop size={20} className="text-slate-600 dark:text-slate-300" weight="duotone" />
                      <span className="text-[9px] font-bold text-slate-600 dark:text-slate-300">Auto Sync</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <Desktop size={14} className={themeMode === "system" ? (isSuperAdmin ? "text-purple-600" : "text-blue-600") : "text-slate-400"} weight="duotone" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">Hệ thống</span>
                      </div>
                      <input
                        type="radio"
                        checked={themeMode === "system"}
                        onChange={() => handleThemeChange("system")}
                        className={`w-3.5 h-3.5 ${isSuperAdmin ? "text-purple-600" : "text-blue-600"}`}
                      />
                    </div>
                  </div>
                </div>

                {/* KHỐI TÙY CHỌN BẢNG TÍNH & MẬT ĐỘ DỮ LIỆU KẾ TOÁN */}
                <div className="space-y-1.5 pt-0.5">
                  <div className="flex items-center gap-2">
                    <Sliders size={15} className={isSuperAdmin ? "text-purple-600 dark:text-purple-400" : "text-blue-600 dark:text-blue-400"} weight="duotone" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Tùy chọn Bảng tính &amp; Hiển thị Dữ liệu Kế toán
                    </h4>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800/80 space-y-2.5 text-xs">
                    {/* 1. Mật độ bảng biểu compact */}
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                          Chế độ bảng biểu cô đọng (Compact Density)
                        </span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Thu gọn khoảng cách dòng giúp xem tối đa 25–30 dòng bảng lương/chấm công trên một màn hình
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={compactDensity}
                        onClick={() => {
                          const next = !compactDensity;
                          setCompactDensity(next);
                          if (typeof window !== "undefined") localStorage.setItem("setting_compact_density", String(next));
                          addToast("info", "Mật độ dữ liệu", next ? "Đã bật chế độ bảng biểu cô đọng (Compact mode)." : "Đã chuyển về mật độ hiển thị tiêu chuẩn.");
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          compactDensity ? (isSuperAdmin ? "bg-purple-600" : "bg-blue-600") : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            compactDensity ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800" />

                    {/* 2. Font Monospace Tabular Numbers */}
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                          Cố định độ rộng chữ số tài chính (Tabular Numbers)
                        </span>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Sử dụng font chữ monospace cho toàn bộ số tiền lương, thuế và bảo hiểm để căn thẳng hàng dọc tăm tắp
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={monoNumbers}
                        onClick={() => {
                          const next = !monoNumbers;
                          setMonoNumbers(next);
                          if (typeof window !== "undefined") localStorage.setItem("setting_mono_numbers", String(next));
                          addToast("info", "Font số tài chính", next ? "Đã bật căn lề số tài chính Tabular Numbers." : "Đã tắt căn lề số tài chính.");
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          monoNumbers ? (isSuperAdmin ? "bg-purple-600" : "bg-blue-600") : "bg-slate-200 dark:bg-slate-700"
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            monoNumbers ? "translate-x-4" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}



          </div>
        </div>

      </div>

      {/* FLOATING TOAST NOTIFICATIONS */}
      <div className="fixed bottom-5 right-4 sm:right-6 z-[120] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3.5 rounded-xl shadow-lg border backdrop-blur-md animate-in slide-in-from-bottom-4 duration-150 ${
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

      {/* MODAL ĐĂNG KÝ FACEID TRỰC TIẾP */}
      <HopThoaiDangKyFaceId
        isOpen={isFaceEnrollOpen}
        onClose={() => setIsFaceEnrollOpen(false)}
        employeeName={currentFullName}
        employeeCode={employeeCode}
        employeeId={profile?.id || user?.id}
        isUpdate={Boolean(profile?.face_data)}
        onSuccess={(enrolledAt) => {
          addToast(
            "success",
            profile?.face_data ? "Đã cập nhật FaceID" : "Đã thêm FaceID",
            profile?.face_data
              ? "Cập nhật mẫu khuôn mặt FaceID thành công!"
              : "Đăng ký mẫu khuôn mặt FaceID thành công!"
          );
          setProfile((prev) =>
            prev ? { ...prev, face_data: "ENROLLED", face_enrolled_at: enrolledAt } : null
          );
        }}
      />
    </div>,
    document.body
  );
}
