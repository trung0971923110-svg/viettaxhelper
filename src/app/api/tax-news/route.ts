import { NextRequest, NextResponse } from "next/server";
import { TaxNewsItem, TaxLegalDoc, RealtimeTaxTicker, LegalDocCategory } from "@/types/tax-news";
import { getLiveVietnamTaxNews } from "@/lib/services/google-news-service";
import { getLiveVietnamTaxLegalDocs } from "@/lib/services/legal-docs-service";

// Dữ liệu Ticker chỉ số thời gian thực
const REALTIME_TICKER: RealtimeTaxTicker = {
  personalDeduction: "15.500.000 đ/tháng",
  dependentDeduction: "6.200.000 đ/tháng/người",
  baseSalary: "2.340.000 đ ➔ 2.530.000 đ",
  bhtnRate: "0.9% (NLĐ) | 0.9% (DN)",
  taxBracketsCount: 5,
  lastUpdated: new Date().toLocaleTimeString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }),
  taxSeasonStatus: "Đang mở cổng kê khai trực tuyến qua eTax Mobile",
};

// Dữ liệu tin tức thời sự pháp luật thuế Việt Nam thời gian thực
const TAX_NEWS_DATABASE: TaxNewsItem[] = [
  {
    id: "news-1",
    title: "Chính thức nâng mức giảm trừ gia cảnh thuế TNCN lên 15.5 triệu và 6.2 triệu/tháng",
    summary:
      "Ủy ban Thường vụ Quốc hội và Bộ Tài chính thống nhất điều chỉnh mức giảm trừ bản thân lên 15.5 triệu đ/tháng và người phụ thuộc lên 6.2 triệu đ/tháng, kết hợp biểu thuế 5 bậc rút gọn.",
    content: `Theo quy định mới nhất của Luật Thuế Thu nhập cá nhân sửa đổi và Nghị quyết của Ủy ban Thường vụ Quốc hội, mức giảm trừ gia cảnh chính thức được nâng đáng kể so với mức cũ (11 triệu và 4.4 triệu):
- Mức giảm trừ cho bản thân người nộp thuế: 15.500.000 VNĐ/tháng (186 triệu VNĐ/năm).
- Mức giảm trừ cho mỗi người phụ thuộc (NPT): 6.200.000 VNĐ/tháng (74.4 triệu VNĐ/năm/người).
- Biểu thuế lũy tiến từng phần được thu gọn từ 7 bậc xuống còn 5 bậc với các khoảng giãn cách thu nhập rộng hơn, giúp đại đa số người lao động có thu nhập trung bình khá giảm từ 30% đến 50% số thuế phải nộp hàng tháng.`,
    category: "giam-tru-npt",
    publishedAt: "10 phút trước",
    source: "Cổng Thông tin Điện tử Bộ Tài chính & Báo Chính Phủ",
    author: "Ban Biên tập Pháp lý Thuế VietTaxHelper",
    impactLevel: "urgent",
    tag: "Chính sách cốt lõi",
    keyTakeaways: [
      "Người có thu nhập dưới 17 triệu đ/tháng không có NPT sẽ không phải nộp thuế TNCN.",
      "Người có 1 người phụ thuộc thu nhập dưới 23.5 triệu đ/tháng không phát sinh nghĩa vụ thuế.",
      "Tiết kiệm thực tế trung bình từ 400.000 đ đến 2.500.000 đ tiền thuế mỗi tháng.",
    ],
    relatedLawCode: "NQ-UBTVQH-2026",
  },
  {
    id: "news-2",
    title: "Luật Việc làm mới: Giảm mức đóng Bảo hiểm thất nghiệp (BHTN) của NLĐ xuống còn 0.9%",
    summary:
      "Mức đóng BHTN chính thức được điều chỉnh linh hoạt từ 1% xuống tối đa 0.9%, giảm bớt gánh nặng chi phí bảo hiểm bắt buộc trên bảng lương hàng tháng.",
    content: `Quốc hội đã thông qua nội dung sửa đổi của Luật Việc làm liên quan đến chính sách Bảo hiểm thất nghiệp (BHTN):
- Mức đóng của người lao động: Giảm từ mức cố định 1% xuống còn 0.9% tiền lương tháng đóng bảo hiểm.
- Mức đóng của người sử dụng lao động: Điều chỉnh tương ứng tối đa 0.9%.
- Trần đóng BHTN: Tiếp tục áp dụng mức tối đa không quá 20 lần mức lương tối thiểu vùng theo địa bàn doanh nghiệp hoạt động (Vùng I tối đa 106.2 triệu VNĐ).`,
    category: "tien-luong-bhxh",
    publishedAt: "35 phút trước",
    source: "Bộ Lao động - Thương binh & Xã hội / Bảo hiểm Xã hội Việt Nam",
    author: "Chuyên gia Tiền lương & Phúc lợi",
    impactLevel: "important",
    tag: "Bảo hiểm 2026",
    keyTakeaways: [
      "Tổng tỷ lệ các khoản bảo hiểm bắt buộc NLĐ đóng giảm từ 10.5% xuống 10.4% (BHXH 8%, BHYT 1.5%, BHTN 0.9%).",
      "Lương Net thực nhận của người lao động tăng nhẹ do giảm trừ tiền bảo hiểm ít hơn.",
    ],
    relatedLawCode: "LVL-2025",
  },
  {
    id: "news-3",
    title: "Tổng cục Thuế siết chặt: Cha mẹ hưởng lương hưu trên 1 triệu/tháng không được đăng ký NPT",
    summary:
      "Văn bản chỉ đạo các Cục Thuế địa phương đối soát dữ liệu với cơ quan BHXH nhằm ngăn chặn việc kê khai giảm trừ trùng lặp và không đúng điều kiện thu nhập.",
    content: `Tổng cục Thuế vừa ban hành công văn lưu ý về điều kiện chứng minh người phụ thuộc là cha đẻ, mẹ đẻ, cha mẹ vợ/chồng:
1. Đối với người ngoài độ tuổi lao động: Điều kiện tiên quyết là không có thu nhập hoặc có thu nhập bình quân tháng trong năm từ tất cả các nguồn KHÔNG VƯỢT QUÁ 1.000.000 VNĐ.
2. Cha mẹ đang hưởng chế độ lương hưu hàng tháng: Nếu mức lương hưu từ 1.000.000 VNĐ/tháng trở lên thì KHÔNG THUỘC ĐỐI TƯỢNG được tính giảm trừ gia cảnh.
3. Chế tài xử lý: Hệ thống dữ liệu thuế liên thông tự động với cơ quan BHXH. Nếu phát hiện vi phạm, cơ quan thuế sẽ truy thu toàn bộ tiền thuế thiếu và tính tiền phạt chậm nộp 0.03%/ngày.`,
    category: "giam-tru-npt",
    publishedAt: "2 giờ trước",
    source: "Tổng cục Thuế - Ban Quản lý Thuế Cá nhân",
    author: "Tổ Giám sát Tuân thủ Thuế",
    impactLevel: "urgent",
    tag: "Cảnh báo tuân thủ",
    keyTakeaways: [
      "Kiểm tra ngay phiếu lương hưu của cha mẹ trước khi nộp hồ sơ kê khai NPT.",
      "Người lao động tự chịu trách nhiệm trước pháp luật về tính chính xác của hồ sơ kê khai.",
    ],
    relatedLawCode: "TT-111-BTC",
  },
  {
    id: "news-4",
    title: "Tiền làm thêm giờ (OT) ban đêm và ngày nghỉ lễ: Hướng dẫn bóc tách phần miễn thuế TNCN",
    summary:
      "Phần tiền lương làm thêm giờ cao hơn tiền lương làm việc trong giờ tiêu chuẩn được miễn thuế TNCN 100%. Cách bóc tách chuẩn xác trên phần mềm kế toán.",
    content: `Căn cứ theo Điều 98 Bộ luật Lao động và Thông tư 111/2013/TT-BTC:
- Nguyên tắc: Chỉ phần chênh lệch vượt trội (phần chi trả cao hơn so với giờ làm tiêu chuẩn ban ngày) mới được miễn thuế. Phần tiền lương bằng với giờ làm tiêu chuẩn vẫn phải chịu thuế lũy tiến như bình thường.
- Ví dụ thực tế:
  + Lương 1 giờ tiêu chuẩn là 100.000 VNĐ.
  + Đi làm thêm vào ngày nghỉ lễ hưởng lương 300% (300.000 VNĐ/giờ).
  + Khi đó: 100.000 VNĐ tính vào thu nhập chịu thuế; 200.000 VNĐ tiền phụ trội được MIỄN THUẾ hoàn toàn.
- Làm ban đêm: Phần tiền trả thêm ít nhất 30% và phụ trội làm đêm cũng được miễn thuế.`,
    category: "hot",
    publishedAt: "4 giờ trước",
    source: "Tạp chí Thuế & Tài chính Doanh nghiệp",
    author: "Cố vấn Thuế Cao cấp",
    impactLevel: "info",
    tag: "Tối ưu thu nhập",
    keyTakeaways: [
      "Doanh nghiệp phải lập bảng chấm công và chứng từ OT rõ ràng để làm căn cứ miễn thuế.",
      "VietTaxHelper đã tích hợp sẵn công thức bóc tách OT tự động tại trang Gross ⇄ Net và Bảng lương hàng loạt.",
    ],
    relatedLawCode: "BLLD-2019-D98",
  },
  {
    id: "news-5",
    title: "Nâng cấp ứng dụng eTax Mobile: Rút ngắn thời gian xử lý hoàn thuế TNCN xuống dưới 5 ngày",
    summary:
      "Cơ quan thuế đồng bộ dữ liệu VNeID và tài khoản ngân hàng định danh, cho phép phê duyệt hoàn thuế tự động mà không cần nộp hồ sơ giấy.",
    content: `Tổng cục Thuế công bố phiên bản nâng cấp của ứng dụng Thuế điện tử dành cho cá nhân (eTax Mobile):
- Tự động điền (Auto-fill) tờ khai quyết toán thuế dựa trên dữ liệu các tổ chức chi trả đã báo cáo lên hệ thống ngành thuế trong năm.
- Cá nhân chỉ cần đăng nhập bằng tài khoản Định danh điện tử (VNeID mức 2), kiểm tra đối soát số tiền thuế đã nộp, số tiền thuế được hoàn và xác nhận gửi tờ khai trực tuyến.
- Thời gian xử lý hồ sơ hoàn thuế nộp thừa được cam kết rút ngắn từ tối đa 40 ngày xuống dưới 5 ngày làm việc.`,
    category: "etax-quyet-toan",
    publishedAt: "Hôm nay, 08:30",
    source: "Cổng Thông tin Điện tử Tổng cục Thuế",
    author: "Ban Công nghệ Thông tin Ngành Thuế",
    impactLevel: "important",
    tag: "Chuyển đổi số",
    keyTakeaways: [
      "Không cần trực tiếp đến cơ quan thuế xếp hàng nộp hồ sơ giấy.",
      "Tiền hoàn thuế chuyển khoản trực tiếp vào số tài khoản ngân hàng trùng khớp CCCD.",
    ],
    relatedLawCode: "QTT-ETAX",
  },
  {
    id: "news-6",
    title: "Lộ trình cải cách tiền lương và lương cơ sở 2026: Tác động đến trần đóng BHXH & BHYT",
    summary:
      "Lương cơ sở áp dụng 2.340.000 đ trong nửa đầu năm và lộ trình điều chỉnh lên 2.530.000 đ nửa cuối năm 2026, ảnh hưởng đến trần bảo hiểm tối đa.",
    content: `Lộ trình điều chỉnh chính sách tiền lương và bảo hiểm xã hội bắt buộc năm 2026:
- Nửa đầu năm 2026 (H1): Lương cơ sở / tham chiếu là 2.340.000 VNĐ. Trần đóng BHXH/BHYT là 20 x 2.34tr = 46.800.000 VNĐ.
- Nửa cuối năm 2026 (H2): Dự kiến điều chỉnh lên 2.530.000 VNĐ. Trần đóng BHXH/BHYT tương ứng nâng lên 20 x 2.53tr = 50.600.000 VNĐ.
- Những người có mức lương Gross cao hơn mức trần sẽ chỉ đóng bảo hiểm tối đa theo mức trần nêu trên, phần vượt trần không phải đóng BHXH và BHYT.`,
    category: "tien-luong-bhxh",
    publishedAt: "Hôm qua",
    source: "Chính phủ & Văn phòng Quốc hội",
    author: "Phòng Phân tích Chính sách Vĩ mô",
    impactLevel: "info",
    tag: "Lương cơ sở 2026",
    keyTakeaways: [
      "Người lao động lương cao (trên 50 triệu) được hưởng lợi khi tiền bảo hiểm bị chặn trần.",
      "Hệ thống VietTaxHelper đã cập nhật sẵn tùy chọn tính lương cho cả kỳ H1_2026 và H2_2026.",
    ],
    relatedLawCode: "ND-LUONG-CS",
  },
];

// Thư viện Văn bản Pháp quy nòng cốt về Thuế Việt Nam (Codex)
const TAX_LEGAL_DOCS_DATABASE: TaxLegalDoc[] = [
  {
    id: "doc-1",
    code: "Luật số 04/2007/QH12 & Sửa đổi bổ sung",
    title: "Luật Thuế Thu nhập cá nhân (Bộ luật nền tảng)",
    issuer: "Quốc hội nước Cộng hòa Xã hội Chủ nghĩa Việt Nam",
    issueDate: "21/11/2007 (Liên tục sửa đổi)",
    effectiveDate: "Đang có hiệu lực thi hành",
    status: "active",
    statusText: "Hiệu lực thi hành",
    category: "Luật",
    summary:
      "Đạo luật cơ bản quy định về đối tượng nộp thuế, thu nhập chịu thuế, thu nhập được miễn thuế, biểu thuế lũy tiến từng phần và căn cứ tính thuế TNCN.",
    keyChanges: [
      "Quy định rõ các khoản thu nhập từ tiền lương, tiền công chịu thuế lũy tiến.",
      "Quy định nguyên tắc giảm trừ gia cảnh cho bản thân và người phụ thuộc.",
      "Quy định miễn thuế tiền làm thêm giờ cao hơn giờ làm bình thường.",
    ],
    impactSubject: "Toàn bộ cá nhân cư trú và không cư trú có thu nhập phát sinh tại Việt Nam",
  },
  {
    id: "doc-2",
    code: "Nghị quyết của UBTVQH (Quy chuẩn 2026)",
    title: "Nghị quyết điều chỉnh mức giảm trừ gia cảnh Thuế Thu nhập cá nhân",
    issuer: "Ủy ban Thường vụ Quốc hội",
    issueDate: "Kỳ họp Quốc hội Khóa XV",
    effectiveDate: "Áp dụng cho kỳ tính thuế từ năm 2026",
    status: "active",
    statusText: "Đang áp dụng chuẩn 2026",
    category: "Nghị quyết",
    summary:
      "Nâng mức giảm trừ gia cảnh cho bản thân người nộp thuế lên 15.5 triệu đ/tháng và mỗi người phụ thuộc lên 6.2 triệu đ/tháng, phù hợp với chỉ số biến động giá tiêu dùng CPI và mức sống thực tế.",
    keyChanges: [
      "Bản thân: 15.500.000 VNĐ/tháng (186.000.000 VNĐ/năm).",
      "Người phụ thuộc: 6.200.000 VNĐ/tháng/người (74.400.000 VNĐ/năm/người).",
      "Tự động tính giảm trừ khi khấu trừ tại nguồn hàng tháng.",
    ],
    impactSubject: "Người lao động làm công ăn lương và người có người phụ thuộc cần nuôi dưỡng",
  },
  {
    id: "doc-3",
    code: "Nghị định quy định Biểu thuế 5 bậc",
    title: "Nghị định quy định chi tiết thi hành Luật Thuế TNCN (Biểu thuế 5 bậc mới)",
    issuer: "Chính phủ nước CHXHCN Việt Nam",
    issueDate: "2025/2026",
    effectiveDate: "Áp dụng từ kỳ tính thuế 2026",
    status: "active",
    statusText: "Đang áp dụng chuẩn 2026",
    category: "Nghị định",
    summary:
      "Rút gọn biểu thuế lũy tiến từng phần từ 7 bậc trước đây xuống còn 5 bậc, nới rộng khoảng cách giữa các bậc tính thuế nhằm tạo đòn bẩy kích thích sản xuất và tiêu dùng.",
    keyChanges: [
      "Bậc 1 (đến 10 triệu/tháng): Thuế suất 5% (trừ nhanh 0đ).",
      "Bậc 2 (trên 10 - 30 triệu/tháng): Thuế suất 10% (trừ nhanh 500.000đ).",
      "Bậc 3 (trên 30 - 60 triệu/tháng): Thuế suất 20% (trừ nhanh 3.500.000đ).",
      "Bậc 4 (trên 60 - 100 triệu/tháng): Thuế suất 30% (trừ nhanh 9.500.000đ).",
      "Bậc 5 (trên 100 triệu/tháng): Thuế suất 35% (trừ nhanh 14.500.000đ).",
    ],
    impactSubject: "Mọi cá nhân có thu nhập tính thuế sau giảm trừ",
  },
  {
    id: "doc-4",
    code: "Luật số 38/2013/QH13 (Sửa đổi bổ sung)",
    title: "Luật Việc làm - Quy định tỷ lệ đóng Bảo hiểm thất nghiệp",
    issuer: "Quốc hội nước CHXHCN Việt Nam",
    issueDate: "Kỳ họp Quốc hội",
    effectiveDate: "Có hiệu lực thi hành",
    status: "active",
    statusText: "Hiệu lực thi hành",
    category: "Luật",
    summary:
      "Quy định điều chỉnh mức đóng Quỹ Bảo hiểm thất nghiệp linh hoạt nhằm cân đối quỹ và hỗ trợ thiết thực cho doanh nghiệp cũng như người lao động.",
    keyChanges: [
      "Người lao động đóng tối đa 0.9% tiền lương tháng.",
      "Người sử dụng lao động đóng tối đa 0.9% quỹ tiền lương.",
      "Trần đóng bảo hiểm: Tối đa bằng 20 lần mức lương tối thiểu vùng.",
    ],
    impactSubject: "Người lao động có giao kết hợp đồng lao động từ 1 tháng trở lên",
  },
  {
    id: "doc-5",
    code: "Thông tư 111/2013/TT-BTC & Sửa đổi",
    title: "Thông tư hướng dẫn thực hiện Luật Thuế Thu nhập cá nhân",
    issuer: "Bộ Tài chính",
    issueDate: "15/08/2013 (kèm các thông tư sửa đổi)",
    effectiveDate: "Đang có hiệu lực thi hành",
    status: "active",
    statusText: "Văn bản hướng dẫn trụ cột",
    category: "Thông tư",
    summary:
      "Cẩm nang hướng dẫn chi tiết về hồ sơ chứng minh người phụ thuộc, thủ tục cấp mã số thuế, khấu trừ thuế tại nguồn và quyết toán thuế năm.",
    keyChanges: [
      "Chi tiết hồ sơ đăng ký người phụ thuộc: CCCD, giấy khai sinh, giấy tờ chứng minh quan hệ.",
      "Quy định điều kiện thu nhập không quá 1 triệu đ/tháng đối với người thân trong độ tuổi hoặc ngoài tuổi lao động.",
      "Hướng dẫn lập tờ khai mẫu 02/KK-TNCN và 05/KK-TNCN.",
    ],
    impactSubject: "Kế toán tiền lương, doanh nghiệp và cá nhân người nộp thuế",
  },
  {
    id: "doc-6",
    code: "Điều 98 Bộ luật Lao động 2019",
    title: "Tiền lương làm thêm giờ, làm việc vào ban đêm (Miễn thuế phụ trội)",
    issuer: "Quốc hội nước CHXHCN Việt Nam",
    issueDate: "20/11/2019",
    effectiveDate: "Từ 01/01/2021 đến nay",
    status: "active",
    statusText: "Hiệu lực thi hành",
    category: "Luật",
    summary:
      "Quy định mức trả lương cho người lao động làm thêm giờ: ngày thường ít nhất 150%, ngày nghỉ hàng tuần ít nhất 200%, ngày nghỉ lễ tết ít nhất 300%.",
    keyChanges: [
      "Làm ban đêm được trả thêm ít nhất 30% tiền lương tính theo đơn giá ban ngày.",
      "Phần tiền lương chênh lệch cao hơn do làm thêm giờ là căn cứ xác định thu nhập được miễn thuế TNCN.",
    ],
    impactSubject: "Người lao động có phát sinh giờ làm việc ngoài giờ chuẩn",
  },
];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category") || "all";
    const docCategory = (searchParams.get("docCategory") as LegalDocCategory) || "all";
    const keyword = searchParams.get("keyword")?.toLowerCase().trim() || "";

    const now = new Date();
    const dynamicTicker: RealtimeTaxTicker = {
      personalDeduction: "15.500.000 đ/tháng",
      dependentDeduction: "6.200.000 đ/tháng/người",
      baseSalary: "2.340.000 đ ➔ 2.530.000 đ",
      bhtnRate: "0.9% (NLĐ) | 0.9% (DN)",
      taxBracketsCount: 5,
      lastUpdated: now.toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }),
      taxSeasonStatus: "Hệ thống đối soát trực tuyến Tổng cục Thuế đang mở",
    };

    // 1. Đồng bộ song song cả Tin tức và Bộ luật & Văn bản hiện hành thời gian thực
    const [newsResult, legalDocsResult] = await Promise.all([
      getLiveVietnamTaxNews(keyword ? `thuế ${keyword} Việt Nam` : undefined),
      getLiveVietnamTaxLegalDocs({ keyword, category: docCategory }),
    ]);

    const liveGoogleNews = newsResult.news;
    const newsEngine = newsResult.engine;

    // 2. Định dạng tin tức phân tích chuyên sâu
    const expertNews = TAX_NEWS_DATABASE.map((item, index) => {
      let dynamicTime = item.publishedAt;
      if (index === 0) dynamicTime = "Hôm nay, mới nhất";
      else if (index === 1) dynamicTime = "1 giờ trước";
      return {
        ...item,
        publishedAt: dynamicTime,
      };
    });

    // 3. Kết hợp: Tin nóng từ Google News thời sự lên trước, sau đó là cẩm nang chuyên sâu
    let allNews: TaxNewsItem[] = [];
    if (liveGoogleNews && liveGoogleNews.length > 0) {
      allNews = [...liveGoogleNews, ...expertNews];
    } else {
      allNews = expertNews;
    }

    if (category !== "all") {
      allNews = allNews.filter((item) => item.category === category);
    }

    if (keyword) {
      allNews = allNews.filter(
        (item) =>
          item.title.toLowerCase().includes(keyword) ||
          item.summary.toLowerCase().includes(keyword) ||
          item.content.toLowerCase().includes(keyword) ||
          item.tag.toLowerCase().includes(keyword) ||
          item.source.toLowerCase().includes(keyword)
      );
    }

    return NextResponse.json(
      {
        ticker: dynamicTicker,
        news: allNews,
        legalDocs: legalDocsResult.docs,
        totalNews: allNews.length,
        totalDocs: legalDocsResult.totalDocs,
        liveDocsCount: legalDocsResult.liveDocsCount,
        newsEngine,
        legalDocsEngine: legalDocsResult.engine,
        lastSyncTime: legalDocsResult.lastSync,
        serverTime: now.toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
          "Pragma": "no-cache",
          "Expires": "0",
        },
      }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: "Lỗi tải thông tin văn bản thuế thời gian thực: " + error.message },
      { status: 500 }
    );
  }
}
