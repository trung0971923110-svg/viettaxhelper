"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Camera,
  X,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Clock,
  UserCheck,
  Building,
  ShieldCheck,
  ArrowRight,
  Maximize2,
  Scan,
} from "lucide-react";
import { CompanyEmployee } from "@/types/attendance";
import { Html5Qrcode, Html5QrcodeSupportedFormats } from "html5-qrcode";

interface ScanSuccessData {
  scanType: "CHECK_IN" | "CHECK_OUT";
  scanTypeLabel: string;
  employee: {
    id: string;
    code: string;
    name: string;
    department: string;
    position?: string;
  };
  time: string;
  date: string;
  statusText: string;
  statusType: "on_time" | "late" | "early_leave";
  message: string;
  logId?: string;
}

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: {
    id: string;
    username: string;
    employee_code?: string;
    full_name?: string;
  } | null;
  employees?: CompanyEmployee[];
  onAttendanceSuccess?: () => void;
}

export default function QrScannerModal({
  isOpen,
  onClose,
  currentUser,
  employees = [],
  onAttendanceSuccess,
}: QrScannerModalProps) {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [scanDetected, setScanDetected] = useState<boolean>(false);
  const [scanResult, setScanResult] = useState<ScanSuccessData | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Chọn nhân viên chấm công (mặc định là người đang đăng nhập hoặc chọn từ danh sách)
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    currentUser?.id || (employees.length > 0 ? employees[0].id : "")
  );

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const isProcessingLockRef = useRef<boolean>(false);
  const lastScanTimestampRef = useRef<number>(0);
  const lastScannedTokenRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const containerId = "html5qr-camera-viewport";

  // Cập nhật selectedEmpId khi currentUser thay đổi
  useEffect(() => {
    if (currentUser?.id) {
      setSelectedEmpId(currentUser.id);
    } else if (employees.length > 0 && !selectedEmpId) {
      setSelectedEmpId(employees[0].id);
    }
  }, [currentUser, employees, selectedEmpId]);

  // Phát âm thanh tiếng "Tít" bằng Web Audio API
  const playBeep = useCallback((type: "success" | "error" = "success") => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      if (type === "success") {
        // Âm thanh báo thành công: 2 tone 880Hz -> 1320Hz rất vui tai
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else {
        // Âm thanh cảnh báo lỗi
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(220, ctx.currentTime);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      }
    } catch (e) {
      console.warn("Audio playback error:", e);
    }
  }, []);

  // Xử lý gửi mã QR lên backend
  const handleTokenScanned = useCallback(
    async (decodedText: string) => {
      const now = Date.now();
      // Khóa đồng bộ tức thì (Synchronous Ref Lock): Chặn 100% các frame tiếp theo từ camera
      if (isProcessingLockRef.current) return;
      if (now - lastScanTimestampRef.current < 2500) return;
      if (lastScannedTokenRef.current === decodedText && now - lastScanTimestampRef.current < 8000) return;

      isProcessingLockRef.current = true;
      lastScanTimestampRef.current = now;
      lastScannedTokenRef.current = decodedText;
      setIsProcessing(true);
      setScanDetected(true);
      playBeep("success");

      // Rung haptic nếu thiết bị hỗ trợ
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([40]);
        } catch {}
      }

      // Giữ camera stream tiếp tục chạy để hình ảnh không bị giật/đơ khung hình

      try {
        const emp = employees.find((e) => e.id === selectedEmpId);
        const res = await fetch("/api/attendance/scan-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: decodedText,
            employeeId: emp?.id || currentUser?.id,
            employeeCode: emp?.employee_code || currentUser?.employee_code,
          }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          setScanResult(data);
          setErrorMessage(null);
          if (onAttendanceSuccess) {
            onAttendanceSuccess();
          }
        } else {
          setErrorMessage(data.error || "Mã QR không hợp lệ hoặc đã hết hạn!");
          playBeep("error");
          setScanDetected(false);
        }
      } catch (err: unknown) {
        setErrorMessage((err instanceof Error ? err.message : undefined) || "Lỗi kết nối máy chủ khi xử lý chấm công");
        playBeep("error");
        setScanDetected(false);
      } finally {
        setTimeout(() => {
          isProcessingLockRef.current = false;
          setIsProcessing(false);
          setScanDetected(false);
        }, 1500);
      }
    },
    [currentUser, employees, onAttendanceSuccess, playBeep, selectedEmpId]
  );

  // Khởi động Camera khi mở Modal
  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      setCameraActive(false);

      if (scannerRef.current) {
        try {
          if (scannerRef.current.isScanning) {
            await scannerRef.current.stop();
          }
        } catch {}
      }

      // Tạo đối tượng Scanner mới với BarcodeDetector tăng tốc phần cứng Native
      const scanner = new Html5Qrcode(containerId, {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
      });
      scannerRef.current = scanner;

      // Cấu hình 25 FPS và tỷ lệ quét phản hồi theo khung nhìn
      const config = {
        fps: 25,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const edge = Math.floor(minEdge * 0.82);
          return { width: edge, height: edge };
        },
        aspectRatio: 1.0,
      };

      // Ưu tiên camera sau (facingMode: environment)
      await scanner.start(
        { facingMode: "environment" },
        config,
        (decodedText) => {
          handleTokenScanned(decodedText);
        },
        () => {
          // Bỏ qua frame không có QR để giữ fps mượt mà
        }
      );

      setCameraActive(true);
    } catch (err: unknown) {
      console.warn("Lỗi mở camera:", err);
      setCameraError(
        "Không thể truy cập camera. Vui lòng cấp quyền cho trình duyệt hoặc kiểm tra thiết bị của bạn."
      );
      setCameraActive(false);
    }
  }, [handleTokenScanned]);

  // Tắt camera khi đóng modal
  const stopCamera = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
      } catch {}
      scannerRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    if (isOpen && !scanResult) {
      // Đợi DOM render viewport
      const timer = setTimeout(() => {
        startCamera();
      }, 250);
      return () => {
        clearTimeout(timer);
        stopCamera();
      };
    } else {
      stopCamera();
    }
  }, [isOpen, scanResult, startCamera, stopCamera]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <style jsx global>{`
        #html5qr-camera-viewport {
          position: relative !important;
          width: 100% !important;
          height: 100% !important;
          overflow: hidden !important;
          border: none !important;
        }
        #html5qr-camera-viewport video {
          object-fit: cover !important;
          width: 100% !important;
          height: 100% !important;
          border-radius: 1.5rem !important;
        }
        #html5qr-camera-viewport img[alt="Info icon"] {
          display: none !important;
        }
        @keyframes smoothVerticalScan {
          0% {
            top: 6%;
            opacity: 0.85;
          }
          50% {
            opacity: 1;
          }
          100% {
            top: 94%;
            opacity: 0.85;
          }
        }
        .smooth-vertical-laser {
          position: absolute;
          left: 8%;
          right: 8%;
          height: 2px;
          border-radius: 9999px;
          background: linear-gradient(90deg, transparent, #10b981 15%, #34d399 50%, #10b981 85%, transparent);
          box-shadow: 0 0 12px #10b981, 0 0 4px #34d399;
          animation: smoothVerticalScan 2s ease-in-out infinite alternate;
        }
      `}</style>

      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* MODAL HEADER */}
        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Scan className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-800 dark:text-slate-100 flex items-center gap-2">
                Quét Mã QR Chấm Công
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Dynamic QR
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hướng camera về phía màn hình QR chấm công để chấm công
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-6 flex flex-col items-center">
          {/* TRƯỜNG HỢP 1: ĐÃ QUÉT THÀNH CÔNG -> HIỂN THỊ KẾT QUẢ ĐẸP MẮT */}
          {scanResult ? (
            <div className="w-full flex flex-col items-center text-center py-4 space-y-5 animate-in zoom-in-95 duration-200">
              {/* Celebration Icon */}
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-xl shadow-emerald-500/20 border-2 border-emerald-500/30">
                  <CheckCircle2 className="w-10 h-10" />
                </div>
                <div className="absolute -top-1 -right-1 bg-amber-400 text-slate-900 rounded-full p-1.5 shadow-md">
                  <Sparkles className="w-3.5 h-3.5 fill-current" />
                </div>
              </div>

              <div>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-2 ${
                    scanResult.scanType === "CHECK_IN"
                      ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                      : "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                  }`}
                >
                  Chấm Công {scanResult.scanTypeLabel} Thành Công
                </span>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {scanResult.employee.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Mã NV: <strong className="text-slate-700 dark:text-slate-300">{scanResult.employee.code}</strong> • {scanResult.employee.department}
                </p>
              </div>

              {/* Time & Status Card */}
              <div className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-4 flex items-center justify-around">
                <div className="text-center">
                  <span className="text-[11px] text-slate-400 font-medium block">Thời gian</span>
                  <div className="flex items-center justify-center gap-1.5 mt-0.5 text-slate-800 dark:text-slate-100 font-mono font-bold text-lg">
                    <Clock className="w-4 h-4 text-emerald-500" />
                    <span>{scanResult.time}</span>
                  </div>
                </div>

                <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />

                <div className="text-center">
                  <span className="text-[11px] text-slate-400 font-medium block">Trạng thái</span>
                  <span
                    className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                      scanResult.statusType === "on_time"
                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300"
                        : scanResult.statusType === "late"
                        ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300"
                        : "bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {scanResult.statusText}
                  </span>
                </div>

                <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />

                <div className="text-center">
                  <span className="text-[11px] text-slate-400 font-medium block">Ngày</span>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 mt-0.5 block">
                    {scanResult.date}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400">
                ✅ Đã đồng bộ tức thì vào <strong>Dữ liệu vào/ra</strong> và <strong>Bảng tổng hợp công tháng</strong>.
              </p>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 w-full pt-2">
                <button
                  onClick={() => {
                    setScanResult(null);
                    setErrorMessage(null);
                    startCamera();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Quét tiếp</span>
                </button>

                <button
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Hoàn tất</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            /* TRƯỜNG HỢP 2: ĐANG BẬT CAMERA QUÉT */
            <div className="w-full flex flex-col items-center space-y-4">
              {/* Chọn nhân viên nếu là quản lý/HR */}
              {employees.length > 0 && (
                <div className="w-full">
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Nhân viên chấm công:
                  </label>
                  <select
                    value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.employee_code} - {emp.full_name} ({emp.department || "Văn phòng"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Viewport Camera HTML5 */}
              <div className="relative w-full max-w-[340px] aspect-square bg-slate-900 rounded-3xl overflow-hidden border-2 border-slate-700/80 shadow-inner flex items-center justify-center">
                {/* ID element cho html5-qrcode */}
                <div id={containerId} className="w-full h-full object-cover" />

                {/* Khung ngắm quét QR (Target Viewport) - Mượt mà không chớp */}
                <div
                  className={`absolute inset-8 pointer-events-none rounded-2xl transition-all duration-300 ${
                    scanDetected
                      ? "border-2 border-emerald-400 shadow-[0_0_24px_rgba(52,211,153,0.6)]"
                      : "border-2 border-emerald-400/40"
                  }`}
                >
                  {/* Corner Targets */}
                  <div className="absolute top-0 left-0 w-6 h-6 border-t-2 border-l-2 border-emerald-400 rounded-tl-md" />
                  <div className="absolute top-0 right-0 w-6 h-6 border-t-2 border-r-2 border-emerald-400 rounded-tr-md" />
                  <div className="absolute bottom-0 left-0 w-6 h-6 border-b-2 border-l-2 border-emerald-400 rounded-bl-md" />
                  <div className="absolute bottom-0 right-0 w-6 h-6 border-b-2 border-r-2 border-emerald-400 rounded-br-md" />

                  {/* Tia laser quét lướt êm dịu, không chớp tắt */}
                  {!isProcessing && !scanDetected && (
                    <div className="smooth-vertical-laser" />
                  )}
                </div>

                {/* Overlay khi đang đối soát kết quả */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] flex flex-col items-center justify-center text-white gap-2 z-20 animate-in fade-in duration-150">
                    <div className="w-9 h-9 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-bold text-emerald-200">Đang đối soát & ghi nhận...</span>
                  </div>
                )}

                {/* Thông báo lỗi camera */}
                {cameraError && (
                  <div className="absolute inset-0 bg-slate-900 p-6 flex flex-col items-center justify-center text-center z-10 text-slate-300 gap-3">
                    <Camera className="w-10 h-10 text-rose-500" />
                    <p className="text-xs leading-relaxed">{cameraError}</p>
                    <button
                      onClick={startCamera}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                    >
                      Thử lại Camera
                    </button>
                  </div>
                )}
              </div>

              {/* Thông báo lỗi quét mã (hết hạn / sai mã) */}
              {errorMessage && (
                <div className="w-full p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 flex items-start gap-2.5 text-xs animate-in slide-in-from-top-1">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-bold">Chưa thể ghi nhận chấm công:</p>
                    <p className="mt-0.5">{errorMessage}</p>
                  </div>
                  <button
                    onClick={() => {
                      setErrorMessage(null);
                      setScanDetected(false);
                      isProcessingLockRef.current = false;
                      setIsProcessing(false);
                    }}
                    className="p-1 text-rose-500 hover:text-rose-700"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Hướng dẫn ngắn */}
              <div className="text-center space-y-1">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Căn chỉnh mã QR trên màn hình kiosk vào giữa khung ngắm
                </p>
                <p className="text-[11px] text-slate-400">
                  Mã QR đổi liên tục mỗi 30 giây để chống gian lận. Quét ngay khi mã hiển thị.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
