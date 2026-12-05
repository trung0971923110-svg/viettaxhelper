"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import {
  QrCode,
  Clock,
  Receipt,
  Wallet,
  CalendarPlus,
  Calculator,
  ChartBar,
  ShieldCheck,
  PiggyBank,
  Compass,
  Gear,
  SignOut,
  Scales,
  UsersThree,
  HouseLine,
  Coins,
  UserFocus,
  type Icon,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import QrScannerModal from "@/components/cham-cong/hop-thoai-quet-qr";

interface PortalItem {
  id: string;
  name: string;
  href: string;
  icon: Icon;
  color: string;
  bgColor: string;
  badge?: string;
}

export default function MobileEmployeePortal() {
  const { user, signOut, isAdmin, isSuperAdmin } = useAuth();
  const [currentDateStr, setCurrentDateStr] = useState("");
  const [shiftTimeStr, setShiftTimeStr] = useState("Ca hành chính: 07:30 - 17:00");
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);

  useEffect(() => {
    const now = new Date();
    const days = [
      "Chủ Nhật",
      "Thứ Hai",
      "Thứ Ba",
      "Thứ Tư",
      "Thứ Năm",
      "Thứ Sáu",
      "Thứ Bảy",
    ];
    const dayName = days[now.getDay()];
    const dateFormatted = `${String(now.getDate()).padStart(2, "0")}/${String(
      now.getMonth() + 1
    ).padStart(2, "0")}/${now.getFullYear()}`;
    setCurrentDateStr(`${dayName}, ${dateFormatted}`);
  }, []);

  // Đồng bộ ca làm việc thực tế được phân công cho nhân viên từ hệ thống ERP
  useEffect(() => {
    const dayKeys = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
    const now = new Date();
    const dayKey = dayKeys[now.getDay()];

    const resolveDisplayShift = (
      shiftsList: Array<{ code?: string; name?: string; firstHalfStart?: string; secondHalfEnd?: string }>,
      schedulesList?: Array<{ id?: string; code?: string; shifts?: Array<Record<string, string | undefined>> }>,
      assignmentsList?: Array<{ employeeId?: string; employeeCode?: string; scheduleId?: string }>
    ) => {
      if (!Array.isArray(shiftsList) || shiftsList.length === 0) return;

      let targetSchedule = schedulesList?.[0];
      if (assignmentsList && user) {
        const myAssignment = assignmentsList.find(
          (a) =>
            (a.employeeId && a.employeeId === user.id) ||
            (a.employeeCode && a.employeeCode === user.employee_code)
        );
        if (myAssignment?.scheduleId && schedulesList) {
          const found = schedulesList.find((s) => s.id === myAssignment.scheduleId);
          if (found) targetSchedule = found;
        }
      }

      let todayShiftCode = "HC";
      if (targetSchedule?.shifts && Array.isArray(targetSchedule.shifts)) {
        for (const row of targetSchedule.shifts) {
          const codeInDay = row[dayKey];
          if (codeInDay && codeInDay !== "OFF") {
            todayShiftCode = codeInDay;
            break;
          }
        }
      }

      const matchedShift =
        shiftsList.find((s) => s.code === todayShiftCode) ||
        shiftsList.find((s) => s.code === "HC") ||
        shiftsList[0];

      if (matchedShift?.firstHalfStart && matchedShift?.secondHalfEnd) {
        const start = matchedShift.firstHalfStart.slice(0, 5);
        const end = matchedShift.secondHalfEnd.slice(0, 5);
        const shiftLabel = (matchedShift.name || "hành chính").replace(/^ca\s+/i, "");
        setShiftTimeStr(`Ca ${shiftLabel}: ${start} - ${end}`);
      }
    };

    try {
      const savedShifts = localStorage.getItem("viettax_erp_shifts_v2");
      const savedSchedules = localStorage.getItem("viettax_erp_schedules_v2");
      const savedAssignments = localStorage.getItem("viettax_erp_assignments_v2");
      if (savedShifts) {
        resolveDisplayShift(
          JSON.parse(savedShifts),
          savedSchedules ? JSON.parse(savedSchedules) : undefined,
          savedAssignments ? JSON.parse(savedAssignments) : undefined
        );
      }
    } catch {}

    fetch("/api/cham-cong/ca-lam-viec")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.shifts)) {
          resolveDisplayShift(data.shifts, data.schedules, data.assignments);
        }
      })
      .catch((err) => {
        console.warn("Lỗi tải ca làm việc trên cổng di động:", err);
      });
  }, [user]);

  // Danh sách các chức năng tiện ích di động cốt lõi
  const PORTAL_ITEMS: PortalItem[] = [
    {
      id: "leave",
      name: "Đơn xin nghỉ",
      href: "/cham-cong?tab=cham-cong-vang",
      icon: CalendarPlus,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "faceid",
      name: "FaceID Chấm công",
      href: "/quan-ly-nhan-su?tab=ca-nhan",
      icon: UserFocus,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "advance",
      name: "Tạm ứng lương",
      href: "/tam-ung-luong",
      icon: Wallet,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "gross-net",
      name: "Tính Gross ⇄ Net",
      href: "/tinh-thue-tncn",
      icon: Calculator,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "income",
      name: "Nhật ký thu nhập",
      href: "/nhat-ky-thu-nhap",
      icon: ChartBar,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "dependents",
      name: "Người phụ thuộc",
      href: "/toi-uu-thue?tab=dependents",
      icon: UsersThree,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "restructure",
      name: "Thu nhập miễn thuế",
      href: "/toi-uu-thue?tab=restructure",
      icon: ShieldCheck,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "family",
      name: "Thuế gia đình",
      href: "/toi-uu-thue?tab=family",
      icon: HouseLine,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "equalizer",
      name: "Cân bằng thuế",
      href: "/toi-uu-thue?tab=equalizer",
      icon: Scales,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "tax-reserve",
      name: "Dự phòng thuế",
      href: "/du-phong-thue",
      icon: PiggyBank,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
    {
      id: "settlement",
      name: "Quyết toán & Hoàn thuế",
      href: "/huong-dan/quyet-toan",
      icon: Coins,
      color: "text-slate-700 dark:text-slate-300",
      bgColor: "bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80",
    },
  ];

  return (
    <div className="w-full max-w-md sm:max-w-xl lg:max-w-3xl mx-auto min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col pb-32 font-sans select-none">
      {/* 1. HEADER NGƯỜI DÙNG & DOANH NGHIỆP */}
      <div className="bg-white dark:bg-slate-900 px-4 pt-3.5 pb-3 border-b border-slate-200/80 dark:border-slate-800 shadow-2xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Avatar tròn với chữ cái đầu */}
            <div className="size-11 rounded-full bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center font-bold text-base shadow-xs border border-slate-800 dark:border-slate-700 shrink-0">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : "N"}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[140px] sm:max-w-[200px]">
                  {user?.full_name || "Nguyễn Thành Trung"}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 shrink-0">
                  {user?.role === "ACCOUNTANT"
                    ? "Kế toán"
                    : user?.role === "DEPARTMENT_HEAD"
                    ? "Trưởng phòng"
                    : user?.role === "ADMIN" ||
                      user?.role === "SUPER_ADMIN" ||
                      user?.username === "admin" ||
                      user?.employee_code === "ADMIN01"
                    ? "Quản trị"
                    : "Nhân viên"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {user?.department || "Phòng Kỹ Thuật"} • Mã: {user?.employee_code || "NV004"}
              </p>
            </div>
          </div>

          {/* Nút đăng xuất */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Bạn có chắc chắn muốn đăng xuất khỏi tài khoản nhân viên?")) {
                  signOut();
                }
              }}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              title="Đăng xuất"
              aria-label="Đăng xuất"
            >
              <SignOut size={20} />
            </button>
          </div>
        </div>

        {/* Thẻ trạng thái ca làm việc & Quẹt thẻ nhanh */}
        <div className="mt-3 p-3 rounded-2xl bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Clock size={18} weight="bold" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {shiftTimeStr}
              </p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                {currentDateStr || "Hôm nay"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsQrScannerOpen(true)}
            className="size-11 sm:size-12 rounded-2xl bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 flex items-center justify-center shadow-xs border border-slate-900 dark:border-white transition-all cursor-pointer shrink-0"
            title="Quét mã QR Chấm công"
            aria-label="Quét mã QR Chấm công"
          >
            <QrCode size={24} weight="bold" />
          </button>
        </div>
      </div>

      {/* 2. LƯỚI 12 CHỨC NĂNG CỐT LÕI */}
      <div className="px-3 py-4 flex-1">
        <div className="grid grid-cols-4 gap-y-4 sm:gap-y-5 gap-x-2">
          {PORTAL_ITEMS.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                key={item.id}
                href={item.href}
                className="flex flex-col items-center text-center justify-start group cursor-pointer active:scale-90 transition-transform"
              >
                {/* Khung Icon bo tròn */}
                <div className="relative">
                  <div
                    className={`size-13 sm:size-14 rounded-2xl ${item.bgColor} ${item.color} flex items-center justify-center shadow-2xs group-hover:scale-105 transition-transform`}
                  >
                    <Icon size={24} weight="duotone" />
                  </div>
                  {item.badge && (
                    <span className="absolute -top-1 -right-2 px-1.5 py-0.2 rounded-full text-[8px] font-bold bg-rose-500 text-white shadow-xs">
                      {item.badge}
                    </span>
                  )}
                </div>

                {/* Tên chức năng (1-2 dòng, rõ ràng, căn giữa) */}
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 mt-1.5 text-center leading-tight line-clamp-2 px-0.5 max-w-[76px]">
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>

        {/* KHỐI TIỆN ÍCH HỆ THỐNG & CẨM NANG BỔ TRỢ (ĐẶT Ở ĐÁY TRANG) */}
        <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-2 gap-2.5">
          <Link
            href="/huong-dan"
            className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-850 active:scale-95 transition-all group"
          >
            <div className="size-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Compass size={18} weight="duotone" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                Khám phá
              </span>
              <span className="text-[10px] text-slate-400 block truncate">
                Cẩm nang &amp; Biểu mẫu
              </span>
            </div>
          </Link>

          <Link
            href="/cai-dat"
            className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-850 active:scale-95 transition-all group"
          >
            <div className="size-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Gear size={18} weight="duotone" />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                Cài đặt
              </span>
              <span className="text-[10px] text-slate-400 block truncate">
                Hệ thống &amp; Tùy chỉnh
              </span>
            </div>
          </Link>
        </div>
      </div>

      {/* 4. MODAL QUÉT CAMERA QR CHẤM CÔNG TRỰC TIẾP */}
      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        currentUser={user}
      />
    </div>
  );
}
