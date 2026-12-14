import { describe, it, expect } from "vitest";
import Decimal from "decimal.js";
import {
  CURRENT_TAX_POLICY_2026,
  calculatePayrollDetail,
  processPayrollBatch,
  type PayrollInputItem,
} from "../dong-co-quy-tac-thue";
import { calculateEmployeePayroll } from "../dong-co-bang-luong-hang-loat";
import type { RawEmployeeRow } from "@/types/bang-luong-hang-loat";

function makeBaseInput(overrides: Partial<PayrollInputItem> = {}): PayrollInputItem {
  return {
    employeeCode: "NV_NIGHT",
    fullName: "Nguyễn Văn Đêm",
    department: "Phòng Sản Xuất",
    region: "I",
    contractSalary: 20_800_000, // 20.8M / 26 ngày / 8h = 100.000đ/giờ tròn
    standardWorkDays: 26,
    actualWorkDays: 26,
    dependents: 0,
    ...overrides,
  };
}

function makeRawRow(overrides: Partial<RawEmployeeRow> = {}): RawEmployeeRow {
  return {
    rowNumber: 1,
    employeeCode: "NV_NIGHT",
    fullName: "Nguyễn Văn Đêm",
    department: "Phòng Sản Xuất",
    region: "I",
    contractType: "OFFICIAL",
    baseSalary: 20_800_000,
    taxableAllowances: 0,
    nonTaxableAllowances: 0,
    standardWorkDays: 26,
    actualWorkDays: 26,
    paidLeaveDays: 0,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    nightHours: 0,
    otNightNormalHours: 0,
    otNightWeekendHours: 0,
    otNightHolidayHours: 0,
    dependents: 0,
    advanceAmount: 0,
    bonusAmount: 0,
    otherDeductions: 0,
    ...overrides,
  };
}

describe("Phụ cấp Ca đêm (+30% BLLĐ) & Tăng ca đêm (210% / 270% / 390%)", () => {
  it("tính đúng phụ cấp ca đêm +30% theo Điều 98 BLLĐ và miễn thuế TNCN 100% theo TT 111/2013", () => {
    const dayOnly = calculatePayrollDetail(makeBaseInput({ nightHours: 0 }), CURRENT_TAX_POLICY_2026);
    const nightWorker = calculatePayrollDetail(makeBaseInput({ nightHours: 80 }), CURRENT_TAX_POLICY_2026);

    // Đơn giá giờ: 20.800.000 / 26 / 8 = 100.000đ/giờ
    // Phụ cấp đêm 80h * 100.000 * 30% = 2.400.000đ
    expect(nightWorker.hourlyRate).toBe(100_000);
    expect(nightWorker.nightHours).toBe(80);
    expect(nightWorker.nightAllowanceAmount).toBe(2_400_000);

    // Phần +30% làm đêm được miễn thuế TNCN hoàn toàn nên thu nhập chịu thuế & PIT bằng người làm ngày
    expect(nightWorker.taxableIncome).toBe(dayOnly.taxableIncome);
    expect(nightWorker.pitAmount).toBe(dayOnly.pitAmount);
    expect(nightWorker.grossSalary).toBe(dayOnly.grossSalary + 2_400_000);
    expect(nightWorker.netSalary).toBe(dayOnly.netSalary + 2_400_000);
    expect(nightWorker.finalTakeHome).toBe(dayOnly.finalTakeHome + 2_400_000);
  });

  it("tính đúng Tăng ca đêm ngày thường (210%), ngày nghỉ (270%) và ngày lễ (390%) với tách phần miễn thuế", () => {
    // Hourly rate = 100.000đ/giờ
    const res = calculatePayrollDetail(
      makeBaseInput({
        otNightNormalHours: 10, // 10 * 100k * 2.1 = 2.100.000 (1.000.000 chịu thuế + 1.100.000 miễn thuế)
        otNightWeekendHours: 5, // 5 * 100k * 2.7 = 1.350.000 (500.000 chịu thuế + 850.000 miễn thuế)
        otNightHolidayHours: 4, // 4 * 100k * 3.9 = 1.560.000 (400.000 chịu thuế + 1.160.000 miễn thuế)
      }),
      CURRENT_TAX_POLICY_2026
    );

    expect(res.otNightNormalAmount).toBe(2_100_000);
    expect(res.otNightWeekendAmount).toBe(1_350_000);
    expect(res.otNightHolidayAmount).toBe(1_560_000);

    const expectedTotalOt = new Decimal(2_100_000).plus(1_350_000).plus(1_560_000).toNumber();
    const expectedTaxableOt = new Decimal(1_000_000).plus(500_000).plus(400_000).toNumber(); // 1.900.000
    const expectedExemptOt = new Decimal(1_100_000).plus(850_000).plus(1_160_000).toNumber(); // 3.110.000

    expect(res.totalOTAmount).toBe(expectedTotalOt);
    expect(res.otTaxableAmount).toBe(expectedTaxableOt);
    expect(res.otExemptAmount).toBe(expectedExemptOt);
  });

  it("đồng bộ 100% giữa động cơ Server (calculatePayrollDetail) và động cơ Client (calculateEmployeePayroll) + totalNightAllowance", async () => {
    const serverRes = calculatePayrollDetail(
      makeBaseInput({
        nightHours: 64,
        otNightNormalHours: 6,
        otNightWeekendHours: 4,
        otNightHolidayHours: 2,
      }),
      CURRENT_TAX_POLICY_2026
    );
    const clientRes = calculateEmployeePayroll(
      makeRawRow({
        nightHours: 64,
        otNightNormalHours: 6,
        otNightWeekendHours: 4,
        otNightHolidayHours: 2,
      }),
      "H1_2026"
    );

    expect(clientRes.nightAllowanceAmount).toBe(serverRes.nightAllowanceAmount);
    expect(clientRes.otNightNormalAmount).toBe(serverRes.otNightNormalAmount);
    expect(clientRes.otNightWeekendAmount).toBe(serverRes.otNightWeekendAmount);
    expect(clientRes.otNightHolidayAmount).toBe(serverRes.otNightHolidayAmount);
    expect(clientRes.pitAmount).toBe(serverRes.pitAmount);
    expect(clientRes.finalTakeHome).toBe(serverRes.finalTakeHome);

    const batch = await processPayrollBatch(
      [
        makeBaseInput({ employeeCode: "NV1", nightHours: 40 }),
        makeBaseInput({ employeeCode: "NV2", nightHours: 60 }),
      ],
      CURRENT_TAX_POLICY_2026
    );
    expect(batch.summary.totalNightAllowance).toBe(
      new Decimal(40 + 60).times(100_000).times(0.3).round().toNumber()
    );
  });
});
