"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Robot as Bot,
  Sparkle as Sparkles,
  PaperPlaneRight as Send,
  X,
  Minus,
  ArrowsOut as Maximize2,
  ArrowCounterClockwise as RotateCcw,
  CircleNotch as Loader2,
  ArrowSquareOut as ExternalLink,
  Question as HelpCircle,
  CaretUp as ChevronUp,
} from "@phosphor-icons/react";
import { useAIChatStore, ChatMessage } from "@/lib/kho-du-lieu/kho-tro-chuyen-ai";
import { useAuth } from "@/hooks/dung-xac-thuc";

import { FormattedMarkdown } from "./dinh-dang-markdown";

export default function AIChatBox() {
  const { user, loading: authLoading } = useAuth();
  const {
    isOpen,
    isMinimized,
    messages,
    inputQuestion,
    isLoading,
    openChat,
    closeChat,
    toggleChat,
    toggleMinimize,
    setInputQuestion,
    sendMessage,
    clearChat,
  } = useAIChatStore();

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Cuộn xuống cuối khi có tin nhắn mới
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  // Focus ô nhập liệu khi mở chat
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, isMinimized]);

  // Bộ câu hỏi gợi ý tư duy sâu
  const samplePrompts = [
    "Tối ưu thuế lương 40tr (1 người phụ thuộc)",
    "Cha mẹ có lương hưu 2.5tr đăng ký NPT được không?",
    "Thưởng Tết 60 triệu tính thuế ra sao?",
    "Tiền OT ban đêm ngày lễ miễn thuế bao nhiêu?",
    "Biểu thuế 5 bậc mới năm 2026?",
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const pathname = usePathname();
  // Không hiển thị Box AI nổi tại trang chat toàn màn hình (/tro-ly-ai), các trang đăng nhập và trang Kiosk QR (/quan-tri/diem-quet-qr)
  if (
    pathname === "/tro-ly-ai" ||
    pathname === "/dang-nhap" ||
    pathname === "/login" ||
    pathname.startsWith("/quan-tri/diem-quet-qr") ||
    pathname.startsWith("/admin/qr-kiosk") ||
    pathname.startsWith("/quan-ly-nhan-su")
  ) {
    return null;
  }

  return (
    <>
      {/* 1. NÚT NỔI TRIGGER (Khi box chat đang đóng) - Thiết kế gọn gàng, không che khuất bảng biểu kế toán */}
      {!isOpen && (
        <div className="ai-chat-fab print:hidden fixed bottom-20 md:bottom-4 right-3 sm:right-4 z-40 animate-in fade-in zoom-in duration-200 opacity-95 hover:opacity-100 transition-opacity">
          <button
            onClick={openChat}
            className="group flex items-center justify-center sm:gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:px-3.5 sm:py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 rounded-full shadow-lg border border-slate-900 dark:border-white select-none cursor-pointer transition-all duration-200"
            title="Mở Trợ lý Pháp lý & Thuế AI VietTax"
            aria-label="Mở Trợ lý Pháp lý & Thuế AI VietTax"
          >
            <div className="relative flex items-center justify-center">
              <Sparkles size={16} className="text-slate-200 dark:text-slate-700 sm:w-4 sm:h-4" />
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-left">
              <span className="text-xs font-semibold tracking-wide">Trợ lý AI</span>
              <span className="px-1.5 py-0.2 text-[8px] font-bold bg-slate-800 dark:bg-slate-200 text-slate-200 dark:text-slate-800 rounded-full">
                Gemini
              </span>
            </div>
          </button>
        </div>
      )}

      {/* 2. CHAT BOX KHI ĐANG MỞ */}
      {isOpen && (
        <div
          className={`print:hidden fixed right-3 sm:right-6 bottom-16 md:bottom-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[440px] transition-all duration-200 ease-out ${
            isMinimized
              ? "h-14 overflow-hidden rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              : "h-[620px] max-h-[calc(100vh-5.5rem)] md:max-h-[calc(100vh-4.5rem)] rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
          }`}
        >
          {/* HEADER CHAT BOX */}
          <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between shrink-0 select-none shadow-xs border-b border-slate-800">
            <div
              className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
              onClick={toggleMinimize}
            >
              <div className="relative p-1.5 bg-slate-800 rounded-xl border border-slate-700">
                <Bot size={18} className="text-white" />
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-400 rounded-full border border-slate-900"></span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-bold truncate">Trợ lý Tư Duy Thuế AI</h3>
                  <span className="px-1.5 py-0.2 text-[9px] font-bold bg-slate-800 text-slate-200 rounded-full border border-slate-700">
                    Studio
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 truncate flex items-center gap-1">
                  <Sparkles size={10} className="text-slate-400 shrink-0" />
                  Gemini Studio · Tư duy pháp lý chuyên sâu
                </p>
              </div>
            </div>

            {/* Các nút điều khiển ở Header */}
            <div className="flex items-center gap-1 shrink-0 ml-2">
              {/* Nút Làm mới hội thoại */}
              <button
                type="button"
                onClick={clearChat}
                title="Làm mới cuộc trò chuyện"
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
              >
                <RotateCcw size={14} />
              </button>

              {/* Nút Chuyển sang Trang OCR đầy đủ */}
              <Link
                href="/tro-ly-ai"
                onClick={closeChat}
                title="Mở trang quét phiếu lương OCR toàn màn hình"
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
              >
                <ExternalLink size={14} />
              </Link>

              {/* Nút Thu nhỏ / Phóng to */}
              <button
                type="button"
                onClick={toggleMinimize}
                title={isMinimized ? "Mở rộng" : "Thu nhỏ"}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
              >
                {isMinimized ? <ChevronUp size={16} /> : <Minus size={16} />}
              </button>

              {/* Nút Đóng */}
              <button
                type="button"
                onClick={closeChat}
                title="Đóng box chat"
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* NỘI DUNG CUỘC TRÒ CHUYỆN (Chỉ hiển thị khi không bị thu nhỏ) */}
          {!isMinimized && (
            <>
              {/* Khu vực tin nhắn cuộn */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50 dark:bg-slate-900/50">
                {messages.map((msg) => {
                  const isUser = msg.role === "user";
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}
                    >
                      {!isUser && (
                        <div className="w-7 h-7 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs border border-slate-700">
                          <Bot size={15} />
                        </div>
                      )}

                      <div
                        className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                          isUser
                            ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-tr-xs"
                            : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 rounded-tl-xs"
                        }`}
                      >
                        <FormattedMarkdown content={msg.content} />
                        
                        <div className="flex items-center justify-between gap-2 mt-2 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                          {!isUser && (
                            <div className="flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-400 font-medium">
                              <Sparkles size={11} className="text-slate-400" />
                              <span>{msg.source === "gemini-studio" ? "Gemini Studio · Tư duy sâu" : "VietTax Tax Engine"}</span>
                            </div>
                          )}
                          <span
                            className={`block text-[10px] ml-auto ${
                              isUser ? "text-slate-300 dark:text-slate-600" : "text-slate-400 dark:text-slate-500"
                            }`}
                          >
                            {msg.timestamp}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex gap-2.5 items-center">
                    <div className="w-7 h-7 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0 shadow-xs border border-slate-700">
                      <Bot size={15} />
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tl-xs px-4 py-2.5 shadow-xs flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin text-slate-600 dark:text-slate-400" />
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Gemini đang tư duy sâu & đối chiếu luật thuế...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* KHU VỰC GỢI Ý NHANH (Quick Prompts Carousel) */}
              <div className="px-3 py-2 bg-slate-100/70 dark:bg-slate-800/60 border-t border-slate-200/70 dark:border-slate-800 shrink-0">
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none text-[11px]">
                  {samplePrompts.map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={isLoading}
                      onClick={() => sendMessage(prompt)}
                      className="whitespace-nowrap px-2.5 py-1 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-600 border border-slate-200/80 dark:border-slate-600 transition-all font-medium disabled:opacity-50 cursor-pointer"
                    >
                      💡 {prompt}
                    </button>
                  ))}
                </div>
              </div>

              {/* KHU VỰC NHẬP LIỆU (Input Footer) */}
              <div className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 shrink-0">
                <div className="flex items-center gap-2">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputQuestion}
                    onChange={(e) => setInputQuestion(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isLoading}
                    placeholder="Hỏi về thuế TNCN, người phụ thuộc, OT..."
                    className="flex-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/30 focus:border-slate-500 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    disabled={!inputQuestion.trim() || isLoading}
                    className="p-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-all shadow-xs shrink-0 flex items-center justify-center cursor-pointer border border-slate-900 dark:border-white"
                    title="Gửi câu hỏi"
                  >
                    <Send size={15} />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1.5 px-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    Chuẩn Luật Thuế TNCN 2026 • 0ms
                  </span>
                  <Link
                    href="/tro-ly-ai"
                    onClick={closeChat}
                    className="text-[10px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:underline flex items-center gap-1 font-medium"
                  >
                    Quét phiếu lương OCR
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
