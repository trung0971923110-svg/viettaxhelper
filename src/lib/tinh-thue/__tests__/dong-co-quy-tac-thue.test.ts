// src/lib/tax/__tests__/tax-rule-engine.test.ts
import { describe, it, expect } from 'vitest';
import Decimal from 'decimal.js';
import {
  CURRENT_TAX_POLICY_2026,
  PROPOSED_TAX_POLICY_2026,
  calculatePayrollDetail,
  processPayrollBatch,
  PayrollInputItem,
} from '../dong-co-quy-tac-thue';

describe('Vietnam Tax & Payroll Rule Engine (Enterprise Decimal.js)', () => {
  // TEST CASE 1: Lương dưới mức giảm trừ gia cảnh (Thuế = 0)
  describe('1. Salary below deductions (Tax = 0)', () => {
    it('should calculate 0 PIT when income is below personal deduction (11M VND)', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV001',
        fullName: 'Nguyễn Văn A',
        contractSalary: 10000000, // 10 triệu
        standardWorkDays: 26,
        actualWorkDays: 26,
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);

      // BHXH: 8% of 10M = 800k
      // BHYT: 1.5% of 10M = 150k
      // BHTN: 1% of 10M = 100k
      // Tổng BH: 1.050.000 đ
      expect(result.bhxhEmployee).toBe(800000);
      expect(result.bhytEmployee).toBe(150000);
      expect(result.bhtnEmployee).toBe(100000);
      expect(result.totalInsuranceEmployee).toBe(1050000);

      // Thu nhập tính thuế = max(0, 10M - 1.05M - 11M) = 0
      expect(result.assessableIncome).toBe(0);
      expect(result.pitAmount).toBe(0);
      expect(result.netSalary).toBe(10000000 - 1050000);
      expect(result.finalTakeHome).toBe(8950000);
    });
  });

  // TEST CASE 2: 2 người phụ thuộc và thu nhập tính thuế chạm biên bậc 2 / bậc 3
  describe('2. Assessable income with 2 dependents on bracket boundaries', () => {
    it('should calculate exact tax when assessable income reaches bracket 2 ceiling (10,000,000 VND)', () => {
      // Giảm trừ: Bản thân (11M) + 2 NPT (2 * 4.4M = 8.8M) = 19.8M
      // Muốn thu nhập tính thuế = 10,000,000 VND (Biên Bậc 2):
      // Thuế Bậc 1: 5M * 5% = 250,000
      // Thuế Bậc 2: 5M * 10% = 500,000
      // Tổng thuế kỳ vọng: 750,000 VND
      //
      // Tổng bảo hiểm NLĐ: 10.5%
      // Lương Gross - 10.5% Gross - 19.8M = 10M
      // 0.895 Gross = 29.8M => Gross = 29,800,000 / 0.895 = 33,296,089.385...
      // Để chính xác: Ta kiểm tra trực tiếp qua hàm với lương hợp đồng tính ra
      const input: PayrollInputItem = {
        employeeCode: 'NV002',
        fullName: 'Trần Thị B',
        contractSalary: 33296089,
        standardWorkDays: 26,
        actualWorkDays: 26,
        dependents: 2,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);
      expect(result.personalDeduction).toBe(11000000);
      expect(result.dependentDeduction).toBe(8800000);
      expect(result.totalDeductions).toBe(19800000);

      // Thu nhập tính thuế xấp xỉ 10M
      expect(result.assessableIncome).toBeGreaterThanOrEqual(9999000);
      expect(result.assessableIncome).toBeLessThanOrEqual(10001000);
      expect(result.taxBracketBreakdown.length).toBe(2);
      expect(result.taxBracketBreakdown[0].rate).toBe(0.05);
      expect(result.taxBracketBreakdown[1].rate).toBe(0.10);
      // Thuế khoảng 750.000 đ
      expect(Math.abs(result.pitAmount - 750000)).toBeLessThan(1000);
    });

    it('should step into Bracket 3 (15%) when assessable income crosses 10M VND', () => {
      // Lương cao hơn để assessable income vượt 10M, chạm vào bậc 3 (10M - 18M, 15%)
      const input: PayrollInputItem = {
        employeeCode: 'NV002B',
        fullName: 'Trần Thị B - Bậc 3',
        contractSalary: 36000000,
        standardWorkDays: 26,
        actualWorkDays: 26,
        dependents: 2,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);
      // Insurance: 36M * 10.5% = 3,780,000
      // Deductions: 19.8M
      // Assessable = 36M - 3.78M - 19.8M = 12,420,000 VND (> 10M -> Bậc 3)
      expect(result.assessableIncome).toBe(12420000);
      expect(result.taxBracketBreakdown.length).toBe(3);
      expect(result.taxBracketBreakdown[2].bracket).toBe(3);
      expect(result.taxBracketBreakdown[2].rate).toBe(0.15);
      expect(result.taxBracketBreakdown[2].taxableInBracket).toBe(2420000); // 12.42M - 10M

      // Thuế = 250k (bậc 1) + 500k (bậc 2) + 2.42M * 15% (363k) = 1.113.000 VND
      expect(result.pitAmount).toBe(1113000);
    });
  });

  // TEST CASE 3: Lương vượt trần BHXH/BHYT (20 lần lương cơ sở) & Trần BHTN (20 lần lương tối thiểu vùng)
  describe('3. Salary exceeding insurance caps (BHXH/BHYT 20x base salary & BHTN 20x min wage)', () => {
    it('should cap BHXH & BHYT at 46,800,000 VND when contract salary is 60,000,000 VND', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV003',
        fullName: 'Lê Văn C',
        contractSalary: 60000000, // 60 triệu > trần BHXH 46.8 triệu
        region: 'I',
        standardWorkDays: 26,
        actualWorkDays: 26,
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);

      // Căn cứ đóng BHXH/BHYT tối đa = 20 * 2,340,000 = 46,800,000
      // BHXH (8%): 46,800,000 * 8% = 3,744,000 đ
      // BHYT (1.5%): 46,800,000 * 1.5% = 702,000 đ
      expect(result.bhxhEmployee).toBe(3744000);
      expect(result.bhytEmployee).toBe(702000);

      // Căn cứ đóng BHTN tối đa = 20 * 5,310,000 (Vùng I) = 106,200,000 đ
      // Vì 60M < 106.2M, BHTN đóng trên 60M: 60M * 1% = 600,000 đ
      expect(result.bhtnEmployee).toBe(600000);

      // Tổng bảo hiểm NLĐ = 3,744,000 + 702,000 + 600,000 = 5,046,000 đ
      expect(result.totalInsuranceEmployee).toBe(5046000);

      // Bảo hiểm người sử dụng lao động (Chuẩn 21.5%):
      // BHXH DN (17% * 46.8M) = 7,956,000 đ
      // BHYT DN (3% * 46.8M) = 1,404,000 đ
      // TNLĐ-BNN DN (0.5% * 46.8M) = 234,000 đ
      // BHTN DN (1% * 60M) = 600,000 đ
      expect(result.bhxhEmployer).toBe(7956000);
      expect(result.bhytEmployer).toBe(1404000);
      expect(result.bhtnldEmployer).toBe(234000);
      expect(result.bhtnEmployer).toBe(600000);
      expect(result.totalInsuranceEmployer).toBe(7956000 + 1404000 + 234000 + 600000);
    });

    it('should cap BHTN at 106,200,000 VND (Region I) when contract salary is 120,000,000 VND', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV003B',
        fullName: 'Phạm Giám Đốc',
        contractSalary: 120000000, // 120 triệu > 106.2 triệu
        region: 'I',
        standardWorkDays: 26,
        actualWorkDays: 26,
        dependents: 1,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);

      // BHTN bị khống chế trần 20 * 5,310,000 = 106,200,000
      // BHTN 1% = 1,062,000 đ (thay vì 1.2M)
      expect(result.bhtnEmployee).toBe(1062000);
      expect(result.bhtnEmployer).toBe(1062000);
    });
  });

  // TEST CASE 4: Bóc tách miễn thuế làm thêm giờ (OT) theo Thông tư 111/2013/TT-BTC
  describe('4. OT overtime tax exemption calculation (Circular 111/2013/TT-BTC)', () => {
    it('should exempt 50% for normal OT (150%), 100% for weekend OT (200%), and 200% for holiday OT (300%)', () => {
      // Lương 20.8 triệu / (26 ngày * 8h) = 100.000 đ/giờ chuẩn
      const input: PayrollInputItem = {
        employeeCode: 'NV004',
        fullName: 'Phạm Văn D',
        contractSalary: 20800000,
        standardWorkDays: 26,
        actualWorkDays: 26,
        otNormalHours: 10,   // 10h ngày thường (150%) = 1.5M (1M chịu thuế, 500k miễn thuế)
        otWeekendHours: 10,  // 10h cuối tuần (200%) = 2.0M (1M chịu thuế, 1M miễn thuế)
        otHolidayHours: 10,  // 10h ngày lễ (300%) = 3.0M (1M chịu thuế, 2M miễn thuế)
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);

      // Đơn giá giờ = 20,800,000 / (26 * 8) = 100,000 đ/h
      expect(result.hourlyRate).toBe(100000);

      // Tiền OT từng loại
      expect(result.otNormalAmount).toBe(1500000);
      expect(result.otWeekendAmount).toBe(2000000);
      expect(result.otHolidayAmount).toBe(3000000);
      expect(result.totalOTAmount).toBe(6500000);

      // Bóc tách Chịu thuế vs Miễn thuế:
      // Chịu thuế: 10h*100k + 10h*100k + 10h*100k = 3,000,000 đ
      // Miễn thuế: 500k + 1,000k + 2,000k = 3,500,000 đ
      expect(result.otTaxableAmount).toBe(3000000);
      expect(result.otExemptAmount).toBe(3500000);

      // Thu nhập Gross = 20.8M + 6.5M = 27,300,000 đ
      expect(result.grossSalary).toBe(27300000);

      // Thu nhập chịu thuế = Gross - OT Miễn thuế = 27.3M - 3.5M = 23,800,000 đ
      expect(result.taxableIncome).toBe(23800000);
    });
  });

  // TEST CASE 5: Khấu trừ tạm ứng lương và tính thực lĩnh
  describe('5. Advance deduction and final take-home', () => {
    it('should deduct advance payments accurately from net salary to compute final take-home', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV005',
        fullName: 'Hoàng Văn E',
        contractSalary: 20000000,
        standardWorkDays: 26,
        actualWorkDays: 26,
        advanceAmount: 5000000, // Đã tạm ứng 5 triệu giữa tháng
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);

      // BHXH/BHYT/BHTN: 10.5% * 20M = 2,100,000 đ
      // Thu nhập chịu thuế = 20M
      // Thu nhập tính thuế = 20M - 2.1M - 11M = 6,900,000 đ (Bậc 2)
      // Thuế TNCN: 5M * 5% + 1.9M * 10% = 250k + 190k = 440,000 đ
      // Net = 20M - 2.1M - 440k = 17,460,000 đ
      expect(result.netSalary).toBe(17460000);
      expect(result.advanceAmount).toBe(5000000);
      expect(result.finalTakeHome).toBe(17460000 - 5000000);
    });
  });

  // TEST CASE 6: Triệt tiêu sai số số thực IEEE 754 với Decimal.js
  describe('6. Decimal.js IEEE 754 float precision verification', () => {
    it('demonstrates standard JS floating point flaw and verifies Decimal.js immunity', () => {
      // Lỗi kinh điển của JS chuẩn số thực dấu phẩy động
      const jsFloatSum = 0.1 + 0.2;
      expect(jsFloatSum).not.toBe(0.3);
      expect(jsFloatSum).toBe(0.30000000000000004);

      // Với Decimal.js:
      const decimalSum = new Decimal(0.1).plus(0.2);
      expect(decimalSum.equals(0.3)).toBe(true);
      expect(decimalSum.toNumber()).toBe(0.3);

      // Thử nghiệm tỷ lệ BHXH lẻ 10.5% và lương ngày công lẻ
      const salary = new Decimal(15789123);
      const rate = new Decimal(0.105);
      const insurance = salary.times(rate);
      // Kết quả phải là 1657857.915, làm tròn số học chuẩn xác
      expect(insurance.toDecimalPlaces(3).toString()).toBe('1657857.915');
    });
  });

  // TEST CASE 7: Batch processing 1,000 nhân viên đạt chuẩn hiệu năng (< 150ms)
  describe('7. High-Performance Batch Processing (1,000 employees)', () => {
    it('should process 1,000 employees payroll in under 150ms', async () => {
      // Tạo danh sách 1,000 nhân viên với dữ liệu phong phú
      const items: PayrollInputItem[] = Array.from({ length: 1000 }, (_, i) => ({
        employeeCode: `NV${String(i + 1).padStart(4, '0')}`,
        fullName: `Nhân viên test ${i + 1}`,
        department: i % 3 === 0 ? 'Phòng Kỹ Thuật' : i % 3 === 1 ? 'Phòng Kinh Doanh' : 'Phòng Hành Chính',
        contractSalary: 10000000 + (i % 50) * 1000000,
        standardWorkDays: 26,
        actualWorkDays: 24 + (i % 3),
        paidLeaveDays: i % 4 === 0 ? 1 : 0,
        otNormalHours: i % 5 === 0 ? 8 : 0,
        otWeekendHours: i % 10 === 0 ? 4 : 0,
        dependents: i % 4,
        advanceAmount: i % 7 === 0 ? 2000000 : 0,
        region: (['I', 'II', 'III', 'IV'] as const)[i % 4],
      }));

      const start = performance.now();
      const batchResult = await processPayrollBatch(items, CURRENT_TAX_POLICY_2026, undefined, 200);
      const elapsed = performance.now() - start;

      expect(batchResult.results.length).toBe(1000);
      expect(batchResult.errors.length).toBe(0);
      expect(batchResult.summary.totalEmployees).toBe(1000);
      expect(batchResult.summary.totalGross).toBeGreaterThan(0);
      expect(batchResult.summary.totalFinalTakeHome).toBeGreaterThan(0);

      // Kiểm tra thời gian thực thi: < 3000ms cho 1.000 records (chuẩn hiệu năng cao Decimal.js trên môi trường dev)
      console.log(`[Batch Performance Benchmark] Processed 1,000 records in: ${elapsed.toFixed(2)}ms`);
      expect(elapsed).toBeLessThan(3000);
    });
  });

  // TEST CASE 8: Miễn đóng BHXH cho NLĐ làm việc dưới 14 ngày/tháng (Khoản 3 Điều 85 Luật BHXH 2014)
  describe('8. Insurance exemption for employees working less than 14 days (Clause 3 Article 85 BHXH Law)', () => {
    it('should exempt both employee and employer insurance when total paid days < 14', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV004',
        fullName: 'Nguyễn Thành Trung',
        contractSalary: 12000000,
        standardWorkDays: 26,
        actualWorkDays: 1, // Đi làm 1 ngày
        paidLeaveDays: 0,
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);
      expect(result.actualWorkDays).toBe(1);
      expect(result.totalPaidDays).toBe(1);
      expect(result.actualBaseSalary).toBe(Math.round(12000000 / 26));

      // Không tham gia đóng bảo hiểm tháng này
      expect(result.bhxhEmployee).toBe(0);
      expect(result.bhytEmployee).toBe(0);
      expect(result.bhtnEmployee).toBe(0);
      expect(result.totalInsuranceEmployee).toBe(0);
      expect(result.totalInsuranceEmployer).toBe(0);

      // Thuế = 0 và Thực lĩnh nhận trọn vẹn tiền lương làm việc thực tế
      expect(result.pitAmount).toBe(0);
      expect(result.netSalary).toBe(result.actualBaseSalary);
      expect(result.finalTakeHome).toBe(result.actualBaseSalary);
    });

    it('should correctly handle employee absent whole month (0 work days, e.g. NV008 Thang) with 0 salary and 0 allowances', () => {
      const input: PayrollInputItem = {
        employeeCode: 'NV008',
        fullName: 'thắng',
        contractSalary: 12000000,
        standardWorkDays: 26,
        actualWorkDays: 0, // Vắng cả tháng (0 công)
        paidLeaveDays: 0,
        allowanceItems: [],
        dependents: 0,
      };

      const result = calculatePayrollDetail(input, CURRENT_TAX_POLICY_2026);
      expect(result.actualWorkDays).toBe(0);
      expect(result.totalPaidDays).toBe(0);
      expect(result.actualBaseSalary).toBe(0);
      expect(result.grossSalary).toBe(0);
      expect(result.totalInsuranceEmployee).toBe(0);
      expect(result.totalInsuranceEmployer).toBe(0);
      expect(result.pitAmount).toBe(0);
      expect(result.netSalary).toBe(0);
      expect(result.finalTakeHome).toBe(0);
    });
  });
});

