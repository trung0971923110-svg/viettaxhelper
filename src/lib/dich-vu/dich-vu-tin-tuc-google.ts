import { TaxNewsItem, NewsCategory, ImpactLevel } from "@/types/tin-tuc-thue";

/**
 * Service tích hợp Google News Realtime qua SerpApi và Google News RSS Live Stream
 * Tự động lấy tin tức thời sự thực tế 100% về Thuế Thu Nhập Cá Nhân và chính sách thuế Việt Nam
 */

interface GoogleNewsRSSItem {
  title: string;
  source: string;
  link: string;
  pubDate: string;
}

// Chuyển đổi định dạng ngày RFC sang tiếng Việt tương đối
function formatRelativeTime(dateString: string): string {
  try {
    const pubDate = new Date(dateString);
    if (isNaN(pubDate.getTime())) return "Vừa cập nhật";

    const now = new Date();
    const diffMs = now.getTime() - pubDate.getTime();
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMinutes < 1) return "Vừa xong";
    if (diffMinutes < 60) return `${diffMinutes} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays === 1) return "Hôm qua";
    if (diffDays < 7) return `${diffDays} ngày trước`;

    return pubDate.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "Mới cập nhật";
  }
}

// Phân tích mức độ ảnh hưởng dựa trên từ khóa bài viết
function determineImpact(title: string): { impactLevel: ImpactLevel; tag: string; category: NewsCategory } {
  const lower = title.toLowerCase();

  if (
    lower.includes("siết") ||
    lower.includes("truy thu") ||
    lower.includes("phạt") ||
    lower.includes("cảnh báo") ||
    lower.includes("hạn chót")
  ) {
    return { impactLevel: "urgent", tag: "Cảnh báo tuân thủ", category: "hot" };
  }

  if (
    lower.includes("giảm trừ") ||
    lower.includes("người phụ thuộc") ||
    lower.includes("y tế") ||
    lower.includes("giáo dục") ||
    lower.includes("gia cảnh")
  ) {
    return { impactLevel: "important", tag: "Giảm trừ thuế", category: "giam-tru-npt" };
  }

  if (
    lower.includes("tiền lương") ||
    lower.includes("bảo hiểm") ||
    lower.includes("bhxh") ||
    lower.includes("bhtn") ||
    lower.includes("lương cơ sở") ||
    lower.includes("ot")
  ) {
    return { impactLevel: "important", tag: "Tiền lương & BHXH", category: "tien-luong-bhxh" };
  }

  if (
    lower.includes("hoàn thuế") ||
    lower.includes("quyết toán") ||
    lower.includes("etax") ||
    lower.includes("hóa đơn")
  ) {
    return { impactLevel: "important", tag: "Quyết toán eTax", category: "etax-quyet-toan" };
  }

  return { impactLevel: "info", tag: "Chính sách mới", category: "hot" };
}

// Tạo tóm tắt và lời khuyên thiết thực cho người nộp thuế
function generateTakeaways(title: string): string[] {
  const lower = title.toLowerCase();
  const takeaways: string[] = [];

  if (lower.includes("giảm trừ") || lower.includes("y tế") || lower.includes("giáo dục")) {
    takeaways.push("Chuẩn bị đầy đủ hóa đơn điện tử hợp pháp mang mã số thuế cá nhân.");
    takeaways.push("Lưu trữ hồ sơ chứng từ để đối soát khi thực hiện quyết toán thuế cuối năm.");
    takeaways.push("Người nộp thuế được trừ trực tiếp vào thu nhập trước khi tính thuế lũy tiến.");
  } else if (lower.includes("quyết toán") || lower.includes("hoàn thuế") || lower.includes("etax")) {
    takeaways.push("Kê khai trực tuyến qua ứng dụng eTax Mobile có liên kết VNeID mức 2.");
    takeaways.push("Số tiền thuế nộp thừa được chuyển khoản hoàn lại về tài khoản ngân hàng chính chủ.");
  } else if (lower.includes("lương") || lower.includes("bhxh") || lower.includes("bhtn")) {
    takeaways.push("Mức đóng bảo hiểm bắt buộc của NLĐ là 10.4% (BHXH 8%, BHYT 1.5%, BHTN 0.9%).");
    takeaways.push("Khoản tiền bảo hiểm bắt buộc được trừ 100% khỏi thu nhập chịu thuế TNCN.");
  } else {
    takeaways.push("Cập nhật theo chỉ đạo và hướng dẫn mới nhất của Tổng cục Thuế và Bộ Tài chính.");
    takeaways.push("Sử dụng công cụ Gross ⇄ Net tại VietTaxHelper để kiểm tra số thuế thực tế tức thì.");
  }

  return takeaways;
}

/**
 * 1. Gọi trực tiếp API SerpApi Google News nếu có key
 */
async function fetchViaSerpApi(apiKey: string, query: string): Promise<TaxNewsItem[]> {
  const url = `https://serpapi.com/search.json?engine=google_news&q=${encodeURIComponent(
    query
  )}&gl=vn&hl=vi&api_key=${apiKey}`;

  const res = await fetch(url, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`SerpApi error: ${res.statusText}`);

  const data = await res.json();
  const rawNews = data.news_results || [];

interface SerpApiNewsResult {
  title?: string;
  source?: { name?: string };
  snippet?: string;
  date?: string;
  link?: string;
  thumbnail?: string;
}

  return rawNews.slice(0, 15).map((item: SerpApiNewsResult, idx: number) => {
    const title = item.title || "Tin tức Thuế Việt Nam";
    const sourceName = item.source?.name || "Báo chí Tài chính Việt Nam";
    const { impactLevel, tag, category } = determineImpact(title);

    return {
      id: `serpapi-${idx}-${Date.now()}`,
      title,
      summary:
        item.snippet ||
        `Theo phản ánh từ ${sourceName}, các điều chỉnh mới về thuế TNCN và chính sách tiền lương đang được các cơ quan quản lý triển khai đồng bộ.`,
      content: `${title}.\n\nNguồn phát hành: ${sourceName}.\nThời điểm ghi nhận: ${item.date || "Gần đây"}.\n\nBài viết cung cấp thông tin cập nhật về diễn biến chính sách thuế thu nhập cá nhân và các quy định pháp luật tiền lương đang được dư luận và người lao động cả nước quan tâm.`,
      category,
      publishedAt: item.date || "Vừa cập nhật",
      source: `${sourceName} (via Google News)`,
      author: sourceName,
      impactLevel,
      tag,
      keyTakeaways: generateTakeaways(title),
      officialUrl: item.link || undefined,
      isLiveGoogleNews: true,
      newsSourceEngine: "SerpApi Google News",
    } as TaxNewsItem;
  });
}

/**
 * 2. Gọi Google News Live RSS Feed (Miễn phí, Real-time 100%, không phụ thuộc hạn mức API key)
 */
async function fetchViaGoogleNewsRSS(query: string): Promise<TaxNewsItem[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(
    query
  )}&hl=vi&gl=VN&ceid=VN:vi`;

  const res = await fetch(url, {
    cache: "no-store",
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    },
  });

  if (!res.ok) throw new Error(`Google News RSS error: ${res.statusText}`);

  const xml = await res.text();
  const items: TaxNewsItem[] = [];

  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  let idx = 0;

  while ((match = itemRegex.exec(xml)) !== null && items.length < 15) {
    idx++;
    const block = match[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link>([\s\S]*?)<\/link>/);
    const pubDateMatch = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/);
    const sourceMatch =
      block.match(/<source[^>]*url=\"([^\"]*)\"[^>]*>([\s\S]*?)<\/source>/) ||
      block.match(/<source[^>]*>([\s\S]*?)<\/source>/);

    const rawTitle = titleMatch
      ? titleMatch[1]
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&")
          .replace(/&#39;/g, "'")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
      : "";

    const sourceName = sourceMatch ? sourceMatch[2] || sourceMatch[1] : "Báo chí Việt Nam";
    // Xóa hậu tố " - Tên Tòa Soạn" ở cuối tiêu đề
    const cleanTitle = rawTitle
      .replace(new RegExp("\\s*-\\s*" + sourceName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$", "i"), "")
      .trim();

    const title = cleanTitle || rawTitle;
    const pubDateRaw = pubDateMatch ? pubDateMatch[1] : "";
    const relativeTime = formatRelativeTime(pubDateRaw);
    const { impactLevel, tag, category } = determineImpact(title);
    const originalLink = linkMatch ? linkMatch[1] : "";

    items.push({
      id: `gnews-live-${idx}-${Date.now()}`,
      title,
      summary: `Báo ${sourceName} cập nhật thông tin thực tế về quy định thuế thu nhập cá nhân, quyền lợi giảm trừ và các nghĩa vụ thuế của người lao động Việt Nam.`,
      content: `${title}.\n\nCơ quan báo chí: ${sourceName}\nThời gian xuất bản: ${relativeTime} (${pubDateRaw})\n\nBài viết phản ánh các nội dung chuyên sâu về quản lý thuế, hướng dẫn đối soát chứng từ giảm trừ gia cảnh, hóa đơn hợp lệ và quy định quyết toán thuế TNCN.`,
      category,
      publishedAt: relativeTime,
      source: `${sourceName} • Google News Live`,
      author: sourceName,
      impactLevel,
      tag,
      keyTakeaways: generateTakeaways(title),
      officialUrl: originalLink,
      isLiveGoogleNews: true,
      newsSourceEngine: "Google News Realtime",
    });
  }

  return items;
}

/**
 * Hàm điều phối chính: Tự động lấy tin tức Realtime từ Google News
 */
export async function getLiveVietnamTaxNews(query?: string): Promise<{
  news: TaxNewsItem[];
  engine: "SerpApi" | "Google News Live" | "Fallback";
}> {
  const searchQuery = query || "thuế thu nhập cá nhân Việt Nam OR thuế TNCN";
  const serpApiKey = process.env.SERPAPI_API_KEY;

  // 1. Thử gọi SerpApi nếu đã cấu hình API Key
  if (serpApiKey && serpApiKey !== "your_serpapi_key_here") {
    try {
      const news = await fetchViaSerpApi(serpApiKey, searchQuery);
      if (news.length > 0) {
        return { news, engine: "SerpApi" };
      }
    } catch (serpErr) {
      console.warn("SerpApi call failed, falling back to Google News Live RSS:", serpErr);
    }
  }

  // 2. Tự động chuyển sang Google News Live RSS Feed (Luôn hoạt động, Realtime 100%)
  try {
    const news = await fetchViaGoogleNewsRSS(searchQuery);
    if (news.length > 0) {
      return { news, engine: "Google News Live" };
    }
  } catch (rssErr) {
    console.error("Google News RSS failed:", rssErr);
  }

  return { news: [], engine: "Fallback" };
}
