"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  Calculator,
  ShieldCheck,
  Info,
  CheckCircle,
  DownloadSimple,
  Copy,
  Receipt,
  Printer,
  ArrowsLeftRight,
  UserCheck,
  User,
  Warning as AlertTriangle,
  Building,
  ClipboardText,
  IdentificationCard,
  IdentificationBadge,
  Briefcase,
  Hash,
  Scales,
  BookOpenText,
  CreditCard,
  Money,
  CheckSquare,
  WarningOctagon,
  Eye,
  X,
  Bank,
  Check,
  Plus,
  Trash,
} from "@phosphor-icons/react";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import Decimal from "decimal.js";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";

// Cấu trúc bản ghi thù lao CTV lưu trong phiên làm việc
interface CasualRecord {
  id: string;
  payeeName: string;
  payeeIdNumber: string;
  payeeTaxCode: string;
  serviceDescription: string;
  gross: number;
  taxRatePercent: number;
  taxAmount: number;
  netPayout: number;
  paymentMethod: "bank_transfer" | "cash";
  payeeBankAccount?: string;
  payeeBankName?: string;
  hasCommitment08: boolean;
  createdAt: string;
}

// Danh sách ngân hàng thương mại phổ biến tại Việt Nam
const VIETNAM_BANKS = [
  "Vietcombank (Ngoại thương)",
  "Techcombank (Kỹ thương)",
  "BIDV (Đầu tư & Phát triển)",
  "VietinBank (Công thương)",
  "MB Bank (Quân đội)",
  "VPBank (Việt Nam Thịnh Vượng)",
  "ACB (Á Châu)",
  "TPBank (Tiên Phong)",
  "Sacombank (Sài Gòn Thương Tín)",
  "HDBank (Phát triển TP.HCM)",
  "VIB (Quốc tế)",
  "Agribank (Nông nghiệp)",
  "SHB (Sài Gòn - Hà Nội)",
  "MSB (Hàng hải)",
  "OCB (Phương Đông)"
];

// Hàm chuyển số thành chữ chuẩn ngữ pháp Kế toán Việt Nam
function docSoThanhChu(so: number): string {
  if (so === 0) return "Không đồng";
  const chuSo = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
  const donViNho = ["", "nghìn", "triệu", "tỷ"];

  const n = Math.abs(Math.round(so));
  if (n === 0) return "Không đồng";

  const doc3So = (baso: number, docDu: boolean) => {
    const tram = Math.floor(baso / 100);
    const chuc = Math.floor((baso % 100) / 10);
    const donvi = baso % 10;
    let s = "";

    if (tram > 0 || docDu) {
      s += chuSo[tram] + " trăm ";
    }
    if (chuc > 1) {
      s += chuSo[chuc] + " mươi ";
      if (donvi === 1) s += "mốt ";
      else if (donvi === 5) s += "lăm ";
      else if (donvi > 0) s += chuSo[donvi] + " ";
    } else if (chuc === 1) {
      s += "mười ";
      if (donvi === 5) s += "lăm ";
      else if (donvi > 0) s += chuSo[donvi] + " ";
    } else if (chuc === 0 && donvi > 0) {
      if (tram > 0 || docDu) s += "lẻ ";
      s += chuSo[donvi] + " ";
    }
    return s;
  };

  const blocks: number[] = [];
  let temp = n;
  while (temp > 0) {
    blocks.push(temp % 1000);
    temp = Math.floor(temp / 1000);
  }

  let result = "";
  for (let i = blocks.length - 1; i >= 0; i--) {
    const val = blocks[i];
    if (val > 0) {
      const read3 = doc3So(val, i < blocks.length - 1);
      result += read3 + (donViNho[i] ? donViNho[i] + " " : "");
    }
  }

  result = result.trim();
  if (result.length > 0) {
    return result.charAt(0).toUpperCase() + result.slice(1) + " đồng chẵn";
  }
  return "Không đồng";
}

export default function CasualTaxPage() {
  const [contractAmount, setContractAmount] = useState<number>(5_000_000);
  const [residencyStatus, setResidencyStatus] = useState<"resident" | "non-resident">("resident");
  const [hasCommitment08, setHasCommitment08] = useState<boolean>(false);
  const [paymentType, setPaymentType] = useState<"gross" | "net">("gross");
  const [paymentMethod, setPaymentMethod] = useState<"bank_transfer" | "cash">("bank_transfer");
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedCalculation, setCopiedCalculation] = useState<boolean>(false);
  const [copiedNet, setCopiedNet] = useState<boolean>(false);
  const [copiedJournal, setCopiedJournal] = useState<boolean>(false);
  const [showCommitmentModal, setShowCommitmentModal] = useState<boolean>(false);

  // Thông tin đối tượng nhận tiền (Cộng tác viên / Chuyên gia vụ việc)
  const [payeeName, setPayeeName] = useState<string>("Nguyễn Văn An");
  const [payeeIdNumber, setPayeeIdNumber] = useState<string>("001099123456");
  const [payeeTaxCode, setPayeeTaxCode] = useState<string>("8549123890");
  const [serviceDescription, setServiceDescription] = useState<string>("Thù lao tư vấn kỹ thuật & giải pháp phần mềm");
  const [payeeBankAccount, setPayeeBankAccount] = useState<string>("19036789123456");
  const [payeeBankName, setPayeeBankName] = useState<string>("Techcombank - Chi nhánh Cầu Giấy");

  // Quản lý Sổ theo dõi thù lao CTV trong tháng (Admin Batch Payroll)
  const [savedRecords, setSavedRecords] = useState<CasualRecord[]>([]);
  const [justSaved, setJustSaved] = useState<boolean>(false);

  // Quản lý Modal In ấn chứng từ kế toán chuyên nghiệp
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [activePrintTab, setActivePrintTab] = useState<"payment_voucher" | "commitment_08">("payment_voucher");

  // In chứng từ qua Isolated Iframe Engine (Chống trang trắng 100% trong Chrome & Foxit)
  const handlePrintDocument = (elementId: string) => {
    const printElement = document.getElementById(elementId);
    if (!printElement) {
      window.print();
      return;
    }

    const oldIframe = document.getElementById("casual-tax-print-iframe");
    if (oldIframe) {
      oldIframe.remove();
    }

    const iframe = document.createElement("iframe");
    iframe.id = "casual-tax-print-iframe";
    iframe.style.position = "fixed";
    iframe.style.top = "0";
    iframe.style.left = "0";
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.zIndex = "-99999";
    iframe.style.opacity = "0.01";
    iframe.style.pointerEvents = "none";
    iframe.style.border = "none";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    const styleSheets = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
      .map((el) => el.outerHTML)
      .join("\n");

    const cloned = printElement.cloneNode(true) as HTMLElement;
    cloned.querySelectorAll("[class*='print:hidden'], button").forEach((el) => el.remove());

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${activePrintTab === "payment_voucher" ? (paymentMethod === "bank_transfer" ? "Bang_Ke_Chuyen_Khoan_Thu_Lao" : "Phieu_Chi_Thu_Lao") : "Ban_Cam_Ket_08"}_${payeeTaxCode || "CTV"}</title>
        ${styleSheets}
        <style>
          @page {
            size: A4 portrait;
            margin: 8mm 10mm;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            box-sizing: border-box !important;
            animation: none !important;
            transition: none !important;
          }
          html, body {
            background-color: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
            font-family: var(--font-be-vietnam-pro), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
            font-size: 11.5px !important;
            line-height: 1.4 !important;
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
          }
          .print-wrapper {
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 8px 12px !important;
            background: #ffffff !important;
            color: #0f172a !important;
          }
          .print-break-inside-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .font-mono {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace !important;
          }
        </style>
      </head>
      <body>
        <div class="print-wrapper">
          ${cloned.innerHTML}
        </div>
      </body>
      </html>
    `);
    doc.close();

    const runPrint = () => {
      try {
        if (!iframe.contentWindow) return;
        iframe.contentWindow.focus();
        iframe.contentWindow.onafterprint = () => {
          setTimeout(() => {
            try {
              if (document.body.contains(iframe)) {
                iframe.remove();
              }
            } catch {}
          }, 500);
        };
        iframe.contentWindow.print();
      } catch (err) {
        console.error("Print error:", err);
        window.print();
      }
    };

    setTimeout(runPrint, 350);
  };

  // Tính toán số học tài chính chuẩn Decimal.js
  const result = useMemo(() => {
    const rawAmt = Math.max(0, contractAmount || 0);
    const amountD = new Decimal(rawAmt);
    const thresholdD = new Decimal(TAX_RULES.CASUAL_INCOME.WITHHOLDING_THRESHOLD);

    // 1. Nếu không cư trú: Khấu trừ 20% bất kể số tiền bao nhiêu
    if (residencyStatus === "non-resident") {
      const rateD = new Decimal(TAX_RULES.CASUAL_INCOME.NON_RESIDENT_RATE);
      if (paymentType === "gross") {
        const taxD = amountD.times(rateD).round();
        const netD = Decimal.max(0, amountD.minus(taxD));
        return {
          gross: rawAmt,
          taxAmount: taxD.toNumber(),
          netPayout: netD.toNumber(),
          employerCost: rawAmt,
          taxRatePercent: 20,
          isExemptDueToCommitment: false,
          isUnderThreshold: false,
          isExceedYearlyLimit: false,
        };
      } else {
        // Thỏa thuận Net: Doanh nghiệp chịu thay thuế
        // Net = Gross * (1 - 0.2) => Gross = Net / 0.8
        const grossD = amountD.dividedBy(new Decimal(1).minus(rateD)).round();
        const taxD = grossD.minus(amountD);
        return {
          gross: grossD.toNumber(),
          taxAmount: taxD.toNumber(),
          netPayout: rawAmt,
          employerCost: grossD.toNumber(),
          taxRatePercent: 20,
          isExemptDueToCommitment: false,
          isUnderThreshold: false,
          isExceedYearlyLimit: false,
        };
      }
    }

    // 2. Nếu là cá nhân cư trú:
    // Kiểm tra dưới ngưỡng khấu trừ (dưới 2.000.000 đ/lần)
    if (amountD.lessThan(thresholdD)) {
      return {
        gross: rawAmt,
        taxAmount: 0,
        netPayout: rawAmt,
        employerCost: rawAmt,
        taxRatePercent: 0,
        isExemptDueToCommitment: false,
        isUnderThreshold: true,
        isExceedYearlyLimit: false,
      };
    }

    // Có cam kết 08/CK-TNCN hợp lệ: Tạm thời không khấu trừ thuế 10%
    // Chỉ hợp lệ nếu mức thù lao không vượt quá trần 132.000.000 đ/năm
    const isExceedYearlyLimit = amountD.greaterThan(new Decimal(132_000_000));
    if (hasCommitment08 && !isExceedYearlyLimit) {
      return {
        gross: rawAmt,
        taxAmount: 0,
        netPayout: rawAmt,
        employerCost: rawAmt,
        taxRatePercent: 0,
        isExemptDueToCommitment: true,
        isUnderThreshold: false,
        isExceedYearlyLimit: false,
      };
    }

    // Khấu trừ thông thường 10%
    const rateD = new Decimal(TAX_RULES.CASUAL_INCOME.RESIDENT_RATE);
    if (paymentType === "gross") {
      const taxD = amountD.times(rateD).round();
      const netD = Decimal.max(0, amountD.minus(taxD));
      return {
        gross: rawAmt,
        taxAmount: taxD.toNumber(),
        netPayout: netD.toNumber(),
        employerCost: rawAmt,
        taxRatePercent: 10,
        isExemptDueToCommitment: false,
        isUnderThreshold: false,
        isExceedYearlyLimit,
      };
    } else {
      // Thỏa thuận Net: Gross = Net / 0.9
      const grossD = amountD.dividedBy(new Decimal(1).minus(rateD)).round();
      const taxD = grossD.minus(amountD);
      return {
        gross: grossD.toNumber(),
        taxAmount: taxD.toNumber(),
        netPayout: rawAmt,
        employerCost: grossD.toNumber(),
        taxRatePercent: 10,
        isExemptDueToCommitment: false,
        isUnderThreshold: false,
        isExceedYearlyLimit,
      };
    }
  }, [contractAmount, residencyStatus, hasCommitment08, paymentType]);

  const handleCopyJournal = () => {
    const accountCredit =
      paymentMethod === "bank_transfer"
        ? "TK 1121 (Tiền gửi ngân hàng)"
        : "TK 1111 (Tiền mặt tại quỹ)";
    const lines = [
      `📚 BÚT TOÁN HẠCH TOÁN KẾ TOÁN (VIETTAXHELPER):`,
      `--------------------------------------------------`,
      `• Đối tượng thụ hưởng: ${payeeName || "Cộng tác viên"} (MST: ${payeeTaxCode || "Chưa có"})`,
      `• Nội dung chi trả: ${serviceDescription || "Thù lao tư vấn, cộng tác vụ việc"}`,
      `• Phương thức: ${paymentMethod === "bank_transfer" ? `Chuyển khoản (${payeeBankName} - STK: ${payeeBankAccount})` : "Tiền mặt tại quỹ"}`,
      `--------------------------------------------------`,
      `1. Nợ TK 642 / 154 (Chi phí thù lao Gross): ${formatVND(result.gross)}`,
      result.taxAmount > 0
        ? `2. Có TK 3335 (Thuế TNCN khấu trừ nộp NSNN): ${formatVND(result.taxAmount)}\n3. Có ${accountCredit} (Số tiền thực chi Net): ${formatVND(result.netPayout)}`
        : `2. Có ${accountCredit} (Số tiền thực chi Net - Miễn trừ Mẫu 08): ${formatVND(result.netPayout)}`,
      `--------------------------------------------------`,
      `Hồ sơ chứng từ kèm theo: Hợp đồng khoán việc, BBNT công việc, ${paymentMethod === "bank_transfer" ? "Giấy báo nợ/UNC ngân hàng" : "Phiếu chi Mẫu 02-TT"}, ${hasCommitment08 ? "Bản cam kết 08/CK-TNCN" : "Chứng từ khấu trừ thuế TNCN"}.`
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedJournal(true);
    setTimeout(() => setCopiedJournal(false), 2500);
  };

  const handleCopyTemplate = () => {
    const text = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
---------***---------

BẢN CAM KẾT
(Áp dụng cho cá nhân nhận thu nhập và ước tính tổng thu nhập trong năm chưa đến mức phải nộp thuế TNCN)
Mẫu số: 08/CK-TNCN
(Ban hành kèm theo Thông tư số 80/2021/TT-BTC ngày 29/9/2021 của Bộ Tài chính)

Kính gửi: CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX

1. Họ và tên người cam kết: ............................................................
2. Mã số thuế: ............................................................................
3. Số CCCD/Hộ chiếu: ..................... Ngày cấp: ............ Nơi cấp: .........
4. Nơi cư trú hiện tại: ..................................................................
5. Tên tổ chức chi trả thu nhập: CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX
6. Mã số thuế tổ chức chi trả: 0109988776

Tôi cam kết trong năm tính thuế:
- Tôi chỉ có duy nhất thu nhập tại Công ty Cổ phần Công nghệ và Thuế VietTax.
- Ước tính tổng mức thu nhập chịu thuế của tôi trong năm sau khi trừ gia cảnh chưa đến mức phải nộp thuế (dưới 132.000.000 đồng/năm nếu không có người phụ thuộc).

Đề nghị Công ty tạm thời không khấu trừ thuế thu nhập cá nhân 10% khi chi trả các khoản tiền công, thù lao cho tôi.
Tôi xin hoàn toàn chịu trách nhiệm trước pháp luật về tính chính xác của bản cam kết này.

......., ngày ..... tháng ..... năm 2026
NGƯỜI LÀM CAM KẾT
(Ký, ghi rõ họ tên)`;

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const handleCopyCalculation = () => {
    const lines = [
      `📊 BẢNG TÍNH THUẾ THÙ LAO VÃNG LAI / THỜI VỤ (VIETTAXHELPER)`,
      `--------------------------------------------------`,
      `• Hình thức hợp đồng: ${paymentType === "gross" ? "Lương Gross (Khấu trừ thuế)" : "Lương Net (DN chịu thay thuế)"}`,
      `• Số tiền thỏa thuận: ${formatVND(contractAmount)}`,
      `• Đối tượng cư trú: ${residencyStatus === "resident" ? "Cá nhân cư trú tại VN (10%)" : "Cá nhân không cư trú (20%)"}`,
      `• Trạng thái Mẫu 08/CK-TNCN: ${
        hasCommitment08 && residencyStatus === "resident"
          ? "Đã có Mẫu 08/CK-TNCN (Tạm thời không khấu trừ 10%)"
          : "Không áp dụng cam kết"
      }`,
      `--------------------------------------------------`,
      `1. Tổng thù lao Gross: ${formatVND(result.gross)}`,
      `2. Thuế TNCN khấu trừ (${result.taxRatePercent}%): ${result.taxAmount > 0 ? `-${formatVND(result.taxAmount)}` : "0 đ"}`,
      `3. THỰC NHẬN CHUYỂN KHOẢN (NET): ${formatVND(result.netPayout)}`,
      `4. Tổng chi phí DN chi trả: ${formatVND(result.employerCost)}`,
      `--------------------------------------------------`,
      `Diễn giải: ${
        result.isUnderThreshold
          ? "Thù lao dưới 2.000.000 đ/lần chi trả nên không phải khấu trừ thuế TNCN theo Điểm i Khoản 1 Điều 25 TT 111/2013/TT-BTC."
          : result.isExemptDueToCommitment
          ? "Cá nhân đã có Bản cam kết 08/CK-TNCN (TT 80/2021/TT-BTC) nên tổ chức chi trả tạm thời không khấu trừ 10% thuế TNCN."
          : `Doanh nghiệp thực hiện khấu trừ ${result.taxRatePercent}% thuế TNCN trước khi chuyển trả cho cá nhân theo quy định.`
      }`,
      `--------------------------------------------------`,
      `Tra cứu & đối soát: ${typeof window !== "undefined" ? window.location.href : "https://viettaxhelper.vn/thue-vang-lai"}`
    ];

    navigator.clipboard.writeText(lines.join("\n"));
    setCopiedCalculation(true);
    setTimeout(() => setCopiedCalculation(false), 2500);
  };

  // Lưu cộng tác viên hiện tại vào danh sách theo dõi thù lao
  const handleSaveRecord = () => {
    const newRecord: CasualRecord = {
      id: "CTV-" + Date.now().toString().slice(-6),
      payeeName: payeeName.trim() || "Cộng tác viên",
      payeeIdNumber: payeeIdNumber.trim() || "Chưa cập nhật",
      payeeTaxCode: payeeTaxCode.trim() || "Chưa có",
      serviceDescription: serviceDescription.trim() || "Thù lao cộng tác vụ việc",
      gross: result.gross,
      taxRatePercent: result.taxRatePercent,
      taxAmount: result.taxAmount,
      netPayout: result.netPayout,
      paymentMethod,
      payeeBankAccount: paymentMethod === "bank_transfer" ? payeeBankAccount : undefined,
      payeeBankName: paymentMethod === "bank_transfer" ? payeeBankName : undefined,
      hasCommitment08,
      createdAt: new Date().toLocaleDateString("vi-VN"),
    };

    setSavedRecords((prev) => [newRecord, ...prev]);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2500);
  };

  // Xóa 1 bản ghi khỏi danh sách
  const handleDeleteRecord = (id: string) => {
    setSavedRecords((prev) => prev.filter((r) => r.id !== id));
  };

  // Xuất bảng kê chi trả CTV định dạng CSV / Excel (có UTF-8 BOM chuẩn font tiếng Việt)
  const handleExportExcel = () => {
    if (savedRecords.length === 0) return;
    const headers = [
      "STT",
      "Họ và tên",
      "Số CCCD / Hộ chiếu",
      "Mã số thuế / CCCD",
      "Nội dung công việc",
      "Thù lao Gross (đ)",
      "Thuế suất (%)",
      "Thuế TNCN khấu trừ (đ)",
      "Thực lĩnh Net (đ)",
      "Phương thức thanh toán",
      "Tài khoản thụ hưởng",
      "Cam kết Mẫu 08",
      "Ngày lập"
    ];

    const rows = savedRecords.map((r, idx) => [
      idx + 1,
      `"${r.payeeName.replace(/"/g, '""')}"`,
      `="${r.payeeIdNumber}"`,
      `="${r.payeeTaxCode}"`,
      `"${r.serviceDescription.replace(/"/g, '""')}"`,
      r.gross,
      `${r.taxRatePercent}%`,
      r.taxAmount,
      r.netPayout,
      r.paymentMethod === "bank_transfer" ? "Chuyển khoản NH" : "Tiền mặt",
      r.paymentMethod === "bank_transfer" ? `"${r.payeeBankAccount || ""} (${r.payeeBankName || ""})"` : "Tiền mặt tại quỹ",
      r.hasCommitment08 ? "Có Mẫu 08 (Miễn trừ)" : "Không",
      r.createdAt
    ]);

    const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((row) => row.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Bang_Ke_Chi_Tra_CTV_Thang_${new Date().getMonth() + 1}_${new Date().getFullYear()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2100px] 4xl:max-w-[2400px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col">
      {/* 1. Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold border border-slate-200/80 dark:border-slate-700/80 mb-2">
            <Calculator size={14} weight="bold" className="text-blue-600 dark:text-blue-400" />
            <span>Công cụ tính thuế vãng lai & thời vụ (TT 111/2013 & TT 80/2021)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Tính thuế Thu nhập Vãng lai / Thời vụ (10% - 20%)
          </h1>
        </div>

        {/* Nút Sao chép bảng tính & In phiếu tính */}
        <div className="flex items-center gap-2 shrink-0 print:hidden">
          <button
            type="button"
            onClick={handleCopyCalculation}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs md:text-sm font-semibold transition-all shadow-xs cursor-pointer active:scale-95 ${
              copiedCalculation
                ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
            }`}
            title="Sao chép bảng tính chi tiết kèm diễn giải để gửi nhanh cho CTV qua Zalo / Email"
          >
            {copiedCalculation ? (
              <>
                <CheckCircle size={16} weight="bold" className="text-emerald-600 dark:text-emerald-400" />
                <span>Đã sao chép bảng tính!</span>
              </>
            ) : (
              <>
                <ClipboardText size={16} weight="bold" className="text-blue-600 dark:text-blue-400" />
                <span>Sao chép bảng tính</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowPrintModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs md:text-sm font-bold transition-all shadow-md cursor-pointer active:scale-95"
          >
            <Printer size={16} weight="bold" />
            <span>In &amp; Xuất Hồ Sơ Thù Lao (A4)</span>
          </button>
        </div>
      </div>

      {/* 2. KHỐI NHẬP LIỆU & CAM KẾT (HÀNG TRÊN: NHẬP LIỆU BÊN TRÁI, CAM KẾT 08 BÊN PHẢI) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch mb-6 print:hidden">
        {/* CỘT TRÁI: FORM THÔNG SỐ HỢP ĐỒNG & THÙ LAO (6 CỘT) */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-3.5">
            {/* Tiêu đề mục nhập liệu */}
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-blue-600 dark:text-blue-400">
                <FileText size={18} weight="bold" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                1. Thông số hợp đồng &amp; Thù lao chi trả
              </h2>
            </div>

            {/* Kiểu thỏa thuận thanh toán */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
                  Hình thức hợp đồng:
                </label>
                <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPaymentType("gross")}
                    className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                      paymentType === "gross"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Lương Gross
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentType("net")}
                    className={`py-1.5 rounded-lg transition-all cursor-pointer ${
                      paymentType === "net"
                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Lương Net
                  </button>
                </div>
              </div>

              {/* Phương thức thanh toán */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
                  Phương thức thanh toán:
                </label>
                <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("bank_transfer")}
                    className={`py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      paymentMethod === "bank_transfer"
                        ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <CreditCard size={13} weight="bold" />
                    <span>Chuyển khoản</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("cash")}
                    className={`py-1.5 rounded-lg transition-all cursor-pointer flex items-center justify-center gap-1 ${
                      paymentMethod === "cash"
                        ? "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <Money size={13} weight="bold" />
                    <span>Tiền mặt</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Cảnh báo đỏ xuất toán thuế TNDN nếu chi tiền mặt từ 20 triệu */}
            {paymentMethod === "cash" && result.gross >= 20_000_000 && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2 animate-in fade-in">
                <WarningOctagon size={18} weight="fill" className="text-rose-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <strong className="text-rose-700 dark:text-rose-400 uppercase tracking-wide block">
                    Cảnh báo rủi ro xuất toán Thuế TNDN (Điều 4 TT 96/2015/TT-BTC):
                  </strong>
                  Khoản chi từ <strong>20.000.000 đ</strong> trở lên bắt buộc phải thanh toán không dùng tiền mặt (Chuyển khoản qua tài khoản ngân hàng). Chi tiền mặt sẽ bị cơ quan thuế <strong>LOẠI TOÀN BỘ {formatVND(result.gross)}</strong> khỏi chi phí hợp lý khi quyết toán thuế TNDN!
                </div>
              </div>
            )}

            {/* Số tiền chi trả */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {paymentType === "gross" ? "Số tiền thỏa thuận trước thuế (Gross):" : "Số tiền thực nhận thỏa thuận (Net):"}
              </label>
              <CurrencyInput
                value={contractAmount}
                onChange={setContractAmount}
                placeholder="5.000.000"
                suffix="đ"
                className="h-11 px-3.5 pr-12 text-base font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500 shadow-2xs"
              />

              <div className="flex flex-wrap gap-1.5 mt-2">
                {[1_500_000, 3_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000].map((v) => {
                  const isUnder = v < 2_000_000;
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setContractAmount(v)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-all cursor-pointer active:scale-95 ${
                        contractAmount === v
                          ? "bg-blue-600 text-white font-bold shadow-xs"
                          : isUnder
                          ? "border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                          : "bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      {isUnder ? "1.5Tr (< 2Tr)" : `${v / 1_000_000}Tr`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Định danh Người nhận thù lao (Cộng tác viên / Chuyên gia) */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  Thông tin đối tượng nhận tiền (CTV / Chuyên gia):
                </label>
                <span className="text-[10px] text-blue-600 dark:text-blue-400 font-medium">
                  In chứng từ &amp; Hồ sơ thuế
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Họ và tên người nhận:
                  </label>
                  <div className="relative">
                    <User size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={payeeName}
                      onChange={(e) => setPayeeName(e.target.value)}
                      placeholder="Nguyễn Văn An"
                      className="w-full h-9 pl-9 pr-3 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Số CCCD / Hộ chiếu:
                  </label>
                  <div className="relative">
                    <IdentificationBadge size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={payeeIdNumber}
                      onChange={(e) => setPayeeIdNumber(e.target.value)}
                      placeholder="001099123456"
                      className="w-full h-9 pl-9 pr-3 text-xs font-mono font-medium rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Mã số thuế (MST) cá nhân:
                    </label>
                    {payeeTaxCode && (payeeTaxCode.length === 10 || payeeTaxCode.length === 12) ? (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                        ✓ {payeeTaxCode.length === 12 ? "CCCD/MST hợp lệ" : "Đủ 10 số"}
                      </span>
                    ) : (
                      <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">
                        MST 10 số hoặc CCCD 12 số
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Hash size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={payeeTaxCode}
                      onChange={(e) => setPayeeTaxCode(e.target.value.replace(/\D/g, "").slice(0, 12))}
                      placeholder="8549123890 (MST 10 số / CCCD 12 số)"
                      maxLength={12}
                      className={`w-full h-9 pl-9 pr-3 text-xs font-mono font-bold rounded-xl bg-slate-50 dark:bg-slate-900 border text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500 ${
                        payeeTaxCode && (payeeTaxCode.length === 10 || payeeTaxCode.length === 12)
                          ? "border-emerald-400 dark:border-emerald-600 text-emerald-800 dark:text-emerald-300"
                          : "border-slate-200 dark:border-slate-700"
                      }`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Nội dung dịch vụ / Vụ việc:
                  </label>
                  <div className="relative">
                    <Briefcase size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="text"
                      value={serviceDescription}
                      onChange={(e) => setServiceDescription(e.target.value)}
                      placeholder="Thù lao tư vấn kỹ thuật..."
                      className="w-full h-9 pl-9 pr-3 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              {/* Thông tin tài khoản ngân hàng (Khi chọn chuyển khoản) */}
              {paymentMethod === "bank_transfer" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 animate-in fade-in">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Số tài khoản thụ hưởng:
                    </label>
                    <div className="relative">
                      <CreditCard size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={payeeBankAccount}
                        onChange={(e) => setPayeeBankAccount(e.target.value)}
                        placeholder="19036789123456"
                        className="w-full h-9 pl-9 pr-3 text-xs font-mono font-medium rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Ngân hàng &amp; Chi nhánh:
                    </label>
                    <div className="relative">
                      <Bank size={15} className="text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        list="vn-banks-list"
                        value={payeeBankName}
                        onChange={(e) => setPayeeBankName(e.target.value)}
                        placeholder="Chọn hoặc gõ tên NH..."
                        className="w-full h-9 pl-9 pr-3 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-blue-500/20 focus:border-blue-500"
                      />
                      <datalist id="vn-banks-list">
                        {VIETNAM_BANKS.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Đối tượng cư trú hay không cư trú */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tình trạng cư trú của cá nhân nhận tiền:
              </label>
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="residency"
                    checked={residencyStatus === "resident"}
                    onChange={() => setResidencyStatus("resident")}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 dark:text-white block">Cá nhân cư trú tại Việt Nam</span>
                    <span className="text-[11px] text-slate-500">
                      Khấu trừ 10% nếu chi trả từ 2.000.000 đ/lần trở lên
                    </span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                  <input
                    type="radio"
                    name="residency"
                    checked={residencyStatus === "non-resident"}
                    onChange={() => setResidencyStatus("non-resident")}
                    className="text-blue-600 focus:ring-blue-500"
                  />
                  <div className="text-xs">
                    <span className="font-bold text-slate-900 dark:text-white block">Cá nhân không cư trú (Người nước ngoài...)</span>
                    <span className="text-[11px] text-slate-500">
                      Khấu trừ cố định 20% trên toàn bộ thu nhập
                    </span>
                  </div>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* CỘT PHẢI: BẢN CAM KẾT MẪU 08 & CĂN CỨ PHÁP LÝ (6 CỘT) */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 flex flex-col justify-between h-full">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-amber-600 dark:text-amber-400">
                <Scales size={18} weight="bold" />
              </span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                2. Bản Cam Kết Mẫu 08 &amp; Kiểm Soát Pháp Lý Thuế
              </h2>
            </div>

            {/* CÔNG TẮC VÀNG: ALERT CARD TƯƠNG TÁC MẪU CAM KẾT 08/CK-TNCN */}
            {residencyStatus === "resident" ? (
              <div
                className={`relative rounded-2xl border transition-all overflow-hidden ${
                  hasCommitment08 && contractAmount <= 132_000_000
                    ? "bg-slate-50 dark:bg-slate-850 border-slate-300 dark:border-slate-700 shadow-xs"
                    : "bg-slate-50/50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 shadow-2xs"
                }`}
              >
                {/* Phần thân trên: Tiêu đề + Công tắc gạt (Golden Switch) */}
                <div
                  onClick={() => {
                    if (contractAmount <= 132_000_000) {
                      setHasCommitment08(!hasCommitment08);
                    }
                  }}
                  className={`p-3.5 pb-2.5 flex items-center justify-between gap-3 select-none ${
                    contractAmount > 132_000_000 ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        hasCommitment08 && contractAmount <= 132_000_000
                          ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 shadow-xs"
                          : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <ShieldCheck size={18} weight={hasCommitment08 ? "fill" : "bold"} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Bản Cam Kết Mẫu 08/CK-TNCN
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                            hasCommitment08 && contractAmount <= 132_000_000
                              ? "bg-emerald-600 text-white"
                              : "bg-amber-200/90 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200"
                          }`}
                        >
                          {hasCommitment08 && contractAmount <= 132_000_000 ? "MIỄN TRỪ 10%" : "ĐIỀU KIỆN"}
                        </span>
                      </div>
                      <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 font-medium mt-0.5">
                        Phương án tạm thời không khấu trừ thuế TNCN 10%
                      </p>
                    </div>
                  </div>

                  {/* Công tắc gạt (Interactive Toggle Switch) */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      disabled={contractAmount > 132_000_000}
                      aria-checked={hasCommitment08}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (contractAmount <= 132_000_000) {
                          setHasCommitment08(!hasCommitment08);
                        }
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                        hasCommitment08 && contractAmount <= 132_000_000
                          ? "bg-amber-500"
                          : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          hasCommitment08 && contractAmount <= 132_000_000 ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Phần thân dưới: Diễn giải điều kiện & Trạng thái tác động tài chính */}
                <div className="px-3.5 pb-3 space-y-2">
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/60 p-2.5 rounded-xl border border-amber-200/70 dark:border-amber-900/50">
                    ⚖️ <strong>Điều kiện luật định:</strong> Cá nhân đã được cấp MST, chỉ có duy nhất nguồn thu nhập tại đây và ước tính tổng thu nhập cả năm dưới <strong>132.000.000 đ</strong> (dưới mức chịu thuế).
                  </p>

                  {/* Cảnh báo vượt trần 132Tr/năm */}
                  {contractAmount > 132_000_000 && (
                    <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/50 text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2">
                      <WarningOctagon size={16} weight="fill" className="text-rose-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Vượt mức trần quy định:</strong> Khoản thù lao này ({formatVND(contractAmount)}) đã vượt quá trần thu nhập 132.000.000 đ/năm. Theo quy định, cá nhân không được làm Bản cam kết 08 và tổ chức chi trả <strong>bắt buộc phải khấu trừ 10%</strong>.
                      </span>
                    </div>
                  )}

                  {/* Cảnh báo MST nếu người dùng bật Mẫu 08 mà chưa có MST/CCCD hợp lệ (10 hoặc 12 số) */}
                  {hasCommitment08 && contractAmount <= 132_000_000 && (!payeeTaxCode || (payeeTaxCode.trim().length !== 10 && payeeTaxCode.trim().length !== 12)) && (
                    <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/50 text-[11px] text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertTriangle size={16} weight="fill" className="text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Cảnh báo pháp lý quan trọng:</strong> Cá nhân chưa có MST hoặc MST/CCCD chưa hợp lệ (cần 10 số kiểu cũ hoặc 12 số CCCD theo Đề án 06). Theo Điểm i Khoản 1 Điều 25 TT 111/2013/TT-BTC, Bản cam kết 08 sẽ <strong>KHÔNG CÓ HIỆU LỰC PHÁP LÝ</strong> nếu cá nhân chưa có MST tại thời điểm lập cam kết. Vui lòng cập nhật MST/CCCD ở cột trái.
                      </span>
                    </div>
                  )}

                  {hasCommitment08 && contractAmount <= 132_000_000 ? (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/80 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle size={14} weight="fill" className="text-emerald-600" />
                        Đã áp dụng: Khấu trừ 0 đ (CTV nhận đủ 100%)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePrintTab("commitment_08");
                          setShowPrintModal(true);
                        }}
                        className="text-[10px] underline font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 cursor-pointer"
                      >
                        Xem mẫu 08
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] text-amber-900/80 dark:text-amber-300/80 pt-0.5">
                      <span>Gạt công tắc để áp dụng miễn trừ thuế tạm nộp</span>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePrintTab("commitment_08");
                          setShowPrintModal(true);
                        }}
                        className="font-bold underline text-amber-800 dark:text-amber-300 hover:text-amber-950 cursor-pointer"
                      >
                        Xem trước Mẫu 08
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                ℹ️ <strong>Cá nhân không cư trú:</strong> Không thuộc diện lập Bản cam kết Mẫu 08/CK-TNCN. Theo Khoản 1 Điều 18 Thông tư 111/2013/TT-BTC, tổ chức chi trả bắt buộc phải khấu trừ cố định <strong>20%</strong> trên toàn bộ tiền công, thù lao phát sinh.
              </div>
            )}

            {/* Thước đo Giám sát Ngưỡng Lũy Kế 132 Triệu/Năm */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-[11px]">
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Calculator size={14} className="text-blue-600" />
                  Giám sát trần miễn trừ Mẫu 08 (132.000.000 đ/năm):
                </span>
                <span
                  className={`font-mono font-bold ${
                    contractAmount > 132_000_000 ? "text-rose-600" : "text-blue-600 dark:text-blue-400"
                  }`}
                >
                  {((contractAmount / 132_000_000) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    contractAmount > 132_000_000 ? "bg-rose-500" : "bg-amber-500"
                  }`}
                  style={{ width: `${Math.min(100, (contractAmount / 132_000_000) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
                <span>Đợt này: <strong>{formatVND(contractAmount)}</strong></span>
                <span>
                  {contractAmount > 132_000_000
                    ? "Vượt trần quy định!"
                    : `Dư địa an toàn còn lại: ${formatVND(Math.max(0, 132_000_000 - contractAmount))}`}
                </span>
              </div>
            </div>

            {/* Bộ Checklist Hồ Sơ Quyết Toán Thuế Bắt Buộc */}
            <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 space-y-2 text-xs">
              <p className="font-bold text-[11px] text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                <CheckSquare size={15} weight="bold" className="text-emerald-600" />
                Bộ 4 chứng từ bảo vệ Chi phí Hợp lý (Thuế TNDN):
              </p>
              <div className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-1.5">
                  <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                  <span>1. Hợp đồng dịch vụ / Hợp đồng giao khoán việc (ký 2 bên).</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                  <span>2. Biên bản nghiệm thu và thanh lý khối lượng công việc hoàn thành.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                  <span>3. Bản sao CCCD / Hộ chiếu kèm thông tin liên lạc của cá nhân.</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle size={13} weight="fill" className="text-emerald-600 shrink-0" />
                  <span>
                    4. {paymentMethod === "bank_transfer" ? "Giấy báo nợ / Ủy nhiệm chi ngân hàng" : "Phiếu chi tiền mặt Mẫu 02-TT"} &amp; {hasCommitment08 ? "Bản cam kết 08 gốc có MST" : "Chứng từ khấu trừ thuế TNCN"}.
                  </span>
                </div>
              </div>
            </div>

            {/* Căn cứ pháp lý */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <p className="font-bold text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-600" /> Căn cứ pháp lý:
              </p>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                • Điểm i Khoản 1 Điều 25 Thông tư 111/2013/TT-BTC (Khấu trừ 10% tại nguồn).
                <br />
                • Điều 4 Thông tư 96/2015/TT-BTC (Chi phí hợp lý được trừ khi xác định thuế TNDN).
                <br />
                • Thông tư 80/2021/TT-BTC hướng dẫn lập &amp; quản lý Bản cam kết Mẫu 08/CK-TNCN.
                <br />
                • Điều 2 Luật BHXH (Doanh nghiệp nên giao kết HĐ khoán việc / dịch vụ để không thuộc diện đóng BHXH bắt buộc).
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 3. KHỐI KẾT QUẢ TÍNH THUẾ & NGHĨA VỤ KHẤU TRỪ (CHUYỂN XUỐNG BÊN DƯỚI) */}
      <div className="space-y-5 flex-1">
        {/* Card Tổng quan số liệu (Thực nhận Net Payout) */}
        <div className="p-5 sm:p-6 bg-slate-900 dark:bg-slate-950 text-white rounded-2xl shadow-md border border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-400">
                Thực nhận chuyển khoản (Net Payout)
              </span>
              <div className="flex items-center gap-3 mt-0.5">
                <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-white font-mono">
                  {formatVND(result.netPayout)}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(result.netPayout.toString());
                    setCopiedNet(true);
                    setTimeout(() => setCopiedNet(false), 2000);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer active:scale-95 ${
                    copiedNet
                      ? "bg-emerald-500 text-white"
                      : "bg-white/10 hover:bg-white/20 text-slate-200"
                  }`}
                  title={
                    paymentMethod === "bank_transfer"
                      ? "Sao chép số tiền thực nhận để dán nhanh vào Internet Banking / Lệnh chuyển khoản"
                      : "Sao chép số tiền thực nhận để dán nhanh vào Phiếu chi tiền mặt"
                  }
                >
                  {copiedNet ? (
                    <>
                      <Check size={13} weight="bold" />
                      <span>Đã chép số tiền!</span>
                    </>
                  ) : (
                    <>
                      <Bank size={13} weight="bold" />
                      <span>{paymentMethod === "bank_transfer" ? "Chép số tiền CK" : "Chép số tiền mặt"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Tiền thuế TNCN</span>
              <span className={`text-lg sm:text-xl font-mono font-bold ${result.taxAmount > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                {result.taxAmount > 0 ? `-${formatVND(result.taxAmount)}` : "0 đ (Miễn/Không trừ)"}
              </span>
            </div>
          </div>

          {/* 3 Thẻ chỉ số */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Tổng thù lao Gross</span>
              <span className="text-sm sm:text-base font-mono font-bold text-slate-100 mt-0.5 block">
                {formatVND(result.gross)}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Thuế suất áp dụng</span>
              <span
                className={`text-sm sm:text-base font-mono font-bold mt-0.5 block ${
                  result.isExemptDueToCommitment || result.isUnderThreshold
                    ? "text-emerald-400 font-extrabold"
                    : "text-amber-400"
                }`}
              >
                {result.isExemptDueToCommitment
                  ? "0% (Có Mẫu 08)"
                  : result.isUnderThreshold
                  ? "0% (< 2.000.000 đ)"
                  : `${result.taxRatePercent}%`}
              </span>
            </div>

            <div className="p-3 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[10px] text-slate-400 block uppercase tracking-wider">Doanh nghiệp chi trả</span>
              <span className="text-sm sm:text-base font-mono font-bold text-slate-100 mt-0.5 block">
                {formatVND(result.employerCost)}
              </span>
            </div>
          </div>
        </div>

        {/* Grid 2 cột: Diễn giải nghĩa vụ + Lưu ý Kế toán Doanh nghiệp */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* CỘT TRÁI: DIỄN GIẢI CHI TIẾT (7 CỘT) */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-5 space-y-3 flex flex-col justify-between">
            <div>
              <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center gap-1.5 pb-2.5 border-b border-slate-100 dark:border-slate-800">
                <BookOpenText size={16} className="text-blue-600" />
                Diễn giải nghĩa vụ khấu trừ thuế
              </h4>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">1. Số tiền thù lao theo thỏa thuận (Gross):</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{formatVND(result.gross)}</span>
                </div>

                <div className="py-2.5 flex justify-between">
                  <span className="text-slate-600 dark:text-slate-400">2. Mức khấu trừ theo quy định:</span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-white">
                    {residencyStatus === "non-resident" ? "20% (Không cư trú)" : "10% (Cá nhân cư trú)"}
                  </span>
                </div>

                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 dark:text-slate-400">3. Trạng thái cam kết &amp; khấu trừ:</span>
                  <div>
                    {result.isUnderThreshold ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700">
                        Dưới 2.000.000 đ (Không phải khấu trừ)
                      </span>
                    ) : result.isExemptDueToCommitment ? (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        ✓ Đã có Mẫu 08/CK-TNCN (Tạm thời không trừ 10%)
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                        Bắt buộc khấu trừ {result.taxRatePercent}% ({formatVND(result.taxAmount)})
                      </span>
                    )}
                  </div>
                </div>

                <div className="py-3 flex justify-between items-center font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 px-3.5 rounded-xl mt-1.5">
                  <span className="text-xs sm:text-sm">4. SỐ TIỀN THỰC CHI TRẢ (NET):</span>
                  <span className="font-mono text-base sm:text-lg text-emerald-600 dark:text-emerald-400">
                    {formatVND(result.netPayout)}
                  </span>
                </div>
              </div>

              {/* Bút toán hạch toán kế toán (MISA / FAST / SAP) */}
              <div className="mt-3.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <BookOpenText size={14} className="text-blue-600" />
                    Định khoản kế toán (MISA / FAST / SAP):
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyJournal}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer active:scale-95 border ${
                      copiedJournal
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700"
                        : "bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:bg-slate-100"
                    }`}
                    title="Sao chép toàn bộ định khoản Nợ/Có để dán vào phần mềm kế toán"
                  >
                    {copiedJournal ? (
                      <>
                        <Check size={11} weight="bold" />
                        <span>Đã chép định khoản!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Sao chép bút toán</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="font-mono text-[11px] space-y-1.5 bg-white dark:bg-slate-900/80 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 leading-snug">
                  <div className="flex justify-between items-center text-slate-800 dark:text-slate-200">
                    <span>
                      &bull; <strong className="text-blue-600 dark:text-blue-400">Nợ TK 642 / 154</strong> (Chi phí thù lao Gross):
                    </span>
                    <span className="font-bold">{formatVND(result.gross)}</span>
                  </div>
                  {result.taxAmount > 0 && (
                    <div className="flex justify-between items-center text-rose-700 dark:text-rose-400">
                      <span>
                        &bull; <strong>Có TK 3335</strong> (Thuế TNCN khấu trừ nộp NSNN):
                      </span>
                      <span className="font-bold">{formatVND(result.taxAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400">
                    <span>
                      &bull; <strong>Có {paymentMethod === "bank_transfer" ? "TK 1121" : "TK 1111"}</strong> ({paymentMethod === "bank_transfer" ? "Tiền gửi NH" : "Tiền mặt tại quỹ"} - Thực chi Net):
                    </span>
                    <span className="font-bold">{formatVND(result.netPayout)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: LƯU Ý KẾ TOÁN DOANH NGHIỆP & CHỈ TIÊU HTKK (5 CỘT) */}
          <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-850 border border-slate-200/90 dark:border-slate-800 flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
                <Info size={18} className="text-amber-600 shrink-0" />
                <h5 className="font-bold text-slate-900 dark:text-slate-100 text-xs uppercase tracking-wide">
                  Lưu ý nghiệp vụ &amp; Quyết toán thuế (HTKK)
                </h5>
              </div>

              {/* Bảng kê đối soát chỉ tiêu Tờ khai Quyết toán thuế TNCN */}
              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ClipboardText size={14} className="text-amber-600 dark:text-amber-400" />
                    Chỉ tiêu HTKK (Phụ lục 05-2/BK-TNCN):
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-bold">
                    QTT Năm
                  </span>
                </div>

                <div className="font-mono text-[11px] space-y-1 text-slate-800 dark:text-slate-200 divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="flex justify-between items-center py-1">
                    <span className="font-sans text-slate-600 dark:text-slate-400 text-[11px]">
                      &bull; Chỉ tiêu [10] (Tổng TN chịu thuế):
                    </span>
                    <span className="font-bold">{formatVND(result.gross)}</span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="font-sans text-slate-600 dark:text-slate-400 text-[11px]">
                      &bull; Chỉ tiêu [11] (TNCT làm Mẫu 08):
                    </span>
                    <span className={`font-bold ${result.isExemptDueToCommitment ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500"}`}>
                      {result.isExemptDueToCommitment ? formatVND(result.gross) : "0 đ"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center py-1">
                    <span className="font-sans text-slate-600 dark:text-slate-400 text-[11px]">
                      &bull; Chỉ tiêu [14] (Thuế TNCN đã trừ):
                    </span>
                    <span className={`font-bold ${result.taxAmount > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-500"}`}>
                      {result.taxAmount > 0 ? formatVND(result.taxAmount) : "0 đ"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Khuyến nghị tránh truy thu BHXH đối với HĐ thời vụ */}
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-amber-700 dark:text-amber-400 shrink-0" />
                  <strong>Khuyến nghị pháp lý BHXH:</strong>
                </p>
                <p className="text-[10.5px] text-amber-800 dark:text-amber-300">
                  Để không phát sinh nghĩa vụ tham gia 32% BHXH bắt buộc theo Điều 2 Luật BHXH, doanh nghiệp nên giao kết dưới hình thức <strong>Hợp đồng giao khoán việc / Hợp đồng dịch vụ</strong> thay vì HĐLĐ thời vụ dưới 3 tháng.
                </p>
              </div>
            </div>

            {/* Cụm nút hành động quản trị (Admin Action Toolbar) */}
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveRecord}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-xs active:scale-95 border ${
                  justSaved
                    ? "bg-emerald-600 text-white border-emerald-500"
                    : "bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 border-slate-900 dark:border-white"
                }`}
                title="Lưu cộng tác viên này vào Sổ theo dõi thù lao tháng để quản lý và xuất Excel"
              >
                {justSaved ? (
                  <>
                    <Check size={15} weight="bold" />
                    <span>Đã lưu vào Bảng kê!</span>
                  </>
                ) : (
                  <>
                    <Plus size={15} weight="bold" />
                    <span>Lưu vào Bảng kê CTV</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivePrintTab("payment_voucher");
                  setShowPrintModal(true);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer shadow-2xs active:scale-95 shrink-0"
                title="Mở hồ sơ chứng từ A4 (Phiếu chi / UNC & Mẫu 08)"
              >
                <Printer size={15} weight="bold" />
                <span>Xem in A4</span>
              </button>
            </div>
          </div>
        </div>

        {/* 4. BẢNG KÊ CHI TRẢ THÙ LAO CTV TRONG THÁNG (ADMIN BATCH PAYROLL LOG & EXCEL EXPORT) */}
        {savedRecords.length > 0 && (
          <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 print:hidden animate-in fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
              <div className="flex items-center gap-2.5">
                <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-emerald-600 dark:text-emerald-400">
                  <ClipboardText size={18} weight="bold" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                    Bảng kê chi trả thù lao CTV trong tháng
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-mono font-bold">
                      {savedRecords.length} người
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Danh sách lưu trữ các khoản thù lao vãng lai đã lập trong phiên làm việc của Admin
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs active:scale-95"
                  title="Tải bảng kê chi trả thù lao CTV định dạng Excel / CSV để nạp vào HTKK hoặc lưu hồ sơ"
                >
                  <DownloadSimple size={15} weight="bold" />
                  <span>Xuất Bảng Kê Excel</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSavedRecords([])}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-semibold transition-colors cursor-pointer"
                  title="Xóa danh sách theo dõi tạm thời"
                >
                  <Trash size={14} />
                  <span>Xóa bảng</span>
                </button>
              </div>
            </div>

            {/* Bảng dữ liệu cuộn ngang */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/50 text-slate-600 dark:text-slate-400 uppercase text-[10px] font-bold border-y border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">STT</th>
                    <th className="py-2.5 px-3">Họ và tên CTV</th>
                    <th className="py-2.5 px-3">MST / CCCD</th>
                    <th className="py-2.5 px-3">Nội dung vụ việc</th>
                    <th className="py-2.5 px-3 text-right">Thù lao Gross</th>
                    <th className="py-2.5 px-3 text-center">Thuế suất</th>
                    <th className="py-2.5 px-3 text-right">Thuế TNCN</th>
                    <th className="py-2.5 px-3 text-right">Thực nhận Net</th>
                    <th className="py-2.5 px-3 text-center">Hình thức</th>
                    <th className="py-2.5 px-3 text-center">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-sans">
                  {savedRecords.map((rec, index) => (
                    <tr key={rec.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-3 font-mono text-slate-500">{index + 1}</td>
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">
                        {rec.payeeName}
                        {rec.hasCommitment08 && (
                          <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 font-bold">
                            Mẫu 08
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-400">{rec.payeeTaxCode}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-400 max-w-[180px] truncate" title={rec.serviceDescription}>
                        {rec.serviceDescription}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatVND(rec.gross)}
                      </td>
                      <td className="py-2 px-3 text-center font-mono">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${rec.taxRatePercent === 0 ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>
                          {rec.taxRatePercent}%
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-rose-600 dark:text-rose-400">
                        {rec.taxAmount > 0 ? `-${formatVND(rec.taxAmount)}` : "0 đ"}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatVND(rec.netPayout)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <span className="text-[10px] font-medium text-slate-600 dark:text-slate-400">
                          {rec.paymentMethod === "bank_transfer" ? "Chuyển khoản" : "Tiền mặt"}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRecord(rec.id)}
                          className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                          title="Xóa dòng này"
                        >
                          <Trash size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50 dark:bg-slate-900/60 font-bold border-t-2 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white">
                  <tr>
                    <td colSpan={4} className="py-2.5 px-3 text-right uppercase text-[10px] tracking-wide text-slate-600 dark:text-slate-400">
                      Tổng cộng ({savedRecords.length} người):
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatVND(savedRecords.reduce((acc, r) => acc + r.gross, 0))}
                    </td>
                    <td></td>
                    <td className="py-2.5 px-3 text-right font-mono text-rose-600 dark:text-rose-400">
                      -{formatVND(savedRecords.reduce((acc, r) => acc + r.taxAmount, 0))}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                      {formatVND(savedRecords.reduce((acc, r) => acc + r.netPayout, 0))}
                    </td>
                    <td colSpan={2}></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* MODAL IN CHỨNG TỪ KẾ TOÁN CHUẨN MỰC (A4 ISOLATED IFRAME PRINT ENGINE) */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 sm:p-6 max-h-[95vh] flex flex-col">
            {/* Header Modal */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800 gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                    <Printer size={18} weight="bold" />
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Hồ Sơ Kế Toán Thù Lao Vãng Lai &amp; Thuế TNCN
                  </h3>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Biểu mẫu A4 chuẩn theo Chế độ Kế toán Doanh nghiệp (TT 200/2014) &amp; Quản lý Thuế (TT 80/2021)
                </p>
              </div>

              {/* 2 Tabs chuyển đổi tài liệu */}
              <div className="flex items-center gap-2">
                <div className="flex p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setActivePrintTab("payment_voucher")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activePrintTab === "payment_voucher"
                        ? "bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    {paymentMethod === "bank_transfer" ? "1. Đề Nghị Chuyển Khoản & UNC" : "1. Phiếu Chi (Mẫu 02-TT)"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePrintTab("commitment_08")}
                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activePrintTab === "commitment_08"
                        ? "bg-white dark:bg-slate-900 text-amber-700 dark:text-amber-300 shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                    }`}
                  >
                    2. Bản Cam Kết (Mẫu 08)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>
            </div>

            {/* Nội dung xem trước Document (Cuộn xem mượt mà) */}
            <div className="flex-1 overflow-y-auto py-4 pr-1">
              {activePrintTab === "payment_voucher" ? (
                /* TAB 1: PHIẾU CHI HOẶC ĐỀ NGHỊ CHUYỂN KHOẢN (UNC) DYNAMIC THEO PHƯƠNG THỨC THANH TOÁN */
                <div
                  id="printable-payment-voucher"
                  className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-300 shadow-xs text-xs font-sans space-y-4 print-break-inside-avoid"
                >
                  {paymentMethod === "bank_transfer" ? (
                    <>
                      {/* HEADER DOANH NGHIỆP & MẪU BIỂU CHUYỂN KHOẢN (UNC) */}
                      <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                        <div>
                          <p className="font-extrabold uppercase text-xs text-slate-900">
                            CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Địa chỉ: Tòa nhà VietTax Tower, Cầu Giấy, TP. Hà Nội
                          </p>
                          <p className="text-[11px] text-slate-600 font-mono">
                            Mã số thuế: <strong>0109988776</strong>
                          </p>
                        </div>
                        <div className="text-right text-[11px]">
                          <p className="font-bold text-slate-800">Mẫu số: 05 / TNDN</p>
                          <p className="text-[10px] text-slate-500 italic">
                            (Bảng kê thanh toán chuyển khoản &amp; Ủy nhiệm chi)
                          </p>
                          <p className="text-[10px] text-slate-600 mt-1 font-mono">
                            Số hồ sơ: <strong>UNC-VL-{payeeTaxCode ? payeeTaxCode.slice(-4) : "0088"}</strong>
                          </p>
                          <div className="mt-1 text-[10px] text-slate-600">
                            <span>Nợ: <strong>TK 642 / 154</strong></span> &bull; <span>Có: <strong>TK 1121</strong> (Tiền gửi NH)</span>
                            {result.taxAmount > 0 && <span> &bull; Có: <strong>TK 3335</strong></span>}
                          </div>
                        </div>
                      </div>

                      {/* TIÊU ĐỀ BẢNG KÊ CHUYỂN KHOẢN & ĐỀ NGHỊ THANH TOÁN */}
                      <div className="text-center py-2">
                        <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-slate-900">
                          GIẤY ĐỀ NGHỊ THANH TOÁN &amp; BẢNG KÊ CHUYỂN KHOẢN THÙ LAO
                        </h2>
                        <p className="text-[11px] italic text-slate-600 mt-0.5">
                          (Phương thức: Chuyển khoản ngân hàng theo quy định tại Điều 4 Thông tư 96/2015/TT-BTC)
                        </p>
                        <p className="text-[10px] text-slate-500 italic mt-0.5">
                          Ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm {new Date().getFullYear()}
                        </p>
                      </div>

                      {/* THÔNG TIN CHI TIẾT NGƯỜI THỤ HƯỞNG & TÀI KHOẢN NGÂN HÀNG */}
                      <div className="space-y-2 text-xs leading-relaxed">
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">1. Đơn vị đề nghị thanh toán:</span>
                          <span className="font-bold text-slate-900">Bộ phận Quản lý Dự án &amp; Cộng tác viên</span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">2. Họ và tên người thụ hưởng:</span>
                          <span className="font-bold uppercase text-slate-900 font-mono">{payeeName || "NGUYỄN VĂN AN"}</span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">3. Số CCCD / Hộ chiếu:</span>
                          <span className="text-slate-800 font-mono">
                            {payeeIdNumber || "Chưa cập nhật"} &nbsp;&mdash;&nbsp; MST cá nhân: <strong>{payeeTaxCode || "Chưa cấp MST"}</strong>
                          </span>
                        </div>
                        <div className="flex bg-slate-50 p-2 rounded-lg border border-slate-200">
                          <span className="w-52 shrink-0 text-slate-700 font-semibold">4. Tài khoản thụ hưởng (Ngân hàng):</span>
                          <span className="text-slate-900 font-mono font-bold">
                            STK: {payeeBankAccount || "19036789123456"} &nbsp;&mdash;&nbsp; Tại: {payeeBankName || "Techcombank - Chi nhánh Cầu Giấy"}
                          </span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">5. Nội dung thanh toán:</span>
                          <span className="text-slate-900 font-medium">{serviceDescription || "Chi trả thù lao cộng tác viên vụ việc"}</span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">6. Số tiền thực chi chuyển khoản (Net):</span>
                          <span className="text-sm font-black text-emerald-700 font-mono">
                            {formatVND(result.netPayout)}
                          </span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">7. Số tiền viết bằng chữ:</span>
                          <span className="font-bold italic text-slate-900">{docSoThanhChu(result.netPayout)}</span>
                        </div>
                        <div className="flex">
                          <span className="w-52 shrink-0 text-slate-700">8. Hồ sơ chứng từ kèm theo:</span>
                          <span className="text-slate-700 italic">
                            Hợp đồng khoán việc, Biên bản nghiệm thu &amp; thanh lý công việc, Lệnh chuyển tiền (UNC), {hasCommitment08 ? "Bản cam kết 08/CK-TNCN (Miễn trừ thuế)" : `Chứng từ khấu trừ thuế TNCN ${result.taxRatePercent}% (${formatVND(result.taxAmount)})`}.
                          </span>
                        </div>
                      </div>

                      {/* BẢNG KÊ ĐỐI SOÁT TÀI CHÍNH */}
                      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div>
                            <span className="text-slate-500 block">Tổng thù lao thỏa thuận (Gross)</span>
                            <span className="font-bold font-mono text-slate-900">{formatVND(result.gross)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Thuế TNCN khấu trừ ({result.taxRatePercent}%)</span>
                            <span className={`font-bold font-mono ${result.taxAmount > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                              {result.taxAmount > 0 ? `-${formatVND(result.taxAmount)}` : "0 đ (Miễn trừ Mẫu 08)"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Thực chuyển vào TK cá nhân (Net)</span>
                            <span className="font-black font-mono text-emerald-700 text-xs sm:text-sm">{formatVND(result.netPayout)}</span>
                          </div>
                        </div>
                      </div>

                      {/* KHỐI 5 CHỮ KÝ DUYỆT THANH TOÁN NGÂN HÀNG */}
                      <div className="pt-6 grid grid-cols-5 gap-2 text-center text-[11px] leading-tight">
                        <div>
                          <p className="font-bold text-slate-900">Giám đốc duyệt</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên, đóng dấu)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Trần Đình Toàn</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Kế toán trưởng</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Lê Thu Hà</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Kiểm soát nội bộ</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Nguyễn Mai Anh</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Kế toán thanh toán</p>
                          <p className="text-[10px] text-slate-500 italic">(Lập lệnh UNC)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Phạm Minh Đức</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Người đề nghị</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, ghi rõ họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-bold text-slate-900 font-mono">{payeeName || "NGUYỄN VĂN AN"}</p>
                        </div>
                      </div>

                      <div className="pt-2 text-[10px] text-slate-500 italic border-t border-slate-100 flex justify-between">
                        <span>* Đã đối soát thông tin tài khoản ngân hàng chính chủ của người thụ hưởng.</span>
                        <span>Đã phát hành lệnh chuyển khoản ngân hàng (UNC).</span>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* HEADER DOANH NGHIỆP & MẪU BIỂU PHIẾU CHI TIỀN MẶT */}
                      <div className="flex justify-between items-start border-b border-slate-200 pb-3">
                        <div>
                          <p className="font-extrabold uppercase text-xs text-slate-900">
                            CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Địa chỉ: Tòa nhà VietTax Tower, Cầu Giấy, TP. Hà Nội
                          </p>
                          <p className="text-[11px] text-slate-600 font-mono">
                            Mã số thuế: <strong>0109988776</strong>
                          </p>
                        </div>
                        <div className="text-right text-[11px]">
                          <p className="font-bold text-slate-800">Mẫu số: 02 - TT</p>
                          <p className="text-[10px] text-slate-500 italic">
                            (Ban hành theo TT số 200/2014/TT-BTC &amp; TT 133/2016/TT-BTC)
                          </p>
                          <p className="text-[10px] text-slate-600 mt-1 font-mono">
                            Quyển số: <strong>VL-2026/01</strong>
                          </p>
                          <p className="text-[10px] text-slate-600 font-mono">
                            Số: <strong>PC-VL-{payeeTaxCode ? payeeTaxCode.slice(-4) : "0088"}</strong>
                          </p>
                          <div className="mt-1 text-[10px] text-slate-600">
                            <span>Nợ: <strong>TK 642 / 154</strong></span> &bull; <span>Có: <strong>TK 1111</strong> (Tiền mặt)</span>
                            {result.taxAmount > 0 && <span> &bull; Có: <strong>TK 3335</strong></span>}
                          </div>
                        </div>
                      </div>

                      {/* TIÊU ĐỀ PHIẾU CHI */}
                      <div className="text-center py-2">
                        <h2 className="text-lg sm:text-xl font-black uppercase tracking-wide text-slate-900">
                          PHIẾU CHI
                        </h2>
                        <p className="text-[11px] italic text-slate-600 mt-0.5">
                          Ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm {new Date().getFullYear()}
                        </p>
                      </div>

                      {/* NỘI DUNG CHI TIẾT ĐỐI TƯỢNG & SỐ TIỀN */}
                      <div className="space-y-2 text-xs leading-relaxed">
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Họ và tên người nhận tiền:</span>
                          <span className="font-bold uppercase text-slate-900 font-mono">{payeeName || "NGUYỄN VĂN AN"}</span>
                        </div>
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Địa chỉ / Số CCCD:</span>
                          <span className="text-slate-800 font-mono">
                            {payeeIdNumber || "Chưa cập nhật"} &nbsp;&mdash;&nbsp; MST cá nhân: <strong>{payeeTaxCode || "Chưa cấp MST"}</strong>
                          </span>
                        </div>
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Lý do chi:</span>
                          <span className="text-slate-900 font-medium">{serviceDescription || "Chi trả thù lao cộng tác viên vụ việc"}</span>
                        </div>
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Số tiền thực chi (Net):</span>
                          <span className="text-sm font-black text-slate-900 font-mono">
                            {formatVND(result.netPayout)}
                          </span>
                        </div>
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Viết bằng chữ:</span>
                          <span className="font-bold italic text-slate-900">{docSoThanhChu(result.netPayout)}</span>
                        </div>
                        <div className="flex">
                          <span className="w-48 shrink-0 text-slate-700">Kèm theo:</span>
                          <span className="text-slate-700 italic">
                            Hợp đồng khoán việc, BBNT công việc &amp; {hasCommitment08 ? "Bản cam kết 08/CK-TNCN (Miễn trừ thuế)" : `Chứng từ khấu trừ thuế TNCN ${result.taxRatePercent}% (${formatVND(result.taxAmount)})`}
                          </span>
                        </div>
                      </div>

                      {/* BẢNG KÊ ĐỐI SOÁT TÀI CHÍNH */}
                      <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div>
                            <span className="text-slate-500 block">Tổng thù lao thỏa thuận (Gross)</span>
                            <span className="font-bold font-mono text-slate-900">{formatVND(result.gross)}</span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Thuế TNCN khấu trừ ({result.taxRatePercent}%)</span>
                            <span className={`font-bold font-mono ${result.taxAmount > 0 ? "text-rose-600" : "text-emerald-700"}`}>
                              {result.taxAmount > 0 ? `-${formatVND(result.taxAmount)}` : "0 đ (Miễn trừ Mẫu 08)"}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500 block">Thực lĩnh nhận tiền mặt (Net)</span>
                            <span className="font-black font-mono text-emerald-700 text-xs sm:text-sm">{formatVND(result.netPayout)}</span>
                          </div>
                        </div>
                      </div>

                      {/* KHỐI 5 CHỮ KÝ CHUẨN KẾ TOÁN TIỀN MẶT */}
                      <div className="pt-6 grid grid-cols-5 gap-2 text-center text-[11px] leading-tight">
                        <div>
                          <p className="font-bold text-slate-900">Giám đốc</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên, đóng dấu)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Trần Đình Toàn</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Kế toán trưởng</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Lê Thu Hà</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Người lập phiếu</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Phạm Minh Đức</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Thủ quỹ</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-semibold text-slate-700">Nguyễn Mai Anh</p>
                        </div>
                        <div>
                          <p className="font-bold text-slate-900">Người nhận tiền</p>
                          <p className="text-[10px] text-slate-500 italic">(Ký, ghi rõ họ tên)</p>
                          <div className="h-16"></div>
                          <p className="font-bold text-slate-900 font-mono">{payeeName || "NGUYỄN VĂN AN"}</p>
                        </div>
                      </div>

                      <div className="pt-2 text-[10px] text-slate-500 italic border-t border-slate-100">
                        * Đã nhận đủ số tiền (viết bằng chữ): {docSoThanhChu(result.netPayout)}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                /* TAB 2: BẢN CAM KẾT MẪU 08/CK-TNCN */
                <div
                  id="printable-commitment-08"
                  className="bg-white text-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-300 shadow-xs text-xs font-sans space-y-4 print-break-inside-avoid"
                >
                  {/* Quốc hiệu */}
                  <div className="text-center space-y-1">
                    <p className="font-black text-xs uppercase tracking-wider text-slate-900">
                      CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                    </p>
                    <p className="font-bold text-xs text-slate-800">
                      Độc lập - Tự do - Hạnh phúc
                    </p>
                    <p className="text-slate-400 text-xs">----------------***----------------</p>
                  </div>

                  {/* Tiêu đề Cam kết */}
                  <div className="text-center py-2">
                    <h2 className="text-base sm:text-lg font-black uppercase text-slate-900">
                      BẢN CAM KẾT
                    </h2>
                    <p className="text-[11px] italic text-slate-600">
                      (Áp dụng cho cá nhân nhận thu nhập và ước tính tổng thu nhập trong năm chưa đến mức phải nộp thuế TNCN)
                    </p>
                    <p className="text-xs font-bold text-slate-800 mt-1">
                      Mẫu số: 08/CK-TNCN
                    </p>
                    <p className="text-[10px] text-slate-500 italic">
                      (Ban hành kèm theo Thông tư số 80/2021/TT-BTC ngày 29/9/2021 của Bộ Tài chính)
                    </p>
                  </div>

                  {/* Đơn vị nhận */}
                  <div className="text-center font-bold text-xs text-slate-800 pb-1">
                    Kính gửi: CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX
                  </div>

                  {/* Thông tin điền sẵn */}
                  <div className="space-y-2 text-xs leading-relaxed">
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">1. Họ và tên người cam kết:</span>
                      <span className="font-bold uppercase text-slate-900 font-mono">{payeeName || "NGUYỄN VĂN AN"}</span>
                    </div>
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">2. Mã số thuế cá nhân:</span>
                      <span className="font-bold text-slate-900 font-mono">{payeeTaxCode || "..................................................."}</span>
                    </div>
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">3. Số CCCD / Hộ chiếu:</span>
                      <span className="text-slate-900 font-mono">{payeeIdNumber || "..................................................."}</span>
                    </div>
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">4. Nơi cư trú hiện tại:</span>
                      <span className="text-slate-800">Cộng hòa Xã hội Chủ nghĩa Việt Nam</span>
                    </div>
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">5. Tên tổ chức chi trả thu nhập:</span>
                      <span className="font-bold text-slate-900">CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX</span>
                    </div>
                    <div className="flex">
                      <span className="w-56 shrink-0 text-slate-700">6. Mã số thuế tổ chức chi trả:</span>
                      <span className="font-bold font-mono text-slate-900">0109988776</span>
                    </div>
                  </div>

                  {/* Nội dung cam kết pháp lý */}
                  <div className="space-y-2 text-xs leading-relaxed text-slate-800 pt-2 border-t border-slate-100">
                    <p className="font-bold">Tôi cam kết trong năm tính thuế 2026:</p>
                    <ul className="list-disc pl-5 space-y-1">
                      <li>
                        Tôi chỉ có duy nhất nguồn thu nhập tại <strong>Công ty Cổ phần Công nghệ và Thuế VietTax</strong>.
                      </li>
                      <li>
                        Ước tính tổng mức thu nhập chịu thuế của tôi trong năm sau khi trừ gia cảnh chưa đến mức phải nộp thuế (dưới <strong>132.000.000 đồng/năm</strong> đối với bản thân không có người phụ thuộc).
                      </li>
                    </ul>
                    <p>
                      Đề nghị Công ty tạm thời <strong>không khấu trừ thuế thu nhập cá nhân 10%</strong> khi chi trả các khoản tiền công, thù lao cho tôi theo quy định tại Điểm i Khoản 1 Điều 25 Thông tư 111/2013/TT-BTC.
                    </p>
                    <p className="italic text-[11px] text-slate-600">
                      Tôi xin hoàn toàn chịu trách nhiệm trước pháp luật về tính chính xác và trung thực của bản cam kết này.
                    </p>
                  </div>

                  {/* Chữ ký người làm cam kết */}
                  <div className="pt-6 flex justify-end">
                    <div className="text-center w-64 space-y-1 text-xs">
                      <p className="italic text-slate-600 text-[11px]">
                        Hà Nội, ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm {new Date().getFullYear()}
                      </p>
                      <p className="font-bold uppercase text-slate-900">
                        NGƯỜI LÀM CAM KẾT
                      </p>
                      <p className="text-[10px] text-slate-500 italic">
                        (Ký, ghi rõ họ tên)
                      </p>
                      <div className="h-16"></div>
                      <p className="font-bold text-slate-900 font-mono uppercase">
                        {payeeName || "NGUYỄN VĂN AN"}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Modal với các nút hành động */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pt-3.5 border-t border-slate-200 dark:border-slate-800 gap-3">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                💡 Chứng từ chuẩn khổ A4 portrait &bull; Tích hợp Isolated Iframe chống trang trắng 100% trong Chrome &amp; Foxit Reader.
              </span>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors cursor-pointer active:scale-95 shadow-xs"
                >
                  <Copy size={15} />
                  <span>{copied ? "Đã sao chép!" : "Sao chép nội dung"}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handlePrintDocument(
                      activePrintTab === "payment_voucher"
                        ? "printable-payment-voucher"
                        : "printable-commitment-08"
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs sm:text-sm transition-all shadow-md cursor-pointer active:scale-95"
                >
                  <Printer size={16} weight="bold" />
                  <span>In Ngay (Khổ A4)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPrintModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
