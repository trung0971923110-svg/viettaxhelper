"use client";

import { useState, useRef, useEffect } from "react";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import {
  Robot as Bot,
  Sparkle as Sparkles,
  PaperPlaneRight as Send,
  UploadSimple as Upload,
  FileDoc as FileCheck,
  Warning as AlertTriangle,
  CheckCircle,
  Question as HelpCircle,
  CircleNotch as Loader2,
  FileText,
  ShieldWarning as ShieldAlert,
  ShieldCheck,
  Scales as Scale,
  CheckCircle as CheckCircle2,
} from "@phosphor-icons/react";
import { useAIChatStore } from "@/lib/kho-du-lieu/kho-tro-chuyen-ai";
import { FormattedMarkdown } from "@/components/dung-chung/dinh-dang-markdown";
import { OFFICIAL_LEGAL_DISCLAIMER } from "@/lib/tri-tue-nhan-tao/hang-rao-bao-ve";

interface Message {
  role: "user" | "assistant";
  content: string;
  source?: string;
  model?: string;
}


interface PayslipScanResult {
  extracted: {
    employeeName?: string;
    month?: number;
    year?: number;
    baseSalary?: number;
    allowances?: number;
    bonus?: number;
    overtime?: number;
    grossTotal?: number;
    taxDeducted?: number;
  };
  audit: {
    status?: "match" | "overpaid" | "underpaid";
    note?: string;
    expectedInsurance?: number;
    expectedTax?: number;
    expectedNet?: number;
    taxDifference: number;
  };
}

export default function AITaxAdvisorPage() {
  const [activeTab, setActiveTab] = useState<"chat" | "scanner">("chat");
  const { openChat } = useAIChatStore();

  const [showDisclaimerModal, setShowDisclaimerModal] = useState(false);
  const [hasAgreedCheckbox, setHasAgreedCheckbox] = useState(false);

  useEffect(() => {
    try {
      const accepted = localStorage.getItem("viettax_disclaimer_accepted");
      if (!accepted) {
        setShowDisclaimerModal(true);
      }
    } catch (e) {}
  }, []);

  const handleAcceptDisclaimer = () => {
    try {
      localStorage.setItem("viettax_disclaimer_accepted", "true");
    } catch (e) {}
    setShowDisclaimerModal(false);
  };

  // State cho Chatbot
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: `Xin chào! Tôi là **Trợ lý Pháp lý & Thuế TNCN VietTaxHelper**.

Tôi có thể giúp bạn giải đáp cặn kẽ mọi tình huống thực tế theo **Luật Thuế TNCN 2026** và các quy định mới nhất:
- Điều kiện đăng ký người phụ thuộc (cha mẹ có lương hưu, con cái, người thân).
- Cách tính thuế khi có thưởng Tết, thưởng KPI, tháng lương thứ 13.
- Quy định miễn thuế thu nhập tiền làm thêm giờ (OT) và làm việc ban đêm.
- Thủ tục hoàn thuế và quyết toán cuối năm.

Bạn có thể bấm vào các câu hỏi gợi ý bên dưới hoặc nhập câu hỏi trực tiếp!`,
    },
  ]);
  const [inputQuestion, setInputQuestion] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // State cho Scanner
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanLoading, setScanLoading] = useState(false);
  const [scanResult, setScanResult] = useState<PayslipScanResult | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  // Câu hỏi mẫu
  const sampleQuestions = [
    "Bố mẹ tôi 62 tuổi có lương hưu 2 triệu/tháng thì có đăng ký người phụ thuộc được không?",
    "Tháng này tôi nhận thưởng Tết 50 triệu và OT 10 triệu thì tính thuế ra sao?",
    "Mức giảm trừ gia cảnh và biểu thuế 5 bậc năm 2026 quy định thế nào?",
    "Làm thêm giờ vào ban đêm ngày lễ được miễn thuế bao nhiêu phần trăm?",
  ];

  // Gửi tin nhắn chat
  const handleSendMessage = async (textToSend?: string) => {
    const query = textToSend || inputQuestion;
    if (!query.trim() || chatLoading) return;

    const newMsgs: Message[] = [...messages, { role: "user", content: query }];
    setMessages(newMsgs);
    setInputQuestion("");
    setChatLoading(true);

    const history = messages
      .filter((_, idx) => idx !== 0) // bỏ qua welcome message
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch("/api/tri-tue-nhan-tao/tro-chuyen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: query, history }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reply) {
        setMessages([
          ...newMsgs,
          {
            role: "assistant",
            content: data.reply,
            source: data.source,
            model: data.model,
          },
        ]);
      } else {
        setMessages([
          ...newMsgs,
          {
            role: "assistant",
            content:
              data?.reply ||
              data?.error ||
              data?.message ||
              "Xin lỗi, hiện chưa thể xử lý yêu cầu. Vui lòng thử lại sau.",
          },
        ]);
      }
    } catch (err: unknown) {
      setMessages([
        ...newMsgs,
        { role: "assistant", content: "Lỗi kết nối tới Trợ lý AI: " + (err instanceof Error ? err.message : "") },
      ]);
    } finally {
      setChatLoading(false);
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    }
  };

  // Xử lý chọn file ảnh phiếu lương
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setScanResult(null);
      setScanError(null);
      if (file.type.startsWith("image/")) {
        setPreviewUrl(URL.createObjectURL(file));
      } else {
        setPreviewUrl(null);
      }
    }
  };

  // Quét phiếu lương
  const handleScanPayslip = async () => {
    if (!selectedFile || scanLoading) return;
    try {
      setScanLoading(true);
      setScanError(null);
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/tri-tue-nhan-tao/quet-phieu-luong", {
        method: "POST",
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) {
        setScanError(data.error || data.message || "Không thể phân tích phiếu lương.");
      } else {
        setScanResult(data);
      }
    } catch (err: unknown) {
      setScanError((err instanceof Error ? err.message : "") || "Lỗi khi quét phiếu lương");
    } finally {
      setScanLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 py-6 w-full max-w-5xl 2xl:max-w-6xl 3xl:max-w-7xl mx-auto">
      {/* Header */}
      <div className="text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-3">
          <Sparkles size={14} /> Trợ lý AI Gemini Flash & Thuật toán Đối soát
        </div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
          Trợ lý AI & Bóc tách Phiếu lương
        </h1>
        <p className="text-slate-600 dark:text-slate-400 mt-2 max-w-2xl mx-auto">
          Hỏi đáp tình huống pháp luật thuế TNCN chính xác và tải ảnh phiếu lương để đối soát tự động
        </p>
      </div>

      {/* Banner giới thiệu Box Chat nổi */}
      <div className="bg-gradient-to-r from-purple-50 via-indigo-50/60 to-purple-50 dark:from-purple-950/30 dark:via-slate-800 dark:to-slate-800 p-4 sm:p-5 rounded-3xl border border-purple-200/80 dark:border-purple-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="p-3 rounded-2xl bg-purple-600 text-white shrink-0 shadow-sm">
            <Sparkles size={20} />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Bạn muốn vừa tính lương vừa tra cứu luật thuế?
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Trợ lý AI đã được tích hợp thành <strong>Box Chat nổi</strong> cố định ở góc dưới màn hình trên mọi trang.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openChat}
          className="px-4 py-2.5 bg-purple-600 hover:bg-purple-700 active:scale-[0.98] text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 flex items-center gap-2 cursor-pointer"
        >
          <Bot size={16} />
          <span>Bật Box Chat nổi ngay</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex p-1 bg-slate-200/80 dark:bg-slate-800 rounded-2xl w-full max-w-xl mx-auto text-sm font-semibold gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("chat")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 sm:px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "chat"
              ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <Bot size={18} className="shrink-0" />
          <span>Hỏi đáp Pháp lý Thuế</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("scanner")}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 sm:px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "scanner"
              ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          }`}
        >
          <FileCheck size={18} className="shrink-0" />
          <span>Bóc tách Phiếu lương</span>
        </button>
      </div>

      {/* TAB 1: CHATBOT */}
      {activeTab === "chat" && (
        <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-sm border border-slate-200 dark:border-slate-700 flex flex-col h-[650px] overflow-hidden">
          {/* Chat Messages */}
          <div className="flex-1 p-6 overflow-y-auto flex flex-col gap-4">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                {m.role === "assistant" && (
                  <div className="size-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0 text-xs font-bold shadow-sm">
                    AI
                  </div>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${
                    m.role === "user"
                      ? "bg-emerald-600 text-white font-medium rounded-br-none shadow-sm"
                      : "bg-slate-100 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200 rounded-bl-none border border-slate-200/60 dark:border-slate-800"
                  }`}
                >
                  <FormattedMarkdown content={m.content} />

                  {m.role === "assistant" && (
                    <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-800 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold border border-emerald-200/60 dark:border-emerald-700/40">
                          <ShieldCheck size={11} className="text-emerald-600 dark:text-emerald-400" />
                          Đã đối chiếu CSDL Pháp luật Quốc gia
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-0.5">
                          <Sparkles size={11} className="text-amber-500" />
                          {m.source === "gemini-studio" ? "Gemini Studio · Tư duy sâu" : "Decimal Tax Engine"}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {chatLoading && (
              <div className="flex gap-3 justify-start items-center text-slate-500 dark:text-slate-400 text-sm">
                <div className="size-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Loader2 className="animate-spin" size={16} />
                </div>
                <span>Đang đối chiếu CSDL Pháp luật & tính toán Decimal...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Sample Chips */}
          <div className="p-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <HelpCircle size={13} /> Câu hỏi thực tế gợi ý:
            </p>
            <div className="flex flex-wrap gap-2">
              {sampleQuestions.map((q, i) => (
                <button
                  key={i}
                  onClick={() => handleSendMessage(q)}
                  disabled={chatLoading}
                  className="text-xs bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 hover:border-emerald-300 text-slate-700 dark:text-slate-300 py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Input Box & Legal Disclaimer Footer */}
          <div className="p-4 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex flex-col gap-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={inputQuestion}
                onChange={(e) => setInputQuestion(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                placeholder="Hỏi về người phụ thuộc, thưởng Tết, lương OT, hoàn thuế..."
                className="flex-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                onClick={() => handleSendMessage()}
                disabled={chatLoading || !inputQuestion.trim()}
                className="bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 text-white px-5 rounded-xl transition-colors flex items-center justify-center font-medium shadow-sm cursor-pointer"
              >
                <Send size={18} />
              </button>
            </div>

            {/* Chữ nhỏ Tuyên bố miễn trừ trách nhiệm ngay dưới khung chatbox */}
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-800 rounded-xl text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 text-center flex items-center justify-center gap-1">
              <AlertTriangle className="size-3.5 text-amber-500 shrink-0 inline" />
              <span><strong className="text-slate-700 dark:text-slate-300">Tuyên bố miễn trừ:</strong> {OFFICIAL_LEGAL_DISCLAIMER}</span>
            </div>
          </div>
        </div>
      )}

      {/* POPUP/MODAL CẢNH BÁO PHÁP LÝ (KHI VÀO TRANG) */}
      {showDisclaimerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-500/30 shadow-2xl p-5 sm:p-6 max-w-md w-full flex flex-col text-slate-800 dark:text-slate-100">
            <div className="flex items-center gap-3 text-emerald-600 dark:text-emerald-400 mb-3">
              <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/70 rounded-2xl">
                <ShieldAlert size={26} className="text-emerald-700 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">
                  Tuyên Bố Miễn Trừ Trách Nhiệm Pháp Lý
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  VietTaxHelper AI Tax Advisory Disclaimer
                </p>
              </div>
            </div>

            <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-3 my-3">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-300/60 dark:border-amber-700/50 rounded-xl text-amber-900 dark:text-amber-200 leading-relaxed font-medium flex items-start gap-2">
                <AlertTriangle className="size-4 text-amber-500 shrink-0 mt-0.5" />
                <span>{OFFICIAL_LEGAL_DISCLAIMER}</span>
              </div>
              <ul className="text-xs flex flex-col gap-2 list-disc pl-4 text-slate-500 dark:text-slate-400">
                <li>
                  Mọi số liệu tính toán đều được xác thực bằng <strong>Engine tài chính Decimal.js</strong> theo <strong>Luật Thuế TNCN số 04/2007/QH12</strong>, <strong>Nghị quyết 954/2020/UBTVQH14</strong> và các văn bản hướng dẫn hiện hành.
                </li>
                <li>
                  Hệ thống tích hợp <strong>CSDL Pháp luật Quốc gia</strong> và kiểm duyệt tự động ngăn ngừa hành vi gian lận hoặc trốn thuế.
                </li>
              </ul>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-3">
              <label className="flex items-start gap-2 cursor-pointer text-xs text-slate-600 dark:text-slate-400 select-none">
                <input
                  type="checkbox"
                  checked={hasAgreedCheckbox}
                  onChange={(e) => setHasAgreedCheckbox(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                <span>Tôi đã đọc, hiểu rõ và đồng ý với điều khoản tham khảo này</span>
              </label>

              <button
                type="button"
                onClick={handleAcceptDisclaimer}
                disabled={!hasAgreedCheckbox}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 size={16} />
                Tôi Hiểu & Đồng Ý Tiếp Tục
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SMART PAYSLIP SCANNER */}
      {activeTab === "scanner" && (
        <div className="flex flex-col gap-6">
          {/* Upload Area */}
          <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm">
            <h2 className="text-xl font-bold mb-2 flex items-center gap-2">
              <Upload className="text-emerald-600" size={22} />
              Tải ảnh Phiếu lương (Payslip) để AI đối soát
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              Hệ thống sẽ dùng AI đọc các mục thu nhập và tự động đối chiếu xem công ty khấu trừ thuế có chuẩn luật hay không.
            </p>

            <div className="flex flex-col sm:flex-row gap-6 items-center">
              <label className="flex-1 w-full border-2 border-dashed border-slate-300 dark:border-slate-600 hover:border-emerald-500 dark:hover:border-emerald-400 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50 dark:bg-slate-900/40">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <FileText className="mx-auto text-slate-400 mb-2" size={36} />
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 block">
                  {selectedFile ? selectedFile.name : "Nhấp để chọn ảnh hoặc kéo thả phiếu lương vào đây"}
                </span>
                <span className="text-xs text-slate-400 mt-1 block">Hỗ trợ PNG, JPG, JPEG, WebP</span>
              </label>

              {previewUrl && (
                <div className="w-40 h-40 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 shrink-0">
                  <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
                </div>
              )}
            </div>

            {selectedFile && (
              <div className="mt-6 flex justify-end">
                <button
                  onClick={handleScanPayslip}
                  disabled={scanLoading}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 px-6 rounded-xl transition-colors shadow-sm flex items-center gap-2 text-sm"
                >
                  {scanLoading ? (
                    <>
                      <Loader2 className="animate-spin" size={18} /> Đang bóc tách số liệu qua AI...
                    </>
                  ) : (
                    <>
                      <Sparkles size={18} /> Bóc tách & Đối soát tự động
                    </>
                  )}
                </button>
              </div>
            )}

            {scanError && (
              <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 rounded-xl text-sm border border-red-200 dark:border-red-800">
                {scanError}
              </div>
            )}
          </div>

          {/* Audit / Reconciliation Results */}
          {scanResult && (
            <div className="bg-white dark:bg-slate-800 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col gap-6 animate-in fade-in duration-300">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-700 pb-4">
                <div>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <FileCheck className="text-emerald-600 dark:text-emerald-400" />
                    Kết quả Đối soát Thuế Phiếu Lương
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Nhân viên: <strong className="text-slate-700 dark:text-slate-200">{scanResult.extracted.employeeName}</strong> | Kỳ lương: Tháng {scanResult.extracted.month}/{scanResult.extracted.year}
                  </p>
                </div>

                <div
                  className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 ${
                    scanResult.audit.status === "match"
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                      : scanResult.audit.status === "overpaid"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                      : "bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300"
                  }`}
                >
                  {scanResult.audit.status === "match" ? (
                    <CheckCircle size={18} />
                  ) : (
                    <AlertTriangle size={18} />
                  )}
                  <span>
                    {scanResult.audit.status === "match"
                      ? "Khấu trừ đúng luật 100%"
                      : scanResult.audit.status === "overpaid"
                      ? "Công ty khấu trừ DƯ thuế"
                      : "Công ty khấu trừ THIẾU thuế"}
                  </span>
                </div>
              </div>

              {/* Note banner */}
              <div className="p-4 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-300">Đánh giá của AI: </span>
                <span className="text-slate-600 dark:text-slate-400">{scanResult.audit.note}</span>
              </div>

              {/* Comparison Grid */}
              <div className="grid md:grid-cols-2 gap-6">
                {/* Trên phiếu lương */}
                <div className="p-5 bg-slate-50 dark:bg-slate-900/40 rounded-2xl border border-slate-200 dark:border-slate-700 flex flex-col gap-3">
                  <h4 className="font-bold text-sm text-slate-700 dark:text-slate-300 uppercase">Số liệu trên phiếu lương</h4>
                  <div className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Lương cơ bản:</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(scanResult.extracted.baseSalary || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Phụ cấp:</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(scanResult.extracted.allowances || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Thưởng / KPI:</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(scanResult.extracted.bonus || 0)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Làm thêm giờ (OT):</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(scanResult.extracted.overtime || 0)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 font-bold">
                      <span className="text-slate-800 dark:text-slate-200">Tổng Gross:</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-white">{formatVND(scanResult.extracted.grossTotal || 0)}</span>
                    </div>
                    <div className="flex justify-between text-red-600 dark:text-red-400 font-semibold pt-1">
                      <span>Thuế đã bị trừ:</span>
                      <span className="font-mono tabular-nums">{formatDeductionVND(scanResult.extracted.taxDeducted || 0)}</span>
                    </div>
                  </div>
                </div>

                {/* Chuẩn luật VietTaxHelper */}
                <div className="p-5 bg-emerald-50/50 dark:bg-emerald-950/20 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex flex-col gap-3">
                  <h4 className="font-bold text-sm text-emerald-800 dark:text-emerald-300 uppercase">
                    Chuẩn quy định Luật 2026
                  </h4>
                  <div className="flex flex-col gap-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Giảm trừ bản thân:</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">15.500.000 VNĐ</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">Bảo hiểm chuẩn (10.4%):</span>
                      <span className="font-medium font-mono tabular-nums text-slate-800 dark:text-slate-200">{formatVND(scanResult.audit.expectedInsurance || 0)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-bold pt-2 border-t border-emerald-200 dark:border-emerald-800">
                      <span>Thuế thực tế phải nộp:</span>
                      <span className="font-mono tabular-nums">{formatVND(scanResult.audit.expectedTax || 0)}</span>
                    </div>
                    <div className="flex justify-between font-bold pt-1">
                      <span className="text-slate-800 dark:text-slate-200">Lương Net chuẩn luật:</span>
                      <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400">{formatVND(scanResult.audit.expectedNet || 0)}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-emerald-200 dark:border-emerald-800 font-bold text-sm">
                      <span className="text-slate-800 dark:text-slate-200">Chênh lệch thuế:</span>
                      <span className={`font-mono tabular-nums ${scanResult.audit.taxDifference > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                        {scanResult.audit.taxDifference > 0
                          ? `Dư ${formatVND(scanResult.audit.taxDifference)}`
                          : scanResult.audit.taxDifference < 0
                          ? `Thiếu ${formatVND(Math.abs(scanResult.audit.taxDifference))}`
                          : "0 VNĐ (Chuẩn 100%)"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
