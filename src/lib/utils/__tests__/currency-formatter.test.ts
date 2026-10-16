import { describe, it, expect } from "vitest";
import { formatVND, formatDeductionVND } from "../currency-formatter";

describe("currency-formatter utility", () => {
  describe("formatVND", () => {
    it("should format positive amounts correctly in VND", () => {
      const formatted = formatVND(10_000_000);
      expect(formatted).toMatch(/10\.000\.000/);
    });

    it("should format zero correctly without negative sign", () => {
      expect(formatVND(0)).toMatch(/0/);
      expect(formatVND(0)).not.toContain("-");
    });

    it("should neutralize negative zero (-0) to 0", () => {
      const negZero = -0;
      expect(Object.is(negZero, -0)).toBe(true);
      const formatted = formatVND(negZero);
      expect(formatted).not.toContain("-");
      expect(formatted).toBe(formatVND(0));
    });
  });

  describe("formatDeductionVND", () => {
    it("should format positive deduction amounts with a leading minus sign", () => {
      const formatted = formatDeductionVND(500_000);
      expect(formatted.startsWith("-")).toBe(true);
      expect(formatted).toMatch(/-500\.000/);
    });

    it("should return neutral zero format without minus sign when amount is 0", () => {
      const formatted = formatDeductionVND(0);
      expect(formatted.startsWith("-")).toBe(false);
      expect(formatted).not.toContain("-");
      expect(formatted).toBe(formatVND(0));
    });

    it("should return neutral zero format without minus sign when amount is -0", () => {
      const formatted = formatDeductionVND(-0);
      expect(formatted.startsWith("-")).toBe(false);
      expect(formatted).not.toContain("-");
      expect(formatted).toBe(formatVND(0));
    });

    it("should return neutral zero format when amount is negative", () => {
      const formatted = formatDeductionVND(-50_000);
      expect(formatted.startsWith("-")).toBe(false);
      expect(formatted).not.toContain("-");
      expect(formatted).toBe(formatVND(0));
    });
  });
});
