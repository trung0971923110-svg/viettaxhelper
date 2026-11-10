"use client";

import { useEffect, useRef, memo } from "react";

interface AmbientParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  color: string;
}

interface GlobeNode {
  x: number;
  y: number;
  z: number;
  size: number;
  colorType: "emerald" | "cyan" | "mint";
}

const AMBIENT_COLORS = [
  "rgba(16, 185, 129, ", // Emerald
  "rgba(20, 184, 166, ", // Teal
  "rgba(6, 182, 212, ",  // Cyan
  "rgba(52, 211, 153, ", // Mint
];

export const HieuUngNenSieuCongNghe = memo(function HieuUngNenSieuCongNghe() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationFrameId: number;
    let isVisible = true;
    let angleY = 0; // Góc quay quanh trục Y của quả cầu
    let satelliteAngle = 0; // Góc quay của vệ tinh quỹ đạo

    // 1. Khởi tạo kích thước canvas
    const handleResize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.scale(dpr, dpr);
    };

    handleResize();
    window.addEventListener("resize", handleResize);

    // Dừng render khi ẩn tab để tiết kiệm 100% tài nguyên
    const handleVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 2. Khởi tạo hạt bụi lượng tử môi trường
    const isMobile = window.innerWidth < 768;
    const ambientCount = isMobile ? 18 : 36;
    const ambientParticles: AmbientParticle[] = [];

    for (let i = 0; i < ambientCount; i++) {
      ambientParticles.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        radius: Math.random() * 1.5 + 0.8,
        alpha: Math.random() * 0.4 + 0.15,
        color: AMBIENT_COLORS[Math.floor(Math.random() * AMBIENT_COLORS.length)],
      });
    }

    // 3. Khởi tạo các điểm nút mạng dữ liệu trên bề mặt quả cầu 3D (Fibonacci Sphere Lattice)
    const nodeCount = isMobile ? 55 : 95;
    const globeNodes: GlobeNode[] = [];
    const phi = Math.PI * (3 - Math.sqrt(5)); // Golden ratio angle

    for (let i = 0; i < nodeCount; i++) {
      const y = 1 - (i / (nodeCount - 1)) * 2; // y đi từ 1 xuống -1
      const radiusAtY = Math.sqrt(1 - y * y);
      const theta = phi * i;

      const x = Math.cos(theta) * radiusAtY;
      const z = Math.sin(theta) * radiusAtY;

      const colors: Array<"emerald" | "cyan" | "mint"> = ["emerald", "cyan", "mint"];
      globeNodes.push({
        x,
        y,
        z,
        size: Math.random() * 1.6 + 1.2,
        colorType: colors[i % colors.length],
      });
    }

    // Góc nghiêng trục quả cầu 3D (tương tự độ nghiêng trục Trái Đất ~22.5 độ)
    const tiltX = 0.38;
    const sinTiltX = Math.sin(tiltX);
    const cosTiltX = Math.cos(tiltX);
    const fov = 750;

    // Vòng lặp render chính
    const render = () => {
      if (!isVisible) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }

      const width = window.innerWidth;
      const height = window.innerHeight;
      ctx.clearRect(0, 0, width, height);

      // Tọa độ tâm quả cầu: Nằm chính giữa màn hình (ngay sau khung QR)
      const centerX = width / 2;
      const centerY = height / 2;

      // Bán kính quả cầu thích ứng theo màn hình
      const globeRadius = isMobile
        ? Math.min(width * 0.48, 200)
        : Math.min(width * 0.24, height * 0.38, 310);

      // Cập nhật góc quay liên tục
      angleY += 0.0055;
      satelliteAngle += 0.016;

      const cosY = Math.cos(angleY);
      const sinY = Math.sin(angleY);

      // ==========================================
      // A. VẼ QUẢ CẦU CÔNG NGHỆ 3D (3D CYBER GLOBE)
      // ==========================================

      // 1. Vẽ các đường Vĩ tuyến 3D (Parallel Latitude Rings)
      const latitudes = [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75];
      const circleSegments = isMobile ? 32 : 48;

      for (let l = 0; l < latitudes.length; l++) {
        const latNorm = latitudes[l];
        const rRing = Math.sqrt(1 - latNorm * latNorm) * globeRadius;
        const yRing = latNorm * globeRadius;
        const isEquator = Math.abs(latNorm) < 0.2;

        ctx.beginPath();
        for (let s = 0; s <= circleSegments; s++) {
          const theta = (s / circleSegments) * Math.PI * 2;
          const x0 = Math.cos(theta) * rRing;
          const z0 = Math.sin(theta) * rRing;

          // Xoay quanh trục Y
          const x1 = x0 * cosY + z0 * sinY;
          const z1 = -x0 * sinY + z0 * cosY;

          // Nghiêng quanh trục X
          const y2 = yRing * cosTiltX - z1 * sinTiltX;
          const z2 = yRing * sinTiltX + z1 * cosTiltX;

          const projScale = fov / (fov + z2);
          const px = centerX + x1 * projScale;
          const py = centerY + y2 * projScale;

          if (s === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }

        ctx.strokeStyle = isEquator
          ? "rgba(6, 182, 212, 0.28)" // Xích đạo sáng màu Cyan
          : "rgba(16, 185, 129, 0.16)"; // Vĩ tuyến Emerald
        ctx.lineWidth = isEquator ? 1.2 : 0.75;
        ctx.stroke();
      }

      // 2. Vẽ các đường Kinh tuyến 3D (Meridian Longitude Rings)
      const meridianCount = isMobile ? 6 : 10;
      for (let m = 0; m < meridianCount; m++) {
        const azim = (m / meridianCount) * Math.PI;

        ctx.beginPath();
        for (let s = 0; s <= circleSegments; s++) {
          const theta = (s / circleSegments) * Math.PI * 2;
          // Tọa độ trên vòng tròn đứng
          const x0 = Math.sin(theta) * Math.cos(azim) * globeRadius;
          const y0 = Math.cos(theta) * globeRadius;
          const z0 = Math.sin(theta) * Math.sin(azim) * globeRadius;

          // Xoay quanh Y
          const x1 = x0 * cosY + z0 * sinY;
          const z1 = -x0 * sinY + z0 * cosY;

          // Nghiêng quanh X
          const y2 = y0 * cosTiltX - z1 * sinTiltX;
          const z2 = y0 * sinTiltX + z1 * cosTiltX;

          const projScale = fov / (fov + z2);
          const px = centerX + x1 * projScale;
          const py = centerY + y2 * projScale;

          if (s === 0) {
            ctx.moveTo(px, py);
          } else {
            ctx.lineTo(px, py);
          }
        }

        ctx.strokeStyle = "rgba(16, 185, 129, 0.15)";
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }

      // 3. Vẽ Vòng Quỹ Đạo Vệ Tinh Bao Quanh Quả Cầu (Orbital Ring tilted)
      const orbitRadius = globeRadius * 1.32;
      const tiltOrbit = 0.85; // Nghiêng góc 48 độ so với mặt ngang
      const cosOrbit = Math.cos(tiltOrbit);
      const sinOrbit = Math.sin(tiltOrbit);

      ctx.beginPath();
      for (let s = 0; s <= circleSegments; s++) {
        const theta = (s / circleSegments) * Math.PI * 2;
        const x0 = Math.cos(theta) * orbitRadius;
        const y0 = Math.sin(theta) * orbitRadius * cosOrbit;
        const z0 = Math.sin(theta) * orbitRadius * sinOrbit;

        const x1 = x0 * cosY + z0 * sinY;
        const z1 = -x0 * sinY + z0 * cosY;

        const y2 = y0 * cosTiltX - z1 * sinTiltX;
        const z2 = y0 * sinTiltX + z1 * cosTiltX;

        const projScale = fov / (fov + z2);
        const px = centerX + x1 * projScale;
        const py = centerY + y2 * projScale;

        if (s === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.strokeStyle = "rgba(20, 184, 166, 0.28)";
      ctx.lineWidth = 1;
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]); // Bỏ nét đứt

      // 4. Vẽ Vệ Tinh Công Nghệ Phát Sáng quay trên quỹ đạo
      const satX0 = Math.cos(satelliteAngle) * orbitRadius;
      const satY0 = Math.sin(satelliteAngle) * orbitRadius * cosOrbit;
      const satZ0 = Math.sin(satelliteAngle) * orbitRadius * sinOrbit;

      const satX1 = satX0 * cosY + satZ0 * sinY;
      const satZ1 = -satX0 * sinY + satZ0 * cosY;

      const satY2 = satY0 * cosTiltX - satZ1 * sinTiltX;
      const satZ2 = satY0 * sinTiltX + satZ1 * cosTiltX;

      const satScale = fov / (fov + satZ2);
      const satPx = centerX + satX1 * satScale;
      const satPy = centerY + satY2 * satScale;

      ctx.beginPath();
      ctx.arc(satPx, satPy, 3.5 * satScale, 0, Math.PI * 2);
      ctx.fillStyle = "#34d399";
      ctx.shadowBlur = 12;
      ctx.shadowColor = "#10b981";
      ctx.fill();
      ctx.shadowBlur = 0;

      // 5. Vẽ các Điểm Nút Dữ Liệu Phát Sáng (3D Data Nodes on Sphere)
      for (let i = 0; i < globeNodes.length; i++) {
        const node = globeNodes[i];
        const x0 = node.x * globeRadius;
        const y0 = node.y * globeRadius;
        const z0 = node.z * globeRadius;

        // Xoay trục Y
        const x1 = x0 * cosY + z0 * sinY;
        const z1 = -x0 * sinY + z0 * cosY;

        // Nghiêng trục X
        const y2 = y0 * cosTiltX - z1 * sinTiltX;
        const z2 = y0 * sinTiltX + z1 * cosTiltX;

        // Chiếu phối cảnh
        const projScale = fov / (fov + z2);
        const px = centerX + x1 * projScale;
        const py = centerY + y2 * projScale;

        // Độ sâu trường ảnh: Mặt trước (z2 > 0) sáng rực, mặt sau (z2 < 0) mờ dần
        const depthAlpha = Math.max(0.12, Math.min(0.9, (z2 + globeRadius) / (2 * globeRadius) + 0.15));

        ctx.beginPath();
        ctx.arc(px, py, node.size * projScale, 0, Math.PI * 2);

        if (node.colorType === "cyan") {
          ctx.fillStyle = `rgba(6, 182, 212, ${depthAlpha})`;
        } else if (node.colorType === "mint") {
          ctx.fillStyle = `rgba(52, 211, 153, ${depthAlpha})`;
        } else {
          ctx.fillStyle = `rgba(16, 185, 129, ${depthAlpha})`;
        }

        if (z2 > 0) {
          ctx.shadowBlur = 8;
          ctx.shadowColor = "#34d399";
        }
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // ==========================================
      // B. VẼ CÁC HẠT BỤI LƯỢNG TỬ TRÔI TỰ DO
      // ==========================================
      const maxDist = isMobile ? 80 : 120;

      for (let i = 0; i < ambientParticles.length; i++) {
        const p = ambientParticles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `${p.color}${p.alpha})`;
        ctx.fill();

        for (let j = i + 1; j < ambientParticles.length; j++) {
          const p2 = ambientParticles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < maxDist) {
            const lineAlpha = (1 - dist / maxDist) * 0.18;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(16, 185, 129, ${lineAlpha})`;
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }
      }

      animationFrameId = requestAnimationFrame(render);
    };

    animationFrameId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
      {/* 1. LƯỚI KHÔNG GIAN CYBER MATRIX NỀN SÂU */}
      <div
        className="absolute inset-0 opacity-[0.24]"
        style={{
          backgroundImage: `
            radial-gradient(circle at 50% 50%, rgba(16, 185, 129, 0.12) 1px, transparent 1px),
            linear-gradient(to right, rgba(16, 185, 129, 0.05) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(16, 185, 129, 0.05) 1px, transparent 1px)
          `,
          backgroundSize: "40px 40px, 40px 40px, 40px 40px",
          maskImage: "radial-gradient(ellipse 85% 75% at 50% 45%, #000 45%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 85% 75% at 50% 45%, #000 45%, transparent 100%)",
        }}
      />

      {/* 2. CÁC QUẦNG SÁNG AURORA KHÔNG GIAN (DYNAMIC GLOW ORBS) */}
      <div className="absolute -top-32 left-1/4 w-[28rem] h-[28rem] bg-emerald-500/12 rounded-full blur-[110px] animate-pulse" />
      <div
        className="absolute -bottom-32 right-1/4 w-[34rem] h-[34rem] bg-cyan-500/12 rounded-full blur-[130px] animate-pulse"
        style={{ animationDuration: "6s" }}
      />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[46rem] h-[46rem] bg-teal-500/6 rounded-full blur-[150px]" />

      {/* 3. CANVAS QUẢ CẦU 3D TOÁN HỌC QUAY LIÊN TỤC & HẠT LƯỢNG TỬ */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* 4. CHỈ SỐ KỸ THUẬT SỐ HUD TELEMETRY GÓC MÀN HÌNH */}
      <div className="hidden md:flex absolute top-18 left-6 items-center gap-2 text-[10px] font-mono text-emerald-400/60 uppercase tracking-widest">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
        <span>GLOBE_SPHERE // ROTATION_ACTIVE</span>
      </div>

      <div className="hidden md:flex absolute top-18 right-6 items-center gap-2 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
        <span>AXIS_TILT: 22.5° • ORBIT_SYNC: 60FPS</span>
      </div>

      <div className="hidden md:flex absolute bottom-12 left-6 items-center gap-2 text-[10px] font-mono text-slate-500/60 uppercase tracking-wider">
        <span>LAT: 10°46&apos;37&quot;N • LONG: 106°41&apos;43&quot;E</span>
      </div>

      <div className="hidden md:flex absolute bottom-12 right-6 items-center gap-2 text-[10px] font-mono text-emerald-400/50 uppercase tracking-wider">
        <span>BIOMETRIC_PULSE: 99.9%</span>
      </div>
    </div>
  );
});
