import { describe, it, expect } from "vitest";
import {
  calculateAllowances,
  calculateAllowancesForPayroll,
  calculateAttendanceAllowanceAfterDeduction,
  ATTENDANCE_LATE_PENALTY_PER_TIME,
  ATTENDANCE_UNEXCUSED_ABSENCE_PENALTY,
  STANDARD_ALLOWANCE_CATALOG,
} from "../tinh-phu-cap";

describe("Vietnam Standard Allowance Calculator (3 Groups)", () => {
  it("should have all 9 standard catalog items covering 3 groups", () => {
    expect(STANDARD_ALLOWANCE_CATALOG.length).toBe(9);
    const codes = STANDARD_ALLOWANCE_CATALOG.map((a) => a.code);
    expect(codes).toContain("MEAL");
    expect(codes).toContain("UNIFORM");
    expect(codes).toContain("PHONE");
    expect(codes).toContain("TRANSPORT");
    expect(codes).toContain("HOUSING");
    expect(codes).toContain("ATTENDANCE");
    expect(codes).toContain("RESPONSIBILITY");
    expect(codes).toContain("SENIORITY");
    expect(codes).toContain("CHILD_CARE");
  });

  describe("Nhóm 1: Phụ cấp miễn thuế TNCN (Có điều kiện / hạn mức)", () => {
    it("should exempt meal allowance up to 730.000đ and tax the excess", () => {
      // Dưới hoặc bằng 730k
      const res1 = calculateAllowances({ MEAL: 730000 });
      expect(res1.totalAmount).toBe(730000);
      expect(res1.totalTaxExempt).toBe(730000);
      expect(res1.totalTaxable).toBe(0);

      // Vượt 730k (ví dụ 1.000.000đ -> miễn 730k, chịu thuế 270k)
      const res2 = calculateAllowances({ MEAL: 1000000 });
      expect(res2.totalAmount).toBe(1000000);
      expect(res2.totalTaxExempt).toBe(730000);
      expect(res2.totalTaxable).toBe(270000);
      expect(res2.items[0].excessTaxableAmount).toBe(270000);
    });

    it("should exempt uniform allowance up to ~416.667đ/tháng and tax the excess", () => {
      const res = calculateAllowances({ UNIFORM: 500000 });
      expect(res.totalAmount).toBe(500000);
      expect(res.totalTaxExempt).toBe(416667);
      expect(res.totalTaxable).toBe(83333);
      expect(res.items[0].excessTaxableAmount).toBe(83333);
    });

    it("should exempt phone and transport allowance 100% without insurance", () => {
      const res = calculateAllowances({ PHONE: 300000, TRANSPORT: 500000 });
      expect(res.totalAmount).toBe(800000);
      expect(res.totalTaxExempt).toBe(800000);
      expect(res.totalTaxable).toBe(0);
      expect(res.totalInsuranceSubject).toBe(0);
    });

    it("should cap housing allowance at 15% of other taxable income", () => {
      // Lương chịu thuế khác = 20.000.000đ -> 15% = 3.000.000đ
      // Tiền nhà thực tế = 4.000.000đ -> Chịu thuế 3.000.000đ, Miễn thuế 1.000.000đ
      const res = calculateAllowances({ HOUSING: 4000000 }, 20000000);
      expect(res.totalAmount).toBe(4000000);
      expect(res.totalTaxable).toBe(3000000);
      expect(res.totalTaxExempt).toBe(1000000);
    });
  });

  describe("Nhóm 2: Phụ cấp theo hiệu suất & phúc lợi (Chịu thuế TNCN)", () => {
    it("should treat attendance and child care as taxable but non-insurance", () => {
      const res = calculateAllowances({ ATTENDANCE: 500000, CHILD_CARE: 300000 });
      expect(res.totalAmount).toBe(800000);
      expect(res.totalTaxExempt).toBe(0);
      expect(res.totalTaxable).toBe(800000);
      expect(res.totalInsuranceSubject).toBe(0);
    });

    it("should treat responsibility and seniority as taxable AND insurance subject", () => {
      const res = calculateAllowances({ RESPONSIBILITY: 2000000, SENIORITY: 1000000 });
      expect(res.totalAmount).toBe(3000000);
      expect(res.totalTaxExempt).toBe(0);
      expect(res.totalTaxable).toBe(3000000);
      expect(res.totalInsuranceSubject).toBe(3000000);
    });
  });

  describe("Tổng hợp đa phụ cấp kết hợp", () => {
    it("should correctly separate tax-exempt, taxable, and insurance-subject components", () => {
      const res = calculateAllowances({
        MEAL: 1000000,           // 730k miễn, 270k chịu
        PHONE: 300000,           // 300k miễn, 0 chịu
        ATTENDANCE: 500000,      // 0 miễn, 500k chịu, 0 BHXH
        RESPONSIBILITY: 1500000, // 0 miễn, 1.500k chịu, 1.500k BHXH
      });

      expect(res.totalAmount).toBe(3300000);
      expect(res.totalTaxExempt).toBe(1030000); // 730k + 300k
      expect(res.totalTaxable).toBe(2270000);   // 270k + 500k + 1.500k
      expect(res.totalInsuranceSubject).toBe(1500000); // 1.500k
    });
  });

  describe("Quy tắc Phụ cấp Trách nhiệm / Chức vụ (Chỉ áp dụng Trưởng phòng trở lên)", () => {
    it("should qualify department heads, managers, directors, and chief accountants", async () => {
      const { isManagerOrAbove } = await import("../tinh-phu-cap");

      // 1. Trưởng phòng kỹ thuật (code TP001 hoặc position Trưởng phòng)
      expect(isManagerOrAbove({
        employeeCode: "TP001",
        fullName: "Trưởng phòng kĩ thuật",
        department: "Phòng Kỹ Thuật",
        position: "Trưởng Phòng Kỹ Thuật",
      })).toBe(true);

      // 2. Kế toán trưởng
      expect(isManagerOrAbove({
        employeeCode: "KT001",
        fullName: "Kế Toán 1",
        department: "Phòng Kế Toán - Tài Chính",
        position: "Kế toán trưởng",
      })).toBe(true);

      // 3. Nhân sự có vai trò DEPARTMENT_HEAD
      expect(isManagerOrAbove({
        employeeCode: "NV099",
        fullName: "Lê Văn Quản Lý",
        department: "Kinh Doanh",
        role: "DEPARTMENT_HEAD",
      })).toBe(true);

      // 4. Ban Giám Đốc / Tổng Giám Đốc
      expect(isManagerOrAbove({
        employeeCode: "BGD01",
        fullName: "Nguyễn Văn Giám Đốc",
        department: "Ban Giám Đốc",
        position: "Tổng Giám Đốc",
      })).toBe(true);
    });

    it("should NOT qualify ordinary employees for responsibility allowance", async () => {
      const { isManagerOrAbove } = await import("../tinh-phu-cap");

      // 1. Kỹ sư phần mềm thông thường
      expect(isManagerOrAbove({
        employeeCode: "NV001",
        fullName: "NV kĩ thuật 1",
        department: "Phòng Kỹ Thuật",
        position: "Kỹ sư phần mềm",
        role: "EMPLOYEE",
      })).toBe(false);

      // 2. Nhân viên bình thường
      expect(isManagerOrAbove({
        employeeCode: "NV004",
        fullName: "Nguyễn Thành Trung",
        department: "Phòng Kỹ Thuật",
        position: "Nhân viên",
        role: "EMPLOYEE",
      })).toBe(false);

      expect(isManagerOrAbove({
        employeeCode: "NV005",
        fullName: "Trần Trọng Quyết",
        department: "Phòng Kỹ Thuật",
        position: "Nhân viên",
        role: "EMPLOYEE",
      })).toBe(false);

      expect(isManagerOrAbove({
        employeeCode: "NV008",
        fullName: "thắng",
        department: "Phòng Kỹ Thuật",
        position: "Nhân viên",
        role: "EMPLOYEE",
      })).toBe(false);

      // 3. Kế toán viên thông thường (không phải Kế toán trưởng)
      expect(isManagerOrAbove({
        employeeCode: "KT002",
        fullName: "Nhân viên Kế toán",
        department: "Phòng Kế Toán",
        position: "Kế toán viên",
        role: "EMPLOYEE",
      })).toBe(false);
    });
  });

  describe("Edge cases: HOUSING cap & negative/zero values", () => {
    it("HOUSING khi thu nhập chịu thuế khác = 0đ thì đưa vào chịu thuế (không chia cho 0 / không NaN)", () => {
      const zeroOther = calculateAllowances({ HOUSING: 2_000_000 }, 0);
      expect(zeroOther.totalTaxable).toBe(2_000_000);
      expect(zeroOther.totalTaxExempt).toBe(0);
      expect(zeroOther.totalAmount).toBe(2_000_000);
    });

    it("calculateAllowancesForPayroll tính HOUSING 15% bao gồm cả phụ cấp chịu thuế khác", () => {
      const res = calculateAllowancesForPayroll(
        [
          { code: "ATTENDANCE", amount: 1_000_000 },
          { code: "HOUSING", amount: 4_000_000 },
        ],
        19_000_000
      );
      // Tổng TNCT khác = 19,000,000 + 1,000,000 = 20,000,000 -> 15% = 3,000,000
      const housing = res.items.find((i) => i.code === "HOUSING");
      expect(housing?.taxableAmount).toBe(3_000_000);
      expect(housing?.taxExemptAmount).toBe(1_000_000);
      expect(res.totalAmount).toBe(5_000_000);
      expect(res.totalTaxable + res.totalTaxExempt).toBe(res.totalAmount);
    });

    it("Giá trị âm hoặc 0đ không gây NaN hoặc cộng âm", () => {
      const res = calculateAllowances(
        [
          { code: "MEAL", amount: -500_000 },
          { code: "PHONE", amount: 0 },
        ],
        10_000_000
      );
      expect(res.totalAmount).toBe(0);
      expect(res.totalTaxExempt).toBe(0);
      expect(res.totalTaxable).toBe(0);
    });
  });

  describe("Phụ cấp chuyên cần: Trừ tiền khi chấm công muộn hoặc nghỉ không phép", () => {
    it("Không đi muộn và không vắng không phép -> hưởng đủ 500.000 đ", () => {
      const res = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 0,
        unexcusedAbsenceDays: 0,
      });
      expect(res.finalAmount).toBe(500_000);
      expect(res.deductionAmount).toBe(0);
      expect(res.latePenalty).toBe(0);
      expect(res.absencePenalty).toBe(0);
    });

    it("Đi muộn 2 lần -> trừ 100.000 đ (50k/lần), còn 400.000 đ", () => {
      const res = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 2,
        unexcusedAbsenceDays: 0,
      });
      expect(ATTENDANCE_LATE_PENALTY_PER_TIME).toBe(50_000);
      expect(res.latePenalty).toBe(100_000);
      expect(res.deductionAmount).toBe(100_000);
      expect(res.finalAmount).toBe(400_000);
      expect(res.deductionNote).toContain("Đi muộn 2 lần");
    });

    it("Nghỉ không phép 2 ngày -> trừ 200.000 đ (100k/ngày), còn 300.000 đ", () => {
      const res = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 0,
        unexcusedAbsenceDays: 2,
      });
      expect(ATTENDANCE_UNEXCUSED_ABSENCE_PENALTY).toBe(100_000);
      expect(res.absencePenalty).toBe(200_000);
      expect(res.deductionAmount).toBe(200_000);
      expect(res.finalAmount).toBe(300_000);
      expect(res.deductionNote).toContain("Vắng không phép 2 ngày");
    });

    it("Kết hợp đi muộn 3 lần + vắng không phép 2 ngày -> trừ 350.000 đ, còn 150.000 đ", () => {
      const res = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 3,
        unexcusedAbsenceDays: 2,
      });
      expect(res.latePenalty).toBe(150_000);
      expect(res.absencePenalty).toBe(200_000);
      expect(res.deductionAmount).toBe(350_000);
      expect(res.finalAmount).toBe(150_000);
      expect(res.deductionNote).toContain("Đi muộn 3 lần");
      expect(res.deductionNote).toContain("Vắng không phép 2 ngày");
    });

    it("Tổng phạt vượt mức chuyên cần không bị âm dưới 0 đ", () => {
      const res = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 6,
        unexcusedAbsenceDays: 4,
      });
      expect(res.deductionAmount).toBe(500_000);
      expect(res.finalAmount).toBe(0);
    });

    it("Bảo toàn ghi chú trừ chuyên cần trong allowanceBreakdown khi tính lương", () => {
      const evalRes = calculateAttendanceAllowanceAfterDeduction({
        baseAmount: 500_000,
        lateCount: 1,
        unexcusedAbsenceDays: 1,
      });
      const payrollAlw = calculateAllowancesForPayroll(
        [{ code: "ATTENDANCE", amount: evalRes.finalAmount, note: evalRes.deductionNote }],
        10_000_000
      );
      const item = payrollAlw.items.find((i) => i.code === "ATTENDANCE");
      expect(item?.totalAmount).toBe(350_000);
      expect(item?.taxableAmount).toBe(350_000);
      expect(item?.note).toContain("Đã trừ 150.000 đ");
    });
  });
});
