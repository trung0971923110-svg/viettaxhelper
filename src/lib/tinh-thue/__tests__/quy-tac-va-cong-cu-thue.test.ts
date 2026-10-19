import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { grossToNetDecimal, netToGrossDecimal } from "@/lib/tinh-thue/dong-co-tinh-thue-chinh-xac";
import { calculateAnnualEqualizer } from "@/lib/tinh-thue/dong-co-toi-uu-thue";

describe("Vietnam Tax Rules & Core Tax Tools Engine", () => {
  describe("1. Centralized Tax Rules Constants Validation", () => {
    it("should have correct legal personal & dependent deductions", () => {
      expect(TAX_RULES.PERSONAL_DEDUCTION).toBe(11_000_000);
      expect(TAX_RULES.DEPENDENT_DEDUCTION).toBe(4_400_000);
      expect(TAX_RULES.BASE_SALARY).toBe(2_340_000);
      expect(TAX_RULES.MAX_INSURANCE_BASE).toBe(46_800_000);
    });

    it("should have exactly 7 tax brackets with legal progression", () => {
      expect(TAX_RULES.BRACKETS_7).toHaveLength(7);
      expect(TAX_RULES.BRACKETS_7[0].rate).toBe(0.05);
      expect(TAX_RULES.BRACKETS_7[1].rate).toBe(0.10);
      expect(TAX_RULES.BRACKETS_7[2].rate).toBe(0.15);
      expect(TAX_RULES.BRACKETS_7[3].rate).toBe(0.20);
      expect(TAX_RULES.BRACKETS_7[4].rate).toBe(0.25);
      expect(TAX_RULES.BRACKETS_7[5].rate).toBe(0.30);
      expect(TAX_RULES.BRACKETS_7[6].rate).toBe(0.35);
    });

    it("should correctly calculate dependent tax savings per bracket", () => {
      TAX_RULES.DEPENDENT_SAVINGS_BY_BRACKET.forEach((item) => {
        const expectedMonthly = new Decimal(TAX_RULES.DEPENDENT_DEDUCTION)
          .times(item.rate)
          .toNumber();
        expect(item.savingsMonthly).toBe(expectedMonthly);
        expect(item.savingsYearly).toBe(expectedMonthly * 12);
      });
      // Bậc 1: 220,000đ/tháng
      expect(TAX_RULES.DEPENDENT_SAVINGS_BY_BRACKET[0].savingsMonthly).toBe(220_000);
      // Bậc 7: 1,540,000đ/tháng
      expect(TAX_RULES.DEPENDENT_SAVINGS_BY_BRACKET[6].savingsMonthly).toBe(1_540_000);
    });

    it("should have correct casual income parameters under TT 111/2013", () => {
      expect(TAX_RULES.CASUAL_INCOME.WITHHOLDING_THRESHOLD).toBe(2_000_000);
      expect(TAX_RULES.CASUAL_INCOME.RESIDENT_RATE).toBe(0.10);
      expect(TAX_RULES.CASUAL_INCOME.NON_RESIDENT_RATE).toBe(0.20);
      expect(TAX_RULES.CASUAL_INCOME.COMMITMENT_FORM_CODE).toBe("08/CK-TNCN");
    });
  });

  describe("2. Gross ⇄ Net Decimal Roundtrip Precision", () => {
    it("should accurately roundtrip Gross to Net and Net to Gross for standard salaries", () => {
      const grossAmount = 25_000_000;
      const g2n = grossToNetDecimal({
        amount: grossAmount,
        direction: "gross-to-net",
        region: "I",
        dependents: 1,
        period: "H1_2026",
      });

      expect(g2n.netSalary).toBeGreaterThan(0);
      expect(g2n.taxAmount).toBeGreaterThan(0);

      const n2g = netToGrossDecimal({
        amount: g2n.netSalary,
        direction: "net-to-gross",
        region: "I",
        dependents: 1,
        period: "H1_2026",
      });

      // Sai số không quá 1 VND do làm tròn
      expect(Math.abs(n2g.gross - grossAmount)).toBeLessThanOrEqual(1);
    });
  });

  describe("3. Casual Income Tax Logic Validation", () => {
    it("should exempt payments under 2,000,000 VND from withholding", () => {
      const payment = 1_800_000;
      const rate = payment >= TAX_RULES.CASUAL_INCOME.WITHHOLDING_THRESHOLD
        ? TAX_RULES.CASUAL_INCOME.RESIDENT_RATE
        : 0;
      const tax = new Decimal(payment).times(rate).toNumber();
      expect(tax).toBe(0);
    });

    it("should withhold 10% for resident payment >= 2,000,000 VND without commitment", () => {
      const payment = 10_000_000;
      const rate = TAX_RULES.CASUAL_INCOME.RESIDENT_RATE; // 10%
      const tax = new Decimal(payment).times(rate).toNumber();
      const net = new Decimal(payment).minus(tax).toNumber();

      expect(tax).toBe(1_000_000);
      expect(net).toBe(9_000_000);
    });

    it("should withhold 20% for non-resident payment >= 2,000,000 VND", () => {
      const payment = 10_000_000;
      const rate = TAX_RULES.CASUAL_INCOME.NON_RESIDENT_RATE; // 20%
      const tax = new Decimal(payment).times(rate).toNumber();
      const net = new Decimal(payment).minus(tax).toNumber();

      expect(tax).toBe(2_000_000);
      expect(net).toBe(8_000_000);
    });
  });

  describe("4. Annual Tax Equalizer & Year-End Settlement Dynamic States", () => {
    it("should calculate tax refund when bonus creates bracket spike (isRefund = true)", () => {
      const result = calculateAnnualEqualizer({
        baseMonthlySalary: 35_000_000,
        region: "I",
        dependents: 1,
        period: "H1_2026",
        thirteenthMonthBonus: 35_000_000,
        performanceBonus: 0,
        bonusMonth: 12,
      });

      expect(result.isRefund).toBe(true);
      expect(result.taxRefundOrDue).toBeGreaterThan(0);
      expect(result.totalAnnualTaxPaidMonthly).toBeGreaterThan(result.annualOfficialTaxOwed);
      expect(result.advice).toContain("HOÀN THUẾ");
    });

    it("should calculate exact zero difference for uniform income (taxRefundOrDue === 0)", () => {
      const result = calculateAnnualEqualizer({
        baseMonthlySalary: 35_000_000,
        region: "I",
        dependents: 1,
        period: "H1_2026",
        thirteenthMonthBonus: 0,
        performanceBonus: 0,
        bonusMonth: 12,
      });

      expect(result.taxRefundOrDue).toBe(0);
      expect(result.totalAnnualTaxPaidMonthly).toBe(result.annualOfficialTaxOwed);
    });

    it("should calculate additional tax due when secondary income pushes into higher bracket (isRefund = false)", () => {
      const result = calculateAnnualEqualizer({
        baseMonthlySalary: 35_000_000,
        region: "I",
        dependents: 1,
        period: "H1_2026",
        thirteenthMonthBonus: 0,
        performanceBonus: 0,
        bonusMonth: 12,
        secondaryIncome: 60_000_000,
        secondaryTaxWithheld: 6_000_000, // 10% withheld
      });

      expect(result.isRefund).toBe(false);
      expect(result.taxRefundOrDue).toBeGreaterThan(0);
      expect(result.totalAnnualTaxPaidMonthly).toBeLessThan(result.annualOfficialTaxOwed);
      expect(result.advice).toContain("31/03");
    });
  });
});

