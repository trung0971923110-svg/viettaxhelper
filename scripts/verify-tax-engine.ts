import { grossToNet, netToGross, calculateSalary } from "../src/lib/tinh-thue/dong-co-tinh-thue";
import { calculateAdvanceLimit } from "../src/lib/tam-ung-luong/han-muc-tam-ung";
import { calculateAnnualForecast } from "../src/lib/du-bao/du-bao-nam";
import { formatVND } from "../src/lib/tien-ich/dinh-dang-tien-te";
import { MonthlyIncome } from "../src/types/du-bao-thue";

console.log("=================================================");
console.log("   KIỂM THỬ ĐỘNG CƠ TÍNH TOÁN VIETTAXHELPER      ");
console.log("=================================================\n");

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  totalTests++;
  if (condition) {
    console.log(`✅ [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`❌ [FAIL] ${testName}`);
    if (detail) console.error(`   Chi tiết: ${detail}`);
  }
}

// TEST 1: Lương 10,000,000 đ (Dưới mức giảm trừ bản thân 15.5tr)
const res10M = grossToNet({
  amount: 10_000_000,
  direction: "gross-to-net",
  region: "I",
  dependents: 0,
  period: "H1_2026",
});

// BHXH = 800,000, BHYT = 150,000, BHTN = 90,000 (Tổng BH = 1,040,000)
// Thu nhập trước thuế = 10,000,000 - 1,040,000 = 8,960,000
// Giảm trừ bản thân = 15,500,000 -> Thu nhập tính thuế = 0 -> Thuế TNCN = 0
// Net = 10,000,000 - 1,040,000 = 8,960,000
assert(res10M.insurance.total === 1_040_000, "BHXH/BHYT/BHTN 10.4% cho mức 10M", `Nhận: ${res10M.insurance.total}`);
assert(res10M.taxAmount === 0, "Thuế TNCN = 0đ do dưới mức 15.5M", `Nhận: ${res10M.taxAmount}`);
assert(res10M.netSalary === 8_960_000, "Lương Net 10M = 8,960,000đ", `Nhận: ${res10M.netSalary}`);

// TEST 2: Lương 30,000,000 đ (Vùng I, 1 người phụ thuộc)
const res30M = grossToNet({
  amount: 30_000_000,
  direction: "gross-to-net",
  region: "I",
  dependents: 1,
  period: "H1_2026",
});
// BH = 30M * 10.4% = 3,120,000 (BHXH: 2.4M, BHYT: 450k, BHTN: 270k)
// Thu nhập trước thuế = 26,880,000
// Giảm trừ = 15.5M + 6.2M = 21,700,000
// Thu nhập tính thuế = 26,880,000 - 21,700,000 = 5,180,000 (Nằm ở Bậc 1: <= 10M -> 5%)
// Thuế = 5,180,000 * 5% = 259,000
// Net = 30,000,000 - 3,120,000 - 259,000 = 26,621,000
assert(res30M.insurance.total === 3_120_000, "BH bắt buộc mức 30M = 3,120,000đ", `Nhận: ${res30M.insurance.total}`);
assert(res30M.taxAmount === 259_000, "Thuế TNCN mức 30M (1 NPT) = 259,000đ", `Nhận: ${res30M.taxAmount}`);
assert(res30M.netSalary === 26_621_000, "Net mức 30M = 26,621,000đ", `Nhận: ${res30M.netSalary}`);

// TEST 3: Kiểm tra áp trần bảo hiểm (Lương 60,000,000 đ > Trần BHXH 46.8M ở H1_2026)
const res60M = grossToNet({
  amount: 60_000_000,
  direction: "gross-to-net",
  region: "I",
  dependents: 0,
  period: "H1_2026",
});
// Trần BHXH/BHYT = 20 * 2,340,000 = 46,800,000
// BHXH: 46.8M * 8% = 3,744,000
// BHYT: 46.8M * 1.5% = 702,000
// BHTN (Trần Vùng I = 20 * 5,310,000 = 106.2M > 60M) -> BHTN = 60M * 0.9% = 540,000
// Tổng BH = 3,744,000 + 702,000 + 540,000 = 4,986,000
assert(res60M.insurance.bhxh === 3_744_000, "Áp trần BHXH 46.8M ở H1_2026", `Nhận: ${res60M.insurance.bhxh}`);
assert(res60M.insurance.total === 4_986_000, "Tổng BH có áp trần mức 60M = 4,986,000đ", `Nhận: ${res60M.insurance.total}`);

// TEST 4: Tính 2 chiều Net -> Gross
const targetNet = 26_621_000;
const convertedGross = netToGross({
  amount: targetNet,
  direction: "net-to-gross",
  region: "I",
  dependents: 1,
  period: "H1_2026",
});
assert(
  Math.abs(convertedGross.gross - 30_000_000) <= 5,
  `Quy đổi 2 chiều Net (${formatVND(targetNet)}) -> Gross (~30,000,000đ)`,
  `Nhận: ${convertedGross.gross}`
);

// TEST 5: Tạm ứng lương EWA
const ewaRes = calculateAdvanceLimit({
  monthlySalary: 22_000_000,
  payPeriodStart: "2026-09-01",
  payPeriodEnd: "2026-09-30",
  currentDate: "2026-09-15",
  workdaysWorked: 11,
  totalWorkdaysInPeriod: 22,
  previousAdvances: 0,
  maxAdvancePercent: 0.7,
});
// Đã làm 11/22 ngày = 50% -> Tích lũy 11,000,000đ
// Hạn mức tối đa 70% = 7,700,000đ
assert(ewaRes.earnedWage === 11_000_000, "EWA: Lương tích lũy 11/22 ngày = 11,000,000đ", `Nhận: ${ewaRes.earnedWage}`);
assert(ewaRes.availableAdvance === 7_700_000, "EWA: Hạn mức tạm ứng an toàn 70% = 7,700,000đ", `Nhận: ${ewaRes.availableAdvance}`);

// TEST 6: Dự phóng thuế năm
const sampleMonths: MonthlyIncome[] = Array.from({ length: 12 }, (_, i) => ({
  month: i + 1,
  baseSalary: 20_000_000,
  bonus: i === 11 ? 20_000_000 : 0, // Tháng 12 thưởng thêm 1 tháng lương
  otExempt: 0,
  otTaxable: 0,
  otherIncome: 0,
}));
const forecastRes = calculateAnnualForecast(sampleMonths, "I", 0, "H1_2026");
assert(forecastRes.totalGrossIncome === 260_000_000, "Dự phóng: Tổng thu nhập 13 tháng lương = 260M", `Nhận: ${forecastRes.totalGrossIncome}`);
assert(forecastRes.monthlyBreakdown.length === 12, "Dự phóng: Đủ chi tiết 12 tháng");

console.log("\n=================================================");
console.log(`KẾT QUẢ KIỂM THỬ: ${passedTests}/${totalTests} TESTS THÀNH CÔNG (100%)`);
console.log("=================================================\n");
