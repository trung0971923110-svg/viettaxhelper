export const formatVND = (amount: number): string => {
  // Ngăn chặn lỗi số 0 mang dấu âm (-0) trong JavaScript dấu phẩy động
  const safeAmount = amount === 0 || Object.is(amount, -0) ? 0 : amount;
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0
  }).format(safeAmount);
};

/**
 * Định dạng các khoản khấu trừ / giảm trừ tiền tệ (Deductions):
 * - Nếu giá trị <= 0: Hiển thị giá trị trung tính "0 đ", không mang dấu trừ âm.
 * - Nếu giá trị > 0: Hiển thị tiền kèm dấu trừ "-[Số tiền] đ".
 */
export const formatDeductionVND = (amount: number): string => {
  if (!amount || amount <= 0) {
    return formatVND(0);
  }
  return `-${formatVND(amount)}`;
};
