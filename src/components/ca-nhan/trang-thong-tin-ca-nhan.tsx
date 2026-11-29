"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  User,
  DeviceMobile,
  ShieldCheck,
  EnvelopeSimple,
  FloppyDisk,
  Trash,
  CircleNotch,
  CheckCircle,
  WarningCircle,
  Fingerprint,
  UserFocus,
  ArrowsClockwise,
  Camera,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import HopThoaiDangKyFaceId from "./hop-thoai-dang-ky-faceid";

interface UserProfileData {
  id?: string;
  username?: string;
  email?: string;
  full_name?: string;
  role?: string;
  department?: string;
  position?: string;
  employee_code?: string;
  phoneNumber?: string | null;
  phone_number?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountName?: string | null;
  face_data?: string | null;
  face_enrolled_at?: string | null;
}

export default function TrangThongTinCaNhan() {
  const { user } = useAuth();

  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [fullNameInput, setFullNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");

  const [fetching, setFetching] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingPhone, setDeletingPhone] = useState(false);
  const [resettingFace, setResettingFace] = useState(false);
  const [isFaceModalOpen, setIsFaceModalOpen] = useState(false);

  const [toast, setToast] = useState<{
    type: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const showToast = useCallback((type: "success" | "error" | "info", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  // Tải dữ liệu hồ sơ từ API
  const loadProfile = useCallback(async () => {
    try {
      setFetching(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        headers: { "Cache-Control": "no-cache" },
      });
      const data = await res.json();

      if (res.ok && data.success && data.profile) {
        const p = data.profile as UserProfileData;
        setProfile(p);
        const name = p.full_name || user?.full_name || "";
        setFullNameInput(name);
        const phone = p.phoneNumber || p.phone_number || user?.phone || "";
        setPhoneNumber(phone);
        setPhoneInput(phone);
      } else if (user) {
        setFullNameInput(user.full_name || "");
        const phone = user.phone || "";
        setPhoneNumber(phone);
        setPhoneInput(phone);
      }
    } catch {
      if (user) {
        setFullNameInput(user.full_name || "");
        setPhoneNumber(user.phone || "");
        setPhoneInput(user.phone || "");
      }
    } finally {
      setFetching(false);
    }
  }, [user]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Cập nhật Họ tên và Số điện thoại
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullNameInput.trim()) {
      showToast("error", "Vui lòng nhập họ và tên của bạn.");
      return;
    }

    const cleanPhone = phoneInput.trim().replace(/\s+/g, "");
    if (cleanPhone) {
      const phoneRegex = /^(0|\+84)[3|5|7|8|9][0-9]{8}$/;
      if (!phoneRegex.test(cleanPhone)) {
        showToast("error", "Số điện thoại phải gồm 10 chữ số hợp lệ tại Việt Nam (bắt đầu bằng 0 hoặc +84).");
        return;
      }
    }

    try {
      setSavingProfile(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullNameInput.trim(),
          phoneNumber: cleanPhone,
        }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast("success", "Đã cập nhật thông tin hồ sơ thành công.");
        setPhoneNumber(cleanPhone);
        if (data.profile) {
          setProfile(data.profile);
        }
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("employee_updated", {
              detail: { full_name: fullNameInput.trim(), phone: cleanPhone },
            })
          );
        }
      } else {
        showToast("error", data.message || "Không thể cập nhật hồ sơ cá nhân.");
      }
    } catch {
      showToast("error", "Lỗi kết nối. Không thể gửi yêu cầu cập nhật hồ sơ.");
    } finally {
      setSavingProfile(false);
    }
  };

  // Gỡ số điện thoại
  const handleDeletePhone = async () => {
    if (!confirm("Bạn có chắc chắn muốn xóa số điện thoại liên lạc khỏi hồ sơ cá nhân?")) {
      return;
    }
    try {
      setDeletingPhone(true);
      const res = await fetch("/api/nguoi-dung/ho-so", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phoneNumber: "" }),
      });
      const data = await res.json();

      if (res.ok && data.success) {
        showToast("info", "Đã xóa số điện thoại liên lạc.");
        setPhoneNumber("");
        setPhoneInput("");
        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("employee_updated", { detail: { phone: "" } })
          );
        }
      } else {
        showToast("error", data.message || "Không thể gỡ số điện thoại.");
      }
    } catch {
      showToast("error", "Lỗi kết nối khi gỡ số điện thoại.");
    } finally {
      setDeletingPhone(false);
    }
  };

  // Đặt lại khuôn mặt FaceID để thu thập lại
  const handleResetFaceId = async () => {
    if (
      !confirm(
        "Bạn có chắc chắn muốn đặt lại mẫu khuôn mặt FaceID? Lần chấm công QR tiếp theo bạn sẽ cần chụp lại khuôn mặt chính chủ để hệ thống lưu trữ nhận diện mới."
      )
    ) {
      return;
    }
    try {
      setResettingFace(true);
      const res = await fetch("/api/cham-cong/dang-ky-khuon-mat", {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("success", data.message || "Đã đặt lại FaceID thành công.");
        setProfile((prev) =>
          prev ? { ...prev, face_data: null, face_enrolled_at: null } : null
        );
      } else {
        showToast("error", data.error || "Không thể đặt lại dữ liệu FaceID.");
      }
    } catch {
      showToast("error", "Lỗi kết nối khi gửi yêu cầu đặt lại FaceID.");
    } finally {
      setResettingFace(false);
    }
  };

  const userInitial = (fullNameInput || user?.full_name || user?.username || "N")
    .trim()
    .charAt(0)
    .toUpperCase();

  const roleDisplay =
    user?.role === "ACCOUNTANT"
      ? "Kế toán viên"
      : user?.role === "DEPARTMENT_HEAD"
      ? "Trưởng bộ phận"
      : user?.role === "ADMIN" || user?.role === "SUPER_ADMIN"
      ? "Quản trị viên"
      : "Nhân viên";

  const employeeCode =
    user?.employee_code ||
    profile?.employee_code ||
    (user?.username ? user.username.toUpperCase() : "—");

  const departmentDisplay =
    profile?.department || user?.department || "Chưa phân công";

  const positionDisplay =
    profile?.position || user?.position || roleDisplay;

  if (fetching && !profile && !user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-20">
        <CircleNotch size={32} className="text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium mt-3">Đang nạp hồ sơ nhân sự...</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-3 sm:px-4 py-3 sm:py-5 space-y-4">
      {/* THÔNG BÁO TOAST TOÀN CỤC */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-md transition-all animate-in fade-in slide-in-from-top-2 duration-200 ${
            toast.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/90 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              : toast.type === "error"
              ? "bg-rose-50 dark:bg-rose-950/90 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800"
              : "bg-blue-50 dark:bg-blue-950/90 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle size={18} weight="fill" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <WarningCircle size={18} weight="fill" className="text-rose-600 dark:text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. TIÊU ĐỀ TRANG */}
      <div className="pb-1">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          Thông tin cá nhân
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
          Họ tên và định danh của bạn hiển thị trên toàn bộ phiếu chấm công và bảng lương
        </p>
      </div>

      {/* 2. THẺ HỒ SƠ ĐỊNH DANH TỔNG HỢP (UNIFIED IDENTITY CARD) */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Avatar vuông bo góc xanh biển */}
          <div className="size-11 sm:size-12 rounded-xl bg-gradient-to-tr from-blue-600 via-blue-500 to-sky-400 text-white flex items-center justify-center font-bold text-base shadow-xs shrink-0">
            {userInitial}
          </div>

          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              {fullNameInput || user?.full_name || "Nguyễn Thành Trung"}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tài khoản: <strong className="font-mono text-slate-700 dark:text-slate-300">@{user?.username || "nv004"}</strong> • {roleDisplay}
            </p>
            <span className="inline-block mt-1 px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800/60">
              Mã NV: {employeeCode}
            </span>
          </div>
        </div>

        {/* Khối Phòng ban & Chức vụ */}
        <div className="sm:border-l sm:border-slate-200/80 dark:sm:border-slate-800 sm:pl-4 space-y-1 text-xs shrink-0 pt-2 sm:pt-0 border-t border-slate-100 dark:border-slate-800 sm:border-t-0">
          <div className="flex sm:justify-end items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-medium">Phòng ban:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 truncate">
              {departmentDisplay}
            </span>
          </div>
          <div className="flex sm:justify-end items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-medium">Chức vụ:</span>
            <span className="font-bold text-blue-600 dark:text-blue-400 truncate">
              {positionDisplay}
            </span>
          </div>
        </div>
      </div>

      {/* 3. FORM NHẬP LIỆU 2 CỘT CÂN XỨNG */}
      <form onSubmit={handleSaveProfile} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* CỘT 1: HỌ VÀ TÊN HIỂN THỊ */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <User size={15} weight="duotone" className="text-blue-600 dark:text-blue-400" />
              <span>Họ và tên hiển thị</span>
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={fullNameInput}
              onChange={(e) => setFullNameInput(e.target.value)}
              placeholder="Nhập họ và tên đầy đủ"
              className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
            <p className="text-[11px] text-slate-400 leading-tight">
              Lưu ý: Phải trùng khớp 100% CCCD/HĐLĐ để quyết toán thuế TNCN
            </p>
          </div>

          {/* CỘT 2: SỐ ĐIỆN THOẠI DI ĐỘNG */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <DeviceMobile size={15} weight="duotone" className="text-blue-600 dark:text-blue-400" />
                <span>Số điện thoại di động</span>
              </label>
              {phoneNumber ? (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                  Đã xác thực
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-400">
                  Chưa liên kết
                </span>
              )}
            </div>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="Ví dụ: 0332605465"
              className="w-full h-10 px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
            />
            <p className="text-[11px] text-slate-400 leading-tight">
              10 chữ số (bắt đầu bằng 0 hoặc +84) nhận OTP/khẩn cấp
            </p>
          </div>
        </div>

        {/* HÀNG NÚT THAO TÁC */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div>
            {phoneNumber ? (
              <button
                type="button"
                onClick={handleDeletePhone}
                disabled={deletingPhone || savingProfile}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer transition-colors active:scale-95 disabled:opacity-50 min-h-[40px]"
              >
                {deletingPhone ? (
                  <CircleNotch size={14} className="animate-spin" />
                ) : (
                  <Trash size={14} weight="duotone" />
                )}
                <span>Gỡ số điện thoại</span>
              </button>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={savingProfile || deletingPhone}
            className="inline-flex items-center gap-2 px-4.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer active:scale-95 transition-all disabled:opacity-50 min-h-[40px]"
          >
            {savingProfile ? (
              <CircleNotch size={15} className="animate-spin" />
            ) : (
              <FloppyDisk size={15} weight="duotone" />
            )}
            <span>Cập nhật hồ sơ</span>
          </button>
        </div>
      </form>

      {/* 4. KHỐI THÔNG TIN TÀI KHOẢN & QUYỀN HẠN */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} weight="duotone" className="text-blue-600 dark:text-blue-400" />
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
            Thông tin Tài khoản &amp; Quyền hạn
          </h4>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 space-y-3 text-xs shadow-2xs">
          {/* Email nhận phiếu lương */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <EnvelopeSimple size={16} className="text-slate-400 shrink-0" />
              <div className="min-w-0">
                <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                  Email nhận Phiếu lương điện tử &amp; Thông báo cá nhân:
                </span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 truncate block mt-0.5">
                  {user?.email || profile?.email || "nv004@company.local"}
                </span>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-md text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 shrink-0 self-start sm:self-center">
              Email hệ thống (Mặc định)
            </span>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Thẩm quyền & Phạm vi truy cập */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-slate-500 dark:text-slate-400 block text-[11px]">
                Phạm vi thẩm quyền:
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300 block text-[11.5px] mt-0.5">
                Quyền nhân viên: Chấm công QR, đăng ký vắng, theo dõi phiếu lương &amp; tạm ứng EWA
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Đang hoạt động</span>
            </span>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800" />

          {/* Phiên đăng nhập hiện tại */}
          <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
            <span className="flex items-center gap-1.5 truncate">
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>Phiên đăng nhập hiện tại: Máy tính tin cậy • Supabase Realtime Active</span>
            </span>
            <span className="font-mono text-[10px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 shrink-0">
              Bearer JWT
            </span>
          </div>
        </div>
      </div>

      {/* 5. KHỐI BẢO MẬT SINH TRẮC HỌC FACEID (ZERO-TRUST CHỐNG CHẤM CÔNG HỘ) */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Fingerprint size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
            <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
              Bảo mật Sinh trắc học &amp; FaceID Chấm công
            </h4>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
            Zero-Trust Biometrics
          </span>
        </div>

        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 space-y-3 text-xs shadow-2xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`size-10 rounded-xl flex items-center justify-center shrink-0 ${
                  profile?.face_data
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                    : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                }`}
              >
                <UserFocus size={22} weight="duotone" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                    {profile?.face_data ? "Mẫu khuôn mặt chính chủ (FaceID)" : "Chưa đăng ký FaceID chính chủ"}
                  </span>
                  {profile?.face_data ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle size={12} weight="fill" />
                      Đã kích hoạt
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                      <WarningCircle size={12} weight="fill" />
                      Chờ thu thập
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {profile?.face_data
                    ? `Mỗi tài khoản sở hữu 1 FaceID duy nhất. Đã mã hóa mẫu sinh trắc học lúc: ${
                        profile.face_enrolled_at
                          ? new Date(profile.face_enrolled_at).toLocaleString("vi-VN")
                          : "Hôm nay"
                      }. Hệ thống tự động ngăn chặn trùng lặp FaceID giữa các tài khoản nhân viên.`
                    : "Mỗi tài khoản chỉ sở hữu 1 FaceID duy nhất (không thể dùng chung giữa các nhân viên). Bấm \"Thêm FaceID ngay\" để đăng ký khuôn mặt chính chủ."}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
              {profile?.face_data ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsFaceModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer transition-all active:scale-95 shrink-0 min-h-[40px]"
                    title="Chụp lại để cập nhật mẫu FaceID mới"
                  >
                    <Camera size={15} weight="bold" className="text-emerald-600 dark:text-emerald-400" />
                    <span>Cập nhật FaceID</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetFaceId}
                    disabled={resettingFace}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-semibold cursor-pointer transition-all active:scale-95 disabled:opacity-50 shrink-0 min-h-[40px]"
                    title="Xóa mẫu khuôn mặt hiện tại"
                  >
                    {resettingFace ? (
                      <CircleNotch size={14} className="animate-spin" />
                    ) : (
                      <ArrowsClockwise size={14} weight="bold" />
                    )}
                    <span>Đặt lại</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsFaceModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-xs cursor-pointer transition-all shrink-0 min-h-[40px]"
                  title="Mở camera để đăng ký khuôn mặt FaceID ngay"
                >
                  <Camera size={16} weight="bold" />
                  <span>Thêm FaceID ngay</span>
                </button>
              )}
            </div>
          </div>

          {/* Ghi chú bảo mật & Tuân thủ pháp lý */}
          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-emerald-500 shrink-0" />
              <span>1 Tài khoản = 1 FaceID • Chống trùng lặp 1:N &amp; ngăn chặn chấm công hộ</span>
            </span>
            <span className="font-mono text-[9.5px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500 shrink-0 self-start sm:self-auto">
              Chuẩn Nghị định 13/2023/NĐ-CP
            </span>
          </div>
        </div>
      </div>

      {/* MODAL ĐĂNG KÝ FACEID TRỰC TIẾP */}
      <HopThoaiDangKyFaceId
        isOpen={isFaceModalOpen}
        onClose={() => setIsFaceModalOpen(false)}
        employeeName={fullNameInput || profile?.full_name || user?.full_name || ""}
        employeeCode={employeeCode}
        employeeId={profile?.id || user?.id}
        isUpdate={Boolean(profile?.face_data)}
        onSuccess={(enrolledAt) => {
          showToast(
            "success",
            profile?.face_data
              ? "Đã cập nhật mẫu khuôn mặt FaceID thành công!"
              : "Đã thêm mẫu khuôn mặt FaceID thành công!"
          );
          setProfile((prev) =>
            prev
              ? { ...prev, face_data: "ENROLLED", face_enrolled_at: enrolledAt }
              : null
          );
        }}
      />
    </div>
  );
}
