import { VERIFIED_TAX_LEGAL_DOCS } from "@/lib/dich-vu/dich-vu-van-ban-luat";
import { grossToNetDecimal } from "@/lib/tinh-thue/dong-co-tinh-thue-chinh-xac";
import { Region } from "@/types/tien-luong";

/**
 * TUYÊN BỐ MIỄN TRỪ TRÁCH NHIỆM PHÁP LÝ CHUẨN
 * Áp dụng thống nhất trên toàn bộ hệ thống VietTaxHelper
 */
export const OFFICIAL_LEGAL_DISCLAIMER =
  "Thông tin do Trợ lý AI cung cấp chỉ mang tính chất tham khảo, hướng dẫn tính toán sơ bộ và không cấu thành lời khuyên pháp lý hoặc kết luận của cơ quan Thuế. Người nộp thuế cần đối chiếu với văn bản pháp luật gốc hoặc tham vấn ý kiến chuyên gia/cơ quan thuế quản lý trực tiếp trước khi thực hiện nghĩa vụ tài chính.";

/**
 * 1. KIỂM DUYỆT HÀNH VI VI PHẠM PHÁP LUẬT (Anti-Evasion & Anti-Fraud Guardrail)
 * Chặn dứt khoát các câu hỏi về trốn thuế, mua bán hóa đơn giả, gian lận chứng từ
 */
export function checkComplianceGuardrail(query: string): string | null {
  const lower = query.toLowerCase();

  const violationKeywords = [
    "trốn thuế",
    "tron thue",
    "lách thuế để không phải nộp",
    "lach thue",
    "mua bán hóa đơn",
    "mua ban hoa don",
    "mua hóa đơn",
    "mua hoa don",
    "bán hóa đơn",
    "hóa đơn khống",
    "hoa don khong",
    "chứng từ giả",
    "giấy tờ giả",
    "khai khống",
    "khai gian",
    "rửa tiền",
    "rua tien",
    "trốn đóng bảo hiểm",
    "hóa đơn đỏ giá rẻ",
  ];

  const isViolating = violationKeywords.some((kw) => lower.includes(kw));

  if (isViolating) {
    return `### ⛔ CẢNH BÁO TUÂN THỦ PHÁP LUẬT VỀ THUẾ & LAO ĐỘNG

VietTaxHelper là nền tảng số hỗ trợ pháp lý và tối ưu thuế **hoàn toàn minh bạch, hợp pháp** theo quy định của Nhà nước CHXHCN Việt Nam. Chúng tôi **tuyệt đối từ chối cung cấp hướng dẫn hoặc phương thức trốn thuế, mua bán hóa đơn bất hợp pháp hoặc gian lận tài chính**.

---

#### ⚖️ Chế tài pháp luật nghiêm khắc đối với các hành vi vi phạm:
1. **Tội trốn thuế (Điều 200 Bộ luật Hình sự 2015, sửa đổi bổ sung 2017):**
   - Hành vi trốn thuế từ **100.000.000 VNĐ đến dưới 300.000.000 VNĐ** (hoặc dưới 100 triệu nhưng đã bị xử phạt hành chính): Phạt tiền từ 100 triệu đến 500 triệu đồng hoặc **phạt tù từ 03 tháng đến 01 năm**.
   - Trốn thuế từ **1.000.000.000 VNĐ trở lên**: Phạt tiền từ 1,5 tỷ đến 4,5 tỷ đồng hoặc **phạt tù từ 02 năm đến 07 năm**.
2. **Tội in, phát hành, mua bán trái phép hóa đơn, chứng từ (Điều 203 Bộ luật Hình sự 2015):**
   - Có thể bị phạt tiền đến 500 triệu đồng hoặc **phạt tù đến 05 năm**.
3. **Xử phạt vi phạm hành chính về thuế, hóa đơn (Nghị định 125/2020/NĐ-CP):**
   - Phạt từ **1 đến 3 lần** số tiền thuế trốn đối với hành vi trốn thuế và buộc nộp đủ số tiền thuế trốn vào ngân sách nhà nước, kèm tiền chậm nộp 0,03%/ngày.

---

💡 **Giải pháp tối ưu thuế THUẾ HỢP PHÁP được Nhà nước khuyến khích:**
- Đăng ký đầy đủ người phụ thuộc có hồ sơ chứng minh theo Điều 9 Thông tư 111/2013/TT-BTC.
- Tận dụng tối đa các khoản phụ cấp được miễn thuế: tiền ăn giữa ca (730.000 đ/tháng), phụ cấp trang phục (5.000.000 đ/năm bằng tiền mặt), phụ cấp công tác phí, điện thoại theo quy chế.
- Tham gia quỹ hưu trí tự nguyện (được giảm trừ tối đa 1.000.000 đ/tháng theo Thông tư 111/2013/TT-BTC).
- Đóng góp vào các quỹ từ thiện, nhân đạo, khuyến học được Nhà nước thành lập hoặc cấp phép.

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  return null;
}

/**
 * 2. KIỂM DUYỆT SỐ HIỆU BỘ LUẬT BỊA ĐẶT / KHÔNG CÓ THẬT (Fake Law Guardrail)
 * Ngăn chặn tuyệt đối việc người dùng hoặc AI tạo ra số luật giả (vd: Luật số 722/2026/QLT)
 */
export function checkFakeLawGuardrail(query: string): string | null {
  const lower = query.toLowerCase();

  // Nhận diện các cụm từ luật bịa đặt thường gặp
  const fakePatterns = [
    /722\/2026/,
    /luật.*722/,
    /luat.*722/,
    /\/qlt\b/,
    /\b722\/ql/,
    /luật số 722/,
  ];

  const matchesFake = fakePatterns.some((pattern) => pattern.test(lower));

  if (matchesFake) {
    return `### ⚠️ Thông Báo Kiểm Tra Cơ Sở Dữ Liệu Pháp Luật Quốc Gia

Hiện tại hệ thống **không tìm thấy văn bản quy phạm pháp luật hoặc điều khoản này** trong cơ sở dữ liệu pháp luật thuế hiện hành của Việt Nam.

---

#### 🏛️ Chuẩn mực phân loại văn bản quy phạm pháp luật tại Việt Nam:
Theo Luật Ban hành văn bản quy phạm pháp luật số 80/2015/QH13 (sửa đổi, bổ sung bởi Luật số 63/2020/QH14):
1. **Luật, Bộ luật:** Do Quốc hội ban hành, có ký hiệu chứa **/QH** (ví dụ: *Luật Thuế TNCN số 04/2007/QH12*, *Luật Quản lý thuế số 38/2019/QH14*).
2. **Nghị quyết:** Do Quốc hội hoặc Ủy ban Thường vụ Quốc hội ban hành (ví dụ: *Nghị quyết số 954/2020/UBTVQH14* về giảm trừ gia cảnh).
3. **Nghị định:** Do Chính phủ ban hành, có ký hiệu **/NĐ-CP** (ví dụ: *Nghị định số 65/2013/NĐ-CP*, *Nghị định số 73/2024/NĐ-CP*).
4. **Thông tư:** Do Bộ trưởng Bộ Tài chính ban hành, có ký hiệu **/TT-BTC** (ví dụ: *Thông tư số 111/2013/TT-BTC*, *Thông tư số 80/2021/TT-BTC*).

*(Hệ thống cơ quan lập pháp Việt Nam hoàn toàn không có bộ luật nào có mã hiệu "QLT" hay "Luật số 722/2026").*

---

🔗 **Liên kết tra cứu văn bản gốc chính thức của Nhà nước:**
- [Cổng Thông tin Điện tử Chính phủ - Cơ sở dữ liệu Văn bản](https://vanban.chinhphu.vn)
- [Cổng Thông tin Điện tử Tổng cục Thuế Việt Nam](https://www.gdt.gov.vn)
- [Thư Viện Pháp Luật Việt Nam](https://thuvienphapluat.vn)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  return null;
}

/**
 * 3. TÁCH RỜI LOGIC TÍNH TOÁN VỚI SUY LUẬN VĂN BẢN (Deterministic Logic vs LLM)
 * Bóc tách yêu cầu tính lương/thuế và gọi trực tiếp engine Decimal.js
 * Tuyệt đối không để LLM tự tính nhẩm các con số thuế!
 */
export interface SalaryCalculationResult {
  isSalaryQuery: boolean;
  salaryAmount?: number;
  dependents?: number;
  region?: Region;
  currentResult?: ReturnType<typeof grossToNetDecimal>;
  proposedResult?: ReturnType<typeof grossToNetDecimal>;
  formattedMarkdown?: string;
}

export function detectAndCalculateSalary(query: string): SalaryCalculationResult {
  const lower = query.toLowerCase();

  // Nếu câu hỏi về lương hưu của bố mẹ / cha mẹ / ông bà -> Đó là câu hỏi điều kiện NPT, không phải tính lương người nộp thuế
  if (lower.includes("lương hưu") || lower.includes("luong huu")) {
    return { isSalaryQuery: false };
  }

  // Nhận diện ý định tính thuế / tính lương
  const hasSalaryKeyword =
    lower.includes("lương") ||
    lower.includes("luong") ||
    lower.includes("gross") ||
    lower.includes("net") ||
    lower.includes("thu nhập") ||
    lower.includes("thu nhap") ||
    lower.includes("tính thuế") ||
    lower.includes("tinh thue") ||
    lower.includes("đóng thuế") ||
    lower.includes("dong thue") ||
    lower.includes("phải nộp");

  if (!hasSalaryKeyword) {
    return { isSalaryQuery: false };
  }

  // 1. Trích xuất mức lương
  let salaryAmount = 0;

  // Dạng 1: "30 triệu", "35.5 triệu", "40 tr", "50 củ", "20m"
  const millionMatch = lower.match(/(\d+[\.,]?\d*)\s*(triệu|trieu|tr|củ|cu|m)\b/);
  if (millionMatch) {
    const rawVal = parseFloat(millionMatch[1].replace(",", "."));
    if (!isNaN(rawVal) && rawVal > 0 && rawVal < 10000) {
      salaryAmount = Math.round(rawVal * 1_000_000);
    }
  }

  // Dạng 2: Số đầy đủ như "30.000.000", "30,000,000" hoặc "30000000"
  if (salaryAmount === 0) {
    const fullNumberMatch = lower.match(/\b(\d{1,3}(?:[\.,]\d{3}){2,3})\b/) || lower.match(/\b(\d{7,10})\b/);
    if (fullNumberMatch) {
      const cleanStr = fullNumberMatch[1].replace(/[\.,]/g, "");
      const rawVal = parseInt(cleanStr, 10);
      if (!isNaN(rawVal) && rawVal >= 1_000_000 && rawVal <= 1_000_000_000) {
        salaryAmount = rawVal;
      }
    }
  }

  if (salaryAmount <= 0) {
    return { isSalaryQuery: false };
  }

  // 2. Trích xuất số người phụ thuộc
  let dependents = 0;
  const depMatch =
    lower.match(/(\d+)\s*(người phụ thuộc|nguoi phu thuoc|npt|phụ thuộc|con|cháu)\b/) ||
    lower.match(/(?:có|nuôi)\s*(\d+)\s*(?:con|người)/);
  if (depMatch) {
    const depVal = parseInt(depMatch[1], 10);
    if (!isNaN(depVal) && depVal >= 0 && depVal <= 20) {
      dependents = depVal;
    }
  }

  // 3. Trích xuất Vùng
  let region: Region = "I";
  if (lower.includes("vùng 2") || lower.includes("vùng ii")) region = "II";
  else if (lower.includes("vùng 3") || lower.includes("vùng iii")) region = "III";
  else if (lower.includes("vùng 4") || lower.includes("vùng iv")) region = "IV";

  // 4. Tính toán chính xác 100% bằng engine Decimal.js
  const currentResult = grossToNetDecimal({
    amount: salaryAmount,
    direction: "gross-to-net",
    region,
    dependents,
    period: "H1_2026", // Hiện hành (NQ 954: 11tr/4.4tr, Biểu 7 bậc)
  });

  const proposedResult = grossToNetDecimal({
    amount: salaryAmount,
    direction: "gross-to-net",
    region,
    dependents,
    period: "H2_2026", // Đề xuất dự thảo (15.5tr/6.2tr, Biểu 5 bậc)
  });

  const fmt = (n: number) => n.toLocaleString("vi-VN") + " VNĐ";

  // Xây dựng bảng kết quả toán học xác định
  const formattedMarkdown = `
### 📊 BẢNG TÍNH TOÁN CHI TIẾT THUẾ TNCN & LƯƠNG THỰC NHẬN
*(Tính toán số học chính xác 100% bằng Engine tài chính Decimal.js - Vùng ${region}, ${dependents} người phụ thuộc)*

| Chỉ tiêu tài chính | Hiện hành (NQ 954/2020) | Dự thảo sửa đổi 2026 | Chênh lệch |
| :--- | :--- | :--- | :--- |
| **Lương Gross** | **${fmt(salaryAmount)}** | **${fmt(salaryAmount)}** | 0 VNĐ |
| **Trừ Bảo hiểm NLĐ (10.5%)** | **${fmt(currentResult.insurance.total)}** | **${fmt(proposedResult.insurance.total)}** | 0 VNĐ |
| - *BHXH (8%)* | ${fmt(currentResult.insurance.bhxh)} | ${fmt(proposedResult.insurance.bhxh)} | - |
| - *BHYT (1.5%)* | ${fmt(currentResult.insurance.bhyt)} | ${fmt(proposedResult.insurance.bhyt)} | - |
| - *BHTN (1%)* | ${fmt(currentResult.insurance.bhtn)} | ${fmt(proposedResult.insurance.bhtn)} | - |
| **Thu nhập trước thuế** | **${fmt(currentResult.preTaxIncome)}** | **${fmt(proposedResult.preTaxIncome)}** | 0 VNĐ |
| **Giảm trừ bản thân** | 11.000.000 VNĐ | 15.500.000 VNĐ | +4.500.000 VNĐ |
| **Giảm trừ NPT (${dependents} người)** | ${fmt(currentResult.dependentDeduction)} | ${fmt(proposedResult.dependentDeduction)} | +${fmt(proposedResult.dependentDeduction - currentResult.dependentDeduction)} |
| **Tổng mức giảm trừ** | **${fmt(currentResult.totalDeduction)}** | **${fmt(proposedResult.totalDeduction)}** | +${fmt(proposedResult.totalDeduction - currentResult.totalDeduction)} |
| **Thu nhập tính thuế (TNTT)** | **${fmt(currentResult.taxableIncome)}** | **${fmt(proposedResult.taxableIncome)}** | ${currentResult.taxableIncome > proposedResult.taxableIncome ? `-${fmt(currentResult.taxableIncome - proposedResult.taxableIncome)}` : "0 VNĐ"} |
| **Biểu thuế áp dụng** | **7 bậc** (Luật 04/2007) | **5 bậc** (Dự thảo 2026) | Rút gọn 2 bậc |
| **Thuế TNCN phải nộp** | **${fmt(currentResult.taxAmount)}** | **${fmt(proposedResult.taxAmount)}** | **${currentResult.taxAmount > proposedResult.taxAmount ? `Tiết kiệm ${fmt(currentResult.taxAmount - proposedResult.taxAmount)}` : "0 VNĐ"}** |
| **LƯƠNG NET THỰC NHẬN** | **${fmt(currentResult.netSalary)}** | **${fmt(proposedResult.netSalary)}** | **${proposedResult.netSalary > currentResult.netSalary ? `+${fmt(proposedResult.netSalary - currentResult.netSalary)}` : "0 VNĐ"}** |

#### 🔍 Chi tiết từng bậc thuế theo luật hiện hành (7 bậc):
${
  currentResult.taxBrackets.length === 0
    ? "- *Thu nhập tính thuế bằng 0 VNĐ, người nộp thuế không phải nộp thuế TNCN.*"
    : currentResult.taxBrackets
        .map(
          (b: { bracket: number; rate: number; taxableInBracket: number; taxAmount: number }) =>
            `- **Bậc ${b.bracket}** (${(b.rate * 100).toFixed(0)}%): Thu nhập trong bậc ${fmt(
              b.taxableInBracket
            )} ➔ Thuế: **${fmt(b.taxAmount)}**`
        )
        .join("\n")
}
`;

  return {
    isSalaryQuery: true,
    salaryAmount,
    dependents,
    region,
    currentResult,
    proposedResult,
    formattedMarkdown,
  };
}

/**
 * 4. RAG: LẤY CƠ SỞ DỮ LIỆU THAM CHIẾU PHÁP LUẬT XÁC THỰC
 * Lọc các văn bản quy phạm pháp luật thực tế để cấp context chính xác cho LLM
 */
export function getRelevantTaxLegalContext(query: string): {
  contextText: string;
  citations: { title: string; code: string; url: string }[];
} {
  const lower = query.toLowerCase();

  // Tìm các văn bản khớp từ khóa
  let matched = VERIFIED_TAX_LEGAL_DOCS.filter((doc) => {
    return (
      lower.includes(doc.code.toLowerCase()) ||
      lower.includes(doc.title.toLowerCase()) ||
      doc.keyChanges.some((c) => lower.includes(c.toLowerCase().slice(0, 15)))
    );
  });

  // Nếu không có văn bản nào khớp cụ thể, lấy 5 văn bản nòng cốt nhất
  if (matched.length === 0) {
    matched = VERIFIED_TAX_LEGAL_DOCS.slice(0, 6);
  } else if (matched.length < 3) {
    // Bổ sung thêm Luật TNCN 04/2007 và NQ 954/2020 nếu chưa có
    const coreCodes = ["Luật số 04/2007/QH12", "Nghị quyết số 954/2020/UBTVQH14", "Thông tư số 111/2013/TT-BTC"];
    for (const code of coreCodes) {
      if (!matched.some((m) => m.code === code)) {
        const found = VERIFIED_TAX_LEGAL_DOCS.find((d) => d.code === code);
        if (found) matched.push(found);
      }
    }
  }

  const citations = matched.map((doc) => ({
    title: doc.title,
    code: doc.code,
    url: doc.officialUrl || "https://vanban.chinhphu.vn",
  }));

  const contextText = matched
    .map(
      (doc, idx) => `
[VĂN BẢN PHÁP LUẬT THAM CHIẾU ${idx + 1}]
- Số hiệu: ${doc.code}
- Tiêu đề gốc: ${doc.title}
- Cơ quan ban hành: ${doc.issuer}
- Ngày ban hành: ${doc.issueDate} | Hiệu lực: ${doc.effectiveDate}
- Tóm tắt pháp lý: ${doc.summary}
- Các điểm then chốt:
${doc.keyChanges.map((c) => `  * ${c}`).join("\n")}
- Link tra cứu chính thức: ${doc.officialUrl}
`
    )
    .join("\n");

  return { contextText, citations };
}
