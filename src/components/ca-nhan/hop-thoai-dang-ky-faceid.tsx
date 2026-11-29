"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Camera,
  UserFocus,
  CheckCircle,
  WarningCircle,
  X,
  CircleNotch,
  ArrowsClockwise,
  UploadSimple,
  ShieldCheck,
  Lightning,
} from "@phosphor-icons/react";
import { extractBiometricVectorFromCanvas } from "@/lib/sinh-trac-hoc/dich-vu-khuon-mat";

interface HopThoaiDangKyFaceIdProps {
  isOpen: boolean;
  onClose: () => void;
  employeeName: string;
  employeeCode: string;
  employeeId?: string;
  isUpdate?: boolean;
  onSuccess: (enrolledAt: string, avatarUrl?: string) => void;
}

export default function HopThoaiDangKyFaceId({
  isOpen,
  onClose,
  employeeName,
  employeeCode,
  employeeId,
  isUpdate = false,
  onSuccess,
}: HopThoaiDangKyFaceIdProps) {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [enrollStatus, setEnrollStatus] = useState<string>("Đang kết nối camera...");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [autoCountdown, setAutoCountdown] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const autoCaptureTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Phát âm thanh tiếng tít thông báo thành công / thất bại chuẩn máy chấm công
  const playBeep = useCallback((type: "success" | "error" = "success") => {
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
        // Âm thanh ngọt ngào chuẩn máy chấm công (880Hz -> 1320Hz trong 150ms)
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

        // Rung phản hồi haptic trên điện thoại di động
        if (typeof navigator !== "undefined" && navigator.vibrate) {
          navigator.vibrate([40, 60, 40]);
        }
      } else {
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
      // Trình duyệt có thể chặn autoplay nếu chưa tương tác
    }
  }, []);

  // Hủy bộ đếm tự động chụp
  const cancelAutoCapture = useCallback(() => {
    if (autoCaptureTimerRef.current) {
      clearTimeout(autoCaptureTimerRef.current);
      autoCaptureTimerRef.current = null;
    }
    setAutoCountdown(null);
  }, []);

  // Tắt camera an toàn
  const stopCamera = useCallback(() => {
    cancelAutoCapture();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, [cancelAutoCapture]);

  // Bật camera
  const startCamera = useCallback(
    async (mode: "user" | "environment" = facingMode) => {
      stopCamera();
      setCameraError(null);
      setErrorMessage(null);
      setEnrollStatus("Đang yêu cầu quyền truy cập camera...");

      if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          "Trình duyệt không hỗ trợ truy cập camera trực tiếp. Vui lòng tải ảnh chân dung lên hoặc dùng trình duyệt hiện đại."
        );
        return;
      }

      try {
        const constraints: MediaStreamConstraints = {
          video: {
            facingMode: mode,
            width: { ideal: 640 },
            height: { ideal: 640 },
          },
          audio: false,
        };

        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current?.play().catch((err: unknown) => {
              console.warn("Lỗi autoPlay video:", err);
            });
            setCameraActive(true);
            setEnrollStatus("Vui lòng giữ khuôn mặt ở trung tâm khung hình oval và nhìn thẳng.");
          };
        }
      } catch (err: unknown) {
        console.error("Lỗi mở camera:", err);
        const name = (err as { name?: string })?.name;
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Bạn chưa cấp quyền truy cập Camera. Vui lòng nhấn vào biểu tượng ổ khóa cạnh URL để cấp quyền, hoặc tải ảnh chân dung có sẵn."
          );
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setCameraError("Không tìm thấy thiết bị camera nào trên máy. Vui lòng tải ảnh chân dung có sẵn.");
        } else {
          setCameraError("Không thể kích hoạt camera: " + ((err as Error)?.message || "Lỗi không xác định."));
        }
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setCapturedImage(null);
      setErrorMessage(null);
      startCamera("user");
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [isOpen, startCamera, stopCamera]);

  // Đổi camera trước / sau
  const toggleFacingMode = () => {
    const nextMode = facingMode === "user" ? "environment" : "user";
    setFacingMode(nextMode);
    startCamera(nextMode);
  };

  // Trích xuất ảnh selfie từ video với độ phân giải tối ưu (240px, chống lag buffer)
  const captureFrame = useCallback((): string | null => {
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

    ctx.drawImage(video, 0, 0, targetW, targetH);
    return canvas.toDataURL("image/jpeg", 0.65);
  }, []);

  // Xử lý gửi đăng ký khuôn mặt tốc độ cao (< 0.2s, Zero Delay)
  const handleEnrollFace = useCallback(async () => {
    cancelAutoCapture();
    if (!cameraActive || isProcessing || isSuccess) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage(null);
    setEnrollStatus("Đang khóa tọa độ khuôn mặt & trích xuất vector 128-D...");

    const abortCtrl = new AbortController();
    const timeoutId = setTimeout(() => abortCtrl.abort(), 12000); // 12s timeout bảo vệ

    try {
      // 1. Chụp ngay khung hình sắc nét từ camera (Zero Delay)
      const mainFace = captureFrame();
      if (!mainFace) {
        setErrorMessage("Không thể chụp ảnh từ camera. Vui lòng cho phép truy cập camera và thử lại.");
        setEnrollStatus("Lỗi camera");
        setIsProcessing(false);
        clearTimeout(timeoutId);
        playBeep("error");
        return;
      }

      setCapturedImage(mainFace);
      setEnrollStatus("Đang kiểm tra chống trùng lặp 1:N và mã hóa mẫu...");

      // Trích xuất vector không gian 128-D trực tiếp từ canvas uncompressed pixels
      const biometricVector = extractBiometricVectorFromCanvas(canvasRef.current || videoRef.current);

      // 2. Gửi đến API Đăng ký FaceID với cơ chế bảo vệ mạng
      const res = await fetch("/api/cham-cong/dang-ky-khuon-mat", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: abortCtrl.signal,
        body: JSON.stringify({
          employeeId: employeeId || undefined,
          faceImage: mainFace,
          biometricVector,
          frames: [mainFace],
        }),
      });

      clearTimeout(timeoutId);

      // Đọc response an toàn chống crash parse JSON
      let data: { success?: boolean; error?: string; message?: string; enrolledAt?: string } = {};
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          const raw = await res.text().catch(() => "");
          data = { success: false, error: raw.slice(0, 100) || `Lỗi phản hồi máy chủ (HTTP ${res.status})` };
        }
      } else {
        const raw = await res.text().catch(() => "");
        data = { success: false, error: `Máy chủ phản hồi mã lỗi ${res.status}: ${raw.slice(0, 100)}` };
      }

      if (res.ok && data.success) {
        setIsSuccess(true);
        setErrorMessage(null);
        setEnrollStatus(isUpdate ? "Cập nhật FaceID thành công!" : "Đăng ký FaceID thành công!");
        playBeep("success");
        stopCamera();

        // Kích hoạt callback và event toàn cục
        const enrolledAt = data.enrolledAt || new Date().toISOString();
        onSuccess(enrolledAt, mainFace);

        if (typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("employee_updated", {
              detail: { face_data: "ENROLLED", face_enrolled_at: enrolledAt },
            })
          );
        }

        setTimeout(() => {
          onClose();
        }, 1600);
      } else {
        const errMsg = data.error || "Không thể đăng ký FaceID. Vui lòng thử lại.";
        setErrorMessage(errMsg);
        setEnrollStatus("Đăng ký không thành công");
        playBeep("error");
      }
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      console.error("Lỗi đăng ký FaceID:", err);
      playBeep("error");
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMessage("Quá thời gian kết nối máy chủ (12s). Vui lòng kiểm tra lại kết nối mạng.");
        setEnrollStatus("Hết thời gian chờ");
      } else {
        const msg = (err instanceof Error ? err.message : String(err)) || "";
        setErrorMessage(
          msg.includes("Failed to fetch")
            ? "Lỗi kết nối máy chủ. Vui lòng kiểm tra đường truyền và thử lại."
            : msg || "Lỗi kết nối máy chủ"
        );
        setEnrollStatus("Lỗi kết nối máy chủ");
      }
    } finally {
      setIsProcessing(false);
    }
  }, [
    cancelAutoCapture,
    cameraActive,
    isProcessing,
    isSuccess,
    captureFrame,
    employeeId,
    isUpdate,
    playBeep,
    stopCamera,
    onSuccess,
    onClose,
  ]);

  // Bộ đếm thông minh tự động nhận diện khuôn mặt (Smart Auto-Snap) sau khi camera ổn định
  useEffect(() => {
    if (cameraActive && !isProcessing && !isSuccess && !errorMessage && !cameraError) {
      setAutoCountdown(1);
      const timer = setTimeout(() => {
        handleEnrollFace();
      }, 1100);
      autoCaptureTimerRef.current = timer;
      return () => {
        clearTimeout(timer);
        autoCaptureTimerRef.current = null;
      };
    } else {
      cancelAutoCapture();
    }
  }, [cameraActive, isProcessing, isSuccess, errorMessage, cameraError, handleEnrollFace, cancelAutoCapture]);

  // Hỗ trợ chọn ảnh chân dung tải lên
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    cancelAutoCapture();
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Vui lòng chọn một tệp hình ảnh chân dung (JPG, PNG).");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (event) => {
      const originalBase64 = event.target?.result as string;
      if (!originalBase64) return;

      setIsProcessing(true);
      setErrorMessage(null);
      setEnrollStatus("Đang tối ưu kích thước ảnh chân dung...");

      // Nén ảnh tải lên qua canvas để chống quá tải payload
      const img = new Image();
      img.onload = async () => {
        const maxDim = 320;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
        }
        const compressedBase64 = c.toDataURL("image/jpeg", 0.75);

        setCapturedImage(compressedBase64);
        setEnrollStatus("Đang phân tích ảnh chân dung tải lên...");

        const biometricVector = extractBiometricVectorFromCanvas(c);

        const abortCtrl = new AbortController();
        const timeoutId = setTimeout(() => abortCtrl.abort(), 12000);

        try {
          const res = await fetch("/api/cham-cong/dang-ky-khuon-mat", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            signal: abortCtrl.signal,
            body: JSON.stringify({
              employeeId: employeeId || undefined,
              faceImage: compressedBase64,
              biometricVector,
              frames: [compressedBase64],
            }),
          });
          clearTimeout(timeoutId);

          let data: { success?: boolean; error?: string; enrolledAt?: string } = {};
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
            data = { success: false, error: `Lỗi máy chủ (${res.status}): ${raw.slice(0, 100)}` };
          }

          if (res.ok && data.success) {
            setIsSuccess(true);
            setErrorMessage(null);
            setEnrollStatus(isUpdate ? "Cập nhật FaceID thành công!" : "Đăng ký FaceID thành công!");
            playBeep("success");
            const enrolledAt = data.enrolledAt || new Date().toISOString();
            onSuccess(enrolledAt, compressedBase64);

            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("employee_updated", {
                  detail: { face_data: "ENROLLED", face_enrolled_at: enrolledAt },
                })
              );
            }

            setTimeout(() => {
              onClose();
            }, 1600);
          } else {
            const errMsg = data.error || "Không thể phân tích khuôn mặt từ ảnh tải lên. Vui lòng thử ảnh khác.";
            setErrorMessage(errMsg);
            setEnrollStatus("Đăng ký không thành công");
            playBeep("error");
          }
        } catch (err: unknown) {
          clearTimeout(timeoutId);
          console.error("Lỗi tải ảnh:", err);
          playBeep("error");
          if (err instanceof DOMException && err.name === "AbortError") {
            setErrorMessage("Quá thời gian kết nối máy chủ (12s). Vui lòng thử lại.");
            setEnrollStatus("Hết thời gian chờ");
          } else {
            setErrorMessage("Lỗi kết nối máy chủ khi xử lý ảnh.");
            setEnrollStatus("Lỗi kết nối máy chủ");
          }
        } finally {
          setIsProcessing(false);
        }
      };
      img.src = originalBase64;
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-150">
        {/* HEADER MODAL */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="size-9 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shrink-0">
              <UserFocus size={20} weight="duotone" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isUpdate ? "Cập nhật Mẫu Khuôn Mặt (FaceID)" : "Đăng ký Mẫu Khuôn Mặt (FaceID)"}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Tài khoản: <strong className="text-slate-700 dark:text-slate-200">[{employeeCode}] {employeeName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* NỘI DUNG CHÍNH: KHUNG CAMERA SINH TRẮC HỌC */}
        <div className="p-4 sm:p-5 space-y-3.5 flex flex-col items-center">
          {/* VÙNG CAMERA HOẶC ẢNH ĐÃ CHỤP */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden bg-slate-950 border-2 border-slate-800 shadow-inner flex items-center justify-center">
            {/* 1. Trạng thái Thành Công */}
            {isSuccess && (
              <div className="absolute inset-0 z-30 bg-emerald-950/90 flex flex-col items-center justify-center text-white p-4 text-center space-y-2 animate-in fade-in zoom-in-95 duration-200">
                <div className="size-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg animate-bounce">
                  <CheckCircle size={36} weight="fill" />
                </div>
                <h4 className="text-base font-bold text-emerald-200">
                  {isUpdate ? "Cập nhật FaceID Thành Công!" : "Đăng ký FaceID Thành Công!"}
                </h4>
                <p className="text-xs text-emerald-300/90 leading-relaxed">
                  Mẫu sinh trắc học của bạn đã được mã hóa an toàn và sẵn sàng để chấm công.
                </p>
              </div>
            )}

            {/* 2. Video Camera Trực Tiếp */}
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              className={`w-full h-full object-cover transition-opacity duration-300 ${
                facingMode === "user" ? "scale-x-[-1]" : ""
              } ${cameraActive ? "opacity-100" : "opacity-0"}`}
            />

            {/* Khung hướng dẫn Oval sinh trắc học */}
            {cameraActive && !isSuccess && (
              <div className="absolute inset-0 z-10 pointer-events-none flex items-center justify-center p-6">
                <div className="w-48 h-56 rounded-[50%] border-2 border-dashed border-emerald-400/90 shadow-[0_0_20px_rgba(16,185,129,0.3)] animate-pulse relative flex items-center justify-center">
                  {/* Đường quét chuyển động nhẹ */}
                  <div className="absolute top-1/4 left-4 right-4 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent animate-pulse" />

                  {/* Badge tự động nhận diện */}
                  {autoCountdown !== null && (
                    <div className="absolute top-3 px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/50 text-[10px] font-semibold text-emerald-300 flex items-center gap-1 backdrop-blur-xs shadow-md">
                      <Lightning size={12} weight="fill" className="text-emerald-400" />
                      <span>Tự động quét sau 1s</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 3. Spinner đang nạp Camera */}
            {!cameraActive && !cameraError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-slate-300 p-4 text-center gap-2.5">
                <CircleNotch size={28} className="animate-spin text-emerald-400" />
                <span className="text-xs font-semibold">Đang kích hoạt camera...</span>
              </div>
            )}

            {/* 4. Lỗi Camera */}
            {cameraError && (
              <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-slate-300 p-4 text-center gap-2.5 bg-slate-900/95">
                <WarningCircle size={32} className="text-amber-400" weight="fill" />
                <p className="text-xs text-slate-300 leading-relaxed px-2">{cameraError}</p>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    type="button"
                    onClick={() => startCamera(facingMode)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <ArrowsClockwise size={14} />
                    <span>Thử lại</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer active:scale-95"
                  >
                    <UploadSimple size={14} weight="bold" />
                    <span>Tải ảnh lên</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* DÒNG HƯỚNG DẪN / TRẠNG THÁI */}
          <div className="w-full text-center space-y-1.5">
            {errorMessage ? (
              <div className="w-full p-2.5 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs flex items-center justify-between gap-2 text-left animate-in fade-in">
                <div className="flex items-start gap-2 min-w-0">
                  <WarningCircle size={16} className="text-red-500 shrink-0 mt-0.5" weight="fill" />
                  <span className="leading-relaxed font-medium truncate">{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setEnrollStatus("Vui lòng giữ khuôn mặt ở trung tâm khung hình oval và nhìn thẳng.");
                  }}
                  className="px-2 py-1 rounded-lg bg-red-100 dark:bg-red-900/80 hover:bg-red-200 text-red-800 dark:text-red-200 text-[11px] font-bold shrink-0 cursor-pointer transition-colors"
                >
                  Thử lại
                </button>
              </div>
            ) : (
              <p
                className={`text-xs font-semibold transition-colors ${
                  isSuccess
                    ? "text-emerald-600 dark:text-emerald-400"
                    : isProcessing
                    ? "text-blue-600 dark:text-blue-400 animate-pulse"
                    : "text-slate-700 dark:text-slate-300"
                }`}
              >
                {enrollStatus}
              </p>
            )}
            <p className="text-[11px] text-slate-400 leading-tight">
              Mỗi tài khoản sở hữu 1 FaceID duy nhất • Tự động đối chiếu chống trùng lặp sinh trắc học 1:N giữa các nhân viên.
            </p>
          </div>

          {/* NÚT THAO TÁC CHÍNH */}
          <div className="w-full flex items-center justify-center gap-2 pt-1">
            {cameraActive && !isSuccess && (
              <>
                <button
                  type="button"
                  onClick={toggleFacingMode}
                  disabled={isProcessing}
                  className="size-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-all active:scale-95 disabled:opacity-50"
                  title="Đổi camera trước / sau"
                  aria-label="Đổi camera trước / sau"
                >
                  <ArrowsClockwise size={18} weight="bold" />
                </button>

                <button
                  type="button"
                  onClick={handleEnrollFace}
                  disabled={isProcessing}
                  className="flex-1 min-h-[44px] px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs sm:text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <CircleNotch size={18} className="animate-spin" />
                      <span>Đang lưu FaceID...</span>
                    </>
                  ) : (
                    <>
                      <Camera size={18} weight="bold" />
                      <span>{isUpdate ? "Cập nhật FaceID ngay" : "Chụp & Lưu FaceID"}</span>
                    </>
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isProcessing || isSuccess}
              className="size-11 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer transition-all active:scale-95 disabled:opacity-50"
              title="Tải ảnh chân dung từ máy tính hoặc điện thoại"
              aria-label="Tải ảnh chân dung"
            >
              <UploadSimple size={18} weight="bold" />
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>

          {/* FOOTER BẢO VỆ DỮ LIỆU */}
          <div className="w-full pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[10.5px] text-slate-400 dark:text-slate-500 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500 shrink-0" weight="bold" />
              <span>1 Tài khoản = 1 FaceID • Chống trùng lặp 1:N</span>
            </span>
            <span className="font-mono text-[9px] bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-slate-500">
              NĐ 13/2023/NĐ-CP
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
