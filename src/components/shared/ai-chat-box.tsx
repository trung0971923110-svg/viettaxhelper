"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Sparkles,
  Send,
  X,
  Minus,
  Maximize2,
  RotateCcw,
  Loader2,
  ExternalLink,
  HelpCircle,
  ChevronUp,
} from "lucide-react";
import { useAIChatStore, ChatMessage } from "@/lib/store/ai-chat-store";

// Format cơ bản Markdown (bold, headers, bullets)
function FormattedMessage({ text }: { text: string }) {
  const lines = text.split("\n");

  return (
    <div className="space-y-1.5 text-xs sm:text-sm leading-relaxed">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={idx} className="h-1" />;
        }

        // Header ###
        if (trimmed.startsWith("### ") || trimmed.startsWith("## ")) {
          const headerText = trimmed.replace(/^###?\s*/, "");
          return (
            <p
              key={idx}
              className="font-bold text-slate-900 dark:text-white pt-1 text-xs sm:text-sm flex items-center gap-1.5"
            >
              {formatInlineStyles(headerText)}
            </p>
          );
        }

        // Bullet point - hoặc +
        if (trimmed.startsWith("- ") || trimmed.startsWith("+ ") || trimmed.startsWith("* ")) {
          const bulletText = trimmed.substring(2);
          return (
            <div key={idx} className="flex items-start gap-1.5 pl-1.5">
              <span className="text-emerald-500 font-bold">•</span>
              <span className="flex-1">{formatInlineStyles(bulletText)}</span>
            </div>
          );
        }

        // Dòng thông thường
        return <p key={idx}>{formatInlineStyles(line)}</p>;
      })}
    </div>
  );
}

// Xử lý in đậm **text**
function formatInlineStyles(text: string) {
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

export default function AIChatBox() {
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

  // Bộ câu hỏi gợi ý nhanh
  const samplePrompts = [
    "Cha mẹ có lương hưu được giảm trừ không?",
    "Thưởng Tết 50 triệu tính thuế ra sao?",
    "Tiền OT ban đêm ngày nghỉ miễn thuế bao nhiêu?",
    "Biểu thuế 5 bậc mới năm 2026?",
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      {/* 1. NÚT NỔI TRIGGER (Khi box chat đang đóng) */}
      {!isOpen && (
        <div className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 animate-in fade-in zoom-in duration-200">
          <button
            onClick={openChat}
            className="group flex items-center gap-2.5 px-4 py-3 sm:px-5 sm:py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-500 text-white rounded-full shadow-lg shadow-emerald-600/30 hover:shadow-xl hover:shadow-emerald-500/40 hover:scale-105 active:scale-95 transition-all duration-200 border border-emerald-400/30"
            title="Mở Trợ lý Pháp lý & Thuế AI VietTax"
          >
            <div className="relative">
              <Sparkles size={20} className="animate-pulse text-amber-300" />
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-400 rounded-full border-2 border-emerald-600"></span>
            </div>
            <div className="flex flex-col text-left">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold tracking-wide">Trợ lý AI</span>
                <span className="px-1.5 py-0.2 text-[9px] font-extrabold bg-white/20 text-white rounded-full">
                  2026
                </span>
              </div>
              <span className="text-[10px] text-emerald-100 hidden sm:block -mt-0.5">
                Hỏi đáp Thuế 0ms
              </span>
            </div>
          </button>
        </div>
      )}

      {/* 2. CHAT BOX KHI ĐANG MỞ */}
      {isOpen && (
        <div
          className={`fixed right-3 sm:right-6 bottom-3 sm:bottom-6 z-50 w-[calc(100vw-1.5rem)] sm:w-[420px] transition-all duration-200 ease-out ${
            isMinimized
              ? "h-14 overflow-hidden rounded-2xl shadow-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
              : "h-[580px] max-h-[calc(100vh-4.5rem)] rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
          }`}
        >
          {/* HEADER CHAT BOX */}
          <div className="px-4 py-3 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white flex items-center justify-between shrink-0 select-none shadow-sm">
            <div
              className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0"
              onClick={toggleMinimize}
            >
              <div className="relative p-1.5 bg-white/15 rounded-xl border border-white/20">
                <Bot size={18} className="text-white" />
                <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-300 rounded-full border border-emerald-700"></span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-xs sm:text-sm font-bold truncate">Trợ lý Pháp lý & Thuế AI</h3>
                  <span className="px-1.5 py-0.2 text-[9px] font-extrabold bg-amber-400 text-slate-900 rounded-full">
                    2026
                  </span>
                </div>
                <p className="text-[10px] text-emerald-100 truncate">
                  Tư vấn trực tiếp khi đang thao tác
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
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors"
              >
                <RotateCcw size={14} />
              </button>

              {/* Nút Chuyển sang Trang OCR đầy đủ */}
              <Link
                href="/tro-ly-ai"
                onClick={closeChat}
                title="Mở trang quét phiếu lương OCR toàn màn hình"
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors"
              >
                <ExternalLink size={14} />
              </Link>

              {/* Nút Thu nhỏ / Phóng to */}
              <button
                type="button"
                onClick={toggleMinimize}
                title={isMinimized ? "Mở rộng" : "Thu nhỏ"}
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors"
              >
                {isMinimized ? <ChevronUp size={16} /> : <Minus size={16} />}
              </button>

              {/* Nút Đóng */}
              <button
                type="button"
                onClick={closeChat}
                title="Đóng box chat"
                className="p-1.5 text-white/80 hover:text-white hover:bg-white/15 rounded-lg transition-colors"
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
                        <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                          <Bot size={15} />
                        </div>
                      )}

                      <div
                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                          isUser
                            ? "bg-emerald-600 text-white rounded-tr-xs"
                            : "bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700/80 rounded-tl-xs"
                        }`}
                      >
                        <FormattedMessage text={msg.content} />
                        <span
                          className={`block text-[10px] mt-1 text-right ${
                            isUser ? "text-emerald-100/80" : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          {msg.timestamp}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Loading indicator */}
                {isLoading && (
                  <div className="flex gap-2.5 items-center">
                    <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Bot size={15} />
                    </div>
                    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tl-xs px-4 py-2.5 shadow-xs flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin text-emerald-600 dark:text-emerald-400" />
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                        Trợ lý AI đang tra cứu luật thuế...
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
                      className="whitespace-nowrap px-2.5 py-1 rounded-xl bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-600 border border-slate-200/80 dark:border-slate-600 transition-all font-medium disabled:opacity-50"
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
                    className="flex-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => sendMessage()}
                    disabled={!inputQuestion.trim() || isLoading}
                    className="p-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-xl transition-all shadow-xs shrink-0 flex items-center justify-center"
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
                    className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 font-medium"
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
