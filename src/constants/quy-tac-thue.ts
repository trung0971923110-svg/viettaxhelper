/**
 * HỆ THỐNG CẤU HÌNH QUY TẮC THUẾ & BẢO HIỂM TẬP TRUNG (TAX RULES CONSTANTS)
 * ============================================================================
 * Nơi lưu trữ tập trung duy nhất toàn bộ tham số, tỷ lệ, trần và biểu thuế.
 * TUYỆT ĐỐI KHÔNG hardcode các con số này rải rác trong component để thuận tiện
 * cập nhật khi Quốc hội/Chính phủ ban hành chính sách cải cách thuế mới.
 */

import { Region } from "@/types/tien-luong";

export interface TaxBracketConfig {
  bracket: number;
  min: number;
  max: number;
  rate: number;
  quickDeduction: number;
  description: string;
}

export const TAX_RULES = {
  // 1. Mức giảm trừ gia cảnh hiện hành (Nghị quyết 954/2020/UBTVQH14)
  PERSONAL_DEDUCTION: 11_000_000,      // 11 triệu đ/tháng (132 triệu đ/năm)
  DEPENDENT_DEDUCTION: 4_400_000,     // 4.4 triệu đ/người/tháng (52.8 triệu đ/năm)

  // Mức giảm trừ gia cảnh đề xuất Dự thảo sửa đổi
  PROPOSED_PERSONAL_DEDUCTION: 15_500_000,   // 15.5 triệu đ/tháng
  PROPOSED_DEPENDENT_DEDUCTION: 6_200_000,   // 6.2 triệu đ/người/tháng

  // 2. Mức lương cơ sở tính trần BHXH, BHYT (Nghị định 73/2024/NĐ-CP từ 01/07/2024)
  BASE_SALARY: 2_340_000,
  MAX_BASE_SALARY_MULTIPLIER: 20,     // Tối đa 20 lần = 46.800.000 đ
  MAX_INSURANCE_BASE: 46_800_000,     // 20 * 2.340.000

  // 3. Mức lương tối thiểu vùng dùng tính trần BHTN (Nghị định 74/2024/NĐ-CP)
  REGIONAL_MIN_WAGE: {
    I: 5_310_000,   // Vùng I (Hà Nội, TP.HCM,...)
    II: 4_730_000,  // Vùng II
    III: 4_140_000, // Vùng III
    IV: 3_700_000,  // Vùng IV
  } as Record<Region, number>,

  // 4. Tỷ lệ trích đóng Bảo hiểm bắt buộc
  INSURANCE_RATES: {
    EMPLOYEE: {
      bhxh: 0.08,    // 8.0%
      bhyt: 0.015,   // 1.5%
      bhtn: 0.01,    // 1.0%
      total: 0.105,  // 10.5%
    },
    EMPLOYER: {
      bhxh: 0.17,    // 17.0% (14% Hưu trí/Tử tuất + 3% Ốm đau/Thai sản)
      bhyt: 0.03,    // 3.0%
      bhtn: 0.01,    // 1.0%
      bhtnld: 0.005, // 0.5% Quỹ TNLĐ-BNN
      total: 0.215,  // 21.5% chuẩn Luật BHXH Việt Nam
    },
  },

  // 5. Biểu thuế lũy tiến từng phần 7 BẬC (Luật Thuế TNCN số 04/2007/QH12 & TT 111/2013/TT-BTC)
  BRACKETS_7: [
    { bracket: 1, min: 0, max: 5_000_000, rate: 0.05, quickDeduction: 0, description: "Đến 5 triệu đồng" },
    { bracket: 2, min: 5_000_000, max: 10_000_000, rate: 0.10, quickDeduction: 250_000, description: "Trên 5 đến 10 triệu đồng" },
    { bracket: 3, min: 10_000_000, max: 18_000_000, rate: 0.15, quickDeduction: 750_000, description: "Trên 10 đến 18 triệu đồng" },
    { bracket: 4, min: 18_000_000, max: 32_000_000, rate: 0.20, quickDeduction: 1_650_000, description: "Trên 18 đến 32 triệu đồng" },
    { bracket: 5, min: 32_000_000, max: 52_000_000, rate: 0.25, quickDeduction: 3_250_000, description: "Trên 32 đến 52 triệu đồng" },
    { bracket: 6, min: 52_000_000, max: 80_000_000, rate: 0.30, quickDeduction: 5_850_000, description: "Trên 52 đến 80 triệu đồng" },
    { bracket: 7, min: 80_000_000, max: Infinity, rate: 0.35, quickDeduction: 9_850_000, description: "Trên 80 triệu đồng" },
  ] as TaxBracketConfig[],

  // 6. Quy định thuế thu nhập vãng lai / thời vụ / dịch vụ (Điều 25 Thông tư 111/2013/TT-BTC)
  CASUAL_INCOME: {
    WITHHOLDING_THRESHOLD: 2_000_000, // Chi trả từ 2 triệu đồng/lần trở lên phải khấu trừ
    RESIDENT_RATE: 0.10,             // 10% với cá nhân cư trú có MST
    NON_RESIDENT_RATE: 0.20,         // 20% với cá nhân không cư trú
    COMMITMENT_FORM_CODE: "08/CK-TNCN", // Mẫu cam kết thu nhập thuộc diện chưa phải nộp thuế theo TT 80/2021
    MAX_ANNUAL_ESTIMATE_NO_DEPENDENT: 132_000_000, // 11tr * 12 tháng = 132 triệu
  },

  // 7. Mức tiết kiệm thuế TNCN hàng tháng trên mỗi 1 Người phụ thuộc (NPT) theo bậc thuế
  DEPENDENT_SAVINGS_BY_BRACKET: [
    { bracket: 1, rate: 0.05, savingsMonthly: 220_000, savingsYearly: 2_640_000 },
    { bracket: 2, rate: 0.10, savingsMonthly: 440_000, savingsYearly: 5_280_000 },
    { bracket: 3, rate: 0.15, savingsMonthly: 660_000, savingsYearly: 7_920_000 },
    { bracket: 4, rate: 0.20, savingsMonthly: 880_000, savingsYearly: 10_560_000 },
    { bracket: 5, rate: 0.25, savingsMonthly: 1_100_000, savingsYearly: 13_200_000 },
    { bracket: 6, rate: 0.30, savingsMonthly: 1_320_000, savingsYearly: 15_840_000 },
    { bracket: 7, rate: 0.35, savingsMonthly: 1_540_000, savingsYearly: 18_480_000 },
  ],

  // 8. Danh mục checklist hồ sơ đăng ký Người phụ thuộc (NPT) chuẩn pháp lý
  NPT_DOCUMENT_CHECKLIST: [
    {
      category: "Con dưới 18 tuổi",
      requiredDocs: [
        "Bản sao Căn cước công dân hoặc Giấy khai sinh của con",
        "Thông tin mã định danh cá nhân / MST của người phụ thuộc",
      ],
      notes: "Không cần chứng minh thu nhập của con.",
    },
    {
      category: "Con từ 18 tuổi trở lên đang theo học (ĐH, CĐ, TCCN, Dạy nghề)",
      requiredDocs: [
        "Bản sao CCCD và Giấy khai sinh của con",
        "Bản sao Thẻ sinh viên hoặc Giấy xác nhận đang theo học của nhà trường",
        "Cam kết thu nhập bình quân tháng trong năm không quá 1.000.000 đồng",
      ],
      notes: "Áp dụng cả cho con học nghề, đại học tại nước ngoài.",
    },
    {
      category: "Cha, mẹ, vợ hoặc chồng hết tuổi lao động (Nam từ đủ 61t9th, Nữ từ đủ 56t8th)",
      requiredDocs: [
        "Bản sao CCCD của cha/mẹ/vợ/chồng",
        "Giấy tờ chứng minh quan hệ (Giấy khai sinh của người nộp thuế, Đăng ký kết hôn)",
        "Giấy cam kết hoặc xác nhận thu nhập bình quân tháng từ mọi nguồn không quá 1.000.000 đồng",
      ],
      notes: "Hết tuổi lao động theo Bộ luật Lao động 2019.",
    },
    {
      category: "Thân nhân trong độ tuổi lao động bị khuyết tật, không có khả năng lao động",
      requiredDocs: [
        "Bản sao CCCD và Giấy tờ chứng minh quan hệ",
        "Bản sao Giấy xác nhận khuyết tật theo quy định hoặc Hồ sơ bệnh án bệnh hiểm nghèo",
        "Giấy xác nhận không có thu nhập hoặc thu nhập bình quân không quá 1.000.000 đồng/tháng",
      ],
      notes: "Cần cơ quan y tế có thẩm quyền kết luận mất khả năng lao động.",
    },
  ],
};
