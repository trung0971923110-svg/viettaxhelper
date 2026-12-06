import { describe, it, expect } from "vitest";
import {
  calculateHaversineDistanceMeters,
  classifyGeolocationFailure,
  detectMockLocation,
  shouldAcceptGpsUpdate,
  validateGpsAttendanceLocation,
  type OfficeLocation,
} from "../xac-thuc-vi-tri-gps";

describe("GPS Geofencing & Anti-Mock Location Security Suite", () => {
  const mockOffice: OfficeLocation = {
    id: "test-office-hq",
    name: "Văn phòng Thử nghiệm",
    latitude: 10.776889,
    longitude: 106.700806,
    radiusMeters: 50,
  };

  describe("1. Thuật toán đo khoảng cách Haversine", () => {
    it("Tọa độ trùng nhau phải có khoảng cách bằng 0 mét", () => {
      const d = calculateHaversineDistanceMeters(
        mockOffice.latitude,
        mockOffice.longitude,
        mockOffice.latitude,
        mockOffice.longitude
      );
      expect(d).toBe(0);
    });

    it("Tính khoảng cách chính xác giữa 2 điểm địa lý đã biết", () => {
      // Tọa độ Chợ Bến Thành (10.771971, 106.698305) tới Nhà thờ Đức Bà (10.779785, 106.699018) ~ 870m
      const d = calculateHaversineDistanceMeters(10.771971, 106.698305, 10.779785, 106.699018);
      expect(d).toBeGreaterThan(800);
      expect(d).toBeLessThan(950);
    });
  });

  describe("2. Bộ lọc chống Fake GPS (detectMockLocation)", () => {
    it("Phát hiện cờ giả lập isMocked từ thiết bị", () => {
      const result = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 10,
        isMocked: true,
      });
      expect(result.isMock).toBe(true);
      expect(result.reason).toContain("ứng dụng giả lập");
    });

    it("Phát hiện sai số GPS nhân tạo accuracy = 0 hoặc <= 0.5m (Dấu hiệu Fake GPS)", () => {
      const resultZero = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 0,
      });
      expect(resultZero.isMock).toBe(true);
      expect(resultZero.reason).toContain("accuracy <= 0.5m");

      const resultLow = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 0.2,
      });
      expect(resultLow.isMock).toBe(true);
    });

    it("Phát hiện tín hiệu GPS quá yếu (accuracy > 500m)", () => {
      const result = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 650,
      });
      expect(result.isMock).toBe(true);
      expect(result.reason).toContain("Tín hiệu GPS quá yếu");
    });

    it("Phát hiện tọa độ đã quá hạn (Replay timestamp > 45s)", () => {
      const staleTimestamp = Date.now() - 60000; // 60 giây trước
      const result = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 12,
        timestamp: staleTimestamp,
      });
      expect(result.isMock).toBe(true);
      expect(result.reason).toContain("hết hạn");
    });

    it("Chấp nhận tọa độ thực tế hợp lệ với sai số tự nhiên và timestamp tươi", () => {
      const validResult = detectMockLocation({
        latitude: mockOffice.latitude,
        longitude: mockOffice.longitude,
        accuracy: 15.4,
        timestamp: Date.now() - 2000,
      });
      expect(validResult.isMock).toBe(false);
    });
  });

  describe("3. Xác thực hàng rào địa lý (validateGpsAttendanceLocation)", () => {
    it("Cho phép chấm công khi nhân viên đứng trong bán kính công ty (khoảng cách <= 50m)", () => {
      // Di chuyển lệch nhẹ 0.0001 độ (~11 mét)
      const nearbyLat = mockOffice.latitude + 0.0001;
      const nearbyLon = mockOffice.longitude + 0.0001;

      const result = validateGpsAttendanceLocation(
        {
          latitude: nearbyLat,
          longitude: nearbyLon,
          accuracy: 10,
          timestamp: Date.now(),
        },
        { offices: [mockOffice] }
      );

      expect(result.allowed).toBe(true);
      expect(result.distanceMeters).toBeLessThan(mockOffice.radiusMeters + 10);
      expect(result.matchedOffice?.id).toBe(mockOffice.id);
    });

    it("Chặn đứng khi nhân viên ở nhà hoặc ở xa công ty (ví dụ: cách 2.5 km)", () => {
      // Cách văn phòng khoảng 2.5km
      const farLat = mockOffice.latitude + 0.02;
      const farLon = mockOffice.longitude + 0.02;

      const result = validateGpsAttendanceLocation(
        {
          latitude: farLat,
          longitude: farLon,
          accuracy: 12,
          timestamp: Date.now(),
        },
        { offices: [mockOffice] }
      );

      expect(result.allowed).toBe(false);
      expect(result.distanceMeters).toBeGreaterThan(2000);
      expect(result.error).toContain("Hành vi chấm công từ xa đã bị chặn");
    });

    it("Từ chối khi thiếu dữ liệu định vị GPS", () => {
      const result = validateGpsAttendanceLocation(null);
      expect(result.allowed).toBe(false);
      expect(result.error).toContain("Thiếu dữ liệu định vị GPS");
    });

    it("Hỗ trợ bypass cho Quản trị viên khi kiểm thử", () => {
      const result = validateGpsAttendanceLocation(null, { allowBypass: true });
      expect(result.allowed).toBe(true);
    });
  });

  describe("4. Helper phục hồi & phân loại lỗi GPS trên trình duyệt di động", () => {
    it("shouldAcceptGpsUpdate chấp nhận tọa độ đầu tiên, chính xác hơn, hoặc đã quá 30s", () => {
      const now = 1_700_000_000_000;
      expect(shouldAcceptGpsUpdate(null, 120, now)).toBe(true);
      expect(shouldAcceptGpsUpdate({ accuracy: 80, timestamp: now - 5000 }, 25, now)).toBe(true);
      expect(shouldAcceptGpsUpdate({ accuracy: 25, timestamp: now - 5000 }, 150, now)).toBe(false);
      expect(shouldAcceptGpsUpdate({ accuracy: 25, timestamp: now - 35000 }, 150, now)).toBe(true);
      expect(shouldAcceptGpsUpdate({ accuracy: 450, timestamp: now - 2000 }, 200, now)).toBe(true);
    });

    it("classifyGeolocationFailure phân biệt HTTP không bảo mật, chặn quyền trình duyệt, và GPS yếu/tắt", () => {
      expect(classifyGeolocationFailure({ code: 1, isSecureContext: false })).toBe("insecure_context");
      expect(classifyGeolocationFailure({ code: 1, isSecureContext: true })).toBe("browser_denied");
      expect(classifyGeolocationFailure({ code: 3, isSecureContext: true })).toBe("os_location_off_or_weak");
      expect(classifyGeolocationFailure({ code: 2, isSecureContext: true })).toBe("os_location_off_or_weak");
    });
  });
});
