"use client";

import { useRealtimeSalary } from "@/hooks/dung-luong-thoi-gian-thuc";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import { Trash as Trash2, RadioButton as Radio, ArrowsClockwise as RefreshCw, WarningCircle as AlertCircle, Clock, IconContext } from "@phosphor-icons/react";

export default function RealtimeSalaryHistory() {
  const { records, loading, syncing, realtimeStatus, error, removeRecord, refresh } =
    useRealtimeSalary({ limit: 10 });

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
      {/* Header & Status Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-emerald-600" />
            Lịch sử tính toán (Đồng bộ Realtime)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Dữ liệu đồng bộ trực tiếp với CSDL Microsoft SQL Server 2019
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Realtime Status Badge */}
          <div
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
              realtimeStatus === "connected"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                : realtimeStatus === "connecting"
                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                realtimeStatus === "connected"
                  ? "bg-emerald-500 animate-pulse"
                  : realtimeStatus === "connecting"
                  ? "bg-amber-500 animate-ping"
                  : "bg-slate-400"
              }`}
            ></span>
            <Radio size={12} />
            <span>
              {realtimeStatus === "connected"
                ? "Realtime Đang bật"
                : realtimeStatus === "connecting"
                ? "Đang kết nối..."
                : "Mất kết nối"}
            </span>
          </div>

          <button
            onClick={() => refresh()}
            disabled={loading || syncing}
            title="Làm mới dữ liệu"
            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-700 rounded-lg transition-colors"
          >
            <RefreshCw size={16} className={syncing ? "animate-spin" : ""} />
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-lg text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* List / Table */}
      {loading && records.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          Đang tải dữ liệu từ CSDL SQL Server...
        </div>
      ) : records.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          Chưa có lịch sử tính toán nào. Dữ liệu sẽ xuất hiện ở đây ngay khi bạn lưu hoặc chèn trên hệ thống!
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-slate-500 uppercase bg-slate-50 dark:bg-slate-900/50">
              <tr>
                <th className="px-3 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Kiểu tính</th>
                <th className="px-3 py-2.5">Lương Gross</th>
                <th className="px-3 py-2.5">Bảo hiểm</th>
                <th className="px-3 py-2.5">Thuế TNCN</th>
                <th className="px-3 py-2.5 font-bold text-emerald-700 dark:text-emerald-400">Thực nhận (Net)</th>
                <th className="px-3 py-2.5 text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {records.map((r) => (
                <tr
                  key={r.id}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <td className="px-3 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {new Date(r.created_at).toLocaleTimeString("vi-VN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    - {new Date(r.created_at).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="px-3 py-3">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {r.calculation_direction === "gross-to-net" ? "Gross → Net" : "Net → Gross"}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-medium">{formatVND(r.gross_salary)}</td>
                  <td className="px-3 py-3 text-blue-600 dark:text-blue-400">
                    {formatDeductionVND(r.insurance_amount)}
                  </td>
                  <td className="px-3 py-3 text-red-600 dark:text-red-400">
                    {formatDeductionVND(r.tax_amount)}
                  </td>
                  <td className="px-3 py-3 font-bold text-emerald-600 dark:text-emerald-400">
                    {formatVND(r.net_salary)}
                  </td>
                  <td className="px-3 py-3 text-center">
                    <button
                      onClick={() => removeRecord(r.id)}
                      title="Xóa bản ghi"
                      className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
    </IconContext.Provider>
  );
}
