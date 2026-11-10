import { describe, it, expect } from 'vitest';
import { calculateAnnualForecast } from '../du-bao-nam';
import { MonthlyIncome } from '@/types/du-bao-thue';

describe('Động cơ Quyết toán Thuế năm (Annual Tax Finalization Engine)', () => {
  it('Chỉ trích Bảo hiểm bắt buộc trên Lương cơ bản, không trích trên Thưởng Tết & OT', () => {
    // 12 tháng: lương cơ bản 20 triệu, tháng 1 và 12 có thưởng Tết 50 triệu, OT miễn 2 triệu
    const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 20_000_000,
      bonus: i === 0 || i === 11 ? 50_000_000 : 0,
      otExempt: 2_000_000,
      otTaxable: 1_000_000,
      otherIncome: 0,
    }));

    const result = calculateAnnualForecast(sampleMonths, 'I', 0, 'H1_2026');

    // 20 triệu * 10.5% = 2.100.000 đ/tháng. 12 tháng = 25.200.000 đ
    expect(result.totalInsurance).toBe(25_200_000);
    expect(result.monthlyBreakdown[0].insurance).toBe(2_100_000); // Tháng 1 có thưởng 50M nhưng bảo hiểm vẫn chỉ là 2.1M
    expect(result.monthlyBreakdown[1].insurance).toBe(2_100_000);
  });

  it('Tính đúng Tổng thu nhập Gross cả năm bao gồm cả OT Miễn thuế', () => {
    const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 10_000_000,
      bonus: 0,
      otExempt: 1_000_000,
      otTaxable: 500_000,
      otherIncome: 500_000,
    }));

    const result = calculateAnnualForecast(sampleMonths, 'I', 0, 'H1_2026');

    // Mỗi tháng Gross = 10M + 1M + 0.5M + 0.5M = 12M
    // 12 tháng Gross = 144.000.000 đ
    expect(result.totalGrossIncome).toBe(144_000_000);
    expect(result.monthlyBreakdown[0].gross).toBe(12_000_000);
  });

  it('Phát hiện chính xác trường hợp ĐƯỢC HOÀN THUẾ do thưởng Tết dồn tháng', () => {
    // Thu nhập tháng 1 và 12 cao đột biến (thưởng 30M), các tháng khác lương 15M, 1 người phụ thuộc
    const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 15_000_000,
      bonus: i === 0 || i === 11 ? 30_000_000 : 0,
      otExempt: 0,
      otTaxable: 0,
      otherIncome: 0,
    }));

    const result = calculateAnnualForecast(sampleMonths, 'I', 1, 'H1_2026');

    // Số thuế tạm nộp hàng tháng phải lớn hơn số thuế nghĩa vụ cả năm khi cào bằng lũy tiến
    expect(result.totalMonthlyTaxPaid).toBeGreaterThan(result.annualTaxOwed);
    // taxDifference < 0 biểu thị được HOÀN THUẾ
    expect(result.taxDifference).toBeLessThan(0);
  });

  it('Không phát sinh chênh lệch thuế (taxDifference = 0) khi thu nhập đều 12 tháng', () => {
    // Thu nhập đều đặn 30 triệu mỗi tháng, không thưởng
    const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 30_000_000,
      bonus: 0,
      otExempt: 0,
      otTaxable: 0,
      otherIncome: 0,
    }));

    const result = calculateAnnualForecast(sampleMonths, 'I', 0, 'H1_2026');

    // Thuế tạm nộp từng tháng * 12 bằng đúng thuế quyết toán năm
    expect(result.taxDifference).toBe(0);
    expect(result.totalMonthlyTaxPaid).toBe(result.annualTaxOwed);
  });

  it('Miễn thuế tiền ăn trưa 730k: Lương 12M + Ăn trưa 730k có thuế tạm tính bằng 0 đ', () => {
    // 12 tháng: lương 12 triệu + phụ cấp ăn trưa 730k, 0 người phụ thuộc
    const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 12_000_000,
      bonus: 0,
      otExempt: 0,
      otTaxable: 0,
      otherIncome: 730_000,
    }));

    const result = calculateAnnualForecast(sampleMonths, 'I', 0, 'H1_2026');

    // Thu nhập chịu thuế = 12M (ăn trưa 730k được miễn)
    // TNTT = 12M - 1.26M (BHXH 10.5%) - 11M (bản thân) = -260k <= 0
    // => Thuế mỗi tháng và cả năm đều bằng 0 đ
    expect(result.monthlyBreakdown[0].provisionalTax).toBe(0);
    expect(result.monthlyBreakdown[0].net).toBe(11_470_000);
    expect(result.annualTaxOwed).toBe(0);
    expect(result.totalMonthlyTaxPaid).toBe(0);
    expect(result.taxDifference).toBe(0);
  });

  it('Tính toán chuẩn xác 100% hồ sơ lương & chấm công thực tế của nhân viên NV004 (Hoàn thuế 1.876.423 đ)', () => {
    // Số liệu thực tế của nhân viên NV004:
    // Lương cơ bản: 12.000.000 đ
    // Thưởng T1: 18M, T5: 3.6M, T12: 12M
    // OT Miễn thuế: 874.038 đ, OT Chịu thuế: 1.748.077 đ, Phụ cấp ăn trưa: 524.615 đ
    const actualEmpMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      baseSalary: 12_000_000,
      bonus: i === 0 ? 18_000_000 : i === 4 ? 3_600_000 : i === 11 ? 12_000_000 : 0,
      otExempt: 874_038,
      otTaxable: 1_748_077,
      otherIncome: 524_615,
    }));

    const result = calculateAnnualForecast(actualEmpMonths, 'I', 0, 'H1_2026');

    // Tổng thu nhập Gross cả năm: 215.360.760 đ
    expect(result.totalGrossIncome).toBe(215_360_760);
    // Tổng bảo hiểm đã đóng (10.5% lương cơ bản 12M * 12): 15.120.000 đ
    expect(result.totalInsurance).toBe(15_120_000);
    // Tổng thuế đã tạm nộp 12 tháng: 4.449.271 đ
    expect(result.totalMonthlyTaxPaid).toBe(4_449_271);
    // Nghĩa vụ thuế thực tế cả năm sau khi cào bằng lũy tiến: 2.572.848 đ
    expect(result.annualTaxOwed).toBe(2_572_848);
    // Số tiền được hoàn lại: 4.449.271 - 2.572.848 = 1.876.423 đ (taxDifference = -1.876.423)
    expect(result.taxDifference).toBe(-1_876_423);
    // Tổng thực nhận Net cả năm: 215.360.760 - 15.120.000 - 2.572.848 = 197.667.912 đ
    const totalNet = result.totalGrossIncome - result.totalInsurance - result.annualTaxOwed;
    expect(totalNet).toBe(197_667_912);
  });
});
