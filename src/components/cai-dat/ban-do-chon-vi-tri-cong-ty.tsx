"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  MapPin,
  MagnifyingGlass,
  NavigationArrow,
  CheckCircle,
  WarningCircle,
  ArrowSquareOut,
  Crosshair,
  Info,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowsClockwise,
  MapTrifold,
  Compass,
} from "@phosphor-icons/react";
import { parseCoordinatesFromInput } from "@/lib/tien-ich/trich-xuat-toa-do-maps";

interface BanDoChonViTriCongTyProps {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  radiusMeters: number | null | undefined;
  address?: string;
  onChange: (coords: { latitude: number; longitude: number; radiusMeters: number }) => void;
}

export default function BanDoChonViTriCongTy({
  latitude,
  longitude,
  radiusMeters = 100,
  address = "",
  onChange,
}: BanDoChonViTriCongTyProps) {
  // Tọa độ mặc định: Tòa nhà TAS Building, 28 Liễu Giai, Ba Đình, Hà Nội (21.034522, 105.815243)
  const defaultLat = 21.034522;
  const defaultLng = 105.815243;

  const currentLat = typeof latitude === "number" && !isNaN(latitude) ? latitude : defaultLat;
  const currentLng = typeof longitude === "number" && !isNaN(longitude) ? longitude : defaultLng;
  const currentRadius = typeof radiusMeters === "number" && !isNaN(radiusMeters) && radiusMeters > 0 ? radiusMeters : 100;

  const [inputUrl, setInputUrl] = useState<string>("");
  const [mapMode, setMapMode] = useState<"google" | "interactive">("google");
  const [parseFeedback, setParseFeedback] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  // Xử lý khi dán link Google Maps hoặc tọa độ
  const handleExtractFromInput = useCallback(
    (textToParse: string) => {
      const text = textToParse.trim();
      if (!text) {
        setParseFeedback({ type: null, message: "" });
        return;
      }

      const parsed = parseCoordinatesFromInput(text);
      if (parsed) {
        onChange({
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          radiusMeters: currentRadius,
        });
        setParseFeedback({
          type: "success",
          message: `✓ Đã trích xuất tọa độ thành công: ${parsed.latitude}, ${parsed.longitude}`,
        });
      } else {
        setParseFeedback({
          type: "error",
          message: "Không tìm thấy tọa độ hợp lệ. Vui lòng dán link Google Maps hoặc tọa độ dạng: 21.034522, 105.815243",
        });
      }
    },
    [currentRadius, onChange]
  );

  // Lấy vị trí GPS hiện tại của máy Admin
  const handleGetCurrentLocation = useCallback(() => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setParseFeedback({
        type: "error",
        message: "Trình duyệt không hỗ trợ Geolocation",
      });
      return;
    }

    setIsLocating(true);
    setParseFeedback({ type: null, message: "" });

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange({
          latitude: lat,
          longitude: lng,
          radiusMeters: currentRadius,
        });
        setParseFeedback({
          type: "success",
          message: `✓ Đã lấy vị trí GPS thực tế thành công (Độ chính xác: ±${Math.round(pos.coords.accuracy)}m)`,
        });
      },
      (err) => {
        setIsLocating(false);
        setParseFeedback({
          type: "error",
          message: `Không thể lấy vị trí hiện tại: ${err.message}`,
        });
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  }, [currentRadius, onChange]);

  // Bộ vi chỉnh D-pad 4 hướng (mỗi lần nhấp dịch chuyển ~15-20 mét)
  // 1 độ vĩ ~ 111,000m => 15m ~ 0.000135 độ
  // 1 độ kinh ~ 103,600m => 15m ~ 0.000145 độ
  const handleNudge = useCallback(
    (deltaLat: number, deltaLng: number, directionName: string) => {
      const newLat = Number((currentLat + deltaLat).toFixed(6));
      const newLng = Number((currentLng + deltaLng).toFixed(6));
      onChange({
        latitude: newLat,
        longitude: newLng,
        radiusMeters: currentRadius,
      });
      setParseFeedback({
        type: "success",
        message: `✓ Đã dịch chuyển vị trí sang hướng ${directionName} (~15m): ${newLat}, ${newLng}`,
      });
    },
    [currentLat, currentLng, currentRadius, onChange]
  );

  // Khôi phục vị trí mặc định (TAS Building, 28 Liễu Giai)
  const handleResetDefault = useCallback(() => {
    onChange({
      latitude: defaultLat,
      longitude: defaultLng,
      radiusMeters: 100,
    });
    setParseFeedback({
      type: "success",
      message: "✓ Đã đặt lại vị trí mặc định (TAS Building, 28 Liễu Giai, Ba Đình, Hà Nội)",
    });
  }, [defaultLat, defaultLng, onChange]);

  // Lắng nghe sự kiện click chọn trên bản đồ từ iframe (Leaflet Mode)
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "MAP_COORD_SELECTED") {
        const { lat, lng } = e.data;
        if (typeof lat === "number" && typeof lng === "number") {
          onChange({
            latitude: Number(lat.toFixed(6)),
            longitude: Number(lng.toFixed(6)),
            radiusMeters: currentRadius,
          });
          setParseFeedback({
            type: "success",
            message: `✓ Đã chọn điểm trên bản đồ: ${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          });
        }
      }
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [currentRadius, onChange]);

  // Tạo mã HTML nhúng Leaflet nền sáng sủa, không bao giờ bị đen
  const mapHtml = useMemo(() => {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #f8fafc; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .custom-hint { position: absolute; top: 10px; right: 10px; z-index: 1000; background: rgba(255, 255, 255, 0.95); color: #0284c7; padding: 6px 12px; border-radius: 8px; font-size: 11px; border: 1px solid rgba(2, 132, 199, 0.3); pointer-events: none; font-weight: 700; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
    .leaflet-container { background: #f8fafc !important; }
  </style>
</head>
<body>
  <div class="custom-hint">💡 Nhấp hoặc kéo ghim để chọn vị trí</div>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var lat = ${currentLat};
    var lng = ${currentLng};
    var radius = ${currentRadius};

    var map = L.map('map', { attributionControl: false }).setView([lat, lng], 16);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19
    }).addTo(map);

    var marker = L.marker([lat, lng], { draggable: true }).addTo(map);
    var circle = L.circle([lat, lng], {
      color: '#059669',
      fillColor: '#10b981',
      fillOpacity: 0.2,
      radius: radius
    }).addTo(map);

    marker.bindPopup("<b>Trụ sở Doanh nghiệp</b><br/>Bán kính: " + radius + "m").openPopup();

    function updatePosition(newLat, newLng) {
      marker.setLatLng([newLat, newLng]);
      circle.setLatLng([newLat, newLng]);
      window.parent.postMessage({ type: 'MAP_COORD_SELECTED', lat: newLat, lng: newLng }, '*');
    }

    marker.on('dragend', function(e) {
      var coord = e.target.getLatLng();
      updatePosition(coord.lat, coord.lng);
    });

    map.on('click', function(e) {
      updatePosition(e.latlng.lat, e.latlng.lng);
    });

    // Khắc phục triệt để lỗi 0 height khi iframe nằm trong modal
    setTimeout(function() { map.invalidateSize(); }, 250);
    setTimeout(function() { map.invalidateSize(); }, 750);
    window.addEventListener('resize', function() { map.invalidateSize(); });
  </script>
</body>
</html>`;
  }, [currentLat, currentLng, currentRadius]);

  const googleMapsUrl = `https://www.google.com/maps?q=${currentLat},${currentLng}`;

  return (
    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-3">
      {/* Tiêu đề Phân hệ */}
      <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
          <Crosshair size={16} weight="duotone" className="text-blue-600 dark:text-blue-400" />
          Vị trí Bản đồ & Hàng rào Địa lý Chấm công (GPS Geofencing)
        </span>
        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
          Chống gian lận Video Call
        </span>
      </div>

      {/* 1. KHỐI DÁN LINK HOẶC TỌA ĐỘ GOOGLE MAPS */}
      <div>
        <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300 text-xs">
          Dán link Google Maps hoặc Tọa độ văn phòng:
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1 min-w-0">
            <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                handleExtractFromInput(e.target.value);
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (text) {
                  setInputUrl(text);
                  handleExtractFromInput(text);
                }
              }}
              placeholder="Dán link Google Maps (VD: https://maps.app.goo.gl/... hoặc 21.034522, 105.815243)"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
          </div>

          <button
            type="button"
            onClick={handleGetCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-semibold border border-blue-200 dark:border-blue-800 transition-all cursor-pointer shrink-0 disabled:opacity-50"
            title="Lấy tọa độ vị trí bạn đang đứng tại công ty"
          >
            <NavigationArrow size={14} className={isLocating ? "animate-spin" : ""} />
            <span>{isLocating ? "Đang dò GPS..." : "Vị trí của tôi"}</span>
          </button>
        </div>

        {/* Thông báo phân tích link */}
        {parseFeedback.type && (
          <p
            className={`text-[10.5px] mt-1.5 font-medium flex items-center gap-1.5 ${
              parseFeedback.type === "success" ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
            }`}
          >
            {parseFeedback.type === "success" ? <CheckCircle size={13} weight="fill" /> : <WarningCircle size={13} weight="fill" />}
            <span>{parseFeedback.message}</span>
          </p>
        )}
      </div>

      {/* 2. KHU VỰC BẢN ĐỒ VỚI CHUYỂN ĐỔI CHẾ ĐỘ XEM SÁNG RÕ */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Thanh chuyển chế độ xem: Google Maps vs Bản đồ tương tác */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-200/70 dark:bg-slate-700/70 border border-slate-300/60 dark:border-slate-600/60">
            <button
              type="button"
              onClick={() => setMapMode("google")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mapMode === "google"
                  ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <MapTrifold size={13} weight={mapMode === "google" ? "fill" : "regular"} />
              <span>Google Maps (Sáng rõ / Chuẩn)</span>
            </button>

            <button
              type="button"
              onClick={() => setMapMode("interactive")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mapMode === "interactive"
                  ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Crosshair size={13} weight={mapMode === "interactive" ? "fill" : "regular"} />
              <span>🎯 Nhấp chọn điểm (Leaflet)</span>
            </button>
          </div>

          <a
            href={googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-blue-600 dark:text-blue-400 hover:underline font-semibold"
          >
            <span>Mở app Google Maps</span>
            <ArrowSquareOut size={12} />
          </a>
        </div>

        {/* Khung nhúng Bản đồ: Sáng rõ 100%, không bao giờ bị đen */}
        <div className="relative w-full h-64 sm:h-72 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xs bg-slate-100 dark:bg-slate-800">
          {mapMode === "google" ? (
            <iframe
              key={`gmap-${currentLat}-${currentLng}`}
              title="Bản đồ Google Maps"
              src={`https://maps.google.com/maps?q=${currentLat},${currentLng}&hl=vi&z=17&output=embed`}
              className="w-full h-full border-0"
              loading="lazy"
            />
          ) : (
            <iframe
              ref={iframeRef}
              key={`leaflet-${currentLat}-${currentLng}-${currentRadius}`}
              title="Bản đồ chọn vị trí công ty tương tác"
              srcDoc={mapHtml}
              className="w-full h-full border-0"
              loading="lazy"
            />
          )}

          {/* Badge nhãn tọa độ góc dưới */}
          <div className="absolute bottom-2 left-2 z-10 pointer-events-none px-2.5 py-1 rounded-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm border border-slate-200/80 dark:border-slate-700/80 shadow-xs flex items-center gap-1.5 text-[10.5px] font-mono text-slate-700 dark:text-slate-300">
            <MapPin size={13} weight="fill" className="text-rose-500" />
            <span>
              {currentLat.toFixed(6)}, {currentLng.toFixed(6)} (R: {currentRadius}m)
            </span>
          </div>
        </div>

        {/* BỘ VI CHỈNH TỌA ĐỘ 4 HƯỚNG D-PAD (Lên, Xuống, Trái, Phải ~15m) */}
        <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <Compass size={14} className="text-blue-500" />
            <span>Vi chỉnh vị trí ghim (~15m):</span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handleNudge(0.000135, 0, "Bắc (Lên)")}
              className="p-1.5 rounded-md bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
              title="Dịch lên phía Bắc (~15m)"
            >
              <ArrowUp size={13} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => handleNudge(-0.000135, 0, "Nam (Xuống)")}
              className="p-1.5 rounded-md bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
              title="Dịch xuống phía Nam (~15m)"
            >
              <ArrowDown size={13} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => handleNudge(0, -0.000145, "Tây (Trái)")}
              className="p-1.5 rounded-md bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
              title="Dịch sang phía Tây (~15m)"
            >
              <ArrowLeft size={13} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => handleNudge(0, 0.000145, "Đông (Phải)")}
              className="p-1.5 rounded-md bg-white dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer shadow-2xs"
              title="Dịch sang phía Đông (~15m)"
            >
              <ArrowRight size={13} weight="bold" />
            </button>

            <button
              type="button"
              onClick={handleResetDefault}
              className="ml-2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-200/80 hover:bg-slate-300/80 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-300 text-[10.5px] font-semibold transition-all cursor-pointer"
              title="Khôi phục tọa độ mặc định TAS Building Hà Nội"
            >
              <ArrowsClockwise size={12} />
              <span>Mặc định</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. ĐIỀU CHỈNH THÔNG SỐ TỌA ĐỘ VÀ BÁN KÍNH */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div>
          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300 text-xs">
            Vĩ độ (Latitude):
          </label>
          <input
            type="number"
            step="0.000001"
            value={currentLat}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!isNaN(val)) {
                onChange({ latitude: val, longitude: currentLng, radiusMeters: currentRadius });
              }
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
          />
        </div>

        <div>
          <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300 text-xs">
            Kinh độ (Longitude):
          </label>
          <input
            type="number"
            step="0.000001"
            value={currentLng}
            onChange={(e) => {
              const val = parseFloat(e.target.value);
              if (!isNaN(val)) {
                onChange({ latitude: currentLat, longitude: val, radiusMeters: currentRadius });
              }
            }}
            className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-semibold text-slate-700 dark:text-slate-300 text-xs">
              Bán kính chấm công:
            </label>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
              {currentRadius >= 1000 ? `${(currentRadius / 1000).toFixed(1)} km (${currentRadius}m)` : `${currentRadius} mét`}
            </span>
          </div>
          <input
            type="range"
            min="50"
            max="3000"
            step="50"
            value={currentRadius}
            onChange={(e) => {
              const val = parseInt(e.target.value, 10);
              onChange({ latitude: currentLat, longitude: currentLng, radiusMeters: val });
            }}
            className="w-full accent-emerald-500 cursor-pointer"
          />
          <div className="flex justify-between items-center text-[9px] text-slate-400 font-mono mt-0.5 mb-1.5 px-0.5">
            <span>50m (Tối thiểu)</span>
            <span>3.0 km (Tối đa)</span>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                Mốc chọn nhanh:
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {[100, 300, 500, 1000, 2000, 3000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChange({ latitude: currentLat, longitude: currentLng, radiusMeters: preset })}
                  className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold transition-all cursor-pointer ${
                    currentRadius === preset
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200"
                  }`}
                >
                  {preset >= 1000 ? `${preset / 1000}km` : `${preset}m`}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="p-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/60 dark:border-blue-900/50 flex items-start gap-2 text-[10.5px] text-blue-800 dark:text-blue-300">
        <Info size={14} className="shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
        <p className="leading-relaxed">
          Hệ thống sẽ đối chiếu tọa độ này khi nhân viên quét QR & xác thực khuôn mặt. Bán kính khuyến nghị cho tòa nhà cao tầng hoặc phòng kín dùng 4G là từ <strong>500m – 1000m (1km)</strong> để đảm bảo nhân viên không bị ảnh hưởng bởi độ lệch sóng viễn thông.
        </p>
      </div>
    </div>
  );
}
