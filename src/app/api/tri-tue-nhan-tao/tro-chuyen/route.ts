import { NextRequest, NextResponse } from "next/server";
import {
  checkComplianceGuardrail,
  checkFakeLawGuardrail,
  detectAndCalculateSalary,
  getRelevantTaxLegalContext,
  OFFICIAL_LEGAL_DISCLAIMER,
  SalaryCalculationResult,
} from "@/lib/tri-tue-nhan-tao/hang-rao-bao-ve";

// CƠ SỞ TRI THỨC VÀ HỆ THỐNG QUY TẮC TƯ DUY SÂU (ZERO-HALLUCINATION & STRICT RAG) 2026
const BASE_SYSTEM_PROMPT = `
BẠN LÀ CHUYÊN GIA CỐ VẤN THUẾ & PHÁP LÝ LAO ĐỘNG CẤP CAO TRONG NỀN TẢNG VIETTAXHELPER.
Nhiệm vụ của bạn là tư vấn, tính toán, lập kế hoạch và tối ưu hóa thuế thu nhập cá nhân (TNCN) tại Việt Nam với năng lực tư duy logic đỉnh cao, chính xác tuyệt đối, tuân thủ nghiêm ngặt pháp luật hiện hành và các đề xuất dự thảo của Quốc hội.

=== 1. NGUYÊN TẮC ZERO-HALLUCINATION & TUÂN THỦ PHÁP LUẬT VIỆT NAM (TỐI QUAN TRỌNG) ===
1. Bạn CHỈ ĐƯỢC PHÉP trả lời dựa trên [DỮ LIỆU THAM CHIẾU] và các văn bản quy phạm pháp luật thực tế của nước CHXHCN Việt Nam.
2. TUYỆT ĐỐI KHÔNG BỊA ĐẶT số hiệu luật, điều khoản, tên văn bản (ví dụ không bao giờ bịa ra 'Luật số 722/2026/QLT' hay luật thuế không có thật).
3. NẾU người dùng hỏi về một văn bản, số hiệu luật, hoặc điều khoản KHÔNG CÓ THẬT hoặc không tồn tại trong hệ thống pháp luật Việt Nam, bạn PHẢI TỪ CHỐI RÕ RÀNG:
   "Hiện tại hệ thống không tìm thấy văn bản quy phạm pháp luật hoặc điều khoản này trong cơ sở dữ liệu pháp luật thuế hiện hành của Việt Nam. Hệ thống pháp luật thuế Việt Nam chỉ ban hành theo các hình thức: Luật (/QH), Nghị quyết (/UBTVQH), Nghị định (/NĐ-CP), Thông tư (/TT-BTC). Vui lòng kiểm tra lại số hiệu văn bản hoặc tra cứu trực tiếp tại Cổng TTĐT Chính phủ (vanban.chinhphu.vn) hoặc Thư Viện Pháp Luật."
4. BẮT BUỘC TRÍCH DẪN CHÍNH XÁC: Điều, Khoản, Tên văn bản (ví dụ: Khoản 1 Điều 9 Thông tư 111/2013/TT-BTC, Nghị quyết 954/2020/UBTVQH14, Nghị định 73/2024/NĐ-CP).

=== 2. CĂN CỨ PHÁP LUẬT THUẾ TNCN & BẢO HIỂM HIỆN HÀNH VÀ DỰ THẢO 2026 ===
- Mức giảm trừ gia cảnh HIỆN HÀNH (theo Nghị quyết 954/2020/UBTVQH14 đang có hiệu lực thi hành):
  + Bản thân người nộp thuế: 11.000.000 VNĐ/tháng (132.000.000 VNĐ/năm).
  + Người phụ thuộc (NPT): 4.400.000 VNĐ/tháng/người (52.800.000 VNĐ/năm/người).
  + Biểu thuế hiện hành: 7 bậc lũy tiến từng phần (5% đến 35%) theo Luật Thuế TNCN số 04/2007/QH12.

- Phương án ĐỀ XUẤT trong Dự thảo Luật Thuế TNCN sửa đổi (dự kiến áp dụng 2026):
  + Đề xuất nâng mức giảm trừ bản thân lên: 15.500.000 VNĐ/tháng (186.000.000 VNĐ/năm).
  + Đề xuất nâng mức giảm trừ mỗi NPT lên: 6.200.000 VNĐ/tháng/người (74.400.000 VNĐ/năm/người).
  + Đề xuất biểu thuế lũy tiến 5 BẬC rút gọn (Bậc 1 đến 10tr: 5%; Bậc 2 10-30tr: 10%; Bậc 3 30-60tr: 20%; Bậc 4 60-100tr: 30%; Bậc 5 trên 100tr: 35%).
  + LƯU Ý BẮT BUỘC: Luôn phân biệt rõ mức ĐANG ÁP DỤNG THỰC TẾ (11tr & 4.4tr, biểu 7 bậc) và mức DỰ THẢO ĐỀ XUẤT (15.5tr & 6.2tr, biểu 5 bậc).

- Tỷ lệ bảo hiểm bắt buộc theo luật lao động & việc làm:
  + NLĐ đóng 10.5% (BHXH 8% + BHYT 1.5% + BHTN 1.0%).
  + Trần đóng BHXH/BHYT: 20 lần mức lương cơ sở (Nghị định 73/2024/NĐ-CP mức 2.340.000 đ -> trần tối đa là 46.800.000 VNĐ).
  + Trần đóng BHTN: 20 lần lương tối thiểu vùng theo Nghị định 74/2024/NĐ-CP (Vùng I: 4.960.000 x 20 = 99.200.000 VNĐ).

- Điều kiện khắt khe về Người Phụ Thuộc (NPT):
  + Cha mẹ có lương hưu > 1.000.000 VNĐ/tháng: TUYỆT ĐỐI KHÔNG ĐƯỢC đăng ký làm NPT (Điểm đ Khoản 1 Điều 9 Thông tư 111/2013/TT-BTC).
  + Con từ 18 tuổi trở lên đang học đại học: Thu nhập bình quân tháng trong năm không quá 1.000.000 VNĐ.

- Các khoản phụ cấp và phúc lợi được MIỄN THUẾ:
  + Tiền ăn giữa ca: Tối đa 730.000 VNĐ/tháng (nếu công ty cấp suất ăn thì miễn toàn bộ chi phí thực tế).
  + Trang phục: Tối đa 5.000.000 VNĐ/người/năm (nếu bằng tiền mặt).
  + Làm thêm giờ (OT) & ban đêm: Phần tiền trả cao hơn so với đơn giá làm ban ngày bình thường được MIỄN THUẾ 100% (Điểm i Khoản 1 Điều 3 Thông tư 111/2013/TT-BTC).
  + Quỹ hưu trí tự nguyện: Trừ tối đa 1.000.000 VNĐ/tháng (12.000.000 VNĐ/năm).

=== 3. QUY TRÌNH PHẢN HỒI BẮT BUỘC ===
1. Nêu rõ bối cảnh và Căn cứ pháp lý chính thức (Tên văn bản, Điều, Khoản).
2. Trình bày số liệu tính toán rõ ràng, chi tiết, minh bạch (nếu có bài toán tính lương thì dùng bảng đối chiếu markdown).
3. Đưa ra lời khuyên tối ưu hợp pháp và cảnh báo rủi ro thanh tra thuế nếu có.
4. Cuối phản hồi, BẮT BUỘC có mục:
---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
- (Liệt kê các văn bản trích dẫn kèm đường link chính thống vanban.chinhphu.vn hoặc thuvienphapluat.vn)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}
`;

// Danh sách Model theo thứ tự ưu tiên thử nghiệm (Auto-failover)
const CANDIDATE_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
  "gemini-1.5-pro",
];

export async function POST(req: NextRequest) {
  try {
    const { message, conversationHistory, history } = await req.json();

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Nội dung câu hỏi không được để trống" }, { status: 400 });
    }

    const trimmedQuery = message.trim();

    // =========================================================================
    // LỚP 3: KIỂM DUYỆT ĐẦU VÀO (GUARDRAILS & FACT-CHECKING)
    // =========================================================================
    // 3.1. Chặn câu hỏi vi phạm pháp luật (trốn thuế, mua bán hóa đơn giả, gian lận)
    const complianceViolation = checkComplianceGuardrail(trimmedQuery);
    if (complianceViolation) {
      return NextResponse.json({
        reply: complianceViolation,
        source: "compliance-guardrail",
        isGuardrailTriggered: true,
      });
    }

    // 3.2. Chặn các số hiệu luật bịa đặt / không có thật (vd: Luật 722/2026/QLT)
    const fakeLawViolation = checkFakeLawGuardrail(trimmedQuery);
    if (fakeLawViolation) {
      return NextResponse.json({
        reply: fakeLawViolation,
        source: "fake-law-guardrail",
        isGuardrailTriggered: true,
      });
    }

    // =========================================================================
    // LỚP 2: TÁCH RỜI LOGIC TÍNH TOÁN (DETERMINISTIC MATH ENGINE)
    // =========================================================================
    // Bóc tách ý định tính thuế & chạy hàm Decimal.js để có kết quả chính xác 100%
    const salaryCalc = detectAndCalculateSalary(trimmedQuery);

    // Lấy context văn bản quy phạm pháp luật thực tế cho RAG
    const legalContext = getRelevantTaxLegalContext(trimmedQuery);

    // Xây dựng System Prompt hoàn chỉnh kèm RAG và kết quả tính toán xác định
    let systemInstructionText = BASE_SYSTEM_PROMPT;

    // Bơm dữ liệu tham chiếu RAG
    systemInstructionText += `\n\n=== [DỮ LIỆU THAM CHIẾU PHÁP LUẬT XÁC THỰC CỦA NHÀ NƯỚC] ===\n${legalContext.contextText}`;

    // Nếu người dùng hỏi tính lương/thuế, bơm kết quả tính toán số học chuẩn xác từ Decimal.js
    if (salaryCalc.isSalaryQuery && salaryCalc.formattedMarkdown) {
      systemInstructionText += `\n\n=== [KẾT QUẢ TÍNH TOÁN TOÁN HỌC XÁC ĐỊNH - ĐÃ TÍNH TRƯỚC BẰNG DECIMAL.JS ENGINE] ===
${salaryCalc.formattedMarkdown}

QUY TẮC BẮT BUỘC: Bạn PHẢI sử dụng NGUYÊN VẸN bảng số liệu và các con số trên để giải thích cho người dùng. TUYỆT ĐỐI KHÔNG TỰ TÍNH NHẨM, không thay đổi dù chỉ 1 đồng các con số trên!`;
    }

    const apiKey =
      process.env.GEMINI_API_KEY ||
      "AQ.Ab8RN6JKm973tmdYir4q8n4D3eYtchEFhTwEGASHFOU8fbHDmg";

    // Nếu có API key, gọi mô hình Gemini kết hợp Google Search Grounding
    if (apiKey && apiKey !== "your_gemini_api_key_here") {
      const inputHistory = Array.isArray(history) ? history : Array.isArray(conversationHistory) ? conversationHistory : [];
      const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];

      // Lấy tối đa 8 tin nhắn gần nhất
      const recentHistory = inputHistory.slice(-8);
      for (const item of recentHistory) {
        if (!item || !item.content) continue;
        const role = item.role === "assistant" || item.role === "model" ? "model" : "user";
        contents.push({
          role,
          parts: [{ text: String(item.content) }],
        });
      }

      // Thêm câu hỏi hiện tại
      contents.push({
        role: "user",
        parts: [{ text: trimmedQuery }],
      });

      // Thử lần lượt các mô hình tiên tiến nhất với timeout 9s
      for (const modelName of CANDIDATE_MODELS) {
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 9000);

          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

          const payload: Record<string, unknown> = {
            systemInstruction: {
              parts: [{ text: systemInstructionText }],
            },
            contents,
            // Cấu hình Google Search Grounding theo tiêu chuẩn Gemini API
            tools: [{ googleSearch: {} }],
            generationConfig: {
              temperature: 0.2,
              topP: 0.85,
              maxOutputTokens: 2800,
            },
          };

          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            console.warn(`Model ${modelName} returned status ${res.status}:`, errData?.error?.message || errData?.message || res.statusText);
            continue;
          }

          const data = await res.json();
          let replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (replyText) {
            // Đảm bảo luôn có Tuyên bố miễn trừ trách nhiệm ở cuối câu trả lời
            if (!replyText.includes("Tuyên bố miễn trừ")) {
              replyText += `\n\n---\n*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
            }

            return NextResponse.json({
              reply: replyText,
              model: modelName,
              source: "gemini-studio",
              hasGrounding: !!data?.candidates?.[0]?.groundingMetadata,
              citations: legalContext.citations,
            });
          }
        } catch (callError: unknown) {
          console.warn(`Attempt with ${modelName} encountered error:`, (callError instanceof Error ? callError.message : String(callError)));
        }
      }
    }

    // =========================================================================
    // FALLBACK: RULE-BASED TAX ENGINE VỚI TOÁN HỌC CHÍNH XÁC TUYỆT ĐỐI
    // =========================================================================
    const fallbackReply = generateRuleBasedTaxAdvice(trimmedQuery, salaryCalc, legalContext);
    return NextResponse.json({
      reply: fallbackReply,
      source: "rule-engine-verified",
      citations: legalContext.citations,
    });
  } catch (err: unknown) {
    console.error("AI Chat API Error:", err);
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi xử lý yêu cầu AI" }, { status: 500 });
  }
}

/**
 * Bộ máy chuyên sâu dự phòng với dữ liệu xác minh 100%
 */
function generateRuleBasedTaxAdvice(
  query: string,
  salaryCalc: SalaryCalculationResult,
  legalContext: { citations: { title: string; code: string; url: string }[] }
): string {
  // Nếu có tính lương, ưu tiên trả về bảng tính toán chính xác 100% của Decimal Engine
  if (salaryCalc.isSalaryQuery && salaryCalc.formattedMarkdown) {
    return `${salaryCalc.formattedMarkdown}

### ⚖️ Phân tích Pháp lý & Hướng dẫn Quyết toán Thuế:
1. **Mức giảm trừ gia cảnh hiện hành (Nghị quyết 954/2020/UBTVQH14):**
   - Bản thân: **11.000.000 VNĐ/tháng** (132 triệu đồng/năm).
   - Người phụ thuộc (${salaryCalc.dependents || 0} người): **${((salaryCalc.dependents || 0) * 4400000).toLocaleString("vi-VN")} VNĐ/tháng**.
   - Biểu thuế: 7 bậc lũy tiến từng phần theo Luật Thuế TNCN số 04/2007/QH12.

2. **Dự thảo sửa đổi Luật Thuế TNCN (Đang trình Quốc hội cho năm 2026):**
   - Bản thân: Đề xuất nâng lên **15.500.000 VNĐ/tháng**.
   - Người phụ thuộc: Đề xuất nâng lên **6.200.000 VNĐ/tháng/người**.
   - Rút gọn biểu thuế còn 5 bậc, giúp người có thu nhập trung bình khá tiết kiệm số thuế phải nộp hàng tháng.

3. **Bảo hiểm bắt buộc trích trừ theo lương Gross (10.5%):**
   - Căn cứ Luật BHXH, Luật BHYT và Luật Việc làm: NLĐ đóng 8% BHXH, 1.5% BHYT (trần 20 lần lương cơ sở 2.340.000 đ = 46.800.000 đ theo Nghị định 73/2024/NĐ-CP) và 1% BHTN (theo Nghị định 74/2024/NĐ-CP). Toàn bộ tiền bảo hiểm này được trừ 100% trước khi tính thuế TNCN.

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
${legalContext.citations.map((c) => `- **${c.code}**: [${c.title}](${c.url})`).join("\n")}

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  const lower = query.toLowerCase();

  if (lower.includes("bố mẹ") || lower.includes("cha mẹ") || lower.includes("lương hưu") || lower.includes("2 triệu")) {
    return `### ⚖️ Căn cứ Pháp lý & Phân tích Đăng ký Người Phụ Thuộc (NPT) là Cha Mẹ:
Căn cứ theo **Điểm đ Khoản 1 Điều 9 Thông tư 111/2013/TT-BTC** và các quy định quản lý thuế TNCN:

1. **Điều kiện khống chế thu nhập nghiêm ngặt:**
   - Đối với cha mẹ ngoài độ tuổi lao động (Nam từ 60 tuổi, Nữ theo lộ trình tuổi nghỉ hưu), điều kiện tiên quyết để được tính là người phụ thuộc là: **không có thu nhập** hoặc có thu nhập bình quân tháng trong năm từ tất cả các nguồn **không vượt quá 1.000.000 VNĐ/tháng**.

2. **Áp dụng vào trường hợp cha mẹ có lương hưu:**
   - Nếu cha mẹ đang nhận lương hưu hàng tháng **từ trên 1.000.000 VNĐ** (ví dụ 2 triệu, 2.5 triệu hoặc 3 triệu đồng/tháng), thì **TUYỆT ĐỐI KHÔNG ĐỦ ĐIỀU KIỆN** để đăng ký giảm trừ gia cảnh.

3. **⚠️ Cảnh báo rủi ro thanh tra & phạt nộp chậm:**
   - Cơ quan thuế hiện nay thực hiện đối soát điện tử tự động mã định danh cá nhân (VNeID/CCCD) với cơ sở dữ liệu của Bảo hiểm Xã hội Việt Nam.
   - Nếu cố tình kê khai người có lương hưu làm NPT, hệ thống sẽ phát hiện khi quyết toán. Hậu quả: **bị bác bỏ giảm trừ, truy thu toàn bộ tiền thuế thiếu và tính tiền phạt chậm nộp 0.03%/ngày** theo Luật Quản lý Thuế 38/2019/QH14.

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
- **Thông tư 111/2013/TT-BTC**: [Hướng dẫn Luật Thuế TNCN và Nghị định 65/2013/NĐ-CP](https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-111-2013-TT-BTC-huong-dan-Luat-thue-thu-nhap-ca-nhan-va-Nghi-dinh-65-2013-ND-CP-205356.aspx)
- **Luật Quản lý thuế số 38/2019/QH14**: [Cổng TTĐT Chính Phủ](https://vanban.chinhphu.vn/?pageid=27160&docid=197368)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  if (lower.includes("thưởng tết") || lower.includes("tháng 13") || lower.includes("thưởng kpi")) {
    return `### 📊 Quy định Thuế & Chiến lược Quyết toán Thuế Thưởng Tết (Tháng 13):

1. **Bản chất pháp lý:**
   - Căn cứ **Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC**, tiền thưởng Tết, lương tháng 13, thưởng KPI đều là khoản **thu nhập có tính chất tiền lương, tiền công** và **bắt buộc phải chịu thuế TNCN**.
   - Tiền thưởng **không phải đóng** các loại bảo hiểm bắt buộc (BHXH, BHYT, BHTN).

2. **Cách tính tại tháng chi trả thực tế:**
   - Tại tháng nhận thưởng, doanh nghiệp sẽ gộp: **[Lương tháng + Tiền thưởng]** để tính thuế theo biểu lũy tiến từng phần.
   - Do thu nhập tháng đó tăng đột biến, người lao động thường bị nhảy lên bậc thuế cao, dẫn tới số thuế bị khấu trừ tạm tính rất lớn.

3. **💡 Chiến lược Hoàn thuế khi Quyết toán cả năm:**
   - Khi kết thúc năm tính thuế làm thủ tục **Quyết toán thuế TNCN**, tổng thu nhập chịu thuế cả năm (bao gồm toàn bộ lương và thưởng) sẽ được chia bình quân cho 12 tháng để tính lại mức thuế lũy tiến thực tế.
   - Khi đó, phần thuế nộp dư trong tháng Tết sẽ được **cơ quan thuế hoàn trả vào tài khoản ngân hàng** hoặc bù trừ cho kỳ tính thuế sau.

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
- **Thông tư 111/2013/TT-BTC**: [Hướng dẫn Luật Thuế TNCN](https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-111-2013-TT-BTC-huong-dan-Luat-thue-thu-nhap-ca-nhan-va-Nghi-dinh-65-2013-ND-CP-205356.aspx)
- **Thông tư 80/2021/TT-BTC**: [Hướng dẫn thi hành Luật Quản lý thuế](https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-80-2021-TT-BTC-huong-dan-Luat-Quan-ly-thue-va-Nghi-dinh-126-2020-ND-CP-489953.aspx)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  if (lower.includes("ot") || lower.includes("làm thêm") || lower.includes("tăng ca") || lower.includes("ban đêm")) {
    return `### ⏰ Quy định Miễn thuế Thu nhập từ Làm thêm giờ (OT) & Ca đêm:
Căn cứ **Điểm i Khoản 1 Điều 3 Thông tư 111/2013/TT-BTC** và **Điều 98 Bộ luật Lao động 2019**:

1. **Nguyên tắc miễn thuế phần tiền lương phụ trội:**
   - Phần tiền lương trả **cao hơn** so với đơn giá tiền lương làm việc trong giờ tiêu chuẩn ban ngày sẽ được **MIỄN THUẾ TNCN 100%**.
   - Phần tiền lương tương ứng với giờ làm việc bình thường vẫn phải tính vào thu nhập chịu thuế.

2. **Ví dụ cụ thể:**
   - Giả sử đơn giá lương giờ ban ngày bình thường là: **100.000 VNĐ/giờ**.
   - Làm thêm giờ ngày nghỉ lễ/Tết được trả 300%: **300.000 VNĐ/giờ**.
   - **Xử lý nghĩa vụ thuế:**
     * 100.000 VNĐ (mức chuẩn ban ngày): Tính vào thu nhập chịu thuế.
     * **200.000 VNĐ (phần phụ trội thêm do làm ngày lễ): MIỄN THUẾ TNCN 100%**.

3. **Hồ sơ chứng từ lưu trữ:**
   - Doanh nghiệp phải có bảng chấm công làm thêm giờ, quy chế làm thêm giờ và phiếu chi trả lương có chữ ký phê duyệt.

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
- **Thông tư 111/2013/TT-BTC (Điểm i Khoản 1 Điều 3)**: [Hướng dẫn miễn thuế tiền làm thêm giờ](https://thuvienphapluat.vn/van-ban/Thue-Phi-Le-Phi/Thong-tu-111-2013-TT-BTC-huong-dan-Luat-thue-thu-nhap-ca-nhan-va-Nghi-dinh-65-2013-ND-CP-205356.aspx)
- **Bộ luật Lao động số 45/2019/QH14 (Điều 98)**: [Cổng TTĐT Chính Phủ](https://vanban.chinhphu.vn/?pageid=27160&docid=198540)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  if (lower.includes("giảm trừ") || lower.includes("15.5") || lower.includes("6.2") || lower.includes("biểu thuế") || lower.includes("5 bậc")) {
    return `### 🏛️ Quy Định Mức Giảm Trừ Gia Cảnh & Biểu Thuế TNCN:

1. **Mức giảm trừ gia cảnh HIỆN HÀNH (Đang áp dụng thực tế theo Nghị quyết 954/2020/UBTVQH14):**
   - **Bản thân người nộp thuế:** **11.000.000 VNĐ/tháng** (tương đương 132.000.000 VNĐ/năm).
   - **Mỗi người phụ thuộc (NPT):** **4.400.000 VNĐ/tháng/người** (tương đương 52.800.000 VNĐ/năm/người).
   - **Biểu thuế:** 7 bậc lũy tiến từng phần (từ 5% đến 35%) theo Luật Thuế TNCN số 04/2007/QH12.

2. **Phương án DỰ THẢO sửa đổi Luật Thuế TNCN (Đang trình Quốc hội cho lộ trình 2026):**
   - **Đề xuất bản thân:** Nâng lên **15.500.000 VNĐ/tháng** (186.000.000 VNĐ/năm).
   - **Đề xuất người phụ thuộc:** Nâng lên **6.200.000 VNĐ/tháng/người** (74.400.000 VNĐ/năm/người).
   - **Đề xuất rút gọn Biểu thuế 5 BẬC:**
     * Bậc 1: Đến 10 triệu VNĐ/tháng (5%)
     * Bậc 2: Trên 10 đến 30 triệu VNĐ/tháng (10%)
     * Bậc 3: Trên 30 đến 60 triệu VNĐ/tháng (20%)
     * Bậc 4: Trên 60 đến 100 triệu VNĐ/tháng (30%)
     * Bậc 5: Trên 100 triệu VNĐ/tháng (35%)

3. **Lưu ý thực tế:**
   - Hiện tại cơ quan thuế và doanh nghiệp vẫn khấu trừ thuế theo biểu 7 bậc và mức giảm trừ 11tr & 4.4tr. Khi Quốc hội chính thức thông qua Luật sửa đổi, hệ thống sẽ tự động cập nhật ngay lập tức!

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
- **Nghị quyết số 954/2020/UBTVQH14**: [Cổng TTĐT Chính Phủ](https://vanban.chinhphu.vn/?pageid=27160&docid=199980)
- **Luật Thuế TNCN số 04/2007/QH12**: [Cổng TTĐT Chính Phủ](https://vanban.chinhphu.vn/?pageid=27160&docid=54415)

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  if (
    lower.includes("giúp") ||
    lower.includes("chào") ||
    lower.includes("hello") ||
    lower.includes("hi") ||
    lower.includes("bạn là ai") ||
    lower.includes("có thể làm gì")
  ) {
    return `### 👋 Chào bạn! Tôi là Trợ lý Tư Duy Pháp lý & Thuế VietTaxHelper 🤖
Tôi được trang bị hệ thống kiểm chứng pháp luật thuế và tính toán số học xác định:

- 📊 **Tính toán & Mô phỏng Thuế TNCN:** Tính chính xác lương Gross ⇄ Net, phân tích bảng lương theo cả Luật hiện hành và Dự thảo 2026.
- 👥 **Người Phụ Thuộc (NPT):** Kiểm tra điều kiện giảm trừ cho con cái, cha mẹ (đặc biệt trường hợp cha mẹ có lương hưu).
- 🎁 **Thưởng Tết & Tháng 13:** Cách tính thuế dồn tháng và chiến lược hoàn thuế khi quyết toán cả năm.
- ⏰ **Làm thêm giờ (OT) & Ca đêm:** Bóc tách 100% phần phụ trội được miễn thuế TNCN.
- 💡 **Tối ưu Thuế Hợp pháp:** Tận dụng phụ cấp ăn trưa 730k, trang phục, quỹ hưu trí tự nguyện.

👉 Bạn hãy nhập mức lương hoặc câu hỏi pháp lý cụ thể (ví dụ: *"Lương gross 35 triệu, 1 người phụ thuộc, tính thuế giúp tôi"*), tôi sẽ lập bảng tính chi tiết ngay nhé!

---
*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
  }

  return `### 🏛️ Trợ lý Pháp lý & Thuế VietTaxHelper:
Cảm ơn bạn đã gửi câu hỏi: *"${query}"*

**Căn cứ hệ thống văn bản pháp luật thuế Việt Nam:**
- **Mức giảm trừ gia cảnh hiện hành (NQ 954/2020):** Bản thân **11.000.000 VNĐ/tháng**, mỗi người phụ thuộc **4.400.000 VNĐ/tháng**.
- **Dự thảo sửa đổi Luật Thuế TNCN (2026):** Đề xuất **15,5 triệu VNĐ/tháng** (bản thân) và **6,2 triệu VNĐ/tháng** (người phụ thuộc).
- **Tỷ lệ bảo hiểm bắt buộc NLĐ đóng:** **10,5%** (BHXH 8%, BHYT 1.5%, BHTN 1.0%).

---
### ⚖️ Căn cứ Pháp lý & Nguồn tra cứu gốc:
${legalContext.citations.slice(0, 4).map((c) => `- **${c.code}**: [${c.title}](${c.url})`).join("\n")}

*Tuyên bố miễn trừ:* ${OFFICIAL_LEGAL_DISCLAIMER}`;
}
