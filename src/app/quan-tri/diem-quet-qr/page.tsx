"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  ShieldCheck,
  Clock,
  ArrowLeft,
  AlertCircle,
  RefreshCw,
  PauseCircle,
  PlayCircle,
  Camera,
} from "lucide-react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { HieuUngNenSieuCongNghe } from "@/components/cham-cong/hieu-ung-nen-sieu-cong-nghe";
import { CanhHudTrai, CanhHudPhai } from "@/components/cham-cong/canh-hud-sieu-cong-nghe";

export default function AdminQrKioskPage() {
  const { loading: authLoading, isAdmin, isSuperAdmin } = useAuth();

  // Trạng thái bật/tạm dừng máy phát mã QR
  const [isActive, setIsActive] = useState<boolean>(true);
  const [token, setToken] = useState<string>("");
  const [kioskId] = useState<string>("kiosk-reception");
  const [countdown, setCountdown] = useState<number>(10);
  const [refreshDuration, setRefreshDuration] = useState<number>(10);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [currentDate, setCurrentDate] = useState<string>("");
  const [, setFetching] = useState<boolean>(false);

  // Popup xác nhận an toàn khi bấm tạm dừng
  const [showPauseConfirmModal, setShowPauseConfirmModal] = useState<boolean>(false);

  const prevScansCountRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const lastKioskSoundTimestampRef = useRef<number>(0);

  // Phát âm thanh beep bằng Web Audio API (Có debounce chống lặp tiếng)
  const playKioskSound = useCallback((type: "beep" | "success" = "success") => {
    if (!soundEnabled) return;
    const now = Date.now();
    // Chặn âm thanh phát dồn dập trong vòng 2.5 giây
    if (now - lastKioskSoundTimestampRef.current < 2500) return;
    lastKioskSoundTimestampRef.current = now;

    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtx();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      if (type === "success") {
        // Âm thanh báo thành công 2 tone ngọt ngào (880Hz -> 1320Hz)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.22);
      } else {
        // Beep nhẹ khi đổi mã
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, ctx.currentTime);
        gain.gain.setValueAtTime(0.05, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      }
    } catch (e) {
      console.warn("Audio Context init error:", e);
    }
  }, [soundEnabled]);

  // Đồng hồ hiển thị thời gian thực theo múi giờ Việt Nam
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const timeStr = new Intl.DateTimeFormat("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).format(now);

      const dateStr = new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(now);

      setCurrentTime(timeStr);
      setCurrentDate(dateStr);
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Lấy mã QR token mới từ API
  const fetchNewToken = useCallback(async () => {
    if (!isActive) return;
    try {
      setFetching(true);
      const res = await fetch(`/api/cham-cong/ma-xac-thuc-qr?kioskId=${kioskId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json().catch(() => null);
        if (data?.token) {
          setToken(data.token);
          const refreshSec = data.refreshInterval ? Math.floor(data.refreshInterval / 1000) : 10;
          setRefreshDuration(refreshSec);
          setCountdown(refreshSec);

          // Phát âm thanh khi có lượt quét mới thành công
          if (Array.isArray(data.recentScans) && data.recentScans.length > 0) {
            if (
              prevScansCountRef.current > 0 &&
              data.recentScans.length > prevScansCountRef.current
            ) {
              playKioskSound("success");
            }
            prevScansCountRef.current = data.recentScans.length;
          }
        }
      } else {
        console.warn("Không thể tải mã QR động:", res.status);
      }
    } catch (err) {
      console.warn("Lỗi tải token QR Kiosk:", err);
    } finally {
      setFetching(false);
    }
  }, [isActive, kioskId, playKioskSound]);

  // Vòng lặp đếm ngược và tự động làm mới mã QR
  useEffect(() => {
    if (!isActive) {
      setToken("");
      return;
    }

    // Lần đầu fetch token ngay lập tức
    fetchNewToken();

    // Timer đếm ngược mỗi 1 giây
    const countTimer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchNewToken();
          return refreshDuration;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countTimer);
  }, [isActive, fetchNewToken, refreshDuration]);

  // Xử lý bật/tắt toàn màn hình
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  // Chặn tài khoản nhân viên thông thường xem mã QR kiosk
  if (!authLoading && !isAdmin && !isSuperAdmin) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center text-white font-sans">
        <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center mb-4">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold mb-2">Tài khoản không có quyền phát mã</h1>
        <p className="text-xs text-slate-400 max-w-sm mb-6 leading-relaxed">
          Tài khoản nhân viên chỉ có thể quét mã để chấm công, không thể xem hoặc phát mã QR Chấm Công của công ty. Vui lòng mở chức năng Quét mã trên điện thoại.
        </p>
        <Link
          href="/cham-cong"
          className="min-h-[44px] px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-blue-600/30 flex items-center justify-center"
        >
          Quay lại hệ thống Chấm công
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full max-w-full bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white relative overflow-x-hidden overflow-y-auto font-sans">
      {/* HIỆU ỨNG NỀN ĐỘNG CHỦ ĐỀ SIÊU CÔNG NGHỆ (CYBER MATRIX + RADAR HOLOGRAM + PARTICLES) */}
      <HieuUngNenSieuCongNghe />

      {/* LỚP ĐỒ HỌA NỀN ẨN SIÊU CÔNG NGHỆ KHỔ LỚN (ISOMETRIC CLOUD & QUANTUM CIRCUIT) */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none">
        <CanhHudTrai />
        <CanhHudPhai />
      </div>

      {/* KEYFRAMES TIA QUÉT LASER SINH TRẮC HỌC */}
      <style jsx global>{`
        @keyframes laserScanPulse {
          0% {
            top: 2%;
            opacity: 0.35;
          }
          15% {
            opacity: 0.95;
          }
          50% {
            top: 96%;
            opacity: 1;
          }
          85% {
            opacity: 0.95;
          }
          100% {
            top: 2%;
            opacity: 0.35;
          }
        }
        .animate-laser-scan {
          animation: laserScanPulse 3s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }
        @keyframes hudPulseBar {
          0% {
            transform: scaleY(0.25);
            opacity: 0.45;
          }
          50% {
            transform: scaleY(1);
            opacity: 1;
          }
          100% {
            transform: scaleY(0.35);
            opacity: 0.55;
          }
        }
      `}</style>

      {/* TOP HEADER THIẾT KẾ LẠI CHO CẢ MOBILE & DESKTOP */}
      <header className="relative z-10 w-full max-w-full min-w-0 border-b border-slate-800/80 bg-slate-900/80 backdrop-blur-md px-3 sm:px-6 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
        {/* Hàng 1: Nút Quay lại, Logo Phân hệ & Trạng thái */}
        <div className="flex items-center justify-between gap-2 w-full sm:w-auto min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <Link
              href="/cham-cong"
              className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-200 hover:text-white transition-all text-xs font-bold border border-slate-700/60 flex items-center justify-center gap-1.5 shrink-0 cursor-pointer shadow-xs"
              title="Quay lại hệ thống Chấm công"
              aria-label="Quay lại hệ thống Chấm công"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Quay lại</span>
            </Link>

            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 flex items-center justify-center shadow-[0_4px_20px_rgba(16,185,129,0.38)] shrink-0 border border-emerald-400/40">
                <QrCode className="w-5 h-5 sm:w-6 sm:h-6 text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                  <span className="font-black text-sm sm:text-xl tracking-tight leading-none text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]">
                    VietTax<span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-300 bg-clip-text text-transparent font-black drop-shadow-[0_0_20px_rgba(52,211,153,0.65)]">Helper</span>
                  </span>
                  <span className="hidden min-[420px]:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10.5px] font-black font-mono tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 shadow-[0_0_12px_rgba(16,185,129,0.3)] shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]" />
                    <span>QR KIOSK 2026</span>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      isActive ? "bg-emerald-400 animate-pulse shadow-[0_0_6px_#34d399]" : "bg-amber-400"
                    }`}
                  />
                  <p className="text-[11px] sm:text-xs font-semibold text-slate-300 truncate block max-w-full">
                    {isActive
                      ? "Điểm phát mã bảo mật trực tuyến • Live Cloud Sync"
                      : "Điểm phát mã đang tạm dừng"}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Đồng hồ Server hiển thị rõ nét trên Mobile */}
          <div className="sm:hidden flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-950/90 border border-slate-800 font-mono text-[11px] font-bold text-emerald-400 shadow-inner shrink-0">
            <Clock className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
            <span className="tabular-nums">{currentTime || "00:00:00"}</span>
          </div>
        </div>

        {/* Live Clock Display ở trung tâm (Desktop / Tablet) */}
        <div className="hidden sm:flex flex-col items-center">
          <div className="flex items-center gap-2 text-xl lg:text-2xl font-mono font-bold text-white tracking-wider bg-slate-950/60 px-4 py-1 rounded-xl border border-slate-800/80 shadow-inner">
            <Clock className="w-4 h-4 text-emerald-400 animate-pulse" />
            <span className="tabular-nums">{currentTime || "00:00:00"}</span>
          </div>
          <span className="text-[11px] text-slate-400 font-medium capitalize mt-1">
            {currentDate}
          </span>
        </div>

        {/* Hàng nút điều khiển (Đạt chuẩn touch target >= 44x44px) */}
        <div className="flex items-center justify-end gap-2 w-full sm:w-auto">
          {/* Nút Âm thanh */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? "Tắt âm thanh thông báo" : "Bật âm thanh thông báo"}
            className={`min-h-[44px] min-w-[44px] p-2.5 rounded-xl border transition-all flex items-center justify-center cursor-pointer ${
              soundEnabled
                ? "bg-slate-800 text-emerald-400 border-slate-700 hover:bg-slate-700"
                : "bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300"
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Nút Toàn màn hình (Desktop) */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Thu nhỏ màn hình" : "Toàn màn hình Kiosk"}
            className="min-h-[44px] min-w-[44px] p-2.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all items-center justify-center cursor-pointer hidden md:flex"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Nút Tạm dừng / Kích hoạt QR an toàn */}
          {isActive ? (
            <button
              onClick={() => setShowPauseConfirmModal(true)}
              title="Tạm dừng điểm phát mã QR"
              className="min-h-[44px] flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 cursor-pointer shadow-xs"
            >
              <PauseCircle className="w-4 h-4 text-amber-400" />
              <span>Tạm dừng</span>
            </button>
          ) : (
            <button
              onClick={() => setIsActive(true)}
              title="Kích hoạt phát mã QR"
              className="min-h-[44px] flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/30 cursor-pointer"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Kích hoạt QR</span>
            </button>
          )}
        </div>
      </header>

      {/* MAIN CONTENT AREA: MÃ QR TRUNG TÂM PHÓNG TO NỔI BẬT TRÊN NỀN ẨN SIÊU CÔNG NGHỆ */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto w-full">
        {isActive ? (
          <div className="flex flex-col items-center w-full max-w-lg md:max-w-xl min-w-0">
            {/* KHUNG QR LỚN SIÊU CÔNG NGHỆ */}
            <div className="relative p-6 sm:p-8 md:p-9 rounded-3xl bg-slate-900/90 border border-emerald-500/35 shadow-[0_0_55px_rgba(16,185,129,0.2)] backdrop-blur-2xl flex flex-col items-center w-full">
              {/* Cyber HUD Badge Top */}
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-slate-950 border border-emerald-500/40 text-[9.5px] font-mono font-bold text-emerald-400 uppercase tracking-widest shadow-[0_0_15px_rgba(16,185,129,0.3)] flex items-center gap-2 shrink-0 z-20">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>BIOMETRIC_SCANNER // ACTIVE</span>
              </div>

              {/* Target Corners with High-tech Glow */}
              <div className="absolute top-3 left-3 w-7 h-7 border-t-2 border-l-2 border-emerald-400 rounded-tl-xl shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
              <div className="absolute top-3 right-3 w-7 h-7 border-t-2 border-r-2 border-emerald-400 rounded-tr-xl shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
              <div className="absolute bottom-3 left-3 w-7 h-7 border-b-2 border-l-2 border-emerald-400 rounded-bl-xl shadow-[0_0_10px_rgba(52,211,153,0.7)]" />
              <div className="absolute bottom-3 right-3 w-7 h-7 border-b-2 border-r-2 border-emerald-400 rounded-br-xl shadow-[0_0_10px_rgba(52,211,153,0.7)]" />

              {/* Khung trắng hiển thị mã QR nét cao phóng to kèm Tia Laser Quét */}
              <div className="p-4 sm:p-5 md:p-6 bg-white rounded-3xl shadow-2xl relative overflow-hidden flex items-center justify-center border-4 border-emerald-400/30">
                {/* Tia Laser Quét Sinh Trắc Học Di Chuyển Liên Tục */}
                <div className="absolute inset-x-0 h-1.5 bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_16px_#10b981,0_0_30px_#34d399] animate-laser-scan pointer-events-none z-10" />

                {token ? (
                  <div className="p-1 sm:p-2">
                    <QRCodeSVG
                      value={token}
                      size={340}
                      level="M"
                      includeMargin={false}
                      fgColor="#000000"
                      className="w-[220px] h-[220px] min-[400px]:w-[250px] min-[400px]:h-[250px] sm:w-[320px] sm:h-[320px] md:w-[350px] md:h-[350px]"
                    />
                  </div>
                ) : (
                  <div className="w-[220px] h-[220px] min-[400px]:w-[250px] min-[400px]:h-[250px] sm:w-[320px] sm:h-[320px] md:w-[350px] md:h-[350px] flex flex-col items-center justify-center text-slate-400 gap-3">
                    <RefreshCw className="w-10 h-10 animate-spin text-emerald-600" />
                    <span className="text-xs font-medium text-slate-500 font-mono">Đang khởi tạo mã bảo mật...</span>
                  </div>
                )}
              </div>

              {/* Thanh tiến trình đếm ngược lớn & sắc nét */}
              <div className="w-full mt-6 space-y-2.5 max-w-md">
                <div className="flex items-center justify-between text-xs sm:text-sm text-slate-300 font-medium px-1">
                  <span className="flex items-center gap-1.5 text-emerald-400">
                    <Clock className="w-4 h-4" />
                    Mã động tự hủy sau:
                  </span>
                  <span className="font-mono font-bold text-sm sm:text-base text-white bg-slate-800 px-2.5 py-0.5 rounded-lg border border-slate-700 tabular-nums">
                    {countdown}s
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
                  <div
                    className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-1000 ease-linear rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, (countdown / refreshDuration) * 100))}%` }}
                  />
                </div>
              </div>

              {/* Huy hiệu bảo mật chuẩn hóa */}
              <div className="mt-5 flex items-center gap-2 text-xs text-slate-300 bg-slate-800/80 px-4 py-2 rounded-full border border-slate-700/60 text-center shadow-sm">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Mã QR bảo mật động • Tự hủy sau khi quét • Chống gian lận</span>
              </div>
            </div>

            {/* Hướng dẫn nhân viên */}
            <div className="mt-5 text-center space-y-1.5">
              <p className="text-sm sm:text-base font-bold text-slate-100">
                Hướng camera điện thoại vào mã QR để Chấm công
              </p>
              <p className="text-xs text-slate-400">
                Hệ thống tự động nhận diện Vào ca / Tan ca (Vào đầu - Ra cuối)
              </p>
            </div>

            {/* Nút tác vụ nhanh cho Admin (Điểm danh khẩn cấp) */}
            <Link
              href="/cham-cong"
              className="mt-4 min-h-[44px] w-full max-w-md flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-800 text-xs font-bold transition-all shadow-md cursor-pointer"
            >
              <Camera className="w-4 h-4 text-emerald-400" />
              <span>Về Bảng chấm công &amp; Quét mã điểm danh</span>
            </Link>
          </div>
        ) : (
          /* TRẠNG THÁI KIOSK TẠM DỪNG */
          <div className="flex flex-col items-center justify-center p-8 sm:p-10 rounded-3xl bg-slate-900/60 border border-slate-800 text-center max-w-md mx-auto w-full">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mb-4">
              <PauseCircle className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-200">Điểm Quét QR Đang Tạm Dừng</h3>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Máy phát mã QR chấm công đang tạm dừng. Nhân viên sẽ không thể quét mã cho đến khi bạn kích hoạt lại.
              </p>
            </div>
            <button
              onClick={() => setIsActive(true)}
              className="mt-5 min-h-[44px] w-full py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <PlayCircle className="w-4 h-4" />
              <span>Kích Hoạt Lại Máy Phát Mã QR</span>
            </button>
          </div>
        )}
      </main>

      {/* POPUP XÁC NHẬN AN TOÀN TRƯỚC KHI TẠM DỪNG */}
      {showPauseConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-6 max-w-sm w-full shadow-2xl flex flex-col items-center text-center animate-in fade-in zoom-in-95 duration-150">
            <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center mb-4">
              <PauseCircle className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-white mb-2">
              Xác nhận tạm dừng Kiosk?
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-6">
              Khi bạn tạm dừng, máy sẽ ngừng phát mã QR động. Nhân viên tại sảnh sẽ không thể quét mã để chấm công cho đến khi bạn kích hoạt lại.
            </p>
            <div className="grid grid-cols-2 gap-3 w-full">
              <button
                onClick={() => setShowPauseConfirmModal(false)}
                className="min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold border border-slate-700 transition-all cursor-pointer flex items-center justify-center"
              >
                Hủy bỏ
              </button>
              <button
                onClick={() => {
                  setIsActive(false);
                  setShowPauseConfirmModal(false);
                }}
                className="min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-md shadow-amber-600/30 transition-all cursor-pointer flex items-center justify-center"
              >
                Tạm dừng ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOOTER BAR */}
      <footer className="relative z-10 w-full border-t border-slate-800/80 bg-slate-900/40 px-6 py-3 text-center text-xs text-slate-500">
        <p>Hệ Thống Chấm Công Thông Minh VietTax 2026 • Chuẩn Doanh Nghiệp Việt Nam • Bảo mật tuyệt đối</p>
      </footer>
    </div>
  );
}