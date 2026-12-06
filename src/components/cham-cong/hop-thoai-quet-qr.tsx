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
  ShieldAlert,
  ArrowRight,
  Scan,
  RefreshCw,
  Flashlight,
  FlashlightOff,
  Eye,
  Smile,
  MapPin,
  QrCode,
  Wifi,
  WifiOff,
} from "lucide-react";
import { CompanyEmployee, FaceChallengeSession } from "@/types/cham-cong";
import jsQR from "jsqr";
import {
  MultiFormatReader,
  BarcodeFormat,
  DecodeHintType,
  RGBLuminanceSource,
  BinaryBitmap,
  HybridBinarizer,
} from "@zxing/library";
import { extractBiometricVectorFromCanvas } from "@/lib/sinh-trac-hoc/dich-vu-khuon-mat";
import {
  classifyGeolocationFailure,
  shouldAcceptGpsUpdate,
  type GpsBlockReason,
} from "@/lib/cham-cong/xac-thuc-vi-tri-gps";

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
  matchConfidence?: number;
  isLivenessVerified?: boolean;
  isEnrolledFirstTime?: boolean;
}

interface QrScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: {
    id: string;
    username: string;
    employee_code?: string;
    full_name?: string;
    role?: string;
  } | null;
  employees?: CompanyEmployee[];
  onAttendanceSuccess?: () => void;
}

// Bộ nhớ đệm vị trí GPS đã xác thực trong phiên để mở khóa tức thì, không làm chậm quá trình quét mã
type CachedGpsLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  timestamp: number;
  speed?: number | null;
  altitude?: number | null;
  isMocked?: boolean;
  motionEntropy?: number;
};

const GPS_SESSION_CACHE_KEY = "vth_last_good_gps";
const GPS_CACHE_TTL_MS = 300000; // 5 phút

let lastKnownGoodLocation: CachedGpsLocation | null = null;

function readInitialCachedGpsLocation(): CachedGpsLocation | null {
  if (lastKnownGoodLocation && Date.now() - lastKnownGoodLocation.timestamp < GPS_CACHE_TTL_MS) {
    return lastKnownGoodLocation;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(GPS_SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedGpsLocation>;
    if (
      typeof parsed.latitude === "number" &&
      typeof parsed.longitude === "number" &&
      typeof parsed.accuracy === "number" &&
      typeof parsed.timestamp === "number" &&
      Date.now() - parsed.timestamp < GPS_CACHE_TTL_MS
    ) {
      const valid: CachedGpsLocation = {
        latitude: parsed.latitude,
        longitude: parsed.longitude,
        accuracy: parsed.accuracy,
        timestamp: parsed.timestamp,
        speed: parsed.speed ?? null,
        altitude: parsed.altitude ?? null,
      };
      lastKnownGoodLocation = valid;
      return valid;
    }
  } catch {}
  return null;
}

function persistCachedGpsLocation(coords: CachedGpsLocation): void {
  lastKnownGoodLocation = coords;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(GPS_SESSION_CACHE_KEY, JSON.stringify(coords));
  } catch {}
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

  // Quy trình Chấm công 2 bước Zero-Trust:
  // - SCAN_QR: Bước 1 quét mã QR Kiosk (Camera sau)
  // - FACE_VERIFY: Page 2 chỉ dành riêng cho giao diện quét khuôn mặt FaceID (Camera trước)
  // - FACE_RESULT: Page 1 chuyên thông báo kết quả xác thực (Thành công hoặc Thất bại kèm 2 nút hành động)
  type FlowStep = "SCAN_QR" | "FACE_VERIFY" | "FACE_RESULT";
  const [flowStep, setFlowStep] = useState<FlowStep>("SCAN_QR");
  const [challengeSession, setChallengeSession] = useState<FaceChallengeSession | null>(null);
  const [faceVerifyStatus, setFaceVerifyStatus] = useState<string>("Đang kết nối camera selfie...");
  const [faceErrorDetails, setFaceErrorDetails] = useState<{
    error: string;
    employeeName?: string;
    employeeCode?: string;
    department?: string;
    timestamp: string;
  } | null>(null);
  const currentCameraFacingRef = useRef<"environment" | "user">("environment");
  const autoFaceTriggerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Zalo/WeChat Pro Features: Đèn Flash & Khả năng Thu phóng (Zoom)
  const [torchSupported, setTorchSupported] = useState<boolean>(false);
  const [torchActive, setTorchActive] = useState<boolean>(false);
  const [zoomSupported, setZoomSupported] = useState<boolean>(false);
  const [currentZoom, setCurrentZoom] = useState<number>(1);
  const [maxZoom, setMaxZoom] = useState<number>(1);

  // Trạng thái GPS định vị không gian vật lý (Phương án 2 - Chống gian lận Video Call từ xa)
  const initialCachedGps = readInitialCachedGpsLocation();
  const [gpsStatus, setGpsStatus] = useState<"idle" | "locating" | "ready" | "denied" | "unsupported" | "error">(() => {
    return initialCachedGps ? "ready" : "idle";
  });
  const [gpsAccuracy, setGpsAccuracy] = useState<number>(() => {
    return initialCachedGps ? Math.round(initialCachedGps.accuracy) : 0;
  });
  const [gpsBlockReason, setGpsBlockReason] = useState<GpsBlockReason | null>(null);
  const [isWifiActive, setIsWifiActive] = useState<boolean>(true);
  const [showLocationRequiredModal, setShowLocationRequiredModal] = useState<boolean>(false);

  // Bán kính chấm công đồng bộ theo cấu hình Admin (mặc định lấy từ localStorage hoặc 2000m)
  const [companyRadius, setCompanyRadius] = useState<number>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("erp_company_info");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (typeof parsed.radiusMeters === "number" && !isNaN(parsed.radiusMeters) && parsed.radiusMeters > 0) {
            return parsed.radiusMeters;
          }
        }
      } catch {}
    }
    return 2000;
  });

  // Tự động cập nhật bán kính mới nhất từ server khi mở giao diện quét
  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/he-thong/thong-tin-doanh-nghiep")
      .then((res) => res.json())
      .then((resData) => {
        if (resData?.success && resData?.data?.radiusMeters) {
          const r = Number(resData.data.radiusMeters);
          if (!isNaN(r) && r > 0) {
            setCompanyRadius(r);
            try {
              localStorage.setItem("erp_company_info", JSON.stringify(resData.data));
            } catch {}
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);
  const gpsStatusRef = useRef(gpsStatus);
  const gpsProbeInFlightRef = useRef<boolean>(false);
  const [hasClientLocation, setHasClientLocation] = useState<boolean>(() => Boolean(initialCachedGps));
  const clientLocationRef = useRef<CachedGpsLocation | null>(initialCachedGps);
  const motionEntropyRef = useRef<number>(0);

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
  const currentUserRef = useRef(currentUser);
  const selectedEmpIdRef = useRef(selectedEmpId);
  const onAttendanceSuccessRef = useRef(onAttendanceSuccess);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    gpsStatusRef.current = gpsStatus;
    employeesRef.current = employees;
    currentUserRef.current = currentUser;
    selectedEmpIdRef.current = selectedEmpId;
    onAttendanceSuccessRef.current = onAttendanceSuccess;
    isOpenRef.current = isOpen;
  });

  // Cờ kiểm soát trạng thái khởi động & vòng lặp quét
  const isStartingRef = useRef<boolean>(false);
  const scanLoopRef = useRef<() => void>(() => {});
  const startCameraRef = useRef<(facing?: "environment" | "user") => Promise<void>>(() => Promise.resolve());
  const handleTokenScannedRef = useRef<(token: string) => Promise<void>>(() => Promise.resolve());

  // Khóa chống quét nhiều lần liên tiếp & chống phát âm thanh tút tút dồn dập
  const isScanningLockedRef = useRef<boolean>(false);
  const lastScanTimestampRef = useRef<number>(0);
  const lastBeepTimestampRef = useRef<number>(0);
  const lastScannedTokenRef = useRef<string>("");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const canSelectProxyEmployee =
    employees.length > 1 &&
    (() => {
      const r = String(currentUser?.role || "").toUpperCase();
      return (
        r === "SUPER_ADMIN" ||
        r === "ADMIN" ||
        r === "QUẢN TRỊ VIÊN" ||
        currentUser?.username === "admin" ||
        currentUser?.employee_code === "ADMIN01"
      );
    })();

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

  // Phát âm thanh tiếng "Tít" duy nhất 1 lần (Có debounce chống lặp tiếng tút tút, cho phép force)
  const playBeep = useCallback((type: "success" | "error" = "success", force: boolean = false) => {
    const now = Date.now();
    // Chặn triệt để hiện tượng kêu tút tút liên tục: Tối thiểu 1.8 giây mới được phát lại âm thanh (trừ khi force = true)
    if (!force && now - lastBeepTimestampRef.current < 1800) return;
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
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    if (autoFaceTriggerTimerRef.current) {
      clearTimeout(autoFaceTriggerTimerRef.current);
      autoFaceTriggerTimerRef.current = null;
    }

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

  // Yêu cầu tọa độ GPS độ chính xác cao và lắng nghe vi chuyển động phần cứng (Phương án 2)
  const gpsWatchIdRef = useRef<number | null>(null);

  const stopGpsWatch = useCallback(() => {
    if (gpsWatchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      try {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      } catch {}
      gpsWatchIdRef.current = null;
    }
  }, []);

  const requestGpsLocation = useCallback((options?: { forceRestart?: boolean }) => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      const reason = typeof window !== "undefined" && window.isSecureContext === false ? "insecure_context" : "unsupported";
      setGpsBlockReason(reason);
      setGpsStatus("unsupported");
      return;
    }
    if (window.isSecureContext === false) {
      setGpsBlockReason("insecure_context");
      setGpsStatus("denied");
      return;
    }

    // Chỉ đặt trạng thái locating nếu chưa có tọa độ đệm sẵn sàng
    if (!clientLocationRef.current) {
      setGpsStatus("locating");
    }

    if (options?.forceRestart) {
      stopGpsWatch();
    }

    const handlePos = (pos: GeolocationPosition) => {
      gpsProbeInFlightRef.current = false;
      const acc = Math.round(pos.coords.accuracy);
      if (shouldAcceptGpsUpdate(clientLocationRef.current, pos.coords.accuracy)) {
        const coords: CachedGpsLocation = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          timestamp: pos.timestamp || Date.now(),
          speed: pos.coords.speed,
          altitude: pos.coords.altitude,
        };
        clientLocationRef.current = coords;
        persistCachedGpsLocation(coords);
        setHasClientLocation(true);
        setGpsAccuracy(acc);
        setGpsStatus("ready");
        setGpsBlockReason(null);
        setIsWifiActive(true);
        setShowLocationRequiredModal(false);
      }
    };

    const handleErr = (err: GeolocationPositionError) => {
      gpsProbeInFlightRef.current = false;
      console.warn("Lỗi định vị GPS:", err.code, err.message);
      const reason = classifyGeolocationFailure({
        code: err.code,
        isSecureContext: window.isSecureContext,
      });
      if (err.code === err.PERMISSION_DENIED) {
        setGpsBlockReason(reason);
        if (!clientLocationRef.current) {
          setGpsStatus("denied");
        }
      } else if (!clientLocationRef.current) {
        setGpsBlockReason(reason);
        setGpsStatus("error");
      }
    };

    // Kiểm tra quyền trình duyệt trước (không chặn nếu trình duyệt chưa hỗ trợ Permissions API)
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((perm) => {
          if (perm.state === "denied" && !clientLocationRef.current) {
            setGpsBlockReason("browser_denied");
            setGpsStatus("denied");
          }
        })
        .catch(() => {});
    }

    // 1. Tầng nhanh (Wi-Fi / mạng di động): mở khóa tức thì trong nhà khi chip GPS vệ tinh chưa kịp lock
    if (!gpsProbeInFlightRef.current || options?.forceRestart) {
      gpsProbeInFlightRef.current = true;
      navigator.geolocation.getCurrentPosition(
        handlePos,
        (fastErr) => {
          if (fastErr.code === fastErr.PERMISSION_DENIED) {
            handleErr(fastErr);
            return;
          }
          // Dự phòng thêm 1 lượt high-accuracy nếu định vị nhanh timeout
          navigator.geolocation.getCurrentPosition(handlePos, handleErr, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 30000,
          });
        },
        {
          enableHighAccuracy: false,
          timeout: 6000,
          maximumAge: 120000,
        }
      );
    }

    // 2. Chỉ khởi tạo watchPosition một lần (không hủy/tạo lại liên tục làm nghẽn GPS trên mobile)
    if (gpsWatchIdRef.current === null || options?.forceRestart) {
      try {
        gpsWatchIdRef.current = navigator.geolocation.watchPosition(handlePos, handleErr, {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 15000,
        });
      } catch {}
    }
  }, [stopGpsWatch]);

  // Hàm trích xuất ảnh selfie siêu tốc từ video camera trước (240px chất lượng 0.65 chống lag mạng)
  const captureFaceSelfie = useCallback((): string | null => {
    if (!videoRef.current) return null;
    const video = videoRef.current;
    if (!video.videoWidth || !video.videoHeight) return null;

    if (!canvasRef.current) {
      canvasRef.current = document.createElement("canvas");
    }
    const canvas = canvasRef.current;
    const targetW = 240;
    const targetH = Math.round((targetW * video.videoHeight) / video.videoWidth);
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;

    ctx.save();
    ctx.drawImage(video, 0, 0, targetW, targetH);
    ctx.restore();

    return canvas.toDataURL("image/jpeg", 0.65);
  }, []);

  // Mở màn hình Cài đặt Vị trí hệ thống của thiết bị khi bấm OK trong modal
  const handleOpenLocationSettings = useCallback(() => {
    setShowLocationRequiredModal(false);
    requestGpsLocation({ forceRestart: true });
    try {
      // Android Intent mở thẳng màn hình cài đặt Vị trí hệ thống
      window.location.href = "intent:#Intent;action=android.settings.LOCATION_SOURCE_SETTINGS;end";
    } catch {
      try {
        window.location.href = "intent:#Intent;action=android.settings.SETTINGS;end";
      } catch {
        window.open("app-settings:", "_blank");
      }
    }
  }, [requestGpsLocation]);

  // Hàm chờ nhận tọa độ GPS trong nền (kích hoạt định vị nhanh qua mạng/Wi-Fi nếu chưa xong, chờ tối đa 4.5s)
  const waitForLocation = useCallback(
    async (timeoutMs: number = 4500): Promise<boolean> => {
      if (clientLocationRef.current) return true;
      const isDeniedOrUnsupported = () =>
        gpsStatusRef.current === "denied" || gpsStatusRef.current === "unsupported";

      if (isDeniedOrUnsupported()) return false;

      if (!gpsProbeInFlightRef.current) {
        requestGpsLocation();
      }

      const startTime = Date.now();
      while (Date.now() - startTime < timeoutMs) {
        if (clientLocationRef.current) return true;
        if (isDeniedOrUnsupported()) return false;
        await new Promise((resolve) => setTimeout(resolve, 80));
      }
      return !!clientLocationRef.current;
    },
    [requestGpsLocation]
  );

  // Xử lý khi người dùng bấm nút "Quét mã QR" ở giữa bên dưới cùng
  const handleManualScanClick = useCallback(async () => {
    // Nếu chưa có vị trí GPS sẵn sàng: Nếu bị từ chối thì mở modal ngay, nếu đang dò thì đợi tối đa 4.5s (kèm fallback mạng)
    if (!clientLocationRef.current) {
      if (gpsStatusRef.current === "denied" || gpsStatusRef.current === "unsupported") {
        setShowLocationRequiredModal(true);
        return;
      }
      const gotLocation = await waitForLocation(4500);
      if (!gotLocation && !clientLocationRef.current) {
        setShowLocationRequiredModal(true);
        return;
      }
    }

    // Nếu đã có vị trí: Thử quét frame video hiện tại
    if (videoRef.current && videoRef.current.readyState >= 2) {
      try {
        const video = videoRef.current;
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth",
          });
          if (code && code.data) {
            handleTokenScannedRef.current(code.data);
            return;
          }
        }
      } catch {}
    }

    // Thông báo nếu chưa căn chỉnh trúng mã QR
    setErrorMessage("Căn chỉnh mã QR vào khung ngắm để hệ thống ghi nhận");
    setTimeout(() => {
      setErrorMessage(null);
    }, 2500);
  }, [waitForLocation]);

  // Xử lý gửi mã QR lên backend (Sử dụng refs, hoàn toàn tách biệt khỏi lifecycle máy ảnh)
  const handleTokenScanned = useCallback(
    async (decodedText: string) => {
      // NẾU CHƯA CÓ VỊ TRÍ GPS: Kiểm tra và chờ tọa độ thay vì ngắt đột ngột
      if (!clientLocationRef.current) {
        if (gpsStatusRef.current === "denied" || gpsStatusRef.current === "unsupported") {
          setShowLocationRequiredModal(true);
          return;
        }
        // Đang dò tọa độ trong nền: Chờ tối đa 4.5s (đã có fallback Wi-Fi/4G) thay vì báo lỗi sớm
        const gotLocation = await waitForLocation(4500);
        if (!gotLocation && !clientLocationRef.current) {
          setShowLocationRequiredModal(true);
          return;
        }
      }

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
        const payloadLocation = clientLocationRef.current
          ? {
              ...clientLocationRef.current,
              timestamp: Date.now(), // Luôn dùng thời gian thực của máy tại thời điểm bấm/quét mã
              motionEntropy: motionEntropyRef.current,
            }
          : undefined;

        const res = await fetch("/api/cham-cong/quet-qr", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            token: decodedText,
            employeeId: emp?.id || currentUserRef.current?.id,
            employeeCode: emp?.employee_code || currentUserRef.current?.employee_code,
            location: payloadLocation,
          }),
        });

        const data = await res.json();

        if (res.ok && data.success) {
          // BƯỚC 1: Nếu yêu cầu xác nhận khuôn mặt (Chống gian lận 3 điện thoại)
          if (data.requireFaceVerification && data.challengeSession) {
            setChallengeSession(data.challengeSession);
            setFlowStep("FACE_VERIFY");
            setErrorMessage(null);
            setIsProcessing(false);
            setScanDetected(false);
            isScanningLockedRef.current = false;
            // Chuyển sang Camera Trước để quét FaceID chính chủ
            startCameraRef.current("user");
            return;
          }

          setScanResult(data);
          setFlowStep("FACE_RESULT");
          setErrorMessage(null);
          // Tắt camera phần cứng sau khi đã ghi nhận thành công để tiết kiệm pin & giải phóng thiết bị
          stopCamera();
          if (onAttendanceSuccessRef.current) {
            onAttendanceSuccessRef.current();
          }
        } else {
          // QUÉT THẤT BẠI: TẮT CAMERA NGAY LẬP TỨC VÀ CHUYỂN SANG TRANG CHỜ KẾT QUẢ
          playBeep("error");
          stopCamera();
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            try {
              navigator.vibrate([80, 50, 80]);
            } catch {}
          }
          const errMsg = data?.error || "Mã QR không hợp lệ hoặc đã hết hạn!";
          setFaceErrorDetails({
            error: errMsg,
            employeeName: currentUserRef.current?.full_name,
            employeeCode: currentUserRef.current?.employee_code,
            department: (currentUserRef.current as { department?: string } | null | undefined)?.department,
            timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
          });
          setScanResult(null);
          setErrorMessage(null);
          setIsProcessing(false);
          setScanDetected(false);
          setFlowStep("FACE_RESULT");
        }
      } catch (err: unknown) {
        // LỖI MẠNG HOẶC MÁY CHỦ: TẮT CAMERA VÀ CHUYỂN SANG TRANG CHỜ KẾT QUẢ
        playBeep("error");
        stopCamera();
        const msg = (err instanceof Error ? err.message : undefined) || "Lỗi kết nối máy chủ khi xử lý chấm công";
        setFaceErrorDetails({
          error: msg,
          employeeName: currentUserRef.current?.full_name,
          employeeCode: currentUserRef.current?.employee_code,
          department: (currentUserRef.current as { department?: string } | null | undefined)?.department,
          timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        });
        setScanResult(null);
        setErrorMessage(null);
        setIsProcessing(false);
        setScanDetected(false);
        setFlowStep("FACE_RESULT");
      } finally {
        setIsProcessing(false);
      }
    },
    [playBeep, stopCamera]
  );

  // Xử lý xác thực khuôn mặt sinh trắc học siêu tốc (Bước 2 của quy trình 2 bước Zero-Trust)
  const handleVerifyFace = useCallback(async () => {
    if (!challengeSession || isProcessing) return;
    setIsProcessing(true);
    setErrorMessage(null);
    setFaceVerifyStatus("Đang khóa tọa độ khuôn mặt & trích xuất vector 128-D...");

    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 8000);

    try {
      const faceSelfie = captureFaceSelfie();
      if (!faceSelfie) {
        throw new Error("Không thể chụp khung hình từ camera. Vui lòng kiểm tra quyền camera!");
      }

      // Trích xuất vector không gian 128-D từ uncompressed canvas pixels (chuẩn máy chấm công)
      const biometricVector = extractBiometricVectorFromCanvas(canvasRef.current || videoRef.current);

      setFaceVerifyStatus("Đang đối chiếu dữ liệu sinh trắc học...");

      const payloadLocation = clientLocationRef.current
        ? {
            ...clientLocationRef.current,
            timestamp: Date.now(), // Luôn dùng thời gian thực tế gửi đi
            motionEntropy: motionEntropyRef.current,
          }
        : undefined;

      const res = await fetch("/api/cham-cong/xac-thuc-khuon-mat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: abortCtrl.signal,
        body: JSON.stringify({
          challengeToken: challengeSession.token,
          faceImage: faceSelfie,
          biometricVector,
          frames: [faceSelfie],
          location: payloadLocation,
        }),
      });

      clearTimeout(timeoutId);

      let data: Record<string, unknown> = {};
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          const raw = await res.text().catch(() => "");
          data = { success: false, error: raw.slice(0, 100) || `Lỗi máy chủ (${res.status})` };
        }
      } else {
        const raw = await res.text().catch(() => "");
        data = { success: false, error: `Máy chủ phản hồi HTTP ${res.status}: ${raw.slice(0, 100)}` };
      }

      if (res.ok && data.success) {
        playBeep("success", true);
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          try {
            navigator.vibrate([40, 60, 40]);
          } catch {}
        }
        setScanResult(data as unknown as ScanSuccessData);
        setFaceErrorDetails(null);
        setFlowStep("FACE_RESULT");
        stopCamera();
        if (onAttendanceSuccessRef.current) {
          onAttendanceSuccessRef.current();
        }
      } else {
        playBeep("error");
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          try {
            navigator.vibrate([80, 50, 80]);
          } catch {}
        }
        const errMsg = (data.error as string) || "Xác thực khuôn mặt thất bại!";
        setFaceErrorDetails({
          error: errMsg,
          employeeName: challengeSession.employeeName,
          employeeCode: challengeSession.employeeCode,
          department: challengeSession.department,
          timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        });
        setScanResult(null);
        setErrorMessage(null);
        setFlowStep("FACE_RESULT");
        stopCamera();
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      playBeep("error");
      const msg = err instanceof Error ? err.message : String(err);
      const errMsg = msg.includes("AbortError")
        ? "Quá thời gian đối chiếu (8s). Vui lòng thử lại!"
        : msg || "Lỗi máy chủ khi đối chiếu khuôn mặt";
      setFaceErrorDetails({
        error: errMsg,
        employeeName: challengeSession?.employeeName,
        employeeCode: challengeSession?.employeeCode,
        department: challengeSession?.department,
        timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      });
      setScanResult(null);
      setErrorMessage(null);
      setFlowStep("FACE_RESULT");
      stopCamera();
    } finally {
      setIsProcessing(false);
    }
  }, [challengeSession, isProcessing, captureFaceSelfie, playBeep, stopCamera]);

  // Luôn cập nhật ref cho handleTokenScanned
  useEffect(() => {
    handleTokenScannedRef.current = handleTokenScanned;
  });

  // Khởi động Camera với luồng Native siêu mượt 60fps kết hợp bộ giải mã kép (BarcodeDetector + jsQR + ZXing)
  const startCamera = useCallback(async (facing: "environment" | "user" = "environment") => {
    if (isStartingRef.current) return;
    isStartingRef.current = true;
    currentCameraFacingRef.current = facing;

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

      // Danh sách cấu hình máy ảnh theo thứ tự ưu tiên (ưu tiên camera sau cho QR, camera trước cho FaceID)
      const streamConfigs: MediaStreamConstraints[] =
        facing === "user"
          ? [
              {
                video: {
                  facingMode: "user",
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
                audio: false,
              },
              {
                video: { facingMode: "user" },
                audio: false,
              },
              {
                video: true,
                audio: false,
              },
            ]
          : [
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
      if (videoTrack && facing === "environment") {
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
      } else {
        setTorchSupported(false);
        setTorchActive(false);
        setZoomSupported(false);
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

      // Nếu là camera sau (quét QR): Kích hoạt vòng lặp nhận diện QR
      if (facing === "environment") {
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
      } else {
        // Camera trước FaceID: Sẵn sàng nhận diện
        setFaceVerifyStatus("Camera trước đã kích hoạt. Vui lòng đưa khuôn mặt vào khung oval.");
      }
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

  // Hành động 1: Quét khuôn mặt lại (Chuyển về Page 2 - Camera FaceID)
  useEffect(() => {
    startCameraRef.current = startCamera;
  }, [startCamera]);

  const handleRetryFace = useCallback(() => {
    setFaceErrorDetails(null);
    setErrorMessage(null);
    setFaceVerifyStatus("Đang mở camera selfie...");
    setFlowStep("FACE_VERIFY");
    startCamera("user");
  }, [startCamera]);

  // Hành động 2: Quét lại mã QR Kiosk (Chuyển về Bước 1 - Camera sau)
  const handleRetryQr = useCallback(() => {
    setFaceErrorDetails(null);
    setScanResult(null);
    setErrorMessage(null);
    setChallengeSession(null);
    isScanningLockedRef.current = false;
    lastScannedTokenRef.current = "";
    lastScanTimestampRef.current = 0;
    setScanDetected(false);
    setIsProcessing(false);
    setFlowStep("SCAN_QR");
    startCamera("environment");
  }, [startCamera]);

  // Quản lý vòng đời mở / đóng modal: Ổn định tuyệt đối, chỉ chạy khi trạng thái isOpen thay đổi!
  useEffect(() => {
    if (isOpen) {
      setFlowStep("SCAN_QR");
      setChallengeSession(null);
      setScanResult(null);
      setFaceErrorDetails(null);
      setErrorMessage(null);
      requestGpsLocation();

      // Lắng nghe vi chuyển động cảm biến gia tốc kế (Chống Fake GPS không có sensor)
      const handleMotion = (e: DeviceMotionEvent) => {
        const acc = e.accelerationIncludingGravity;
        if (acc && acc.x !== null && acc.y !== null && acc.z !== null) {
          const delta = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);
          motionEntropyRef.current = Number((motionEntropyRef.current + delta * 0.01).toFixed(3));
        }
      };

      if (typeof window !== "undefined" && window.DeviceMotionEvent) {
        window.addEventListener("devicemotion", handleMotion, { passive: true });
      }

      const timer = setTimeout(() => {
        startCamera("environment");
      }, 50);
      return () => {
        clearTimeout(timer);
        stopCamera();
        stopGpsWatch();
        if (typeof window !== "undefined" && window.DeviceMotionEvent) {
          window.removeEventListener("devicemotion", handleMotion);
        }
      };
    } else {
      stopCamera();
      stopGpsWatch();
    }
  }, [isOpen, startCamera, stopCamera, requestGpsLocation, stopGpsWatch]);

  // Theo dõi trạng thái Wi-Fi & Tự động cập nhật vị trí GPS khi người dùng bật Wi-Fi từ Cài đặt quay lại app
  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const conn = (navigator as unknown as {
      connection?: {
        type?: string;
        addEventListener?: (type: string, listener: () => void) => void;
        removeEventListener?: (type: string, listener: () => void) => void;
      };
    }).connection;

    const updateWifiState = () => {
      // 1. Khi vị trí GPS đã sẵn sàng -> Chắc chắn thiết bị đã có định vị tốt -> Ẩn 100% cảnh báo Wi-Fi
      if (gpsStatus === "ready" || clientLocationRef.current) {
        setIsWifiActive(true);
        return;
      }
      // 2. Nếu trình duyệt báo rõ ràng đang kết nối Wi-Fi -> Đã bật Wi-Fi
      if (conn?.type === "wifi") {
        setIsWifiActive(true);
        return;
      }
      // 3. Nếu quyền GPS bị từ chối rõ ràng và không có Wi-Fi -> Hiển thị cảnh báo
      if (gpsStatus === "denied") {
        setIsWifiActive(false);
        return;
      }
      // 4. Mặc định giữ true khi đang dò hoặc chưa chắc chắn để không làm phiền người dùng
      setIsWifiActive(true);
    };

    updateWifiState();
    if (conn?.addEventListener) {
      conn.addEventListener("change", updateWifiState);
      return () => {
        conn.removeEventListener?.("change", updateWifiState);
      };
    }
  }, [gpsAccuracy, gpsStatus]);

  // Tự động nhận diện & phục hồi khi người dùng bật Wi-Fi, cấp quyền trình duyệt hoặc quay lại app (không spam hủy watchPosition)
  useEffect(() => {
    if (!isOpen) return;

    const handleQuickResume = () => {
      const conn = (navigator as unknown as { connection?: { type?: string } }).connection;
      if (conn?.type === "wifi" || (navigator as unknown as { onLine?: boolean }).onLine) {
        setIsWifiActive(true);
      }
      if (!clientLocationRef.current || Date.now() - clientLocationRef.current.timestamp > 30000) {
        requestGpsLocation();
      }
    };

    window.addEventListener("focus", handleQuickResume);
    window.addEventListener("online", handleQuickResume);
    const handleVis = () => {
      if (document.visibilityState === "visible") {
        handleQuickResume();
      }
    };
    document.addEventListener("visibilitychange", handleVis);

    // Lắng nghe sự kiện đổi quyền Vị trí trên trình duyệt mobile (Chrome/Safari)
    let permStatus: PermissionStatus | null = null;
    const handlePermChange = () => {
      if (permStatus?.state === "granted") {
        setGpsBlockReason(null);
        requestGpsLocation({ forceRestart: true });
      } else if (permStatus?.state === "denied" && !clientLocationRef.current) {
        setGpsBlockReason("browser_denied");
        setGpsStatus("denied");
      }
    };
    if (typeof navigator !== "undefined" && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
          permStatus = status;
          permStatus.addEventListener?.("change", handlePermChange);
        })
        .catch(() => {});
    }

    // Thăm dò nhẹ mỗi 3s (CHỈ khi chưa có tọa độ và đang chờ khôi phục) bằng enableHighAccuracy: false để không nghẽn chip GPS
    let pollingInterval: ReturnType<typeof setInterval> | null = null;
    if (!clientLocationRef.current && (showLocationRequiredModal || gpsStatus === "error" || gpsStatus === "idle")) {
      pollingInterval = setInterval(() => {
        const conn = (navigator as unknown as { connection?: { type?: string } }).connection;
        if (conn?.type === "wifi") {
          setIsWifiActive(true);
        }

        if (
          typeof navigator !== "undefined" &&
          navigator.geolocation &&
          !clientLocationRef.current &&
          !gpsProbeInFlightRef.current &&
          gpsStatusRef.current !== "denied" &&
          gpsStatusRef.current !== "unsupported"
        ) {
          gpsProbeInFlightRef.current = true;
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              gpsProbeInFlightRef.current = false;
              const acc = Math.round(pos.coords.accuracy);
              const coords: CachedGpsLocation = {
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
                timestamp: pos.timestamp || Date.now(),
                speed: pos.coords.speed,
                altitude: pos.coords.altitude,
              };
              clientLocationRef.current = coords;
              persistCachedGpsLocation(coords);
              setHasClientLocation(true);
              setGpsAccuracy(acc);
              setGpsStatus("ready");
              setGpsBlockReason(null);
              setIsWifiActive(true);
              setShowLocationRequiredModal(false);
            },
            () => {
              gpsProbeInFlightRef.current = false;
            },
            { enableHighAccuracy: false, timeout: 2500, maximumAge: 60000 }
          );
        }
      }, 3000);
    }

    return () => {
      window.removeEventListener("focus", handleQuickResume);
      window.removeEventListener("online", handleQuickResume);
      document.removeEventListener("visibilitychange", handleVis);
      permStatus?.removeEventListener?.("change", handlePermChange);
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [isOpen, gpsStatus, showLocationRequiredModal, requestGpsLocation]);

  // Tự động kích hoạt chụp và xác thực FaceID siêu tốc ngay khi camera trước sẵn sàng (850ms để người dùng đưa điện thoại lên mặt)
  useEffect(() => {
    if (flowStep === "FACE_VERIFY" && cameraActive && !isProcessing && !errorMessage && !scanResult) {
      if (autoFaceTriggerTimerRef.current) clearTimeout(autoFaceTriggerTimerRef.current);
      setFaceVerifyStatus("Đưa mặt vào khung oval — Tự động nhận diện...");
      autoFaceTriggerTimerRef.current = setTimeout(() => {
        handleVerifyFace();
      }, 850);
      return () => {
        if (autoFaceTriggerTimerRef.current) {
          clearTimeout(autoFaceTriggerTimerRef.current);
          autoFaceTriggerTimerRef.current = null;
        }
      };
    }
  }, [flowStep, cameraActive, isProcessing, errorMessage, scanResult, handleVerifyFace]);

  // Khóa cuộn tuyệt đối trên trình duyệt mobile khi ở Page 2 FaceID (loại bỏ hoàn toàn thanh cuộn bên phải)
  useEffect(() => {
    if (isOpen && flowStep === "FACE_VERIFY") {
      const prevBodyOverflow = document.body.style.overflow;
      const prevBodyTouchAction = document.body.style.touchAction;
      const prevHtmlOverflow = document.documentElement.style.overflow;

      document.body.style.overflow = "hidden";
      document.body.style.touchAction = "none";
      document.documentElement.style.overflow = "hidden";

      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.body.style.touchAction = prevBodyTouchAction;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [isOpen, flowStep]);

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

  // =========================================================================
  // PAGE 2: GIAO DIỆN QUÉT KHUÔN MẶT TOÀN MÀN HÌNH (IMMERSIVE FULL-SCREEN HUD)
  // Tinh giản 100% - Khóa cứng 1 trang, không nút ở đáy, chuẩn Stadium Capsule theo Ảnh 3
  // =========================================================================
  if (flowStep === "FACE_VERIFY") {
    return (
      <div
        onTouchMove={(e) => e.preventDefault()}
        className="fixed inset-0 w-screen h-[100dvh] max-h-[100dvh] z-50 bg-black flex flex-col justify-between select-none overflow-hidden touch-none overscroll-none animate-in fade-in duration-200"
      >
        {/* VIDEO CAMERA SELFIE TRÀN TOÀN BỘ MÀN HÌNH (100% VIEWPORT) */}
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          disablePictureInPicture
          className="absolute inset-0 w-full h-full object-cover scale-x-[-1] z-0"
        />

        {/* Placeholder Loading ban đầu */}
        {!cameraActive && !cameraError && (
          <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-slate-300 gap-3 z-10 animate-in fade-in duration-150">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Camera className="w-5 h-5 text-emerald-400 animate-pulse" />
              </div>
            </div>
            <p className="text-xs font-semibold text-slate-200">Đang bật Camera selfie...</p>
          </div>
        )}

        {/* Lỗi camera nếu có */}
        {cameraError && (
          <div className="absolute inset-0 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center z-30 text-slate-200 gap-3">
            <Camera className="w-10 h-10 text-rose-500" />
            <p className="text-xs max-w-xs leading-relaxed">{cameraError}</p>
            <button
              type="button"
              onClick={() => startCamera("user")}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              Thử lại camera
            </button>
          </div>
        )}

        {/* TOP FLOATING BAR: Đưa mục "Xác thực khuôn mặt" ra CHÍNH GIỮA, bỏ nút quét lại QR */}
        <div className="relative z-20 flex items-center justify-between px-4 sm:px-6 pt-4 sm:pt-6 w-full">
          {/* Huy hiệu GPS đồng bộ bên trái */}
          <div className="flex items-center justify-start shrink-0">
            <div
              className={`min-h-[38px] px-2.5 py-1 rounded-2xl backdrop-blur-md flex items-center gap-1.5 shadow-lg border ${
                gpsStatus === "denied"
                  ? "bg-rose-950/80 border-rose-500/50 text-rose-300"
                  : "bg-black/60 border-emerald-500/40 text-emerald-300"
              }`}
              title="Vị trí GPS trong bán kính quy định"
            >
              <div className="w-6 h-6 rounded-lg bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center shrink-0">
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="hidden min-[380px]:flex flex-col text-left leading-tight">
                <span className="font-bold text-[11px] text-white tracking-wide">GPS</span>
                <span className="text-[9px] text-emerald-300/90 font-medium whitespace-nowrap">Trong bán kính {companyRadius}m</span>
              </div>
            </div>
          </div>

          {/* Huy hiệu trung tâm: "Xác thực khuôn mặt" */}
          <div className="px-4 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-emerald-400 border border-emerald-500/40 text-xs font-bold tracking-wide flex items-center gap-2 shadow-xl shadow-black/40">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Xác thực khuôn mặt</span>
          </div>

          {/* Nút đóng ở góc phải */}
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md hover:bg-black/80 text-white/90 border border-white/20 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-lg shrink-0"
            title="Đóng (Esc)"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* CENTER: KHUNG QUÉT KHUÔN MẶT DẠNG STADIUM / CAPSULE CHUẨN ẢNH 3 */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-2">
          {/* Khung Capsule: 2 cạnh bên thẳng đứng, đỉnh và đáy cong nửa hình tròn */}
          <div className="relative w-[260px] sm:w-[280px] h-[380px] sm:h-[410px] rounded-[130px] sm:rounded-[140px] border-[3px] border-emerald-400 shadow-[0_0_35px_rgba(16,185,129,0.55),inset_0_0_20px_rgba(16,185,129,0.2)] flex items-center justify-center overflow-hidden">
            {/* HIỆU ỨNG TIA SÁNG CÔNG NGHỆ CHẠY QUANH ĐƯỜNG VIỀN CAPSULE KHI ĐANG LOAD KHUÔN MẶT */}
            {isProcessing && (
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none z-30"
                viewBox="0 0 260 390"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="cyberBorderBeam1" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0" />
                    <stop offset="40%" stopColor="#34d399" stopOpacity="0.8" />
                    <stop offset="70%" stopColor="#6ee7b7" stopOpacity="1" />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity="1" />
                  </linearGradient>
                  <filter id="neonBeamGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3" result="glow" />
                    <feMerge>
                      <feMergeNode in="glow" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Đường chạy phát sáng 1 chạy quanh viền Capsule */}
                <rect
                  x="2"
                  y="2"
                  width="256"
                  height="386"
                  rx="128"
                  ry="128"
                  fill="none"
                  stroke="url(#cyberBorderBeam1)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="220 844"
                  filter="url(#neonBeamGlow)"
                  className="animate-[cyberBorderTracer_2s_linear_infinite]"
                />

                {/* Đường chạy phát sáng 2 đối xứng chạy nối đuôi */}
                <rect
                  x="2"
                  y="2"
                  width="256"
                  height="386"
                  rx="128"
                  ry="128"
                  fill="none"
                  stroke="url(#cyberBorderBeam1)"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray="220 844"
                  filter="url(#neonBeamGlow)"
                  className="animate-[cyberBorderTracer_2s_linear_infinite_1s]"
                />
              </svg>
            )}

            {/* Tia quét laser chuyển động lên xuống bên trong hình Capsule */}
            <div className="absolute left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-[scanLaser_2.2s_ease-in-out_infinite_alternate]" />

            {/* Badge đếm ngược tự động nhận diện (khi chưa xử lý) */}
            {cameraActive && !isProcessing && (
              <div className="absolute top-4 px-3 py-1 rounded-full bg-emerald-950/85 border border-emerald-500/50 text-[10px] font-bold text-emerald-300 flex items-center gap-1.5 backdrop-blur-md shadow-lg">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Tự động quét sau 1s</span>
              </div>
            )}

            {/* HIỆU ỨNG ĐỘNG CÔNG NGHỆ CAO KHI ĐANG SO KHỚP XÁC NHẬN KHUÔN MẶT (CYBER BIOMETRIC AI HUD) */}
            {isProcessing && (
              <div className="absolute inset-0 bg-black/75 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20 animate-in fade-in duration-150 p-4">
                {/* Lớp sóng Radar xung kích tỏa ra */}
                <div className="absolute w-36 h-36 rounded-full border border-emerald-400/30 animate-[radarPulse_2s_ease-out_infinite]" />
                <div className="absolute w-48 h-48 rounded-full border border-emerald-500/20 animate-[radarPulse_2s_ease-out_infinite_0.6s]" />

                {/* Vòng quay công nghệ đứt đoạn xoay ngược chiều */}
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-400/80 animate-[spin_4s_linear_infinite]" />
                  {/* Vòng định vị góc bên trong xoay thuận chiều */}
                  <div className="absolute inset-2 rounded-full border-t-2 border-b-2 border-emerald-300 animate-[spin_1.5s_linear_infinite]" />
                  {/* Biểu tượng tâm phát sáng nhịp tim */}
                  <div className="relative flex items-center justify-center w-12 h-12 rounded-full bg-emerald-950/80 border border-emerald-400/60 shadow-[0_0_15px_rgba(16,185,129,0.8)]">
                    <UserCheck className="w-6 h-6 text-emerald-300 animate-pulse" />
                  </div>
                </div>

                {/* Khối text trạng thái công nghệ AI Biometric */}
                <div className="mt-5 flex flex-col items-center text-center space-y-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/50 text-[10px] font-mono font-bold text-emerald-300 tracking-wider shadow-md">
                    AI BIOMETRIC VERIFICATION
                  </span>
                  <p className="text-xs font-bold text-white tracking-wide">
                    Đang đối soát sinh trắc học AI...
                  </p>
                  <p className="text-[10px] text-emerald-400/80 font-mono">
                    Trích xuất vector 128-D • So khớp độ tương đồng
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* BOTTOM: ĐÃ BỎ HOÀN TOÀN MỤC NÚT Ở ĐÁY THEO YÊU CẦU NGƯỜI DÙNG
            Chỉ để padding đáy an toàn không có nội dung, giúp giao diện camera 100% sạch sẽ và trọn vẹn trong 1 trang */}
        <div className="relative z-20 pb-4 shrink-0" />

        <style jsx global>{`
          @keyframes scanLaser {
            0% {
              top: 3%;
              opacity: 0.6;
            }
            50% {
              opacity: 1;
            }
            100% {
              top: 97%;
              opacity: 0.6;
            }
          }
          @keyframes radarPulse {
            0% {
              transform: scale(0.6);
              opacity: 0.8;
            }
            100% {
              transform: scale(1.35);
              opacity: 0;
            }
          }
          @keyframes cyberBorderTracer {
            0% {
              stroke-dashoffset: 1064;
            }
            100% {
              stroke-dashoffset: 0;
            }
          }
        `}</style>
      </div>
    );
  }

  // =========================================================================
  // BƯỚC 1: GIAO DIỆN QUÉT MÃ QR KIOSK TOÀN MÀN HÌNH (IMMERSIVE FULL-SCREEN HUD)
  // Khung ngắm quét mã QR tràn màn hình 100%, hiệu ứng load giải mã lượng tử siêu công nghệ
  // =========================================================================
  if (flowStep === "SCAN_QR") {
    return (
      <div
        onTouchMove={(e) => e.preventDefault()}
        className="fixed inset-0 w-screen h-[100dvh] max-h-[100dvh] z-50 bg-black flex flex-col justify-between select-none overflow-hidden touch-none overscroll-none animate-in fade-in duration-200"
      >
        {/* VIDEO CAMERA SAU TRÀN TOÀN BỘ MÀN HÌNH (100% VIEWPORT) */}
        <video
          ref={videoRef}
          playsInline
          autoPlay
          muted
          disablePictureInPicture
          className="absolute inset-0 w-full h-full object-cover z-0"
        />

        {/* HIỆU ỨNG ĐỘNG SAO BĂNG BAY CHÉO MỜ DỊU Ở NỀN (SUBTLE AMBIENT METEOR SHOWER) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-[1] select-none">
          <div className="meteor-streak meteor-1" />
          <div className="meteor-streak meteor-2" />
          <div className="meteor-streak meteor-3" />
          <div className="meteor-streak meteor-4" />
          <div className="meteor-streak meteor-5" />
          <div className="meteor-streak meteor-6" />
        </div>

        {/* Placeholder Loading ban đầu */}
        {!cameraActive && !cameraError && (
          <div className="absolute inset-0 bg-slate-950 flex flex-col items-center justify-center text-slate-300 gap-3 z-10 animate-in fade-in duration-150">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-2 border-emerald-500/20 border-t-emerald-500 animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <Camera className="w-5 h-5 text-emerald-400 animate-pulse" />
              </div>
            </div>
            <p className="text-xs font-semibold text-slate-200">Đang kết nối Camera quét mã QR...</p>
            <p className="text-[10px] text-slate-400">Vui lòng chờ trong giây lát</p>
          </div>
        )}

        {/* Lỗi camera nếu có */}
        {cameraError && (
          <div className="absolute inset-0 bg-slate-900/95 p-6 flex flex-col items-center justify-center text-center z-30 text-slate-200 gap-3">
            <Camera className="w-10 h-10 text-rose-500" />
            <p className="text-xs max-w-xs leading-relaxed">{cameraError}</p>
            <button
              type="button"
              onClick={() => startCamera("environment")}
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              Thử lại camera
            </button>
          </div>
        )}

        {/* TOP FLOATING BAR: GLASSMORPHISM ĐẲNG CẤP */}
        <div className="relative z-20 flex flex-col items-center px-4 sm:px-6 pt-4 sm:pt-6 w-full space-y-2">
          <div className="flex items-start justify-between w-full gap-2">
            {/* CỤM GÓC TRÊN BÊN TRÁI: THẺ GPS & ICON ĐÃ BẬT VỊ TRÍ + WI-FI NGAY BÊN DƯỚI */}
            <div className="flex flex-col items-start gap-1.5 shrink-0">
              {/* THẺ GPS: Hiển thị đúng trạng thái định vị thực tế */}
              <button
                type="button"
                onClick={() => requestGpsLocation({ forceRestart: true })}
                className={`min-h-[42px] px-3 py-1.5 rounded-2xl backdrop-blur-md flex items-center gap-2 shadow-lg active:scale-95 cursor-pointer transition-all border ${
                  gpsStatus === "denied" || gpsStatus === "unsupported"
                    ? "bg-rose-950/80 border-rose-500/50 text-rose-300"
                    : gpsStatus === "ready" || hasClientLocation
                    ? "bg-black/65 border-emerald-500/40 text-emerald-300"
                    : "bg-black/65 border-amber-500/40 text-amber-300"
                }`}
                title="Bấm để cập nhật lại vị trí GPS"
              >
                <div
                  className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 ${
                    gpsStatus === "denied" || gpsStatus === "unsupported"
                      ? "bg-rose-500/20 border-rose-400/40"
                      : gpsStatus === "ready" || hasClientLocation
                      ? "bg-emerald-500/20 border-emerald-400/40"
                      : "bg-amber-500/20 border-amber-400/40"
                  }`}
                >
                  <MapPin
                    className={`w-4 h-4 ${
                      gpsStatus === "denied" || gpsStatus === "unsupported"
                        ? "text-rose-400"
                        : gpsStatus === "ready" || hasClientLocation
                        ? "text-emerald-400"
                        : "text-amber-400"
                    }`}
                  />
                </div>
                <div className="flex flex-col text-left leading-tight">
                  <span className="font-bold text-xs text-white tracking-wide">GPS</span>
                  <span
                    className={`text-[10px] font-medium ${
                      gpsStatus === "denied" || gpsStatus === "unsupported"
                        ? "text-rose-300/90"
                        : gpsStatus === "ready" || hasClientLocation
                        ? "text-emerald-300/90"
                        : "text-amber-300/90"
                    }`}
                  >
                    {gpsStatus === "ready" || hasClientLocation
                      ? `Trong bán kính ${companyRadius}m`
                      : gpsBlockReason === "insecure_context"
                      ? "Cần mở qua HTTPS"
                      : gpsStatus === "denied" || gpsStatus === "unsupported"
                      ? "Chưa cấp quyền vị trí"
                      : gpsStatus === "error"
                      ? "Chạm để lấy lại GPS"
                      : "Đang định vị GPS..."}
                  </span>
                </div>
              </button>

              {/* BIỂU TƯỢNG ICON ĐÃ BẬT VỊ TRÍ & WI-FI Ở GÓC TRÊN CÙNG NGAY BÊN DƯỚI MỤC GPS */}
              {(isWifiActive || gpsStatus === "ready" || hasClientLocation) && (
                <div
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/75 backdrop-blur-md border border-emerald-500/50 text-emerald-400 shadow-md shadow-black/60 animate-in fade-in duration-200 select-none"
                  title="Trạng thái kết nối: Wi-Fi & Vị trí GPS"
                >
                  {isWifiActive && (
                    <div className="flex items-center gap-1" title="Đã bật Wi-Fi">
                      <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                  )}
                  {isWifiActive && (gpsStatus === "ready" || hasClientLocation) && (
                    <span className="w-px h-2.5 bg-white/20" />
                  )}
                  {(gpsStatus === "ready" || hasClientLocation) && (
                    <div className="flex items-center gap-1" title="Đã bật Vị trí GPS">
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Huy hiệu trung tâm: "Quét Mã QR Kiosk" - Màu xanh lá */}
            <div className="hidden xs:flex px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-emerald-300 border border-emerald-500/40 text-xs font-bold tracking-wide items-center gap-2 shadow-xl shadow-black/40 mt-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Quét mã QR Kiosk</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-500/30">
                Bước 1/2
              </span>
            </div>

            {/* Nút đóng ở góc phải */}
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-md hover:bg-black/80 text-white/90 border border-white/20 flex items-center justify-center transition-all active:scale-95 cursor-pointer shadow-lg shrink-0"
              title="Đóng (Esc)"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* CẢNH BÁO CHƯA BẬT WI-FI: Chỉ hiển thị khi thiết bị thực sự chưa bật Wi-Fi và GPS chưa sẵn sàng. Khi đã bật Wi-Fi và định vị thì ẩn hoàn toàn 100% */}
          {!isWifiActive && gpsStatus !== "ready" && !hasClientLocation && (
            <div className="w-full max-w-sm px-3.5 py-2 rounded-2xl bg-black/75 backdrop-blur-md border border-emerald-500/40 text-emerald-200 flex items-center justify-between gap-2 shadow-xl animate-in fade-in duration-200">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0 text-emerald-400">
                  <WifiOff className="w-4 h-4" />
                </div>
                <div className="flex flex-col text-left leading-tight min-w-0">
                  <span className="font-bold text-xs text-white truncate">Chưa bật Wi-Fi</span>
                  <span className="text-[10px] text-emerald-300/80 truncate">Bật Wi-Fi để định vị chính xác</span>
                </div>
              </div>

              {/* Nút Bật Wi-Fi: Tự động chuyển hướng đến màn hình Cài đặt của thiết bị */}
              <a
                href="intent:#Intent;action=android.settings.WIFI_SETTINGS;end"
                onClick={() => {
                  try {
                    window.location.href = "intent:#Intent;action=android.settings.WIFI_SETTINGS;end";
                  } catch {
                    try {
                      window.location.href = "intent:#Intent;action=android.settings.SETTINGS;end";
                    } catch {
                      window.open("App-Prefs:root=WIFI", "_blank");
                    }
                  }
                }}
                className="shrink-0 min-h-[34px] px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-white font-bold text-[11px] cursor-pointer transition-all shadow-md shadow-emerald-500/20 flex items-center justify-center"
                aria-label="Chuyển đến màn hình Cài đặt Wi-Fi"
              >
                <span>Bật Wi-Fi</span>
              </a>
            </div>
          )}

          {/* Dropdown chọn nhân viên chỉ dành cho Admin */}
          {canSelectProxyEmployee && (
            <div className="w-full max-w-xs px-1">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="w-full min-h-[38px] py-1 px-3 rounded-xl border border-white/20 bg-black/60 backdrop-blur-md text-xs font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id} className="bg-slate-900 text-white">
                    {emp.employee_code} - {emp.full_name} ({emp.department || "Văn phòng"})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* CENTER: KHUNG NGẮM QUÉT MÃ QR FULL-SCREEN SIÊU CÔNG NGHỆ */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-2">
          {/* Khung ngắm chuẩn xác theo hình ảnh mẫu: Ngàm ngoài nét đứt + Ngàm trong nét liền + Thanh đáy phát quang */}
          <div
            className={`relative w-[260px] sm:w-[280px] h-[260px] sm:h-[280px] rounded-none transition-all duration-300 flex items-center justify-center overflow-hidden select-none ${
              scanDetected
                ? "shadow-[0_0_35px_rgba(52,211,153,0.95)] scale-95"
                : "shadow-[0_0_20px_rgba(0,0,0,0.5)]"
            }`}
          >
            {/* LƯỚI TỌA ĐỘ CYBER MỜ BÊN TRONG KHUNG NGẮM (SUBTLE BACKGROUND GRID) */}
            <div className="absolute inset-4 bg-[linear-gradient(to_right,rgba(52,211,153,0.07)_1px,transparent_1px),linear-gradient(to_bottom,rgba(52,211,153,0.07)_1px,transparent_1px)] bg-[size:22px_22px] pointer-events-none" />

            {/* LỚP SVG VECTOR CHUẨN XÁC THEO HÌNH ẢNH MẪU: NGÀM NGOÀI NÉT ĐỨT + NGÀM TRONG NÉT LIỀN + THANH ĐÁY NEON */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              viewBox="0 0 280 280"
              fill="none"
            >
              <defs>
                <filter id="reticleBracketGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="bottomNeonGlow" x="-20%" y="-40%" width="140%" height="180%">
                  <feGaussianBlur stdDeviation="4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <filter id="wideGlow" x="-20%" y="-100%" width="140%" height="300%">
                  <feGaussianBlur stdDeviation="6" />
                </filter>
                <linearGradient id="bottomNeonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#34d399" stopOpacity="0.4" />
                  <stop offset="20%" stopColor="#6ee7b7" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#d1fae5" stopOpacity="1" />
                  <stop offset="80%" stopColor="#6ee7b7" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#34d399" stopOpacity="0.4" />
                </linearGradient>
              </defs>

              {/* 1. 4 NGÀM GÓC NGOÀI NÉT ĐỨT (OUTER DASHED CORNER BRACKETS) */}
              <path
                d="M 6 38 V 6 H 38"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeOpacity="0.8"
                strokeLinecap="square"
              />
              <path
                d="M 242 6 H 274 V 38"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeOpacity="0.8"
                strokeLinecap="square"
              />
              <path
                d="M 6 242 V 274 H 38"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeOpacity="0.8"
                strokeLinecap="square"
              />
              <path
                d="M 242 274 H 274 V 242"
                stroke="#34d399"
                strokeWidth="2.5"
                strokeDasharray="5 4"
                strokeOpacity="0.8"
                strokeLinecap="square"
              />

              {/* 2. 4 NGÀM GÓC TRONG NÉT LIỀN (INNER SOLID CORNER BRACKETS) */}
              <path
                d="M 22 72 V 22 H 72"
                stroke="#34d399"
                strokeWidth="3.5"
                strokeLinecap="square"
                filter="url(#reticleBracketGlow)"
              />
              <path
                d="M 208 22 H 258 V 72"
                stroke="#34d399"
                strokeWidth="3.5"
                strokeLinecap="square"
                filter="url(#reticleBracketGlow)"
              />
              <path
                d="M 22 208 V 258 H 72"
                stroke="#34d399"
                strokeWidth="3.5"
                strokeLinecap="square"
                filter="url(#reticleBracketGlow)"
              />
              <path
                d="M 208 258 H 258 V 208"
                stroke="#34d399"
                strokeWidth="3.5"
                strokeLinecap="square"
                filter="url(#reticleBracketGlow)"
              />

              {/* 3. THANH ÁNH SÁNG PHÁT QUANG Ở ĐÁY (GLOWING NEON BOTTOM BAR) */}
              <line
                x1="20"
                y1="272"
                x2="260"
                y2="272"
                stroke="#34d399"
                strokeWidth="8"
                strokeOpacity="0.3"
                filter="url(#wideGlow)"
              />
              <line
                x1="20"
                y1="272"
                x2="260"
                y2="272"
                stroke="url(#bottomNeonGrad)"
                strokeWidth="3.5"
                strokeLinecap="square"
                filter="url(#bottomNeonGlow)"
              />
            </svg>

            {/* TÂM NGẮM Ô VUÔNG CHỮ THẬP CHÍNH GIỮA (CENTER SQUARE TARGET CROSSHAIR) */}
            {!isProcessing && !scanDetected && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-8 h-8 sm:w-9 sm:h-9 bg-emerald-950/50 border border-emerald-400/50 flex items-center justify-center shadow-[0_0_12px_rgba(52,211,153,0.3)]">
                  <div className="relative w-4 h-4 flex items-center justify-center">
                    <div className="w-3.5 h-[1.5px] bg-emerald-300" />
                    <div className="h-3.5 w-[1.5px] bg-emerald-300 absolute" />
                  </div>
                </div>
              </div>
            )}

            {/* TIA QUÉT LASER LƯỚT LÊN XUỐNG CÔNG NGHỆ CAO - MÀU XANH NGỌC */}
            {!isProcessing && !scanDetected && (
              <div className="absolute left-6 right-6 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_15px_#34d399] animate-[scanLaser_2.2s_ease-in-out_infinite_alternate] pointer-events-none" />
            )}

            {/* HIỆU ỨNG GIẢI MÃ LƯỢNG TỬ CÔNG NGHỆ CAO KHI BẮT ĐƯỢC MÃ (CYBER QR QUANTUM DECODING HUD) */}
            {isProcessing && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-xs flex flex-col items-center justify-center text-white z-20 animate-in fade-in duration-150 p-3">
                {/* Lớp sóng Radar xung kích tỏa ra */}
                <div className="absolute w-28 h-28 rounded-full border border-emerald-400/30 animate-[radarPulse_2s_ease-out_infinite]" />
                <div className="absolute w-40 h-40 rounded-full border border-emerald-500/20 animate-[radarPulse_2s_ease-out_infinite_0.6s]" />

                {/* Vòng quay số hóa công nghệ đứt đoạn xoay ngược chiều */}
                <div className="relative w-24 h-24 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-400/80 animate-[spin_4s_linear_infinite]" />
                  <div className="absolute inset-1.5 rounded-full border-t-2 border-b-2 border-emerald-300 animate-[spin_1.5s_linear_infinite]" />
                  {/* Biểu tượng tâm phát sáng nhịp tim */}
                  <div className="relative flex items-center justify-center w-11 h-11 rounded-full bg-emerald-950/80 border border-emerald-400/60 shadow-[0_0_20px_rgba(52,211,153,0.85)]">
                    <QrCode className="w-5 h-5 text-emerald-300 animate-pulse" />
                  </div>
                </div>

                {/* Khối text trạng thái công nghệ Cyber QR */}
                <div className="mt-3.5 flex flex-col items-center text-center space-y-1">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-400/50 text-[9.5px] font-mono font-bold text-emerald-300 tracking-wider shadow-md">
                    CYBER QR DECODING // ACTIVE
                  </span>
                  <p className="text-xs font-bold text-white tracking-wide">
                    Đang giải mã mã QR Kiosk...
                  </p>
                  <p className="text-[9.5px] text-emerald-400/80 font-mono">
                    Khóa tọa độ quang học • Xác thực HMAC Kiosk
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* CỤM NÚT ĐIỀU KHIỂN NỔI GLASSMORPHISM: BẬT ĐÈN FLASH & ZOOM 1x / 2x CHUẨN ZALO */}
          <div className="mt-4 flex items-center justify-center gap-3 z-15">
            {/* Nút Đèn Flash */}
            {torchSupported && (
              <button
                type="button"
                onClick={toggleTorch}
                className={`min-w-[44px] min-h-[44px] p-2.5 rounded-full backdrop-blur-md transition-all active:scale-95 cursor-pointer shadow-lg flex items-center justify-center ${
                  torchActive
                    ? "bg-emerald-500 text-white ring-2 ring-emerald-300"
                    : "bg-black/50 text-white/90 hover:bg-black/70 border border-white/20"
                }`}
                title={torchActive ? "Tắt đèn flash" : "Bật đèn flash"}
                aria-label="Đèn flash"
              >
                {torchActive ? <Flashlight className="w-4 h-4 fill-current" /> : <FlashlightOff className="w-4 h-4" />}
              </button>
            )}

            {/* Nút Zoom Nhanh 1x / 2x */}
            {zoomSupported && maxZoom >= 2 && (
              <button
                type="button"
                onClick={() => applyZoom(currentZoom > 1.2 ? 1 : 2)}
                className="min-w-[44px] min-h-[44px] px-3.5 py-1.5 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-md border border-white/20 text-white text-[11px] font-bold tracking-wider active:scale-95 cursor-pointer shadow-lg transition-all flex items-center justify-center"
                aria-label="Thu phóng máy ảnh"
              >
                {currentZoom > 1.2 ? "2x" : "1x"}
              </button>
            )}
          </div>

          {/* Thông báo lỗi nếu mã QR không hợp lệ hoặc hết hạn */}
          {errorMessage && (
            <div className="mt-3 max-w-xs px-3 py-2 rounded-xl bg-rose-950/85 backdrop-blur-md border border-rose-500/50 text-rose-200 text-xs flex items-center gap-2 animate-in fade-in duration-150 shadow-lg">
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
              <p className="leading-tight font-medium">{errorMessage}</p>
            </div>
          )}
        </div>

        {/* BOTTOM: CHỈ DẪN TỰ ĐỘNG QUÉT - KHÔNG HIỂN THỊ NÚT BẤM (AUTO QUÉT) */}
        <div className="relative z-20 pb-8 px-4 text-center shrink-0 flex flex-col items-center gap-2">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-black/65 backdrop-blur-md border border-emerald-500/40 text-emerald-300 text-xs font-semibold shadow-lg select-none">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>Đang tự động quét mã... Căn chỉnh QR vào khung ngắm</span>
          </div>
        </div>

        {/* MODAL THÔNG BÁO BẬT ĐỊNH VỊ: CHUẨN XÁC THEO HÌNH ẢNH MẪU NGƯỜI DÙNG CUNG CẤP */}
        {showLocationRequiredModal && (
          <div
            onClick={() => setShowLocationRequiredModal(false)}
            className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[340px] bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-2xl flex flex-col items-center text-center animate-in zoom-in-95 duration-200 border border-slate-100 dark:border-slate-800 cursor-default"
            >
              {/* Tiêu đề & Phụ đề theo đúng nguyên nhân chặn định vị */}
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {gpsBlockReason === "insecure_context"
                  ? "Cần mở bằng HTTPS"
                  : gpsBlockReason === "browser_denied"
                  ? "Trình duyệt chưa có quyền Vị trí"
                  : "Vui lòng bật định vị"}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {gpsBlockReason === "insecure_context"
                  ? "Trình duyệt di động chặn GPS trên kết nối HTTP nội bộ"
                  : gpsBlockReason === "browser_denied"
                  ? "Máy đã bật Vị trí nhưng trình duyệt đang chặn quyền truy cập"
                  : "Để quét QR chấm công, cần bật định vị GPS"}
              </p>

              {/* Graphic mô phỏng cài đặt hệ thống giống hình ảnh người dùng */}
              <div className="w-full bg-slate-50 dark:bg-slate-800/80 rounded-2xl p-4 my-5 border border-slate-100 dark:border-slate-700/60 select-none">
                <p className="text-[11px] text-slate-400 font-medium mb-3">
                  {gpsBlockReason === "browser_denied" ? "browser site settings" : "position service"}
                </p>

                {/* Dòng 1 mờ */}
                <div className="flex items-center justify-between opacity-35 mb-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-md bg-slate-300 dark:bg-slate-600" />
                    <div className="w-20 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                  <div className="w-8 h-4 rounded-full border border-slate-300 dark:border-slate-600" />
                </div>

                {/* Dòng 2 NỔI BẬT: Location có nút Switch ON xanh lá */}
                <div className="w-full bg-blue-500 text-white rounded-xl px-3.5 py-2.5 flex items-center justify-between shadow-md shadow-blue-500/25">
                  <span className="font-semibold text-xs tracking-wide">Location</span>
                  <div className="w-10 h-6 bg-emerald-400 rounded-full p-0.5 flex items-center justify-end shadow-inner">
                    <div className="w-5 h-5 bg-white rounded-full shadow-md" />
                  </div>
                </div>

                {/* Dòng 3 mờ */}
                <div className="flex items-center justify-between opacity-35 mt-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-5 h-5 rounded-md bg-slate-300 dark:bg-slate-600" />
                    <div className="w-16 h-2.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                  <div className="w-8 h-4 rounded-full border border-slate-300 dark:border-slate-600" />
                </div>
              </div>

              {/* Đoạn mô tả cụ thể theo từng nguyên nhân */}
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed max-w-[290px] mb-5 font-normal">
                {gpsBlockReason === "insecure_context"
                  ? "Vui lòng truy cập đúng địa chỉ HTTPS (hoặc localhost) để trình duyệt cho phép lấy tọa độ GPS chấm công."
                  : gpsBlockReason === "browser_denied"
                  ? "Bấm biểu tượng ổ khóa trên thanh địa chỉ trình duyệt → Quyền / Cài đặt trang web → Vị trí (Location) → Cho phép, rồi bấm Thử lại bên dưới."
                  : "Nếu máy bạn đã bật Vị trí nhưng trong phòng kín bắt sóng chậm, hãy bấm Thử lấy lại GPS hoặc kiểm tra Cài đặt hệ thống."}
              </p>

              {/* Nút hành động chính */}
              <button
                type="button"
                onClick={
                  gpsBlockReason === "browser_denied" || gpsBlockReason === "insecure_context"
                    ? () => {
                        setShowLocationRequiredModal(false);
                        requestGpsLocation({ forceRestart: true });
                      }
                    : handleOpenLocationSettings
                }
                className="w-full py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold text-sm shadow-lg shadow-blue-500/25 transition-all cursor-pointer"
              >
                {gpsBlockReason === "browser_denied" || gpsBlockReason === "insecure_context"
                  ? "Thử lấy lại vị trí"
                  : "OK"}
              </button>

              {gpsBlockReason !== "insecure_context" && (
                <button
                  type="button"
                  onClick={
                    gpsBlockReason === "browser_denied"
                      ? handleOpenLocationSettings
                      : () => {
                          setShowLocationRequiredModal(false);
                          requestGpsLocation({ forceRestart: true });
                        }
                  }
                  className="mt-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline transition-colors cursor-pointer py-1"
                >
                  {gpsBlockReason === "browser_denied"
                    ? "Hoặc mở Cài đặt vị trí thiết bị"
                    : "Thử lấy lại vị trí ngay (nếu đã bật sẵn)"}
                </button>
              )}

              {/* Nút Hủy bỏ */}
              <button
                type="button"
                onClick={() => setShowLocationRequiredModal(false)}
                className="mt-1.5 text-xs font-medium text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer py-1"
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        )}

        <style jsx global>{`
          .meteor-streak {
            position: absolute;
            width: 140px;
            height: 1.5px;
            background: linear-gradient(90deg, rgba(52, 211, 153, 0) 0%, rgba(52, 211, 153, 0.3) 60%, rgba(167, 243, 208, 0.7) 100%);
            border-radius: 9999px;
            transform-origin: left center;
            filter: drop-shadow(0 0 3px rgba(52, 211, 153, 0.5));
            pointer-events: none;
            opacity: 0;
          }
          .meteor-1 {
            top: -6%;
            left: 20%;
            animation: meteorFlow 5.2s linear infinite;
            animation-delay: 0s;
          }
          .meteor-2 {
            top: 12%;
            left: -5%;
            animation: meteorFlow 6s linear infinite;
            animation-delay: 1.6s;
          }
          .meteor-3 {
            top: -10%;
            left: 55%;
            animation: meteorFlow 4.8s linear infinite;
            animation-delay: 2.8s;
          }
          .meteor-4 {
            top: 28%;
            left: -8%;
            animation: meteorFlow 6.4s linear infinite;
            animation-delay: 4s;
          }
          .meteor-5 {
            top: -4%;
            left: 80%;
            animation: meteorFlow 5.5s linear infinite;
            animation-delay: 0.9s;
          }
          .meteor-6 {
            top: 48%;
            left: -10%;
            animation: meteorFlow 6.8s linear infinite;
            animation-delay: 2.3s;
          }
          @keyframes meteorFlow {
            0% {
              transform: rotate(45deg) translateX(0);
              opacity: 0;
            }
            15% {
              opacity: 0.28;
            }
            75% {
              opacity: 0.25;
            }
            100% {
              transform: rotate(45deg) translateX(700px);
              opacity: 0;
            }
          }
          @keyframes scanLaser {
            0% {
              top: 4%;
              opacity: 0.6;
            }
            50% {
              opacity: 1;
            }
            100% {
              top: 96%;
              opacity: 0.6;
            }
          }
          @keyframes radarPulse {
            0% {
              transform: scale(0.6);
              opacity: 0.8;
            }
            100% {
              transform: scale(1.35);
              opacity: 0;
            }
          }
          @keyframes squareBorderTracer {
            0% {
              stroke-dashoffset: 1104;
            }
            100% {
              stroke-dashoffset: 0;
            }
          }
        `}</style>
      </div>
    );
  }

  // =========================================================================
  // PAGE 1: DỮ LIỆU KẾT QUẢ XÁC THỰC (FACE_RESULT)
  // Hiển thị trong Modal Card chuẩn mực - Nâng cao cách đáy để không bị Bottom Nav che khuất
  // =========================================================================
  return (
    <div
      onClick={() => {
        stopCamera();
        onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 pb-16 sm:pb-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] sm:max-h-[90vh] cursor-default mb-10 sm:mb-0"
      >
        {/* MODAL HEADER: DÀNH CHO TRANG KẾT QUẢ XÁC THỰC */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center border ${
              faceErrorDetails
                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20"
                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
            }`}>
              {faceErrorDetails ? (
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
            </div>
            <div>
              <h2 className="font-bold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                {faceErrorDetails ? "Kết Quả Xác Thực" : "Chấm Công Thành Công"}
                {faceErrorDetails ? (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                    Chưa thành công
                  </span>
                ) : (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                    Thành công
                  </span>
                )}
              </h2>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {faceErrorDetails
                  ? "Đối soát sinh trắc học không trùng khớp"
                  : "Ghi nhận công vào hệ thống thành công"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-200/60 dark:border-slate-700/60"
            title="Đóng cửa sổ (Esc)"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODAL BODY: TRANG KẾT QUẢ XÁC THỰC */}
        <div className="p-3.5 sm:p-4 flex flex-col items-center overflow-y-auto">
          {scanResult ? (
            /* NHÁNH 1A: KẾT QUẢ XÁC THỰC THÀNH CÔNG */
            <div className="w-full flex flex-col items-center text-center py-0.5 space-y-2.5 animate-in zoom-in-95 duration-200">
              {/* Icon trạng thái thành công */}
              <div className="relative">
                <div
                  className={`w-12 h-12 rounded-full flex items-center justify-center shadow-md border-2 ${
                    scanResult.alreadyProcessed
                      ? "bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border-blue-400/40 shadow-blue-500/20"
                      : "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border-emerald-400/40 shadow-emerald-500/20"
                  }`}
                >
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="absolute -top-0.5 -right-0.5 bg-amber-400 text-slate-900 rounded-full p-0.5 shadow-xs">
                  <Sparkles className="w-2.5 h-2.5 fill-current" />
                </div>
              </div>

              <div>
                <span
                  className={`inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider mb-1 ${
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
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {scanResult.employee.name}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mã NV: <strong className="text-slate-700 dark:text-slate-200">{scanResult.employee.code}</strong> • {scanResult.employee.department}
                </p>
              </div>

              {/* Thông báo chi tiết */}
              <div
                className={`w-full p-2.5 rounded-2xl text-[11px] text-left border ${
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

              {/* Badge thông tin xác thực FaceID sinh trắc học */}
              {scanResult.matchConfidence !== undefined && (
                <div className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-xl px-2.5 py-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>
                    Sinh trắc học: Khớp {scanResult.matchConfidence}% • Liveness: Đạt chuẩn
                  </span>
                </div>
              )}

              {/* Thẻ thời gian và trạng thái */}
              <div className="w-full bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl p-2.5 flex items-center justify-around text-xs">
                <div className="text-center">
                  <span className="text-[9px] text-slate-400 font-medium block">Giờ ghi nhận</span>
                  <div className="flex items-center justify-center gap-1 mt-0.5 text-slate-800 dark:text-slate-100 font-mono font-bold text-sm">
                    <Clock className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{scanResult.time}</span>
                  </div>
                </div>

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />

                <div className="text-center">
                  <span className="text-[9px] text-slate-400 font-medium block">Trạng thái</span>
                  <span className="inline-block mt-0.5 font-bold text-slate-800 dark:text-slate-200 text-xs">
                    {scanResult.statusText}
                  </span>
                </div>
              </div>

              {/* Cụm 2 nút hành động Thành công: Nút Quét tiếp màu Xanh Lá nổi bật */}
              <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
                <button
                  type="button"
                  onClick={handleRetryQr}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Quét tiếp</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    stopCamera();
                    onClose();
                  }}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <span>Hoàn tất</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : faceErrorDetails ? (
            /* NHÁNH 1B: KẾT QUẢ XÁC THỰC THẤT BẠI / CẢNH BÁO BẢO MẬT */
            <div className="w-full flex flex-col items-center text-center py-0.5 space-y-2.5 animate-in zoom-in-95 duration-200">
              {/* Icon khiên đỏ cảnh báo bảo mật */}
              <div className="relative">
                <div className="w-12 h-12 rounded-full flex items-center justify-center bg-rose-100 dark:bg-rose-950/70 border-2 border-rose-300 dark:border-rose-800 text-rose-600 dark:text-rose-400 shadow-md shadow-rose-500/20">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 bg-rose-600 text-white rounded-full p-0.5 shadow-xs">
                  <X className="w-2.5 h-2.5 stroke-[3]" />
                </div>
              </div>

              <div>
                <span className="inline-block px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wider mb-1 bg-rose-50 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                  {challengeSession ? "XÁC THỰC KHUÔN MẶT CHƯA THÀNH CÔNG" : "QUÉT MÃ QR CHƯA THÀNH CÔNG"}
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {faceErrorDetails.employeeName || challengeSession?.employeeName || currentUser?.full_name || "Nhân viên"}
                </h3>
                {(faceErrorDetails.employeeCode || challengeSession?.employeeCode || currentUser?.employee_code) && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mã NV: <strong className="text-slate-700 dark:text-slate-200">{faceErrorDetails.employeeCode || challengeSession?.employeeCode || currentUser?.employee_code}</strong>
                    {faceErrorDetails.department || challengeSession?.department ? ` • ${faceErrorDetails.department || challengeSession?.department}` : ""}
                  </p>
                )}
              </div>

              {/* Thẻ thông báo lý do không khớp / cảnh báo bảo mật */}
              <div className="w-full p-2.5 rounded-2xl text-[11px] text-left bg-rose-50/90 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-rose-800 dark:text-rose-200">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
                  <div className="space-y-0.5 min-w-0">
                    <p className="font-bold text-rose-700 dark:text-rose-300">Thông báo từ hệ thống:</p>
                    <p className="leading-relaxed font-medium">
                      {faceErrorDetails.error}
                    </p>
                  </div>
                </div>
              </div>

              {/* Gợi ý khắc phục nhanh */}
              <div className="w-full p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-slate-600 dark:text-slate-300 text-[10.5px] text-left space-y-0.5">
                <span className="font-bold text-[9px] uppercase tracking-wider text-slate-400 block">
                  Gợi ý khắc phục:
                </span>
                <p className="leading-tight">
                  • Đảm bảo mã QR nằm trong bán kính cho phép và chưa hết hạn đổi mã
                </p>
                <p className="leading-tight">
                  • Đứng thẳng, đưa camera đối diện mã QR rõ nét và đủ ánh sáng
                </p>
              </div>

              {/* CỤM NÚT HÀNH ĐỘNG THẤT BẠI: NÚT QUÉT LẠI MÀU XANH LÁ NỔI BẬT THEO YÊU CẦU */}
              <div className="grid grid-cols-2 gap-2.5 w-full pt-1">
                {/* Nút 1: Quét lại mã QR - MÀU XANH LÁ BẮT BUỘC NHẤN VÀO MỚI ĐƯỢC QUÉT LẠI */}
                <button
                  type="button"
                  onClick={handleRetryQr}
                  className="w-full min-h-[44px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Scan className="w-4 h-4 shrink-0" />
                  <span className="truncate">Quét lại</span>
                </button>

                {challengeSession ? (
                  /* Nút 2: Quét khuôn mặt lại nếu đã qua bước QR */
                  <button
                    type="button"
                    onClick={handleRetryFace}
                    className="w-full min-h-[44px] py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-xs"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span className="truncate">Quét mặt lại</span>
                  </button>
                ) : (
                  /* Nút 2: Đóng modal */
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onClose();
                    }}
                    className="w-full min-h-[44px] py-2 px-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shadow-xs"
                  >
                    <X className="w-4 h-4 shrink-0" />
                    <span className="truncate">Đóng</span>
                  </button>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
