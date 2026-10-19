import { describe, it, expect } from "vitest";
import { formatFullName } from "../dinh-dang-ho-ten";

describe("name-formatter utility", () => {
  it("should format lowercase Vietnamese names to Title Case", () => {
    expect(formatFullName("thắng")).toBe("Thắng");
    expect(formatFullName("nguyễn văn a")).toBe("Nguyễn Văn A");
    expect(formatFullName("trần trọng quyết")).toBe("Trần Trọng Quyết");
  });

  it("should handle non-accented lowercase names", () => {
    expect(formatFullName("giap")).toBe("Giap");
    expect(formatFullName("dat")).toBe("Dat");
  });

  it("should handle code-prefixed names", () => {
    expect(formatFullName("NV008 - thắng")).toBe("NV008 - Thắng");
    expect(formatFullName("[NV008] thắng")).toBe("[NV008] Thắng");
  });

  it("should preserve already capitalized names", () => {
    expect(formatFullName("Nguyễn Thành Trung")).toBe("Nguyễn Thành Trung");
    expect(formatFullName("Kế Toán 1")).toBe("Kế Toán 1");
  });

  it("should handle extra whitespace, empty strings, and null/undefined values safely", () => {
    expect(formatFullName("   thắng   ")).toBe("Thắng");
    expect(formatFullName("")).toBe("");
    expect(formatFullName(null)).toBe("");
    expect(formatFullName(undefined)).toBe("");
  });
});
