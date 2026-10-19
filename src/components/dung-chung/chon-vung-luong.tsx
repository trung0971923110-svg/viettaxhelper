"use client";

import { Region } from "@/types/tien-luong";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { REGIONAL_MIN_WAGES } from "@/lib/tinh-thue/hang-so-thue";
import { CaretDown as ChevronDown } from "@phosphor-icons/react";

export default function RegionSelector({
  value,
  onChange,
  className = "",
}: {
  value: Region;
  onChange: (val: Region) => void;
  className?: string;
}) {
  return (
    <div className="relative w-full">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Region)}
        className={`w-full appearance-none pl-4 pr-10 py-2.5 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-300 dark:border-slate-600 rounded-xl font-medium text-sm cursor-pointer transition-all focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 ${className}`}
      >
        <option value="I" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 py-1">
          Vùng I ({formatVND(REGIONAL_MIN_WAGES["I"])}) — Hà Nội, TP.HCM, Hải Phòng...
        </option>
        <option value="II" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 py-1">
          Vùng II ({formatVND(REGIONAL_MIN_WAGES["II"])}) — Đà Nẵng, Cần Thơ, Nha Trang...
        </option>
        <option value="III" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 py-1">
          Vùng III ({formatVND(REGIONAL_MIN_WAGES["III"])}) — Thị xã, huyện ngoại thành...
        </option>
        <option value="IV" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 py-1">
          Vùng IV ({formatVND(REGIONAL_MIN_WAGES["IV"])}) — Các khu vực còn lại...
        </option>
      </select>
      <ChevronDown
        size={16}
        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 pointer-events-none"
      />
    </div>
  );
}
