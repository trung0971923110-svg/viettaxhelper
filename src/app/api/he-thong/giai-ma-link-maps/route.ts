import { NextResponse } from "next/server";
import { z } from "zod";
import { extractUserFromRequest } from "@/lib/xac-thuc/phan-quyen";
import { normalizeMapsInput, parseCoordinatesFromInput } from "@/lib/tien-ich/trich-xuat-toa-do-maps";

const ResolveMapsLinkSchema = z.object({
  url: z.string().trim().min(1, "Vui lòng nhập đường dẫn Google Maps").max(2048, "Đường dẫn quá dài"),
});

const ALLOWED_GOOGLE_HOSTS = new Set<string>([
  "maps.app.goo.gl",
  "goo.gl",
  "maps.google.com",
  "www.google.com",
  "google.com",
  "maps.google.com.vn",
  "www.google.com.vn",
  "google.com.vn",
]);

function isAllowedGoogleUrl(urlObj: URL): boolean {
  if (urlObj.protocol !== "https:") return false;
  const host = urlObj.hostname.toLowerCase();
  if (ALLOWED_GOOGLE_HOSTS.has(host)) return true;
  if (/^(?:www\.|maps\.)?google\.[a-z.]{2,6}$/.test(host)) return true;
  return false;
}

export async function POST(request: Request) {
  try {
    const user = await extractUserFromRequest(request);
    if (!user && process.env.NODE_ENV !== "development") {
      return NextResponse.json({ success: false, error: "Chưa đăng nhập" }, { status: 401 });
    }

    const body: unknown = await request.json();
    const parsedBody = ResolveMapsLinkSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { success: false, error: parsedBody.error.issues[0]?.message || "Dữ liệu đầu vào không hợp lệ" },
        { status: 400 }
      );
    }

    const cleanInput = normalizeMapsInput(parsedBody.data.url);

    // Nếu chuỗi truyền vào đã chứa sẵn tọa độ thì trả về luôn
    const directCoords = parseCoordinatesFromInput(cleanInput);
    if (directCoords) {
      return NextResponse.json({
        success: true,
        data: {
          latitude: directCoords.latitude,
          longitude: directCoords.longitude,
          resolvedUrl: cleanInput,
          sourceType: directCoords.sourceType,
        },
      });
    }

    let currentUrl: URL;
    try {
      currentUrl = new URL(cleanInput.replace(/^http:\/\//i, "https://"));
    } catch {
      return NextResponse.json({ success: false, error: "Đường dẫn URL không hợp lệ" }, { status: 400 });
    }

    if (!isAllowedGoogleUrl(currentUrl)) {
      return NextResponse.json(
        { success: false, error: "Chỉ hỗ trợ giải mã đường dẫn thuộc Google Maps (maps.app.goo.gl, goo.gl/maps, google.com/maps)" },
        { status: 400 }
      );
    }

    // Theo dõi tối đa 5 bước redirect an toàn để tránh SSRF
    let htmlFallback = "";
    for (let hop = 0; hop < 5; hop++) {
      const res = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
        },
        signal: AbortSignal.timeout(8000),
      });

      const locationHeader = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && locationHeader) {
        const nextUrl = new URL(locationHeader, currentUrl);
        if (!isAllowedGoogleUrl(nextUrl)) {
          return NextResponse.json(
            { success: false, error: "Link chuyển hướng không thuộc miền Google Maps hợp lệ" },
            { status: 400 }
          );
        }

        const coordsFromRedirect = parseCoordinatesFromInput(nextUrl.toString());
        if (coordsFromRedirect) {
          return NextResponse.json({
            success: true,
            data: {
              latitude: coordsFromRedirect.latitude,
              longitude: coordsFromRedirect.longitude,
              resolvedUrl: nextUrl.toString(),
              sourceType: coordsFromRedirect.sourceType,
            },
          });
        }
        currentUrl = nextUrl;
        continue;
      }

      if (res.ok) {
        const coordsFromFinalUrl = parseCoordinatesFromInput(currentUrl.toString());
        if (coordsFromFinalUrl) {
          return NextResponse.json({
            success: true,
            data: {
              latitude: coordsFromFinalUrl.latitude,
              longitude: coordsFromFinalUrl.longitude,
              resolvedUrl: currentUrl.toString(),
              sourceType: coordsFromFinalUrl.sourceType,
            },
          });
        }
        htmlFallback = await res.text();
      }
      break;
    }

    if (htmlFallback) {
      const bodyMatch = htmlFallback.match(
        /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)|@(-?\d{1,2}\.\d{4,}),(-?\d{1,3}\.\d{4,})|[?&](?:ll|center|q)=(-?\d{1,2}\.\d{4,})(?:,|%2C)(-?\d{1,3}\.\d{4,})/i
      );
      if (bodyMatch) {
        const rawLat = bodyMatch[1] || bodyMatch[3] || bodyMatch[5];
        const rawLng = bodyMatch[2] || bodyMatch[4] || bodyMatch[6];
        const lat = Number.parseFloat(rawLat);
        const lng = Number.parseFloat(rawLng);
        if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          return NextResponse.json({
            success: true,
            data: {
              latitude: Number(lat.toFixed(6)),
              longitude: Number(lng.toFixed(6)),
              resolvedUrl: currentUrl.toString(),
              sourceType: "google_maps_url",
            },
          });
        }
      }
    }

    return NextResponse.json(
      { success: false, error: "Không trích xuất được tọa độ từ link Google Maps này. Vui lòng thử sao chép lại vị trí hoặc nhấp đúp trên bản đồ." },
      { status: 422 }
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : "Lỗi giải mã link Google Maps" },
      { status: 500 }
    );
  }
}
