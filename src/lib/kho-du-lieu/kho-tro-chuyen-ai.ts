import { create } from "zustand";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  model?: string;
  source?: string;
}

interface AIChatState {
  isOpen: boolean;
  isMinimized: boolean;
  messages: ChatMessage[];
  inputQuestion: string;
  isLoading: boolean;

  // Actions
  openChat: () => void;
  closeChat: () => void;
  toggleChat: () => void;
  toggleMinimize: () => void;
  setInputQuestion: (text: string) => void;
  sendMessage: (queryText?: string) => Promise<void>;
  clearChat: () => void;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome-1",
  role: "assistant",
  content: `Xin chào! Tôi là **Trợ lý Thuế & Tiền lương VietTaxHelper** 🤖.

Tôi sẵn sàng hỗ trợ bạn ngay trong lúc bạn đang thao tác trên trang web:
- 📌 Kiểm tra điều kiện giảm trừ người phụ thuộc (cha mẹ có lương hưu, con cái đi học).
- 📌 Cách tính thuế khi có thưởng Tết, thưởng KPI, tháng lương 13.
- 📌 Quy định miễn thuế thu nhập làm thêm giờ (OT ban đêm, ngày lễ).
- 📌 Biểu thuế 5 bậc rút gọn và lộ trình lương cơ sở 2026.

Hãy bấm vào câu hỏi gợi ý hoặc nhập câu hỏi của bạn bên dưới nhé!`,
  timestamp: "Vừa xong",
};

export const useAIChatStore = create<AIChatState>((set, get) => ({
  isOpen: false,
  isMinimized: false,
  messages: [INITIAL_MESSAGE],
  inputQuestion: "",
  isLoading: false,

  openChat: () => set({ isOpen: true, isMinimized: false }),
  closeChat: () => set({ isOpen: false }),
  toggleChat: () =>
    set((state) => ({
      isOpen: !state.isOpen,
      isMinimized: false,
    })),
  toggleMinimize: () => set((state) => ({ isMinimized: !state.isMinimized })),
  setInputQuestion: (text: string) => set({ inputQuestion: text }),

  sendMessage: async (queryText?: string) => {
    const text = (queryText !== undefined ? queryText : get().inputQuestion).trim();
    if (!text || get().isLoading) return;

    const userMsg: ChatMessage = {
      id: "user-" + Date.now(),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
    };

    set((state) => ({
      messages: [...state.messages, userMsg],
      inputQuestion: "",
      isLoading: true,
      isOpen: true,
      isMinimized: false,
    }));

    const currentMessages = get().messages;
    const history = currentMessages
      .filter((m) => m.id !== "welcome-1")
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    try {
      const res = await fetch("/api/tri-tue-nhan-tao/tro-chuyen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();

      const botReply: ChatMessage = {
        id: "bot-" + Date.now(),
        role: "assistant",
        content:
          data.reply ||
          "Xin lỗi, hiện chưa thể xử lý yêu cầu. Vui lòng thử lại sau.",
        timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
        model: data.model,
        source: data.source,
      };

      set((state) => ({
        messages: [...state.messages, botReply],
        isLoading: false,
      }));
    } catch (err: unknown) {
      const errorMsg: ChatMessage = {
        id: "err-" + Date.now(),
        role: "assistant",
        content: "⚠️ Lỗi kết nối tới Trợ lý AI: " + ((err instanceof Error ? err.message : undefined) || "Không thể phản hồi lúc này."),
        timestamp: new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
      };
      set((state) => ({
        messages: [...state.messages, errorMsg],
        isLoading: false,
      }));
    }
  },

  clearChat: () =>
    set({
      messages: [
        {
          ...INITIAL_MESSAGE,
          id: "welcome-" + Date.now(),
        },
      ],
      inputQuestion: "",
      isLoading: false,
    }),
}));
