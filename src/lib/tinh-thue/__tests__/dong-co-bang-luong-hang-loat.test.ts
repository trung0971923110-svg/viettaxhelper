import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import {
  calculateEmployeePayroll,
  calculatePayrollBatchAsync,
} from '../dong-co-bang-luong-hang-loat';
import { detectContractType } from '../tinh-phu-cap';
import { RawEmployeeRow } from '@/types/bang-luong-hang-loat';

function makeRawRow(overrides: Partial<RawEmployeeRow> = {}): RawEmployeeRow {
  return {
    rowNumber: 1,
    employeeCode: 'NV001',
    fullName: 'Nguyễn Văn A',
    department: 'Phòng Kỹ Thuật',
    region: 'I',
    contractType: 'OFFICIAL',
    baseSalary: 15_000_000,
    taxableAllowances: 0,
    nonTaxableAllowances: 0,
    standardWorkDays: 26,
    actualWorkDays: 26,
    paidLeaveDays: 0,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 0,
    advanceAmount: 0,
    bonusAmount: 0,
    otherDeductions: 0,
    ...overrides,
  };
}

describe('Động cơ Bảng Lương Hàng Loạt (dong-co-bang-luong-hang-loat)', () => {
  describe('Hợp đồng Thử việc / CTV (FLAT_10 & Miễn BHXH)', () => {
    it('Thử việc tổng thu nhập chịu thuế < 2.000.000 đ -> Thuế TNCN 0 đ, BHXH 0 đ', () => {
      const res = calculateEmployeePayroll(
        makeRawRow({
          contractType: 'PROBATION',
          baseSalary: 3_800_000,
          actualWorkDays: 13,
          standardWorkDays: 26,
        }),
        'H1_2026'
      );

      expect(res.grossSalary).toBe(1_900_000);
      expect(res.taxCalculationMethod).toBe('FLAT_10');
      expect(res.totalInsuranceEmployee).toBe(0);
      expect(res.totalInsuranceEmployer).toBe(0);
      expect(res.pitAmount).toBe(0);
      expect(res.netSalary).toBe(1_900_000);
    });

    it('Thử việc / Cộng tác viên thu nhập chịu thuế >= 2.000.000 đ -> Khấu trừ 10% tại nguồn, 0 giảm trừ', () => {
      const res = calculateEmployeePayroll(
        makeRawRow({
          contractType: 'COLLABORATOR',
          baseSalary: 5_000_000,
          dependents: 2,
        }),
        'H1_2026'
      );

      expect(res.grossSalary).toBe(5_000_000);
      expect(res.taxCalculationMethod).toBe('FLAT_10');
      expect(res.personalDeduction).toBe(0);
      expect(res.dependentDeduction).toBe(0);
      expect(res.totalInsuranceEmployee).toBe(0);
      expect(res.pitAmount).toBe(500_000);
      expect(res.netSalary).toBe(4_500_000);
    });

    it('detectContractType không kích hoạt nhầm PROBATION với ghi chú "Đã kết thúc thử việc"', () => {
      expect(
        detectContractType({
          contractType: undefined,
          position: 'Kỹ sư phần mềm',
          role: 'EMPLOYEE',
          note: 'Đã kết thúc thử việc, ký HĐ chính thức',
        })
      ).toBe('OFFICIAL');

      expect(
        detectContractType({
          contractType: undefined,
          position: 'Nhân viên',
          role: 'EMPLOYEE',
          note: 'Nhân viên thử việc tháng 01',
        })
      ).toBe('PROBATION');
    });
  });

  describe('Biên ngày công hưởng lương (12 / 13 / 14 ngày) & Lương cơ sở H1/H2 2026', () => {
    it('Nghỉ >= 14 ngày hoặc công < 14 (12, 13 công) được miễn BHXH; đủ 14 công (12 ngày nghỉ KL) đóng BHXH đủ', () => {
      const res12 = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: 13_000_000,
          actualWorkDays: 12,
          paidLeaveDays: 0,
          standardWorkDays: 26,
        }),
        'H1_2026'
      );
      expect(res12.unpaidLeaveDays).toBe(14);
      expect(res12.isInsuranceExemptDueToUnpaidLeave).toBe(true);
      expect(res12.totalInsuranceEmployee).toBe(0);
      expect(res12.totalInsuranceEmployer).toBe(0);

      // 13 công (< 14 ngày hưởng lương) -> miễn BHXH
      const res13 = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: 13_000_000,
          actualWorkDays: 13,
          paidLeaveDays: 0,
          standardWorkDays: 26,
        }),
        'H1_2026'
      );
      expect(res13.unpaidLeaveDays).toBe(13);
      expect(res13.isInsuranceExemptDueToUnpaidLeave).toBe(true);

      // 14 công (12 ngày nghỉ KL < 14 và đủ 14 công) -> PHẢI đóng BHXH 10.5% và DN 21.5%
      const res14 = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: 13_000_000,
          actualWorkDays: 14,
          paidLeaveDays: 0,
          standardWorkDays: 26,
        }),
        'H1_2026'
      );
      expect(res14.unpaidLeaveDays).toBe(12);
      expect(res14.isInsuranceExemptDueToUnpaidLeave).toBe(false);
      expect(res14.totalInsuranceEmployee).toBeGreaterThan(0);
      expect(res14.totalInsuranceEmployer).toBeGreaterThan(0);
      // BH DN = 21.5% (17% BHXH + 3% BHYT + 1% BHTN + 0.5% BHTNLĐ)
      expect(res14.bhtnldEmployer).toBeGreaterThan(0);
    });

    it('Trần BHXH/BHYT khác nhau giữa H1_2026 (46.8M) và H2_2026 (50.6M)', () => {
      const h1 = calculateEmployeePayroll(
        makeRawRow({ baseSalary: 60_000_000 }),
        'H1_2026'
      );
      const h2 = calculateEmployeePayroll(
        makeRawRow({ baseSalary: 60_000_000 }),
        'H2_2026'
      );

      // H1: BHXH (8%) + BHYT (1.5%) trên 46.8M = 3,744,000 + 702,000
      expect(h1.bhxhEmployee).toBe(3_744_000);
      expect(h1.bhytEmployee).toBe(702_000);

      // H2: BHXH (8%) + BHYT (1.5%) trên 50.6M = 4,048,000 + 759,000
      expect(h2.bhxhEmployee).toBe(4_048_000);
      expect(h2.bhytEmployee).toBe(759_000);
      // Tổng BH DN = 17% + 3% + 1% + 0.5% = 21.5%
      expect(h2.bhxhEmployer).toBe(Math.round(50_600_000 * 0.17));
      expect(h2.bhtnldEmployer).toBe(Math.round(50_600_000 * 0.005));
    });
  });

  describe('Tạm ứng EWA, Clawback âm lương, 0 ngày công & Dữ liệu âm bất thường', () => {
    it('Nhân viên 0 ngày công có phát sinh Tạm ứng EWA -> Gross 0đ, Thuế 0đ, Âm lương cần thu hồi', () => {
      const res = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: 12_000_000,
          actualWorkDays: 0,
          advanceAmount: 3_000_000,
        }),
        'H1_2026'
      );

      expect(res.grossSalary).toBe(0);
      expect(res.pitAmount).toBe(0);
      expect(res.netSalary).toBe(0);
      expect(res.isNegativeTakeHome).toBe(true);
      expect(res.finalTakeHome).toBe(-3_000_000);
      expect(res.clawbackAmount).toBe(3_000_000);
    });

    it('Dữ liệu đầu vào âm bị chặn an toàn >= 0, không phát sinh NaN', () => {
      const res = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: -5_000_000,
          actualWorkDays: -3,
          otNormalHours: -10,
          bonusAmount: -200_000,
        }),
        'H1_2026'
      );

      expect(Number.isNaN(res.grossSalary)).toBe(false);
      expect(res.grossSalary).toBe(0);
      expect(res.finalTakeHome).toBe(0);
    });
  });

  describe('Phụ cấp đóng BHXH (RESPONSIBILITY/SENIORITY) & Phụ cấp Nhà ở (HOUSING 15%)', () => {
    it('HOUSING tính giới hạn 15% trên tổng TNCT gồm lương + phụ cấp chịu thuế khác', () => {
      const res = calculateEmployeePayroll(
        makeRawRow({
          baseSalary: 20_000_000,
          allowanceItems: [
            { code: 'ATTENDANCE', amount: 1_000_000 },
            { code: 'HOUSING', amount: 5_000_000 },
          ],
        }),
        'H1_2026'
      );

      // TNCT khác = 20,000,000 + 1,000,000 = 21,000,000 -> 15% = 3,150,000
      const housingDetail = res.allowanceBreakdown?.find((b) => b.code === 'HOUSING');
      expect(housingDetail).toBeDefined();
      expect(housingDetail?.taxableAmount).toBe(3_150_000);
      expect(housingDetail?.taxExemptAmount).toBe(1_850_000);
      expect((housingDetail?.taxableAmount || 0) + (housingDetail?.taxExemptAmount || 0)).toBe(5_000_000);
    });
  });

  describe('calculatePayrollBatchAsync - Bất biến Decimal.js & totalBankPayout', () => {
    it('Tính tổng batch 50 nhân sự lương lẻ chính xác tuyệt đối & phân tách totalBankPayout với clawback', async () => {
      const rows: RawEmployeeRow[] = Array.from({ length: 49 }, (_, i) =>
        makeRawRow({
          rowNumber: i + 1,
          employeeCode: `NV${String(i + 1).padStart(3, '0')}`,
          fullName: `Nhân viên ${i + 1}`,
          baseSalary: 11_111_111 + i * 123_457,
          actualWorkDays: 24 + (i % 3),
          otNormalHours: i % 5,
          bonusAmount: (i % 4) * 333_333,
          advanceAmount: (i % 3) * 500_000,
        })
      );

      // Thêm 1 nhân sự có tạm ứng vượt Net (âm lương)
      rows.push(
        makeRawRow({
          rowNumber: 50,
          employeeCode: 'NV050',
          fullName: 'Nhân viên Tạm Ứng Vượt',
          baseSalary: 10_000_000,
          actualWorkDays: 5,
          advanceAmount: 4_000_000,
        })
      );

      const { calculatedList, summary } = await calculatePayrollBatchAsync(rows, 'H1_2026');

      expect(calculatedList).toHaveLength(50);

      const expectedBankPayout = calculatedList
        .reduce(
          (acc, c) => (c.finalTakeHome > 0 ? acc.plus(new Decimal(c.finalTakeHome)) : acc),
          new Decimal(0)
        )
        .round()
        .toNumber();

      const expectedClawback = calculatedList
        .reduce(
          (acc, c) => (c.isNegativeTakeHome && c.clawbackAmount ? acc.plus(new Decimal(c.clawbackAmount)) : acc),
          new Decimal(0)
        )
        .round()
        .toNumber();

      expect(summary.totalNegativeClawback).toBe(expectedClawback);
      expect(summary.totalBankPayout).toBe(expectedBankPayout);
      expect(summary.totalFinalTakeHome).toBe(
        new Decimal(expectedBankPayout).minus(expectedClawback).toNumber()
      );
      expect(Number.isInteger(summary.totalGross)).toBe(true);
      expect(Number.isInteger(summary.totalEmployerInsurance)).toBe(true);
    });
  });
});
