"use client";

import { useState } from "react";
import { formatVND } from "@/lib/utils/currency-formatter";

export default function CurrencyInput({
  value,
  onChange,
  placeholder = "0 đ",
  className = "",
  id,
}: {
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  className?: string;
  id?: string;
}) {
  const [displayValue, setDisplayValue] = useState(() => (value > 0 ? formatVND(value).replace(/\s?đ$/, "") : ""));

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.replace(/[^\d]/g, "");
    if (!raw) {
      setDisplayValue("");
      onChange(0);
      return;
    }
    const num = parseInt(raw, 10);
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

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        className={`w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 ${className}`}
      />
      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400 pointer-events-none">
        đ
      </span>
    </div>
  );
}
