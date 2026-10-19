import fs from "fs";
import path from "path";

export interface CompanyAnnouncement {
  id: string;
  title: string;
  category: "EVENT" | "IMPORTANT" | "POLICY" | "GENERAL";
  content: string;
  priority: "URGENT" | "HIGH" | "NORMAL";
  author: string;
  author_role: string;
  target_department?: string;
  created_at: string;
  updated_at: string;
  is_pinned?: boolean;
}

export interface CompanyDataFile {
  announcements?: CompanyAnnouncement[];
  [key: string]: unknown;
}

const DATA_FILE_PATH = path.join(process.cwd(), "data", "company-data.json");

// Đọc toàn bộ dữ liệu từ company-data.json
function readCompanyData(): CompanyDataFile {
  try {
    if (!fs.existsSync(DATA_FILE_PATH)) {
      return { announcements: [] };
    }
    const raw = fs.readFileSync(DATA_FILE_PATH, "utf-8");
    return JSON.parse(raw) as CompanyDataFile;
  } catch (err) {
    console.error("Lỗi khi đọc file company-data.json:", err);
    return { announcements: [] };
  }
}

// Ghi dữ liệu vào company-data.json
function writeCompanyData(data: CompanyDataFile): boolean {
  try {
    fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch (err) {
    console.error("Lỗi khi ghi file company-data.json:", err);
    return false;
  }
}

const DEFAULT_ANNOUNCEMENTS: CompanyAnnouncement[] = [
  {
    id: "ann-001",
    title: "🎉 Thông báo Kế hoạch Du lịch & Team Building Mùa Thu 2026",
    category: "EVENT",
    priority: "HIGH",
    author: "Ban Giám Đốc & Công Đoàn",
    author_role: "SUPER_ADMIN",
    target_department: "ALL",
    content: "Kính gửi toàn thể Cán bộ - Nhân viên công ty,\n\nBan Giám Đốc trân trọng thông báo chương trình Gala Team Building 2026 với chủ đề: 'Gắn Kết Vươn Xa' sẽ được tổ chức từ ngày 15/10 đến 17/10/2026 tại Đà Lạt.\n\n- Thời gian: 3 ngày 2 đêm.\n- Toàn bộ chi phí ăn ở, di chuyển và gala do công ty đài thọ 100%.\n- Các Trưởng phòng vui lòng chốt danh sách nhân sự tham gia trước ngày 10/10/2026.\n\nChúc toàn thể anh chị em có một chuyến đi vui vẻ và ý nghĩa!",
    created_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 1000 * 4).toISOString(),
    is_pinned: true,
  },
  {
    id: "ann-002",
    title: "⚡ Thông báo Khẩn: Bảo trì nâng cấp Hệ thống Máy chủ & Đường truyền",
    category: "IMPORTANT",
    priority: "URGENT",
    author: "Phòng Kỹ Thuật & IT",
    author_role: "DEPARTMENT_HEAD",
    target_department: "ALL",
    content: "Phòng IT xin thông báo lịch bảo trì định kỳ hạ tầng mạng và máy chủ nội bộ:\n\n- Thời gian gián đoạn: Từ 22:00 Thứ Bảy đến 04:00 Chủ Nhật tuần này.\n- Phạm vi ảnh hưởng: Mạng nội bộ văn phòng và cổng portal máy in.\n- Hệ thống Chấm công QR trên điện thoại và Quẹt thẻ Kiosk vẫn hoạt động độc lập bình thường.\n\nMọi vấn đề cần hỗ trợ khẩn cấp vui lòng liên hệ hotline IT nội bộ máy lẻ 102.",
    created_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 1000 * 24).toISOString(),
    is_pinned: false,
  },
  {
    id: "ann-003",
    title: "📋 Triển khai Chính sách Tạm Ứng Lương Linh Hoạt (EWA 24/7) Chuẩn 2026",
    category: "POLICY",
    priority: "NORMAL",
    author: "Phòng Kế Toán & Tài Chính",
    author_role: "ACCOUNTANT",
    target_department: "ALL",
    content: "Kể từ tháng này, công ty chính thức kích hoạt tính năng Tạm Ứng Lương Khẩn Cấp (EWA) trực tiếp trên điện thoại:\n\n1. Hạn mức: Tối đa 70% tiền lương ngày công thực tế đã tích lũy trong tháng.\n2. Duyệt siêu tốc: Tự động đối soát và giải ngân về tài khoản ngân hàng của nhân viên trong 15 phút.\n3. Quyết toán: Khoản tạm ứng sẽ được khấu trừ tự động và minh bạch trên Bảng lương cuối tháng.\n\nNhân viên có thể truy cập mục 'Tạm ứng lương' trên điện thoại để tạo yêu cầu khi có việc gấp.",
    created_at: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
    is_pinned: false,
  },
];

// Lấy danh sách thông báo
export function getAnnouncements(): CompanyAnnouncement[] {
  const data = readCompanyData();
  if (!Array.isArray(data.announcements) || data.announcements.length === 0) {
    // Khởi tạo mặc định nếu chưa có
    data.announcements = DEFAULT_ANNOUNCEMENTS;
    writeCompanyData(data);
    return DEFAULT_ANNOUNCEMENTS;
  }
  // Sắp xếp: Ghim lên đầu, sau đó theo ngày tạo mới nhất
  return [...data.announcements].sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

// Tạo thông báo mới (Admin)
export function createAnnouncement(payload: {
  title: string;
  category: "EVENT" | "IMPORTANT" | "POLICY" | "GENERAL";
  content: string;
  priority?: "URGENT" | "HIGH" | "NORMAL";
  author: string;
  author_role: string;
  target_department?: string;
  is_pinned?: boolean;
}): CompanyAnnouncement {
  const data = readCompanyData();
  if (!Array.isArray(data.announcements)) {
    data.announcements = [];
  }

  const newAnn: CompanyAnnouncement = {
    id: `ann-${Date.now()}`,
    title: payload.title.trim(),
    category: payload.category,
    content: payload.content.trim(),
    priority: payload.priority || "NORMAL",
    author: payload.author || "Ban Quản Trị",
    author_role: payload.author_role || "SUPER_ADMIN",
    target_department: payload.target_department || "ALL",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_pinned: !!payload.is_pinned,
  };

  data.announcements.unshift(newAnn);
  writeCompanyData(data);
  return newAnn;
}

// Xóa thông báo (Admin)
export function deleteAnnouncement(id: string): boolean {
  const data = readCompanyData();
  if (!Array.isArray(data.announcements)) return false;
  const initialLen = data.announcements.length;
  data.announcements = data.announcements.filter((a: CompanyAnnouncement) => a.id !== id);
  if (data.announcements.length !== initialLen) {
    writeCompanyData(data);
    return true;
  }
  return false;
}

// Cập nhật thông báo (Admin)
export function updateAnnouncement(id: string, updates: Partial<CompanyAnnouncement>): CompanyAnnouncement | null {
  const data = readCompanyData();
  if (!Array.isArray(data.announcements)) return null;
  const idx = data.announcements.findIndex((a: CompanyAnnouncement) => a.id === id);
  if (idx === -1) return null;

  data.announcements[idx] = {
    ...data.announcements[idx],
    ...updates,
    updated_at: new Date().toISOString(),
  };

  writeCompanyData(data);
  return data.announcements[idx];
}
