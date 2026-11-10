"use client";

import { useState, useEffect } from "react";

export default function CurrencyInput({
  value,
  onChange,
  placeholder = "0",
  className = "",
  id,
  disabled = false,
  suffix = "VNĐ",
  compact = false,
}: {
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  className?: string;
  id?: string;
  disabled?: boolean;
  suffix?: string;
  compact?: boolean;
}) {
  const [displayValue, setDisplayValue] = useState(() =>
    value > 0 ? new Intl.NumberFormat("vi-VN").format(value) : ""
  );

  // SỬA LỖI MẤT ĐỒNG BỘ: Cập nhật lại displayValue khi props value thay đổi (từ slider, presets)
  useEffect(() => {
    const formatted = value > 0 ? new Intl.NumberFormat("vi-VN").format(value) : "";
    setDisplayValue(formatted);
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/[^\d]/g, "");
    if (!raw) {
      setDisplayValue("");
      onChange(0);
      return;
    }
    const num = parseInt(raw, 10);
    // Giới hạn nhập số tối đa 999 tỷ
    if (num > 999999999999) return;
    setDisplayValue(new Intl.NumberFormat("vi-VN").format(num));
    onChange(num);
  };

  const handleBlur = () => {
    if (value > 0) {
      setDisplayValue(new Intl.NumberFormat("vi-VN").format(value));
    } else {
      setDisplayValue("");
    }
  };

  const hasCustomHeight = className.includes("h-") || className.includes("py-");
  const hasCustomPadding = className.includes("pl-") || className.includes("pr-") || className.includes("px-") || className.includes("p-");
  const hasCustomTextSize = className.includes("text-");
  const hasCustomFontWeight = className.includes("font-");
  const hasCustomBg = className.includes("bg-");
  const hasCustomBorder = className.includes("border-");
  const hasCustomFocus = className.includes("focus:border-") || className.includes("focus:ring-");
  const hasCustomRounded = className.includes("rounded-");

  const defaultPadding = hasCustomPadding
    ? ""
    : compact
    ? "pl-2 pr-6"
    : "pl-4 pr-11";
  const defaultHeight = hasCustomHeight ? "" : compact ? "py-1 h-8" : "py-2.5";
  const defaultTextSize = hasCustomTextSize ? "" : compact ? "text-xs" : "text-sm";
  const defaultRounded = hasCustomRounded ? "" : compact ? "rounded-lg" : "rounded-xl";

  return (
    <div className="relative w-full">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        disabled={disabled}
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={`w-full ${defaultPadding} ${defaultHeight} ${
          hasCustomBg ? "" : "bg-white dark:bg-slate-800"
        } text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border ${
          hasCustomBorder ? "" : "border-slate-300 dark:border-slate-600"
        } ${defaultRounded} font-mono tabular-nums ${defaultTextSize} ${
          hasCustomFontWeight ? "" : "font-semibold"
        } transition-all focus:outline-none ${
          hasCustomFocus ? "" : "focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
        } disabled:opacity-50 disabled:bg-slate-100 dark:disabled:bg-slate-900 ${className}`}
      />
      <span className={`absolute ${compact ? "right-2 text-[10px]" : "right-4 text-xs"} top-1/2 -translate-y-1/2 font-bold text-slate-400 dark:text-slate-500 pointer-events-none select-none tracking-wider`}>
        {suffix}
      </span>
    </div>
  );
}
