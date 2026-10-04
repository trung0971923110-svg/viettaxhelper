"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Megaphone,
  Bell,
  Sparkle,
  WarningCircle,
  CalendarCheck,
  FileText,
  Plus,
  Trash,
  PencilSimple,
  PushPin,
  CheckCircle,
  X,
  MagnifyingGlass,
  ArrowLeft,
  Users,
  ShieldCheck,
  Funnel,
} from "@phosphor-icons/react";
import { useAuth } from "@/hooks/use-auth";
import { CompanyAnnouncement } from "@/lib/services/announcement-service";
import Link from "next/link";

export default function AnnouncementsPage() {
  const { user, isAdmin, isSuperAdmin } = useAuth();
  const canManageAnnouncements = isAdmin || isSuperAdmin;

  const [announcements, setAnnouncements] = useState<CompanyAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchTerm, setSearchTerm] = useState("");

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
        // Cập nhật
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
        // Tạo mới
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

  // Lọc thông báo theo danh mục và từ khóa
  const filteredList = announcements.filter((ann) => {
    const matchCat = selectedCategory === "ALL" || ann.category === selectedCategory;
    const matchSearch =
      ann.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ann.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      ann.author.toLowerCase().includes(searchTerm.toLowerCase());
    return matchCat && matchSearch;
  });

  const getCategoryBadge = (cat: string) => {
    switch (cat) {
      case "EVENT":
        return {
          label: "Sự kiện",
          bg: "bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800",
          icon: CalendarCheck,
        };
      case "IMPORTANT":
        return {
          label: "Khẩn cấp",
          bg: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800",
          icon: WarningCircle,
        };
      case "POLICY":
        return {
          label: "Chính sách & Chế độ",
          bg: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800",
          icon: ShieldCheck,
        };
      default:
        return {
          label: "Thông báo chung",
          bg: "bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700",
          icon: Megaphone,
        };
    }
  };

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

  return (
    <div className="w-full space-y-6 pb-20 md:pb-10 font-sans">
      {/* 1. HEADER SECTION */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="p-2.5 bg-gradient-to-tr from-blue-600 to-indigo-600 text-white rounded-2xl shadow-md shadow-blue-500/20">
              <Megaphone size={24} weight="bold" />
            </span>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Thông Báo &amp; Sự Kiện Công Ty</span>
                <span className="px-2 py-0.5 text-xs font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 rounded-full border border-blue-200 dark:border-blue-800">
                  Nội Bộ
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Kênh cập nhật tin tức, sự kiện, lịch bảo trì và chính sách phúc lợi từ Ban Giám Đốc đến toàn thể nhân viên.
              </p>
            </div>
          </div>
        </div>

        {/* NÚT ĐĂNG THÔNG BÁO MỚI (CHỈ ADMIN / SUPER ADMIN) */}
        {canManageAnnouncements && (
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 active:scale-95 text-white rounded-xl text-sm font-bold shadow-md shadow-blue-600/25 transition-all cursor-pointer shrink-0"
          >
            <Plus size={18} weight="bold" />
            <span>Đăng thông báo mới</span>
          </button>
        )}
      </div>

      {/* 2. THANH TÌM KIẾM & BỘ LỌC DANH MỤC */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        {/* Lọc danh mục */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
          {[
            { id: "ALL", label: "Tất cả" },
            { id: "EVENT", label: "🎉 Sự kiện" },
            { id: "IMPORTANT", label: "⚡ Khẩn cấp" },
            { id: "POLICY", label: "📋 Chính sách" },
            { id: "GENERAL", label: "📢 Chung" },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat.id
                  ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Tìm kiếm */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tiêu đề, nội dung..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
          />
          <MagnifyingGlass size={15} className="absolute left-3 top-2.5 text-slate-400" />
        </div>
      </div>

      {/* 3. DANH SÁCH THÔNG BÁO DẠNG THẺ (CARD-BASED) */}
      {loading ? (
        <div className="py-20 text-center text-slate-400 text-sm flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
          <span>Đang tải danh sách thông báo nội bộ...</span>
        </div>
      ) : filteredList.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 flex items-center justify-center mb-2">
            <Megaphone size={28} />
          </div>
          <p className="text-base font-bold text-slate-800 dark:text-slate-200">
            Chưa có thông báo nào trong mục này
          </p>
          <p className="text-xs text-slate-400 max-w-md">
            Khi công ty có sự kiện hoặc thông tin quan trọng mới, Ban Giám Đốc sẽ đăng tại đây để nhân viên cập nhật.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredList.map((ann) => {
            const badge = getCategoryBadge(ann.category);
            const BadgeIcon = badge.icon;
            return (
              <div
                key={ann.id}
                onClick={() => setSelectedAnn(ann)}
                className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all p-5 flex flex-col justify-between cursor-pointer hover:shadow-lg hover:border-blue-400 dark:hover:border-blue-600 group relative ${
                  ann.is_pinned
                    ? "border-blue-300 dark:border-blue-800/80 bg-gradient-to-b from-blue-50/30 to-white dark:from-blue-950/20 dark:to-slate-900"
                    : "border-slate-200/80 dark:border-slate-800"
                }`}
              >
                <div>
                  {/* Hàng nhãn phân loại & ghim & thao tác admin */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${badge.bg}`}
                      >
                        <BadgeIcon size={12} weight="bold" />
                        <span>{badge.label}</span>
                      </span>

                      {ann.priority === "URGENT" && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-red-600 text-white animate-pulse">
                          KHẨN CẤP
                        </span>
                      )}

                      {ann.is_pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          <PushPin size={11} weight="fill" />
                          <span>Ghim</span>
                        </span>
                      )}
                    </div>

                    {/* Nút Sửa / Xóa cho Admin */}
                    {canManageAnnouncements && (
                      <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => handleOpenEditModal(ann, e)}
                          title="Sửa thông báo"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <PencilSimple size={15} />
                        </button>
                        <button
                          onClick={(e) => handleDeleteAnnouncement(ann.id, e)}
                          title="Xóa thông báo"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Trash size={15} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Tiêu đề */}
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 leading-snug">
                    {ann.title}
                  </h3>

                  {/* Trích đoạn nội dung */}
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-3 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>
                </div>

                {/* Footer thông tin người đăng & ngày */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[150px]">
                    {ann.author}
                  </span>
                  <span>{formatTimeAgo(ann.created_at)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. MODAL XEM CHI TIẾT THÔNG BÁO */}
      {selectedAnn && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            {/* Header modal */}
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                    getCategoryBadge(selectedAnn.category).bg
                  }`}
                >
                  {getCategoryBadge(selectedAnn.category).label}
                </span>
                {selectedAnn.priority === "URGENT" && (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-red-600 text-white">
                    KHẨN CẤP
                  </span>
                )}
                {selectedAnn.is_pinned && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                    <PushPin size={11} weight="fill" />
                    <span>Đã ghim</span>
                  </span>
                )}
              </div>
              <button
                onClick={() => setSelectedAnn(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tiêu đề & tác giả */}
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-snug">
                {selectedAnn.title}
              </h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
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
            <div className="py-2 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed border-t border-slate-100 dark:border-slate-800">
              {selectedAnn.content}
            </div>

            {/* Nút đóng */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setSelectedAnn(null)}
                className="px-5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL TẠO / SỬA THÔNG BÁO (DÀNH CHO ADMIN) */}
      {isEditorOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitForm}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-2 bg-blue-100 dark:bg-blue-950 text-blue-600 rounded-xl">
                  <Megaphone size={20} weight="bold" />
                </span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {editingId ? "Chỉnh sửa thông báo" : "Đăng thông báo nội bộ mới"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex flex-col gap-3.5 text-xs">
              {/* Tiêu đề */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tiêu đề thông báo *
                </label>
                <input
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="Ví dụ: Lịch nghỉ mát toàn công ty năm 2026..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Danh mục & Mức độ */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Danh mục
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormCategory(e.target.value as CompanyAnnouncement["category"])}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100"
                  >
                    <option value="GENERAL">📢 Thông báo chung</option>
                    <option value="EVENT">🎉 Sự kiện công ty</option>
                    <option value="IMPORTANT">⚡ Khẩn cấp / Quan trọng</option>
                    <option value="POLICY">📋 Chính sách &amp; Phúc lợi</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Mức độ ưu tiên
                  </label>
                  <select
                    value={formPriority}
                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFormPriority(e.target.value as CompanyAnnouncement["priority"])}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium text-slate-900 dark:text-slate-100"
                  >
                    <option value="NORMAL">Bình thường</option>
                    <option value="HIGH">Quan trọng</option>
                    <option value="URGENT">Khẩn cấp (Hiện cảnh báo đỏ)</option>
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
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Ghim thông báo này lên đầu danh sách
                </span>
              </label>

              {/* Nội dung thông báo */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nội dung chi tiết *
                </label>
                <textarea
                  required
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Nhập nội dung thông báo gửi đến toàn thể nhân viên (hỗ trợ xuống dòng, gạch đầu dòng)..."
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-medium focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-100 leading-relaxed"
                ></textarea>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="px-4 py-2 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-xl font-semibold cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-600/25 cursor-pointer disabled:opacity-50"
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
