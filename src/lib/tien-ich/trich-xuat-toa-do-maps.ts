/**
 * TIỆN ÍCH PHÂN TÍCH & TRÍCH XUẤT TỌA ĐỘ TỪ LINK GOOGLE MAPS HOẶC CHUỖI NHẬP LIỆU
 * Hỗ trợ đa dạng định dạng: Tọa độ thô, URL Google Maps, Param tìm kiếm, Iframe embed
 */

export interface ParsedCoordinates {
  latitude: number;
  longitude: number;
  sourceType: "raw" | "google_maps_url" | "query_param" | "embed_code";
}

export function parseCoordinatesFromInput(input: string): ParsedCoordinates | null {
  if (!input || typeof input !== "string") return null;
  const trimmed = input.trim();

  // 1. Dạng tọa độ thuần túy: "10.776889, 106.700806" hoặc "10.776889 106.700806"
  const rawCoordMatch = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)[,\s]+(-?\d{1,3}(?:\.\d+)?)$/);
  if (rawCoordMatch) {
    const lat = parseFloat(rawCoordMatch[1]);
    const lng = parseFloat(rawCoordMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "raw" };
    }
  }

  // 2. Dạng URL Google Maps có chứa /@lat,lng,... (phổ biến nhất khi mở Google Maps trên trình duyệt)
  const atMatch = trimmed.match(/@(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)/);
  if (atMatch) {
    const lat = parseFloat(atMatch[1]);
    const lng = parseFloat(atMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "google_maps_url" };
    }
  }

  // 3. Dạng URL Google Maps có param: ?q=lat,lng hoặc &ll=lat,lng hoặc daddr=lat,lng hoặc destination=lat,lng
  const paramMatch = trimmed.match(/[?&](?:q|ll|destination|center|point|daddr|saddr)=(-?\d{1,2}(?:\.\d+)?)[,%20]+(-?\d{1,3}(?:\.\d+)?)/i);
  if (paramMatch) {
    const lat = parseFloat(paramMatch[1]);
    const lng = parseFloat(paramMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "query_param" };
    }
  }

  // 4. Dạng mã nhúng Google Maps iframe (!3dlat!4dlng hoặc !2dlng!3dlat)
  const embedLatLong = trimmed.match(/!3d(-?\d{1,2}(?:\.\d+)?).*?!4d(-?\d{1,3}(?:\.\d+)?)/);
  if (embedLatLong) {
    const lat = parseFloat(embedLatLong[1]);
    const lng = parseFloat(embedLatLong[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "embed_code" };
    }
  }

  const embedLngLat = trimmed.match(/!2d(-?\d{1,3}(?:\.\d+)?).*?!3d(-?\d{1,2}(?:\.\d+)?)/);
  if (embedLngLat) {
    const lng = parseFloat(embedLngLat[1]);
    const lat = parseFloat(embedLngLat[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "embed_code" };
    }
  }

  // 5. Thử quét mọi cặp số thập phân (lat, lng) trong chuỗi URL bất kỳ
  const genericMatch = trimmed.match(/(-?\d{1,2}\.\d{4,})[,\s%20/]+(-?\d{1,3}\.\d{4,})/);
  if (genericMatch) {
    const lat = parseFloat(genericMatch[1]);
    const lng = parseFloat(genericMatch[2]);
    if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
      return { latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), sourceType: "google_maps_url" };
    }
  }

  return null;
}
