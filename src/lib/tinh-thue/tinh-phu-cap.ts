import Decimal from "decimal.js";
import {
  AllowanceDefinition,
  EmployeeAllowanceItem,
  AllowanceCalculationDetail,
  AllowanceSummaryResult,
} from "@/types/phu-cap";
import type { ContractType } from "@/types/bang-luong-hang-loat";

/**
 * DANH MỤC PHỤ CẤP TIÊU CHUẨN THEO LUẬT THUẾ TNCN & BHXH VIỆT NAM (2026)
 * ==============================================================================
 */
export const STANDARD_ALLOWANCE_CATALOG: AllowanceDefinition[] = [
  // --- NHÓM 1: CÁC PHỤ CẤP MIỄN THUẾ TNCN (CÓ ĐIỀU KIỆN / HẠN MỨC) ---
  {
    id: "alw_meal",
    code: "MEAL",
    name: "Tiền ăn trưa / Ăn giữa ca",
    category: "tax_exempt",
    taxFreeLimit: 730000,
    isTaxExempt: true,
    isInsuranceSubject: false,
    description: "Miễn tối đa 730.000 đ/tháng nếu chi tiền mặt. Phần dôi dư cộng vào thu nhập tính thuế.",
    legalBasis: "Khoản 4 Điều 22 Thông tư 26/2015/TT-BTC & TT 111/2013",
    defaultAmount: 730000,
  },
  {
    id: "alw_uniform",
    code: "UNIFORM",
    name: "Phụ cấp Trang phục",
    category: "tax_exempt",
    taxFreeLimit: 416667, // 5.000.000 / 12
    isTaxExempt: true,
    isInsuranceSubject: false,
    description: "Miễn tối đa 5.000.000 đ/người/năm (~416.667 đ/tháng) nếu chi bằng tiền mặt. May bằng hiện vật miễn toàn bộ.",
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    defaultAmount: 416000,
  },
  {
    id: "alw_phone",
    code: "PHONE",
    name: "Phụ cấp Điện thoại / Liên lạc",
    category: "tax_exempt",
    taxFreeLimit: 0, // Miễn toàn bộ theo khoán chi
    isTaxExempt: true,
    isInsuranceSubject: false,
    description: "Miễn toàn bộ theo mức khoán chi thực tế phục vụ công việc theo quy chế tài chính công ty.",
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    defaultAmount: 300000,
  },
  {
    id: "alw_transport",
    code: "TRANSPORT",
    name: "Tiền Xăng xe / Đi lại (Công tác phí)",
    category: "tax_exempt",
    taxFreeLimit: 0, // Miễn toàn bộ theo khoán công tác
    isTaxExempt: true,
    isInsuranceSubject: false,
    description: "Miễn theo mức khoán chi công tác phục vụ hoạt động sản xuất kinh doanh có chứng từ / quy chế.",
    legalBasis: "Tiết đ.4 Điểm đ Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    defaultAmount: 500000,
  },
  {
    id: "alw_housing",
    code: "HOUSING",
    name: "Hỗ trợ Nhà ở (Thuê nhà hộ)",
    category: "tax_exempt",
    taxFreeLimit: 0, // Tính theo công thức 15%
    isTaxExempt: false,
    isInsuranceSubject: false,
    description: "Tính vào thu nhập chịu thuế theo số thực tế chi nhưng không vượt quá 15% tổng thu nhập chịu thuế khác.",
    legalBasis: "Điểm đ.1 Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC",
    defaultAmount: 0,
  },

  // --- NHÓM 2: PHỤ CẤP THEO HIỆU SUẤT & PHÚC LỢI (CHỊU THUẾ TNCN) ---
  {
    id: "alw_attendance",
    code: "ATTENDANCE",
    name: "Phụ cấp Chuyên cần",
    category: "taxable",
    taxFreeLimit: 0,
    isTaxExempt: false,
    isInsuranceSubject: false,
    description: "Thưởng đi làm đầy đủ, đúng giờ. Chịu thuế TNCN 100%, không trích nộp BHXH.",
    legalBasis: "Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC & QĐ 595/QĐ-BHXH",
    defaultAmount: 500000,
  },
  {
    id: "alw_responsibility",
    code: "RESPONSIBILITY",
    name: "Phụ cấp Trách nhiệm / Chức vụ",
    category: "taxable",
    taxFreeLimit: 0,
    isTaxExempt: false,
    isInsuranceSubject: true,
    description: "Khoản phụ cấp gắn với vị trí chức danh, quản lý. Chịu thuế TNCN và TÍNH VÀO LƯƠNG ĐÓNG BHXH.",
    legalBasis: "Điểm b Khoản 1 Điều 30 Thông tư 59/2015/TT-BLĐTBXH",
    defaultAmount: 1000000,
  },
  {
    id: "alw_seniority",
    code: "SENIORITY",
    name: "Phụ cấp Thâm niên / Kỹ năng",
    category: "taxable",
    taxFreeLimit: 0,
    isTaxExempt: false,
    isInsuranceSubject: true,
    description: "Thưởng tay nghề, chứng chỉ hoặc thời gian cống hiến. Chịu thuế TNCN và TÍNH VÀO LƯƠNG ĐÓNG BHXH.",
    legalBasis: "Điểm b Khoản 1 Điều 30 Thông tư 59/2015/TT-BLĐTBXH",
    defaultAmount: 500000,
  },
  {
    id: "alw_child_care",
    code: "CHILD_CARE",
    name: "Hỗ trợ Nuôi con nhỏ / Giữ trẻ",
    category: "taxable",
    taxFreeLimit: 0,
    isTaxExempt: false,
    isInsuranceSubject: false,
    description: "Hỗ trợ nhân viên có con nhỏ dưới 6 tuổi. Chịu thuế TNCN, không trích nộp BHXH.",
    legalBasis: "Khoản 2 Điều 2 Thông tư 111/2013/TT-BTC & Khoản 3 Điều 30 TT 59/2015",
    defaultAmount: 500000,
  },
];

export const ALLOWANCE_BY_CODE = new Map<string, AllowanceDefinition>(
  STANDARD_ALLOWANCE_CATALOG.map((item) => [item.code, item])
);

export interface AllowanceCalculationOptions {
  lunchAllowanceCap?: number;
}

/**
 * ĐỘNG CƠ TÍNH TOÁN BÓC TÁCH PHỤ CẤP BẰNG DECIMAL.JS (ZERO FLOATING POINT BUG)
 * ==============================================================================
 * @param allowances Danh sách hoặc Record các khoản phụ cấp của nhân viên
 * @param otherTaxableIncome Thu nhập chịu thuế khác (để tính trần 15% cho tiền thuê nhà)
 */
export function calculateAllowances(
  allowances: Record<string, number> | EmployeeAllowanceItem[],
  otherTaxableIncome: number = 0,
  options?: AllowanceCalculationOptions
): AllowanceSummaryResult {
  // Chuẩn hóa đầu vào về dạng Array
  const normalizedItems: { code: string; amount: number; customName?: string; customNote?: string }[] = Array.isArray(allowances)
    ? allowances.map((a) => ({
        code: a.code,
        amount: Math.max(0, Number(a.amount) || 0),
        customName: a.customName,
        customNote: a.note,
      }))
    : Object.entries(allowances).map(([code, amount]) => ({
        code,
        amount: Math.max(0, Number(amount) || 0),
      }));

  let totalAmountD = new Decimal(0);
  let totalTaxExemptD = new Decimal(0);
  let totalTaxableD = new Decimal(0);
  let totalInsuranceD = new Decimal(0);

  const items: AllowanceCalculationDetail[] = [];

  for (const item of normalizedItems) {
    if (item.amount <= 0) continue;

    const amtD = new Decimal(item.amount).round();

    const def = ALLOWANCE_BY_CODE.get(item.code);
    const code = item.code;
    const name = item.customName || def?.name || code;
    const category = def?.category || "taxable";

    let taxExemptD = new Decimal(0);
    let taxableD = new Decimal(0);
    let excessTaxableD = new Decimal(0);
    let insuranceD = new Decimal(0);
    let note = def?.description || "";

    if (code === "MEAL") {
      // 1. Tiền ăn trưa: Miễn tối đa 730.000 đ (hoặc theo lunchAllowanceCap của kỳ)
      const capVal = options?.lunchAllowanceCap ?? def?.taxFreeLimit ?? 730000;
      const capD = new Decimal(capVal).round();
      taxExemptD = Decimal.min(amtD, capD);
      taxableD = Decimal.max(0, amtD.minus(taxExemptD));
      excessTaxableD = taxableD;
      if (excessTaxableD.greaterThan(0)) {
        note = `Miễn tối đa ${capD.toNumber().toLocaleString("vi-VN")} đ. Vượt định mức ${excessTaxableD.toNumber().toLocaleString("vi-VN")} đ tính vào thu nhập chịu thuế.`;
      }
    } else if (code === "UNIFORM") {
      // 2. Trang phục: Miễn tối đa 5.000.000 đ/năm (~416.667 đ/tháng)
      const capD = new Decimal(def?.taxFreeLimit ?? 416667).round();
      taxExemptD = Decimal.min(amtD, capD);
      taxableD = Decimal.max(0, amtD.minus(taxExemptD));
      excessTaxableD = taxableD;
      if (excessTaxableD.greaterThan(0)) {
        note = `Miễn tối đa ~416.667 đ/tháng (5tr/năm). Vượt định mức ${excessTaxableD.toNumber().toLocaleString("vi-VN")} đ tính vào chịu thuế.`;
      }
    } else if (code === "PHONE") {
      // 3. Điện thoại: Miễn toàn bộ theo khoán chi
      taxExemptD = amtD;
      taxableD = new Decimal(0);
      note = "Miễn thuế 100% theo khoán chi phục vụ công việc.";
    } else if (code === "TRANSPORT") {
      // 4. Xăng xe / công tác phí: Miễn toàn bộ theo khoán công tác
      taxExemptD = amtD;
      taxableD = new Decimal(0);
      note = "Miễn thuế 100% theo khoán chi công tác có chứng từ.";
    } else if (code === "HOUSING") {
      // 5. Tiền nhà ở: Tính vào TNCT nhưng không vượt quá 15% tổng TNCT khác
      if (otherTaxableIncome > 0) {
        const maxTaxableD = new Decimal(otherTaxableIncome).times(0.15).round();
        taxableD = Decimal.min(amtD, maxTaxableD);
        taxExemptD = Decimal.max(0, amtD.minus(taxableD));
        note = `Tính thuế tối đa 15% thu nhập chịu thuế khác (${maxTaxableD.toNumber().toLocaleString("vi-VN")} đ). Phần vượt miễn thuế.`;
      } else {
        // Nếu chưa có thu nhập chịu thuế khác thì tính toàn bộ vào chịu thuế
        taxableD = amtD;
        taxExemptD = new Decimal(0);
      }
    } else if (code === "RESPONSIBILITY" || code === "SENIORITY") {
      // Nhóm chịu thuế và CÓ đóng BHXH
      taxableD = amtD;
      insuranceD = amtD;
      note = "Chịu thuế TNCN 100% và tính vào lương trích nộp BHXH.";
    } else {
      // Nhóm chịu thuế nhưng KHÔNG đóng BHXH (Chuyên cần, Nuôi con nhỏ, Khác)
      taxableD = amtD;
      insuranceD = new Decimal(0);
      note = item.customNote || "Chịu thuế TNCN 100%, không tính đóng BHXH.";
    }

    totalAmountD = totalAmountD.plus(amtD);
    totalTaxExemptD = totalTaxExemptD.plus(taxExemptD);
    totalTaxableD = totalTaxableD.plus(taxableD);
    totalInsuranceD = totalInsuranceD.plus(insuranceD);

    items.push({
      code,
      name,
      category,
      totalAmount: amtD.toNumber(),
      taxExemptAmount: taxExemptD.toNumber(),
      taxableAmount: taxableD.toNumber(),
      excessTaxableAmount: excessTaxableD.toNumber(),
      insuranceSubjectAmount: insuranceD.toNumber(),
      isInsuranceSubject: insuranceD.greaterThan(0),
      note,
    });
  }

  return {
    items,
    totalAmount: totalAmountD.toNumber(),
    totalTaxExempt: totalTaxExemptD.toNumber(),
    totalTaxable: totalTaxableD.toNumber(),
    totalInsuranceSubject: totalInsuranceD.toNumber(),
  };
}

/**
 * Tính phụ cấp theo 2 bước để xác định chuẩn xác trần 15% HOUSING trên tổng thu nhập chịu thuế khác
 * (Lương thực tế + OT chịu thuế + Thưởng KPI + Các khoản phụ cấp chịu thuế ngoài tiền nhà).
 */
export function calculateAllowancesForPayroll(
  allowances: Record<string, number> | EmployeeAllowanceItem[],
  baseOtherTaxableIncome: number = 0,
  options?: AllowanceCalculationOptions
): AllowanceSummaryResult {
  const hasHousing = Array.isArray(allowances)
    ? allowances.some((a) => a.code === "HOUSING" && Number(a.amount) > 0)
    : Number(allowances.HOUSING || 0) > 0;

  if (!hasHousing) {
    return calculateAllowances(allowances, baseOtherTaxableIncome, options);
  }

  const nonHousingItems = Array.isArray(allowances)
    ? allowances.filter((a) => a.code !== "HOUSING")
    : Object.fromEntries(Object.entries(allowances).filter(([k]) => k !== "HOUSING"));
  const nonHousingResult = calculateAllowances(nonHousingItems, baseOtherTaxableIncome, options);
  const fullOtherTaxableD = new Decimal(Math.max(0, baseOtherTaxableIncome)).plus(nonHousingResult.totalTaxable);

  return calculateAllowances(allowances, fullOtherTaxableD.toNumber(), options);
}

/**
 * Nhận diện loại hợp đồng chuẩn hóa (tránh kích hoạt nhầm các ghi chú như "đã kết thúc thử việc")
 */
export function detectContractType(input: {
  contractType?: ContractType | string | null;
  position?: string | null;
  role?: string | null;
  note?: string | null;
}): ContractType {
  const explicit = String(input.contractType || "").trim().toUpperCase();
  if (explicit === "OFFICIAL" || explicit === "PROBATION" || explicit === "COLLABORATOR" || explicit === "SEASONAL") {
    return explicit as ContractType;
  }

  const posLower = String(input.position || "").toLowerCase();
  const roleLower = String(input.role || "").toLowerCase();
  const noteCleaned = String(input.note || "")
    .toLowerCase()
    .replace(/(đã kết thúc|hết|hoàn thành|chuyển sang chính thức|lên chính thức)\s*(hợp đồng\s*)?thử việc/g, "");

  if (
    posLower.includes("thực tập") ||
    roleLower.includes("intern") ||
    posLower.includes("cộng tác") ||
    roleLower.includes("collaborator") ||
    noteCleaned.includes("cộng tác viên") ||
    noteCleaned.includes("vãng lai")
  ) {
    return "COLLABORATOR";
  }

  if (posLower.includes("thời vụ")) {
    return "SEASONAL";
  }

  if (
    posLower.includes("thử việc") ||
    posLower.includes("học việc") ||
    roleLower.includes("probation") ||
    noteCleaned.includes("đang thử việc") ||
    noteCleaned.includes("nhân viên thử việc") ||
    noteCleaned.includes("hợp đồng thử việc")
  ) {
    return "PROBATION";
  }

  return "OFFICIAL";
}

/**
 * Kiểm tra nhân sự có đảm nhận vai trò Trưởng phòng trở lên hay không
 * (Bao gồm: Ban Giám Đốc, Trưởng Phòng, Phó Phòng, Kế Toán Trưởng, Quản lý / Leader)
 * Tiền phụ cấp Trách nhiệm / Chức vụ (RESPONSIBILITY) CHỈ tự động áp dụng cho đối tượng này.
 */
export function isManagerOrAbove(
  emp: {
    employeeCode?: string;
    fullName?: string;
    department?: string;
    position?: string;
    role?: string;
    note?: string;
  },
  companyEmployees?: Array<{
    id?: string;
    employee_code?: string | null;
    username?: string;
    full_name?: string;
    role?: string;
    position?: string | null;
    department?: string | null;
  }>
): boolean {
  // 1. Tìm thông tin nhân sự từ danh sách hồ sơ công ty nếu có
  const empCode = (emp.employeeCode || "").trim().toLowerCase();
  const empName = (emp.fullName || "").trim().toLowerCase();

  const matchedEmp = companyEmployees?.find((ce) => {
    const ceCode = (ce.employee_code || "").trim().toLowerCase();
    const ceId = (ce.id || "").trim().toLowerCase();
    const ceUsername = (ce.username || "").trim().toLowerCase();
    const ceName = (ce.full_name || "").trim().toLowerCase();
    return (
      (empCode && (ceCode === empCode || ceId === empCode || ceUsername === empCode)) ||
      (empName && ceName === empName)
    );
  });

  const role = String(matchedEmp?.role || emp.role || "").toUpperCase();
  const position = String(matchedEmp?.position || emp.position || "").toLowerCase();
  const department = String(matchedEmp?.department || emp.department || "").toLowerCase();
  const fullName = String(emp.fullName || "").toLowerCase();
  const code = String(emp.employeeCode || "").toUpperCase();
  const note = String(emp.note || "").toLowerCase();

  // 2. Kiểm tra vai trò quyền hạn (Role)
  if (
    role === "DEPARTMENT_HEAD" ||
    role === "MANAGER" ||
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    role === "DIRECTOR"
  ) {
    return true;
  }

  // 3. Kiểm tra chức vụ (Position)
  const isPosLeader =
    position.includes("trưởng phòng") ||
    position.includes("phó phòng") ||
    position.includes("phó trưởng phòng") ||
    position.includes("giám đốc") ||
    position.includes("phó giám đốc") ||
    position.includes("tổng giám đốc") ||
    position.includes("chủ tịch") ||
    position.includes("kế toán trưởng") ||
    position.includes("head") ||
    position.includes("manager") ||
    position.includes("director") ||
    position.includes("leader") ||
    position.includes("quản lý") ||
    (position.includes("trưởng") && !position.includes("nhân viên"));

  if (isPosLeader) return true;

  // 4. Kiểm tra mã nhân viên tiền tố quản lý (TP: Trưởng phòng, GD: Giám đốc, BGD: Ban giám đốc...)
  if (
    code.startsWith("TP") ||
    code.startsWith("GD") ||
    code.startsWith("BGD") ||
    code.startsWith("MGR") ||
    code.startsWith("LEAD") ||
    code.startsWith("DIR")
  ) {
    return true;
  }

  // 5. Kiểm tra phòng ban Ban Giám Đốc / HĐQT
  if (
    department.includes("ban giám đốc") ||
    department.includes("hội đồng quản trị") ||
    department.includes("ban điều hành") ||
    department === "bgd" ||
    department === "bod"
  ) {
    return true;
  }

  // 6. Kiểm tra họ tên hoặc ghi chú chứa chức danh quản lý
  if (
    fullName.includes("trưởng phòng") ||
    fullName.includes("giám đốc") ||
    fullName.includes("phó giám đốc") ||
    note.includes("trưởng phòng") ||
    note.includes("giám đốc") ||
    note.includes("kế toán trưởng") ||
    note.includes("dev lead") ||
    note.includes("tổ trưởng") ||
    note.includes("tổng giám đốc")
  ) {
    return true;
  }

  return false;
}

export const ATTENDANCE_LATE_PENALTY_PER_TIME = 50_000;
export const ATTENDANCE_UNEXCUSED_ABSENCE_PENALTY = 100_000;

export interface AttendanceAllowanceDeductionInput {
  baseAmount: number;
  lateCount?: number;
  unexcusedAbsenceDays?: number;
  latePenaltyPerTime?: number;
  absencePenaltyPerDay?: number;
}

export interface AttendanceAllowanceDeductionResult {
  baseAmount: number;
  finalAmount: number;
  deductionAmount: number;
  latePenalty: number;
  absencePenalty: number;
  lateCount: number;
  unexcusedAbsenceDays: number;
  deductionNote: string;
}

/**
 * Tính phụ cấp chuyên cần sau khi trừ mức phạt cố định cho chấm công muộn và nghỉ không phép (Decimal.js 100%).
 * Mặc định: trừ 50.000 đ/lần đi muộn và 100.000 đ/ngày nghỉ không phép, tối đa bằng mức phụ cấp chuyên cần.
 */
export function calculateAttendanceAllowanceAfterDeduction(
  input: AttendanceAllowanceDeductionInput
): AttendanceAllowanceDeductionResult {
  const baseD = new Decimal(Math.max(0, input.baseAmount || 0)).round();
  const safeLateCount = Math.max(0, Math.floor(input.lateCount || 0));
  const safeAbsenceDays = Math.max(0, input.unexcusedAbsenceDays || 0);
  const lateRateD = new Decimal(Math.max(0, input.latePenaltyPerTime ?? ATTENDANCE_LATE_PENALTY_PER_TIME));
  const absenceRateD = new Decimal(Math.max(0, input.absencePenaltyPerDay ?? ATTENDANCE_UNEXCUSED_ABSENCE_PENALTY));

  const rawLatePenaltyD = new Decimal(safeLateCount).times(lateRateD).round();
  const rawAbsencePenaltyD = new Decimal(safeAbsenceDays).times(absenceRateD).round();
  const totalDeductionD = Decimal.min(baseD, rawLatePenaltyD.plus(rawAbsencePenaltyD)).round();
  const finalAmountD = Decimal.max(0, baseD.minus(totalDeductionD)).round();

  const reasons: string[] = [];
  if (safeLateCount > 0) reasons.push(`Đi muộn ${safeLateCount} lần`);
  if (safeAbsenceDays > 0) reasons.push(`Vắng không phép ${safeAbsenceDays} ngày`);

  const deductionNote =
    totalDeductionD.greaterThan(0) && reasons.length > 0
      ? `Đã trừ ${totalDeductionD.toNumber().toLocaleString("vi-VN")} đ (${reasons.join(", ")}) • Chịu thuế TNCN 100%.`
      : "Chịu thuế TNCN 100%, không tính đóng BHXH.";

  return {
    baseAmount: baseD.toNumber(),
    finalAmount: finalAmountD.toNumber(),
    deductionAmount: totalDeductionD.toNumber(),
    latePenalty: rawLatePenaltyD.toNumber(),
    absencePenalty: rawAbsencePenaltyD.toNumber(),
    lateCount: safeLateCount,
    unexcusedAbsenceDays: safeAbsenceDays,
    deductionNote,
  };
}


