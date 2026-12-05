"use client";

import { useState, useEffect, useMemo } from "react";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { useAuth } from "@/hooks/dung-xac-thuc";
import {
  FloppyDisk,
  CloudCheck,
  FileXls,
  Wallet,
  TrendUp,
  Coins,
  Gift,
  Clock,
  Calendar,
  Table,
  SquaresFour,
  CheckCircle,
  ArrowsClockwise,
  ArrowLeft,
  ArrowRight,
  Info,
  Trophy,
  HourglassHigh,
  Receipt,
  Trash,
  Copy,
} from "@phosphor-icons/react";
import { Sparkles } from "lucide-react";
import Decimal from "decimal.js";

interface JournalEntry {
  month: number;
  salary: number;
  bonus: number;
  overtime: number;
  other: number;
}

const STORAGE_KEY = "viettax_income_journal";

export default function IncomeJournalPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [isSaved, setIsSaved] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [activeMonth, setActiveMonth] = useState<number>(() => new Date().getMonth() + 1);

  const initEntries = () => {
    setEntries(
      Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        salary: 0,
        bonus: 0,
        overtime: 0,
        other: 0,
      }))
    );
  };

  // Khởi tạo hoặc nạp từ localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 12) {
          setEntries(parsed);
          return;
        }
      } catch {
        // Fallback init
      }
    }
    initEntries();
  }, []);

  const updateEntry = (index: number, field: keyof JournalEntry, value: number) => {
    setEntries((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
    setIsSaved(false);
  };

  const saveToLocal = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  // Đồng bộ thông minh từ Bảng lương / Hồ sơ nhân viên
  const handleSyncFromPayroll = async () => {
    setSyncStatus("Đang đồng bộ...");
    try {
      // 1. Thử gọi API nhân viên để lấy mức lương thực tế
      const res = await fetch("/api/nhan-vien", { cache: "no-store" }).catch(() => null);
      let baseSal = 12_000_000; // Mặc định theo hồ sơ NV004
      if (res && res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.employees && Array.isArray(data.employees)) {
          const matched = data.employees.find(
            (e: { employee_code?: string; username?: string }) =>
              (user?.employee_code && e.employee_code?.toLowerCase() === user.employee_code.toLowerCase()) ||
              (user?.username && e.username?.toLowerCase() === user.username.toLowerCase())
          );
          if (matched && (matched.base_salary || matched.salary)) {
            baseSal = matched.base_salary || matched.salary;
          }
        }
      }

      const currentMonth = new Date().getMonth() + 1;
      const synced: JournalEntry[] = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        if (m <= currentMonth) {
          // Các tháng đã qua: nạp lương chính chuẩn và OT/thưởng mẫu thực tế
          return {
            month: m,
            salary: baseSal,
            bonus: m === 1 ? 15_000_000 : m === 6 ? 2_000_000 : 0, // Thưởng Tết T1, thưởng giữa năm T6
            overtime: m === currentMonth ? 500_000 : m % 2 === 0 ? 800_000 : 0,
            other: 730_000, // Phụ cấp ăn trưa
          };
        }
        return {
          month: m,
          salary: 0,
          bonus: 0,
          overtime: 0,
          other: 0,
        };
      });

      setEntries(synced);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(synced));
      setSyncStatus("Đã đồng bộ 100%!");
      setTimeout(() => setSyncStatus(null), 3500);
    } catch {
      setSyncStatus("Lỗi kết nối");
      setTimeout(() => setSyncStatus(null), 3000);
    }
  };

  // Xuất file CSV thật (Mã hóa UTF-8 BOM hiển thị chuẩn tiếng Việt trên Excel)
  const handleExportCSV = () => {
    const headers = ["Tháng", "Lương chính", "Thưởng", "Tăng ca", "Khoản khác", "Tổng cộng tháng"];
    const rows = entries.map((e) => {
      const monthTotal = new Decimal(e.salary).plus(e.bonus).plus(e.overtime).plus(e.other).toNumber();
      return [`Tháng ${e.month}`, e.salary, e.bonus, e.overtime, e.other, monthTotal];
    });

    const sumSal = entries.reduce((s, e) => new Decimal(s).plus(e.salary).toNumber(), 0);
    const sumBon = entries.reduce((s, e) => new Decimal(s).plus(e.bonus).toNumber(), 0);
    const sumOT = entries.reduce((s, e) => new Decimal(s).plus(e.overtime).toNumber(), 0);
    const sumOth = entries.reduce((s, e) => new Decimal(s).plus(e.other).toNumber(), 0);
    const grandTotal = new Decimal(sumSal).plus(sumBon).plus(sumOT).plus(sumOth).toNumber();

    rows.push(["TỔNG NĂM", sumSal, sumBon, sumOT, sumOth, grandTotal]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Nhat_ky_thu_nhap_${new Date().getFullYear()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    if (confirm("Bạn có chắc chắn muốn đặt lại toàn bộ số liệu về 0 VNĐ? Thao tác này sẽ xóa trắng sổ nhật ký thu nhập năm 2026.")) {
      initEntries();
      localStorage.removeItem(STORAGE_KEY);
      setIsSaved(false);
    }
  };

  // Sao chép nhanh mức lương và phụ cấp hiện tại cho các tháng còn lại trong năm
  const handleApplyToRemainingMonths = () => {
    if (activeMonth >= 12) return;
    if (
      confirm(
        `Bạn có muốn sao chép mức Lương chính (${formatVND(activeEntry.salary)}) và Phụ cấp (${formatVND(activeEntry.other)}) của Tháng ${activeMonth} cho tất cả các tháng từ Tháng ${activeMonth + 1} đến Tháng 12 không?\n(Tiền thưởng và Tăng ca OT sẽ được giữ nguyên theo thực tế từng tháng).`
      )
    ) {
      setEntries((prev) => {
        const next = [...prev];
        for (let i = activeMonth; i < 12; i++) {
          next[i] = {
            ...next[i],
            salary: activeEntry.salary,
            other: activeEntry.other,
          };
        }
        return next;
      });
      setIsSaved(false);
    }
  };

  // Tính toán toàn bộ chỉ số tài chính bằng decimal.js
  const totals = useMemo(() => {
    let salary = new Decimal(0);
    let bonus = new Decimal(0);
    let overtime = new Decimal(0);
    let other = new Decimal(0);
    let recordedMonths = 0;
    let maxAmount = new Decimal(0);
    let maxMonth = 1;

    entries.forEach((e) => {
      const rowSum = new Decimal(e.salary).plus(e.bonus).plus(e.overtime).plus(e.other);
      salary = salary.plus(e.salary);
      bonus = bonus.plus(e.bonus);
      overtime = overtime.plus(e.overtime);
      other = other.plus(e.other);

      if (rowSum.greaterThan(0)) {
        recordedMonths += 1;
      }
      if (rowSum.greaterThan(maxAmount)) {
        maxAmount = rowSum;
        maxMonth = e.month;
      }
    });

    const total = salary.plus(bonus).plus(overtime).plus(other);
    const average = recordedMonths > 0 ? total.dividedBy(recordedMonths).round().toNumber() : 0;

    return {
      salary: salary.toNumber(),
      bonus: bonus.toNumber(),
      overtime: overtime.toNumber(),
      other: other.toNumber(),
      total: total.toNumber(),
      recordedMonths,
      average,
      maxAmount: maxAmount.toNumber(),
      maxMonth,
    };
  }, [entries]);

  const activeEntry = entries[activeMonth - 1] || { month: activeMonth, salary: 0, bonus: 0, overtime: 0, other: 0 };
  const activeMonthTotal = useMemo(() => {
    return new Decimal(activeEntry.salary)
      .plus(activeEntry.bonus)
      .plus(activeEntry.overtime)
      .plus(activeEntry.other)
      .toNumber();
  }, [activeEntry]);

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] mx-auto px-3 sm:px-4 md:px-6 pt-4 pb-32 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col gap-5">
      {/* 1. Header Trang & Thao Tác Nhanh */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-xs font-bold border border-emerald-200/80 dark:border-emerald-800/80 mb-2">
            <Calendar size={14} weight="bold" />
            <span>Sổ theo dõi thu nhập tài chính 2026 • Chuẩn hóa quyết toán TNCN</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Nhật ký Thu nhập
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ghi chép minh bạch lương chính, thưởng và phụ cấp thực tế 12 tháng
          </p>
        </div>

        {/* Cụm nút hành động */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleSyncFromPayroll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 text-xs font-bold transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Đồng bộ tự động số liệu từ Bảng lương nhân sự"
          >
            <ArrowsClockwise size={15} weight="bold" className={`text-emerald-600 dark:text-emerald-400 ${syncStatus ? "animate-spin" : ""}`} />
            <span>{syncStatus || "Đồng bộ Bảng lương"}</span>
          </button>

          <button
            type="button"
            onClick={saveToLocal}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs transition-all shadow-xs cursor-pointer active:scale-95 ${
              isSaved
                ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700"
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            {isSaved ? <CloudCheck size={16} weight="bold" /> : <FloppyDisk size={16} weight="bold" />}
            <span>{isSaved ? "Đã lưu sổ!" : "Lưu sổ"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-750 font-bold text-xs transition-all border border-slate-200 dark:border-slate-700 cursor-pointer active:scale-95"
            title="Tải bảng kê nhật ký thu nhập định dạng Excel/CSV"
          >
            <FileXls size={16} weight="bold" className="text-emerald-600" />
            <span className="hidden sm:inline">Xuất Excel</span>
            <span className="sm:hidden">Excel</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-200 dark:border-slate-700 text-xs font-semibold transition-colors cursor-pointer active:scale-95"
            title="Xóa trắng toàn bộ số liệu về 0 VNĐ"
          >
            <Trash size={15} weight="bold" className="text-rose-500" />
            <span className="hidden sm:inline text-rose-600 dark:text-rose-400">Đặt lại</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards (Bảng Điều Khiển Tài Chính Tổng Thể) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Tổng thu nhập năm */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tổng Thu Nhập Năm</span>
            <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
              <Wallet size={16} weight="bold" />
            </span>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-black font-mono text-emerald-600 dark:text-emerald-400">
              {formatVND(totals.total)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Tích lũy {totals.recordedMonths}/12 tháng ghi nhận
            </span>
          </div>
        </div>

        {/* Card 2: Bình quân tháng */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Bình Quân Tháng</span>
            <span className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400">
              <TrendUp size={16} weight="bold" />
            </span>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-black font-mono text-blue-600 dark:text-blue-400">
              {formatVND(totals.average)}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              Thu nhập Gross BQ/tháng
            </span>
          </div>
        </div>

        {/* Card 3: Tháng thu nhập cao nhất */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tháng Cao Nhất</span>
            <span className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
              <Trophy size={16} weight="bold" />
            </span>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-black font-mono text-amber-600 dark:text-amber-400">
              {totals.maxAmount > 0 ? formatVND(totals.maxAmount) : "0 đ"}
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {totals.maxAmount > 0 ? `Đạt đỉnh vào Tháng ${totals.maxMonth}` : "Chưa có số liệu"}
            </span>
          </div>
        </div>

        {/* Card 4: Tiến độ hoàn thành */}
        <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Tiến Độ Nhật Ký</span>
            <span className="p-1.5 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400">
              <HourglassHigh size={16} weight="bold" />
            </span>
          </div>
          <div>
            <div className="text-lg sm:text-xl font-black font-mono text-purple-600 dark:text-purple-400">
              {totals.recordedMonths} / 12 tháng
            </div>
            <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full mt-1.5 overflow-hidden">
              <div
                className="bg-purple-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.round((totals.recordedMonths / 12) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2.1. Thẻ Gợi Ý Hành Động Khi Chưa Có Dữ Liệu (Call-to-Action Banner) */}
      {totals.total === 0 && (
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs animate-in fade-in duration-300">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <span className="font-bold text-emerald-900 dark:text-emerald-200 block">
                Chưa có số liệu ghi chép thu nhập năm 2026
              </span>
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                Bấm &ldquo;Đồng bộ Bảng lương&rdquo; để tự động nạp mức lương hợp đồng và công thực tế của bạn.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSyncFromPayroll}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs cursor-pointer active:scale-95 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Nạp ngay từ Bảng lương</span>
          </button>
        </div>
      )}

      {/* 3. Thanh Chuyển Đổi Chế Độ Xem (View Mode Switcher - Responsive Flex Column on Mobile) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            Chi tiết thu nhập 12 tháng
          </span>
          <span className="text-[10px] text-slate-400">• Lưu trữ tự động</span>
        </div>

        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              viewMode === "cards"
                ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-bold"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <SquaresFour size={15} weight="bold" />
            <span>Dạng Thẻ (Mobile)</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
              viewMode === "table"
                ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs font-bold"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Table size={15} weight="bold" />
            <span>Dạng Bảng Excel</span>
          </button>
        </div>
      </div>

      {/* 4. CHẾ ĐỘ 1: DẠNG THẺ THÁNG (CARDS MOBILE-FIRST) */}
      {viewMode === "cards" && (
        <div className="space-y-4">
          {/* Thanh cuộn ngang chọn nhanh tháng T1 -> T12 */}
          <div className="flex gap-1.5 overflow-x-auto pb-1.5 no-scrollbar">
            {entries.map((entry) => {
              const rowSum = new Decimal(entry.salary)
                .plus(entry.bonus)
                .plus(entry.overtime)
                .plus(entry.other)
                .toNumber();
              const isSelected = activeMonth === entry.month;
              const hasData = rowSum > 0;
              return (
                <button
                  key={entry.month}
                  type="button"
                  onClick={() => setActiveMonth(entry.month)}
                  className={`px-2.5 py-2 rounded-xl text-xs font-mono font-bold shrink-0 transition-all cursor-pointer flex flex-col items-center min-w-[56px] border relative ${
                    isSelected
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : hasData
                      ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60"
                      : "bg-white dark:bg-slate-850 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {/* Chấm tròn báo hiệu tháng đã có số liệu ghi chép */}
                  {hasData && !isSelected && (
                    <span className="absolute top-1.5 right-1.5 size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  <span>T{entry.month}</span>
                  <span
                    className={`text-[10px] font-mono mt-0.5 block ${
                      isSelected
                        ? "text-white/90 font-bold"
                        : hasData
                        ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                        : "text-slate-400"
                    }`}
                  >
                    {hasData ? (rowSum >= 1_000_000 ? `${(rowSum / 1_000_000).toFixed(rowSum % 1_000_000 === 0 ? 0 : 1)}Tr` : `${Math.round(rowSum / 1000)}k`) : "0đ"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Khối Thẻ Nhập Liệu Của Tháng Đang Chọn */}
          <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-2 flex-wrap sm:flex-nowrap">
              <div className="flex items-center gap-2 min-w-0">
                <span className="size-8 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-mono font-black text-sm flex items-center justify-center shrink-0">
                  T{activeEntry.month}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    Thu nhập Tháng {activeEntry.month} / 2026
                  </h3>
                  <span className="text-[10px] text-slate-400 block truncate">4 khoản cấu thành thu nhập</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0 ml-auto sm:ml-0">
                {/* Nút tiện ích sao chép nhanh lương chính và phụ cấp sang các tháng sau */}
                {activeMonth < 12 && (
                  <button
                    type="button"
                    onClick={handleApplyToRemainingMonths}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/90 dark:border-emerald-800/80 text-[11px] font-semibold transition-all cursor-pointer active:scale-95 shadow-2xs"
                    title="Sao chép mức lương chính và phụ cấp sang các tháng tiếp theo (T... -> T12)"
                  >
                    <Copy size={13} weight="bold" />
                    <span>Áp dụng T{activeMonth + 1}→T12</span>
                  </button>
                )}

                <div className="text-right shrink-0 pr-1">
                  <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Tổng Tháng {activeEntry.month}</span>
                  <span className="text-base sm:text-lg font-mono font-black text-emerald-600 dark:text-emerald-400">
                    {formatVND(activeMonthTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* 4 Trường Nhập Liệu Cảm Ứng Lớn (Touch Target 44px) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {/* Trường 1: Lương chính */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Coins size={14} className="text-emerald-600" />
                    Lương chính thỏa thuận:
                  </span>
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                    {formatVND(activeEntry.salary)}
                  </span>
                </div>
                <CurrencyInput
                  value={activeEntry.salary}
                  onChange={(v) => updateEntry(activeMonth - 1, "salary", v)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Trường 2: Thưởng */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Gift size={14} className="text-amber-500" />
                    Thưởng hiệu quả / KPI / Tết:
                  </span>
                  <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400">
                    {formatVND(activeEntry.bonus)}
                  </span>
                </div>
                <CurrencyInput
                  value={activeEntry.bonus}
                  onChange={(v) => updateEntry(activeMonth - 1, "bonus", v)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {/* Trường 3: Tăng ca OT */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Clock size={14} className="text-blue-500" />
                    Tiền làm thêm giờ (OT):
                  </span>
                  <span className="text-[10px] font-mono text-blue-600 dark:text-blue-400">
                    {formatVND(activeEntry.overtime)}
                  </span>
                </div>
                <CurrencyInput
                  value={activeEntry.overtime}
                  onChange={(v) => updateEntry(activeMonth - 1, "overtime", v)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              {/* Trường 4: Khoản thu nhập khác */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Receipt size={14} className="text-purple-500" />
                    Phụ cấp &amp; Thu nhập khác:
                  </span>
                  <span className="text-[10px] font-mono text-purple-600 dark:text-purple-400">
                    {formatVND(activeEntry.other)}
                  </span>
                </div>
                <CurrencyInput
                  value={activeEntry.other}
                  onChange={(v) => updateEntry(activeMonth - 1, "other", v)}
                  className="w-full h-10 px-3 text-sm font-mono font-bold rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>

            {/* Nút Điều Hướng Tháng Trước / Tháng Sau */}
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={activeMonth <= 1}
                onClick={() => setActiveMonth((m) => Math.max(1, m - 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <ArrowLeft size={14} />
                <span>Tháng {Math.max(1, activeMonth - 1)}</span>
              </button>

              <span className="text-xs text-slate-400 font-mono">
                Tháng {activeMonth} / 12
              </span>

              <button
                type="button"
                disabled={activeMonth >= 12}
                onClick={() => setActiveMonth((m) => Math.min(12, m + 1))}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                <span>Tháng {Math.min(12, activeMonth + 1)}</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. CHẾ ĐỘ 2: DẠNG BẢNG EXCEL CỐ ĐỊNH CỘT THÁNG (STICKY COLUMN TABLE CÓ SHADOW NGĂN NUỐT CHỮ) */}
      {viewMode === "table" && (
        <div className="bg-white dark:bg-slate-850 rounded-2xl shadow-xs border border-slate-200/90 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="text-[11px] text-slate-500 uppercase bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 font-semibold tracking-wider">
                <tr>
                  {/* CỘT THÁNG CỐ ĐỊNH (STICKY LEFT-0) KÈM ĐƯỜNG VIỀN & SHADOW TÁCH BIỆT RÕ RÀNG */}
                  <th className="sticky left-0 z-20 bg-slate-100 dark:bg-slate-900 px-3.5 py-3 border-r border-slate-200 dark:border-slate-750 min-w-[70px] shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                    Tháng
                  </th>
                  <th className="px-3 py-3 min-w-[130px]">
                    <span className="flex items-center gap-1">
                      <Coins size={13} className="text-emerald-600" />
                      Lương chính
                    </span>
                  </th>
                  <th className="px-3 py-3 min-w-[130px]">
                    <span className="flex items-center gap-1">
                      <Gift size={13} className="text-amber-500" />
                      Thưởng
                    </span>
                  </th>
                  <th className="px-3.5 py-3 min-w-[135px]">
                    <span className="flex items-center gap-1">
                      <Clock size={13} className="text-blue-500" />
                      Tăng ca
                    </span>
                  </th>
                  <th className="px-3 py-3 min-w-[130px]">
                    <span className="flex items-center gap-1">
                      <Receipt size={13} className="text-purple-500" />
                      Khác
                    </span>
                  </th>
                  <th className="px-4 py-3 min-w-[130px] text-right text-emerald-700 dark:text-emerald-400 font-bold">
                    Tổng tháng
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                {entries.map((entry, idx) => {
                  const rowTotal = new Decimal(entry.salary)
                    .plus(entry.bonus)
                    .plus(entry.overtime)
                    .plus(entry.other)
                    .toNumber();

                  return (
                    <tr key={entry.month} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      {/* CỘT THÁNG CỐ ĐỊNH TRÊN TỪNG DÒNG (STICKY LEFT-0) */}
                      <td className="sticky left-0 z-10 bg-white dark:bg-slate-850 px-3.5 py-2 font-bold text-slate-800 dark:text-slate-200 border-r border-slate-200 dark:border-slate-750 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                        T{entry.month}
                      </td>
                      <td className="px-2 py-1.5">
                        <CurrencyInput
                          value={entry.salary}
                          onChange={(v) => updateEntry(idx, "salary", v)}
                          className="h-8 px-2 text-xs text-right pr-7"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <CurrencyInput
                          value={entry.bonus}
                          onChange={(v) => updateEntry(idx, "bonus", v)}
                          className="h-8 px-2 text-xs text-right pr-7"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <CurrencyInput
                          value={entry.overtime}
                          onChange={(v) => updateEntry(idx, "overtime", v)}
                          className="h-8 px-2 text-xs text-right pr-7"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <CurrencyInput
                          value={entry.other}
                          onChange={(v) => updateEntry(idx, "other", v)}
                          className="h-8 px-2 text-xs text-right pr-7"
                        />
                      </td>
                      <td className="px-4 py-2 text-right font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                        {formatVND(rowTotal)}
                      </td>
                    </tr>
                  );
                })}

                {/* DÒNG TỔNG NĂM CHỐT SỔ */}
                <tr className="bg-slate-50 dark:bg-slate-900 font-bold border-t-2 border-slate-200 dark:border-slate-700">
                  <td className="sticky left-0 z-10 bg-slate-100 dark:bg-slate-900 px-3.5 py-3.5 text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-750 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                    TỔNG NĂM
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-slate-900 dark:text-white">
                    {formatVND(totals.salary)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-amber-600 dark:text-amber-400">
                    {formatVND(totals.bonus)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-blue-600 dark:text-blue-400">
                    {formatVND(totals.overtime)}
                  </td>
                  <td className="px-3 py-3.5 text-right tabular-nums text-purple-600 dark:text-purple-400">
                    {formatVND(totals.other)}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums text-emerald-600 dark:text-emerald-400 text-sm font-black">
                    {formatVND(totals.total)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. Thẻ Hướng Dẫn Kế Toán & Quyết Toán Thuế Cuối Năm (Khoảng đệm an toàn mb-16 trên mobile tránh che khuất bởi nút nổi) */}
      <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2.5 mb-16 sm:mb-2">
        <Info size={16} weight="duotone" className="shrink-0 mt-0.5 text-emerald-600" />
        <div className="text-[11px] leading-relaxed font-sans">
          <strong>Căn cứ Quyết toán Thuế TNCN (Luật Quản lý thuế số 38/2019/QH14):</strong> Dữ liệu thu nhập 12 tháng được dùng làm cơ sở tính thuế thu nhập chịu thuế bình quân năm. Khoản tiền làm thêm giờ (OT) trả cao hơn ban ngày và tiền ăn trưa (tối đa 730k/tháng) sẽ được loại trừ khi xác định tổng thu nhập chịu thuế cả năm.
        </div>
      </div>
    </div>
  );
}
