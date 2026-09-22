import { NextRequest, NextResponse } from "next/server";

// Cơ sở tri thức pháp luật thuế Việt Nam 2026 (RAG Context nạp sẵn)
const TAX_KNOWLEDGE_BASE = `
BẠN LÀ CHUYÊN GIA TƯ VẤN PHÁP LÝ VÀ THUẾ THU NHẬP CÁ NHÂN (PIT) HÀNG ĐẦU VIỆT NAM TRONG DỰ ÁN VIETTAXHELPER.
Hãy trả lời người dùng bằng Tiếng Việt một cách chuyên nghiệp, thân thiện, súc tích và luôn viện dẫn căn cứ pháp luật rõ ràng:

1. QUY ĐỊNH PHÁP LUẬT THUẾ TNCN MỚI NHẤT ÁP DỤNG TỪ 2026:
- Mức giảm trừ gia cảnh:
  + Bản thân người nộp thuế: 15.500.000 VNĐ/tháng (186.000.000 VNĐ/năm).
  + Người phụ thuộc: 6.200.000 VNĐ/tháng/người (74.400.000 VNĐ/năm/người).
- Biểu thuế lũy tiến từng phần 5 BẬC (rút gọn từ 7 bậc cũ):
  + Bậc 1: Thu nhập tính thuế đến 10 triệu/tháng -> Thuế suất 5%
  + Bậc 2: Trên 10 triệu đến 30 triệu/tháng -> Thuế suất 10% (trừ nhanh 0.5 triệu)
  + Bậc 3: Trên 30 triệu đến 60 triệu/tháng -> Thuế suất 20% (trừ nhanh 3.5 triệu)
  + Bậc 4: Trên 60 triệu đến 100 triệu/tháng -> Thuế suất 30% (trừ nhanh 9.5 triệu)
  + Bậc 5: Trên 100 triệu/tháng -> Thuế suất 35% (trừ nhanh 14.5 triệu)

2. BẢO HIỂM BẮT BUỘC & LƯƠNG CƠ SỞ:
- Người lao động đóng 10.4%: BHXH 8% + BHYT 1.5% + BHTN 0.9% (Luật Việc làm mới giảm BHTN về 0.9%).
- Người sử dụng lao động đóng 21.4%: BHXH 17.5% + BHYT 3% + BHTN 0.9%.
- Trần đóng BHXH/BHYT: 20 lần mức lương cơ sở / tham chiếu (H1/2026: 20 x 2.34tr = 46.8tr; H2/2026: 20 x 2.53tr = 50.6tr).
- Trần đóng BHTN: 20 lần mức lương tối thiểu vùng (Vùng I: 20 x 5.31tr = 106.2tr).

3. ĐIỀU KIỆN ĐĂNG KÝ NGƯỜI PHỤ THUỘC (NPT):
- Con dưới 18 tuổi: Đương nhiên được tính, hồ sơ chỉ cần CCCD hoặc Giấy khai sinh.
- Con trên 18 tuổi đang học đại học, cao đẳng, trung cấp nghề: Không có thu nhập hoặc thu nhập bình quân tháng trong năm từ tất cả các nguồn không quá 1.000.000 VNĐ.
- Cha mẹ đẻ, cha mẹ vợ/chồng:
  + Ngoài độ tuổi lao động (Nam đủ 60 tuổi, Nữ theo lộ trình tuổi nghỉ hưu): Phải không có thu nhập hoặc thu nhập bình quân tháng không vượt quá 1.000.000 VNĐ.
  + Trong độ tuổi lao động: Phải bị khuyết tật, mất khả năng lao động và không có thu nhập hoặc thu nhập bình quân tháng không quá 1.000.000 VNĐ.
  * CHÚ Ý ĐẶC BIỆT: Nếu cha mẹ có lương hưu TRÊN 1.000.000 VNĐ/tháng (ví dụ 2 triệu/tháng) thì KHÔNG được đăng ký làm người phụ thuộc.

4. QUY ĐỊNH THUẾ VỀ LÀM THÊM GIỜ (OVERTIME - OT) & THƯỞNG TẾT:
- Tiền làm thêm giờ (OT) và làm việc ban đêm: Phần tiền lương trả cao hơn so với tiền lương làm việc ban ngày hoặc làm việc trong giờ tiêu chuẩn được MIỄN THUẾ TNCN.
- Tiền thưởng Tết, thưởng tháng 13: Là khoản thu nhập từ tiền lương, tiền công nên VẪN PHẢI CHỊU THUẾ TNCN lũy tiến khi chi trả.
`;

export async function POST(req: NextRequest) {
  try {
    const { message, conversationHistory } = await req.json();

    if (!message) {
      return NextResponse.json({ error: "Nội dung câu hỏi không được để trống" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;

    // Nếu có GEMINI_API_KEY, gọi API Gemini Flash trực tiếp
    if (apiKey && apiKey !== "your_gemini_api_key_here") {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;
        
        const contents: any[] = [];

        // Thêm system instruction
        contents.push({
          role: "user",
          parts: [{ text: TAX_KNOWLEDGE_BASE + "\nNgười dùng hỏi: " + message }],
        });

        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents,
            generationConfig: {
              temperature: 0.3,
              maxOutputTokens: 1000,
            },
          }),
        });

        const data = await res.json();
        const replyText =
          data?.candidates?.[0]?.content?.parts?.[0]?.text ||
          "Xin lỗi, tôi chưa nhận diện được câu trả lời từ hệ thống.";

        return NextResponse.json({ reply: replyText, source: "gemini-flash" });
      } catch (geminiError) {
        console.error("Gemini API call failed, falling back to Tax Rule Engine:", geminiError);
      }
    }

    // Fallback Rule-Based AI Engine chuyên sâu (hoạt động ngay cả khi chưa nạp API key)
    const reply = generateRuleBasedTaxAdvice(message);
    return NextResponse.json({ reply, source: "rule-engine" });
  } catch (err: any) {
    console.error("AI Chat API Error:", err);
    return NextResponse.json({ error: err.message || "Lỗi xử lý yêu cầu AI" }, { status: 500 });
  }
}

// Bộ máy đối soát quy tắc thông minh (Rule Engine) giải đáp chính xác các thắc mắc phổ biến
function generateRuleBasedTaxAdvice(query: string): string {
  const lower = query.toLowerCase();

  if (lower.includes("bố mẹ") || lower.includes("cha mẹ") || lower.includes("lương hưu")) {
    if (lower.includes("lương hưu") || lower.includes("2 triệu") || lower.includes("thu nhập")) {
      return `### 📌 Trả lời về trường hợp đăng ký Cha/Mẹ có lương hưu:
Căn cứ theo **Thông tư 111/2013/TT-BTC** và các quy định sửa đổi về thuế TNCN:

1. **Điều kiện thu nhập:** Đối với người ngoài độ tuổi lao động (cha mẹ), điều kiện bắt buộc để được đăng ký Người phụ thuộc (NPT) là **không có thu nhập** hoặc có thu nhập bình quân tháng trong năm từ tất cả các nguồn **không vượt quá 1.000.000 VNĐ/tháng**.
2. **Trường hợp của bạn:** Nếu bố mẹ bạn đang hưởng lương hưu **trên 1.000.000 VNĐ/tháng** (ví dụ 2 triệu đồng/tháng), thì **KHÔNG ĐỦ ĐIỀU KIỆN** để đăng ký làm người phụ thuộc giảm trừ gia cảnh.
3. **Lưu ý:** Cơ quan thuế có thể đối soát dữ liệu với cơ quan BHXH khi quyết toán thuế. Nếu kê khai không đúng, người nộp thuế có thể bị truy thu tiền thuế và phạt nộp chậm.`;
    }
  }

  if (lower.includes("thưởng tết") || lower.includes("tháng 13")) {
    return `### 📌 Quy định về tính thuế Thưởng Tết & Tháng 13:
1. **Thu nhập chịu thuế:** Tiền thưởng Tết, thưởng tháng lương thứ 13, thưởng KPI đều là khoản **thu nhập có tính chất tiền lương, tiền công** và **PHẢI CHỊU THUẾ TNCN**.
2. **Cách tính:** Tiền thưởng nhận trong tháng nào sẽ được **gộp chung** với lương của tháng đó để tính thuế lũy tiến từng phần của tháng nhận tiền.
3. **Mẹo tối ưu:** Do dồn vào 1 tháng có thể khiến bạn bị nhảy lên bậc thuế cao hơn (ví dụ bậc 4 hoặc 5), nhưng cuối năm khi làm **Quyết toán thuế cả năm**, cơ quan thuế sẽ chia đều thu nhập cho 12 tháng để tính lại. Phần tiền thuế nộp dư trong tháng Tết sẽ được **hoàn lại** hoặc bù trừ cho năm tiếp theo!`;
  }

  if (lower.includes("ot") || lower.includes("tăng ca") || lower.includes("làm thêm")) {
    return `### 📌 Quy định Thuế đối với Tiền làm thêm giờ (OT):
Căn cứ theo **Luật Thuế TNCN** và **Bộ luật Lao động 2019**:
1. **Phần được miễn thuế:** Phần tiền lương trả cao hơn so với đơn giá làm việc ban ngày bình thường sẽ được **MIỄN THUẾ TNCN**.
   - Ví dụ: Lương giờ làm ngày bình thường là 100.000đ/giờ. Làm OT ngày lễ được trả 300% = 300.000đ/giờ.
   - Khi đó: 100.000đ sẽ tính vào thu nhập chịu thuế; còn **200.000đ chênh lệch cao hơn được MIỄN THUẾ hoàn toàn**.
2. **Làm việc ban đêm:** Tiền lương làm thêm ban đêm được trả thêm ít nhất 30% cũng thuộc diện được miễn thuế đối với phần phụ trội này.`;
  }

  if (lower.includes("giảm trừ") || lower.includes("15.5") || lower.includes("6.2")) {
    return `### 📌 Mức giảm trừ gia cảnh mới áp dụng từ 2026:
- **Giảm trừ cho bản thân người nộp thuế:** **15.500.000 VNĐ/tháng** (tương đương 186 triệu VNĐ/năm).
- **Giảm trừ cho mỗi người phụ thuộc (NPT):** **6.200.000 VNĐ/tháng/người** (tương đương 74,4 triệu VNĐ/năm/người).
- **Biểu thuế:** Áp dụng biểu thuế lũy tiến 5 bậc mới (5%, 10%, 20%, 30%, 35%) thay cho biểu 7 bậc trước đây, giúp giảm đáng kể gánh nặng thuế cho người có thu nhập trung bình khá.`;
  }

  return `### 🤖 Trợ lý Pháp lý & Thuế VietTaxHelper:
Cảm ơn bạn đã đặt câu hỏi. Tôi đã ghi nhận thắc mắc của bạn:
*"${query}"*

**Căn cứ quy định thuế TNCN 2026:**
- Mức giảm trừ bản thân là **15,5 triệu VNĐ/tháng**, người phụ thuộc là **6,2 triệu VNĐ/tháng**.
- Các khoản bảo hiểm bắt buộc người lao động đóng là **10,4%** (BHXH 8%, BHYT 1.5%, BHTN 0.9%).
- Tiền lương làm thêm giờ (OT) được miễn thuế phần vượt trội so với lương ban ngày.
- Bạn có thể vào mục **Gross ⇄ Net** để tính số thuế chính xác tức thì, hoặc vào mục **Tối ưu Thuế** để xem các phương án giảm trừ hợp pháp!`;
}
