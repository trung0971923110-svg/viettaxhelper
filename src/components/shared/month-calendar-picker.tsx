"use client";

import { useState, useRef, useEffect } from "react";
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  CaretDown,
  ArrowLeft,
  Check,
} from "@phosphor-icons/react";

interface MonthCalendarPickerProps {
  value: string; // Định dạng "YYYY-MM", ví dụ "2026-10"
  onChange: (val: string) => void;
  label?: string;
  className?: string;
  align?: "left" | "right";
}

export default function MonthCalendarPicker({
  value,
  onChange,
  label = "Tháng chốt công ERP",
  className = "",
  align = "left",
}: MonthCalendarPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse giá trị ban đầu (YYYY-MM)
  const parseValue = (val: string) => {
    const parts = (val || "").split("-");
    const now = new Date();
    const y = parts[0] ? parseInt(parts[0], 10) : now.getFullYear();
    const m = parts[1] ? parseInt(parts[1], 10) : now.getMonth() + 1;
    return {
      year: isNaN(y) ? now.getFullYear() : y,
      month: isNaN(m) || m < 1 || m > 12 ? now.getMonth() + 1 : m,
    };
  };

  const initial = parseValue(value);
  const [selectedYear, setSelectedYear] = useState<number>(initial.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(initial.month);

  // Chế độ xem: 'months' (chọn tháng) hoặc 'years' (chọn năm) - ĐÃ BỎ HOÀN TOÀN CHỌN NGÀY
  const [viewMode, setViewMode] = useState<"months" | "years">("months");
  const [viewingYear, setViewingYear] = useState<number>(initial.year);

  // Tính khoảng 12 năm gần đây (ví dụ: 2020 - 2031)
  const getInitialYearRangeStart = (y: number) => {
    return Math.floor((y - 2020) / 12) * 12 + 2020;
  };
  const [yearRangeStart, setYearRangeStart] = useState<number>(() =>
    getInitialYearRangeStart(initial.year)
  );

  // Đồng bộ khi prop `value` thay đổi từ bên ngoài
  useEffect(() => {
    const p = parseValue(value);
    setSelectedYear(p.year);
    setSelectedMonth(p.month);
    setViewingYear(p.year);
  }, [value]);

  // Đóng lịch khi click ra ngoài hoặc bấm Escape
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  // Chuỗi hiển thị định dạng mm/yyyy
  const displayLabel = `${String(selectedMonth).padStart(2, "0")}/${selectedYear}`;

  // Danh sách 12 tháng
  const MONTHS_LIST = [
    { num: 1, label: "Tháng 01", short: "T01" },
    { num: 2, label: "Tháng 02", short: "T02" },
    { num: 3, label: "Tháng 03", short: "T03" },
    { num: 4, label: "Tháng 04", short: "T04" },
    { num: 5, label: "Tháng 05", short: "T05" },
    { num: 6, label: "Tháng 06", short: "T06" },
    { num: 7, label: "Tháng 07", short: "T07" },
    { num: 8, label: "Tháng 08", short: "T08" },
    { num: 9, label: "Tháng 09", short: "T09" },
    { num: 10, label: "Tháng 10", short: "T10" },
    { num: 11, label: "Tháng 11", short: "T11" },
    { num: 12, label: "Tháng 12", short: "T12" },
  ];

  // Khi bấm vào 1 tháng: Xác nhận ngay lập tức, bỏ qua hoàn toàn việc chọn ngày
  const handleSelectMonth = (m: number) => {
    const formatted = `${viewingYear}-${String(m).padStart(2, "0")}`;
    setSelectedYear(viewingYear);
    setSelectedMonth(m);
    onChange(formatted);
    setIsOpen(false);
  };

  // Nút chọn nhanh tháng hiện tại
  const handleSelectCurrentMonth = () => {
    const now = new Date();
    const currYear = now.getFullYear();
    const currMonth = now.getMonth() + 1;
    setViewingYear(currYear);
    handleSelectMonth(currMonth);
  };

  const currentYearNow = new Date().getFullYear();
  const currentMonthNow = new Date().getMonth() + 1;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label ? (
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
          {label}
        </label>
      ) : null}

      {/* Ô HIỂN THỊ KÈM NÚT BẤM MỞ LỊCH */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-[38px] flex items-center justify-between pl-3 pr-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 dark:hover:border-emerald-500 rounded-xl text-xs sm:text-sm font-bold font-mono text-slate-900 dark:text-slate-100 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer text-left"
        title="Nhấn để mở bảng chọn tháng và năm"
      >
        <span>{displayLabel}</span>
        <span className="p-0.5 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors shrink-0">
          <CalendarCheck size={18} />
        </span>
      </button>

      {/* Ô LỊCH POPUP (CHỈ CÓ THÁNG VÀ NĂM) */}
      {isOpen && (
        <div className={`absolute top-full ${align === "right" ? "right-0" : "left-0"} mt-2 z-50 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-4 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-150`}>
          {/* CHẾ ĐỘ 1: BẢNG CHỌN NĂM (LƯỚI CÁC NĂM) */}
          {viewMode === "years" && (
            <div>
              {/* Header chuyển khoảng năm */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setYearRangeStart((prev) => prev - 12)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  title="12 năm trước"
                >
                  <CaretLeft size={16} />
                </button>

                <div className="text-sm font-extrabold text-slate-900 dark:text-white font-mono">
                  {yearRangeStart} - {yearRangeStart + 11}
                </div>

                <button
                  type="button"
                  onClick={() => setYearRangeStart((prev) => prev + 12)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  title="12 năm kế tiếp"
                >
                  <CaretRight size={16} />
                </button>
              </div>

              {/* Lưới các năm gần đây */}
              <div className="grid grid-cols-3 gap-2 mt-3">
                {Array.from({ length: 12 }, (_, i) => yearRangeStart + i).map((y) => {
                  const isSelected = y === viewingYear;
                  const isCurrent = y === currentYearNow;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        setViewingYear(y);
                        setViewMode("months");
                      }}
                      className={`py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold font-mono transition-all flex flex-col items-center justify-center cursor-pointer ${
                        isSelected
                          ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200/60 dark:border-slate-700/60"
                      }`}
                    >
                      <span>{y}</span>
                      {isCurrent && !isSelected && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-sans font-medium">
                          Năm nay
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("months")}
                  className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Quay lại chọn tháng</span>
                </button>
                <span className="text-[11px] text-slate-400 font-mono">12 năm</span>
              </div>
            </div>
          )}

          {/* CHẾ ĐỘ 2: BẢNG CHỌN THÁNG (12 THÁNG - BẤM LÀ CHỌN NGAY) */}
          {viewMode === "months" && (
            <div>
              {/* Header chuyển năm kèm nút chọn năm */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setViewingYear((prev) => prev - 1)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  title="Năm trước"
                >
                  <CaretLeft size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setYearRangeStart(getInitialYearRangeStart(viewingYear));
                    setViewMode("years");
                  }}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-sm font-extrabold text-slate-900 dark:text-white font-mono hover:bg-emerald-50 dark:hover:bg-slate-800 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer group border border-transparent hover:border-emerald-200 dark:border-emerald-800"
                  title="Nhấn để chọn năm"
                >
                  <span>Năm {viewingYear}</span>
                  <CaretDown
                    size={14}
                    className="text-slate-400 group-hover:text-emerald-600 transition-transform"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setViewingYear((prev) => prev + 1)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  title="Năm kế tiếp"
                >
                  <CaretRight size={16} />
                </button>
              </div>

              {/* Lưới 12 tháng: Bấm vào tháng là chọn ngay lập tức */}
              <div className="grid grid-cols-3 gap-2 mt-3">
                {MONTHS_LIST.map((m) => {
                  const isSelected =
                    m.num === selectedMonth && viewingYear === selectedYear;
                  const isCurrent =
                    m.num === currentMonthNow && viewingYear === currentYearNow;
                  return (
                    <button
                      key={m.num}
                      type="button"
                      onClick={() => handleSelectMonth(m.num)}
                      className={`py-3 px-2 rounded-xl text-xs font-bold transition-all flex flex-col items-center justify-center cursor-pointer ${
                        isSelected
                          ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 scale-105"
                          : "bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200/60 dark:border-slate-700/60"
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        {m.label}
                        {isSelected && <Check size={12} className="stroke-[3]" />}
                      </span>
                      {isCurrent && !isSelected && (
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-sans font-medium mt-0.5">
                          Hiện tại
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Chân popup: Nút chọn nhanh tháng hiện tại */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={handleSelectCurrentMonth}
                  className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                >
                  Tháng này ({String(currentMonthNow).padStart(2, "0")}/{currentYearNow})
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
