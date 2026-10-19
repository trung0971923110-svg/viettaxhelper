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
} from "@phosphor-icons/react";
import { TAX_RULES } from "@/constants/quy-tac-thue";
import { formatVND } from "@/lib/tien-ich/dinh-dang-tien-te";
import Decimal from "decimal.js";
import CurrencyInput from "@/components/dung-chung/o-nhap-tien-te";

export default function CasualTaxPage() {
  const [contractAmount, setContractAmount] = useState<number>(5_000_000);
  const [residencyStatus, setResidencyStatus] = useState<"resident" | "non-resident">("resident");
  const [hasCommitment08, setHasCommitment08] = useState<boolean>(false);
  const [paymentType, setPaymentType] = useState<"gross" | "net">("gross");
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedCalculation, setCopiedCalculation] = useState<boolean>(false);
  const [showCommitmentModal, setShowCommitmentModal] = useState<boolean>(false);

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
      };
    }

    // Có cam kết 08/CK-TNCN hợp lệ: Tạm thời không khấu trừ thuế 10%
    if (hasCommitment08) {
      return {
        gross: rawAmt,
        taxAmount: 0,
        netPayout: rawAmt,
        employerCost: rawAmt,
        taxRatePercent: 0,
        isExemptDueToCommitment: true,
        isUnderThreshold: false,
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
      };
    }
  }, [contractAmount, residencyStatus, hasCommitment08, paymentType]);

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

  return (
    <div className="w-full max-w-7xl 2xl:max-w-[1700px] 3xl:max-w-[2100px] 4xl:max-w-[2400px] mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 md:py-8 font-sans min-h-[calc(100vh-140px)] flex flex-col">
      {/* 1. Header */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-xs font-bold border border-blue-200/80 dark:border-blue-800/80 mb-2">
            <Calculator size={14} weight="bold" />
            <span>Công cụ tính thuế vãng lai & thời vụ (TT 111/2013 & TT 80/2021)</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Tính thuế Thu nhập Vãng lai / Thời vụ (10% - 20%)
          </h1>
          <p className="text-xs md:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            Tính nhanh tiền thuế khấu trừ nộp ngân sách, số tiền thực trả cho cộng tác viên/freelancer, và hỗ trợ tạo Mẫu cam kết 08/CK-TNCN chuẩn mực.
          </p>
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
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs md:text-sm font-bold transition-all shadow-md cursor-pointer active:scale-95"
          >
            <Printer size={16} weight="bold" />
            <span>In Phiếu chi &amp; Khấu trừ</span>
          </button>
        </div>
      </div>

      {/* 2. GRID NỘI DUNG CHÍNH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 2xl:gap-8 items-start flex-1">
        {/* CỘT TRÁI: FORM THÔNG SỐ (5 CỘT) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-xs space-y-4 print:hidden">
          {/* Kiểu thỏa thuận thanh toán */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wide">
              Hình thức hợp đồng thù lao:
            </label>
            <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-bold">
              <button
                type="button"
                onClick={() => setPaymentType("gross")}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  paymentType === "gross"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Lương Gross (Khấu trừ thuế)
              </button>
              <button
                type="button"
                onClick={() => setPaymentType("net")}
                className={`py-2 rounded-lg transition-all cursor-pointer ${
                  paymentType === "net"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Lương Net (DN chịu thay thuế)
              </button>
            </div>
          </div>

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
              {[1_500_000, 3_000_000, 5_000_000, 10_000_000, 20_000_000, 50_000_000].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setContractAmount(v)}
                  className="px-2 py-0.5 rounded text-[11px] font-mono bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
                >
                  {v < 2_000_000 ? `${v / 1_000_000}Tr (<2Tr)` : `${v / 1_000_000}Tr`}
                </button>
              ))}
            </div>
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

          {/* CÔNG TẮC VÀNG: ALERT CARD TƯƠNG TÁC MẪU CAM KẾT 08/CK-TNCN */}
          {residencyStatus === "resident" && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <div
                className={`relative rounded-2xl border-2 transition-all overflow-hidden ${
                  hasCommitment08
                    ? "bg-gradient-to-b from-amber-50/90 to-amber-100/70 dark:from-amber-950/40 dark:to-amber-900/30 border-amber-500 dark:border-amber-500 ring-2 ring-amber-500/25 shadow-md"
                    : "bg-amber-50/50 dark:bg-amber-950/25 border-amber-300/80 dark:border-amber-800/80 hover:border-amber-400 dark:hover:border-amber-700 shadow-2xs"
                }`}
              >
                {/* Phần thân trên: Tiêu đề + Công tắc gạt (Golden Switch) */}
                <div
                  onClick={() => setHasCommitment08(!hasCommitment08)}
                  className="p-3.5 pb-2.5 flex items-center justify-between gap-3 cursor-pointer select-none"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        hasCommitment08
                          ? "bg-amber-500 text-white shadow-xs"
                          : "bg-amber-200/90 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200"
                      }`}
                    >
                      <ShieldCheck size={18} weight={hasCommitment08 ? "fill" : "bold"} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-amber-950 dark:text-amber-100">
                          Bản Cam Kết Mẫu 08/CK-TNCN
                        </span>
                        <span
                          className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md ${
                            hasCommitment08
                              ? "bg-emerald-600 text-white"
                              : "bg-amber-200/90 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200"
                          }`}
                        >
                          {hasCommitment08 ? "MIỄN TRỪ 10%" : "ĐIỀU KIỆN"}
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
                      aria-checked={hasCommitment08}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHasCommitment08(!hasCommitment08);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-amber-500/30 ${
                        hasCommitment08 ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          hasCommitment08 ? "translate-x-5" : "translate-x-0"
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

                  {hasCommitment08 ? (
                    <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300/80 dark:border-emerald-800/80 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5">
                        <CheckCircle size={14} weight="fill" className="text-emerald-600" />
                        Đã áp dụng: Khấu trừ 0 đ (CTV nhận đủ 100%)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowCommitmentModal(true)}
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
                        onClick={() => setShowCommitmentModal(true)}
                        className="font-bold underline text-amber-800 dark:text-amber-300 hover:text-amber-950 cursor-pointer"
                      >
                        Xem trước Mẫu 08
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Căn cứ pháp lý */}
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1">
            <p className="font-bold text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-600" /> Căn cứ pháp lý:
            </p>
            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              • Điểm i Khoản 1 Điều 25 Thông tư 111/2013/TT-BTC.
              <br />
              • Thông tư 80/2021/TT-BTC hướng dẫn Mẫu 08/CK-TNCN.
            </p>
          </div>
        </div>

        {/* CỘT PHẢI: KẾT QUẢ VÀ PHIẾU THANH TOÁN (7 CỘT) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card Tổng quan số liệu */}
          <div className="p-5 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white rounded-2xl shadow-xl border border-slate-800">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <span className="text-[11px] font-bold tracking-wider uppercase text-blue-400">
                  Thực nhận chuyển khoản (Net Payout)
                </span>
                <h3 className="text-2xl font-black tracking-tight text-white mt-0.5 font-mono">
                  {formatVND(result.netPayout)}
                </h3>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">Tiền thuế TNCN</span>
                <span className={`text-lg font-mono font-bold ${result.taxAmount > 0 ? "text-rose-400" : "text-emerald-400"}`}>
                  {result.taxAmount > 0 ? `-${formatVND(result.taxAmount)}` : "0 đ (Miễn/Không trừ)"}
                </span>
              </div>
            </div>

            {/* 3 Thẻ chỉ số */}
            <div className="grid grid-cols-3 gap-3 pt-4">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Tổng thù lao Gross</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-slate-100 mt-0.5 block">
                  {formatVND(result.gross)}
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Thuế suất áp dụng</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-amber-400 mt-0.5 block">
                  {result.taxRatePercent}%
                </span>
              </div>

              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span className="text-[10px] text-slate-400 block">Doanh nghiệp chi trả</span>
                <span className="text-xs sm:text-sm font-mono font-bold text-blue-400 mt-0.5 block">
                  {formatVND(result.employerCost)}
                </span>
              </div>
            </div>
          </div>

          {/* Diễn giải chi tiết & Trạng thái chứng từ */}
          <div className="bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide flex items-center gap-1.5">
              <Receipt size={16} className="text-blue-600" />
              Diễn giải nghĩa vụ khấu trừ thuế
            </h4>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2 flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">1. Số tiền thù lao theo thỏa thuận (Gross):</span>
                <span className="font-mono font-bold">{formatVND(result.gross)}</span>
              </div>

              <div className="py-2 flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">2. Mức khấu trừ theo quy định:</span>
                <span className="font-mono font-semibold">
                  {residencyStatus === "non-resident" ? "20% (Không cư trú)" : "10% (Cá nhân cư trú)"}
                </span>
              </div>

              <div className="py-2 flex justify-between items-center">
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

              <div className="py-2.5 flex justify-between items-center font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800/60 px-3 rounded-xl mt-1">
                <span>4. SỐ TIỀN THỰC CHI TRẢ (NET):</span>
                <span className="font-mono text-base text-emerald-600 dark:text-emerald-400">
                  {formatVND(result.netPayout)}
                </span>
              </div>
            </div>
          </div>

          {/* Banner Hướng dẫn Mẫu 08/CK-TNCN */}
          <div className="p-4 rounded-2xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
            <AlertTriangle size={24} weight="duotone" className="text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <h5 className="font-bold text-amber-900 dark:text-amber-200">
                Lưu ý quan trọng cho Kế toán Doanh nghiệp:
              </h5>
              <p className="text-amber-800/90 dark:text-amber-300/90 leading-relaxed text-[11px]">
                Bản cam kết 08/CK-TNCN chỉ có giá trị khi người nhận tiền <strong>đã được cấp Mã số thuế (MST)</strong> tại thời điểm lập cam kết. Cuối năm, doanh nghiệp vẫn phải tổng hợp danh sách cá nhân này vào phụ lục bảng kê quyết toán thuế TNCN mẫu 05-2/BK-TNCN.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowCommitmentModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs active:scale-95"
                >
                  <FileText size={14} weight="bold" />
                  <span>Xem &amp; Lấy nội dung Mẫu 08/CK-TNCN</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL XEM & SAO CHÉP MẪU CAM KẾT 08/CK-TNCN */}
      {showCommitmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FileText size={20} className="text-blue-600" />
                <h3 className="text-sm md:text-base font-bold text-slate-900 dark:text-white">
                  Bản Cam Kết Mẫu 08/CK-TNCN (Thông tư 80/2021/TT-BTC)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCommitmentModal(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 text-xs font-mono leading-relaxed bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 whitespace-pre-wrap select-text">
              {`CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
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
(Ký, ghi rõ họ tên)`}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500">
                Bạn có thể sao chép văn bản này để in hoặc dán vào Word/hợp đồng.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyTemplate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-colors cursor-pointer shadow-xs active:scale-95"
                >
                  <Copy size={14} />
                  <span>{copied ? "Đã sao chép!" : "Sao chép toàn bộ"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCommitmentModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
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
