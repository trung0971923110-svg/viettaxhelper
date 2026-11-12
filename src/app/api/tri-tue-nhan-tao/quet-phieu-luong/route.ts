import { NextRequest, NextResponse } from "next/server";
import { grossToNet } from "@/lib/tinh-thue/dong-co-tinh-thue";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "Vui lòng chọn ảnh phiếu lương để tải lên" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY || "";
    if (!apiKey || apiKey === "your_gemini_api_key_here") {
      return NextResponse.json(
        { error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ để bóc tách phiếu lương AI." },
        { status: 503 }
      );
    }

    let extractedData = {
      employeeName: "Chưa xác định",
      month: new Date().getMonth() + 1,
      year: 2026,
      baseSalary: 0,
      allowances: 0,
      bonus: 0,
      overtime: 0,
      grossTotal: 0,
      insuranceDeducted: 0,
      taxDeducted: 0,
      netReceived: 0,
      dependents: 0,
    };

    let extractedSuccess = false;
    if (apiKey) {
      try {
        const buffer = await file.arrayBuffer();
        const base64Data = Buffer.from(buffer).toString("base64");
        const mimeType = file.type || "image/jpeg";

        const prompt = `
Bạn là chuyên gia OCR tài chính bóc tách phiếu lương (Payslip) tại Việt Nam.
Hãy đọc ảnh phiếu lương được cung cấp và trích xuất thành JSON thuần túy (không markdown) với các trường sau:
{
  "employeeName": "Tên nhân viên nếu có",
  "month": số tháng (1-12),
  "year": năm,
  "baseSalary": số tiền lương cơ bản,
  "allowances": tổng phụ cấp,
  "bonus": thưởng,
  "overtime": tiền làm thêm giờ (OT),
  "grossTotal": tổng thu nhập trước thuế,
  "insuranceDeducted": tổng tiền bảo hiểm đã trừ (BHXH, BHYT, BHTN),
  "taxDeducted": tiền thuế TNCN đã bị khấu trừ trên phiếu,
  "netReceived": tiền thực nhận cuối cùng,
  "dependents": số người phụ thuộc nếu có ghi
}
Lưu ý: Tất cả số tiền là số nguyên (VND). Chỉ trả về JSON duy nhất.
`;

        const visionModels = [
          "gemini-3.1-flash-lite",
          "gemini-3-flash-preview",
          "gemini-flash-lite-latest",
        ];

        for (const modelName of visionModels) {
          try {
            const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

            const res = await fetch(geminiUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      { text: prompt },
                      {
                        inlineData: {
                          mimeType,
                          data: base64Data,
                        },
                      },
                    ],
                  },
                ],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: "application/json",
                },
              }),
            });

            if (!res.ok) continue;

            const geminiJson = await res.json();
            const textResult = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (textResult) {
              const parsed = JSON.parse(textResult);
              extractedData = { ...extractedData, ...parsed };
              extractedSuccess = true;
              break;
            }
          } catch (modelErr) {
            console.warn(`Vision OCR with ${modelName} failed:`, modelErr);
          }
        }
      } catch (geminiError) {
        console.error("Gemini Vision OCR failed:", geminiError);
      }
    }

    if (!extractedSuccess) {
      return NextResponse.json(
        {
          success: false,
          error: "Không thể bóc tách ảnh phiếu lương từ AI Vision lúc này. Vui lòng thử lại với ảnh rõ nét hơn hoặc kiểm tra GEMINI_API_KEY.",
        },
        { status: 502 }
      );
    }

    // ĐỐI SOÁT TỰ ĐỘNG BẰNG ENGINE CỦA VIETTAXHELPER
    const engineResult = grossToNet({
      amount: extractedData.grossTotal || extractedData.baseSalary,
      direction: "gross-to-net",
      region: "I",
      dependents: extractedData.dependents || 0,
      period: "H1_2026",
    });

    const expectedTax = engineResult.taxAmount;
    const actualTax = extractedData.taxDeducted;
    const taxDifference = actualTax - expectedTax;

    let reconciliationStatus: "match" | "overpaid" | "underpaid" = "match";
    let reconciliationNote = "Số tiền thuế công ty khấu trừ trùng khớp 100% với quy định luật Thuế TNCN 2026.";

    if (taxDifference > 50000) {
      reconciliationStatus = "overpaid";
      reconciliationNote = `Công ty đang khấu trừ DƯ khoảng ${taxDifference.toLocaleString("vi-VN")} VNĐ so với luật quy định. Bạn có thể yêu cầu hoàn thuế hoặc đối soát lại với kế toán.`;
    } else if (taxDifference < -50000) {
      reconciliationStatus = "underpaid";
      reconciliationNote = `Công ty đang khấu trừ THIẾU khoảng ${Math.abs(taxDifference).toLocaleString("vi-VN")} VNĐ. Bạn cần lưu ý khi quyết toán cuối năm để tránh bị phạt nộp chậm.`;
    }

    return NextResponse.json({
      success: true,
      extracted: extractedData,
      audit: {
        expectedInsurance: engineResult.insurance.total,
        expectedTax,
        expectedNet: engineResult.netSalary,
        taxDifference,
        status: reconciliationStatus,
        note: reconciliationNote,
      },
    });
  } catch (err: unknown) {
    console.error("Payslip Scan Error:", err);
    return NextResponse.json({ error: (err instanceof Error ? err.message : String(err)) || "Lỗi bóc tách phiếu lương" }, { status: 500 });
  }
}
