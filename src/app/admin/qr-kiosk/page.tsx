"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  QrCode,
  Power,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Users,
  ArrowLeft,
  Sparkles,
  Radio,
  Building2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

interface RecentScan {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  department: string;
  time: string;
  date: string;
  scan_type: "CHECK_IN" | "CHECK_OUT";
  status_text: string;
}

export default function AdminQrKioskPage() {
  const { user, loading: authLoading, isAdmin, isSuperAdmin } = useAuth();

  // Trạng thái bật/tắt máy phát mã QR
  const [isActive, setIsActive] = useState<boolean>(true);
  const [token, setToken] = useState<string>("");
  const [kioskId] = useState<string>("kiosk-reception");
  const [countdown, setCountdown] = useState<number>(8);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [recentScans, setRecentScans] = useState<RecentScan[]>([]);
  const [latestScanNotification, setLatestScanNotification] = useState<RecentScan | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [currentDate, setCurrentDate] = useState<string>("");
  const [fetching, setFetching] = useState<boolean>(false);

  const prevScansCountRef = useRef<number>(0);
  const audioContextRef = useRef<AudioContext | null>(null);

  // Phát âm thanh beep bằng Web Audio API
  const playKioskSound = useCallback((type: "beep" | "success" = "success") => {
    if (!soundEnabled) return;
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
      const res = await fetch(`/api/attendance/qr-token?kioskId=${kioskId}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          setToken(data.token);
          setCountdown(8); // Reset bộ đếm lùi 8 giây

          // Kiểm tra xem có lượt quẹt mới không
          if (Array.isArray(data.recentScans)) {
            setRecentScans(data.recentScans);
            if (data.recentScans.length > 0) {
              const latest = data.recentScans[0];
              // Nếu xuất hiện bản ghi mới so với lần trước
              if (
                prevScansCountRef.current > 0 &&
                data.recentScans.length >= prevScansCountRef.current &&
                latest.id !== latestScanNotification?.id
              ) {
                setLatestScanNotification(latest);
                playKioskSound("success");
                // Tự ẩn thông báo sau 5 giây
                setTimeout(() => {
                  setLatestScanNotification((prev) => (prev?.id === latest.id ? null : prev));
                }, 5000);
              }
              prevScansCountRef.current = data.recentScans.length;
            }
          }
        }
      }
    } catch (err) {
      console.warn("Lỗi tải token QR Kiosk:", err);
    } finally {
      setFetching(false);
    }
  }, [isActive, kioskId, latestScanNotification?.id, playKioskSound]);

  // Vòng lặp đếm ngược 8 giây và tự động làm mới mã QR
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
          return 8;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countTimer);
  }, [isActive, fetchNewToken]);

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between selection:bg-emerald-500 selection:text-white relative overflow-hidden font-sans">
      {/* Background Decorative Glow Effects */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-[30rem] h-[30rem] bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* TOP HEADER */}
      <header className="relative z-10 w-full border-b border-slate-800/80 bg-slate-900/60 backdrop-blur-md px-6 py-4 flex items-center justify-between">
        {/* Brand & Kiosk Status */}
        <div className="flex items-center gap-4">
          <Link
            href="/cham-cong"
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-all text-xs font-medium border border-slate-700/60"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Thoát Kiosk</span>
          </Link>

          <div className="h-4 w-px bg-slate-800" />

          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base tracking-tight text-white">VietTax Helper</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 uppercase tracking-wider">
                  Kiosk Lễ Tân 2026
                </span>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isActive ? "bg-emerald-400 animate-pulse" : "bg-slate-500"
                  }`}
                />
                <p className="text-xs text-slate-400">
                  {isActive
                    ? "Đang phát mã Dynamic QR chống gian lận"
                    : "Máy phát mã đang tạm dừng"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Clock Display (Center) */}
        <div className="hidden md:flex flex-col items-center">
          <div className="flex items-center gap-2 text-2xl lg:text-3xl font-mono font-bold text-white tracking-wider">
            <Clock className="w-5 h-5 text-emerald-400" />
            <span>{currentTime || "00:00:00"}</span>
          </div>
          <span className="text-xs text-slate-400 font-medium capitalize mt-0.5">
            {currentDate}
          </span>
        </div>

        {/* Controls & Actions (Right) */}
        <div className="flex items-center gap-3">
          {/* Sound Toggle */}
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? "Tắt âm thanh" : "Bật âm thanh"}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
              soundEnabled
                ? "bg-slate-800 text-emerald-400 border-slate-700 hover:bg-slate-700"
                : "bg-slate-900 text-slate-500 border-slate-800 hover:text-slate-300"
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Thu nhỏ màn hình" : "Toàn màn hình"}
            className="p-2.5 rounded-xl bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-all cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {/* Master Power Button */}
          <button
            onClick={() => setIsActive(!isActive)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer ${
              isActive
                ? "bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30"
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{isActive ? "Tắt Kiosk" : "Bật Kiosk"}</span>
          </button>
        </div>
      </header>

      {/* POPUP NOTIFICATION KHI CÓ NHÂN VIÊN CHECK-IN THÀNH CÔNG */}
      {latestScanNotification && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white px-6 py-3.5 rounded-2xl shadow-2xl shadow-emerald-500/40 border border-emerald-400/40 flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase tracking-wider font-extrabold bg-white/20 px-2 py-0.5 rounded-md">
                  {latestScanNotification.scan_type === "CHECK_IN" ? "Vào ca" : "Ra ca"}
                </span>
                <span className="font-bold text-sm">{latestScanNotification.employee_name}</span>
                <span className="text-xs text-emerald-100">({latestScanNotification.employee_code})</span>
              </div>
              <p className="text-xs text-emerald-100 mt-0.5">
                Chấm công thành công lúc {latestScanNotification.time} • {latestScanNotification.status_text}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* MAIN CONTENT AREA */}
      <main className="relative z-10 flex-1 flex flex-col lg:flex-row items-center justify-center p-6 gap-8 max-w-7xl mx-auto w-full">
        {/* LEFT / CENTER: QR STAGE */}
        <div className="flex-1 flex flex-col items-center justify-center w-full max-w-lg">
          {isActive ? (
            <div className="flex flex-col items-center">
              {/* QR Container with High-tech Target Frame */}
              <div className="relative p-6 rounded-3xl bg-slate-900/80 border border-slate-700/80 shadow-2xl backdrop-blur-xl flex flex-col items-center">
                {/* Target Corners */}
                <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-emerald-400 rounded-tl-lg" />
                <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-emerald-400 rounded-tr-lg" />
                <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-emerald-400 rounded-bl-lg" />
                <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-emerald-400 rounded-br-lg" />

                {/* White Stage for QR (Optimized for High-Speed Camera Scanning) */}
                <div className="p-4 bg-white rounded-2xl shadow-inner relative overflow-hidden">
                  {token ? (
                    <>
                      <QRCodeSVG
                        value={token}
                        size={280}
                        level="H"
                        includeMargin={false}
                        fgColor="#0f172a"
                      />
                      {/* Laser Radar Scan Line Animation */}
                      <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent shadow-[0_0_12px_#10b981] animate-bounce pointer-events-none opacity-80" />
                    </>
                  ) : (
                    <div className="w-[280px] h-[280px] flex flex-col items-center justify-center text-slate-400 gap-3">
                      <RefreshCw className="w-8 h-8 animate-spin text-emerald-600" />
                      <span className="text-xs font-medium text-slate-500">Đang khởi tạo mã...</span>
                    </div>
                  )}
                </div>

                {/* Countdown & Refresh Progress Bar */}
                <div className="w-full mt-5 space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-300 font-medium px-1">
                    <span className="flex items-center gap-1.5 text-emerald-400">
                      <Radio className="w-3.5 h-3.5 animate-pulse" />
                      Mã động tự đổi sau:
                    </span>
                    <span className="font-mono font-bold text-sm text-white bg-slate-800 px-2 py-0.5 rounded-md border border-slate-700">
                      {countdown}s
                    </span>
                  </div>

                  {/* Progress Bar (8s countdown) */}
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
                    <div
                      className="h-full bg-gradient-to-r from-teal-400 to-emerald-500 transition-all duration-1000 ease-linear rounded-full"
                      style={{ width: `${(countdown / 8) * 100}%` }}
                    />
                  </div>
                </div>

                {/* Security Badge */}
                <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-400 bg-slate-800/60 px-3 py-1.5 rounded-full border border-slate-700/50">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Bảo mật HMAC-SHA256 • Chống chụp ảnh gửi từ xa</span>
                </div>
              </div>

              {/* Instructions */}
              <div className="mt-5 text-center space-y-1">
                <p className="text-sm font-semibold text-slate-200">
                  Hướng camera điện thoại vào mã QR để Chấm công
                </p>
                <p className="text-xs text-slate-400">
                  Hệ thống tự động nhận diện Vào ca / Tan ca (Vào đầu - Ra cuối)
                </p>
              </div>
            </div>
          ) : (
            /* KIOSK OFF STATE */
            <div className="p-8 rounded-3xl bg-slate-900/60 border border-slate-800 text-center flex flex-col items-center gap-4 max-w-sm">
              <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center text-slate-500">
                <Power className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-200">Kiosk Đang Tạm Dừng</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Máy phát mã QR chấm công đang tắt để tiết kiệm năng lượng. Nhấn nút bên dưới để kích hoạt.
                </p>
              </div>
              <button
                onClick={() => setIsActive(true)}
                className="mt-2 w-full py-3 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
              >
                Bật Máy Phát Mã QR
              </button>
            </div>
          )}
        </div>

        {/* RIGHT: REALTIME CHECK-IN FEED */}
        <div className="w-full lg:w-96 flex flex-col h-[480px] bg-slate-900/80 rounded-3xl border border-slate-800 p-5 shadow-xl backdrop-blur-md">
          {/* Feed Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-400" />
              <h3 className="font-bold text-sm text-slate-200">Lượt Chấm Công Hôm Nay</h3>
            </div>
            <span className="text-[11px] font-mono bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30">
              {recentScans.length} lượt
            </span>
          </div>

          {/* Feed List */}
          <div className="flex-1 overflow-y-auto mt-3 space-y-2 pr-1 custom-scrollbar">
            {recentScans.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500 gap-2">
                <Clock className="w-8 h-8 stroke-1 text-slate-600" />
                <p className="text-xs">Chưa có lượt quét nào hôm nay qua Kiosk này.</p>
              </div>
            ) : (
              recentScans.map((scan, idx) => (
                <div
                  key={scan.id || idx}
                  className={`p-3 rounded-xl border transition-all ${
                    idx === 0
                      ? "bg-emerald-950/40 border-emerald-500/40 text-emerald-100 shadow-sm"
                      : "bg-slate-800/40 border-slate-800 text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-xs text-white">
                      {scan.employee_name}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        scan.scan_type === "CHECK_IN"
                          ? "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {scan.scan_type === "CHECK_IN" ? "VÀO" : "RA"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
                    <span>{scan.department || "Văn phòng"}</span>
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="text-slate-200 font-bold">{scan.time}</span>
                      <span className="text-[10px] text-emerald-400">({scan.status_text})</span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Feed Footer */}
          <div className="pt-3 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>Thiết bị: {kioskId}</span>
            <span className="text-emerald-500 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
              Trực tiếp
            </span>
          </div>
        </div>
      </main>

      {/* FOOTER BAR */}
      <footer className="relative z-10 w-full border-t border-slate-800/80 bg-slate-900/40 px-6 py-3 text-center text-xs text-slate-500">
        <p>Hệ Thống Chấm Công Thông Minh VietTax 2026 • Chuẩn Doanh Nghiệp Việt Nam • Bảo mật tuyệt đối</p>
      </footer>
    </div>
  );
}
