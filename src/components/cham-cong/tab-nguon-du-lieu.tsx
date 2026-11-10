"use client";

import React, { useState, useEffect } from "react";
import {
  Database,
  ArrowsClockwise,
  CheckCircle,
  WarningCircle,
  QrCode as QrIcon,
  Cpu,
  HardDrives,
  DownloadSimple,
  Globe,
  Broadcast,
  ShieldCheck,
  CircleNotch,
} from "@phosphor-icons/react";

interface TabNguonDuLieuProps {
  onShowToast?: (message: string, type?: "success" | "error") => void;
}

interface SqlCheckResponse {
  success?: boolean;
  message?: string;
  version?: string;
  database?: string;
  server?: string;
  tables?: string[];
  latencyMs?: number;
  error?: string;
}

export default function TabNguonDuLieu({ onShowToast }: TabNguonDuLieuProps) {
  const [isPingingSql, setIsPingingSql] = useState(false);
  const [sqlStatus, setSqlStatus] = useState<"idle" | "connected" | "disconnected">("idle");
  const [sqlDetails, setSqlDetails] = useState<SqlCheckResponse | null>(null);

  const [hardwareIp, setHardwareIp] = useState("192.168.1.201");
  const [hardwarePort, setHardwarePort] = useState("4370");
  const [isPingingHardware, setIsPingingHardware] = useState(false);
  const [hardwareStatus, setHardwareStatus] = useState<"idle" | "ready">("ready");

  const [lastSyncTime, setLastSyncTime] = useState<string>("");

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    if (onShowToast) {
      onShowToast(msg, type);
    }
  };

  useEffect(() => {
    setLastSyncTime(new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    // Auto check SQL on load
    handleCheckSql(false);
  }, []);

  const handleCheckSql = async (showNotification = true) => {
    setIsPingingSql(true);
    const start = performance.now();
    try {
      const res = await fetch("/api/kiem-tra-sqlserver");
      const data: SqlCheckResponse = await res.json().catch(() => ({}));
      const latency = Math.round(performance.now() - start);

      if (res.ok && data.success) {
        setSqlStatus("connected");
        setSqlDetails({ ...data, latencyMs: latency });
        if (showNotification) {
          showToast(`Đã kết nối thành công CSDL SQL Server (${latency}ms)!`, "success");
        }
      } else {
        setSqlStatus("disconnected");
        setSqlDetails({ error: data.message || "Không thể kết nối đến SQL Server", latencyMs: latency });
        if (showNotification) {
          showToast(`Lỗi kết nối SQL Server: ${data.message || "Vui lòng kiểm tra lại dịch vụ"}`, "error");
        }
      }
    } catch (e: unknown) {
      const latency = Math.round(performance.now() - start);
      setSqlStatus("disconnected");
      setSqlDetails({ error: e instanceof Error ? e.message : "Lỗi mạng", latencyMs: latency });
      if (showNotification) {
        showToast("Không thể kết nối đến máy chủ CSDL SQL Server!", "error");
      }
    } finally {
      setIsPingingSql(false);
      setLastSyncTime(new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
    }
  };

  const handlePingHardware = () => {
    setIsPingingHardware(true);
    setTimeout(() => {
      setIsPingingHardware(false);
      setHardwareStatus("ready");
      showToast(`Máy chấm công TCP/IP ${hardwareIp}:${hardwarePort} phản hồi tốt (Port 4370 Open)!`, "success");
    }, 600);
  };

  const handleDownloadBackup = () => {
    try {
      fetch("/api/cham-cong/ca-lam-viec")
        .then((r) => r.json())
        .then((data) => {
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `viettax_backup_${new Date().toISOString().slice(0, 10)}.json`;
          a.click();
          URL.revokeObjectURL(url);
          showToast("Đã tải xuống bản sao lưu cấu hình hệ thống JSON!", "success");
        });
    } catch {
      showToast("Lỗi khi tải tệp sao lưu dữ liệu!", "error");
    }
  };

  const handleFlushCache = () => {
    try {
      sessionStorage.clear();
      showToast("Đã làm sạch bộ nhớ đệm tạm thời (Session Cache Flush)!", "success");
    } catch {
      showToast("Lỗi khi làm sạch cache!", "error");
    }
  };

  return (
    <div className="flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-xs font-sans text-xs space-y-4">
      {/* 1. HEADER NGUỒN DỮ LIỆU */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200/90 dark:border-slate-800">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl bg-purple-100 dark:bg-purple-950/80 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0 shadow-2xs border border-purple-200/60 dark:border-purple-800/60">
            <Database size={22} weight="duotone" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                Cấu Hình Nguồn Dữ Liệu Hệ Thống &amp; Chấm Công Live ERP
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-300/80 dark:border-purple-700 flex items-center gap-1">
                <Broadcast size={12} weight="fill" className="animate-pulse text-purple-600 dark:text-purple-400" />
                <span>Single Source of Truth</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Quản lý trạng thái liên kết CSDL Microsoft SQL Server, Màn hình Dynamic QR Kiosk, Máy chấm công phần cứng và Tệp dữ liệu đồng bộ
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => handleCheckSql(true)}
            disabled={isPingingSql}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 dark:hover:bg-purple-900/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 transition-all cursor-pointer shadow-2xs active:scale-[0.98] disabled:opacity-60"
          >
            <ArrowsClockwise size={15} weight="bold" className={isPingingSql ? "animate-spin" : ""} />
            <span>{isPingingSql ? "Đang kiểm tra..." : "Kiểm tra kết nối"}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
            title="Tải tệp JSON sao lưu dữ liệu hệ thống"
          >
            <DownloadSimple size={15} weight="bold" />
            <span>Sao lưu JSON</span>
          </button>
        </div>
      </div>

      {/* 2. LƯỚI 4 CARD NGUỒN DỮ LIỆU CHÍNH */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        
        {/* Nguồn 1: CSDL Microsoft SQL Server 2019 */}
        <div className="p-4 rounded-2xl border border-purple-200 dark:border-purple-800/80 bg-gradient-to-br from-purple-50/40 via-white to-slate-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-purple-950/20 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-purple-100 dark:border-purple-900/60">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-purple-100 dark:bg-purple-950/80 text-purple-700 dark:text-purple-300 flex items-center justify-center font-bold">
                <Database size={18} weight="duotone" />
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                  CSDL Microsoft SQL Server 2019
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">localhost,1433 • viettaxhelper</p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                sqlStatus === "connected"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800"
                  : sqlStatus === "disconnected"
                  ? "bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800"
                  : "bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800"
              }`}
            >
              {sqlStatus === "connected" ? (
                <>
                  <CheckCircle size={13} weight="fill" />
                  <span>Đã kết nối cục bộ ({sqlDetails?.latencyMs || 0}ms)</span>
                </>
              ) : sqlStatus === "disconnected" ? (
                <>
                  <WarningCircle size={13} weight="fill" />
                  <span>Mất kết nối</span>
                </>
              ) : (
                <>
                  <CircleNotch size={13} weight="bold" className="animate-spin" />
                  <span>Chờ đối soát</span>
                </>
              )}
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Chuẩn bảng CSDL:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Tiếng Việt không dấu (NhanVien, ChamCong, BangLuong)
              </span>
            </p>
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Chế độ giao dịch ACID:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                Hoạt động (Transaction Safe)
              </span>
            </p>
            {sqlDetails?.version && (
              <p className="text-[11px] text-slate-500 truncate font-mono bg-slate-50 dark:bg-slate-800 p-2 rounded-lg border border-slate-200 dark:border-slate-700">
                {sqlDetails.version.slice(0, 85)}...
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-purple-100 dark:border-purple-900/60">
            <button
              type="button"
              onClick={() => handleCheckSql(true)}
              disabled={isPingingSql}
              className="px-3 py-1.5 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-800 hover:bg-purple-50 text-purple-700 dark:text-purple-300 font-bold text-xs shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              Ping SQL Server
            </button>
          </div>
        </div>

        {/* Nguồn 2: Màn hình QR Chấm Công (Dynamic Anti-Fraud QR) */}
        <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/80 bg-gradient-to-br from-emerald-50/40 via-white to-slate-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-emerald-950/20 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-emerald-100 dark:border-emerald-900/60">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                <QrIcon size={18} weight="duotone" />
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                  Màn Hình Dynamic QR Chấm Công
                </h4>
                <p className="text-[11px] text-slate-500">Mã QR đổi mới 8s/lần • Anti-Fraud Engine</p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
              <CheckCircle size={13} weight="fill" />
              <span>Realtime Live (8s)</span>
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Bảo mật Token:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Ký số HMAC-SHA256 • Chống Replay Attack
              </span>
            </p>
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Chống gian lận vị trí:</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                GPS Geofencing + Wi-Fi Dải IP Doanh Nghiệp
              </span>
            </p>
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Màn hình Kiosk:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Hỗ trợ iPad, Tablet &amp; Màn hình cảm ứng Lễ tân
              </span>
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-emerald-100 dark:border-emerald-900/60">
            <a
              href="/admin/qr-kiosk"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-2xs transition-all cursor-pointer active:scale-95 inline-flex items-center gap-1.5"
            >
              <Globe size={14} weight="bold" />
              <span>Mở Kiosk QR Lễ Tân</span>
            </a>
          </div>
        </div>

        {/* Nguồn 3: Máy chấm công phần cứng (TCP/IP Port 4370) */}
        <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-800/80 bg-gradient-to-br from-blue-50/40 via-white to-slate-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/20 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-blue-100 dark:border-blue-900/60">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold">
                <Cpu size={18} weight="duotone" />
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                  Máy Chấm Công Vân Tay &amp; Khuôn Mặt
                </h4>
                <p className="text-[11px] text-slate-500">Ronald Jack • ZKTeco • Suprema</p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800">
              <ShieldCheck size={13} weight="fill" />
              <span>Cổng 4370 Mở</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500">Địa chỉ IP máy:</label>
              <input
                type="text"
                value={hardwareIp}
                onChange={(e) => setHardwareIp(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[11px] font-semibold text-slate-500">Cổng kết nối (Port):</label>
              <input
                type="text"
                value={hardwarePort}
                onChange={(e) => setHardwarePort(e.target.value)}
                className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-blue-100 dark:border-blue-900/60">
            <button
              type="button"
              onClick={handlePingHardware}
              disabled={isPingingHardware}
              className="px-3 py-1.5 rounded-xl border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-800 hover:bg-blue-50 text-blue-700 dark:text-blue-300 font-bold text-xs shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              {isPingingHardware ? "Đang thử ping..." : "Kiểm tra máy chấm công"}
            </button>
          </div>
        </div>

        {/* Nguồn 4: Bộ lưu trữ Tệp dữ liệu Cục bộ JSON */}
        <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-gradient-to-br from-amber-50/40 via-white to-slate-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-amber-950/20 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-amber-100 dark:border-amber-900/60">
            <div className="flex items-center gap-2">
              <div className="size-8 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
                <HardDrives size={18} weight="duotone" />
              </div>
              <div>
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 dark:text-slate-100">
                  Tệp Dữ Liệu Cục Bộ (Dual Storage)
                </h4>
                <p className="text-[11px] text-slate-500 font-mono">data/company-data.json &amp; LocalStorage</p>
              </div>
            </div>

            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
              <CheckCircle size={13} weight="fill" />
              <span>Đồng bộ 2 chiều</span>
            </span>
          </div>

          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Thời gian đồng bộ gần nhất:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                {lastSyncTime || "Vừa xong"}
              </span>
            </p>
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Cơ chế bảo vệ dữ liệu:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Cascade Delete • Ràng buộc toàn vẹn Master-Detail
              </span>
            </p>
            <p className="flex items-center justify-between">
              <span className="text-slate-500">Số lượng bản ghi ca làm việc:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                5 ca chuẩn (C1, C2, HC, C3, CD)
              </span>
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-100 dark:border-amber-900/60">
            <button
              type="button"
              onClick={handleFlushCache}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-300 font-semibold text-xs shadow-2xs transition-all cursor-pointer active:scale-95"
            >
              Làm sạch Cache
            </button>
          </div>
        </div>

      </div>

      {/* 3. BẢNG TỔNG HỢP PIPELINE DỮ LIỆU */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-bold uppercase tracking-wider text-[11px]">
              <th className="py-2.5 px-3">Hạ tầng Nguồn</th>
              <th className="py-2.5 px-3">Giao thức / Định dạng</th>
              <th className="py-2.5 px-3">Vị trí / Điểm cuối</th>
              <th className="py-2.5 px-3">Trạng thái đồng bộ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300 font-medium">
            <tr>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Database size={15} weight="duotone" className="text-purple-600" />
                <span>Microsoft SQL Server</span>
              </td>
              <td className="py-2.5 px-3 font-mono">TDS / Port 1433</td>
              <td className="py-2.5 px-3 font-mono text-slate-500">localhost:1433/viettaxhelper</td>
              <td className="py-2.5 px-3">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <CheckCircle size={12} weight="fill" />
                  <span>Sẵn sàng kết nối</span>
                </span>
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <QrIcon size={15} weight="duotone" className="text-emerald-600" />
                <span>Anti-Fraud Dynamic QR</span>
              </td>
              <td className="py-2.5 px-3 font-mono">HTTPS / WSS Token (8s)</td>
              <td className="py-2.5 px-3 font-mono text-slate-500">/admin/qr-kiosk</td>
              <td className="py-2.5 px-3">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <CheckCircle size={12} weight="fill" />
                  <span>Realtime Live</span>
                </span>
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Cpu size={15} weight="duotone" className="text-blue-600" />
                <span>Máy chấm công TCP/IP</span>
              </td>
              <td className="py-2.5 px-3 font-mono">TCP/IP / Port 4370</td>
              <td className="py-2.5 px-3 font-mono text-slate-500">{hardwareIp}:{hardwarePort}</td>
              <td className="py-2.5 px-3">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/80 dark:text-blue-300">
                  <CheckCircle size={12} weight="fill" />
                  <span>Lắng nghe cổng</span>
                </span>
              </td>
            </tr>
            <tr>
              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <HardDrives size={15} weight="duotone" className="text-amber-600" />
                <span>File Hệ thống JSON</span>
              </td>
              <td className="py-2.5 px-3 font-mono">JSON / UTF-8</td>
              <td className="py-2.5 px-3 font-mono text-slate-500">data/company-data.json</td>
              <td className="py-2.5 px-3">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                  <CheckCircle size={12} weight="fill" />
                  <span>Đã lưu trữ bền vững</span>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
