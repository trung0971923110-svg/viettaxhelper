"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Newspaper,
  Scale,
  RefreshCw,
  Search,
  Sparkles,
  Bot,
  ExternalLink,
  Calendar,
  Building,
  CheckCircle2,
  AlertTriangle,
  Info,
  ArrowRight,
  Calculator,
  ShieldCheck,
  Clock,
  Tag,
  ChevronDown,
  ChevronUp,
  Globe,
  Zap,
  Radio,
  Pause,
  Play,
  Check,
  Copy,
  FileText,
} from "lucide-react";
import {
  TaxNewsItem,
  TaxLegalDoc,
  RealtimeTaxTicker,
  NewsCategory,
  LegalDocCategory,
} from "@/types/tax-news";
import { useAIChatStore } from "@/lib/store/ai-chat-store";

export default function RealtimeTaxInfoPage() {
  const [activeTab, setActiveTab] = useState<"news" | "docs">("news");
  const [newsList, setNewsList] = useState<TaxNewsItem[]>([]);
  const [legalDocs, setLegalDocs] = useState<TaxLegalDoc[]>([]);
  const [ticker, setTicker] = useState<RealtimeTaxTicker | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>("all");
  const [selectedDocCategory, setSelectedDocCategory] = useState<LegalDocCategory>("all");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedNewsId, setExpandedNewsId] = useState<string | null>("news-1");
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [copiedDocId, setCopiedDocId] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<string>("");
  const [newsEngine, setNewsEngine] = useState<string>("Google News Live");
  const [legalDocsEngine, setLegalDocsEngine] = useState<string>("CSDL Pháp luật & Công Báo Live");

  // State tự động cập nhật thời gian thực
  const [autoUpdateEnabled, setAutoUpdateEnabled] = useState(true);
  const [updateInterval, setUpdateInterval] = useState(30); // 30s mặc định
  const [countdown, setCountdown] = useState(30);
  const [syncCount, setSyncCount] = useState(0);
  const [showSyncToast, setShowSyncToast] = useState(false);
  const [syncToastMessage, setSyncToastMessage] = useState("");

  const { openChat, sendMessage } = useAIChatStore();

  // Tải dữ liệu tin tức và văn bản từ API với luồng đồng bộ thời gian thực
  const fetchData = async (
    category = selectedCategory,
    docCategory = selectedDocCategory,
    keyword = searchKeyword,
    isBackground = false
  ) => {
    try {
      if (!isBackground) setIsRefreshing(true);
      const params = new URLSearchParams();
      if (category !== "all") params.append("category", category);
      if (docCategory !== "all") params.append("docCategory", docCategory);
      if (keyword) params.append("keyword", keyword);
      params.append("_t", Date.now().toString()); // Tránh cache trình duyệt

      const res = await fetch(`/api/tax-news?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();

      if (data.news) setNewsList(data.news);
      if (data.legalDocs) setLegalDocs(data.legalDocs);
      if (data.ticker) setTicker(data.ticker);
      if (data.newsEngine) setNewsEngine(data.newsEngine);
      if (data.legalDocsEngine) setLegalDocsEngine(data.legalDocsEngine);

      const nowTime = new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setLastRefreshedAt(nowTime);

      if (isBackground) {
        setSyncCount((prev) => prev + 1);
        setSyncToastMessage(
          `Đã đồng bộ thời gian thực: ${data.news?.length || 0} tin tức & ${data.legalDocs?.length || 0} văn bản luật (${nowTime})`
        );
        setShowSyncToast(true);
        setTimeout(() => setShowSyncToast(false), 2500);
      }
    } catch (error) {
      console.error("Lỗi khi tải dữ liệu luật thuế:", error);
    } finally {
      setIsLoading(false);
      if (!isBackground) setIsRefreshing(false);
    }
  };

  // 1. Tự động đếm ngược và fetch nền liên tục theo chu kỳ thời gian thực
  useEffect(() => {
    if (!autoUpdateEnabled) return;

    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          fetchData(selectedCategory, selectedDocCategory, searchKeyword, true);
          return updateInterval;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [autoUpdateEnabled, updateInterval, selectedCategory, selectedDocCategory, searchKeyword]);

  // 2. Tự động đồng bộ ngay khi người dùng chuyển lại tab (focus) hoặc có kết nối mạng (online)
  useEffect(() => {
    const handleSyncOnActive = () => {
      if (autoUpdateEnabled && document.visibilityState === "visible") {
        fetchData(selectedCategory, selectedDocCategory, searchKeyword, true);
        setCountdown(updateInterval);
      }
    };

    window.addEventListener("focus", handleSyncOnActive);
    window.addEventListener("online", handleSyncOnActive);
    document.addEventListener("visibilitychange", handleSyncOnActive);

    return () => {
      window.removeEventListener("focus", handleSyncOnActive);
      window.removeEventListener("online", handleSyncOnActive);
      document.removeEventListener("visibilitychange", handleSyncOnActive);
    };
  }, [autoUpdateEnabled, updateInterval, selectedCategory, selectedDocCategory, searchKeyword]);

  // Thay đổi chuyên mục tin tức hoặc chuyên mục văn bản -> tự động tải lại
  useEffect(() => {
    fetchData(selectedCategory, selectedDocCategory, searchKeyword);
    setCountdown(updateInterval);
  }, [selectedCategory, selectedDocCategory]);

  const handleManualRefresh = () => {
    fetchData(selectedCategory, selectedDocCategory, searchKeyword, false);
    setCountdown(updateInterval);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData(selectedCategory, selectedDocCategory, searchKeyword);
  };

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedDocId(id);
    setTimeout(() => setCopiedDocId(null), 2000);
  };

  const handleAskAIAboutNews = (title: string) => {
    openChat();
    sendMessage(`Hãy giải thích chi tiết quy định và quyền lợi của người lao động theo thông tin: "${title}"`);
  };

  const handleAskAIAboutDoc = (code: string, title: string) => {
    openChat();
    sendMessage(`Hãy phân tích căn cứ pháp lý và các điểm người nộp thuế cần lưu ý trong văn bản "${code} - ${title}"`);
  };

  const categoryFilters = [
    { id: "all", label: "Tất cả tin tức" },
    { id: "giam-tru-npt", label: "👥 Giảm trừ & NPT" },
    { id: "tien-luong-bhxh", label: "💼 Tiền lương & BHXH" },
    { id: "etax-quyet-toan", label: "📱 eTax & Quyết toán" },
    { id: "hot", label: "🔥 Điểm nóng" },
  ];

  const docCategoryFilters: { id: LegalDocCategory; label: string }[] = [
    { id: "all", label: "Tất cả văn bản" },
    { id: "Luật", label: "📜 Luật" },
    { id: "Nghị quyết", label: "🏛️ Nghị quyết" },
    { id: "Nghị định", label: "📑 Nghị định" },
    { id: "Thông tư", label: "📝 Thông tư" },
    { id: "Công văn", label: "📮 Công văn điều hành" },
  ];

  return (
    <div className="space-y-8 py-6 max-w-6xl mx-auto">
      {/* 1. Header & Live Indicator */}
      <div className="text-center space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200/80 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-semibold shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span>ĐỒNG BỘ PHÁP LUẬT & TIN TỨC THỜI GIAN THỰC</span>
            {lastRefreshedAt && (
              <span className="text-slate-400 dark:text-slate-500 text-[10px] pl-1 border-l border-emerald-300 dark:border-emerald-700">
                {lastRefreshedAt}
              </span>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/70 border border-blue-200/80 dark:border-blue-800/80 text-blue-700 dark:text-blue-300 text-xs font-semibold shadow-2xs">
            <Globe size={13} className="text-blue-500" />
            <span>Tin tức: {newsEngine}</span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-50 dark:bg-purple-950/70 border border-purple-200/80 dark:border-purple-800/80 text-purple-700 dark:text-purple-300 text-xs font-semibold shadow-2xs">
            <Scale size={13} className="text-purple-500" />
            <span>Văn bản: {legalDocsEngine}</span>
          </div>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Thông Tin & Bộ Luật Thuế Việt Nam
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed">
          Cổng thông tin pháp điển hóa chính xác 100% tích hợp Google News Realtime, CSDL Văn bản Pháp luật Quốc gia, Nghị quyết Quốc hội, Nghị định Chính phủ và Thông tư Bộ Tài chính về Thuế TNCN & Tiền lương.
        </p>
      </div>

      {/* Toast thông báo tự động cập nhật nền */}
      {showSyncToast && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-2xl shadow-xl border border-emerald-400/80 flex items-center gap-2.5 text-xs font-bold animate-in slide-in-from-top-3 fade-in duration-200">
          <Zap size={14} className="text-amber-300 animate-pulse" />
          <span>{syncToastMessage}</span>
          <span className="text-[10px] bg-white/25 px-2 py-0.5 rounded-full font-mono">
            Sync #{syncCount}
          </span>
        </div>
      )}

      {/* 2. Thanh Ticker Chỉ số Thuế & Tiền lương Thời gian thực */}
      {ticker && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 dark:from-emerald-950/40 dark:via-slate-800/80 dark:to-slate-900 p-5 rounded-3xl border border-emerald-200/80 dark:border-emerald-800/80 shadow-sm">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 mb-4 pb-3 border-b border-emerald-200/60 dark:border-slate-700/60">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wide">
              <Scale size={16} className="text-emerald-600 dark:text-emerald-400" />
              <span>Chỉ số thuế & mức trần áp dụng chuẩn 2026 (Live Feed)</span>
            </div>

            {/* Cụm điều khiển Tự động cập nhật thời gian thực */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border font-medium ${
                  autoUpdateEnabled
                    ? "bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80 shadow-2xs"
                    : "bg-slate-100 dark:bg-slate-800/60 text-slate-500 border-slate-200 dark:border-slate-700"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {autoUpdateEnabled ? (
                    <>
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </>
                  ) : (
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-slate-400"></span>
                  )}
                </span>
                <span className="text-[11px]">
                  Tự động làm mới: <strong>{autoUpdateEnabled ? `${countdown}s` : "Tắt"}</strong>
                </span>

                <button
                  type="button"
                  onClick={() => setAutoUpdateEnabled(!autoUpdateEnabled)}
                  title={autoUpdateEnabled ? "Tạm dừng tự động cập nhật" : "Bật tự động cập nhật"}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors ml-1"
                >
                  {autoUpdateEnabled ? <Pause size={12} /> : <Play size={12} />}
                </button>
              </div>

              {/* Chọn tần suất cập nhật */}
              <select
                value={updateInterval}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setUpdateInterval(val);
                  setCountdown(val);
                }}
                disabled={!autoUpdateEnabled}
                className="bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-xl px-2 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer disabled:opacity-50"
              >
                <option value={15}>15 giây</option>
                <option value={30}>30 giây</option>
                <option value={60}>60 giây</option>
              </select>

              {/* Nút Làm mới thủ công */}
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs transition-all disabled:opacity-50"
              >
                <RefreshCw size={13} className={isRefreshing ? "animate-spin text-white" : ""} />
                <span>{isRefreshing ? "Đang đồng bộ..." : "Đồng bộ ngay"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 text-left">
            <div className="bg-white/90 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Giảm trừ bản thân
              </span>
              <span className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {ticker.personalDeduction}
              </span>
              <span className="text-[10px] text-slate-400">186 triệu/năm</span>
            </div>

            <div className="bg-white/90 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Người phụ thuộc (NPT)
              </span>
              <span className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block">
                {ticker.dependentDeduction}
              </span>
              <span className="text-[10px] text-slate-400">74.4 triệu/năm/người</span>
            </div>

            <div className="bg-white/90 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Biểu thuế lũy tiến
              </span>
              <span className="text-sm sm:text-base font-extrabold text-teal-600 dark:text-teal-400 mt-0.5 block">
                5 BẬC RÚT GỌN
              </span>
              <span className="text-[10px] text-slate-400">5% đến 35%</span>
            </div>

            <div className="bg-white/90 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-2xs">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                BH Thất nghiệp mới
              </span>
              <span className="text-sm sm:text-base font-extrabold text-blue-600 dark:text-blue-400 mt-0.5 block">
                {ticker.bhtnRate}
              </span>
              <span className="text-[10px] text-slate-400">Luật Việc làm mới</span>
            </div>

            <div className="bg-white/90 dark:bg-slate-800/90 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-700/70 shadow-2xs col-span-2 lg:col-span-1">
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                Lương cơ sở 2026
              </span>
              <span className="text-sm sm:text-base font-extrabold text-purple-600 dark:text-purple-400 mt-0.5 block">
                {ticker.baseSalary}
              </span>
              <span className="text-[10px] text-slate-400">H1: 2.34tr | H2: 2.53tr</span>
            </div>
          </div>
        </div>
      )}

      {/* 3. Chuyển đổi giữa 2 Tab chính */}
      <div className="flex p-1.5 bg-slate-200/80 dark:bg-slate-800 rounded-2xl max-w-md mx-auto text-sm font-bold">
        <button
          onClick={() => setActiveTab("news")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all ${
            activeTab === "news"
              ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Newspaper size={18} />
          <span>Tin Tức Thuế Realtime ({newsList.length})</span>
        </button>

        <button
          onClick={() => setActiveTab("docs")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all ${
            activeTab === "docs"
              ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Scale size={18} />
          <span className="flex items-center gap-1.5">
            <span>Bộ Luật & Văn Bản ({legalDocs.length})</span>
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-500"></span>
            </span>
          </span>
        </button>
      </div>

      {/* 4. TAB 1: DÒNG TIN THỜI SỰ & DIỄN BIẾN PHÁP LUẬT THUẾ */}
      {activeTab === "news" && (
        <div className="space-y-6">
          {/* Thanh tìm kiếm và bộ lọc chuyên mục Tin tức */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="flex gap-1.5 overflow-x-auto w-full md:w-auto pb-1 scrollbar-none">
              {categoryFilters.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id as NewsCategory)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedCategory === cat.id
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Tìm tin tức: lương hưu, thưởng tết, OT..."
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            </form>
          </div>

          {/* Danh sách Tin tức Thuế */}
          <div className="space-y-4">
            {newsList.map((news) => {
              const isExpanded = expandedNewsId === news.id;
              return (
                <div
                  key={news.id}
                  className="bg-white dark:bg-slate-800 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      {news.isLiveGoogleNews && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800 flex items-center gap-1 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
                          Google News Realtime
                        </span>
                      )}
                      {news.impactLevel === "urgent" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300 flex items-center gap-1">
                          <AlertTriangle size={11} /> NÓNG
                        </span>
                      )}
                      {news.impactLevel === "important" && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 flex items-center gap-1">
                          <CheckCircle2 size={11} /> QUAN TRỌNG
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
                        {news.tag}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                      <Clock size={13} />
                      <span>{news.publishedAt}</span>
                    </div>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-snug hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors">
                    {news.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {news.summary}
                  </p>

                  {/* Phần tóm tắt các điểm tác động chính (Key Takeaways) */}
                  <div className="mt-3.5 p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                      <CheckCircle2 size={14} className="text-emerald-600" />
                      Điểm trọng yếu người nộp thuế cần biết:
                    </p>
                    <ul className="space-y-1">
                      {news.keyTakeaways.map((point, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5"
                        >
                          <span className="text-emerald-500 font-bold">•</span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Nội dung chi tiết khi mở rộng */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700/70 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line animate-in fade-in duration-200">
                      {news.content}
                    </div>
                  )}

                  {/* Footer Card */}
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <Building size={13} />
                      <span className="font-medium truncate max-w-xs">{news.source}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      {news.officialUrl && (
                        <a
                          href={news.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1 transition-all"
                        >
                          <ExternalLink size={13} />
                          <span>Xem tin gốc</span>
                        </a>
                      )}

                      <button
                        onClick={() => handleAskAIAboutNews(news.title)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      >
                        <Bot size={14} />
                        <span>Hỏi AI tư vấn</span>
                      </button>

                      <button
                        onClick={() => setExpandedNewsId(isExpanded ? null : news.id)}
                        className="px-3 py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1 transition-colors"
                      >
                        <span>{isExpanded ? "Thu gọn" : "Xem chi tiết"}</span>
                        {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. TAB 2: BỘ LUẬT & VĂN BẢN HIỆN HÀNH (ĐỒNG BỘ LIÊN TỤC VỚI THỜI GIAN THỰC) */}
      {activeTab === "docs" && (
        <div className="space-y-6">
          {/* Banner Thông Tin Đồng Bộ Thời Gian Thực của Bộ Luật & Văn Bản */}
          <div className="bg-gradient-to-r from-purple-50 via-indigo-50 to-slate-50 dark:from-purple-950/40 dark:via-slate-800/80 dark:to-slate-900 p-4 sm:p-5 rounded-3xl border border-purple-200/80 dark:border-purple-800/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 bg-purple-600 text-white rounded-2xl shrink-0 shadow-xs">
                <Scale size={22} />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Hệ Thống Đồng Bộ CSDL Văn Bản Pháp Luật & Công Báo Live
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
                    Đang đồng bộ liên tục
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Tự động tra cứu và đối soát với CSDL Quốc gia, Công báo Chính phủ, Cổng TTĐT Bộ Tài chính và Tổng cục Thuế. Đảm bảo 100% căn cứ pháp lý có hiệu lực chuẩn 2026.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 text-xs font-semibold self-end md:self-center">
              <div className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-purple-700 dark:text-purple-300 flex items-center gap-1.5 shadow-2xs">
                <Clock size={13} />
                <span>Đồng bộ lúc: {lastRefreshedAt}</span>
              </div>
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-1.5 shadow-2xs transition-all disabled:opacity-50"
              >
                <RefreshCw size={13} className={isRefreshing ? "animate-spin text-white" : ""} />
                <span>{isRefreshing ? "Đang đồng bộ..." : "Đồng bộ ngay"}</span>
              </button>
            </div>
          </div>

          {/* Thanh tìm kiếm và bộ lọc chuyên mục Văn bản pháp quy */}
          <div className="flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="flex gap-1.5 overflow-x-auto w-full md:w-auto pb-1 scrollbar-none">
              {docCategoryFilters.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedDocCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    selectedDocCategory === cat.id
                      ? "bg-purple-600 text-white shadow-xs"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200/80 dark:border-slate-700"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSearchSubmit} className="relative w-full md:w-72">
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Tìm số hiệu, tên luật, nghị định, thông tư..."
                className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500/30 focus:border-purple-500"
              />
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
            </form>
          </div>

          {/* Lưới danh sách Văn bản & Bộ luật Thời gian thực */}
          <div className="grid md:grid-cols-2 gap-5">
            {legalDocs.map((doc) => {
              const isExpanded = expandedDocId === doc.id;
              const isCopied = copiedDocId === doc.id;

              return (
                <div
                  key={doc.id}
                  className="bg-white dark:bg-slate-800 rounded-3xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-700/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    {/* Header Card với Real-time Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* Huy hiệu loại văn bản */}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            doc.category === "Luật"
                              ? "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                              : doc.category === "Nghị quyết"
                              ? "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border-rose-200 dark:border-rose-800"
                              : doc.category === "Nghị định"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                              : doc.category === "Thông tư"
                              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                              : "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300 border-teal-200 dark:border-teal-800"
                          }`}
                        >
                          {doc.category}
                        </span>

                        {/* Huy hiệu đồng bộ thời gian thực */}
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          Live Sync
                        </span>

                        {/* Huy hiệu trạng thái hiệu lực */}
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                          {doc.statusText}
                        </span>
                      </div>

                      {/* Nút Sao chép số hiệu văn bản */}
                      <button
                        type="button"
                        onClick={() => handleCopyCode(doc.code, doc.id)}
                        title="Sao chép số hiệu văn bản"
                        className="px-2 py-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-[10px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        {isCopied ? (
                          <>
                            <Check size={11} className="text-emerald-500" />
                            <span className="text-emerald-600 dark:text-emerald-400">Đã chép</span>
                          </>
                        ) : (
                          <>
                            <Copy size={11} />
                            <span>Sao chép</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Số hiệu văn bản (Code) */}
                    <p className="text-xs font-mono font-bold text-purple-700 dark:text-purple-400 flex items-center gap-1">
                      <Tag size={12} className="shrink-0" />
                      <span>{doc.code}</span>
                    </p>

                    {/* Tên văn bản (Title) */}
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1.5 leading-snug hover:text-purple-600 dark:hover:text-purple-400 transition-colors">
                      {doc.title}
                    </h3>

                    {/* Cơ quan ban hành & Ngày hiệu lực */}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                      <div className="flex items-center gap-1">
                        <Building size={12} className="text-slate-400" />
                        <span>{doc.issuer}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Calendar size={12} className="text-slate-400" />
                        <span>Hiệu lực: {doc.effectiveDate}</span>
                      </div>
                    </div>

                    {/* Tóm tắt nội dung */}
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed">
                      {doc.summary}
                    </p>

                    {/* Nội dung trọng yếu tác động */}
                    <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-700/70">
                      <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                        <CheckCircle2 size={13} className="text-emerald-500" />
                        Nội dung trọng yếu tác động:
                      </p>
                      <ul className="space-y-1">
                        {doc.keyChanges.map((change, i) => (
                          <li
                            key={i}
                            className="text-xs text-slate-600 dark:text-slate-400 flex items-start gap-1.5"
                          >
                            <span className="text-emerald-500 font-bold">•</span>
                            <span>{change}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Đối tượng chịu tác động chính */}
                    {doc.impactSubject && (
                      <div className="mt-3 px-3 py-2 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Đối tượng áp dụng:{" "}
                        </span>
                        {doc.impactSubject}
                      </div>
                    )}
                  </div>

                  {/* Footer Card với các hành động thông minh */}
                  <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock size={11} />
                      {doc.syncTimestamp ? `Đồng bộ: ${doc.syncTimestamp}` : `Cập nhật: ${doc.issueDate}`}
                    </span>

                    <div className="flex items-center gap-2">
                      {doc.officialUrl && (
                        <a
                          href={doc.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-semibold flex items-center gap-1 transition-all"
                        >
                          <ExternalLink size={12} />
                          <span>Văn bản gốc</span>
                        </a>
                      )}

                      <button
                        onClick={() => handleAskAIAboutDoc(doc.code, doc.title)}
                        className="px-3 py-1.5 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 text-xs font-semibold flex items-center gap-1.5 transition-all"
                      >
                        <Bot size={13} />
                        <span>Hỏi AI giải thích</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. Banner Chuyển Đổi Nhanh Sang Động Cơ Tính Lương Thực Tế */}
      <div className="bg-gradient-to-r from-emerald-600 to-teal-600 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="space-y-2 text-center md:text-left">
          <h2 className="text-xl sm:text-2xl font-bold">
            Kiểm tra ngay số tiền thuế bạn được giảm theo luật mới!
          </h2>
          <p className="text-emerald-100 text-xs sm:text-sm max-w-xl leading-relaxed">
            Động cơ tính toán 0ms đã tích hợp đầy đủ mức giảm trừ 15.5tr, 6.2tr và biểu thuế 5 bậc mới nhất.
          </p>
        </div>

        <Link
          href="/gross-net"
          className="px-6 py-3.5 bg-white text-emerald-800 hover:bg-emerald-50 font-bold rounded-2xl text-sm transition-all shadow-md shrink-0 flex items-center gap-2 group"
        >
          <Calculator size={18} className="text-emerald-600" />
          <span>Tính Lương Gross ⇄ Net Ngay</span>
          <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
}
