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
  Headset,
  PhoneCall,
  EnvelopeSimple,
  Clock,
  MapPin,
  Check,
  CaretRight,
  Sparkle,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";
import { CompanyAnnouncement } from "@/lib/services/announcement-service";

interface EventItem {
  id: string;
  title: string;
  date: string;
  month: string;
  time: string;
  location: string;
  type: "meeting" | "deadline" | "event";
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

  // Modal xem chi tiết
  const [selectedAnn, setSelectedAnn] = useState<CompanyAnnouncement | null>(null);

  // Modal tạo / sửa thông báo (Dành cho Admin)
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCategory, setFormCategory] = useState<"EVENT" | "IMPORTANT" | "POLICY" | "GENERAL">("GENERAL");
  const [formPriority, setFormPriority] = useState<"URGENT" | "HIGH" | "NORMAL">("NORMAL");
  const [formContent, setFormContent] = useState("");
  const [formPinned, setFormPinned] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lắng nghe phím tắt Ctrl+K / Cmd+K để focus tìm kiếm
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "Escape") {
        if (selectedAnn) setSelectedAnn(null);
        else if (isEditorOpen) setIsEditorOpen(false);
        else if (searchTerm) setSearchTerm("");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedAnn, isEditorOpen, searchTerm]);

  // Tải danh sách thông báo từ API
  const fetchAnnouncements = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/announcements", { cache: "no-store" });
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
    setFormCategory("GENERAL");
    setFormPriority("NORMAL");
    setFormContent("");
    setFormPinned(false);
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
    setIsEditorOpen(true);
  };

  // Lưu thông báo (Tạo hoặc Sửa)
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formContent.trim()) {
      alert("Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.");
      return;
    }

    try {
      setIsSubmitting(true);
      if (editingId) {
        const res = await fetch("/api/announcements", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: editingId,
            title: formTitle,
            category: formCategory,
            priority: formPriority,
            content: formContent,
            is_pinned: formPinned,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "Lỗi khi cập nhật");
      } else {
        const res = await fetch("/api/announcements", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle,
            category: formCategory,
            priority: formPriority,
            content: formContent,
            author: user?.full_name || "Ban Giám Đốc",
            author_role: user?.role || "SUPER_ADMIN",
            is_pinned: formPinned,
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
      const res = await fetch(`/api/announcements?id=${id}`, { method: "DELETE" });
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

  const handleCopyContact = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedContact(id);
    setTimeout(() => setCopiedContact(null), 2000);
  };

  // Danh sách sự kiện cố định & động trong tuần
  const upcomingEvents: EventItem[] = [
    {
      id: "ev-1",
      title: "Họp giao ban toàn thể công ty (Townhall)",
      date: "06",
      month: "T10",
      time: "09:00 - 10:30",
      location: "Hội trường A & Google Meet",
      type: "meeting",
    },
    {
      id: "ev-2",
      title: "Hạn chốt bảng công & tăng ca (OT) tháng",
      date: "25",
      month: "T10",
      time: "Trước 17:30",
      location: "Cổng ERP Nhân sự",
      type: "deadline",
    },
    {
      id: "ev-3",
      title: "Chi trả lương & Đối soát Tạm ứng EWA",
      date: "05",
      month: "T11",
      time: "Trong ngày làm việc",
      location: "Chuyển khoản VietinBank",
      type: "event",
    },
  ];

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 font-sans space-y-8">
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
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Kênh cập nhật tin tức, sự kiện, lịch bảo trì và chính sách phúc lợi nội bộ.
            </p>
          </div>
        </div>

        {/* Nút Đăng thông báo mới (Admin) */}
        {canManageAnnouncements && (
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} weight="bold" />
            <span>Đăng thông báo mới</span>
          </button>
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
              {filteredList.map((ann) => {
                const isUrgent = ann.priority === "URGENT" || ann.category === "IMPORTANT";
                const isPinned = !!ann.is_pinned;

                return (
                  <div
                    key={ann.id}
                    onClick={() => setSelectedAnn(ann)}
                    className={`rounded-2xl border transition-all duration-200 p-5 flex flex-col justify-between cursor-pointer hover:shadow-md hover:-translate-y-0.5 group relative ${
                      isUrgent
                        ? "border-l-4 border-l-rose-500 bg-rose-50/20 dark:bg-rose-950/10 border-slate-200/80 dark:border-slate-800"
                        : isPinned
                        ? "border-amber-200/80 dark:border-amber-800/60 bg-amber-50/10 dark:bg-amber-950/10"
                        : "border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div>
                      {/* Top Header: Badge phân loại & Icon Ghim & Thao tác Admin */}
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
                        </div>

                        {/* Icon Ghim & Nút Admin */}
                        <div className="flex items-center gap-1">
                          {isPinned && (
                            <span
                              title="Đã ghim lên đầu"
                              className="text-amber-500 dark:text-amber-400 p-0.5"
                            >
                              <PushPin size={14} weight="fill" className="rotate-45" />
                            </span>
                          )}

                          {canManageAnnouncements && (
                            <div className="flex items-center gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity ml-1">
                              <button
                                onClick={(e) => handleOpenEditModal(ann, e)}
                                title="Sửa thông báo"
                                className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                              >
                                <PencilSimple size={14} />
                              </button>
                              <button
                                onClick={(e) => handleDeleteAnnouncement(ann.id, e)}
                                title="Xóa thông báo"
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Trash size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Tiêu đề thẻ (font-semibold, line-clamp-2) */}
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                        {ann.title}
                      </h3>

                      {/* Trích dẫn nội dung (line-clamp-2, text-xs) */}
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2 leading-relaxed">
                        {ann.content}
                      </p>
                    </div>

                    {/* Footer thẻ: Ngày giờ & Tác giả / Phòng ban */}
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                      <span className="font-medium text-slate-600 dark:text-slate-400 truncate max-w-[140px]">
                        {ann.author}
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        <Clock size={12} />
                        <span>{formatTimeAgo(ann.created_at)}</span>
                      </span>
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
                  <CalendarCheck size={16} weight="bold" />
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
                  className="flex items-start gap-3 p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors border border-transparent hover:border-slate-200/60 dark:hover:border-slate-700/60"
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
                onClick={() => setSelectedCategory("EVENT")}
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
                  <span className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1">
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (101)</span>
                  </span>
                  <button
                    onClick={() => handleCopyContact("02473008888", "it")}
                    className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {copiedContact === "it" ? "Đã chép" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate">it.support@viettax.vn</span>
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
                  <span className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1">
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (102)</span>
                  </span>
                  <button
                    onClick={() => handleCopyContact("02473008888", "hr")}
                    className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {copiedContact === "hr" ? "Đã chép" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate">hr.payroll@viettax.vn</span>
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
                  <span className="text-slate-600 dark:text-slate-300 font-mono font-medium flex items-center gap-1">
                    <PhoneCall size={12} className="text-slate-400" />
                    <span>024 7300 8888 (103)</span>
                  </span>
                  <button
                    onClick={() => handleCopyContact("02473008888", "tax")}
                    className="text-[10px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    {copiedContact === "tax" ? "Đã chép" : "Sao chép"}
                  </button>
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                  <EnvelopeSimple size={12} className="text-slate-400 shrink-0" />
                  <span className="truncate">tax.accounting@viettax.vn</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. MODAL XEM CHI TIẾT THÔNG BÁO (Shadcn Dialog style) */}
      {selectedAnn && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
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
              <button
                onClick={() => setSelectedAnn(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tiêu đề & tác giả */}
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug">
                {selectedAnn.title}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-400">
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
              </div>
            </div>

            {/* Nội dung đầy đủ */}
            <div className="py-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed border-t border-slate-100 dark:border-slate-800">
              {selectedAnn.content}
            </div>

            {/* Footer đóng */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedAnn(null)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. MODAL TẠO / SỬA THÔNG BÁO (DÀNH CHO ADMIN) */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 rounded-xl">
                  <Megaphone size={18} weight="bold" />
                </span>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {editingId ? "Chỉnh sửa thông báo" : "Đăng thông báo nội bộ mới"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3.5 text-xs">
              {/* Tiêu đề */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tiêu đề thông báo *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ví dụ: Kế hoạch du lịch hè toàn công ty năm 2026..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 shadow-2xs"
                />
              </div>

              {/* Danh mục & Mức độ */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Danh mục
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) =>
                      setFormCategory(e.target.value as CompanyAnnouncement["category"])
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="GENERAL">📢 Thông báo chung</option>
                    <option value="EVENT">🎉 Sự kiện công ty</option>
                    <option value="IMPORTANT">⚡ Khẩn cấp / Quan trọng</option>
                    <option value="POLICY">📋 Chính sách &amp; Phúc lợi</option>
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
                    className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100 shadow-2xs focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="NORMAL">Bình thường</option>
                    <option value="HIGH">Quan trọng</option>
                    <option value="URGENT">Khẩn cấp (Viền đỏ cảnh báo)</option>
                  </select>
                </div>
              </div>

              {/* Ghim lên đầu */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={formPinned}
                  onChange={(e) => setFormPinned(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 size-4"
                />
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Ghim thông báo này lên đầu danh sách
                </span>
              </label>

              {/* Nội dung thông báo */}
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nội dung chi tiết *
                </label>
                <textarea
                  required
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Nhập nội dung thông báo gửi đến toàn thể nhân viên (hỗ trợ xuống dòng, gạch đầu dòng)..."
                  className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-900 dark:text-slate-100 leading-relaxed shadow-2xs"
                ></textarea>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl text-xs font-semibold cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? "Đang lưu..." : editingId ? "Cập nhật" : "Đăng thông báo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
