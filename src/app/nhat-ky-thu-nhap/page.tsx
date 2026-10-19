"use client";

import { useState, useEffect } from "react";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { FloppyDisk as Save, DownloadSimple as Download, IconContext } from "@phosphor-icons/react";

interface JournalEntry {
  month: number;
  salary: number;
  bonus: number;
  overtime: number;
  other: number;
}

const STORAGE_KEY = "viettax_income_journal";

export default function IncomeJournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setEntries(JSON.parse(saved));
      } catch (e) {
        initEntries();
      }
    } else {
      initEntries();
    }
  }, []);

  const initEntries = () => {
    setEntries(Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      salary: 0,
      bonus: 0,
      overtime: 0,
      other: 0,
    })));
  };

  const updateEntry = (index: number, field: keyof JournalEntry, value: number) => {
    const newEntries = [...entries];
    newEntries[index] = { ...newEntries[index], [field]: value };
    setEntries(newEntries);
    setIsSaved(false);
  };

  const saveToLocal = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const totals = entries.reduce(
    (acc, curr) => ({
      salary: acc.salary + curr.salary,
      bonus: acc.bonus + curr.bonus,
      overtime: acc.overtime + curr.overtime,
      other: acc.other + curr.other,
      total: acc.total + curr.salary + curr.bonus + curr.overtime + curr.other,
    }),
    { salary: 0, bonus: 0, overtime: 0, other: 0, total: 0 }
  );

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Nhật ký Thu nhập</h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">Ghi chép và theo dõi thu nhập thực tế hàng tháng</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={saveToLocal}
            className={`flex items-center px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm active:scale-[0.98] transition-all shadow-sm cursor-pointer ${
              isSaved 
                ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700" 
                : "bg-emerald-600 text-white hover:bg-emerald-700"
            }`}
          >
            <Save size={16} className="mr-2" />
            {isSaved ? "Đã lưu!" : "Lưu dữ liệu"}
          </button>
          <button 
            onClick={() => alert("Tính năng xuất bảng kê đang được xử lý, bạn có thể copy trực tiếp bảng!")}
            className="flex items-center px-4 py-2.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 active:scale-[0.98] rounded-xl font-semibold text-xs sm:text-sm transition-colors border border-slate-200/80 dark:border-slate-700 cursor-pointer"
          >
            <Download size={16} className="mr-2" />
            Xuất Excel
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/60 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-4 min-w-[80px]">Tháng</th>
                <th className="px-4 py-4 min-w-[150px]">Lương chính</th>
                <th className="px-4 py-4 min-w-[150px]">Thưởng</th>
                <th className="px-4 py-4 min-w-[150px]">Tăng ca</th>
                <th className="px-4 py-4 min-w-[150px]">Khác</th>
                <th className="px-4 py-4 min-w-[130px] text-right text-emerald-600 dark:text-emerald-400 font-bold">Tổng cộng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {entries.map((entry, idx) => {
                const rowTotal = entry.salary + entry.bonus + entry.overtime + entry.other;
                return (
                  <tr key={entry.month} className="hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 font-mono tabular-nums">T{entry.month}</td>
                    <td className="px-2 py-2">
                      <CurrencyInput value={entry.salary} onChange={(v) => updateEntry(idx, "salary", v)} className="py-1.5 text-xs text-right pr-9" />
                    </td>
                    <td className="px-2 py-2">
                      <CurrencyInput value={entry.bonus} onChange={(v) => updateEntry(idx, "bonus", v)} className="py-1.5 text-xs text-right pr-9" />
                    </td>
                    <td className="px-2 py-2">
                      <CurrencyInput value={entry.overtime} onChange={(v) => updateEntry(idx, "overtime", v)} className="py-1.5 text-xs text-right pr-9" />
                    </td>
                    <td className="px-2 py-2">
                      <CurrencyInput value={entry.other} onChange={(v) => updateEntry(idx, "other", v)} className="py-1.5 text-xs text-right pr-9" />
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatVND(rowTotal)}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-slate-50 dark:bg-slate-900/80 font-bold text-sm sm:text-base border-t-2 border-slate-200 dark:border-slate-700">
                <td className="px-4 py-4 text-slate-900 dark:text-white">TỔNG NĂM</td>
                <td className="px-4 py-4 font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(totals.salary)}</td>
                <td className="px-4 py-4 font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(totals.bonus)}</td>
                <td className="px-4 py-4 font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(totals.overtime)}</td>
                <td className="px-4 py-4 font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(totals.other)}</td>
                <td className="px-4 py-4 text-right font-mono tabular-nums text-emerald-600 dark:text-emerald-400 text-lg">
                  {formatVND(totals.total)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
