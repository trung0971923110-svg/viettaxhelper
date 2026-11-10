import { Decimal } from 'decimal.js';
import { EWAInput, EWAResult } from '../../types/tam-ung-luong';

/**
 * Tính toán hạn mức tạm ứng lương EWA chuẩn hóa doanh nghiệp:
 * - 100% sử dụng Decimal.js để triệt tiêu sai số dấu phẩy động (Tuân thủ Quy tắc 1.1)
 * - Khống chế trần an toàn (60% - 70%) trên lương công chuẩn thực tế đã tích lũy
 * - Ngăn chặn rủi ro nợ khó đòi và thâm hụt quỹ lương nếu nhân sự nghỉ việc ngang xương
 */
export function calculateAdvanceLimit(input: EWAInput): EWAResult {
  const monthlySalary = new Decimal(input.monthlySalary || 0);
  const totalWorkdays = new Decimal(input.totalWorkdaysInPeriod > 0 ? input.totalWorkdaysInPeriod : 26);
  const workdaysWorked = new Decimal(input.workdaysWorked || 0);
  const previousAdvances = new Decimal(input.previousAdvances || 0);
  const maxAdvancePercent = new Decimal(input.maxAdvancePercent ?? 0.7);

  // Lương công chuẩn thực tế đã làm ra tính đến ngày tạo yêu cầu
  const earnedWage = totalWorkdays.isZero()
    ? new Decimal(0)
    : monthlySalary.dividedBy(totalWorkdays).times(workdaysWorked).round();

  // Trần tạm ứng an toàn tối đa (60% - 70% của lương công tích lũy)
  const maxAdvanceLimit = earnedWage.times(maxAdvancePercent).round();

  // Hạn mức khả dụng còn lại có thể ứng tiếp
  const availableAdvance = Decimal.max(0, maxAdvanceLimit.minus(previousAdvances)).round();

  // Số tiền lương công còn lại sau khi trừ toàn bộ các khoản ứng
  const totalAdvances = previousAdvances.plus(availableAdvance);
  const remainingAfterAdvance = Decimal.max(0, earnedWage.minus(totalAdvances)).round();

  // Tỷ lệ hoàn thành công trong tháng
  const percentEarned = totalWorkdays.isZero()
    ? 0
    : workdaysWorked.dividedBy(totalWorkdays).times(100).toNumber();

  // Điểm an toàn quỹ lương (0 - 100)
  const safetyScore = maxAdvanceLimit.isZero()
    ? 0
    : availableAdvance.dividedBy(maxAdvanceLimit).times(100).toNumber();

  // Tỷ lệ tạm ứng trên lương công đã tích lũy
  const advanceRatio = earnedWage.isZero()
    ? 0
    : totalAdvances.dividedBy(earnedWage).times(100).toNumber();

  let riskLevel: "SAFE" | "WARNING" | "CRITICAL_OVERLIMIT" = "SAFE";
  let warning: string | undefined = undefined;

  if (advanceRatio > 70) {
    riskLevel = "CRITICAL_OVERLIMIT";
    warning = `CẢNH BÁO NỢ KHÓ ĐÒI: Tỷ lệ tạm ứng (${advanceRatio.toFixed(1)}%) đã vượt quá trần an toàn 70% công tích lũy.`;
  } else if (advanceRatio >= 60) {
    riskLevel = "WARNING";
    warning = `Lưu ý quản trị dòng tiền: Tỷ lệ tạm ứng đạt ${advanceRatio.toFixed(1)}% công tích lũy (ngưỡng cảnh báo 60% - 70%).`;
  }

  // Khấu trừ trích nộp bảo hiểm giả lập (10.5% NLĐ)
  const insuranceDeduction = monthlySalary.times(0.105).round();
  const taxDeduction = 0;
  const netAfterDeductions = Decimal.max(
    0,
    monthlySalary.minus(insuranceDeduction).minus(taxDeduction).minus(totalAdvances)
  ).round();

  return {
    earnedWage: earnedWage.toNumber(),
    maxAdvanceLimit: maxAdvanceLimit.toNumber(),
    availableAdvance: availableAdvance.toNumber(),
    remainingAfterAdvance: remainingAfterAdvance.toNumber(),
    percentEarned: Math.round(percentEarned * 10) / 10,
    safetyScore: Math.round(safetyScore * 10) / 10,
    advanceRatio: Math.round(advanceRatio * 10) / 10,
    riskLevel,
    warning,
    reconciliation: {
      grossSalary: monthlySalary.toNumber(),
      insuranceDeduction: insuranceDeduction.toNumber(),
      taxDeduction,
      totalAdvances: totalAdvances.toNumber(),
      netAfterDeductions: netAfterDeductions.toNumber(),
    },
  };
}
