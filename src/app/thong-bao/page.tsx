"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Megaphone,
  Bell,
  WarningCircle,
  CalendarCheck,
  CalendarBlank,
  Plus,
  Trash,
  PencilSimple,
  PushPin,
  X,
  MagnifyingGlass,
  Users,
  ShieldCheck,
  PhoneCall,
  EnvelopeSimple,
  Clock,
  MapPin,
  Check,
  CaretRight,
  Sparkle,
  FileText,
  PaperPlaneTilt,
  Paperclip,
  UploadSimple,
  ListDashes,
  CalendarDots,
  ArrowSquareOut,
  CheckCircle,
  ArrowRight,
  Headset,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { CompanyAnnouncement } from "@/lib/dich-vu/dich-vu-thong-bao";

interface EventItem {
  id: string;
  title: string;
  date: string;
  month: string;
  time: string;
  location: string;
  type: "meeting" | "deadline" | "event";
  description?: string;
  actionUrl?: string;
  actionLabel?: string;
}

export default function AnnouncementsPage() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const canManageAnnouncements = isAdmin || isSuperAdmin;

  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [copiedContact, setCopiedContact] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);

  // Modal xem chi tiết
  const [selectedAnn, setSelectedAnn] = useState<CompanyAnnouncement | null>(null);

  // Quản lý trạng thái Đã đọc & Xác nhận tiếp nhận quy chế (Nhân viên)
  const [readIds, setReadIds] = useState<string[]>([]);
  const [acknowledgedIds, setAcknowledgedIds] = useState<string[]>([]);
  const [isEventScheduleModalOpen, setIsEventScheduleModalOpen] = useState(false);

  const userStorageKey = user?.id || "anonymous";

  // Nạp trạng thái đã đọc và tiếp nhận từ LocalStorage
  useEffect(() => {
    try {
      const storedRead = localStorage.getItem(`read_announcements_${userStorageKey}`);
      if (storedRead) {
        setReadIds(JSON.parse(storedRead));
      }
      const storedAck = localStorage.getItem(`ack_announcements_${userStorageKey}`);
      if (storedAck) {
        setAcknowledgedIds(JSON.parse(storedAck));
      }
    } catch (e) {
      console.error("Lỗi khi đọc trạng thái thông báo từ localStorage", e);
    }
  }, [userStorageKey]);

  // Đánh dấu đã đọc khi mở xem chi tiết
  const handleOpenAnnDetail = (ann: CompanyAnnouncement) => {
    setSelectedAnn(ann);
    if (!readIds.includes(ann.id)) {
      const updated = [...readIds, ann.id];
      setReadIds(updated);
      try {
        localStorage.setItem(`read_announcements_${userStorageKey}`, JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Đánh dấu tất cả là đã đọc
  const handleMarkAllAsRead = () => {
    const allIds = announcements.map((a) => a.id);
    setReadIds(allIds);
    try {
      localStorage.setItem(`read_announcements_${userStorageKey}`, JSON.stringify(allIds));
    } catch (e) {
      console.error(e);
    }
  };

  // Xác nhận tiếp nhận văn bản (Employee Acknowledgement)
  const handleAcknowledge = (id: string) => {
    if (!acknowledgedIds.includes(id)) {
      const updated = [...acknowledgedIds, id];
      setAcknowledgedIds(updated);
      try {
        localStorage.setItem(`ack_announcements_${userStorageKey}`, JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }
    }
  };

  // Nút hành động ngữ cảnh tương ứng với nội dung thông báo
  const getAnnouncementCTA = (ann: CompanyAnnouncement) => {
    const titleLower = ann.title.toLowerCase();
    const contentLower = ann.content.toLowerCase();
    const fullText = `${titleLower} ${contentLower}`;

    // 1. Ưu tiên cao nhất: Thi đua, Đánh giá xếp loại, KPI & Quyết toán cuối năm
    if (
      titleLower.includes("thi đua") ||
      titleLower.includes("kpi") ||
      titleLower.includes("khen thưởng") ||
      titleLower.includes("quyết toán") ||
      fullText.includes("đánh giá thi đua") ||
      fullText.includes("kế hoạch thi đua")
    ) {
      return {
        label: "Kiểm tra Bảng lương & KPI",
        url: "/bang-luong-hang-loat",
      };
    }

    // 2. Thông báo khẩn: Bảo trì hệ thống máy chủ, hạ tầng mạng CNTT
    if (
      fullText.includes("bảo trì") ||
      fullText.includes("máy chủ") ||
      fullText.includes("đường truyền") ||
      fullText.includes("hạ tầng mạng")
    ) {
      return {
        label: "Liên hệ IT Support 24/7",
        url: "tel:02473008888,101",
      };
    }

    // 3. Chính sách Tạm ứng lương linh hoạt (EWA 24/7)
    if (fullText.includes("tạm ứng") || fullText.includes("ewa")) {
      return {
        label: "Đăng ký Tạm ứng EWA",
        url: "/tam-ung-luong",
      };
    }

    // 4. Nhắc nhở Chấm công & Bổ sung công
    if (fullText.includes("chấm công") || fullText.includes("quét qr")) {
      return {
        label: "Vào Cổng Chấm công",
        url: "/cham-cong",
      };
    }

    return null;
  };

  // Modal tạo / sửa thông báo (Dành cho Admin)
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState<"EVENT" | "IMPORTANT" | "POLICY" | "GENERAL">("GENERAL");
  const [formPriority, setFormPriority] = useState<"URGENT" | "HIGH" | "NORMAL">("NORMAL");
  const [formContent, setFormContent] = useState("");
  const [formPinned, setFormPinned] = useState(false);
  const [formAuthor, setFormAuthor] = useState("Ban Giám Đốc & Công Đoàn");
  const [isCustomAuthor, setIsCustomAuthor] = useState(false);
  const [customAuthorText, setCustomAuthorText] = useState("");
  const [formTargetDept, setFormTargetDept] = useState("ALL");
  const [formDocNumber, setFormDocNumber] = useState("");
  const [formAttachmentUrl, setFormAttachmentUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const PRESET_AUTHORS = [
    "Ban Giám Đốc & Công Đoàn",
    "Phòng Kế Toán & Tài Chính",
    "Phòng Nhân Sự & Tiền Lương",
    "Phòng Kỹ Thuật & IT",
  ];

  // Đóng form an toàn (chống mất dữ liệu)
  const handleSafeCloseEditor = useCallback(() => {
    const isDirty =
      formTitle.trim() ||
      formContent.trim() ||
      formDocNumber.trim() ||
      formAttachmentUrl.trim() ||
      customAuthorText.trim();
    if (isDirty) {
      if (
        !confirm(
          "Bạn có nội dung đang soạn thảo chưa lưu. Bạn có chắc chắn muốn hủy và đóng biểu mẫu không?"
        )
      ) {
        return;
      }
    }
    setIsEditorOpen(false);
  }, [formTitle, formContent, formDocNumber, formAttachmentUrl, customAuthorText]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormAttachmentUrl(`/tai-lieu/${file.name}`);
    }
  };

  // Lắng nghe phím tắt Ctrl+K / Cmd+K để focus tìm kiếm
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (selectedAnn) setSelectedAnn(null);
        else if (selectedEvent) setSelectedEvent(null);
        else if (isEventScheduleModalOpen) setIsEventScheduleModalOpen(false);
        else if (isEditorOpen) handleSafeCloseEditor();
        else if (searchTerm) setSearchTerm("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedAnn, selectedEvent, isEventScheduleModalOpen, isEditorOpen, searchTerm, handleSafeCloseEditor]);

  // Tải danh sách thông báo từ API
  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/thong-bao", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.success) {
        setAnnouncements(data.announcements || []);
      }
    } catch (err) {
      console.error("Lỗi khi tải thông báo:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

  // Xử lý mở modal tạo mới
  const handleOpenCreateModal = () => {
    setEditingId(null);
    setFormTitle("");
    setFormCategory("POLICY");
    setFormPriority("NORMAL");
    setFormContent("");
    setFormPinned(false);
    setFormAuthor("Ban Giám Đốc & Công Đoàn");
    setIsCustomAuthor(false);
    setCustomAuthorText("");
    setFormTargetDept("ALL");
    setFormDocNumber("");
    setFormAttachmentUrl("");
    setIsEditorOpen(true);
  };

  // Xử lý mở modal sửa
  const handleOpenEditModal = (ann: CompanyAnnouncement, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(ann.id);
    setFormTitle(ann.title);
    setFormCategory(ann.category);
    setFormPriority(ann.priority);
    setFormContent(ann.content);
    setFormPinned(!!ann.is_pinned);
    const author = ann.author || "Ban Giám Đốc & Công Đoàn";
    if (PRESET_AUTHORS.includes(author)) {
      setFormAuthor(author);
      setIsCustomAuthor(false);
      setCustomAuthorText("");
    } else {
      setFormAuthor("CUSTOM");
      setIsCustomAuthor(true);
      setCustomAuthorText(author);
    }
    setFormTargetDept(ann.target_department || "ALL");
    setFormDocNumber(ann.document_number || "");
    setFormAttachmentUrl(ann.attachment_url || "");
    setIsEditorOpen(true);
  };

  // Lưu thông báo (Tạo hoặc Sửa)
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) {
      alert("Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.");
      return;
    }

    const finalAuthor = isCustomAuthor ? (customAuthorText.trim() || "Ban Giám Đốc") : formAuthor;

    try {
      setIsSubmitting(true);
      if (editingId) {
        const res = await fetch("/api/thong-bao", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingId,
            title: formTitle,
            category: formCategory,
            priority: formPriority,
            content: formContent,
            is_pinned: formPinned,
            author: finalAuthor,
            target_department: formTargetDept,
            document_number: formDocNumber,
            attachment_url: formAttachmentUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Lỗi khi cập nhật");
      } else {
        const res = await fetch("/api/thong-bao", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle,
            category: formCategory,
            priority: formPriority,
            content: formContent,
            author: finalAuthor,
            author_role: user?.role || "SUPER_ADMIN",
            target_department: formTargetDept,
            is_pinned: formPinned,
            document_number: formDocNumber,
            attachment_url: formAttachmentUrl,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Lỗi khi đăng thông báo");
      }

      setIsEditorOpen(false);
      await fetchAnnouncements();
    } catch (err: unknown) {
      alert("Không thể lưu thông báo: " + ((err instanceof Error ? err.message : undefined) || ""));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Xóa thông báo (Admin)
  const handleDeleteAnnouncement = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Bạn có chắc chắn muốn xóa bài thông báo này không?")) return;

    try {
      const res = await fetch(`/api/thong-bao?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Lỗi khi xóa");
      await fetchAnnouncements();
      if (selectedAnn?.id === id) setSelectedAnn(null);
    } catch (err: unknown) {
      alert("Không thể xóa thông báo: " + ((err instanceof Error ? err.message : undefined) || ""));
    }
  };

  // Đếm số lượng theo danh mục
  const counts = {
    ALL: announcements.length,
    IMPORTANT: announcements.filter((a) => a.category === "IMPORTANT" || a.priority === "URGENT").length,
    EVENT: announcements.filter((a) => a.category === "EVENT").length,
    POLICY: announcements.filter((a) => a.category === "POLICY").length,
    GENERAL: announcements.filter((a) => a.category === "GENERAL" && a.priority !== "URGENT").length,
  };

  // Lọc thông báo theo danh mục và từ khóa
  const filteredList = announcements.filter((ann) => {
    const isUrgent = ann.priority === "URGENT" || ann.category === "IMPORTANT";
    let matchCat = true;
    if (selectedCategory === "IMPORTANT") {
      matchCat = isUrgent;
    } else if (selectedCategory === "EVENT") {
      matchCat = ann.category === "EVENT";
    } else if (selectedCategory === "POLICY") {
      matchCat = ann.category === "POLICY";
    } else if (selectedCategory === "GENERAL") {
      matchCat = ann.category === "GENERAL" && !isUrgent;
    }

    const term = searchTerm.trim().toLowerCase();
    const matchSearch =
      !term ||
      ann.title.toLowerCase().includes(term) ||
      ann.content.toLowerCase().includes(term) ||
      ann.author.toLowerCase().includes(term);

    return matchCat && matchSearch;
  });

  const formatTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffHours = Math.floor((now.getTime() - date.getTime()) / (1000 * 3600));
    if (diffHours < 1) return "Vừa xong";
    if (diffHours < 24) return `${diffHours} giờ trước`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Hôm qua";
    if (diffDays < 7) return `${diffDays} ngày trước`;
    return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  };

  const cleanTitle = (title: string) => {
    return title.replace(/^[\p{Emoji}\p{Extended_Pictographic}\s]+/u, "").trim();
  };

  // Ghim hoặc bỏ ghim thông báo nhanh (Admin)
  const handleTogglePin = async (ann: CompanyAnnouncement, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch("/api/thong-bao", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: ann.id, is_pinned: !ann.is_pinned }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || "Lỗi khi đổi trạng thái ghim");
      await fetchAnnouncements();
    } catch (err: unknown) {
      alert("Không thể đổi trạng thái ghim: " + ((err instanceof Error ? err.message : undefined) || ""));
    }
  };

  const handleCopyContact = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedContact(id);
    setTimeout(() => setCopiedContact(null), 2000);
  };

  // Danh sách sự kiện cố định & động trong tuần
  const upcomingEvents: EventItem[] = [
    {
      id: "ev-1",
      title: "Chi trả lương & Đối soát Tạm ứng EWA",
      date: "05",
      month: "T11",
      time: "Trong ngày làm việc",
      location: "Chuyển khoản VietinBank",
      type: "event",
      description: "Kế toán tiền lương hoàn tất lệnh thanh toán chi trả lương tháng qua hệ thống ngân hàng điện tử VietinBank eFast. Tự động đối soát và cấn trừ các khoản tạm ứng EWA thực lĩnh của toàn bộ cán bộ nhân viên.",
      actionLabel: "Kiểm tra Bảng lương",
      actionUrl: "/bang-luong-hang-loat",
    },
    {
      id: "ev-2",
      title: "Hạn nộp Chứng từ Giảm trừ gia cảnh & Đăng ký Người phụ thuộc",
      date: "15",
      month: "T11",
      time: "Trước 17:00",
      location: "Phòng Kế toán & Nhân sự",
      type: "deadline",
      description: "Cán bộ nhân viên hoàn thiện hồ sơ đăng ký người phụ thuộc mới (giảm trừ 4,4 triệu đồng/tháng) và nộp chứng từ đóng bảo hiểm, từ thiện để Kế toán cập nhật mức giảm trừ gia cảnh thuế TNCN tháng 11.",
      actionLabel: "Kiểm tra Thuế TNCN",
      actionUrl: "/tinh-thue-tncn",
    },
    {
      id: "ev-3",
      title: "Hạn chốt bảng công & Đăng ký tăng ca (OT) tháng 11",
      date: "25",
      month: "T11",
      time: "Trước 17:30",
      location: "Cổng ERP Nhân sự",
      type: "deadline",
      description: "Trưởng các bộ phận hoàn tất phê duyệt toàn bộ đơn xin nghỉ phép, bổ sung công và bảng tổng hợp giờ tăng ca (OT) tháng 11/2026 trên hệ thống trước thời điểm đóng sổ.",
      actionLabel: "Duyệt Bảng Chấm Công",
      actionUrl: "/cham-cong",
    },
    {
      id: "ev-4",
      title: "Họp giao ban toàn thể công ty (Townhall T11)",
      date: "30",
      month: "T11",
      time: "09:00 - 10:30",
      location: "Hội trường A & Google Meet",
      type: "meeting",
      description: "Ban Giám Đốc chủ trì phiên họp giao ban toàn thể định kỳ tháng 11: Đánh giá tiến độ kế hoạch quý 4, triển khai phương án kinh doanh và phổ biến quy chế thi đua cuối năm 2026.",
      actionLabel: "Mở Họp Trực Tuyến",
      actionUrl: "https://meet.google.com",
    },
  ];

  const unreadCount = announcements.filter((a) => !readIds.includes(a.id)).length;

  return (
    <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 py-6 font-sans space-y-8">
      {/* 1. HEADER SECTION (Clean, chuyên nghiệp, không viền loè loẹt) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/60 dark:border-blue-800/60 shrink-0 shadow-xs">
            <Megaphone size={22} weight="bold" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Thông Báo &amp; Sự Kiện Công Ty
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 rounded-full border border-blue-200/60 dark:border-blue-800/60">
                Nội bộ
              </span>
            </div>
          </div>
        </div>

        {/* Nút Đăng thông báo mới (Admin) hoặc Bảng trạng thái đọc (Nhân viên) */}
        {canManageAnnouncements ? (
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} weight="bold" />
            <span>Đăng thông báo mới</span>
          </button>
        ) : (
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60 shadow-xs">
              <Bell size={14} weight="bold" className={unreadCount > 0 ? "animate-bounce text-blue-600 dark:text-blue-400" : ""} />
              <span>{unreadCount > 0 ? `${unreadCount} thông báo mới` : "Đã đọc tất cả"}</span>
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllAsRead}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/80 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs transition-colors cursor-pointer"
                title="Đánh dấu tất cả thông báo hiện có là đã đọc"
              >
                <Check size={13} weight="bold" />
                <span>Đã đọc tất cả</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 2. RESPONSIVE 2-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ================= CỘT TRÁI (COL-8): TAB LỌC + TÌM KIẾM + DANH SÁCH THẺ ================= */}
        <div className="lg:col-span-8 space-y-6">
          {/* Thanh Tab Lọc & Ô Tìm Kiếm */}
          <div className="space-y-3.5">
            {/* Shadcn-like Tab Bar */}
            <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 dark:bg-slate-800/80 rounded-xl border border-slate-200/60 dark:border-slate-700/60 overflow-x-auto scrollbar-none">
              {[
                { id: "ALL", label: "Tất cả", count: counts.ALL },
                { id: "IMPORTANT", label: "Khẩn cấp", count: counts.IMPORTANT },
                { id: "EVENT", label: "Sự kiện", count: counts.EVENT },
                { id: "POLICY", label: "Chính sách", count: counts.POLICY },
                { id: "GENERAL", label: "Chung", count: counts.GENERAL },
              ].map((tab) => {
                const isActive = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold tabular-nums ${
                        isActive
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                          : "bg-slate-200/60 dark:bg-slate-700/60 text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Thanh Tìm Kiếm với Icon + Ctrl+K Badge */}
            <div className="relative">
              <input
                ref={searchInputRef}
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm kiếm thông báo theo tiêu đề, nội dung, tác giả..."
                className="w-full pl-9 pr-20 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-all shadow-xs"
              />
              <MagnifyingGlass
                size={16}
                className="absolute left-3 top-2.5 text-slate-400 pointer-events-none"
              />
              <div className="absolute right-2.5 top-2 flex items-center gap-1.5">
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm("")}
                    className="p-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 transition-colors"
                    title="Xóa tìm kiếm"
                  >
                    <X size={14} />
                  </button>
                )}
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded shadow-2xs">
                  Ctrl K
                </kbd>
              </div>
            </div>
          </div>

          {/* Danh Sách Thẻ Thông Báo */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 space-y-3 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-20 bg-slate-200 dark:bg-slate-800 rounded-full"></div>
                    <div className="h-4 w-4 bg-slate-200 dark:bg-slate-800 rounded"></div>
                  </div>
                  <div className="h-4 w-4/5 bg-slate-200 dark:bg-slate-800 rounded"></div>
                  <div className="space-y-1.5">
                    <div className="h-3 w-full bg-slate-100 dark:bg-slate-800/60 rounded"></div>
                    <div className="h-3 w-3/4 bg-slate-100 dark:bg-slate-800/60 rounded"></div>
                  </div>
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-between">
                    <div className="h-3 w-24 bg-slate-200 dark:bg-slate-800 rounded"></div>
                    <div className="h-3 w-16 bg-slate-200 dark:bg-slate-800 rounded"></div>
                  </div>
                </div>
              ))}
            </div>
          ) : filteredList.length === 0 ? (
            <div className="text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-12 flex flex-col items-center gap-3 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
                <Megaphone size={24} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Không tìm thấy thông báo phù hợp
                </p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  {searchTerm
                    ? `Không có kết quả nào chứa từ khóa "${searchTerm}". Bạn hãy thử tìm kiếm bằng từ khóa khác.`
                    : "Hiện tại chưa có thông báo nào trong danh mục đã chọn."}
                </p>
              </div>
              {(searchTerm || selectedCategory !== "ALL") && (
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedCategory("ALL");
                  }}
                  className="mt-2 px-3.5 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors cursor-pointer"
                >
                  Xóa bộ lọc tìm kiếm
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredList.map((ann, index) => {
                const isUrgent = ann.priority === "URGENT" || ann.category === "IMPORTANT";
                const isPinned = !!ann.is_pinned;
                const isHeroCard = filteredList.length % 2 !== 0 && index === 0;
                const isRead = readIds.includes(ann.id);
                const cta = getAnnouncementCTA(ann);

                return (
                  <div
                    key={ann.id}
                    onClick={() => handleOpenAnnDetail(ann)}
                    className={`rounded-2xl border transition-all duration-200 cursor-pointer hover:shadow-md hover:-translate-y-0.5 group relative flex flex-col justify-between ${
                      isHeroCard
                        ? "col-span-1 md:col-span-2 p-5 sm:p-6 bg-gradient-to-br from-amber-50/25 via-white to-blue-50/20 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900/90 border-amber-200/90 dark:border-amber-800/60 shadow-xs"
                        : isUrgent
                        ? "p-5 border-l-4 border-l-rose-500 bg-rose-50/20 dark:bg-rose-950/10 border-slate-200/80 dark:border-slate-800"
                        : isPinned
                        ? "p-5 border-amber-200/80 dark:border-amber-800/60 bg-amber-50/10 dark:bg-amber-950/10"
                        : "p-5 border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div>
                      {/* Top Header: Badge phân loại & Badge Mới & Icon Ghim & Thao tác Admin */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {/* CHỈ GIỮ 1 BADGE "KHẨN CẤP" NẾU LÀ URGENT */}
                          {isUrgent ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                              <WarningCircle size={12} weight="bold" />
                              <span>Khẩn cấp</span>
                            </span>
                          ) : ann.category === "EVENT" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70">
                              <CalendarCheck size={12} weight="bold" />
                              <span>Sự kiện</span>
                            </span>
                          ) : ann.category === "POLICY" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                              <ShieldCheck size={12} weight="bold" />
                              <span>Chính sách</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              <Megaphone size={12} weight="bold" />
                              <span>Thông báo</span>
                            </span>
                          )}

                          {/* Badge "Mới" cho thông báo chưa đọc */}
                          {!isRead && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                              <span>Mới</span>
                            </span>
                          )}
                        </div>

                        {/* Icon Ghim & Nút Admin */}
                        <div className="flex items-center gap-1">
                          {/* Nút Ghim nhanh (Admin) hoặc Badge ghim (User) */}
                          {canManageAnnouncements ? (
                            <button
                              type="button"
                              onClick={(e) => handleTogglePin(ann, e)}
                              title={isPinned ? "Bỏ ghim thông báo này" : "Ghim thông báo này lên đầu"}
                              className={`p-1 rounded-lg transition-colors cursor-pointer ${
                                isPinned
                                  ? "text-amber-500 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-950/50"
                                  : "text-slate-300 dark:text-slate-600 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                              }`}
                            >
                              <PushPin size={15} weight={isPinned ? "fill" : "regular"} className={isPinned ? "rotate-45" : ""} />
                            </button>
                          ) : (
                            isPinned && (
                              <span title="Đã ghim lên đầu" className="text-amber-500 dark:text-amber-400 p-0.5">
                                <PushPin size={14} weight="fill" className="rotate-45" />
                              </span>
                            )
                          )}

                          {canManageAnnouncements && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity ml-1"
                            >
                              <button
                                type="button"
                                onClick={(e) => handleOpenEditModal(ann, e)}
                                title="Sửa thông báo"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <PencilSimple size={15} />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => handleDeleteAnnouncement(ann.id, e)}
                                title="Xóa thông báo"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Trash size={15} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Tiêu đề thẻ (font-semibold, line-clamp-2) */}
                      <h3 className={`font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug ${isHeroCard ? "text-sm sm:text-base font-bold" : "text-sm"}`}>
                        {cleanTitle(ann.title)}
                      </h3>

                      {/* Trích dẫn nội dung (line-clamp-2, text-xs) */}
                      <p className={`text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed ${isHeroCard ? "line-clamp-3 sm:line-clamp-4" : "line-clamp-2"}`}>
                        {ann.content}
                      </p>
                    </div>

                    {/* Footer thẻ: Ngày giờ & Tác giả / Phòng ban & CTA */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 gap-2">
                      <span className="font-medium text-slate-600 dark:text-slate-400 truncate max-w-[180px] sm:max-w-[220px]">
                        {ann.author}
                      </span>
                      <div className="flex items-center gap-2.5 shrink-0">
                        {cta && (
                          <a
                            href={cta.url}
                            onClick={(e) => e.stopPropagation()}
                            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/60 dark:border-blue-800/60 transition-colors"
                          >
                            <span>{cta.label}</span>
                            <ArrowRight size={10} weight="bold" />
                          </a>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock size={12} />
                          <span>{formatTimeAgo(ann.created_at)}</span>
                        </span>
                        {isHeroCard && (
                          <span className="hidden sm:inline-flex items-center gap-0.5 text-xs font-semibold text-blue-600 dark:text-blue-400 group-hover:translate-x-0.5 transition-transform">
                            <span>Xem chi tiết</span>
                            <CaretRight size={12} weight="bold" />
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ================= CỘT PHẢI (COL-4): WIDGET SỰ KIỆN + LIÊN HỆ KHẨN CẤP ================= */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-20">
          {/* WIDGET 1: SỰ KIỆN SẮP DIỄN RA TRONG TUẦN */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <CalendarDots size={16} weight="bold" />
                </div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Sự kiện sắp diễn ra
                </h2>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-full">
                Trong tháng
              </span>
            </div>

            <div className="space-y-3">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  onClick={() => setSelectedEvent(ev)}
                  className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-blue-50/50 dark:hover:bg-slate-800/70 transition-colors border border-transparent hover:border-blue-200/60 dark:hover:border-blue-800/60 cursor-pointer group"
                >
                  {/* Badge ngày tháng số lớn */}
                  <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700/70 flex flex-col items-center justify-center shrink-0">
                    <span className="text-[9px] font-bold text-slate-500 uppercase leading-none">
                      {ev.month}
                    </span>
                    <span className="text-base font-extrabold text-slate-900 dark:text-white leading-none mt-0.5">
                      {ev.date}
                    </span>
                  </div>

                  {/* Thông tin sự kiện */}
                  <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-snug">
                      {ev.title}
                    </h3>
                    <div className="flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Clock size={11} />
                        <span>{ev.time}</span>
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 truncate max-w-[130px]">
                        <MapPin size={11} />
                        <span className="truncate">{ev.location}</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <button
                onClick={() => setIsEventScheduleModalOpen(true)}
                className="w-full py-2 px-3 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50/60 dark:bg-blue-950/40 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <span>Xem tất cả sự kiện công ty</span>
                <CaretRight size={12} weight="bold" />
              </button>
            </div>
          </div>

          {/* WIDGET 2: LIÊN HỆ KHẨN CẤP IT & NHÂN SỰ */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <Headset size={16} weight="bold" />
                </div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Hỗ trợ &amp; Khẩn cấp
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200/60 dark:border-emerald-800/60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Trực ban</span>
              </span>
            </div>

            <div className="space-y-3">
              {/* IT Support */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                    <span>Kỹ thuật &amp; Hạ tầng CNTT</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">24/7</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <a
                    href="tel:02473008888,101"
                    title="Gọi tới Kỹ thuật CNTT"
                    className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (101)</span>
                  </a>
                  <button
                    onClick={() => handleCopyContact("024 7300 8888 (máy lẻ 101)", "it")}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer shadow-2xs ${
                      copiedContact === "it"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 font-semibold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                    }`}
                    title="Sao chép số máy bàn và số máy lẻ"
                  >
                    {copiedContact === "it" ? "Đã chép ✓" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <a
                    href="mailto:it.support@viettax.vn"
                    className="truncate hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    it.support@viettax.vn
                  </a>
                </div>
              </div>

              {/* HR & Payroll Support */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                    <span>Nhân sự &amp; Bảng lương</span>
                  </span>
                  <span className="text-[10px] text-slate-400">08:30 - 18:00</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <a
                    href="tel:02473008888,102"
                    title="Gọi tới Nhân sự & Bảng lương"
                    className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (102)</span>
                  </a>
                  <button
                    onClick={() => handleCopyContact("024 7300 8888 (máy lẻ 102)", "hr")}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer shadow-2xs ${
                      copiedContact === "hr"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 font-semibold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                    }`}
                    title="Sao chép số máy bàn và số máy lẻ"
                  >
                    {copiedContact === "hr" ? "Đã chép ✓" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <a
                    href="mailto:hr.payroll@viettax.vn"
                    className="truncate hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    hr.payroll@viettax.vn
                  </a>
                </div>
              </div>

              {/* Tax & Accounting Support */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                    <span>Kế toán &amp; Quyết toán Thuế</span>
                  </span>
                  <span className="text-[10px] text-slate-400">08:30 - 18:00</span>
                </div>
                <div className="flex items-center justify-between text-xs pt-1">
                  <a
                    href="tel:02473008888,103"
                    title="Gọi tới Kế toán & Thuế"
                    className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1 hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (103)</span>
                  </a>
                  <button
                    onClick={() => handleCopyContact("024 7300 8888 (máy lẻ 103)", "tax")}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors cursor-pointer shadow-2xs ${
                      copiedContact === "tax"
                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 font-semibold"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                    }`}
                    title="Sao chép số máy bàn và số máy lẻ"
                  >
                    {copiedContact === "tax" ? "Đã chép ✓" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <a
                    href="mailto:tax.accounting@viettax.vn"
                    className="truncate hover:text-blue-600 dark:hover:text-blue-400 hover:underline transition-colors"
                  >
                    tax.accounting@viettax.vn
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. MODAL XEM CHI TIẾT THÔNG BÁO (Shadcn Dialog style) */}
      {selectedAnn && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            {/* Header modal */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 flex-wrap">
                {selectedAnn.priority === "URGENT" || selectedAnn.category === "IMPORTANT" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                    <WarningCircle size={12} weight="bold" />
                    <span>Khẩn cấp</span>
                  </span>
                ) : selectedAnn.category === "EVENT" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70">
                    <CalendarCheck size={12} weight="bold" />
                    <span>Sự kiện</span>
                  </span>
                ) : selectedAnn.category === "POLICY" ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                    <ShieldCheck size={12} weight="bold" />
                    <span>Chính sách</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    <Megaphone size={12} weight="bold" />
                    <span>Thông báo</span>
                  </span>
                )}

                {selectedAnn.is_pinned && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                    <PushPin size={11} weight="fill" />
                    <span>Đã ghim</span>
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {canManageAnnouncements && (
                  <button
                    type="button"
                    onClick={(e) => {
                      const ann = selectedAnn;
                      setSelectedAnn(null);
                      handleOpenEditModal(ann, e);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 rounded-lg transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-800/60"
                    title="Chỉnh sửa thông báo này"
                  >
                    <PencilSimple size={14} weight="bold" />
                    <span>Chỉnh sửa</span>
                  </button>
                )}
                <button
                  onClick={() => setSelectedAnn(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Tiêu đề & tác giả */}
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {cleanTitle(selectedAnn.title)}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400 flex-wrap">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {selectedAnn.author}
                </span>
                <span>•</span>
                <span>
                  {new Date(selectedAnn.created_at).toLocaleString("vi-VN", {
                    dateStyle: "full",
                    timeStyle: "short",
                  })}
                </span>
                {selectedAnn.document_number && (
                  <>
                    <span>•</span>
                    <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200/60 dark:border-blue-800/60">
                      Số: {selectedAnn.document_number}
                    </span>
                  </>
                )}
                {selectedAnn.target_department && selectedAnn.target_department !== "ALL" && (
                  <span className="text-[10px] font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60 px-2 py-0.5 rounded-full border border-purple-200/60 dark:border-purple-800/60">
                    Áp dụng: {selectedAnn.target_department === "OFFICE" ? "Khối Văn phòng" : selectedAnn.target_department === "PRODUCTION" ? "Khối Kỹ thuật" : selectedAnn.target_department === "ACCOUNTING" ? "Khối Kế toán" : "Cấp Quản lý"}
                  </span>
                )}
              </div>
            </div>

            {/* Nội dung đầy đủ */}
            <div className="py-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed border-t border-slate-100 dark:border-slate-800">
              {selectedAnn.content}
            </div>

            {selectedAnn.attachment_url && (
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <FileText size={18} weight="bold" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 block truncate">
                      Văn bản / Quyết định đính kèm
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                      {selectedAnn.attachment_url}
                    </span>
                  </div>
                </div>
                <a
                  href={selectedAnn.attachment_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs shrink-0 transition-colors"
                >
                  <span>Mở tệp</span>
                  <ArrowSquareOut size={13} weight="bold" />
                </a>
              </div>
            )}

            {/* Footer hành động: Xác nhận tiếp nhận & CTA & Đóng */}
            {(() => {
              const isAcknowledged = acknowledgedIds.includes(selectedAnn.id);
              const detailCta = getAnnouncementCTA(selectedAnn);

              return (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!canManageAnnouncements && (
                      isAcknowledged ? (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 rounded-xl text-xs font-semibold border border-emerald-200/60 dark:border-emerald-800/60 shadow-2xs">
                          <CheckCircle size={15} weight="fill" className="text-emerald-600 dark:text-emerald-400" />
                          <span>Bạn đã tiếp nhận thông báo này</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAcknowledge(selectedAnn.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer transition-colors"
                        >
                          <CheckCircle size={15} weight="bold" />
                          <span>Tôi đã đọc &amp; tiếp nhận thông báo</span>
                        </button>
                      )
                    )}

                    {detailCta && (
                      <a
                        href={detailCta.url}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors"
                      >
                        <span>{detailCta.label}</span>
                        <ArrowRight size={13} weight="bold" />
                      </a>
                    )}
                  </div>

                  <button
                    onClick={() => setSelectedAnn(null)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors ml-auto"
                  >
                    Đóng
                  </button>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 4. MODAL TẠO / SỬA THÔNG BÁO (DÀNH CHO ADMIN) */}
      {isEditorOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmitForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 rounded-xl">
                  <Megaphone size={18} weight="bold" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingId ? "Chỉnh sửa thông báo / quyết định" : "Ban hành văn bản & thông báo nội bộ"}
                </h3>
              </div>
              <button
                type="button"
                onClick={handleSafeCloseEditor}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3.5 text-xs">
              {/* Tiêu đề */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tiêu đề văn bản / Thông báo *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ví dụ: Quyết định ban hành Quy chế Quản trị Tài chính & Tạm ứng lương năm 2026..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 shadow-2xs"
                />
              </div>

              {/* Hàng 1: Danh mục & Mức độ ưu tiên */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Danh mục văn bản
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setFormCategory(e.target.value as CompanyAnnouncement["category"])
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                  >
                    <option value="POLICY">Chính sách &amp; Quy chế nội bộ</option>
                    <option value="EVENT">Sự kiện &amp; Hoạt động công ty</option>
                    <option value="IMPORTANT">Khẩn cấp &amp; Cảnh báo an toàn</option>
                    <option value="GENERAL">Thông báo hành chính chung</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mức độ ưu tiên
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setFormPriority(e.target.value as CompanyAnnouncement["priority"])
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                  >
                    <option value="NORMAL">Bình thường (Thông báo tiêu chuẩn)</option>
                    <option value="HIGH">Quan trọng (Ưu tiên đọc)</option>
                    <option value="URGENT">Khẩn cấp (Viền đỏ cảnh báo toàn diện)</option>
                  </select>
                </div>
              </div>

              {/* Hàng 2: Đơn vị ban hành & Phạm vi áp dụng */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Đơn vị ban hành
                  </label>
                  <select
                    value={isCustomAuthor ? "CUSTOM" : formAuthor}
                    onChange={(e) => {
                      if (e.target.value === "CUSTOM") {
                        setIsCustomAuthor(true);
                      } else {
                        setIsCustomAuthor(false);
                        setFormAuthor(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                  >
                    <option value="Ban Giám Đốc & Công Đoàn">Ban Giám Đốc &amp; Công Đoàn</option>
                    <option value="Phòng Kế Toán & Tài Chính">Phòng Kế Toán &amp; Tài Chính</option>
                    <option value="Phòng Nhân Sự & Tiền Lương">Phòng Nhân Sự &amp; Tiền Lương</option>
                    <option value="Phòng Kỹ Thuật & IT">Phòng Kỹ Thuật &amp; IT</option>
                    <option value="CUSTOM">Khác (Nhập tùy chỉnh)...</option>
                  </select>
                  {isCustomAuthor && (
                    <input
                      type="text"
                      value={customAuthorText}
                      onChange={(e) => {
                        setCustomAuthorText(e.target.value);
                      }}
                      placeholder="Nhập tên đơn vị ban hành (Ví dụ: Ban Kiểm Soát Nội Bộ)..."
                      className="w-full mt-2 px-3 py-2 bg-white dark:bg-slate-800 border border-blue-300 dark:border-blue-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 text-slate-900 dark:text-slate-100 shadow-2xs animate-in fade-in duration-100"
                    />
                  )}
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phạm vi áp dụng
                  </label>
                  <select
                    value={formTargetDept}
                    onChange={(e) => setFormTargetDept(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
                  >
                    <option value="ALL">Toàn thể công ty (Mặc định)</option>
                    <option value="OFFICE">Khối Văn phòng &amp; Hành chính</option>
                    <option value="PRODUCTION">Khối Kỹ thuật &amp; Sản xuất</option>
                    <option value="ACCOUNTING">Khối Kế toán - Tài chính</option>
                    <option value="MANAGEMENT">Cấp Quản lý &amp; Trưởng bộ phận</option>
                  </select>
                </div>
              </div>

              {/* Hàng 3: Số hiệu văn bản & File đính kèm */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số hiệu quyết định (nếu có)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={formDocNumber}
                      onChange={(e) => setFormDocNumber(e.target.value)}
                      placeholder="Ví dụ: 12/2026/QĐ-TGĐ"
                      className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 shadow-2xs"
                    />
                    <FileText size={15} className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <label className="block font-semibold text-slate-700 dark:text-slate-300">
                      Tài liệu đính kèm (PDF/Drive)
                    </label>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <UploadSimple size={12} weight="bold" />
                      <span>Chọn file từ máy</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </div>
                  <div className="relative">
                    <input
                      type="text"
                      value={formAttachmentUrl}
                      onChange={(e) => setFormAttachmentUrl(e.target.value)}
                      placeholder="Chọn file hoặc dán link https://drive.google.com/..."
                      className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 shadow-2xs"
                    />
                    <Paperclip size={15} className="absolute left-2.5 top-2.5 text-slate-400 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Khối Ghim Tiêu điểm (Toggle Banner) */}
              <label className="flex items-center justify-between p-3 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 cursor-pointer transition-colors hover:bg-amber-50 dark:hover:bg-amber-950/30 select-none">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <PushPin size={16} weight="fill" className="rotate-45" />
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-900 dark:text-white block">
                      Ghim lên vị trí Tiêu điểm (Hero Banner)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                      Ưu tiên hiển thị nổi bật tại vị trí trung tâm đầu trang
                    </span>
                  </div>
                </div>
                <div className="relative inline-flex items-center shrink-0">
                  <input
                    type="checkbox"
                    checked={formPinned}
                    onChange={(e) => setFormPinned(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5.5 bg-slate-200 dark:bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-amber-500"></div>
                </div>
              </label>

              {/* Nội dung thông báo với Thanh công cụ nhanh */}
              <div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Nội dung chi tiết văn bản *
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          formContent.trim() &&
                          !confirm(
                            "Nội dung đang soạn thảo sẽ được thay thế bằng Mẫu Quyết định chuẩn. Bạn có chắc chắn muốn áp dụng mẫu không?"
                          )
                        ) {
                          return;
                        }
                        const template = `Kính gửi: Toàn thể Cán bộ - Nhân viên công ty\n\nCăn cứ Quy chế tổ chức và Điều lệ hoạt động của doanh nghiệp;\n\nĐiều 1: Ban hành quy định...\nĐiều 2: Thời hạn và phạm vi áp dụng...\nĐiều 3: Trách nhiệm thi hành của các bộ phận liên quan.\n\nĐề nghị các Trưởng đơn vị nghiêm túc triển khai thực hiện.`;
                        setFormContent(template);
                      }}
                      className="px-2 py-0.5 text-[10px] font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 rounded-md transition-colors cursor-pointer border border-blue-200/60 dark:border-blue-800/60"
                      title="Chèn khung mẫu quyết định chuẩn"
                    >
                      + Mẫu Quyết định
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormContent((prev) => (prev ? `${prev}\n• ` : "• "))}
                      className="px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer border border-slate-200/60 dark:border-slate-700"
                      title="Thêm gạch đầu dòng"
                    >
                      + Dấu •
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormContent((prev) => (prev ? `${prev}\n1. ` : "1. "))}
                      className="px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer border border-slate-200/60 dark:border-slate-700"
                      title="Đánh số thứ tự"
                    >
                      + Số 1.
                    </button>
                  </div>
                </div>
                <textarea
                  required
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Nhập nội dung thông báo gửi đến toàn thể nhân viên (hỗ trợ xuống dòng, gạch đầu dòng, căn cứ văn bản)..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 leading-relaxed shadow-2xs font-sans"
                ></textarea>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-400">
                * Trường bắt buộc
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSafeCloseEditor}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {isSubmitting ? (
                    <span>Đang lưu...</span>
                  ) : editingId ? (
                    <>
                      <Check size={15} weight="bold" />
                      <span>Cập nhật thay đổi</span>
                    </>
                  ) : (
                    <>
                      <PaperPlaneTilt size={15} weight="bold" />
                      <span>Ban hành thông báo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* MODAL XEM CHI TIẾT SỰ KIỆN DOANH NGHIỆP */}
      {selectedEvent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-md w-full p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            {/* Header modal sự kiện */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex flex-col items-center justify-center border border-blue-200/60 dark:border-blue-800/60 shrink-0">
                  <span className="text-[9px] font-bold uppercase leading-none">{selectedEvent.month}</span>
                  <span className="text-base font-extrabold leading-none mt-0.5">{selectedEvent.date}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                    {selectedEvent.type === "deadline" ? "Hạn chốt" : selectedEvent.type === "meeting" ? "Họp giao ban" : "Sự kiện"}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1 leading-snug">
                    {selectedEvent.title}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Thông tin thời gian & địa điểm */}
            <div className="grid grid-cols-2 gap-3 py-1 text-xs">
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] text-slate-400 block font-medium">Thời gian</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1 mt-0.5">
                  <Clock size={13} className="text-blue-500" />
                  <span>{selectedEvent.time}</span>
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-[10px] text-slate-400 block font-medium">Địa điểm</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1 mt-0.5 truncate" title={selectedEvent.location}>
                  <MapPin size={13} className="text-rose-500 shrink-0" />
                  <span className="truncate">{selectedEvent.location}</span>
                </span>
              </div>
            </div>

            {/* Mô tả chi tiết sự kiện */}
            {selectedEvent.description && (
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50/50 dark:bg-slate-800/30 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                {selectedEvent.description}
              </div>
            )}

            {/* Nút hành động */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                onClick={() => setSelectedEvent(null)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Đóng
              </button>
              {selectedEvent.actionUrl && (
                <a
                  href={selectedEvent.actionUrl}
                  target={selectedEvent.actionUrl.startsWith("http") ? "_blank" : undefined}
                  rel={selectedEvent.actionUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                >
                  <span>{selectedEvent.actionLabel || "Truy cập"}</span>
                  <ArrowSquareOut size={14} weight="bold" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL TOÀN BỘ LỊCH TRÌNH & SỰ KIỆN DOANH NGHIỆP THÁNG 11/2026 */}
      {isEventScheduleModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            {/* Header modal */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center border border-blue-200/60 dark:border-blue-800/60 shrink-0">
                  <CalendarDots size={22} weight="bold" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                    Lịch Trình &amp; Sự Kiện Toàn Doanh Nghiệp
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kế hoạch chi trả lương, hạn chốt nghĩa vụ thuế và các phiên họp giao ban tháng 11/2026
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsEventScheduleModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Danh sách 4 sự kiện chuẩn */}
            <div className="space-y-3.5 my-1">
              {upcomingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:border-blue-200/70 dark:hover:border-blue-800/70 transition-all shadow-2xs"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 flex flex-col items-center justify-center shrink-0 shadow-2xs">
                      <span className="text-[10px] font-bold text-slate-500 uppercase leading-none">{ev.month}</span>
                      <span className="text-lg font-extrabold text-slate-900 dark:text-white leading-none mt-0.5">{ev.date}</span>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                          {ev.type === "deadline" ? "Hạn chốt nghiệp vụ" : ev.type === "meeting" ? "Họp toàn thể" : "Chi trả tài chính"}
                        </span>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {ev.title}
                        </h4>
                      </div>

                      <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 flex-wrap">
                        <span className="flex items-center gap-1 font-medium">
                          <Clock size={13} className="text-blue-500" />
                          <span>{ev.time}</span>
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1 font-medium">
                          <MapPin size={13} className="text-rose-500 shrink-0" />
                          <span>{ev.location}</span>
                        </span>
                      </div>

                      {ev.description && (
                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                          {ev.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {ev.actionUrl && (
                    <div className="sm:self-center shrink-0 pt-2 sm:pt-0">
                      <a
                        href={ev.actionUrl}
                        target={ev.actionUrl.startsWith("http") ? "_blank" : undefined}
                        rel={ev.actionUrl.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors whitespace-nowrap"
                      >
                        <span>{ev.actionLabel || "Truy cập"}</span>
                        <ArrowSquareOut size={13} weight="bold" />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Footer đóng */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setIsEventScheduleModalOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}