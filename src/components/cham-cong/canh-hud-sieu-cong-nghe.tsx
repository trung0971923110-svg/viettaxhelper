"use client";

import { memo } from "react";

/**
 * CÁNH NỀN TRÁI: QUẢ CẦU SỐ HOLOGRAM 3D VỚI VỆT SAO BĂNG QUỸ ĐẠO SIÊU CÔNG NGHỆ (THEO ẢNH MẪU)
 * - Quả cầu số Hologram 3D (Digital Globe) với mắt lưới lục giác, chấm bản đồ thế giới, các vòng HUD đo lường
 * - Hiệu ứng sao băng quỹ đạo: 3 luồng sao băng / vệt sáng neon uốn lượn 3D quay quanh quả cầu với đầu phát sáng và đuôi sao chổi rực rỡ
 * - Chùm tia chiếu Hologram ngược từ đáy
 * - Kích thước đại cảnh nền ẩn khổ lớn (680px - 1250px), hòa trộn êm dịu vào nền sâu
 */
export const CanhHudTrai = memo(function CanhHudTrai() {
  return (
    <div className="hidden md:block absolute left-[-220px] md:left-[-180px] lg:left-[-130px] xl:left-[-80px] 2xl:left-[-20px] top-1/2 -translate-y-1/2 w-[680px] md:w-[800px] lg:w-[920px] xl:w-[1050px] 2xl:w-[1250px] h-[680px] md:h-[800px] lg:h-[920px] xl:h-[1050px] 2xl:h-[1250px] pointer-events-none select-none z-0 opacity-[0.24] lg:opacity-[0.28] 2xl:opacity-[0.34] transition-opacity duration-1000 mix-blend-screen">
      <svg
        viewBox="0 0 500 500"
        className="w-full h-full drop-shadow-[0_0_50px_rgba(56,189,248,0.35)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          maskImage: "radial-gradient(ellipse 75% 75% at 50% 50%, #000 35%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 75% at 50% 50%, #000 35%, transparent 80%)",
        }}
      >
        <defs>
          {/* Vệt đuôi sao băng 1: Trắng -> Cyan -> Xanh Dương -> Trong suốt */}
          <linearGradient id="meteorTailGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="20%" stopColor="#38bdf8" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#06b6d4" stopOpacity="0.75" />
            <stop offset="80%" stopColor="#0284c7" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </linearGradient>

          {/* Vệt đuôi sao băng 2: Trắng -> Xanh Ngọc Neon -> Xanh Dương */}
          <linearGradient id="meteorTailGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#67e8f9" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>

          {/* Vệt đuôi sao băng 3: Trắng -> Mint Emerald -> Cyan */}
          <linearGradient id="meteorTailGrad3" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#34d399" stopOpacity="0.9" />
            <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
          </linearGradient>

          {/* Quầng sáng khối cầu 3D Hologram */}
          <radialGradient id="globeSphereAura" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="45%" stopColor="#0284c7" stopOpacity="0.22" />
            <stop offset="80%" stopColor="#0369a1" stopOpacity="0.06" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Lõi phát quang trung tâm quả cầu */}
          <radialGradient id="globeCoreGlow" cx="45%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#67e8f9" stopOpacity="0.75" />
            <stop offset="35%" stopColor="#06b6d4" stopOpacity="0.3" />
            <stop offset="70%" stopColor="#082f49" stopOpacity="0.08" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Chùm tia chiếu Hologram ngược từ đế */}
          <linearGradient id="holoBeamGrad" x1="50%" y1="100%" x2="50%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
            <stop offset="60%" stopColor="#0284c7" stopOpacity="0.12" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </linearGradient>

          {/* Bộ lọc phát sáng cực đại cho đầu sao băng */}
          <filter id="meteorSuperGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" result="blur1" />
            <feGaussianBlur stdDeviation="8" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* KEYFRAMES CHUYỂN ĐỘNG SAO BĂNG QUỸ ĐẠO */}
        <style>
          {`
            @keyframes meteorDash1 {
              0% { stroke-dashoffset: 720; }
              100% { stroke-dashoffset: 0; }
            }
            @keyframes meteorDash2 {
              0% { stroke-dashoffset: 800; }
              100% { stroke-dashoffset: 0; }
            }
            @keyframes meteorDash3 {
              0% { stroke-dashoffset: 650; }
              100% { stroke-dashoffset: 0; }
            }
            .anim-meteor-trail-1 {
              animation: meteorDash1 3.6s linear infinite;
            }
            .anim-meteor-trail-2 {
              animation: meteorDash2 4.8s linear infinite;
            }
            .anim-meteor-trail-3 {
              animation: meteorDash3 4.2s linear infinite;
            }
          `}
        </style>

        {/* 1. CHÙM TIA CHIẾU HOLOGRAM TỪ ĐÁY (PROJECTION BEAM FROM BASE) */}
        <g>
          {/* Nón ánh sáng phát lên */}
          <polygon points="230,440 270,440 345,320 155,320" fill="url(#holoBeamGrad)" />

          {/* Đế phát hình elip đồng tâm */}
          <ellipse cx="250" cy="440" rx="55" ry="14" fill="#020e1f" stroke="#38bdf8" strokeWidth="1.8" />
          <ellipse cx="250" cy="440" rx="35" ry="9" stroke="#06b6d4" strokeWidth="1.2" strokeDasharray="4 4" />
          <ellipse cx="250" cy="440" rx="16" ry="4" fill="#38bdf8" opacity="0.6" />

          {/* Các tia laser định hướng thẳng đứng */}
          <line x1="250" y1="440" x2="200" y2="330" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
          <line x1="250" y1="440" x2="250" y2="310" stroke="#67e8f9" strokeWidth="1.2" strokeDasharray="6 4" opacity="0.5" />
          <line x1="250" y1="440" x2="300" y2="330" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />
        </g>

        {/* 2. VỎ QUẢ CẦU 3D & LÕI PHÁT QUANG (HOLOGRAPHIC SPHERE CORE) */}
        <g>
          {/* Quầng sáng hình cầu */}
          <circle cx="250" cy="225" r="118" fill="url(#globeSphereAura)" />
          {/* Lõi phản chiếu nội bộ */}
          <circle cx="250" cy="225" r="88" fill="url(#globeCoreGlow)" />

          {/* Vành biên quả cầu nét đứt HUD */}
          <circle
            cx="250"
            cy="225"
            r="118"
            stroke="#0ea5e9"
            strokeWidth="1.6"
            strokeDasharray="8 6 18 6"
            opacity="0.65"
            className="animate-[spin_60s_linear_infinite]"
            style={{ transformOrigin: "250px 225px" }}
          />
        </g>

        {/* 3. LƯỚI KINH TUYẾN & VĨ TUYẾN 3D (3D MERIDIAN & PARALLEL LATTICE) */}
        <g opacity="0.6">
          {/* Trục kinh tuyến thẳng đứng */}
          <line x1="250" y1="107" x2="250" y2="343" stroke="#38bdf8" strokeWidth="1.4" opacity="0.75" />

          {/* Các vòng kinh tuyến elip cong 3D */}
          <ellipse cx="250" cy="225" rx="36" ry="118" fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="5 4" />
          <ellipse cx="250" cy="225" rx="76" ry="118" fill="none" stroke="#0284c7" strokeWidth="1" strokeDasharray="6 4" />
          <ellipse cx="250" cy="225" rx="106" ry="118" fill="none" stroke="#0284c7" strokeWidth="0.9" strokeDasharray="6 5" />

          {/* Các vòng vĩ tuyến (Xích đạo & các vĩ độ) */}
          <ellipse cx="250" cy="225" rx="118" ry="34" fill="none" stroke="#38bdf8" strokeWidth="1.5" opacity="0.8" />
          <ellipse cx="250" cy="172" rx="105" ry="26" fill="none" stroke="#06b6d4" strokeWidth="1" strokeDasharray="4 4" />
          <ellipse cx="250" cy="278" rx="105" ry="26" fill="none" stroke="#06b6d4" strokeWidth="1" strokeDasharray="4 4" />
          <ellipse cx="250" cy="135" rx="78" ry="18" fill="none" stroke="#0284c7" strokeWidth="0.8" strokeDasharray="3 3" />
          <ellipse cx="250" cy="315" rx="78" ry="18" fill="none" stroke="#0284c7" strokeWidth="0.8" strokeDasharray="3 3" />
        </g>

        {/* 4. CHÙM CHẤM BẢN ĐỒ THẾ GIỚI & MẮT LƯỚI LỤC GIÁC (DOT-MATRIX CONTINENTS & HEXAGONS) */}
        <g>
          {/* Lục giác liên kết công nghệ (Hexagonal Tech Clusters như trong ảnh) */}
          <g stroke="#38bdf8" strokeWidth="1.3" fill="none" opacity="0.75">
            {/* Cụm lục giác góc Đông Nam */}
            <polygon points="295,265 305,260 315,265 315,277 305,282 295,277" />
            <polygon points="315,265 325,260 335,265 335,277 325,282 315,277" />
            <polygon points="305,282 315,277 325,282 325,294 315,299 305,294" />
            <polygon points="285,282 295,277 305,282 305,294 295,299 285,294" />

            {/* Cụm lục giác góc Tây Bắc */}
            <polygon points="175,175 185,170 195,175 195,187 185,192 175,187" />
            <polygon points="195,175 205,170 215,175 215,187 205,192 195,187" />
          </g>

          {/* Mạng lưới liên kết dữ liệu đa điểm (Constellation Network Links) */}
          <g stroke="#67e8f9" strokeWidth="1.2" opacity="0.85">
            <line x1="210" y1="180" x2="255" y2="155" />
            <line x1="255" y1="155" x2="295" y2="185" />
            <line x1="295" y1="185" x2="275" y2="235" />
            <line x1="275" y1="235" x2="225" y2="230" />
            <line x1="225" y1="230" x2="210" y2="180" />
            <line x1="255" y1="155" x2="275" y2="235" strokeDasharray="3 3" opacity="0.6" />
            <line x1="210" y1="180" x2="180" y2="220" />
            <line x1="275" y1="235" x2="315" y2="270" />
          </g>

          {/* Các điểm nút mạng phát quang rực rỡ */}
          <g filter="url(#meteorSuperGlow)">
            <circle cx="210" cy="180" r="3.2" fill="#ffffff" />
            <circle cx="255" cy="155" r="3.8" fill="#67e8f9" />
            <circle cx="295" cy="185" r="3.2" fill="#ffffff" />
            <circle cx="275" cy="235" r="3.5" fill="#38bdf8" />
            <circle cx="225" cy="230" r="2.8" fill="#ffffff" />
            <circle cx="180" cy="220" r="2.5" fill="#34d399" />
            <circle cx="315" cy="270" r="3" fill="#67e8f9" />
          </g>

          {/* Ma trận chấm mô phỏng lục địa số (Digital Continent Dot Cloud) */}
          <g fill="#38bdf8" opacity="0.65">
            <circle cx="190" cy="150" r="1.5" />
            <circle cx="198" cy="145" r="1.8" />
            <circle cx="206" cy="148" r="1.5" />
            <circle cx="215" cy="140" r="1.6" />
            <circle cx="224" cy="138" r="1.4" />
            <circle cx="233" cy="144" r="1.7" />
            <circle cx="242" cy="142" r="1.5" />
            <circle cx="250" cy="135" r="1.8" />
            <circle cx="260" cy="140" r="1.6" />
            <circle cx="270" cy="145" r="1.5" />

            <circle cx="185" cy="195" r="1.6" />
            <circle cx="192" cy="202" r="1.4" />
            <circle cx="200" cy="198" r="1.8" />
            <circle cx="235" cy="200" r="1.5" />
            <circle cx="245" cy="205" r="1.7" />
            <circle cx="255" cy="195" r="1.5" />
            <circle cx="265" cy="202" r="1.6" />
            <circle cx="280" cy="210" r="1.8" />
            <circle cx="290" cy="215" r="1.5" />
            <circle cx="305" cy="220" r="1.6" />

            <circle cx="205" cy="255" r="1.5" />
            <circle cx="215" cy="262" r="1.6" />
            <circle cx="235" cy="270" r="1.8" />
            <circle cx="245" cy="265" r="1.5" />
            <circle cx="255" cy="275" r="1.7" />
            <circle cx="265" cy="285" r="1.4" />
            <circle cx="275" cy="290" r="1.6" />
          </g>
        </g>

        {/* 5. CÁC THƯỚC ĐO GÓC & VÒNG HUD RÌA QUẢ CẦU (CIRCULAR HUD GAUGES) */}
        <g>
          {/* Thước đo vòng cung phía Tây Nam */}
          <path
            d="M 122,260 A 138 138 0 0 1 146,328"
            fill="none"
            stroke="#0284c7"
            strokeWidth="4"
            strokeDasharray="4 3"
            opacity="0.6"
          />
          <path
            d="M 112,250 A 148 148 0 0 1 138,338"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1.5"
            opacity="0.5"
          />

          {/* Vòng ngắm radar HUD nhỏ ở Đông Bắc (như trong ảnh mẫu) */}
          <g transform="translate(345, 155)">
            <circle cx="0" cy="0" r="18" fill="none" stroke="#0ea5e9" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.75" />
            <circle cx="0" cy="0" r="10" fill="none" stroke="#38bdf8" strokeWidth="1" opacity="0.6" />
            <circle cx="0" cy="0" r="2.5" fill="#ffffff" />
            <line x1="-22" y1="0" x2="-14" y2="0" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="14" y1="0" x2="22" y2="0" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="0" y1="-22" x2="0" y2="-14" stroke="#38bdf8" strokeWidth="1.2" />
            <line x1="0" y1="14" x2="0" y2="22" stroke="#38bdf8" strokeWidth="1.2" />
          </g>

          {/* Vòng ngoài HUD xoay chậm */}
          <circle
            cx="250"
            cy="225"
            r="142"
            stroke="#06b6d4"
            strokeWidth="1"
            strokeDasharray="14 35 6 12 40 8"
            opacity="0.5"
            className="animate-[spin_45s_linear_infinite]"
            style={{ transformOrigin: "250px 225px" }}
          />
        </g>

        {/* 6. HIỆU ỨNG VỆT SAO BĂNG QUỸ ĐẠO 3D (3D ORBITING METEORS / COMET LIGHT RIBBONS) */}
        {/* === QUỸ ĐẠO 1 (ORBIT ALPHA: Nghiêng -30°, vệt sáng dài uốn lượn chính bao quanh cầu) === */}
        <g>
          {/* Ray quỹ đạo mờ làm đường dẫn */}
          <path
            d="M 105,170 C 120,80 340,110 395,190 C 450,270 380,350 260,360 C 150,370 70,300 80,225 C 85,185 95,180 105,170 Z"
            fill="none"
            stroke="#0369a1"
            strokeWidth="1"
            strokeDasharray="4 6"
            opacity="0.25"
          />

          {/* Vệt đuôi sao băng năng lượng neon 1 */}
          <path
            d="M 105,170 C 120,80 340,110 395,190 C 450,270 380,350 260,360 C 150,370 70,300 80,225 C 85,185 95,180 105,170 Z"
            fill="none"
            stroke="url(#meteorTailGrad1)"
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray="190 530"
            className="anim-meteor-trail-1"
            filter="url(#meteorSuperGlow)"
          />

          {/* Hạt nhân sao băng phát sáng lóa (Meteor Flare Head 1) */}
          <g>
            <animateMotion
              dur="3.6s"
              repeatCount="indefinite"
              path="M 105,170 C 120,80 340,110 395,190 C 450,270 380,350 260,360 C 150,370 70,300 80,225 C 85,185 95,180 105,170 Z"
            />
            {/* Lõi sáng rực */}
            <circle r="4.8" fill="#ffffff" filter="url(#meteorSuperGlow)" />
            {/* Quầng sáng neon xanh */}
            <circle r="10" fill="#38bdf8" opacity="0.6" filter="url(#meteorSuperGlow)" />
            {/* Tia sao 4 cánh */}
            <path d="M -9,0 L 9,0 M 0,-9 L 0,9" stroke="#ffffff" strokeWidth="1.5" />
          </g>
        </g>

        {/* === QUỸ ĐẠO 2 (ORBIT BETA: Nghiêng chéo +45°, vệt sao chổi băng qua mặt trước) === */}
        <g>
          {/* Ray quỹ đạo dẫn hướng */}
          <path
            d="M 390,150 C 420,230 330,320 220,350 C 120,375 70,310 85,220 C 100,135 210,85 315,100 C 365,110 380,130 390,150 Z"
            fill="none"
            stroke="#0284c7"
            strokeWidth="1"
            strokeDasharray="4 5"
            opacity="0.25"
          />

          {/* Vệt đuôi sao băng 2 */}
          <path
            d="M 390,150 C 420,230 330,320 220,350 C 120,375 70,310 85,220 C 100,135 210,85 315,100 C 365,110 380,130 390,150 Z"
            fill="none"
            stroke="url(#meteorTailGrad2)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="170 630"
            className="anim-meteor-trail-2"
            filter="url(#meteorSuperGlow)"
          />

          {/* Đầu sao băng 2 */}
          <g>
            <animateMotion
              dur="4.8s"
              repeatCount="indefinite"
              path="M 390,150 C 420,230 330,320 220,350 C 120,375 70,310 85,220 C 100,135 210,85 315,100 C 365,110 380,130 390,150 Z"
            />
            <circle r="4.2" fill="#ffffff" filter="url(#meteorSuperGlow)" />
            <circle r="8.5" fill="#67e8f9" opacity="0.65" filter="url(#meteorSuperGlow)" />
            <path d="M -7,0 L 7,0 M 0,-7 L 0,7" stroke="#ffffff" strokeWidth="1.2" />
          </g>
        </g>

        {/* === QUỸ ĐẠO 3 (ORBIT GAMMA: Vòng uốn lượn ngoài rộng như dải lụa năng lượng trong ảnh) === */}
        <g>
          {/* Vệt đuôi sao băng 3 */}
          <path
            d="M 140,290 C 80,210 120,115 230,90 C 340,65 425,120 430,205 C 435,290 350,375 240,365 C 160,355 150,330 140,290 Z"
            fill="none"
            stroke="url(#meteorTailGrad3)"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeDasharray="160 490"
            className="anim-meteor-trail-3"
            filter="url(#meteorSuperGlow)"
          />

          {/* Đầu sao băng 3 */}
          <g>
            <animateMotion
              dur="4.2s"
              repeatCount="indefinite"
              path="M 140,290 C 80,210 120,115 230,90 C 340,65 425,120 430,205 C 435,290 350,375 240,365 C 160,355 150,330 140,290 Z"
            />
            <circle r="3.8" fill="#ffffff" filter="url(#meteorSuperGlow)" />
            <circle r="8.5" fill="#34d399" opacity="0.55" filter="url(#meteorSuperGlow)" />
          </g>
        </g>

        {/* 7. HẠT BỤI LƯỢNG TỬ LƠ LỬNG QUANH QUẢ CẦU (SPARKLING QUANTUM DUST) */}
        <g fill="#ffffff">
          <circle cx="160" cy="130" r="1.5" className="animate-ping" />
          <circle cx="370" cy="280" r="2" className="animate-ping" />
          <circle cx="340" cy="110" r="1.8" className="animate-pulse" />
          <circle cx="130" cy="210" r="1.2" className="animate-pulse" />
          <circle cx="280" cy="380" r="1.5" className="animate-pulse" />
        </g>
      </svg>
    </div>
  );
});

/**
 * CÁNH NỀN PHẢI: MẠNG LƯỚI LIÊN KẾT SỐ TOÀN CẦU 3D (GLOBAL CYBER CONSTELLATION & GEODESIC HORIZON - THEO ẢNH MẪU)
 * - Đường chân trời vòm cầu số (Geodesic Network Dome) vươn lên từ góc dưới bên phải
 * - Mắt lưới tam giác không gian (Triangular Constellation Mesh) với các diện đa giác mờ phát sáng chiều sâu
 * - Các điểm nút trung tâm phát quang rực rỡ (Super-luminous Node Hubs) kèm tia lóe ống kính (Lens Flare Spikes) và quầng sáng nhịp thở
 * - Các cung liên kết truyền tin uốn lượn tầm cao (Curved Communication Arcs) với xung dữ liệu phát sáng di chuyển liên tục
 * - Nền bản đồ thế giới chấm ma trận (Dot-matrix World Map) và các dải sáng vát chéo góc trên (Diagonal Light Shards)
 * - Kích thước đại cảnh nền ẩn khổ lớn (680px - 1250px), hòa trộn êm dịu vào nền sâu
 */
export const CanhHudPhai = memo(function CanhHudPhai() {
  return (
    <div className="hidden md:block absolute right-[-220px] md:right-[-180px] lg:right-[-130px] xl:right-[-80px] 2xl:right-[-20px] top-1/2 -translate-y-1/2 w-[680px] md:w-[800px] lg:w-[920px] xl:w-[1050px] 2xl:w-[1250px] h-[680px] md:h-[800px] lg:h-[920px] xl:h-[1050px] 2xl:h-[1250px] pointer-events-none select-none z-0 opacity-[0.24] lg:opacity-[0.28] 2xl:opacity-[0.34] transition-opacity duration-1000 mix-blend-screen">
      <svg
        viewBox="0 0 500 500"
        className="w-full h-full drop-shadow-[0_0_50px_rgba(56,189,248,0.35)]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          maskImage: "radial-gradient(ellipse 75% 75% at 50% 50%, #000 35%, transparent 80%)",
          WebkitMaskImage: "radial-gradient(ellipse 75% 75% at 50% 50%, #000 35%, transparent 80%)",
        }}
      >
        <defs>
          {/* Gradient cung truyền dữ liệu phát sáng */}
          <linearGradient id="netArcBeamGrad1" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0" />
            <stop offset="25%" stopColor="#06b6d4" stopOpacity="0.4" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="75%" stopColor="#38bdf8" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="netArcBeamGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="30%" stopColor="#67e8f9" stopOpacity="0.8" />
            <stop offset="70%" stopColor="#0284c7" stopOpacity="0.3" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </linearGradient>

          {/* Gradient dải sáng vát chéo góc trên (Diagonal Light Shards) */}
          <linearGradient id="diagonalShardGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.4" />
            <stop offset="40%" stopColor="#0369a1" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#020817" stopOpacity="0" />
          </linearGradient>

          {/* Quầng sáng chân trời vòm cầu (Geodesic Horizon Glow) */}
          <radialGradient id="meshHorizonGlow" cx="80%" cy="80%" r="75%">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="40%" stopColor="#0284c7" stopOpacity="0.2" />
            <stop offset="75%" stopColor="#082f49" stopOpacity="0.05" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Quầng sáng điểm nút trung tâm (Lens Flare Node Glow) */}
          <radialGradient id="nodeHubFlare" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
            <stop offset="25%" stopColor="#67e8f9" stopOpacity="0.85" />
            <stop offset="55%" stopColor="#0284c7" stopOpacity="0.4" />
            <stop offset="100%" stopColor="transparent" stopOpacity="0" />
          </radialGradient>

          {/* Bộ lọc phát sáng cực đại (Super Glow) */}
          <filter id="netSuperGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="blur1" />
            <feGaussianBlur stdDeviation="7.5" result="blur2" />
            <feMerge>
              <feMergeNode in="blur2" />
              <feMergeNode in="blur1" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* KEYFRAME ANIMATIONS CHO XUNG TÍN HIỆU VÀ CUNG TRUYỀN DỮ LIỆU */}
        <style>
          {`
            @keyframes netArcRunner1 {
              0% { stroke-dashoffset: 460; }
              100% { stroke-dashoffset: 0; }
            }
            @keyframes netArcRunner2 {
              0% { stroke-dashoffset: 520; }
              100% { stroke-dashoffset: 0; }
            }
            @keyframes netArcRunner3 {
              0% { stroke-dashoffset: 400; }
              100% { stroke-dashoffset: 0; }
            }
            @keyframes nodeFlareBreathing {
              0%, 100% { transform: scale(0.92); opacity: 0.85; }
              50% { transform: scale(1.15); opacity: 1; }
            }
            .anim-net-arc-1 {
              animation: netArcRunner1 3.2s linear infinite;
            }
            .anim-net-arc-2 {
              animation: netArcRunner2 4.2s linear infinite;
            }
            .anim-net-arc-3 {
              animation: netArcRunner3 3.6s linear infinite;
            }
          `}
        </style>

        {/* 1. DẢI SÁNG HÌNH HỌC VÁT CHÉO GÓC TRÊN BÊN TRÁI (DIAGONAL CYBER LIGHT SHARDS) */}
        <g opacity="0.75">
          <polygon points="10,0 160,0 290,165 140,165" fill="url(#diagonalShardGrad)" />
          <polygon points="120,0 240,0 360,150 240,150" fill="url(#diagonalShardGrad)" opacity="0.6" />
          <line x1="30" y1="0" x2="270" y2="240" stroke="#38bdf8" strokeWidth="1.6" opacity="0.35" />
          <line x1="90" y1="0" x2="330" y2="240" stroke="#67e8f9" strokeWidth="1.2" opacity="0.3" strokeDasharray="8 4" />
          <line x1="160" y1="0" x2="380" y2="220" stroke="#0ea5e9" strokeWidth="1" opacity="0.25" />
        </g>

        {/* 2. MA TRẬN CHẤM BẢN ĐỒ THẾ GIỚI Ở NỬA TRÊN NỀN (DOT-MATRIX WORLD MAP IN DEPTH) */}
        <g fill="#38bdf8" opacity="0.45">
          {/* Lục địa phía Tây Bắc (Bắc Mỹ / Châu Âu) */}
          <circle cx="80" cy="90" r="1.5" />
          <circle cx="92" cy="85" r="1.8" />
          <circle cx="104" cy="88" r="1.5" />
          <circle cx="116" cy="82" r="1.7" />
          <circle cx="128" cy="86" r="1.6" />
          <circle cx="140" cy="80" r="1.8" />
          <circle cx="152" cy="84" r="1.5" />
          <circle cx="164" cy="92" r="1.7" />
          <circle cx="176" cy="88" r="1.5" />
          <circle cx="188" cy="82" r="1.8" />

          <circle cx="85" cy="105" r="1.6" />
          <circle cx="98" cy="100" r="1.5" />
          <circle cx="110" cy="104" r="1.8" />
          <circle cx="122" cy="98" r="1.5" />
          <circle cx="135" cy="102" r="1.6" />
          <circle cx="148" cy="108" r="1.8" />
          <circle cx="160" cy="104" r="1.5" />
          <circle cx="172" cy="110" r="1.7" />
          <circle cx="185" cy="105" r="1.6" />

          {/* Lục địa phía Đông Bắc (Á - Âu / Đông Á) */}
          <circle cx="240" cy="70" r="1.6" />
          <circle cx="252" cy="65" r="1.8" />
          <circle cx="265" cy="72" r="1.5" />
          <circle cx="278" cy="68" r="1.7" />
          <circle cx="290" cy="75" r="1.6" />
          <circle cx="302" cy="70" r="1.8" />
          <circle cx="315" cy="74" r="1.5" />
          <circle cx="328" cy="82" r="1.7" />
          <circle cx="340" cy="78" r="1.6" />
          <circle cx="355" cy="85" r="1.8" />
          <circle cx="370" cy="90" r="1.5" />
          <circle cx="385" cy="98" r="1.7" />
          <circle cx="400" cy="105" r="1.6" />
          <circle cx="415" cy="112" r="1.5" />
          <circle cx="430" cy="120" r="1.8" />

          <circle cx="260" cy="90" r="1.5" />
          <circle cx="272" cy="85" r="1.7" />
          <circle cx="285" cy="92" r="1.8" />
          <circle cx="298" cy="88" r="1.5" />
          <circle cx="310" cy="95" r="1.6" />
          <circle cx="325" cy="102" r="1.7" />
          <circle cx="338" cy="98" r="1.5" />
          <circle cx="350" cy="108" r="1.8" />
          <circle cx="365" cy="115" r="1.5" />
          <circle cx="380" cy="122" r="1.7" />
          <circle cx="395" cy="130" r="1.6" />
          <circle cx="410" cy="138" r="1.5" />

          {/* Các chấm liên kết trung gian (Châu Phi / Nam Á) */}
          <circle cx="160" cy="135" r="1.7" />
          <circle cx="172" cy="142" r="1.5" />
          <circle cx="185" cy="150" r="1.8" />
          <circle cx="198" cy="158" r="1.5" />
          <circle cx="210" cy="165" r="1.6" />
          <circle cx="225" cy="172" r="1.7" />
          <circle cx="240" cy="180" r="1.5" />
          <circle cx="255" cy="188" r="1.8" />
          <circle cx="270" cy="195" r="1.5" />

          {/* Đường nối mạng dữ liệu tầm xa trên bản đồ chấm */}
          <g stroke="#0284c7" strokeWidth="1" strokeDasharray="4 4" opacity="0.5">
            <line x1="140" y1="80" x2="265" y2="72" />
            <line x1="265" y1="72" x2="340" y2="78" />
            <line x1="340" y1="78" x2="415" y2="112" />
            <line x1="172" y1="110" x2="255" y2="188" />
            <line x1="255" y1="188" x2="365" y2="280" />
          </g>
        </g>

        {/* 3. VÒM CẦU SỐ & QUẦNG SÁNG CHÂN TRỜI (GEODESIC HORIZON DOME & AURA) */}
        <g>
          {/* Quầng sáng lớn bao trùm vòm cầu chân trời */}
          <ellipse cx="440" cy="460" rx="340" ry="240" fill="url(#meshHorizonGlow)" />

          {/* Đường cung chân trời chính (Main Horizon Rim) */}
          <path
            d="M 30,490 C 130,340 300,265 500,250"
            fill="none"
            stroke="#0ea5e9"
            strokeWidth="2.5"
            opacity="0.85"
            filter="url(#netSuperGlow)"
          />

          {/* Các đường vĩ tuyến cong tạo độ sâu 3D cho vòm cầu */}
          <path d="M 60,500 C 150,375 320,300 500,290" fill="none" stroke="#0284c7" strokeWidth="1.5" strokeDasharray="6 4" opacity="0.6" />
          <path d="M 110,500 C 200,410 350,340 500,330" fill="none" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="5 4" opacity="0.5" />
          <path d="M 170,500 C 260,440 390,380 500,375" fill="none" stroke="#0369a1" strokeWidth="1" strokeDasharray="4 4" opacity="0.4" />

          {/* Các đường kinh tuyến nan hoa tỏa ra từ góc dưới */}
          <path d="M 140,440 C 240,450 360,470 480,500" fill="none" stroke="#06b6d4" strokeWidth="1" opacity="0.45" />
          <path d="M 210,380 C 300,400 400,430 500,460" fill="none" stroke="#06b6d4" strokeWidth="1.2" opacity="0.5" />
          <path d="M 300,330 C 380,360 450,400 500,420" fill="none" stroke="#06b6d4" strokeWidth="1.2" opacity="0.55" />
          <path d="M 360,280 C 430,320 470,360 500,380" fill="none" stroke="#38bdf8" strokeWidth="1.4" opacity="0.65" />
        </g>

        {/* 4. MẮT LƯỚI TAM GIÁC KHÔNG GIAN (TRIANGULAR CONSTELLATION MESH FACETS) */}
        <g>
          {/* Các diện đa giác mờ phát sáng tạo hiệu ứng vòm mạng khối 3D (Faceted Mesh) */}
          <polygon points="300,330 365,280 425,340" fill="#0284c7" opacity="0.14" />
          <polygon points="210,380 300,330 270,430" fill="#38bdf8" opacity="0.09" />
          <polygon points="300,330 425,340 370,405" fill="#06b6d4" opacity="0.12" />
          <polygon points="140,440 210,380 190,480" fill="#0284c7" opacity="0.08" />
          <polygon points="365,280 460,295 425,340" fill="#38bdf8" opacity="0.15" />
          <polygon points="425,340 485,360 450,425" fill="#06b6d4" opacity="0.11" />
          <polygon points="270,430 370,405 340,480" fill="#0284c7" opacity="0.08" />

          {/* Hệ thống các đường nối mắt lưới tam giác (Mesh Vector Edges) */}
          <g stroke="#38bdf8" strokeWidth="1.3" opacity="0.75">
            {/* Hàng 1 (Gần chân trời trên) */}
            <line x1="365" y1="280" x2="460" y2="295" />
            <line x1="460" y1="295" x2="500" y2="305" />
            <line x1="300" y1="330" x2="365" y2="280" />
            <line x1="365" y1="280" x2="425" y2="340" />

            {/* Hàng 2 (Trung tâm vòm cầu) */}
            <line x1="210" y1="380" x2="300" y2="330" />
            <line x1="300" y1="330" x2="425" y2="340" />
            <line x1="425" y1="340" x2="460" y2="295" />
            <line x1="425" y1="340" x2="485" y2="360" />
            <line x1="425" y1="340" x2="370" y2="405" />
            <line x1="300" y1="330" x2="370" y2="405" />
            <line x1="300" y1="330" x2="270" y2="430" />

            {/* Hàng 3 (Phía trước vòm cầu) */}
            <line x1="140" y1="440" x2="210" y2="380" />
            <line x1="210" y1="380" x2="270" y2="430" />
            <line x1="270" y1="430" x2="370" y2="405" />
            <line x1="370" y1="405" x2="450" y2="425" />
            <line x1="450" y1="425" x2="485" y2="360" />
            <line x1="370" y1="405" x2="340" y2="480" />
            <line x1="270" y1="430" x2="340" y2="480" />
            <line x1="140" y1="440" x2="190" y2="480" />
            <line x1="210" y1="380" x2="190" y2="480" />

            {/* Các đường liên kết chéo tăng mật độ mạng */}
            <line x1="210" y1="380" x2="365" y2="280" strokeDasharray="4 3" opacity="0.5" />
            <line x1="270" y1="430" x2="425" y2="340" strokeDasharray="5 3" opacity="0.45" />
            <line x1="140" y1="440" x2="270" y2="430" strokeDasharray="4 4" opacity="0.4" />
          </g>

          {/* Xung truyền dữ liệu chạy trên các thanh vi mạch liên kết */}
          <g stroke="url(#netArcBeamGrad2)" strokeWidth="2.8" strokeLinecap="round" filter="url(#netSuperGlow)">
            <line x1="210" y1="380" x2="365" y2="280" strokeDasharray="35 180" className="anim-net-arc-1" />
            <line x1="300" y1="330" x2="425" y2="340" strokeDasharray="30 160" className="anim-net-arc-3" />
            <line x1="365" y1="280" x2="460" y2="295" strokeDasharray="25 140" className="anim-net-arc-2" />
            <line x1="270" y1="430" x2="370" y2="405" strokeDasharray="30 150" className="anim-net-arc-1" />
          </g>
        </g>

        {/* 5. CÁC CUNG LIÊN KẾT TRUYỀN TIN UỐN LƯỢN TẦM CAO (CURVED COMMUNICATION ARCS) */}
        <g>
          {/* Cung 1: Bắn từ trạm 210,380 lên đỉnh 365,280 */}
          <path
            d="M 210,380 Q 280,240 365,280"
            fill="none"
            stroke="#0284c7"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            opacity="0.4"
          />
          <path
            d="M 210,380 Q 280,240 365,280"
            fill="none"
            stroke="url(#netArcBeamGrad1)"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeDasharray="80 280"
            className="anim-net-arc-1"
            filter="url(#netSuperGlow)"
          />

          {/* Cung 2: Bắn từ trạm 140,440 vút cao qua 425,340 */}
          <path
            d="M 140,440 Q 280,180 425,340"
            fill="none"
            stroke="#06b6d4"
            strokeWidth="1.2"
            strokeDasharray="5 5"
            opacity="0.35"
          />
          <path
            d="M 140,440 Q 280,180 425,340"
            fill="none"
            stroke="url(#netArcBeamGrad1)"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray="100 360"
            className="anim-net-arc-2"
            filter="url(#netSuperGlow)"
          />

          {/* Cung 3: Bắn từ trạm 300,330 bay ra ngoài biên 485,360 */}
          <path
            d="M 300,330 Q 400,220 485,360"
            fill="none"
            stroke="#38bdf8"
            strokeWidth="1"
            strokeDasharray="4 4"
            opacity="0.35"
          />
          <path
            d="M 300,330 Q 400,220 485,360"
            fill="none"
            stroke="url(#netArcBeamGrad1)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeDasharray="70 260"
            className="anim-net-arc-3"
            filter="url(#netSuperGlow)"
          />
        </g>

        {/* 6. CÁC ĐIỂM NÚT TRUNG TÂM PHÁT QUANG RỰC RỠ (SUPER-LUMINOUS NODE HUBS & FLARES) */}
        <g>
          {/* === HUB 1: Điểm nút chính đỉnh cao (365, 280) - Rực rỡ nhất như trong ảnh === */}
          <g transform="translate(365, 280)">
            {/* Quầng sáng lớn thở nhịp */}
            <circle cx="0" cy="0" r="28" fill="url(#nodeHubFlare)" opacity="0.85" className="animate-pulse" />
            {/* Vòng sóng beacon lan tỏa */}
            <circle cx="0" cy="0" r="14" fill="none" stroke="#67e8f9" strokeWidth="1.5" className="animate-ping" />
            {/* Lõi sao trắng sáng lóa */}
            <circle cx="0" cy="0" r="5" fill="#ffffff" filter="url(#netSuperGlow)" />
            {/* Tia sáng hình chữ thập (Cross Flare Spikes) */}
            <line x1="-24" y1="0" x2="24" y2="0" stroke="#ffffff" strokeWidth="1.8" filter="url(#netSuperGlow)" />
            <line x1="0" y1="-24" x2="0" y2="24" stroke="#ffffff" strokeWidth="1.8" filter="url(#netSuperGlow)" />
            <line x1="-12" y1="-12" x2="12" y2="12" stroke="#67e8f9" strokeWidth="1" />
            <line x1="12" y1="-12" x2="-12" y2="12" stroke="#67e8f9" strokeWidth="1" />
          </g>

          {/* === HUB 2: Điểm nút trung tâm (425, 340) - Cực sáng như trong ảnh === */}
          <g transform="translate(425, 340)">
            <circle cx="0" cy="0" r="24" fill="url(#nodeHubFlare)" opacity="0.8" className="animate-pulse" />
            <circle cx="0" cy="0" r="12" fill="none" stroke="#38bdf8" strokeWidth="1.5" className="animate-ping" />
            <circle cx="0" cy="0" r="4.5" fill="#ffffff" filter="url(#netSuperGlow)" />
            {/* Vệt lóe ngang dài đặc trưng lens flare */}
            <line x1="-30" y1="0" x2="30" y2="0" stroke="#ffffff" strokeWidth="1.6" filter="url(#netSuperGlow)" />
            <line x1="0" y1="-16" x2="0" y2="16" stroke="#ffffff" strokeWidth="1.4" filter="url(#netSuperGlow)" />
          </g>

          {/* === HUB 3: Điểm nút trung chuyển (300, 330) === */}
          <g transform="translate(300, 330)">
            <circle cx="0" cy="0" r="18" fill="url(#nodeHubFlare)" opacity="0.75" />
            <circle cx="0" cy="0" r="4" fill="#ffffff" filter="url(#netSuperGlow)" />
            <line x1="-15" y1="0" x2="15" y2="0" stroke="#67e8f9" strokeWidth="1.4" />
            <line x1="0" y1="-15" x2="0" y2="15" stroke="#67e8f9" strokeWidth="1.4" />
          </g>

          {/* === HUB 4: Điểm nút tiền cảnh (210, 380) === */}
          <g transform="translate(210, 380)">
            <circle cx="0" cy="0" r="20" fill="url(#nodeHubFlare)" opacity="0.8" className="animate-pulse" />
            <circle cx="0" cy="0" r="4.2" fill="#ffffff" filter="url(#netSuperGlow)" />
            <circle cx="0" cy="0" r="8" fill="none" stroke="#34d399" strokeWidth="1.2" />
            <line x1="-18" y1="0" x2="18" y2="0" stroke="#ffffff" strokeWidth="1.5" />
            <line x1="0" y1="-18" x2="0" y2="18" stroke="#ffffff" strokeWidth="1.5" />
          </g>

          {/* === CÁC ĐIỂM NÚT PHỤ VỆ TINH PHÁT QUANG (SECONDARY SATELLITE NODES) === */}
          <g filter="url(#netSuperGlow)">
            <circle cx="140" cy="440" r="3.5" fill="#67e8f9" />
            <circle cx="270" cy="430" r="3.8" fill="#ffffff" />
            <circle cx="370" cy="405" r="3.6" fill="#38bdf8" />
            <circle cx="460" cy="295" r="3.4" fill="#ffffff" />
            <circle cx="485" cy="360" r="3.2" fill="#67e8f9" />
            <circle cx="450" cy="425" r="3" fill="#38bdf8" />
            <circle cx="190" cy="480" r="2.8" fill="#67e8f9" />
            <circle cx="340" cy="480" r="2.8" fill="#ffffff" />
          </g>
        </g>

        {/* 7. HẠT BỤI NĂNG LƯỢNG LƠ LỬNG TRONG KHÔNG GIAN SỐ (QUANTUM ENERGY PARTICLES) */}
        <g fill="#ffffff">
          <circle cx="260" cy="270" r="1.6" className="animate-ping" />
          <circle cx="440" cy="240" r="2" className="animate-ping" />
          <circle cx="180" cy="340" r="1.4" className="animate-pulse" />
          <circle cx="330" cy="220" r="1.8" className="animate-pulse" />
          <circle cx="480" cy="410" r="1.5" className="animate-pulse" />
        </g>
      </svg>
    </div>
  );
});
