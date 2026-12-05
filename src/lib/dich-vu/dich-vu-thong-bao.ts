import fs from "fs";
import path from "path";
import { getSqlPool, sql } from "@/lib/ket-noi-sqlserver";

export interface CompanyAnnouncement {
  id: string;
  title: string;
  category: "EVENT" | "IMPORTANT" | "POLICY" | "GENERAL";
  content: string;
  priority: "URGENT" | "HIGH" | "NORMAL";
  author: string;
  author_role: string;
  target_department?: string;
  document_number?: string;
  attachment_url?: string;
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
    title: "Kế hoạch Đánh giá Thi đua & Quyết toán Tài chính Cuối Năm 2026",
    category: "POLICY",
    priority: "HIGH",
    author: "Ban Giám Đốc & Công Đoàn",
    author_role: "SUPER_ADMIN",
    target_department: "ALL",
    content: "Kính gửi toàn thể Cán bộ - Nhân viên công ty,\n\nBan Giám Đốc thông báo kế hoạch tổng kết hoạt động sản xuất kinh doanh và đánh giá thi đua khen thưởng năm 2026:\n\n1. Thời gian đánh giá KPI: Từ ngày 15/11 đến hết ngày 30/11/2026 trên cổng ERP Nhân sự.\n2. Quyết toán tài chính & tạm ứng: Các phòng ban khẩn trương hoàn thiện hồ sơ chứng từ thanh quyết toán chi phí công tác, tạm ứng EWA trước ngày 05/12/2026.\n3. Xét duyệt khen thưởng & Lương tháng 13: Dự kiến công bố trong Hội nghị Tổng kết năm vào trung tuần tháng 12/2026.\n\nĐề nghị các Trưởng bộ phận phổ biến và nghiêm túc triển khai thực hiện.",
    created_at: new Date(Date.now() - 3600 * 1000 * 18).toISOString(),
    updated_at: new Date(Date.now() - 3600 * 1000 * 18).toISOString(),
    is_pinned: true,
  },
  {
    id: "ann-002",
    title: "Thông báo Khẩn: Bảo trì nâng cấp Hệ thống Máy chủ & Đường truyền",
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
    title: "Triển khai Chính sách Tạm Ứng Lương Linh Hoạt (EWA 24/7) Chuẩn 2026",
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

// Lấy danh sách thông báo (Ưu tiên SQL Server, fallback sang local file)
export async function getAnnouncements(): Promise<CompanyAnnouncement[]> {
  try {
    const pool = await getSqlPool();
    const res = await pool.request().query("SELECT * FROM thong_bao ORDER BY is_pinned DESC, created_at DESC");
    return (res.recordset || []).map((row: Record<string, unknown>) => ({
      id: String(row.id),
      title: String(row.title),
      category: (row.category as CompanyAnnouncement["category"]) || "GENERAL",
      content: String(row.content),
      priority: (row.priority as CompanyAnnouncement["priority"]) || "NORMAL",
      author: String(row.author || "Ban Quản Trị"),
      author_role: String(row.author_role || "SUPER_ADMIN"),
      target_department: row.target_department ? String(row.target_department) : undefined,
      document_number: row.document_number ? String(row.document_number) : undefined,
      attachment_url: row.attachment_url ? String(row.attachment_url) : undefined,
      is_pinned: Boolean(row.is_pinned),
      created_at: row.created_at ? new Date(row.created_at as string | number | Date).toISOString() : new Date().toISOString(),
      updated_at: row.updated_at ? new Date(row.updated_at as string | number | Date).toISOString() : new Date().toISOString(),
    }));
  } catch (err) {
    console.warn("Lỗi đọc thong_bao từ SQL Server:", err);
  }

  const data = readCompanyData();
  if (!Array.isArray(data.announcements) || data.announcements.length === 0) {
    data.announcements = DEFAULT_ANNOUNCEMENTS;
    writeCompanyData(data);
    return DEFAULT_ANNOUNCEMENTS;
  }
  return [...data.announcements].sort((a, b) => {
    if (a.is_pinned && !b.is_pinned) return -1;
    if (!a.is_pinned && b.is_pinned) return 1;
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

// Tạo thông báo mới (Admin)
export async function createAnnouncement(payload: {
  title: string;
  category: "EVENT" | "IMPORTANT" | "POLICY" | "GENERAL";
  content: string;
  priority?: "URGENT" | "HIGH" | "NORMAL";
  author: string;
  author_role: string;
  target_department?: string;
  document_number?: string;
  attachment_url?: string;
  is_pinned?: boolean;
}): Promise<CompanyAnnouncement> {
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
    document_number: payload.document_number?.trim() || undefined,
    attachment_url: payload.attachment_url?.trim() || undefined,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    is_pinned: !!payload.is_pinned,
  };

  data.announcements.unshift(newAnn);
  writeCompanyData(data);

  // Đồng bộ sang SQL Server bảng thong_bao
  const sqlConfigured = Boolean(
    process.env.DB_SERVER || process.env.MSSQL_SERVER || process.env.DB_HOST || process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD
  );
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), newAnn.id);
    req.input("title", sql.NVarChar(500), newAnn.title);
    req.input("category", sql.NVarChar(50), newAnn.category);
    req.input("content", sql.NVarChar(sql.MAX), newAnn.content);
    req.input("priority", sql.NVarChar(50), newAnn.priority);
    req.input("author", sql.NVarChar(255), newAnn.author);
    req.input("author_role", sql.NVarChar(100), newAnn.author_role);
    req.input("target_department", sql.NVarChar(100), newAnn.target_department || "ALL");
    req.input("document_number", sql.NVarChar(100), newAnn.document_number || null);
    req.input("attachment_url", sql.NVarChar(500), newAnn.attachment_url || null);
    req.input("is_pinned", sql.Bit, newAnn.is_pinned ? 1 : 0);

    await req.query(`
      INSERT INTO thong_bao (
        id, title, category, content, priority, author, author_role,
        target_department, document_number, attachment_url, is_pinned,
        created_at, updated_at
      ) VALUES (
        @id, @title, @category, @content, @priority, @author, @author_role,
        @target_department, @document_number, @attachment_url, @is_pinned,
        SYSDATETIME(), SYSDATETIME()
      );
    `);
  } catch (err) {
    console.warn("Lỗi lưu thong_bao sang SQL Server:", err);
    if (sqlConfigured) throw err;
  }

  return newAnn;
}

// Xóa thông báo (Admin)
export async function deleteAnnouncement(id: string): Promise<boolean> {
  const data = readCompanyData();
  let localDeleted = false;
  if (Array.isArray(data.announcements)) {
    const beforeLen = data.announcements.length;
    data.announcements = data.announcements.filter((a: CompanyAnnouncement) => a.id !== id);
    localDeleted = data.announcements.length < beforeLen;
    if (localDeleted) {
      writeCompanyData(data);
    }
  }

  const sqlConfigured = Boolean(
    process.env.DB_SERVER || process.env.MSSQL_SERVER || process.env.DB_HOST || process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD
  );
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    const delRes = await req.query("DELETE FROM thong_bao WHERE id = @id");
    return (delRes.rowsAffected?.[0] ?? 0) > 0 || localDeleted;
  } catch (err) {
    console.warn("Lỗi xóa thong_bao khỏi SQL Server:", err);
    if (sqlConfigured) throw err;
  }

  return localDeleted;
}

// Cập nhật thông báo (Admin)
export async function updateAnnouncement(id: string, updates: Partial<CompanyAnnouncement>): Promise<CompanyAnnouncement | null> {
  const data = readCompanyData();
  if (!Array.isArray(data.announcements)) data.announcements = [];
  const idx = data.announcements.findIndex((a: CompanyAnnouncement) => a.id === id);

  let currentItem: CompanyAnnouncement | null = idx !== -1 ? data.announcements[idx] : null;
  if (!currentItem) {
    try {
      const pool = await getSqlPool();
      const findReq = pool.request();
      findReq.input("id", sql.NVarChar(100), id);
      const findRes = await findReq.query("SELECT TOP 1 * FROM thong_bao WHERE id = @id");
      const row = findRes.recordset?.[0] as Record<string, unknown> | undefined;
      if (row) {
        currentItem = {
          id: String(row.id),
          title: String(row.title),
          category: (row.category as CompanyAnnouncement["category"]) || "GENERAL",
          content: String(row.content),
          priority: (row.priority as CompanyAnnouncement["priority"]) || "NORMAL",
          author: String(row.author || "Ban Quản Trị"),
          author_role: String(row.author_role || "SUPER_ADMIN"),
          target_department: row.target_department ? String(row.target_department) : undefined,
          document_number: row.document_number ? String(row.document_number) : undefined,
          attachment_url: row.attachment_url ? String(row.attachment_url) : undefined,
          is_pinned: Boolean(row.is_pinned),
          created_at: row.created_at ? new Date(row.created_at as string | number | Date).toISOString() : new Date().toISOString(),
          updated_at: row.updated_at ? new Date(row.updated_at as string | number | Date).toISOString() : new Date().toISOString(),
        };
      }
    } catch (e) {
      console.warn("Lỗi tra cứu thong_bao từ SQL Server:", e);
    }
  }

  if (!currentItem) return null;

  const nowIso = new Date().toISOString();
  const updatedItem: CompanyAnnouncement = {
    ...currentItem,
    ...updates,
    id,
    updated_at: nowIso,
  };

  if (idx !== -1) {
    data.announcements[idx] = updatedItem;
  } else {
    data.announcements.unshift(updatedItem);
  }
  writeCompanyData(data);

  const sqlConfigured = Boolean(
    process.env.DB_SERVER || process.env.MSSQL_SERVER || process.env.DB_HOST || process.env.DB_PASSWORD || process.env.MSSQL_PASSWORD
  );
  try {
    const pool = await getSqlPool();
    const req = pool.request();
    req.input("id", sql.NVarChar(100), id);
    req.input("title", sql.NVarChar(500), updatedItem.title);
    req.input("category", sql.NVarChar(50), updatedItem.category);
    req.input("content", sql.NVarChar(sql.MAX), updatedItem.content);
    req.input("priority", sql.NVarChar(50), updatedItem.priority);
    req.input("author", sql.NVarChar(255), updatedItem.author);
    req.input("author_role", sql.NVarChar(100), updatedItem.author_role);
    req.input("target_department", sql.NVarChar(100), updatedItem.target_department || "ALL");
    req.input("document_number", sql.NVarChar(100), updatedItem.document_number || null);
    req.input("attachment_url", sql.NVarChar(500), updatedItem.attachment_url || null);
    req.input("is_pinned", sql.Bit, updatedItem.is_pinned ? 1 : 0);

    await req.query(`
      UPDATE thong_bao SET
        title = @title,
        category = @category,
        content = @content,
        priority = @priority,
        author = @author,
        author_role = @author_role,
        target_department = @target_department,
        document_number = @document_number,
        attachment_url = @attachment_url,
        is_pinned = @is_pinned,
        updated_at = SYSDATETIME()
      WHERE id = @id;
    `);
  } catch (err) {
    console.warn("Lỗi cập nhật thong_bao sang SQL Server:", err);
    if (sqlConfigured) throw err;
  }

  return updatedItem;
}
