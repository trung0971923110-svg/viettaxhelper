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
  Scan,
  RefreshCw,
  Flashlight,
  FlashlightOff,
} from "lucide-react";
import { CompanyEmployee } from "@/types/cham-cong";
import jsQR from "jsqr";
import {
  MultiFormatReader,
  BarcodeFormat,
  DecodeHintType,
  RGBLuminanceSource,
  BinaryBitmap,
  HybridBinarizer,
} from "@zxing/library";

interface ScanSuccessData {
  success: boolean;
  alreadyProcessed?: boolean;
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

  // Zalo/WeChat Pro Features: Đèn Flash & Khả năng Thu phóng (Zoom)
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchActive, setTorchActive] = useState<boolean>(false);
  const [zoomSupported, setZoomSupported] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(1);
  const [maxZoom, setMaxZoom] = useState<number>(1);

  // Chọn nhân viên chấm công (mặc định là người đang đăng nhập hoặc chọn từ danh sách)
  const [selectedEmpId, setSelectedEmpId] = useState<string>(
    currentUser?.id || (employees.length > 0 ? employees[0].id : "")
  );

  // Camera & Scanner refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Đồng bộ props và state động vào Refs để tránh re-render trigger lại lifecycle máy ảnh
  const employeesRef = useRef(employees);
  employeesRef.current = employees;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const selectedEmpIdRef = useRef(selectedEmpId);
  selectedEmpIdRef.current = selectedEmpId;
  const onAttendanceSuccessRef = useRef(onAttendanceSuccess);
  onAttendanceSuccessRef.current = onAttendanceSuccess;
  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;

  // Cờ kiểm soát trạng thái khởi động & vòng lặp quét
  const isStartingRef = useRef<boolean>(false);
  const scanLoopRef = useRef<() => void>(() => {});
  const handleTokenScannedRef = useRef<(token: string) => Promise<void>>(() => Promise.resolve());

  // Khóa chống quét nhiều lần liên tiếp & chống phát âm thanh tút tút dồn dập
  const isScanningLockedRef = useRef<boolean>(false);
  const lastScanTimestampRef = useRef<number>(0);
  const lastBeepTimestampRef = useRef<number>(0);
  const lastScannedTokenRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Hàm bật/tắt đèn Flash (chuẩn Zalo khi quét trong phòng tối/thiếu sáng)
  const toggleTorch = useCallback(async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextTorch = !torchActive;
      await (track as unknown as { applyConstraints: (c: unknown) => Promise<void> }).applyConstraints({
        advanced: [{ torch: nextTorch }],
      });
      setTorchActive(nextTorch);
    } catch (e) {
      console.warn("[Torch] Không thể thay đổi trạng thái đèn flash:", e);
    }
  }, [torchActive]);

  // Hàm điều chỉnh Zoom (Phần cứng nếu có hoặc kỹ thuật số)
  const applyZoom = useCallback(async (zoomVal: number) => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      await (track as unknown as { applyConstraints: (c: unknown) => Promise<void> }).applyConstraints({
        advanced: [{ zoom: zoomVal }],
      });
      setCurrentZoom(zoomVal);
    } catch {}
  }, []);

  // Cập nhật selectedEmpId khi currentUser thay đổi
  useEffect(() => {
    if (currentUser?.id) {
      setSelectedEmpId(currentUser.id);
    } else if (employees.length > 0 && !selectedEmpId) {
      setSelectedEmpId(employees[0].id);
    }
  }, [currentUser, employees, selectedEmpId]);

  // Phát âm thanh tiếng "Tít" duy nhất 1 lần (Có debounce chống lặp tiếng tút tút)
  const playBeep = useCallback((type: "success" | "error" = "success") => {
    const now = Date.now();
    // Chặn triệt để hiện tượng kêu tút tút liên tục: Tối thiểu 2.5 giây mới được phát lại âm thanh
    if (now - lastBeepTimestampRef.current < 2500) return;
    lastBeepTimestampRef.current = now;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      if (type === "success") {
        // Âm thanh báo thành công: 1 tone ngọt ngào dịu êm (880Hz -> 1320Hz trong 150ms)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.18);
      } else {
        // Âm thanh cảnh báo lỗi nhẹ nhàng, không gây chói tai
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      }
    } catch {
      // Bỏ qua nếu trình duyệt chặn autoplay
    }
  }, []);

  // Tắt toàn bộ camera và dọn dẹp tài nguyên (Hàm ổn định 100%, không re-create)
  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      streamRef.current = null;
    }

    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {}
    }

    setCameraActive(false);
    setTorchActive(false);
    setTorchSupported(false);
    setZoomSupported(false);
  }, []);

  // Xử lý gửi mã QR lên backend (Sử dụng refs, hoàn toàn tách biệt khỏi lifecycle máy ảnh)
  const handleTokenScanned = useCallback(
    async (decodedText: string) => {
      const now = Date.now();

      // Khóa đồng bộ tức thì: Nếu đã khóa hoặc vừa quét thì bỏ qua ngay lập tức
      if (isScanningLockedRef.current) return;
      if (now - lastScanTimestampRef.current < 3000) return;
      if (lastScannedTokenRef.current === decodedText && now - lastScanTimestampRef.current < 10000) {
        return;
      }

      // Khóa ngay lập tức, ngưng quét frame mới
      isScanningLockedRef.current = true;
      lastScanTimestampRef.current = now;
      lastScannedTokenRef.current = decodedText;

      setIsProcessing(true);
      setScanDetected(true);

      // Dừng vòng lặp quét ngay lập tức
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }

      // Đóng băng video ngay lập tức giống Zalo (tránh rung lắc camera sau khi quét)
      if (videoRef.current) {
        try {
          videoRef.current.pause();
        } catch {}
      }

      // Phát 1 tiếng bíp chuẩn xác & rung haptic
      playBeep("success");
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        try {
          navigator.vibrate([45]);
        } catch {}
      }

      try {
        const emp = employeesRef.current.find((e) => e.id === selectedEmpIdRef.current);
        const res = await fetch("/api/cham-cong/quet-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: decodedText,
            employeeId: emp?.id || currentUserRef.current?.id,
            employeeCode: emp?.employee_code || currentUserRef.current?.employee_code,
          }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          setScanResult(data);
          setErrorMessage(null);
          // Tắt camera phần cứng sau khi đã ghi nhận thành công để tiết kiệm pin & giải phóng thiết bị
          stopCamera();
          if (onAttendanceSuccessRef.current) {
            onAttendanceSuccessRef.current();
          }
        } else {
          setErrorMessage(data.error || "Mã QR không hợp lệ hoặc đã hết hạn!");
          playBeep("error");
          setScanDetected(false);
          // Cho phép thử lại sau 2.5s nếu lỗi
          setTimeout(() => {
            if (!isOpenRef.current) return;
            isScanningLockedRef.current = false;
            setIsProcessing(false);
            if (videoRef.current) {
              videoRef.current.play().catch(() => {});
            }
            if (scanLoopRef.current && !animFrameRef.current) {
              animFrameRef.current = requestAnimationFrame(scanLoopRef.current);
            }
          }, 2500);
        }
      } catch (err: unknown) {
        setErrorMessage(
          (err instanceof Error ? err.message : undefined) || "Lỗi kết nối máy chủ khi xử lý chấm công"
        );
        playBeep("error");
        setScanDetected(false);
        setTimeout(() => {
          if (!isOpenRef.current) return;
          isScanningLockedRef.current = false;
          setIsProcessing(false);
          if (videoRef.current) {
            videoRef.current.play().catch(() => {});
          }
          if (scanLoopRef.current && !animFrameRef.current) {
            animFrameRef.current = requestAnimationFrame(scanLoopRef.current);
          }
        }, 2500);
      } finally {
        setIsProcessing(false);
      }
    },
    [playBeep, stopCamera]
  );

  // Luôn cập nhật ref cho handleTokenScanned
  handleTokenScannedRef.current = handleTokenScanned;

  // Khởi động Camera với luồng Native siêu mượt 60fps kết hợp bộ giải mã kép (BarcodeDetector + jsQR + ZXing)
  const startCamera = useCallback(async () => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;

    try {
      setCameraError(null);
      stopCamera();
      isScanningLockedRef.current = false;
      setScanDetected(false);

      // Đợi phần tử video mount vào DOM nếu cần
      let retries = 0;
      while (!videoRef.current && retries < 15) {
        await new Promise((r) => setTimeout(r, 40));
        retries++;
      }

      if (!videoRef.current || !isOpenRef.current) {
        isStartingRef.current = false;
        return;
      }

      // Danh sách cấu hình máy ảnh theo thứ tự ưu tiên (ưu tiên camera sau, độ phân giải linh hoạt)
      const streamConfigs: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        },
        {
          video: {
            facingMode: "environment",
          },
          audio: false,
        },
        {
          video: true,
          audio: false,
        },
      ];

      let stream: MediaStream | null = null;
      let lastErr: unknown = null;

      for (const config of streamConfigs) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(config);
          if (stream) break;
        } catch (err) {
          lastErr = err;
        }
      }

      // Kiểm tra nếu modal đã bị đóng trong lúc chờ getUserMedia
      if (!isOpenRef.current) {
        if (stream) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {}
          });
        }
        isStartingRef.current = false;
        return;
      }

      if (!stream) {
        throw lastErr || new Error("Không thể kết nối với thiết bị máy ảnh.");
      }

      streamRef.current = stream;

      // Bật lấy nét tự động liên tục (continuous autofocus), nhận diện đèn flash và khả năng zoom
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        interface ExtendedCapabilities {
          focusMode?: string[];
          torch?: boolean;
          zoom?: { min: number; max: number; step?: number };
        }
        const capabilities = (videoTrack.getCapabilities?.() || {}) as ExtendedCapabilities;

        if (capabilities.focusMode?.includes("continuous")) {
          try {
            await (videoTrack as unknown as { applyConstraints: (c: unknown) => Promise<void> }).applyConstraints({
              advanced: [{ focusMode: "continuous" }],
            });
          } catch {}
        }

        // Kiểm tra hỗ trợ đèn Flash (Torch)
        if (capabilities.torch) {
          setTorchSupported(true);
        } else {
          setTorchSupported(false);
          setTorchActive(false);
        }

        // Kiểm tra hỗ trợ Zoom quang/số
        if (capabilities.zoom && capabilities.zoom.max > 1) {
          setZoomSupported(true);
          setMaxZoom(Math.min(capabilities.zoom.max, 4));
          setCurrentZoom(1);
        } else {
          setZoomSupported(false);
        }
      }

      const video = videoRef.current;
      if (!video) {
        isStartingRef.current = false;
        return;
      }

      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      video.setAttribute("webkit-playsinline", "true");
      video.muted = true;
      video.playsInline = true;

      // Kích hoạt phát video ngay lập tức
      try {
        await video.play();
      } catch (playErr) {
        console.warn("[Camera] Autoplay bị chặn, thử play lại muted:", playErr);
        video.muted = true;
        await video.play().catch(() => {});
      }
      setCameraActive(true);

      // Chuẩn bị Canvas phụ trong bộ nhớ để trích xuất ảnh quét (jsQR fallback)
      if (!canvasRef.current) {
        canvasRef.current = document.createElement("canvas");
      }
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });

      // Khởi tạo BarcodeDetector Native nếu có
      let nativeDetector: { detect: (s: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } | null = null;
      if (typeof window !== "undefined" && "BarcodeDetector" in window) {
        try {
          nativeDetector = new (window as unknown as {
            BarcodeDetector: new (opt: { formats: string[] }) => {
              detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
            };
          }).BarcodeDetector({ formats: ["qr_code"] });
        } catch {}
      }

      // Khởi tạo bộ giải mã ZXing C++ Port tối ưu cho QR Code với HybridBinarizer (chống lóa/nghiêng như WeChat/Zalo)
      let zxingReader: MultiFormatReader | null = null;
      try {
        const hints = new Map<DecodeHintType, unknown>();
        hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
        hints.set(DecodeHintType.TRY_HARDER, true);
        zxingReader = new MultiFormatReader();
        zxingReader.setHints(hints);
      } catch (e) {
        console.warn("[ZXing] Khởi tạo reader thất bại:", e);
      }

      // Vòng lặp nhận diện theo requestAnimationFrame: 0% chớp tắt, 0% gián đoạn hình ảnh
      let frameCount = 0;
      const scanLoop = async () => {
        if (!isOpenRef.current || isScanningLockedRef.current || !videoRef.current || videoRef.current.paused || videoRef.current.ended) {
          return;
        }

        const currentVideo = videoRef.current;
        if (currentVideo.readyState >= 2 && currentVideo.videoWidth > 0 && currentVideo.videoHeight > 0) {
          try {
            // TẦNG 1: Ưu tiên BarcodeDetector Native (tăng tốc GPU: 5-15ms)
            if (nativeDetector) {
              const barcodes = await nativeDetector.detect(currentVideo);
              if (barcodes.length > 0 && barcodes[0].rawValue) {
                handleTokenScannedRef.current(barcodes[0].rawValue);
                return;
              }
            }

            // TẦNG 2 & 3: Xử lý qua Canvas CPU mỗi 2 frame với thuật toán Vùng quan tâm (ROI - Region of Interest) chuẩn Zalo
            if (ctx) {
              frameCount++;
              if (frameCount % 2 === 0) {
                // Tối ưu hóa Zalo/WeChat: Quét ROI trung tâm 75% khung hình
                const vw = currentVideo.videoWidth;
                const vh = currentVideo.videoHeight;
                const cropSize = Math.min(vw, vh) * 0.75;
                const cropX = (vw - cropSize) / 2;
                const cropY = (vh - cropSize) / 2;

                const targetDim = 360; // Kích thước ma trận lý tưởng cho cả jsQR và HybridBinarizer
                if (canvas.width !== targetDim || canvas.height !== targetDim) {
                  canvas.width = targetDim;
                  canvas.height = targetDim;
                }

                // Cắt trực tiếp vùng trung tâm khung ngắm vào canvas
                ctx.drawImage(currentVideo, cropX, cropY, cropSize, cropSize, 0, 0, targetDim, targetDim);
                const imageData = ctx.getImageData(0, 0, targetDim, targetDim);

                // TẦNG 2: jsQR Engine siêu tốc trên CPU (<3ms trên ROI crop)
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                  inversionAttempts: "attemptBoth",
                });

                if (code && code.data) {
                  handleTokenScannedRef.current(code.data);
                  return;
                }

                // TẦNG 3: ZXing với thuật toán HybridBinarizer (xử lý môi trường lóa đèn, ánh sáng yếu, chụp góc nghiêng)
                if (zxingReader) {
                  try {
                    const luminanceSource = new RGBLuminanceSource(
                      imageData.data,
                      imageData.width,
                      imageData.height
                    );
                    const binaryBitmap = new BinaryBitmap(new HybridBinarizer(luminanceSource));
                    const zxingResult = zxingReader.decodeWithState(binaryBitmap);
                    if (zxingResult && zxingResult.getText()) {
                      handleTokenScannedRef.current(zxingResult.getText());
                      return;
                    }
                  } catch {
                    // Không tìm thấy mã QR ở frame này trong ZXing, tiếp tục vòng lặp tiếp theo
                  }
                }
              }
            }
          } catch {
            // Tiếp tục vòng lặp nếu frame tạm thời chưa sẵn sàng
          }
        }

        animFrameRef.current = requestAnimationFrame(scanLoop);
      };

      scanLoopRef.current = scanLoop;
      animFrameRef.current = requestAnimationFrame(scanLoop);
    } catch (err: unknown) {
      console.warn("Lỗi khởi động camera:", err);
      setCameraError(
        "Không thể mở camera. Vui lòng cho phép quyền truy cập máy ảnh trong trình duyệt của bạn."
      );
      setCameraActive(false);
    } finally {
      isStartingRef.current = false;
    }
  }, [stopCamera]);

  // Quản lý vòng đời mở / đóng modal: Ổn định tuyệt đối, chỉ chạy khi trạng thái isOpen thay đổi!
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        startCamera();
      }, 50);
      return () => {
        clearTimeout(timer);
        stopCamera();
      };
    } else {
      stopCamera();
    }
  }, [isOpen, startCamera, stopCamera]);

  // Đóng modal khi bấm phím Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        stopCamera();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, stopCamera]);

  if (!isOpen) return null;

  return (
    <div
      onClick={() => {
        stopCamera();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] cursor-default"
      >
        {/* MODAL HEADER */}
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <Scan className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                Quét Mã QR Chấm Công
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  Auto-Detect
                </span>
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Hướng camera về phía mã QR trên màn hình Kiosk
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200/60 dark:border-slate-700/60"
            title="Đóng cửa sổ quét QR (Esc)"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODAL BODY */}
        <div className="p-4 sm:p-5 flex flex-col items-center overflow-y-auto">
          {/* TRƯỜNG HỢP 1: KẾT QUẢ QUÉT (THÀNH CÔNG HOẶC ĐÃ GHI NHẬN) */}
          {scanResult ? (
            <div className="w-full flex flex-col items-center text-center py-2 space-y-4 animate-in zoom-in-95 duration-200">
              {/* Icon trạng thái */}
              <div className="relative">
                <div
                  className={`w-16 h-16 rounded-full flex items-center justify-center shadow-lg border-2 ${
                    scanResult.alreadyProcessed
                      ? "bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-400/40 shadow-blue-500/20"
                      : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-400/40 shadow-emerald-500/20"
                  }`}
                >
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="absolute -top-1 -right-1 bg-amber-400 text-slate-900 rounded-full p-1 shadow-xs">
                  <Sparkles className="w-3 h-3 fill-current" />
                </div>
              </div>

              <div>
                <span
                  className={`inline-block px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider mb-2 ${
                    scanResult.alreadyProcessed
                      ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                      : scanResult.scanType === "CHECK_IN"
                      ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                      : "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                  }`}
                >
                  {scanResult.alreadyProcessed
                    ? "ĐÃ GHI NHẬN TRƯỚC ĐÓ"
                    : `CHẤM CÔNG ${scanResult.scanTypeLabel} THÀNH CÔNG`}
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {scanResult.employee.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Mã NV: <strong className="text-slate-700 dark:text-slate-200">{scanResult.employee.code}</strong> • {scanResult.employee.department}
                </p>
              </div>

              {/* Thông báo chi tiết */}
              <div
                className={`w-full p-3 rounded-2xl text-xs text-left border ${
                  scanResult.alreadyProcessed
                    ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200/80 dark:border-blue-800/60 text-blue-900 dark:text-blue-200"
                    : "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                  <p className="leading-relaxed font-medium">{scanResult.message}</p>
                </div>
              </div>

              {/* Thẻ thời gian và trạng thái */}
              <div className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-2xl p-3 flex items-center justify-around text-xs">
                <div className="text-center">
                  <span className="text-[10px] text-slate-400 font-medium block">Giờ ghi nhận</span>
                  <div className="flex items-center justify-center gap-1 mt-0.5 text-slate-800 dark:text-slate-100 font-mono font-bold text-base">
                    <Clock className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{scanResult.time}</span>
                  </div>
                </div>

                <div className="h-7 w-px bg-slate-200 dark:bg-slate-700" />

                <div className="text-center">
                  <span className="text-[10px] text-slate-400 font-medium block">Trạng thái</span>
                  <span className="inline-block mt-0.5 font-bold text-slate-800 dark:text-slate-200">
                    {scanResult.statusText}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2.5 w-full pt-1">
                <button
                  onClick={() => {
                    setScanResult(null);
                    setErrorMessage(null);
                    startCamera();
                  }}
                  className="flex-1 py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Quét tiếp</span>
                </button>

                <button
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="flex-1 py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md shadow-emerald-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>Hoàn tất</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            /* TRƯỜNG HỢP 2: ĐANG BẬT CAMERA QUÉT */
            <div className="w-full flex flex-col items-center space-y-3.5">
              {/* Chọn nhân viên nếu là quản lý/HR */}
              {employees.length > 0 && (
                <div className="w-full">
                  <label className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Nhân viên chấm công:
                  </label>
                  <select
                    value={selectedEmpId}
                    onChange={(e) => setSelectedEmpId(e.target.value)}
                    className="w-full py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.employee_code} - {emp.full_name} ({emp.department || "Văn phòng"})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Viewport Camera: 100% Native Video mượt mà 60fps, không chớp tắt */}
              <div className="relative w-full max-w-[320px] aspect-square bg-black rounded-3xl overflow-hidden border border-slate-800 shadow-xl flex items-center justify-center">
                {/* 1. Native Video Element (Tăng tốc phần cứng 60fps siêu mượt, tương thích 100% iOS Safari & Android Chrome) */}
                <video
                  ref={videoRef}
                  playsInline
                  autoPlay
                  muted
                  disablePictureInPicture
                  className="absolute inset-0 w-full h-full object-cover z-0"
                />

                {/* Placeholder Loading: Đang khởi động camera thay vì để màn hình đen kịt */}
                {!cameraActive && !cameraError && (
                  <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-slate-300 gap-3 z-10 animate-in fade-in duration-150">
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Camera className="w-5 h-5 text-emerald-400 animate-pulse" />
                      </div>
                    </div>
                    <div className="text-center px-4">
                      <p className="text-xs font-semibold text-slate-200">Đang kết nối Camera...</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Vui lòng chờ trong giây lát</p>
                    </div>
                  </div>
                )}

                {/* 2. KHUNG NGẮM TỰ ĐỘNG CHUẨN ZALO: 4 GÓC VÀNG/XANH BẮT NÉT NHANH */}
                <div
                  className={`absolute inset-7 pointer-events-none rounded-2xl transition-all duration-200 ${
                    scanDetected
                      ? "border-2 border-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.8)] scale-95"
                      : "border-2 border-white/20"
                  }`}
                >
                  {/* 4 Góc Target định vị mã QR (Phong cách Zalo) */}
                  <div className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-3 border-l-3 border-amber-400 rounded-tl-lg" />
                  <div className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-3 border-r-3 border-amber-400 rounded-tr-lg" />
                  <div className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-3 border-l-3 border-amber-400 rounded-bl-lg" />
                  <div className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-3 border-r-3 border-amber-400 rounded-br-lg" />

                  {/* Tia quét laser lướt êm dịu */}
                  {!isProcessing && !scanDetected && (
                    <div className="absolute left-2 right-2 h-0.5 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_8px_#fbbf24] animate-[scanLaser_2s_ease-in-out_infinite_alternate]" />
                  )}
                </div>

                {/* 3. NÚT ĐIỀU KHIỂN NATIVE CHUẨN ZALO: BẬT ĐÈN FLASH & ZOOM 1x / 2x */}
                {cameraActive && !scanDetected && !isProcessing && (
                  <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-3 z-15 pointer-events-auto">
                    {/* Nút Đèn Flash */}
                    {torchSupported && (
                      <button
                        type="button"
                        onClick={toggleTorch}
                        className={`p-2.5 rounded-full backdrop-blur-md transition-all active:scale-95 cursor-pointer shadow-lg ${
                          torchActive
                            ? "bg-amber-400 text-slate-950 ring-2 ring-amber-300"
                            : "bg-black/50 text-white/90 hover:bg-black/70 border border-white/20"
                        }`}
                        title={torchActive ? "Tắt đèn flash" : "Bật đèn flash"}
                        aria-label="Đèn flash"
                      >
                        {torchActive ? (
                          <Flashlight className="w-4 h-4 fill-current" />
                        ) : (
                          <FlashlightOff className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    {/* Nút Zoom Nhanh 1x / 2x chuẩn Zalo */}
                    {zoomSupported && maxZoom >= 2 && (
                      <button
                        type="button"
                        onClick={() => applyZoom(currentZoom > 1.2 ? 1 : 2)}
                        className="px-3 py-1.5 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold tracking-wider active:scale-95 cursor-pointer shadow-lg transition-all"
                        aria-label="Thu phóng máy ảnh"
                      >
                        {currentZoom > 1.2 ? "2x" : "1x"}
                      </button>
                    )}
                  </div>
                )}

                {/* Overlay khi vừa bắt được mã và đang gửi lên server */}
                {isProcessing && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-2 z-20 animate-in fade-in duration-100">
                    <div className="w-8 h-8 border-3 border-amber-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-xs font-bold text-amber-200">Đang nhận diện...</span>
                  </div>
                )}

                {/* Lỗi camera */}
                {cameraError && (
                  <div className="absolute inset-0 bg-slate-900 p-5 flex flex-col items-center justify-center text-center z-30 text-slate-300 gap-2.5">
                    <Camera className="w-9 h-9 text-rose-500" />
                    <p className="text-xs leading-relaxed">{cameraError}</p>
                    <button
                      onClick={startCamera}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      Thử lại
                    </button>
                  </div>
                )}
              </div>

              {/* Thông báo lỗi nếu mã không hợp lệ */}
              {errorMessage && (
                <div className="w-full p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2 animate-in fade-in duration-150">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                  <p className="leading-tight font-medium">{errorMessage}</p>
                </div>
              )}

              {/* Dòng hướng dẫn thao tác */}
              <p className="text-[11px] text-slate-400 text-center flex items-center justify-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Căn chỉnh mã QR vào trong khung ngắm, hệ thống tự động bắt mã tức thì
              </p>
            </div>
          )}
        </div>
      </div>

      <style jsx global>{`
        @keyframes scanLaser {
          0% {
            top: 5%;
            opacity: 0.7;
          }
          50% {
            opacity: 1;
          }
          100% {
            top: 95%;
            opacity: 0.7;
          }
        }
      `}</style>
    </div>
  );
}
