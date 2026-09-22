"use client";

import { Region } from "@/types/salary";
import { formatVND } from "@/lib/utils/currency-formatter";
import { REGIONAL_MIN_WAGES } from "@/lib/tax/constants";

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
    <select
      value={value}
      onChange={(e) => onChange(e.target.value as Region)}
      className={`w-full border border-slate-300 dark:border-slate-600 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 ${className}`}
    >
      <option value="I">Vùng I (Lương TT: {formatVND(REGIONAL_MIN_WAGES["I"])})</option>
      <option value="II">Vùng II (Lương TT: {formatVND(REGIONAL_MIN_WAGES["II"])})</option>
      <option value="III">Vùng III (Lương TT: {formatVND(REGIONAL_MIN_WAGES["III"])})</option>
      <option value="IV">Vùng IV (Lương TT: {formatVND(REGIONAL_MIN_WAGES["IV"])})</option>
    </select>
  );
}
