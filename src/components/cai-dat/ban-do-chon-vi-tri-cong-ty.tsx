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
import {
  isGoogleMapsShortUrl,
  normalizeMapsInput,
  parseCoordinatesFromInput,
} from "@/lib/tien-ich/trich-xuat-toa-do-maps";

interface BanDoChonViTriCongTyProps {
  latitude: number | null | undefined;
  longitude: number | null | undefined;
  radiusMeters: number | null | undefined;
  address?: string;
  onChange: (coords: { latitude: number; longitude: number; radiusMeters: number }) => void;
}

interface AddressSearchResult {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

interface PhotonResponse {
  features?: PhotonFeature[];
}

export default function BanDoChonViTriCongTy({
  latitude,
  longitude,
  radiusMeters = 100,
  onChange,
}: BanDoChonViTriCongTyProps) {
  // Tọa độ mặc định: Tòa nhà TAS Building, 28 Liễu Giai, Ba Đình, Hà Nội (21.034522, 105.815243)
  const defaultLat = 21.034522;
  const defaultLng = 105.815243;

  const currentLat = typeof latitude === "number" && !isNaN(latitude) ? latitude : defaultLat;
  const currentLng = typeof longitude === "number" && !isNaN(longitude) ? longitude : defaultLng;
  const currentRadius = typeof radiusMeters === "number" && !isNaN(radiusMeters) && radiusMeters > 0 ? radiusMeters : 100;

  const [inputUrl, setInputUrl] = useState<string>("");
  const [mapMode, setMapMode] = useState<"google" | "interactive">("interactive");
  const [parseFeedback, setParseFeedback] = useState<{ type: "success" | "error" | null; message: string }>({
    type: null,
    message: "",
  });
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isSearchingAddress, setIsSearchingAddress] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<AddressSearchResult[]>([]);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [initialCoords] = useState(() => ({ lat: currentLat, lng: currentLng, radius: currentRadius }));
  const latestCoordsRef = useRef({ lat: currentLat, lng: currentLng, radius: currentRadius });
  const resolvingShortUrlRef = useRef<string>("");

  useEffect(() => {
    latestCoordsRef.current = { lat: currentLat, lng: currentLng, radius: currentRadius };
  }, [currentLat, currentLng, currentRadius]);

  // Đồng bộ tọa độ/bán kính vào iframe Leaflet mà không reload lại cả bản đồ
  const postSyncToIframe = useCallback((lat: number, lng: number, radius: number, recenter = true) => {
    iframeRef.current?.contentWindow?.postMessage(
      { type: "SYNC_MAP", lat, lng, radius, recenter },
      "*"
    );
  }, []);

  // Giải mã link rút gọn Google Maps (maps.app.goo.gl/... hoặc goo.gl/maps/...) qua server
  const resolveShortMapsUrl = useCallback(
    async (shortUrl: string) => {
      const cleanUrl = normalizeMapsInput(shortUrl);
      if (!cleanUrl || resolvingShortUrlRef.current === cleanUrl) return;
      resolvingShortUrlRef.current = cleanUrl;
      setIsSearchingAddress(true);
      setSearchResults([]);
      setParseFeedback({
        type: "success",
        message: "Đang giải mã link Google Maps rút gọn...",
      });

      try {
        const res = await fetch("/api/he-thong/giai-ma-link-maps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: cleanUrl }),
        });
        const payload = (await res.json()) as {
          success?: boolean;
          error?: string;
          data?: { latitude?: number; longitude?: number };
        };

        if (!res.ok || !payload.success || typeof payload.data?.latitude !== "number" || typeof payload.data?.longitude !== "number") {
          setParseFeedback({
            type: "error",
            message: payload.error || "Không thể giải mã link Google Maps này. Bạn có thể copy tọa độ hoặc nhấp đúp trên bản đồ.",
          });
          return;
        }

        const lat = payload.data.latitude;
        const lng = payload.data.longitude;
        onChange({
          latitude: lat,
          longitude: lng,
          radiusMeters: currentRadius,
        });
        setParseFeedback({
          type: "success",
          message: `✓ Đã giải mã link Google Maps thành công: ${lat}, ${lng}`,
        });
      } catch {
        setParseFeedback({
          type: "error",
          message: "Lỗi kết nối khi giải mã link Google Maps. Vui lòng thử lại.",
        });
      } finally {
        setIsSearchingAddress(false);
        resolvingShortUrlRef.current = "";
      }
    },
    [currentRadius, onChange]
  );

  // Tìm kiếm địa điểm theo tên đường / tên công ty / địa chỉ (Photon Geocoder)
  const handleSearchAddress = useCallback(
    async (queryText?: string) => {
      const q = normalizeMapsInput(queryText ?? inputUrl);
      if (!q) {
        setSearchResults([]);
        return;
      }

      const parsed = parseCoordinatesFromInput(q);
      if (parsed) {
        setSearchResults([]);
        onChange({
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          radiusMeters: currentRadius,
        });
        setParseFeedback({
          type: "success",
          message: `✓ Đã trích xuất tọa độ thành công: ${parsed.latitude}, ${parsed.longitude}`,
        });
        return;
      }

      if (isGoogleMapsShortUrl(q)) {
        await resolveShortMapsUrl(q);
        return;
      }

      setIsSearchingAddress(true);
      setSearchResults([]);
      try {
        const res = await fetch(
          `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`
        );
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as PhotonResponse;
        const features = Array.isArray(data.features) ? data.features : [];
        const mapped: AddressSearchResult[] = features
          .map((f, idx): AddressSearchResult | null => {
            const coords = f.geometry?.coordinates;
            if (!coords || coords.length < 2) return null;
            const p = f.properties || {};
            const parts = [
              p.name,
              [p.housenumber, p.street].filter(Boolean).join(" "),
              p.district,
              p.city || p.state,
              p.country,
            ].filter((v): v is string => Boolean(v && v.trim()));
            return {
              id: `${p.osm_id ?? idx}-${coords[1]}-${coords[0]}`,
              label: Array.from(new Set(parts)).join(", ") || `${coords[1].toFixed(6)}, ${coords[0].toFixed(6)}`,
              latitude: Number(coords[1].toFixed(6)),
              longitude: Number(coords[0].toFixed(6)),
            };
          })
          .filter((item): item is AddressSearchResult => item !== null);

        if (mapped.length === 0) {
          setParseFeedback({
            type: "error",
            message: "Không tìm thấy địa điểm này. Hãy nhập kèm tên quận/tỉnh hoặc dán link Google Maps.",
          });
        } else {
          setSearchResults(mapped);
          const first = mapped[0];
          onChange({
            latitude: first.latitude,
            longitude: first.longitude,
            radiusMeters: currentRadius,
          });
          setParseFeedback({
            type: "success",
            message: `✓ Đã định vị: ${first.label}`,
          });
        }
      } catch {
        setParseFeedback({
          type: "error",
          message: "Không thể tra cứu địa chỉ lúc này. Bạn có thể dán tọa độ hoặc link Google Maps.",
        });
      } finally {
        setIsSearchingAddress(false);
      }
    },
    [currentRadius, inputUrl, onChange, resolveShortMapsUrl]
  );

  // Xử lý khi dán link Google Maps hoặc tọa độ
  const handleExtractFromInput = useCallback(
    (textToParse: string) => {
      const text = normalizeMapsInput(textToParse);
      if (!text) {
        setParseFeedback({ type: null, message: "" });
        setSearchResults([]);
        return;
      }

      const parsed = parseCoordinatesFromInput(text);
      if (parsed) {
        setSearchResults([]);
        onChange({
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          radiusMeters: currentRadius,
        });
        setParseFeedback({
          type: "success",
          message: `✓ Đã trích xuất tọa độ thành công: ${parsed.latitude}, ${parsed.longitude}`,
        });
        return;
      }

      if (isGoogleMapsShortUrl(text)) {
        void resolveShortMapsUrl(text);
        return;
      }

      setParseFeedback({
        type: null,
        message: "",
      });
    },
    [currentRadius, onChange, resolveShortMapsUrl]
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

  // Lắng nghe sự kiện click chọn trên bản đồ hoặc trạng thái sẵn sàng từ iframe (Leaflet Mode)
  useEffect(() => {
    const handleMessage = (e: MessageEvent) => {
      if (!e.data || typeof e.data !== "object") return;

      if (e.data.type === "MAP_READY") {
        const latest = latestCoordsRef.current;
        postSyncToIframe(latest.lat, latest.lng, latest.radius, true);
        return;
      }

      if (e.data.type === "MAP_COORD_SELECTED") {
        const { lat, lng } = e.data as { lat?: unknown; lng?: unknown };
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
  }, [currentRadius, onChange, postSyncToIframe]);

  // Đồng bộ tọa độ/bán kính vào iframe khi state thay đổi từ bên ngoài (tìm kiếm, D-pad, slider...)
  useEffect(() => {
    if (mapMode === "interactive") {
      postSyncToIframe(currentLat, currentLng, currentRadius, true);
    }
  }, [currentLat, currentLng, currentRadius, mapMode, postSyncToIframe]);

  // Tạo mã HTML nhúng Leaflet dùng Google Maps Tiles + Fallback CartoDB/Esri (sáng rõ 100%, không bị OSM chặn)
  const mapHtml = useMemo(() => {
    const init = initialCoords;
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e2e8f0; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }
    .custom-hint { position: absolute; top: 10px; right: 10px; z-index: 1000; background: rgba(255, 255, 255, 0.96); color: #0284c7; padding: 5px 10px; border-radius: 8px; font-size: 11px; border: 1px solid rgba(2, 132, 199, 0.3); pointer-events: none; font-weight: 700; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
    .layer-switcher { position: absolute; top: 44px; right: 10px; z-index: 1000; display: flex; gap: 4px; background: rgba(255, 255, 255, 0.96); padding: 3px; border-radius: 8px; border: 1px solid #cbd5e1; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
    .layer-btn { border: 0; background: transparent; color: #475569; font-size: 10.5px; font-weight: 600; padding: 4px 8px; border-radius: 6px; cursor: pointer; }
    .layer-btn.active { background: #0f172a; color: #ffffff; }
    .leaflet-container { background: #e2e8f0 !important; }
    .gmap-pin-wrap { background: transparent; border: 0; }
  </style>
</head>
<body>
  <div class="custom-hint">💡 Nhấp chuột 2 lần (Double-click) hoặc kéo ghim để đặt vị trí công ty</div>
  <div class="layer-switcher">
    <button type="button" class="layer-btn active" data-layer="streets">Đường phố</button>
    <button type="button" class="layer-btn" data-layer="satellite">Vệ tinh</button>
    <button type="button" class="layer-btn" data-layer="carto">Sáng tối giản</button>
  </div>
  <div id="map"></div>
  <script src="https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    (function() {
      var lat = ${init.lat};
      var lng = ${init.lng};
      var radius = ${init.radius};
      var skipNextRecenter = false;

      var map = L.map('map', {
        attributionControl: false,
        doubleClickZoom: false
      }).setView([lat, lng], 16);

      var tileConfigs = {
        streets: {
          url: 'https://mt{s}.google.com/vt/lyrs=m&hl=vi&x={x}&y={y}&z={z}',
          options: { subdomains: ['0', '1', '2', '3'], maxZoom: 20 }
        },
        satellite: {
          url: 'https://mt{s}.google.com/vt/lyrs=y&hl=vi&x={x}&y={y}&z={z}',
          options: { subdomains: ['0', '1', '2', '3'], maxZoom: 20 }
        },
        carto: {
          url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
          options: { subdomains: 'abcd', maxZoom: 20 }
        },
        esri: {
          url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
          options: { maxZoom: 19 }
        }
      };

      var currentLayerKey = 'streets';
      var activeLayer = null;
      var tileErrorCount = 0;

      function setBaseLayer(key) {
        if (activeLayer) {
          map.removeLayer(activeLayer);
        }
        currentLayerKey = key;
        tileErrorCount = 0;
        var cfg = tileConfigs[key] || tileConfigs.carto;
        activeLayer = L.tileLayer(cfg.url, cfg.options).addTo(map);
        activeLayer.on('tileerror', function() {
          tileErrorCount += 1;
          if (tileErrorCount >= 4) {
            if (currentLayerKey === 'streets' || currentLayerKey === 'satellite') {
              setBaseLayer('carto');
            } else if (currentLayerKey === 'carto') {
              setBaseLayer('esri');
            }
          }
        });
        document.querySelectorAll('.layer-btn').forEach(function(btn) {
          btn.classList.toggle('active', btn.getAttribute('data-layer') === key);
        });
      }

      setBaseLayer('streets');

      document.querySelectorAll('.layer-btn').forEach(function(btn) {
        btn.addEventListener('click', function(ev) {
          ev.stopPropagation();
          var target = btn.getAttribute('data-layer');
          if (target) setBaseLayer(target);
        });
      });

      var redPinIcon = L.divIcon({
        className: 'gmap-pin-wrap',
        html: '<svg width="32" height="42" viewBox="0 0 32 42" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 3px 4px rgba(0,0,0,0.35));"><path d="M16 0C7.163 0 0 7.163 0 16C0 27.25 16 42 16 42C16 42 32 27.25 32 16C32 7.163 24.837 0 16 0Z" fill="#EA4335"/><circle cx="16" cy="15.5" r="6" fill="#991B1B"/></svg>',
        iconSize: [32, 42],
        iconAnchor: [16, 42],
        popupAnchor: [0, -38]
      });

      var marker = L.marker([lat, lng], { draggable: true, icon: redPinIcon }).addTo(map);
      var circle = L.circle([lat, lng], {
        color: '#059669',
        fillColor: '#10b981',
        fillOpacity: 0.2,
        radius: radius
      }).addTo(map);

      function renderPopup(r) {
        return "<b>Trụ sở Doanh nghiệp</b><br/>Bán kính: " + r + "m";
      }
      marker.bindPopup(renderPopup(radius)).openPopup();

      function updatePosition(newLat, newLng, shouldPan) {
        skipNextRecenter = true;
        marker.setLatLng([newLat, newLng]);
        circle.setLatLng([newLat, newLng]);
        if (shouldPan) {
          map.panTo([newLat, newLng], { animate: true });
        }
        window.parent.postMessage({ type: 'MAP_COORD_SELECTED', lat: newLat, lng: newLng }, '*');
      }

      marker.on('dragend', function(e) {
        var coord = e.target.getLatLng();
        updatePosition(coord.lat, coord.lng, false);
      });

      map.on('dblclick', function(e) {
        updatePosition(e.latlng.lat, e.latlng.lng, true);
      });

      window.addEventListener('message', function(event) {
        var data = event.data;
        if (!data || data.type !== 'SYNC_MAP') return;
        var nextLat = Number(data.lat);
        var nextLng = Number(data.lng);
        var nextRadius = Number(data.radius);
        if (!isNaN(nextLat) && !isNaN(nextLng)) {
          marker.setLatLng([nextLat, nextLng]);
          circle.setLatLng([nextLat, nextLng]);
          if (skipNextRecenter) {
            skipNextRecenter = false;
          } else if (data.recenter !== false) {
            map.panTo([nextLat, nextLng], { animate: true });
          }
        }
        if (!isNaN(nextRadius) && nextRadius > 0) {
          circle.setRadius(nextRadius);
          marker.setPopupContent(renderPopup(nextRadius));
        }
      });

      setTimeout(function() { map.invalidateSize(); }, 200);
      setTimeout(function() { map.invalidateSize(); }, 600);
      window.addEventListener('resize', function() { map.invalidateSize(); });
      window.parent.postMessage({ type: 'MAP_READY' }, '*');
    })();
  </script>
</body>
</html>`;
  }, [initialCoords]);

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

      {/* 1. KHỐI TÌM ĐỊA CHỈ / DÁN LINK HOẶC TỌA ĐỘ GOOGLE MAPS */}
      <div>
        <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300 text-xs">
          Tìm địa chỉ, dán link Google Maps hoặc tọa độ văn phòng:
        </label>
        <div className="flex flex-wrap sm:flex-nowrap gap-2">
          <div className="relative flex-1 min-w-0">
            <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => {
                setInputUrl(e.target.value);
                handleExtractFromInput(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleSearchAddress(inputUrl);
                }
              }}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text");
                if (text) {
                  e.preventDefault();
                  const clean = normalizeMapsInput(text);
                  setInputUrl(clean);
                  handleExtractFromInput(clean);
                }
              }}
              placeholder="Gõ tên công ty/địa chỉ, link Google Maps hoặc tọa độ (VD: 28 Liễu Giai, Hà Nội)"
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
          </div>

          <button
            type="button"
            onClick={() => void handleSearchAddress(inputUrl)}
            disabled={isSearchingAddress || !inputUrl.trim()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer shrink-0 disabled:opacity-50"
            title="Tìm vị trí trên bản đồ theo tên địa điểm hoặc địa chỉ"
          >
            <MagnifyingGlass size={14} className={isSearchingAddress ? "animate-pulse" : ""} />
            <span>{isSearchingAddress ? "Đang tìm..." : "Tìm địa chỉ"}</span>
          </button>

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

        {/* Danh sách gợi ý địa chỉ vừa tìm thấy */}
        {searchResults.length > 0 && (
          <div className="mt-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 shadow-xs overflow-hidden">
            {searchResults.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChange({
                    latitude: item.latitude,
                    longitude: item.longitude,
                    radiusMeters: currentRadius,
                  });
                  setSearchResults([]);
                  setParseFeedback({
                    type: "success",
                    message: `✓ Đã ghim vị trí: ${item.label} (${item.latitude}, ${item.longitude})`,
                  });
                }}
                className="w-full text-left px-3 py-1.5 text-[11px] text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 flex items-center justify-between gap-2 transition-colors cursor-pointer"
              >
                <span className="truncate flex items-center gap-1.5 min-w-0">
                  <MapPin size={12} weight="fill" className="text-emerald-600 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400 shrink-0">
                  {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                </span>
              </button>
            ))}
          </div>
        )}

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
              onClick={() => setMapMode("interactive")}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                mapMode === "interactive"
                  ? "bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Crosshair size={13} weight={mapMode === "interactive" ? "fill" : "regular"} />
              <span>🎯 Google Maps Tương Tác (Nhấp 2 lần chọn vị trí)</span>
            </button>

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
              <span>Google Maps Embed (Chỉ xem)</span>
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

        {/* Khung nhúng Bản đồ: Sáng rõ 100%, không bao giờ bị đen hay trắng */}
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
              key="leaflet-interactive-map"
              title="Bản đồ chọn vị trí công ty tương tác"
              srcDoc={mapHtml}
              className="w-full h-full border-0"
              loading="eager"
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
