"use client";

import Decimal from "decimal.js";
import {
  FileText,
  X,
  CalendarCheck,
  Coins,
  Warning as AlertTriangle,
  Bank,
  HandCoins,
  Buildings as Building2,
  Printer,
  ForkKnife,
  Car,
  PhoneCall,
  TShirt,
  HouseLine,
  Target,
  Briefcase,
  Medal,
  Baby,
  Sparkle as Sparkles,
} from "@phosphor-icons/react";
import { Clock, Timer } from "lucide-react";
import { CalculatedEmployeePayroll } from "@/types/bang-luong-hang-loat";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";
import { formatVND, formatDeductionVND } from "@/lib/tien-ich/dinh-dang-tien-te";

export interface AllowanceOptionItem {
  code: string;
  name: string;
  category: "tax_exempt" | "taxable";
  defaultAmount: number;
  legalBasis: string;
  description: string;
  isInsuranceSubject?: boolean;
}

interface PayrollPayslipModalProps {
  employee: CalculatedEmployeePayroll;
  selectedMonth: string;
  isElevated: boolean;
  isLocked: boolean;
  allowanceOptions: AllowanceOptionItem[];
  onClose: () => void;
  onPrint: () => void;
  onToggleAllowance: (employeeCode: string, allowanceCode: string, enable: boolean) => void;
}

function renderAllowanceMicroIcon(code: string) {
  switch (code.toUpperCase()) {
    case "MEAL":
      return <ForkKnife size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "TRANSPORT":
      return <Car size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "PHONE":
      return <PhoneCall size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "UNIFORM":
      return <TShirt size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "HOUSING":
      return <HouseLine size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "ATTENDANCE":
      return <Target size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "RESPONSIBILITY":
      return <Briefcase size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "SENIORITY":
      return <Medal size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    case "CHILD_CARE":
      return <Baby size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />;
    default:
      return <Sparkles size={13} className="shrink-0 text-slate-400" />;
  }
}

export default function PayrollPayslipModal({
  employee,
  selectedMonth,
  isElevated,
  isLocked,
  allowanceOptions,
  onClose,
  onPrint,
  onToggleAllowance,
}: PayrollPayslipModalProps) {
  const actualWorkDays = employee.actualWorkDays !== undefined ? employee.actualWorkDays : 26;
  const standardWorkDays = employee.standardWorkDays || 26;
  const paidLeaveDays = employee.paidLeaveDays || 0;
  const unpaidLeaveDays = employee.unpaidLeaveDays || 0;
  const totalPaidDays = new Decimal(actualWorkDays).plus(paidLeaveDays).toDecimalPlaces(1).toNumber();
  const actualWorkHours =
    employee.actualWorkHours !== undefined
      ? employee.actualWorkHours
      : new Decimal(actualWorkDays).times(8).toDecimalPlaces(1).toNumber();
  const otNormalHours = employee.otNormalHours ?? 0;
  const otWeekendHours = employee.otWeekendHours ?? 0;
  const otHolidayHours = employee.otHolidayHours ?? 0;
  const nightHours = employee.nightHours ?? 0;
  const nightAllowanceAmount = employee.nightAllowanceAmount ?? 0;
  const otNightNormalHours = employee.otNightNormalHours ?? 0;
  const otNightWeekendHours = employee.otNightWeekendHours ?? 0;
  const otNightHolidayHours = employee.otNightHolidayHours ?? 0;
  const totalOTHours =
    employee.totalOTHours ??
    new Decimal(otNormalHours)
      .plus(otWeekendHours)
      .plus(otHolidayHours)
      .plus(otNightNormalHours)
      .plus(otNightWeekendHours)
      .plus(otNightHolidayHours)
      .toDecimalPlaces(1)
      .toNumber();
  const totalWorkHours =
    employee.totalWorkHours ??
    new Decimal(actualWorkHours).plus(totalOTHours).toDecimalPlaces(1).toNumber();
  const actualBaseSalary = employee.actualBaseSalary ?? employee.baseSalary;
  const isProbation = employee.contractType === "PROBATION" || employee.taxCalculationMethod === "FLAT_10";
  const isInsuranceExempt = employee.isInsuranceExemptDueToUnpaidLeave || isProbation;
  const canEditAllowances = isElevated && !isLocked;

  const exemptCatalog = allowanceOptions.filter((o) => o.category === "tax_exempt");
  const extraExempt = (employee.allowanceBreakdown || [])
    .filter((a) => a.category === "tax_exempt" && !exemptCatalog.some((c) => c.code === a.code))
    .map((a) => ({
      code: a.code,
      name: a.name,
      category: "tax_exempt" as const,
      defaultAmount: a.totalAmount,
      legalBasis: a.note || "",
      description: a.note || "",
    }));
  const allGroup1 = [...exemptCatalog, ...extraExempt];

  const taxableCatalog = allowanceOptions.filter((o) => o.category === "taxable");
  const extraTaxable = (employee.allowanceBreakdown || [])
    .filter((a) => a.category === "taxable" && !taxableCatalog.some((c) => c.code === a.code))
    .map((a) => ({
      code: a.code,
      name: a.name,
      category: "taxable" as const,
      defaultAmount: a.totalAmount,
      isInsuranceSubject: a.isInsuranceSubject,
      legalBasis: a.note || "",
      description: a.note || "",
    }));
  const allGroup2 = [...taxableCatalog, ...extraTaxable];

  return (
    <div className="payslip-modal-backdrop fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 print:static print:inset-auto print:z-auto print:bg-transparent print:backdrop-blur-none print:p-0 print:m-0 print:block print:w-full print:h-auto print:overflow-visible">
      <div
        id="payslip-modal-printable"
        className="printable-payslip payslip-modal-content bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150 print:border-none print:shadow-none print:rounded-none print:max-w-none print:w-full print:max-h-none print:h-auto print:overflow-visible print:p-2 print:m-0 print:gap-3.5 print:bg-white print:text-slate-900 print:animate-none print:transform-none print:opacity-100"
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between pb-4 border-b border-slate-100 dark:border-slate-800 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:pb-2">
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 rounded-2xl shadow-xs">
              <FileText size={24} weight="duotone" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Phiếu Lương Chi Tiết Gross - Net
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                  Tháng {selectedMonth.includes("-") ? `${selectedMonth.split("-")[1]}/${selectedMonth.split("-")[0]}` : selectedMonth}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400 mt-1">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  {formatFullName(employee.fullName)} ({employee.employeeCode})
                </span>
                <span>• {employee.department}</span>
                <span>• {employee.position || "Nhân viên"}</span>
                {isProbation ? (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-50/80 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                    Thử việc / Vãng lai (10%)
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                    HĐ chính thức
                  </span>
                )}
                {employee.isInsuranceExemptDueToUnpaidLeave && (
                  <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                    Nghỉ ≥14d (Miễn BH)
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors print:hidden cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Payslip Waterfall Body */}
        <div className="flex flex-col gap-4 text-xs print:gap-2">
          {/* Khối I: Thu nhập Gross */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 print:p-2.5 print:border-slate-300 print:rounded-xl print:bg-white">
            <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700 print:mb-1.5 print:pb-1">
              <span>I. TỔNG THU NHẬP GROSS</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {formatVND(employee.grossSalary)}
              </span>
            </div>

            {/* Thẻ thống kê giờ làm việc & tăng ca */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 p-3 bg-white dark:bg-slate-900/70 rounded-xl border border-slate-200/80 dark:border-slate-700/60 mb-3 shadow-2xs print:p-2 print:mb-2 print:gap-1.5">
              <div className="flex flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tổng giờ làm việc
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Clock size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                    {totalWorkHours} <span className="text-xs font-normal text-slate-500">giờ</span>
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  {actualWorkDays} ngày công ({actualWorkHours}h chuẩn)
                </span>
              </div>

              <div className="flex flex-col">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Số giờ tăng ca (OT)
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Timer size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {totalOTHours} <span className="text-xs font-normal text-slate-500">giờ</span>
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                  {totalOTHours > 0 || nightHours > 0
                    ? [
                        otNormalHours > 0 ? `Thường: ${otNormalHours}h` : "",
                        otWeekendHours > 0 ? `Nghỉ: ${otWeekendHours}h` : "",
                        otHolidayHours > 0 ? `Lễ: ${otHolidayHours}h` : "",
                        nightHours > 0 ? `Đêm: ${nightHours}h (+30%)` : "",
                        otNightNormalHours + otNightWeekendHours + otNightHolidayHours > 0
                          ? `OT Đêm: ${otNightNormalHours + otNightWeekendHours + otNightHolidayHours}h`
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" • ")
                    : "Không phát sinh OT"}
                </span>
              </div>

              <div className="flex flex-col col-span-2 sm:col-span-1 border-t sm:border-t-0 sm:border-l border-slate-100 dark:border-slate-800 pt-2 sm:pt-0 sm:pl-3">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Đơn giá lương giờ
                </span>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <Coins size={16} className="text-slate-500 dark:text-slate-400 shrink-0" />
                  <span className="text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                    {formatVND(employee.hourlyRate)}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Chuẩn {new Decimal(standardWorkDays).times(8).toNumber()}h / tháng
                </span>
              </div>
            </div>

            <div className="space-y-2.5 text-slate-600 dark:text-slate-300">
              <div>
                <div className="flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                  <span>1. Lương cơ bản theo ngày công thực tế:</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">{formatVND(actualBaseSalary)}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 pl-2 mt-0.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-medium text-[10px]">
                    <CalendarCheck size={12} className="shrink-0 text-slate-500" />
                    {paidLeaveDays > 0 ? (
                      <>Tổng {totalPaidDays}/{standardWorkDays} công tính lương ({actualWorkDays} thực tế + {paidLeaveDays} phép năm)</>
                    ) : (
                      <>{actualWorkDays}/{standardWorkDays} công ({actualWorkHours} giờ)</>
                    )}
                  </span>
                  {unpaidLeaveDays > 0 && (
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-rose-50/80 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 font-medium text-[10px]">
                      {unpaidLeaveDays} nghỉ không lương
                    </span>
                  )}
                  <span>
                    • Lương HĐ: <strong className="font-mono tabular-nums text-slate-700 dark:text-slate-300">{formatVND(employee.baseSalary)}</strong>
                  </span>
                </div>
              </div>

              {/* Cụm Phụ cấp & Hỗ trợ */}
              <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-2">
                <div className="flex justify-between items-baseline font-bold text-slate-900 dark:text-white">
                  <span>2. Phụ cấp &amp; Hỗ trợ (Tổng cộng):</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatVND(employee.totalAllowances ?? new Decimal(employee.taxableAllowances || 0).plus(employee.nonTaxableAllowances || 0).round().toNumber())}
                  </span>
                </div>

                {/* Nhóm 1: Miễn thuế */}
                <div className={`pl-2 space-y-1 ${employee.nonTaxableAllowances === 0 ? "print:hidden" : ""}`}>
                  <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                      <span>Nhóm 1: Phụ cấp miễn thuế TNCN (Ăn trưa, ĐT, Trang phục, Xăng xe, Nhà ở...):</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">{formatVND(employee.nonTaxableAllowances)}</span>
                  </div>

                  <div className="pl-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {allGroup1
                      .filter((item) => canEditAllowances || employee.allowanceBreakdown?.some((b) => b.code === item.code && b.totalAmount > 0))
                      .map((item) => {
                        const activeDetail = employee.allowanceBreakdown?.find((b) => b.code === item.code && b.totalAmount > 0);
                        const isChecked = !!activeDetail;
                        const currentAmount = activeDetail ? activeDetail.totalAmount : 0;
                        const excessTaxable = activeDetail?.excessTaxableAmount || 0;

                        return (
                          <label
                            key={item.code}
                            className={`flex flex-col justify-between p-1.5 px-2 rounded-xl border transition-all select-none ${
                              canEditAllowances ? "cursor-pointer" : ""
                            } ${
                              isChecked
                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-2xs print:p-1"
                                : "bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800/60 opacity-70 hover:opacity-100 hover:bg-slate-100/60 print:hidden"
                            } ${!isChecked ? "print:hidden" : ""}`}
                          >
                            <div className="flex items-start gap-1.5 min-w-0">
                              {canEditAllowances && (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={!canEditAllowances}
                                  onChange={(e) => onToggleAllowance(employee.employeeCode, item.code, e.target.checked)}
                                  className="w-3.5 h-3.5 mt-0.5 rounded text-slate-900 focus:ring-slate-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-slate-900 dark:accent-white shrink-0 print:hidden"
                                />
                              )}
                              <div className="mt-0.5">{renderAllowanceMicroIcon(item.code)}</div>
                              <span
                                className={`text-[11px] leading-tight break-words flex-1 ${
                                  isChecked ? "font-semibold text-slate-800 dark:text-slate-200" : "text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>

                            <div className="flex items-center justify-between pl-5 mt-1 text-[10px]">
                              {excessTaxable > 0 ? (
                                <span className="text-[9px] text-rose-500 font-medium">(Vượt trần: +{formatVND(excessTaxable)})</span>
                              ) : item.code === "MEAL" && isChecked && actualWorkDays < standardWorkDays ? (
                                <span className="text-[9px] text-emerald-700 dark:text-emerald-400 font-medium">
                                  Miễn thuế ({actualWorkDays}/{standardWorkDays} công thực tế)
                                </span>
                              ) : (
                                <span className="text-[9px] text-slate-400 dark:text-slate-500">Miễn thuế TNCN</span>
                              )}
                              <div className="font-mono tabular-nums text-right pl-1">
                                {isChecked ? (
                                  <span className="font-bold text-slate-500 dark:text-slate-400">{formatVND(currentAmount)}</span>
                                ) : (
                                  <span className="text-slate-400 dark:text-slate-500 italic">Định mức: {formatVND(item.defaultAmount)}</span>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>

                {/* Nhóm 2: Chịu thuế */}
                <div className={`pl-2 space-y-1 pt-1 ${employee.taxableAllowances === 0 ? "print:hidden" : ""}`}>
                  <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                      <span>Nhóm 2: Phụ cấp hiệu suất &amp; phúc lợi (Chịu thuế TNCN):</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-900 dark:text-white font-semibold">{formatVND(employee.taxableAllowances)}</span>
                  </div>

                  <div className="pl-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {allGroup2
                      .filter((item) => canEditAllowances || employee.allowanceBreakdown?.some((b) => b.code === item.code && b.totalAmount > 0))
                      .map((item) => {
                        const activeDetail = employee.allowanceBreakdown?.find((b) => b.code === item.code && b.totalAmount > 0);
                        const isChecked = !!activeDetail;
                        const currentAmount = activeDetail ? activeDetail.totalAmount : 0;
                        const isInsurance = item.isInsuranceSubject || activeDetail?.isInsuranceSubject;

                        return (
                          <label
                            key={item.code}
                            className={`flex flex-col justify-between p-1.5 px-2 rounded-xl border transition-all select-none ${
                              canEditAllowances ? "cursor-pointer" : ""
                            } ${
                              isChecked
                                ? "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 shadow-2xs print:p-1"
                                : "bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/60 dark:border-slate-800/60 opacity-70 hover:opacity-100 hover:bg-slate-100/60 print:hidden"
                            } ${!isChecked ? "print:hidden" : ""}`}
                          >
                            <div className="flex items-start gap-1.5 min-w-0">
                              {canEditAllowances && (
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={!canEditAllowances}
                                  onChange={(e) => onToggleAllowance(employee.employeeCode, item.code, e.target.checked)}
                                  className="w-3.5 h-3.5 mt-0.5 rounded text-slate-900 focus:ring-slate-500 border-slate-300 dark:border-slate-600 cursor-pointer accent-slate-900 dark:accent-white shrink-0 print:hidden"
                                />
                              )}
                              <div className="mt-0.5">{renderAllowanceMicroIcon(item.code)}</div>
                              <span
                                className={`text-[11px] leading-tight break-words flex-1 ${
                                  isChecked ? "font-semibold text-slate-800 dark:text-slate-200" : "text-slate-600 dark:text-slate-400"
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>

                            <div className="flex items-center justify-between pl-5 mt-1 text-[10px]">
                              {item.code === "ATTENDANCE" && (employee.attendanceDeductionAmount || 0) > 0 ? (
                                <span className="text-[9px] text-rose-600 dark:text-rose-400 font-medium">
                                  Trừ {formatVND(employee.attendanceDeductionAmount || 0)}
                                  {` (${[
                                    (employee.lateCount || 0) > 0 ? `Muộn ${employee.lateCount}l` : "",
                                    (employee.unexcusedAbsenceDays || 0) > 0 ? `Vắng KP ${employee.unexcusedAbsenceDays}d` : "",
                                  ].filter(Boolean).join(", ")})`}
                                </span>
                              ) : isInsurance ? (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                  Đóng BHXH
                                </span>
                              ) : (
                                <span className="text-[9px] text-slate-400 dark:text-slate-500">Chịu thuế TNCN</span>
                              )}
                              <div className="font-mono tabular-nums text-right pl-1">
                                {isChecked ? (
                                  <span className="font-bold text-slate-500 dark:text-slate-400">{formatVND(currentAmount)}</span>
                                ) : (
                                  <span className="text-slate-400 dark:text-slate-500 italic">Định mức: {formatVND(item.defaultAmount)}</span>
                                )}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                  </div>
                </div>
              </div>

              {/* Nhóm 3: OT */}
              <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1.5">
                <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                  <span className="flex items-center gap-1.5">
                    <Timer size={14} className="text-slate-500 shrink-0" />
                    <span>3. Nhóm 3: Tiền làm thêm giờ (OT 150%-390%) &amp; Làm đêm (+30%):</span>
                    <span className="ml-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {totalOTHours}h OT{nightHours > 0 ? ` • ${nightHours}h đêm` : ""}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums font-medium">
                    {formatVND(new Decimal(employee.totalOTAmount || 0).plus(nightAllowanceAmount).round().toNumber())}
                  </span>
                </div>

                {employee.totalOTAmount > 0 || totalOTHours > 0 || nightHours > 0 || nightAllowanceAmount > 0 ? (
                  <div className="pl-4 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
                    {nightHours > 0 && (
                      <div className="flex items-center justify-between px-2 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[10px]">
                        <span>Phụ cấp làm việc ban đêm 22h-06h (+30% BLLĐ, miễn thuế):</span>
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {nightHours} giờ • {formatVND(nightAllowanceAmount)}
                        </span>
                      </div>
                    )}
                    {(employee.totalOTAmount > 0 || totalOTHours > 0) && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs text-[10px]">
                        <div>
                          <span className="text-slate-500">Ngày thường (150%): </span>
                          <strong className="font-mono text-slate-900 dark:text-white">{otNormalHours} giờ</strong>
                          {employee.otNormalAmount > 0 && (
                            <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otNormalAmount)}</div>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-500">Ngày nghỉ (200%): </span>
                          <strong className="font-mono text-slate-900 dark:text-white">{otWeekendHours} giờ</strong>
                          {employee.otWeekendAmount > 0 && (
                            <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otWeekendAmount)}</div>
                          )}
                        </div>
                        <div>
                          <span className="text-slate-500">Ngày lễ (300%): </span>
                          <strong className="font-mono text-slate-900 dark:text-white">{otHolidayHours} giờ</strong>
                          {employee.otHolidayAmount > 0 && (
                            <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otHolidayAmount)}</div>
                          )}
                        </div>
                        {otNightNormalHours > 0 && (
                          <div>
                            <span className="text-slate-500">OT Đêm thường (210%): </span>
                            <strong className="font-mono text-slate-900 dark:text-white">{otNightNormalHours} giờ</strong>
                            {(employee.otNightNormalAmount || 0) > 0 && (
                              <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otNightNormalAmount || 0)}</div>
                            )}
                          </div>
                        )}
                        {otNightWeekendHours > 0 && (
                          <div>
                            <span className="text-slate-500">OT Đêm nghỉ (270%): </span>
                            <strong className="font-mono text-slate-900 dark:text-white">{otNightWeekendHours} giờ</strong>
                            {(employee.otNightWeekendAmount || 0) > 0 && (
                              <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otNightWeekendAmount || 0)}</div>
                            )}
                          </div>
                        )}
                        {otNightHolidayHours > 0 && (
                          <div>
                            <span className="text-slate-500">OT Đêm lễ (390%): </span>
                            <strong className="font-mono text-slate-900 dark:text-white">{otNightHolidayHours} giờ</strong>
                            {(employee.otNightHolidayAmount || 0) > 0 && (
                              <div className="font-mono text-[9px] text-slate-500">{formatVND(employee.otNightHolidayAmount || 0)}</div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>• Phần trả theo giờ bình thường (chịu thuế TNCN):</span>
                      <span className="font-mono tabular-nums">{formatVND(employee.otTaxableAmount)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500 dark:text-slate-400 font-medium">
                      <span>• Phần chênh OT &amp; Làm đêm (MIỄN THUẾ TNCN theo Điều 9 TT 111/2013):</span>
                      <span className="font-mono tabular-nums">
                        {formatDeductionVND(new Decimal(employee.otExemptAmount || 0).plus(nightAllowanceAmount).round().toNumber())}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="pl-4 text-[11px] text-slate-400 flex items-center gap-1.5">
                    <span className="w-1 h-1 rounded-full bg-slate-300 dark:bg-slate-600"></span>
                    <span>
                      Số giờ tăng ca: <strong className="text-slate-600 dark:text-slate-400">0 giờ</strong> • Không phát sinh giờ làm thêm trong kỳ
                    </span>
                  </div>
                )}
              </div>

              {/* Nhóm 4: Thưởng */}
              {employee.bonusAmount !== undefined && employee.bonusAmount > 0 && (
                <div className="pt-2 border-t border-dashed border-slate-200 dark:border-slate-700/80 space-y-1">
                  <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      <span>4. Thưởng hiệu quả / KPI / Dự án:</span>
                      <span className="text-[10px] font-normal text-slate-500">(Tính thuế TNCN, không trích BHXH)</span>
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 font-bold">
                      {formatVND(employee.bonusAmount)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Khối II: Bảo hiểm & Thuế TNCN */}
          <div className="p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60 print:p-2.5 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:rounded-xl print:bg-white">
            <div className="flex justify-between items-center font-bold text-slate-800 dark:text-slate-200 text-sm mb-2 pb-2 border-b border-slate-200 dark:border-slate-700 print:mb-1 print:pb-1">
              <span>II. BẢO HIỂM NLĐ &amp; NGHĨA VỤ THUẾ TNCN</span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {formatDeductionVND(new Decimal(employee.totalInsuranceEmployee || 0).plus(employee.pitAmount || 0).round().toNumber())}
              </span>
            </div>

            {isProbation && (
              <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] text-amber-800 dark:text-amber-300 flex items-start gap-2 mb-2.5 print:p-2 print:mb-1.5">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <div>
                  <div className="font-bold">Hợp đồng Thử việc / Vãng lai dưới 3 tháng:</div>
                  <div>
                    Không thuộc đối tượng tham gia BHXH bắt buộc. Khấu trừ thuế TNCN 10% tại nguồn theo Điều 25 Thông tư 111/2013/TT-BTC đối với thu nhập từ 2.000.000đ trở lên. Không áp dụng giảm trừ gia cảnh người phụ thuộc.
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5 text-slate-600 dark:text-slate-300 print:space-y-1">
              <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold">
                <span>Tổng bảo hiểm bắt buộc NLĐ đóng (10.5%):</span>
                <span className="font-mono tabular-nums">
                  {isInsuranceExempt ? "0 đ (Miễn đóng BH)" : formatDeductionVND(employee.totalInsuranceEmployee)}
                </span>
              </div>

              {!isInsuranceExempt && (
                <div className="pl-4 text-[11px] text-slate-400 dark:text-slate-500 space-y-0.5">
                  <div className="flex justify-between">
                    <span>• BHXH (8%):</span>
                    <span className="font-mono tabular-nums">{formatDeductionVND(employee.bhxhEmployee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• BHYT (1.5%):</span>
                    <span className="font-mono tabular-nums">{formatDeductionVND(employee.bhytEmployee)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>• BHTN (1%):</span>
                    <span className="font-mono tabular-nums">{formatDeductionVND(employee.bhtnEmployee)}</span>
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-1 border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                <span className="flex items-center gap-1.5 flex-wrap">
                  <span>Thu nhập chịu thuế (TNCT):</span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-normal">
                    (Gross {formatVND(employee.grossSalary)} - Miễn thuế {formatVND(new Decimal(employee.nonTaxableAllowances || 0).plus(employee.otExemptAmount || 0).round().toNumber())})
                  </span>
                </span>
                <span className="font-mono tabular-nums">{formatVND(employee.taxableIncome)}</span>
              </div>

              {isProbation ? (
                <div className="flex justify-between text-slate-500 dark:text-slate-400 text-[11px]">
                  <span>Giảm trừ gia cảnh bản thân &amp; người phụ thuộc:</span>
                  <span className="font-mono">0 đ (Không áp dụng HĐ Thử việc / Vãng lai)</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <span>Giảm trừ gia cảnh bản thân:</span>
                    <span className="font-mono tabular-nums">{formatVND(employee.personalDeduction)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Giảm trừ {employee.dependentsCount} người phụ thuộc:</span>
                    <span className="font-mono tabular-nums">{formatVND(employee.dependentDeduction)}</span>
                  </div>
                </>
              )}

              <div className="flex justify-between">
                <span>Thu nhập tính thuế:</span>
                <span className="font-mono tabular-nums font-medium">{formatVND(employee.assessableIncome)}</span>
              </div>

              <div className="flex justify-between text-slate-700 dark:text-slate-300 font-semibold">
                <span>
                  {isProbation
                    ? "Thuế TNCN khấu trừ 10% tại nguồn (Điều 25 TT 111/2013):"
                    : "Thuế TNCN phải nộp (Biểu lũy tiến từng phần):"}
                </span>
                <span className="font-mono tabular-nums">{formatDeductionVND(employee.pitAmount)}</span>
              </div>
            </div>
          </div>

          {/* Khối III: Lương Net & Thực lĩnh */}
          <div className="p-4 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-200 dark:border-blue-900/50 print:p-2.5 print:border-slate-300 print:break-inside-avoid print-break-inside-avoid print:rounded-xl print:bg-white">
            <div className="flex justify-between items-center font-extrabold text-blue-900 dark:text-blue-300 text-sm mb-2 pb-2 border-b border-blue-200 dark:border-blue-800 print:mb-1 print:pb-1">
              <span>III. LƯƠNG NET (Gross - BH NLĐ - Thuế TNCN)</span>
              <span className="font-mono tabular-nums text-base">{formatVND(employee.netSalary)}</span>
            </div>

            <div className="space-y-1.5 text-slate-700 dark:text-slate-300 print:space-y-1">
              <div className="flex justify-between text-slate-700 dark:text-slate-300">
                <span>Khấu trừ tạm ứng lương trong kỳ (EWA / Advance):</span>
                <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">{formatDeductionVND(employee.advanceAmount)}</span>
              </div>
              {employee.otherDeductions !== undefined && employee.otherDeductions > 0 && (
                <div className="flex justify-between text-rose-600 dark:text-rose-400">
                  <span>Các khoản khấu trừ khác (Kỷ luật, bồi hoàn, công nợ):</span>
                  <span className="font-mono tabular-nums font-medium">{formatDeductionVND(employee.otherDeductions)}</span>
                </div>
              )}

              {employee.advanceAmount > 0 && (() => {
                const baseEarned = employee.actualBaseSalary || employee.baseSalary || 0;
                if (baseEarned > 0 && employee.advanceAmount > baseEarned * 0.7) {
                  const ratio = new Decimal(employee.advanceAmount).dividedBy(baseEarned).times(100).round().toNumber();
                  return (
                    <div className="mt-2.5 p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl text-[11px] text-rose-900 dark:text-rose-200 flex items-start gap-2 print:hidden">
                      <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" weight="fill" />
                      <div>
                        <strong className="block text-rose-800 dark:text-rose-300">Cảnh báo Quản trị dòng tiền (Chính sách EWA):</strong>
                        <span>
                          Khoản tạm ứng ({formatVND(employee.advanceAmount)}) chiếm <strong>{ratio}%</strong> lương công chuẩn tích lũy ({formatVND(baseEarned)}), vượt trần an toàn 70%. Cần giám sát chặt chẽ ngày công thực tế của nhân sự để tránh rủi ro nợ khó đòi nếu nhân sự nghỉ việc trước ngày chốt lương!
                        </span>
                      </div>
                    </div>
                  );
                }
                return null;
              })()}
            </div>

            {employee.isNegativeTakeHome ? (
              <div className="mt-3 p-4 bg-rose-600 text-white rounded-2xl flex flex-col gap-2 shadow-lg border border-rose-500 print:mt-1.5 print:p-2.5">
                <div className="flex justify-between items-center">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider block">NỢ LƯƠNG KỲ SAU (CLAWBACK)</span>
                    <span className="text-[11px] opacity-90">Tạm ứng vượt quá mức lương thực nhận</span>
                  </div>
                  <span className="text-2xl font-extrabold tabular-nums tracking-tight font-mono">
                    {formatVND(employee.finalTakeHome)}
                  </span>
                </div>
                <div className="p-2.5 bg-rose-700/60 rounded-xl text-[11px] leading-relaxed border border-rose-400/40">
                  <strong>Cảnh báo Kế toán &amp; Nhân sự:</strong> Nhân viên đã tạm ứng {formatVND(employee.advanceAmount)} trong kỳ, vượt quá mức Net thực nhận ({formatVND(employee.netSalary)}). Số dư nợ <strong>{formatVND(employee.clawbackAmount ?? Math.abs(employee.finalTakeHome))}</strong> sẽ được tự động cấn trừ vào kỳ lương tháng tiếp theo. Lệnh chi trả ngân hàng kỳ này được giữ ở mức <strong>0 đ</strong> để bảo đảm an toàn quỹ doanh nghiệp.
                </div>
              </div>
            ) : (
              <div className="mt-3 p-4 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-2xl flex justify-between items-center shadow-xs border border-slate-800 dark:border-slate-100 print:mt-1.5 print:p-2.5">
                <div>
                  <span className="text-xs font-bold block uppercase tracking-wider text-slate-300 dark:text-slate-600">
                    {employee.bankAccountNumber ? "THỰC LĨNH CHUYỂN KHOẢN" : "THỰC LĨNH CHI TIỀN MẶT"}
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">(Net trừ Tạm ứng &amp; Khấu trừ kỳ này)</span>
                </div>
                <span className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight font-mono text-white dark:text-slate-900">
                  {formatVND(employee.finalTakeHome)}
                </span>
              </div>
            )}

            <div className="mt-2.5 px-3 py-2 bg-white/80 dark:bg-slate-900/80 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 flex items-center justify-between border border-blue-200/60 dark:border-blue-900/50 print:mt-1.5 print:px-2.5 print:py-1">
              <span className="flex items-center gap-1.5 font-medium">
                {employee.bankAccountNumber ? (
                  <Bank size={15} className="text-slate-500 dark:text-slate-400 shrink-0" />
                ) : (
                  <HandCoins size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span>
                  Hình thức chi trả: <strong>{employee.bankAccountNumber ? (employee.bankName || "Chuyển khoản ngân hàng") : "Chi tiền mặt tại quỹ"}</strong>
                </span>
              </span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {employee.bankAccountNumber ? employee.bankAccountNumber : "Tiền mặt (Chưa có STK)"}
              </span>
            </div>
          </div>

          {/* Khối IV: Chi phí Doanh nghiệp đóng (chỉ hiển thị cho Quản trị/Kế toán) */}
          {isElevated && (
            <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl text-[11px] text-slate-600 dark:text-slate-300 flex justify-between items-center border border-slate-200/60 dark:border-slate-700/60 print:p-2 print:border-slate-300 print:break-inside-avoid print:bg-white">
              <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Building2 size={14} className="text-slate-500 shrink-0" />
                <span>IV. TỔNG CHI PHÍ NHÂN SỰ DOANH NGHIỆP (Gross + 21.5% BH NSDLĐ):</span>
              </span>
              <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-100">
                {formatVND(employee.totalEmployerCost)}
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400 ml-1.5">
                  (Gồm {isInsuranceExempt ? "0 đ BH" : `${formatVND(employee.totalInsuranceEmployer)} BH DN`})
                </span>
              </span>
            </div>
          )}

          {/* Khối chữ ký xác nhận chứng từ */}
          <div className="pt-3 pb-1 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center print:border-slate-300 print:break-inside-avoid print:pt-2.5">
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Người lập biểu</span>
              <span className="text-[9px] text-slate-400 italic">(Ký, họ tên)</span>
              <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Bộ phận C&amp;B</span>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Kế toán trưởng</span>
              <span className="text-[9px] text-slate-400 italic">(Ký, họ tên)</span>
              <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Kiểm soát</span>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Giám đốc</span>
              <span className="text-[9px] text-slate-400 italic">(Ký, đóng dấu)</span>
              <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                <span className="text-[10px] text-slate-500 font-medium">Thủ trưởng đơn vị</span>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 uppercase">Người nhận tiền</span>
              <span className="text-[9px] text-slate-400 italic">
                {employee.bankAccountNumber ? "(Xác nhận qua NH)" : "(Ký nhận tiền mặt)"}
              </span>
              <div className="h-14 sm:h-16 print:h-12 flex items-end justify-center">
                <span className="text-[10px] text-slate-500 font-medium">{formatFullName(employee.fullName)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-between items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="flex items-center gap-1.5 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 active:bg-black text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 border border-slate-900 dark:border-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer active:scale-95"
          >
            <Printer size={15} />
            <span>In Phiếu Lương / Xuất PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}
