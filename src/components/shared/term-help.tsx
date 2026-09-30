"use client";

import { useState, useRef, useEffect } from "react";
import { Question as HelpCircle, X, Info, Sparkle as Sparkles, Lightbulb, BookOpen } from "@phosphor-icons/react";

export type KnownTerm =
  | "GROSS"
  | "NET"
  | "NPT"
  | "OT"
  | "EWA"
  | "OCR"
  | "KPI"
  | "PIT"
  | "ETAX"
  | "BHXH"
  | "BHYT"
  | "BHTN"
  | "BATCH";

interface TermData {
  term: string;
  nameVi: string;
  nameEn: string;
  description: string;
  formula?: string;
  example: string;
  tip?: string;
}

const GLOSSARY_DICTIONARY: Record<KnownTerm, TermData> = {
  GROSS: {
    term: "Gross",
    nameVi: "Lương Gross (Tổng thu nhập trước thuế)",
    nameEn: "Gross Salary",
    description:
      "Là tổng thu nhập mà công ty chi trả cho bạn hàng tháng trước khi trừ các khoản Bảo hiểm bắt buộc (10.4%) và Thuế TNCN.",
    formula: "Gross = Lương cơ bản + Phụ cấp + Thưởng",
    example:
      "Ví dụ: Nếu hợp đồng thỏa thuận lương Gross là 25.000.000đ, công ty sẽ trừ 10.4% tiền bảo hiểm (2.600.000đ) và thuế TNCN (nếu có), số tiền bạn thực tế nhận vào tài khoản sẽ khoảng 22 triệu đồng.",
    tip: "Nên đàm phán hợp đồng theo lương Gross để được công ty đóng mức bảo hiểm cao nhất, giúp hưởng tối đa quyền lợi ốm đau, thai sản, trợ cấp thất nghiệp và lương hưu sau này.",
  },
  NET: {
    term: "Net",
    nameVi: "Lương Net (Số tiền thực nhận về tay)",
    nameEn: "Net Salary / Take-home Pay",
    description:
      "Là số tiền thực tế được chuyển khoản vào tài khoản ngân hàng của bạn hàng tháng sau khi công ty đã trừ hết các khoản Bảo hiểm bắt buộc và Thuế TNCN.",
    formula: "Net = Gross - Tiền bảo hiểm (10.4%) - Thuế TNCN",
    example:
      "Ví dụ: Bạn thỏa thuận lương Net 20.000.000đ thì mỗi tháng bạn nhận đúng 20 triệu vào tài khoản, toàn bộ phần thuế và bảo hiểm do công ty tính toán và nộp thay bạn.",
    tip: "Khi nhận lương Net, hãy kiểm tra xem công ty có đóng bảo hiểm trên mức lương thỏa thuận thực tế hay chỉ đóng ở mức lương tối thiểu vùng.",
  },
  NPT: {
    term: "NPT",
    nameVi: "Người Phụ Thuộc (NPT)",
    nameEn: "Tax Dependent",
    description:
      "Là người mà bạn có nghĩa vụ nuôi dưỡng trực tiếp (con cái dưới 18 tuổi, con đi học đại học, cha mẹ già ngoài tuổi lao động) và đã đăng ký mã số thuế để được tính giảm trừ khi tính thuế TNCN.",
    formula: "Năm 2026: Giảm trừ 6.200.000 VNĐ/tháng cho mỗi người phụ thuộc",
    example:
      "Ví dụ: Nếu bạn nuôi 1 con nhỏ và 1 mẹ già không có lương hưu (tổng 2 NPT), mỗi tháng bạn được trừ: 15.5tr (bản thân) + 12.4tr (2 NPT) = 27.9 triệu đồng trước khi bắt đầu tính thuế.",
    tip: "Lưu ý quan trọng: Nếu cha mẹ đang có lương hưu từ trên 1 triệu đồng/tháng thì KHÔNG được đăng ký làm người phụ thuộc. Cơ quan thuế liên thông dữ liệu với BHXH sẽ truy thu và phạt nếu kê khai sai.",
  },
  OT: {
    term: "OT",
    nameVi: "Làm Thêm Giờ (Overtime - OT)",
    nameEn: "Overtime Pay",
    description:
      "Là khoản tiền lương người lao động nhận được khi làm việc ngoài giờ tiêu chuẩn quy định (tăng ca ban đêm, làm vào ngày nghỉ hàng tuần hoặc ngày lễ, Tết).",
    formula: "Ngày thường: 150% • Ngày nghỉ tuần: 200% • Ngày lễ Tết: 300%",
    example:
      "Ví dụ: Lương 1 giờ bình thường là 100.000đ. Làm thêm ngày lễ được trả 300.000đ/giờ. Khi đó: 100.000đ tính thuế bình thường, còn 200.000đ tiền phụ trội được MIỄN THUẾ TNCN 100%.",
    tip: "Nhắc nhở bộ phận kế toán bóc tách riêng phần phụ trội OT để không bị khấu trừ thuế oan.",
  },
  EWA: {
    term: "EWA",
    nameVi: "Tạm Ứng Lương Linh Hoạt (EWA)",
    nameEn: "Earned Wage Access",
    description:
      "Mô hình cho phép người lao động nhận trước một phần tiền lương tương ứng với số ngày công đã làm việc thực tế trong tháng mà không cần đợi đến kỳ nhận lương cuối tháng.",
    formula: "Hạn mức an toàn khuyến nghị: Tối đa 50% - 70% số tiền lương tích lũy theo ngày công",
    example:
      "Ví dụ: Lương tháng 22 triệu (tương đương 1 triệu/ngày công). Sau 10 ngày làm việc thực tế, bạn đã tích lũy được 10 triệu lương và có thể rút ngay 5 - 7 triệu để trang trải viện phí khẩn cấp.",
    tip: "Giải pháp an toàn giúp tránh vay lãi nóng hoặc tín dụng đen khi có nhu cầu chi tiêu đột xuất giữa tháng.",
  },
  OCR: {
    term: "OCR",
    nameVi: "Nhận Dạng & Bóc Tách Phiếu Lương Bằng AI (OCR)",
    nameEn: "Optical Character Recognition",
    description:
      "Công nghệ thị giác máy tính AI tự động đọc ảnh chụp phiếu lương (Payslip) giấy hoặc ảnh màn hình, tự trích xuất các con số (lương cơ bản, phụ cấp, bảo hiểm, thuế) thành dữ liệu số để kiểm tra tính đúng sai.",
    example:
      "Ví dụ: Bạn chỉ cần chụp ảnh phiếu lương của công ty và tải lên, hệ thống sẽ đối soát xem kế toán có khấu trừ dư hay thiếu tiền thuế của bạn hay không.",
    tip: "Chụp ảnh phiếu lương rõ nét, đủ ánh sáng và không bị mờ mép để AI nhận diện chuẩn xác nhất.",
  },
  KPI: {
    term: "KPI",
    nameVi: "Thưởng Hiệu Suất Công Việc (KPI)",
    nameEn: "Key Performance Indicator Bonus",
    description:
      "Khoản tiền thưởng trả thêm cho người lao động khi hoàn thành hoặc vượt các chỉ tiêu công việc được giao.",
    example:
      "Ví dụ: Tháng này bạn đạt chỉ tiêu doanh số và được thưởng KPI 10 triệu đồng. Khoản này sẽ gộp vào thu nhập tháng để tính thuế TNCN nhưng không phải trích đóng bảo hiểm.",
    tip: "Tiền thưởng nhận dồn vào tháng Tết hoặc cuối quý có thể khiến bậc thuế nhảy cao, nhưng cuối năm quyết toán sẽ được chia đều để hoàn lại tiền thuế nộp thừa.",
  },
  PIT: {
    term: "PIT",
    nameVi: "Thuế Thu Nhập Cá Nhân (TNCN)",
    nameEn: "Personal Income Tax (PIT)",
    description:
      "Khoản thuế trực thu bắt buộc người có thu nhập chịu thuế phải nộp vào ngân sách Nhà nước theo luật định sau khi đã trừ các khoản bảo hiểm và giảm trừ gia cảnh.",
    formula: "Thu nhập tính thuế = Thu nhập chịu thuế - Các khoản bảo hiểm - Giảm trừ gia cảnh",
    example:
      "Năm 2026 áp dụng biểu thuế 5 bậc mới rút gọn: Bậc 1 (5% cho thu nhập đến 10 triệu), Bậc 2 (10%), Bậc 3 (20%), Bậc 4 (30%), Bậc 5 (35%).",
    tip: "Cá nhân có thu nhập từ nhiều nguồn phải tự làm quyết toán thuế vào cuối năm trước ngày 30/04.",
  },
  ETAX: {
    term: "eTax",
    nameVi: "Thuế Điện Tử (eTax Mobile)",
    nameEn: "Electronic Tax Mobile Application",
    description:
      "Ứng dụng chính thức của Tổng cục Thuế Việt Nam trên điện thoại, liên thông tài khoản VNeID để kê khai, nộp thuế và nhận tiền hoàn thuế trực tuyến.",
    example:
      "Ví dụ: Bạn có thể cài eTax Mobile trên điện thoại để kiểm tra số thuế công ty đã nộp thay mình và tự làm thủ tục xin hoàn thuế mà không cần đến cơ quan thuế.",
    tip: "Đăng nhập eTax Mobile bằng tài khoản Định danh điện tử VNeID mức 2 để mọi thông tin quyết toán được điền tự động 100%.",
  },
  BHXH: {
    term: "BHXH",
    nameVi: "Bảo Hiểm Xã Hội (8% NLĐ đóng)",
    nameEn: "Social Insurance",
    description:
      "Quỹ bảo hiểm bảo đảm thay thế hoặc bù đắp một phần thu nhập của người lao động khi bị giảm hoặc mất thu nhập do ốm đau, thai sản, tai nạn lao động, hưu trí hoặc tử tuất.",
    example:
      "Ví dụ: Lương đóng bảo hiểm là 15 triệu -> Hàng tháng bạn trích 8% = 1.200.000đ đóng vào quỹ BHXH.",
    tip: "Khoản tiền đóng bảo hiểm được trừ 100% khỏi thu nhập trước khi tính thuế TNCN.",
  },
  BHYT: {
    term: "BHYT",
    nameVi: "Bảo Hiểm Y Tế (1.5% NLĐ đóng)",
    nameEn: "Health Insurance",
    description:
      "Chế độ bảo hiểm bắt buộc để chăm sóc sức khỏe, hỗ trợ chi trả tiền thuốc men và viện phí khi khám chữa bệnh tại các bệnh viện.",
    example:
      "Ví dụ: Lương đóng bảo hiểm 15 triệu -> Bạn trích đóng 1.5% = 225.000đ/tháng.",
    tip: "Tích hợp thẻ BHYT trực tiếp vào ứng dụng VNeID và VssID để đi khám bệnh không cần mang thẻ giấy.",
  },
  BHTN: {
    term: "BHTN",
    nameVi: "Bảo Hiểm Thất Nghiệp (0.9% theo luật mới)",
    nameEn: "Unemployment Insurance",
    description:
      "Chế độ bù đắp một phần thu nhập cho người lao động khi bị mất việc làm, hỗ trợ học nghề và tìm kiếm việc làm mới.",
    formula: "Tỷ lệ đóng mới: 0.9% tiền lương tháng đóng bảo hiểm (Luật Việc làm mới)",
    example:
      "Khi mất việc, bạn được hưởng trợ cấp thất nghiệp hàng tháng bằng 60% mức bình quân tiền lương của 6 tháng liền kề trước khi nghỉ việc.",
    tip: "Nộp hồ sơ bảo hiểm thất nghiệp trong vòng 3 tháng kể từ ngày chấm dứt hợp đồng lao động.",
  },
  BATCH: {
    term: "Batch Excel",
    nameVi: "Tính Lương Hàng Loạt (Batch Payroll)",
    nameEn: "Batch Payroll Calculation",
    description:
      "Tính năng dành cho phòng nhân sự và kế toán doanh nghiệp, cho phép tải lên file Excel chứa hàng trăm nhân viên và tính toán tự động toàn bộ tiền lương, bảo hiểm và thuế TNCN trong vài giây.",
    example:
      "Công ty có 200 nhân sự chỉ cần tải file Excel mẫu lên, hệ thống sẽ tính ra chính xác từng khoản giảm trừ và xuất ngược lại file Excel kết quả chi tiết.",
    tip: "Sử dụng đúng định dạng mẫu file Excel do VietTaxHelper cung cấp để tránh lỗi cột dữ liệu.",
  },
};

interface TermHelpProps {
  term: KnownTerm;
  customLabel?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export default function TermHelp({
  term,
  customLabel,
  size = "sm",
  className = "",
}: TermHelpProps) {
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLElement>(null);

  const data = GLOSSARY_DICTIONARY[term];

  // Đóng popover khi nhấn Escape hoặc click bên ngoài
  useEffect(() => {
    if (!isOpen) return;

    const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        buttonRef.current &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  if (!data) return null;

  const sizeClasses =
    size === "lg"
      ? "w-5 h-5 text-[11px]"
      : size === "md"
      ? "w-4 h-4 text-[10px]"
      : "w-3.5 h-3.5 text-[9px]";

  return (
    <span className={`inline-flex items-center align-middle relative ml-1 select-none ${className}`}>
      {/* Ô tròn có dấu chấm hỏi ở giữa */}
      <span
        ref={buttonRef}
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            setIsOpen(!isOpen);
          }
        }}
        aria-label={`Giải thích thuật ngữ ${data.term}`}
        title={`Bấm để xem giải thích thuật ngữ ${data.term}`}
        className={`rounded-full inline-flex items-center justify-center font-black transition-all duration-200 cursor-pointer shadow-2xs ${sizeClasses} ${
          isOpen
            ? "bg-emerald-600 text-white ring-2 ring-emerald-400 scale-110"
            : "bg-slate-200 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 hover:bg-emerald-500 hover:text-white hover:scale-110"
        }`}
      >
        ?
      </span>

      {/* Popover Chú Thích Chi Tiết Cho Người Chưa Biết */}
      {isOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-modal="true"
          className="absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] p-4 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 text-left animate-in zoom-in-95 duration-150 backdrop-blur-xl"
        >
          {/* Header Popover */}
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold text-xs shrink-0">
                ?
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  {data.nameVi}
                </h4>
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold truncate">
                  Thuật ngữ: {data.nameEn}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsOpen(false);
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Đóng chú thích"
            >
              <X size={14} />
            </button>
          </div>

          {/* Nội dung giải thích dễ hiểu */}
          <div className="mt-3 space-y-2.5 text-xs">
            {/* Định nghĩa cơ bản */}
            <div>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed font-normal">
                {data.description}
              </p>
            </div>

            {/* Công thức tính toán (nếu có) */}
            {data.formula && (
              <div className="p-2 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-800 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                <span className="font-sans font-bold text-slate-500 dark:text-slate-400 block text-[10px]">
                  📌 Công thức / Quy định:
                </span>
                {data.formula}
              </div>
            )}

            {/* Ví dụ minh họa thực tế */}
            <div className="p-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-xl border border-emerald-100 dark:border-emerald-800/60 text-slate-700 dark:text-slate-300">
              <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1 text-[11px] mb-1">
                <Lightbulb size={12} className="text-amber-500" />
                Ví dụ minh họa dễ hiểu:
              </span>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                {data.example}
              </p>
            </div>

            {/* Lời khuyên hữu ích */}
            {data.tip && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 flex items-start gap-1">
                <span className="text-amber-500 font-bold shrink-0">💡 Mẹo:</span>
                <span>{data.tip}</span>
              </div>
            )}
          </div>

          {/* Tam giác mũi tên trỏ vào nút */}
          <div className="absolute top-full left-1/2 -translate-x-1/2 w-0 h-0 border-x-6 border-x-transparent border-t-6 border-t-white dark:border-t-slate-900 drop-shadow-xs" />
        </div>
      )}
    </span>
  );
}
