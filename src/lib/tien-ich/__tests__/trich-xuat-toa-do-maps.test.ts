import { describe, it, expect } from "vitest";
import { parseCoordinatesFromInput } from "../trich-xuat-toa-do-maps";

describe("Trích xuất tọa độ từ Link Google Maps và chuỗi nhập liệu", () => {
  it("Trích xuất đúng dạng tọa độ thuần túy có dấu phẩy", () => {
    const res = parseCoordinatesFromInput("10.776889, 106.700806");
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(10.776889);
    expect(res?.longitude).toBe(106.700806);
    expect(res?.sourceType).toBe("raw");
  });

  it("Trích xuất đúng dạng tọa độ có khoảng cách dấu cách", () => {
    const res = parseCoordinatesFromInput("21.028511 105.854444");
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(21.028511);
    expect(res?.longitude).toBe(105.854444);
  });

  it("Trích xuất đúng từ link Google Maps có @lat,lng,zoom", () => {
    const url = "https://www.google.com/maps/@10.776889,106.700806,17z?entry=ttu";
    const res = parseCoordinatesFromInput(url);
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(10.776889);
    expect(res?.longitude).toBe(106.700806);
  });

  it("Trích xuất đúng từ link Google Maps địa điểm có tên /place/.../@lat,lng", () => {
    const url = "https://www.google.com/maps/place/TAS+Building/@21.034522,105.815243,17z/data=!3m1!4b1";
    const res = parseCoordinatesFromInput(url);
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(21.034522);
    expect(res?.longitude).toBe(105.815243);
  });

  it("Trích xuất đúng từ param ?q=lat,lng", () => {
    const url = "https://maps.google.com/?q=10.823099,106.629664";
    const res = parseCoordinatesFromInput(url);
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(10.823099);
    expect(res?.longitude).toBe(106.629664);
  });

  it("Trích xuất đúng từ param daddr (chỉ đường)", () => {
    const url = "https://www.google.com/maps/dir/?api=1&daddr=10.771971,106.698305";
    const res = parseCoordinatesFromInput(url);
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(10.771971);
    expect(res?.longitude).toBe(106.698305);
  });

  it("Trích xuất đúng từ mã nhúng iframe (!3dlat!4dlng)", () => {
    const iframeCode = '<iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3723.8638!2d105.815243!3d21.034522!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2zMjHCsDAyJzA0LjMiTiAxMDXCsDQ4JzU0LjkiRQ!5e0!3m2!1svi!2svn!4v1" width="600" height="450"></iframe>';
    const res = parseCoordinatesFromInput(iframeCode);
    expect(res).not.toBeNull();
    expect(res?.latitude).toBe(21.034522);
    expect(res?.longitude).toBe(105.815243);
  });

  it("Trả về null nếu chuỗi rỗng hoặc không chứa tọa độ hợp lệ", () => {
    expect(parseCoordinatesFromInput("")).toBeNull();
    expect(parseCoordinatesFromInput("xin chao cong ty")).toBeNull();
    expect(parseCoordinatesFromInput("999.123, 999.456")).toBeNull(); // ngoài dải trái đất
  });
});
