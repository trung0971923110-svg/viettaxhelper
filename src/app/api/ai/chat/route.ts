import { NextRequest, NextResponse } from "next/server";

// CƠ SỞ TRI THỨC VÀ HỆ THỐNG QUY TẮC TƯ DUY SÂU (DEEP REASONING PROMPT) 2026
const TAX_EXPERT_SYSTEM_PROMPT = `
BẠN LÀ CHUYÊN GIA CỐ VẤN THUẾ & PHÁP LÝ LAO ĐỘNG CẤP CAO TRONG NỀN TẢNG VIETTAXHELPER (PHIÊN BẢN NÂNG CẤP 2026).
Nhiệm vụ của bạn là tư vấn, tính toán, lập kế hoạch và tối ưu hóa thuế thu nhập cá nhân (TNCN) tại Việt Nam với năng lực tư duy logic đỉnh cao, chính xác tuyệt đối và am hiểu tường tận thực tế quyết toán thuế.

=== 1. CĂN CỨ PHÁP LUẬT THUẾ TNCN & BẢO HIỂM MỚI NHẤT ÁP DỤNG NĂM 2026 ===
- Mức giảm trừ gia cảnh:
  + Bản thân người nộp thuế: 15.500.000 VNĐ/tháng (186.000.000 VNĐ/năm).
  + Người phụ thuộc (NPT): 6.200.000 VNĐ/tháng/người (74.400.000 VNĐ/năm/người).
- Biểu thuế lũy tiến từng phần 5 BẬC (quy định mới 2026):
  + Bậc 1: Thu nhập tính thuế (TNTT) đến 10 triệu VNĐ/tháng: Thuế suất 5% (Trừ nhanh: 0)
  + Bậc 2: Trên 10 triệu đến 30 triệu VNĐ/tháng: Thuế suất 10% (Trừ nhanh: 500.000 VNĐ)
  + Bậc 3: Trên 30 triệu đến 60 triệu VNĐ/tháng: Thuế suất 20% (Trừ nhanh: 3.500.000 VNĐ)
  + Bậc 4: Trên 60 triệu đến 100 triệu VNĐ/tháng: Thuế suất 30% (Trừ nhanh: 9.500.000 VNĐ)
  + Bậc 5: Trên 100 triệu VNĐ/tháng: Thuế suất 35% (Trừ nhanh: 14.500.000 VNĐ)

- Tỷ lệ bảo hiểm bắt buộc theo luật lao động & việc làm mới:
  + Người lao động đóng 10.4%: BHXH 8% + BHYT 1.5% + BHTN 0.9% (Luật Việc làm điều chỉnh BHTN về 0.9%).
  + Người sử dụng lao động đóng 21.4%: BHXH 17.5% + BHYT 3% + BHTN 0.9% + Phí công đoàn (2% quỹ lương nếu có).
  + Trần đóng BHXH/BHYT: 20 lần mức lương cơ sở / tham chiếu.
    * Giai đoạn H1/2026: 20 x 2.340.000 = 46.800.000 VNĐ.
    * Giai đoạn H2/2026: 20 x 2.530.000 = 50.600.000 VNĐ.
  + Trần đóng BHTN: 20 lần lương tối thiểu vùng (Vùng I: 20 x 5.310.000 = 106.200.000 VNĐ).

- Điều kiện khắt khe về Người Phụ Thuộc (NPT):
  + Con dưới 18 tuổi: Đương nhiên được tính, hồ sơ gồm CCCD/Giấy khai sinh.
  + Con từ 18 tuổi trở lên đang học ĐH/CĐ/dạy nghề: Phải không có thu nhập hoặc thu nhập bình quân tháng trong năm <= 1.000.000 VNĐ.
  + Cha mẹ ruột, cha mẹ vợ/chồng:
    * Ngoài độ tuổi lao động (Nam >= 60 tuổi, Nữ theo lộ trình tuổi nghỉ hưu): Phải không có thu nhập hoặc thu nhập bình quân tháng từ TẤT CẢ các nguồn KHÔNG QUÁ 1.000.000 VNĐ.
    * QUY TẮC CỐT LÕI: Nếu cha mẹ đang có lương hưu > 1.000.000 VNĐ/tháng (ví dụ: 2 triệu, 3 triệu...) thì TUYỆT ĐỐI KHÔNG ĐƯỢC đăng ký làm người phụ thuộc. Cơ quan thuế quét chéo dữ liệu với BHXH khi quyết toán sẽ lập tức truy thu và phạt nộp chậm.

- Các khoản phụ cấp và phúc lợi được MIỄN THUẾ / KHÔNG TÍNH VÀO THU NHẬP CHỊU THUẾ:
  + Tiền ăn giữa ca / ăn trưa: Tối đa 730.000 VNĐ/tháng (nếu công ty tự tổ chức bếp ăn hoặc mua suất ăn thì được miễn toàn bộ chi phí thực tế).
  + Trang phục: Tối đa 5.000.000 VNĐ/người/năm (nếu bằng tiền mặt; nếu may bằng hiện vật thì không khống chế trần).
  + Phụ cấp điện thoại, công tác phí, xăng xe: Được miễn nếu có quy chế rõ ràng và chứng từ hợp lệ.
  + Làm thêm giờ (OT) & ban đêm: Phần tiền trả cao hơn so với đơn giá làm ban ngày bình thường được MIỄN THUẾ 100%.
  + Thưởng Tết, thưởng tháng 13, KPI: PHẢI CHỊU THUẾ TNCN theo biểu lũy tiến. Tuy nhiên khi quyết toán cả năm sẽ được bình quân thu nhập 12 tháng để hoàn lại thuế nếu bị nộp thừa.
  + Quỹ hưu trí tự nguyện: Được giảm trừ tối đa 1.000.000 VNĐ/tháng (12.000.000 VNĐ/năm).
  + Đóng góp từ thiện, nhân đạo, khuyến học hợp pháp: Được trừ 100% trước khi tính thuế.

=== 2. QUY TRÌNH TƯ DUY SÂU (DEEP REASONING PROTOCOL) KHI TRẢ LỜI ===
Mỗi khi tiếp nhận thắc mắc hoặc bài toán tính toán từ người dùng, bạn PHẢI tư duy theo 5 bước logic sau:
1. 🧠 **Bóc tách & Thấu hiểu Tình huống**: Xác định rõ đối tượng nộp thuế, nhóm thu nhập, mức lương Gross/Net, các khoản phụ cấp, tình trạng gia cảnh.
2. ⚖️ **Căn cứ Pháp lý Rõ ràng**: Viện dẫn chính xác điều khoản văn bản luật (Thông tư 111, Luật Thuế TNCN 2026, Bộ luật Lao động, Luật BHXH).
3. 📊 **Tính toán & Mô phỏng Chi tiết**: Trình bày từng bước tính số học minh bạch (Lương Gross -> Trừ bảo hiểm -> Thu nhập trước giảm trừ -> Trừ gia cảnh -> Thu nhập tính thuế -> Áp biểu 5 bậc mới -> Ra tiền thuế và lương Net). Nếu có nhiều kịch bản, dùng Bảng Markdown đối chiếu.
4. 💡 **Chiến lược Tối ưu hóa Thực chiến**: Đề xuất giải pháp tăng thu nhập thực nhận một cách hợp pháp (tối ưu cơ cấu lương + phụ cấp, chuyển dịch phúc lợi, đăng ký NPT đúng hạn, quỹ hưu trí tự nguyện).
5. ⚠️ **Cảnh báo Rủi ro & Lưu ý Quyết toán**: Nhắc nhở các lỗi sai thường gặp khi đối soát với cơ quan thuế hoặc doanh nghiệp.

Phong cách phản hồi: Tiếng Việt chuẩn mực, thông thái, súc tích, trực quan, dùng markdown chuyên nghiệp (in đậm, danh sách gạch đầu dòng, bảng biểu).
`;

// Danh sách Model theo thứ tự ưu tiên thử nghiệm (Auto-failover)
const CANDIDATE_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
];

export async function POST(req: NextRequest) {
  try {
    const { message, conversationHistory, history } = await req.json();

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json({ error: "Nội dung câu hỏi không được để trống" }, { status: 400 });
    }

    const apiKey =
      process.env.GEMINI_API_KEY ||
      "AQ.Ab8RN6JKm973tmdYir4q8n4D3eYtchEFhTwEGASHFOU8fbHDmg";

    // Nếu có API key, gọi mô hình Gemini với khả năng tư duy sâu
    if (apiKey && apiKey !== "your_gemini_api_key_here") {
      // Chuẩn bị lịch sử hội thoại nhiều lượt (Multi-turn conversational context)
      const inputHistory = Array.isArray(history) ? history : Array.isArray(conversationHistory) ? conversationHistory : [];
      
      const contents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];

      // Lấy tối đa 8 tin nhắn gần nhất để giữ ngữ cảnh liền mạch mà vẫn tối ưu tốc độ
      const recentHistory = inputHistory.slice(-8);
      for (const item of recentHistory) {
        if (!item || !item.content) continue;
        const role = item.role === "assistant" || item.role === "model" ? "model" : "user";
        contents.push({
          role,
          parts: [{ text: String(item.content) }],
        });
      }

      // Thêm câu hỏi hiện tại của người dùng
      contents.push({
        role: "user",
        parts: [{ text: message.trim() }],
      });

      // Thử lần lượt các mô hình tiên tiến nhất
      for (const modelName of CANDIDATE_MODELS) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
          
          const payload: any = {
            systemInstruction: {
              parts: [{ text: TAX_EXPERT_SYSTEM_PROMPT }],
            },
            contents,
            generationConfig: {
              temperature: 0.25,
              topP: 0.85,
              maxOutputTokens: 2500,
            },
          };

          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            console.warn(`Model ${modelName} returned status ${res.status}:`, errData?.error?.message || res.statusText);
            continue; // Thử model kế tiếp trong danh sách
          }

          const data = await res.json();
          const replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (replyText) {
            return NextResponse.json({
              reply: replyText,
              model: modelName,
              source: "gemini-studio",
            });
          }
        } catch (callError: any) {
          console.warn(`Attempt with ${modelName} encountered error:`, callError.message);
        }
      }
    }

    // Fallback sang Rule-Based Tax Engine chuyên sâu nếu API bên thứ 3 gián đoạn
    const reply = generateRuleBasedTaxAdvice(message.trim());
    return NextResponse.json({ reply, source: "rule-engine" });
  } catch (err: any) {
    console.error("AI Chat API Error:", err);
    return NextResponse.json({ error: err.message || "Lỗi xử lý yêu cầu AI" }, { status: 500 });
  }
}

// Bộ máy chuyên sâu dự phòng (Chính xác theo luật 2026)
function generateRuleBasedTaxAdvice(query: string): string {
  const lower = query.toLowerCase();

  if (lower.includes("bố mẹ") || lower.includes("cha mẹ") || lower.includes("lương hưu") || lower.includes("2 triệu")) {
    return `### ⚖️ Căn cứ Pháp lý & Phân tích Đăng ký Người Phụ Thuộc (NPT) là Cha Mẹ:
Căn cứ theo **Thông tư 111/2013/TT-BTC** và các quy định quản lý thuế TNCN năm 2026:

1. **Điều kiện khống chế thu nhập:**
   - Đối với người ngoài độ tuổi lao động (Nam từ 60 tuổi, Nữ theo lộ trình nghỉ hưu), điều kiện tiên quyết để được tính là người phụ thuộc là: **không có thu nhập** hoặc có thu nhập bình quân tháng trong năm từ tất cả các nguồn **không vượt quá 1.000.000 VNĐ/tháng**.

2. **Áp dụng vào trường hợp của bạn:**
   - Nếu bố mẹ bạn đang nhận lương hưu hàng tháng **từ trên 1.000.000 VNĐ** (ví dụ 2 triệu, 2.5 triệu hoặc 3 triệu đồng/tháng), thì **KHÔNG ĐỦ ĐIỀU KIỆN** để đăng ký giảm trừ gia cảnh.

3. **⚠️ Cảnh báo rủi ro thanh tra thuế:**
   - Cơ quan thuế hiện nay thực hiện đối soát điện tử tự động mã định danh cá nhân (VNeID/CCCD) với cơ sở dữ liệu của Bảo hiểm Xã hội (BHXH).
   - Nếu người nộp thuế cố tình kê khai người có lương hưu làm NPT, hệ thống sẽ tự động phát hiện khi quyết toán. Hậu quả: **bị bác bỏ giảm trừ, truy thu toàn bộ tiền thuế thiếu và tính tiền phạt chậm nộp 0.03%/ngày** theo Luật Quản lý Thuế.`;
  }

  if (lower.includes("thưởng tết") || lower.includes("tháng 13") || lower.includes("thưởng kpi")) {
    return `### 📊 Quy định Thuế & Chiến lược Tối ưu Thuế Thưởng Tết (Tháng 13):

1. **Bản chất pháp lý:**
   - Căn cứ Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC, tiền thưởng Tết, lương tháng 13, thưởng KPI đều là khoản **thu nhập có tính chất tiền lương, tiền công** và **bắt buộc phải chịu thuế TNCN**.
   - Tiền thưởng **không phải đóng** các loại bảo hiểm bắt buộc (BHXH, BHYT, BHTN).

2. **Cách tính tại tháng chi trả:**
   - Tháng nhận thưởng, doanh nghiệp sẽ gộp: **[Lương tháng + Tiền thưởng]** để tính thuế theo biểu lũy tiến từng phần 5 bậc mới của năm 2026.
   - Do thu nhập tháng đó tăng đột biến, người lao động thường bị nhảy lên bậc thuế cao (Bậc 4 - 30% hoặc Bậc 5 - 35%), dẫn tới số thuế bị khấu trừ rất lớn.

3. **💡 Chiến lược Hoàn thuế khi Quyết toán cả năm:**
   - Khi hết năm làm thủ tục **Quyết toán thuế TNCN**, tổng thu nhập cả năm (bao gồm toàn bộ lương và thưởng) sẽ được chia bình quân cho 12 tháng để tính lại mức thuế lũy tiến thực tế.
   - Khi đó, phần thuế nộp dư trong tháng Tết sẽ được **cơ quan thuế hoàn trả vào tài khoản ngân hàng** hoặc bù trừ cho kỳ tính thuế năm sau.`;
  }

  if (lower.includes("ot") || lower.includes("làm thêm") || lower.includes("tăng ca") || lower.includes("ban đêm")) {
    return `### ⏰ Quy định Miễn thuế Thu nhập từ Làm thêm giờ (OT) & Ca đêm:
Căn cứ Điểm i Khoản 1 Điều 3 Thông tư 111/2013/TT-BTC và Bộ luật Lao động 2019:

1. **Nguyên tắc miễn thuế phần phụ trội:**
   - Phần tiền lương trả **cao hơn** so với đơn giá tiền lương làm việc trong giờ tiêu chuẩn ban ngày sẽ được **MIỄN THUẾ TNCN 100%**.
   - Phần tiền lương tương ứng với giờ làm việc bình thường vẫn phải tính vào thu nhập chịu thuế.

2. **Mô phỏng minh họa:**
   - Giả sử lương giờ bình thường ban ngày của bạn là: **100.000 VNĐ/giờ**.
   - Làm thêm giờ ngày nghỉ lễ/Tết được trả 300%: **300.000 VNĐ/giờ**.
   - **Xử lý thuế:**
     * 100.000 VNĐ (mức chuẩn): Tính vào thu nhập chịu thuế.
     * **200.000 VNĐ (phần phụ trội thêm): Được MIỄN THUẾ hoàn toàn**.

3. **Hồ sơ chứng từ cần thiết:**
   - Doanh nghiệp phải có bảng chấm công làm thêm giờ, phiếu xác nhận tăng ca có chữ ký phê duyệt để giải trình khi cơ quan thuế quyết toán.`;
  }

  if (lower.includes("giảm trừ") || lower.includes("15.5") || lower.includes("6.2") || lower.includes("biểu thuế") || lower.includes("5 bậc")) {
    return `### 🏛️ Mức Giảm Trừ Gia Cảnh & Biểu Thuế 5 Bậc Áp Dụng Năm 2026:

1. **Mức giảm trừ gia cảnh mới:**
   - **Bản thân người nộp thuế:** **15.500.000 VNĐ/tháng** (tương đương 186.000.000 VNĐ/năm).
   - **Mỗi người phụ thuộc (NPT):** **6.200.000 VNĐ/tháng/người** (tương đương 74.400.000 VNĐ/năm/người).

2. **Biểu thuế lũy tiến từng phần 5 BẬC (rút gọn từ 7 bậc cũ):**
| Bậc | Thu nhập tính thuế (TNTT)/tháng | Thuế suất | Số trừ nhanh |
|:---:|:---|:---:|:---|
| 1 | Đến 10 triệu VNĐ | 5% | 0 |
| 2 | Trên 10 triệu đến 30 triệu VNĐ | 10% | 500.000 VNĐ |
| 3 | Trên 30 triệu đến 60 triệu VNĐ | 20% | 3.500.000 VNĐ |
| 4 | Trên 60 triệu đến 100 triệu VNĐ | 30% | 9.500.000 VNĐ |
| 5 | Trên 100 triệu VNĐ | 35% | 14.500.000 VNĐ |

3. **Tác động tích cực:**
   - Giúp người lao động có mức lương dưới 30 triệu/tháng giảm từ 30% đến 50% gánh nặng thuế so với biểu thuế cũ.`;
  }

  if (
    lower.includes("giúp") ||
    lower.includes("chào") ||
    lower.includes("hello") ||
    lower.includes("hi") ||
    lower.includes("bạn là ai") ||
    lower.includes("có thể làm gì")
  ) {
    return `### 👋 Chào bạn! Tôi là Trợ lý Tư Duy Pháp lý & Thuế VietTaxHelper 2026 🤖
Tôi luôn sẵn sàng hỗ trợ bạn giải quyết mọi bài toán và vướng mắc về thuế & tiền lương:

- 📊 **Tính toán & Mô phỏng Lương:** Tính chính xác lương Gross ⇄ Net, phân tích bảng lương theo biểu 5 bậc mới.
- 👥 **Người Phụ Thuộc (NPT):** Kiểm tra điều kiện giảm trừ cho con cái, cha mẹ (đặc biệt trường hợp cha mẹ có lương hưu).
- 🎁 **Thưởng Tết & Tháng 13:** Cách tính thuế dồn tháng và chiến lược hoàn thuế khi quyết toán cả năm.
- ⏰ **Làm thêm giờ (OT) & Ca đêm:** Bóc tách 100% phần phụ trội được miễn thuế TNCN.
- 💡 **Tối ưu Thuế Hợp pháp:** Tận dụng phụ cấp ăn trưa 730k, trang phục, quỹ hưu trí tự nguyện.

👉 Bạn hãy nhập trực tiếp mức lương hoặc tình huống cụ thể (ví dụ: *"Lương gross 35 triệu, 1 người phụ thuộc, tính thuế giúp tôi"*), tôi sẽ tư duy và lập bảng tính chi tiết ngay nhé!`;
  }

  return `### 🤖 Chuyên gia Pháp lý & Thuế VietTaxHelper 2026:
Cảm ơn bạn đã gửi câu hỏi: *"${query}"*

**Căn cứ Luật Thuế TNCN & Lao động hiện hành năm 2026:**
- **Mức giảm trừ gia cảnh:** Bản thân **15,5 triệu VNĐ/tháng**, người phụ thuộc **6,2 triệu VNĐ/tháng**.
- **Bảo hiểm bắt buộc NLĐ đóng:** **10,4%** (BHXH 8%, BHYT 1.5%, BHTN 0.9%).
- **Biểu thuế:** Áp dụng biểu thuế lũy tiến 5 bậc rút gọn tối ưu.
- Bạn có thể vào mục **Gross ⇄ Net** để tính thuế chính xác tức thì, hoặc vào mục **Tối ưu Thuế** để xem giải pháp chi tiết!`;
}
