"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  CalendarPlus,
  Flag,
  Plus,
  PencilSimple,
  Trash,
  MagnifyingGlass,
  Coins,
  CheckCircle,
  X,
  Funnel,
  Sparkle,
} from "@phosphor-icons/react";
import {
  HolidayItem,
  DEFAULT_HOLIDAYS_2026,
  getHolidayDateRangeDisplay,
  calcHolidayDaysBetween,
} from "@/components/quan-ly/giao-dien-quan-ly-erp";

interface SqlHolidayRow {
  id: string;
  date: string;
  name: string;
  workCoefficient: number;
  isPaid: boolean;
  note?: string;
}

function parseDdMmYyyyToIso(raw: string): string {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const parts = s.split(/[/-]/);
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
  }
  return s;
}

function formatIsoToDdMmYyyy(raw: string): string {
  const s = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-");
    return `${d}/${m}/${y}`;
  }
  return s;
}

function extractCoefficientFromRate(rateStr: string): number {
  const match = String(rateStr || "").match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const pct = Number(match[1]);
    if (pct >= 100 && pct <= 500) return Number((pct / 100).toFixed(2));
  }
  return 3.0;
}

interface TabKhaiBaoNgayLeProps {
  onShowToast?: (message: string, type?: "success" | "error") => void;
}

export default function TabKhaiBaoNgayLe({ onShowToast }: TabKhaiBaoNgayLeProps) {
  const [holidays, setHolidays] = useState<HolidayItem[]>(() => {
    if (typeof window === "undefined") return DEFAULT_HOLIDAYS_2026;
    try {
      const saved = localStorage.getItem("erp_holidays_2026");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasCompensatory = parsed.some(
            (h: HolidayItem) => h.date === "27/04/2026" || h.name.includes("Nghỉ bù")
          );
          if (!hasCompensatory) {
            return DEFAULT_HOLIDAYS_2026;
          }
          return parsed;
        }
      }
    } catch {}
    return DEFAULT_HOLIDAYS_2026;
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "Luật định" | "Nghỉ bù" | "Quy chế DN">("ALL");

  const [isAdding, setIsAdding] = useState(false);
  const [editingItem, setEditingItem] = useState<HolidayItem | null>(null);

  // Form states
  const [formCode, setFormCode] = useState("");
  const [formName, setFormName] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formDays, setFormDays] = useState(1);
  const [formRate, setFormRate] = useState("300% (Ngày lễ)");
  const [formType, setFormType] = useState<"Luật định" | "Nghỉ bù" | "Quy chế DN">("Luật định");

  const showToast = useCallback((msg: string, type: "success" | "error" = "success") => {
    if (onShowToast) {
      onShowToast(msg, type);
    }
  }, [onShowToast]);

  const mapSqlRowsToUi = useCallback((rows: SqlHolidayRow[]): HolidayItem[] => {
    return rows.map((row) => {
      let meta: Partial<HolidayItem> = {};
      if (row.note && row.note.startsWith("{")) {
        try {
          meta = JSON.parse(row.note) as Partial<HolidayItem>;
        } catch {}
      }
      return {
        id: row.id,
        code: meta.code || row.name.slice(0, 6).toUpperCase(),
        name: row.name,
        date: meta.date || formatIsoToDdMmYyyy(row.date),
        endDate: meta.endDate,
        days: meta.days || 1,
        rate: meta.rate || `${Math.round((row.workCoefficient || 3) * 100)}% (Ngày lễ)`,
        type: meta.type || "Luật định",
      };
    });
  }, []);

  const persistHolidayToSql = useCallback(async (item: HolidayItem): Promise<boolean> => {
    const isoDate = parseDdMmYyyyToIso(item.date);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return false;
    try {
      const res = await fetch("/api/cham-cong/ngay-le", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          date: isoDate,
          name: item.name,
          workCoefficient: extractCoefficientFromRate(item.rate),
          isPaid: true,
          note: JSON.stringify({
            code: item.code,
            date: item.date,
            endDate: item.endDate,
            days: item.days,
            rate: item.rate,
            type: item.type,
          }).slice(0, 480),
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/cham-cong/ngay-le", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data?.success || !Array.isArray(data.holidays)) return;
        if (data.holidays.length > 0) {
          const mapped = mapSqlRowsToUi(data.holidays as SqlHolidayRow[]);
          setHolidays(mapped);
          try {
            localStorage.setItem("erp_holidays_2026", JSON.stringify(mapped));
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mapSqlRowsToUi]);

  const saveHolidays = (items: HolidayItem[]) => {
    setHolidays(items);
    try {
      localStorage.setItem("erp_holidays_2026", JSON.stringify(items));
    } catch {}
  };

  const handleFromDateChange = (val: string) => {
    setFormDate(val);
    if (val && formEndDate) {
      const d = calcHolidayDaysBetween(val, formEndDate);
      if (d > 0) setFormDays(d);
    }
  };

  const handleEndDateChange = (val: string) => {
    setFormEndDate(val);
    if (formDate && val) {
      const d = calcHolidayDaysBetween(formDate, val);
      if (d > 0) setFormDays(d);
    }
  };

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormCode("");
    setFormName("");
    setFormDate("");
    setFormEndDate("");
    setFormDays(1);
    setFormRate("300% (Ngày lễ)");
    setFormType("Luật định");
    setIsAdding(true);
  };

  const handleOpenEdit = (item: HolidayItem) => {
    setEditingItem(item);
    setFormCode(item.code || "");
    setFormName(item.name);
    setFormDate(item.date);
    setFormEndDate(item.endDate || "");
    setFormDays(item.days);
    setFormRate(item.rate);
    setFormType(item.type || "Luật định");
    setIsAdding(true);
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!formName.trim()) {
      showToast("Vui lòng nhập tên ngày lễ!", "error");
      return;
    }
    if (!formDate.trim()) {
      showToast("Vui lòng nhập ngày bắt đầu (dd/mm/yyyy)!", "error");
      return;
    }

    const safeCode = (formCode.trim() || formName.trim().slice(0, 6)).toUpperCase();
    const safeEndDate = formEndDate.trim() || undefined;

    if (editingItem) {
      const updatedItem: HolidayItem = {
        ...editingItem,
        code: safeCode,
        name: formName.trim(),
        date: formDate.trim(),
        endDate: safeEndDate,
        days: Number(formDays) || 1,
        rate: formRate,
        type: formType,
      };
      const updated = holidays.map((h) => (h.id === editingItem.id ? updatedItem : h));
      saveHolidays(updated);
      const synced = await persistHolidayToSql(updatedItem);
      showToast(
        synced
          ? `Đã cập nhật ngày lễ "${formName.trim()}" và đồng bộ SQL Server!`
          : `Đã cập nhật ngày lễ "${formName.trim()}"!`,
        "success"
      );
    } else {
      const newItem: HolidayItem = {
        id: `h-${Date.now()}`,
        code: safeCode,
        name: formName.trim(),
        date: formDate.trim(),
        endDate: safeEndDate,
        days: Number(formDays) || 1,
        rate: formRate,
        type: formType,
      };
      saveHolidays([...holidays, newItem]);
      const synced = await persistHolidayToSql(newItem);
      showToast(
        synced
          ? `Đã thêm mới ngày lễ "${formName.trim()}" và lưu SQL Server!`
          : `Đã thêm mới ngày lễ "${formName.trim()}"!`,
        "success"
      );
    }

    setIsAdding(false);
    setEditingItem(null);
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Bạn có chắc chắn muốn xóa ngày lễ "${name}" khỏi danh mục hệ thống?`)) {
      const filtered = holidays.filter((h) => h.id !== id);
      saveHolidays(filtered);
      await fetch(`/api/cham-cong/ngay-le?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
      showToast(`Đã xóa ngày lễ "${name}"!`, "success");
    }
  };

  const handleResetNationalHolidays = async () => {
    if (
      window.confirm(
        "Khôi phục danh sách các ngày lễ luật định của Quốc Gia năm 2026 (bao gồm ngày nghỉ bù theo Điều 112 Bộ luật Lao động 2019)?"
      )
    ) {
      saveHolidays(DEFAULT_HOLIDAYS_2026);
      await Promise.all(DEFAULT_HOLIDAYS_2026.map((item) => persistHolidayToSql(item)));
      setIsAdding(false);
      setEditingItem(null);
      showToast("Đã khôi phục & đồng bộ danh mục Ngày Lễ Quốc Gia 2026!", "success");
    }
  };

  // Filtered list
  const filteredHolidays = useMemo(() => {
    return holidays.filter((h) => {
      const matchSearch =
        h.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (h.code && h.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
        h.date.includes(searchQuery);
      const matchType = typeFilter === "ALL" || h.type === typeFilter;
      return matchSearch && matchType;
    });
  }, [holidays, searchQuery, typeFilter]);

  const totalDaysOff = useMemo(() => {
    return holidays.reduce((sum, h) => sum + (h.days || 1), 0);
  }, [holidays]);

  return (
    <div className="flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs font-sans text-xs space-y-4">
      {/* 1. HEADER KHAI BÁO NGÀY LỄ */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200/90 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs border border-slate-200/80 dark:border-slate-700/80">
            <CalendarPlus size={22} weight="duotone" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Khai Báo Danh Mục Ngày Lễ &amp; Nghỉ Bù (Năm 2026)
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                {holidays.length} dịp lễ • {totalDaysOff} ngày nghỉ
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cấu hình các dịp nghỉ lễ hưởng nguyên lương và chế độ tính tiền làm thêm giờ (Hệ số 300% theo Điều 112 BLLĐ 2019)
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleResetNationalHolidays}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
            title="Khôi phục danh sách các ngày lễ luật định của Quốc Gia năm 2026 (Bao gồm ngày nghỉ bù)"
          >
            <Flag size={15} weight="duotone" className="text-amber-600 dark:text-amber-400" />
            <span>Nạp lễ Quốc Gia</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
            title="Thêm một ngày lễ hoặc ngày nghỉ đặc thù của doanh nghiệp"
          >
            <Plus size={15} weight="bold" />
            <span>Thêm ngày lễ mới</span>
          </button>
        </div>
      </div>

      {/* 2. FORM THÊM / SỬA NGÀY LỄ */}
      {isAdding && (
        <form
          onSubmit={handleSave}
          className="p-4 bg-slate-50 dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 animate-in fade-in duration-200 space-y-3"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-slate-750">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                {editingItem ? `Chỉnh sửa ngày lễ: ${editingItem.name}` : "Khai báo ngày lễ mới năm 2026"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setEditingItem(null);
              }}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
            {/* Mã ký hiệu */}
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Mã ký hiệu:
              </label>
              <input
                type="text"
                placeholder="VD: TET-BNGO"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value.toUpperCase())}
                className="h-8.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold uppercase text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
              />
            </div>

            {/* Tên dịp lễ */}
            <div className="sm:col-span-9 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Tên dịp lễ / Kỳ nghỉ: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="VD: Tết Nguyên Đán (Bính Ngọ 2026)"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="h-8.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-semibold text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                required
              />
            </div>

            {/* Từ ngày */}
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Từ ngày (dd/mm/yyyy): <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="16/02/2026"
                value={formDate}
                onChange={(e) => handleFromDateChange(e.target.value)}
                className="h-8.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
                required
              />
            </div>

            {/* Đến ngày */}
            <div className="sm:col-span-3 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Đến ngày (nếu nghỉ nhiều ngày):
              </label>
              <input
                type="text"
                placeholder="20/02/2026"
                value={formEndDate}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="h-8.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
              />
            </div>

            {/* Số ngày nghỉ */}
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Số ngày nghỉ:
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={formDays}
                onChange={(e) => setFormDays(Number(e.target.value))}
                className="h-8.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-bold font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs"
              />
            </div>

            {/* Hệ số làm thêm */}
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Hệ số lương OT:
              </label>
              <select
                value={formRate}
                onChange={(e) => setFormRate(e.target.value)}
                className="h-8.5 px-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs cursor-pointer font-semibold"
              >
                <option value="300% (Ngày lễ)">300% (Ngày lễ)</option>
                <option value="390% (Lễ làm đêm)">390% (Lễ làm đêm)</option>
                <option value="200% (Nghỉ riêng)">200% (Nghỉ riêng)</option>
                <option value="100% (Nghỉ hưởng lương)">100% (Nghỉ hưởng lương)</option>
              </select>
            </div>

            {/* Phân loại */}
            <div className="sm:col-span-2 flex flex-col gap-1">
              <label className="font-semibold text-slate-700 dark:text-slate-300">
                Phân loại:
              </label>
              <select
                value={formType}
                onChange={(e) => setFormType(e.target.value as "Luật định" | "Nghỉ bù" | "Quy chế DN")}
                className="h-8.5 px-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none shadow-2xs cursor-pointer font-semibold"
              >
                <option value="Luật định">Luật định (BLLĐ)</option>
                <option value="Nghỉ bù">Nghỉ bù</option>
                <option value="Quy chế DN">Quy chế DN</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setIsAdding(false);
                setEditingItem(null);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer shadow-xs active:scale-[0.98]"
            >
              <CheckCircle size={15} weight="bold" />
              <span>{editingItem ? "Lưu thay đổi" : "Lưu vào danh mục"}</span>
            </button>
          </div>
        </form>
      )}

      {/* 3. BỘ LỌC TÌM KIẾM & PHÂN LOẠI */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {/* Phân loại tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-700/60 overflow-x-auto">
          {(["ALL", "Luật định", "Nghỉ bù", "Quy chế DN"] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                typeFilter === type
                  ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs font-bold"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
              }`}
            >
              {type === "ALL" ? `Tất cả (${holidays.length})` : type}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[220px] sm:min-w-[280px]">
          <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Tìm theo tên lễ, mã ký hiệu hoặc ngày..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8.5 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-2xs"
          />
        </div>
      </div>

      {/* 4. BẢNG DANH SÁCH NGÀY LỄ */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px]">
                <th className="py-2.5 px-3 text-center w-12">STT</th>
                <th className="py-2.5 px-3 w-28">Mã ký hiệu</th>
                <th className="py-2.5 px-3">Tên dịp lễ / Ngày nghỉ</th>
                <th className="py-2.5 px-3">Thời gian áp dụng</th>
                <th className="py-2.5 px-3 text-center">Số ngày</th>
                <th className="py-2.5 px-3">Hệ số làm thêm</th>
                <th className="py-2.5 px-3">Phân loại</th>
                <th className="py-2.5 px-3 text-center w-24">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {filteredHolidays.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <CalendarPlus size={32} weight="duotone" className="mx-auto mb-2 opacity-50 text-slate-400" />
                    <span>Không tìm thấy ngày lễ nào phù hợp với bộ lọc hiện tại.</span>
                  </td>
                </tr>
              ) : (
                filteredHolidays.map((h, idx) => {
                  const isHolidayRate300 = h.rate.includes("300%") || h.rate.includes("390%");
                  const rangeInfo = getHolidayDateRangeDisplay(h.date, h.days, h.endDate);
                  const isEditingThis = editingItem?.id === h.id;

                  return (
                    <tr
                      key={h.id}
                      className={`transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50 ${
                        isEditingThis ? "bg-emerald-50/60 dark:bg-emerald-950/30" : ""
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center font-mono text-slate-400 font-medium">
                        {idx + 1}
                      </td>

                      <td className="py-2.5 px-3 font-mono font-bold">
                        <span className="px-2 py-0.5 rounded-md text-[10.5px] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          {h.code || "LE"}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                        <div className="flex items-center gap-1.5">
                          <span>{h.name}</span>
                          {h.type === "Nghỉ bù" && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300">
                              Nghỉ bù
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                        {rangeInfo.primary}
                      </td>

                      <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                          {h.days || 1} ngày
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            isHolidayRate300
                              ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                              : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                          }`}
                        >
                          <Coins
                            size={13}
                            weight="duotone"
                            className={isHolidayRate300 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"}
                          />
                          <span>{h.rate}</span>
                        </span>
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium border ${
                            h.type === "Luật định"
                              ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                              : h.type === "Nghỉ bù"
                              ? "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              : "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                          }`}
                        >
                          {h.type || "Luật định"}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(h)}
                            title={`Chỉnh sửa ngày lễ: ${h.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors cursor-pointer"
                          >
                            <PencilSimple size={15} weight="bold" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(h.id, h.name)}
                            title={`Xóa ngày lễ: ${h.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                          >
                            <Trash size={15} weight="bold" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
