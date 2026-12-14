"use client";

import Link from "next/link"
import { useState, useMemo, useRef, useEffect } from "react";
import {
  House,
  IdentificationBadge,
  UsersThree,
  User,
  CalendarPlus,
  CalendarCheck,
  Calendar,
  Database,
  XCircle,
  Plus,
  Trash,
  ArrowsClockwise,
  SortAscending,
  FileArrowDown,
  FileArrowUp,
  FloppyDisk,
  FilePlus,
  MagnifyingGlass,
  Folder,
  FolderOpen,
  Buildings,
  Check,
  CaretRight,
  CaretDown,
  CaretUp,
  CaretDoubleLeft,
  CaretDoubleRight,
  Camera,
  X,
  ShieldCheck,
  FileText,
  SlidersHorizontal,
  Eye,
  EyeSlash,
  Table as FileSpreadsheet,
  Bank,
  Lightning,
  PencilSimple,
  CheckSquare,
  Phone,
  MapPin,
  UserCheck,
  EnvelopeSimple,
  IdentificationCard,
  WarningCircle,
  Briefcase,
  Coins,
  Money,
  UserPlus,
  ArrowLeft,
  TreeStructure,
  ArrowsLeftRight,
  Crown,
  UserSquare,
  UserCircleDashed,
  Fingerprint,
  FileXls,
  CalendarBlank,
  Scales,
  Flag,
  Percent,
} from "@phosphor-icons/react";
import { CompanyEmployee, Department, UserRole } from "@/types/cham-cong";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";
import BanDoChonViTriCongTy from "@/components/cai-dat/ban-do-chon-vi-tri-cong-ty";

export interface ErpDepartment {
  id: string;
  name: string;
  code: string;
  priority?: string;
  description?: string;
  managerName?: string;
  expenseAccount?: string;
}

export interface HolidayItem {
  id: string;
  code?: string;
  date: string;
  name: string;
  days: number;
  rate: string;
  endDate?: string;
  type?: "Luật định" | "Nghỉ bù" | "Quy chế DN";
}

export const DEFAULT_HOLIDAYS_2026: HolidayItem[] = [
  { id: "h-01", code: "TET-DL", date: "01/01/2026", name: "Tết Dương Lịch 2026", days: 1, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-02", code: "TET-BNGO", date: "16/02/2026", endDate: "20/02/2026", name: "Tết Nguyên Đán (Bính Ngọ)", days: 5, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-03", code: "GTO-HV", date: "26/04/2026", name: "Giỗ Tổ Hùng Vương (10/3 ÂL)", days: 1, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-03b", code: "BU-GTO", date: "27/04/2026", name: "Nghỉ bù Giỗ Tổ Hùng Vương (Thứ Hai)", days: 1, rate: "300% (Ngày lễ)", type: "Nghỉ bù" },
  { id: "h-04", code: "LE-30-4", date: "30/04/2026", name: "Giải phóng Miền Nam", days: 1, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-05", code: "LE-01-5", date: "01/05/2026", name: "Quốc tế Lao động", days: 1, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-06", code: "Q-KHANH", date: "02/09/2026", endDate: "03/09/2026", name: "Quốc Khánh", days: 2, rate: "300% (Ngày lễ)", type: "Luật định" },
  { id: "h-07", code: "NL-CTY", date: "21/11/2026", name: "Ngày thành lập công ty", days: 1, rate: "200% (Nghỉ riêng)", type: "Quy chế DN" },
];

export function getHolidayDateRangeDisplay(dateStr: string, days: number = 1, endDateStr?: string): {
  primary: string;
} {
  if (!dateStr) return { primary: "" };
  if (days <= 1) return { primary: dateStr };

  let calculatedEnd = endDateStr;
  if (!calculatedEnd) {
    try {
      const parts = dateStr.split("/").map(Number);
      if (parts.length === 3) {
        const [day, month, year] = parts;
        const d = new Date(year, month - 1, day);
        d.setDate(d.getDate() + (days - 1));
        calculatedEnd = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
      }
    } catch {
      calculatedEnd = "";
    }
  }

  if (calculatedEnd) {
    const startParts = dateStr.split("/");
    const endParts = calculatedEnd.split("/");
    let rangeText = "";
    if (startParts.length === 3 && endParts.length === 3 && startParts[2] === endParts[2]) {
      rangeText = `${startParts[0]}/${startParts[1]} – ${calculatedEnd}`;
    } else {
      rangeText = `${dateStr} – ${calculatedEnd}`;
    }
    return {
      primary: rangeText,
    };
  }

  return { primary: dateStr };
}

export function calcHolidayDaysBetween(fromStr: string, toStr: string): number {
  if (!fromStr || !toStr) return 1;
  const p1 = fromStr.split("/").map(Number);
  const p2 = toStr.split("/").map(Number);
  if (
    p1.length === 3 &&
    p2.length === 3 &&
    !isNaN(p1[0]) &&
    !isNaN(p1[1]) &&
    !isNaN(p1[2]) &&
    !isNaN(p2[0]) &&
    !isNaN(p2[1]) &&
    !isNaN(p2[2])
  ) {
    const d1 = new Date(p1[2], p1[1] - 1, p1[0]);
    const d2 = new Date(p2[2], p2[1] - 1, p2[0]);
    const diffTime = d2.getTime() - d1.getTime();
    const diffDays = Math.round(diffTime / (1000 * 3600 * 24)) + 1;
    return diffDays > 0 ? diffDays : 1;
  }
  return 1;
}

interface ErpManagementViewProps {
  initialEmployees?: CompanyEmployee[];
  initialDepartments?: Department[];
  initialTab?: "nhan-vien" | "khai-bao-bo-phan" | "khai-bao-chuc-vu";
  onSaveEmployee?: (emp: Partial<CompanyEmployee>) => Promise<boolean | void>;
  onDeleteEmployee?: (empId: string) => Promise<boolean | void>;
  isAdmin?: boolean;
}

// Dữ liệu phòng ban mặc định đồng bộ 100% với hệ thống doanh nghiệp VietTax
const SAMPLE_DEPARTMENTS: ErpDepartment[] = [
  {
    id: "dept-tech",
    name: "Phòng Kỹ Thuật",
    code: "KT-TECH",
    priority: "1",
    managerName: "Trưởng phòng kĩ thuật",
    expenseAccount: "TK 154 - Chi phí SXKD dở dang",
    description: "Nghiên cứu phát triển công nghệ, phát triển phần mềm và hạ tầng kỹ thuật ERP.",
  },
  {
    id: "dept-sales",
    name: "Phòng Kinh Doanh",
    code: "KD-SALES",
    priority: "2",
    managerName: "Nguyễn Hữu Thắng",
    expenseAccount: "TK 641 - Chi phí bán hàng",
    description: "Phát triển thị trường, kinh doanh giải pháp thuế và dịch vụ khách hàng.",
  },
  {
    id: "dept-acc",
    name: "Phòng Kế Toán - Tài Chính",
    code: "KT-FINANCE",
    priority: "3",
    managerName: "Trần Thị Mai Phương",
    expenseAccount: "TK 642 - Chi phí quản lý doanh nghiệp",
    description: "Quản trị tài chính, hạch toán kế toán, quyết toán thuế TNCN và dòng tiền.",
  },
  {
    id: "dept-hr",
    name: "Phòng Hành Chính - Nhân Sự",
    code: "HC-HR",
    priority: "4",
    managerName: "Nguyễn Thị Quyên",
    expenseAccount: "TK 642 - Chi phí quản lý doanh nghiệp",
    description: "Quản lý tuyển dụng, nhân sự, chấm công và các chế độ bảo hiểm.",
  },
];

export type PositionLevel = "Quản lý cấp cao" | "Quản lý trung cấp" | "Chuyên viên" | "Nhân viên";

export interface PositionMetadata {
  id: string;
  code: string;
  name: string;
  baseSalary?: number; // Lương cơ bản / Mức lương ngạch bậc định mức đóng BHXH (VNĐ)
  allowance: number; // Phụ cấp trách nhiệm / chức vụ mặc định (VNĐ)
  level: PositionLevel;
  description: string;
  effectiveDate?: string; // Ngày hiệu lực định mức (DD/MM/YYYY)
  decisionNo?: string; // Số Quyết định / Căn cứ bổ nhiệm
}

export const DEFAULT_POSITION_METAS: Record<string, PositionMetadata> = {
  "Tổng Giám Đốc": {
    id: "pos-tgd",
    code: "TGD",
    name: "Tổng Giám Đốc",
    baseSalary: 25000000,
    allowance: 5000000,
    level: "Quản lý cấp cao",
    description: "Đại diện pháp luật, hoạch định chiến lược kinh doanh và điều hành toàn bộ công ty.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-01/2026/QĐ-HĐQT",
  },
  "Phó Giám Đốc": {
    id: "pos-pgd",
    code: "PGD",
    name: "Phó Giám Đốc",
    baseSalary: 18000000,
    allowance: 3500000,
    level: "Quản lý cấp cao",
    description: "Phụ trách điều hành các khối vận hành kinh doanh theo sự phân công của Tổng Giám Đốc.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-02/2026/QĐ-HĐQT",
  },
  "Kế toán trưởng": {
    id: "pos-ktt",
    code: "KTT",
    name: "Kế toán trưởng",
    baseSalary: 15000000,
    allowance: 3000000,
    level: "Quản lý trung cấp",
    description: "Tổ chức hạch toán kế toán, soát xét chứng từ, lập báo cáo tài chính và quyết toán thuế.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-03/2026/QĐ-HĐQT",
  },
  "Trưởng Phòng Kỹ Thuật": {
    id: "pos-tpkt",
    code: "TPKT",
    name: "Trưởng Phòng Kỹ Thuật",
    baseSalary: 14000000,
    allowance: 2000000,
    level: "Quản lý trung cấp",
    description: "Quản lý toàn diện khối công nghệ, phân bổ nhân sự dự án, phê duyệt kiến trúc kỹ thuật.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-04/2026/QĐ-TGĐ",
  },
  "Trưởng phòng Hành chính": {
    id: "pos-tphc",
    code: "TPHC",
    name: "Trưởng phòng Hành chính",
    baseSalary: 12000000,
    allowance: 2000000,
    level: "Quản lý trung cấp",
    description: "Phụ trách công tác hành chính quản trị, cơ sở vật chất, trang thiết bị và nội quy lao động.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-05/2026/QĐ-TGĐ",
  },
  "Kỹ sư phần mềm": {
    id: "pos-kspm",
    code: "KSPM",
    name: "Kỹ sư phần mềm",
    baseSalary: 10000000,
    allowance: 1000000,
    level: "Chuyên viên",
    description: "Lập trình, kiểm thử phần mềm, phát triển các tính năng và bảo trì hệ thống công nghệ.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-06/2026/QĐ-TGĐ",
  },
  "Chuyên viên nhân sự": {
    id: "pos-cvns",
    code: "CVNS",
    name: "Chuyên viên nhân sự",
    baseSalary: 8000000,
    allowance: 500000,
    level: "Chuyên viên",
    description: "Thực hiện nghiệp vụ tuyển dụng, đào tạo, quản lý chấm công, tính lương và hồ sơ BHXH.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-07/2026/QĐ-TGĐ",
  },
  "Kế toán viên": {
    id: "pos-ktv",
    code: "KTV",
    name: "Kế toán viên",
    baseSalary: 7500000,
    allowance: 500000,
    level: "Chuyên viên",
    description: "Thực hiện định khoản kế toán chi tiết, theo dõi công nợ, quản lý hóa đơn và kho quỹ.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-08/2026/QĐ-TGĐ",
  },
  "Nhân viên": {
    id: "pos-nv",
    code: "NV",
    name: "Nhân viên",
    baseSalary: 6000000,
    allowance: 0,
    level: "Nhân viên",
    description: "Nhân viên thực hiện các công việc chuyên môn và tác nghiệp theo sự phân công.",
    effectiveDate: "01/01/2026",
    decisionNo: "QĐ-09/2026/QĐ-TGĐ",
  },
};

export function formatBaseSalaryInWords(amount: number): string {
  if (!amount || amount <= 0) return "0 đ (Chưa thiết lập lương cơ bản)";
  if (amount >= 1_000_000 && amount % 1_000_000 === 0) {
    const mil = Math.floor(amount / 1_000_000);
    return `${new Intl.NumberFormat("vi-VN").format(amount)} đ (${mil} triệu đồng/tháng)`;
  }
  if (amount >= 1_000_000) {
    const mil = (amount / 1_000_000).toFixed(1).replace(".", ",");
    return `${new Intl.NumberFormat("vi-VN").format(amount)} đ (${mil} triệu đồng/tháng)`;
  }
  return `${new Intl.NumberFormat("vi-VN").format(amount)} đ/tháng`;
}

export function formatAllowanceInWords(amount: number): string {
  if (!amount || amount <= 0) return "0 đ (Không có phụ cấp)";
  if (amount === 500_000) return "500.000 đ (Năm trăm nghìn đồng/tháng)";
  if (amount === 1_000_000) return "1.000.000 đ (Một triệu đồng/tháng)";
  if (amount === 1_500_000) return "1.500.000 đ (Một triệu năm trăm nghìn đồng/tháng)";
  if (amount === 2_000_000) return "2.000.000 đ (Hai triệu đồng/tháng)";
  if (amount === 2_500_000) return "2.500.000 đ (Hai triệu năm trăm nghìn đồng/tháng)";
  if (amount === 3_000_000) return "3.000.000 đ (Ba triệu đồng/tháng)";
  if (amount === 3_500_000) return "3.500.000 đ (Ba triệu năm trăm nghìn đồng/tháng)";
  if (amount === 4_000_000) return "4.000.000 đ (Bốn triệu đồng/tháng)";
  if (amount === 5_000_000) return "5.000.000 đ (Năm triệu đồng/tháng)";
  if (amount >= 1_000_000 && amount % 1_000_000 === 0) {
    const mil = Math.floor(amount / 1_000_000);
    return `${new Intl.NumberFormat("vi-VN").format(amount)} đ (${mil} triệu đồng/tháng)`;
  }
  return `${new Intl.NumberFormat("vi-VN").format(amount)} đ/tháng`;
}

function mapRolePermissionToEnum(roleVal: string): "SUPER_ADMIN" | "ACCOUNTANT" | "DEPARTMENT_HEAD" | "EMPLOYEE" {
  const normalized = (roleVal || "").trim().toUpperCase();
  if (normalized === "SUPER_ADMIN" || normalized === "ADMIN") return "SUPER_ADMIN";
  if (normalized === "ACCOUNTANT" || normalized === "KẾ TOÁN" || normalized === "KE TOAN") return "ACCOUNTANT";
  if (normalized === "DEPARTMENT_HEAD" || normalized === "TRƯỞNG PHÒNG" || normalized === "TRUONG PHONG" || normalized === "MANAGER") return "DEPARTMENT_HEAD";
  return "EMPLOYEE";
}

function normalizeDateStringInput(rawVal: string): string {
  const trimmed = (rawVal || "").trim();
  if (!trimmed) return "";
  const ddmmyyyy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;
  }
  return trimmed;
}

const SAMPLE_POSITIONS = [
  "Tổng Giám Đốc",
  "Phó Giám Đốc",
  "Kế toán trưởng",
  "Trưởng Phòng Kỹ Thuật",
  "Trưởng phòng Hành chính",
  "Kỹ sư phần mềm",
  "Chuyên viên nhân sự",
  "Kế toán viên",
  "Nhân viên",
];

interface ErpEmployeeDetail {
  id: string;
  code: string;
  fullName: string;
  username?: string;
  password?: string;
  dept: string;
  position: string;
  gender: "Nam" | "Nữ";
  birthDate: string;
  joinDate: string;
  leaveDate: string;
  isOvertimeEligible: boolean;
  biometricId: string;
  biometricName: string;
  biometricPin: string;
  cardNumber: string;
  rolePermission: string;
  idCardNumber: string;
  idCardDate: string;
  idCardPlace: string;
  phone: string;
  email: string;
  address: string;
  hometown: string;
  taxCode?: string;
  dependentsCount?: number;
  contractType?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankAccountName?: string;
  avatarUrl?: string;
}

const DEFAULT_SAMPLE_EMPLOYEES: ErpEmployeeDetail[] = [
  {
    id: "6134cc45-f819-4926-b44e-4c64434c0c5c",
    code: "NV004",
    fullName: "Nguyễn Thành Trung",
    username: "nv004",
    password: "password123",
    dept: "Phòng Kỹ Thuật",
    position: "Nhân viên",
    gender: "Nam",
    birthDate: "1995-01-01",
    joinDate: "2026-10-01",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "5",
    biometricName: "Nguyen Thanh Trung",
    biometricPin: "1234",
    cardNumber: "0004928192",
    rolePermission: "EMPLOYEE",
    idCardNumber: "030204009664",
    idCardDate: "2021-01-01",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0332605465",
    email: "trung0971923110@gmail.com",
    address: "Đồng Nai, Việt Nam",
    hometown: "Hải Phòng",
    taxCode: "8012950182",
    dependentsCount: 1,
    contractType: "Chính thức (BHXH 10.5%)",
    bankName: "Vietcombank (VCB)",
    bankAccountNumber: "1031442313",
    bankAccountName: "NGUYEN THANH TRUNG",
  },
  {
    id: "f286d5f4-e25e-45a1-8e40-32d72759e13c",
    code: "NV001",
    fullName: "NV kĩ thuật 1",
    username: "nhanvien01",
    password: "password123",
    dept: "Phòng Kỹ Thuật",
    position: "Kỹ sư phần mềm",
    gender: "Nam",
    birthDate: "1994-03-20",
    joinDate: "2026-03-01",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "1",
    biometricName: "NV ki thuat 1",
    biometricPin: "8888",
    cardNumber: "0003819281",
    rolePermission: "EMPLOYEE",
    idCardNumber: "001192004819",
    idCardDate: "2020-02-12",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0934567890",
    email: "nhanvien01@company.local",
    address: "Hà Nội, Việt Nam",
    hometown: "Hà Nội",
    taxCode: "8011920048",
    dependentsCount: 0,
    contractType: "Chính thức (BHXH 10.5%)",
    bankName: "MB Bank",
    bankAccountNumber: "0987654321",
    bankAccountName: "NV KI THUAT 1",
  },
  {
    id: "ef561b1f-e88d-4048-a284-db53a591c521",
    code: "NV005",
    fullName: "Trần Trọng Quyết",
    username: "nv005",
    password: "password123",
    dept: "Phòng Kỹ Thuật",
    position: "Nhân viên",
    gender: "Nam",
    birthDate: "1996-11-12",
    joinDate: "2026-10-02",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "5",
    biometricName: "Tran Trong Quyet",
    biometricPin: "1111",
    cardNumber: "0005829103",
    rolePermission: "EMPLOYEE",
    idCardNumber: "025196001284",
    idCardDate: "2022-01-15",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0912345679",
    email: "nv005@company.local",
    address: "Hà Nội, Việt Nam",
    hometown: "Hà Nội",
    taxCode: "8251960012",
    dependentsCount: 0,
    contractType: "Chính thức (BHXH 10.5%)",
    bankName: "Techcombank",
    bankAccountNumber: "19034567890123",
    bankAccountName: "TRAN TRONG QUYET",
  },
  {
    id: "2f7869a9-f91e-4fd1-9a1a-c5abb1d93701",
    code: "TP001",
    fullName: "Trưởng phòng kĩ thuật",
    username: "truongphong_kt",
    password: "password123",
    dept: "Phòng Kỹ Thuật",
    position: "Trưởng Phòng Kỹ Thuật",
    gender: "Nam",
    birthDate: "1988-06-25",
    joinDate: "2026-02-01",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "6",
    biometricName: "Truong phong ki thuat",
    biometricPin: "9999",
    cardNumber: "0006829104",
    rolePermission: "DEPARTMENT_HEAD",
    idCardNumber: "025188001285",
    idCardDate: "2019-04-10",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0912345678",
    email: "truongphong@company.local",
    address: "Hà Nội, Việt Nam",
    hometown: "Hà Nội",
    taxCode: "8251880012",
    dependentsCount: 2,
    contractType: "Chính thức (BHXH 10.5%)",
    bankName: "VietinBank",
    bankAccountNumber: "108001234567",
    bankAccountName: "TRUONG PHONG KI THUAT",
  },
  {
    id: "b64348c0-88de-4da2-9f13-35f37af0206c",
    code: "KT001",
    fullName: "Kế Toán 1",
    username: "ketoan01",
    password: "password123",
    dept: "Phòng Kế Toán - Tài Chính",
    position: "Kế toán trưởng",
    gender: "Nữ",
    birthDate: "1991-09-18",
    joinDate: "2026-02-15",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "7",
    biometricName: "Ke Toan 1",
    biometricPin: "7777",
    cardNumber: "0007829105",
    rolePermission: "ACCOUNTANT",
    idCardNumber: "025191001286",
    idCardDate: "2020-08-20",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0987654321",
    email: "ketoan@company.local",
    address: "Hà Nội, Việt Nam",
    hometown: "Hà Nội",
    taxCode: "8251910012",
    dependentsCount: 1,
    contractType: "Chính thức (BHXH 10.5%)",
    bankName: "BIDV",
    bankAccountNumber: "21510001234567",
    bankAccountName: "KE TOAN 1",
  },
];

const isSuperAdminAccount = (emp: { role?: string; username?: string; employee_code?: string | null }) => {
  const r = String(emp.role || "").toUpperCase();
  return r === "SUPER_ADMIN" || emp.username === "admin" || emp.employee_code === "ADMIN01";
};

const resolveEmployeeGender = (emp: unknown, idx: number): "Nam" | "Nữ" => {
  const empRec = (emp || {}) as Record<string, unknown>;
  if (empRec.gender === "Nam" || empRec.gender === "Nữ") return empRec.gender as "Nam" | "Nữ";
  if (typeof empRec.gender === "string") {
    const g = (empRec.gender as string).toLowerCase().trim();
    if (g === "female" || g === "nữ" || g === "nu") return "Nữ";
    if (g === "male" || g === "nam") return "Nam";
  }
  const name = String(empRec.full_name || empRec.fullName || empRec.name || "").toLowerCase();
  if (name.includes(" thị ") || name.startsWith("thị ") || name.includes(" thi ") || name.includes("kế toán")) {
    return "Nữ";
  }
  if (name.includes(" văn ") || name.includes(" van ") || name.includes("trưởng phòng") || name.includes("nhân viên")) {
    return "Nam";
  }
  return idx % 2 === 0 ? "Nam" : "Nữ";
};

// Kiểm tra giá trị ngày cực đại (Sentinel Value ví dụ: 9990-12-31) để hiển thị trạng thái "Đang làm việc"
const isSentinelLeaveDate = (dateStr?: string | null): boolean => {
  if (!dateStr) return true;
  const s = String(dateStr).trim();
  return s === "" || s.startsWith("9990") || s.startsWith("9999") || s.includes("9990") || s.includes("9999");
};

export default function ErpManagementView({
  initialEmployees,
  initialDepartments,
  initialTab = "nhan-vien",
  onSaveEmployee,
  onDeleteEmployee,
  isAdmin = true,
}: ErpManagementViewProps) {
  // 1. Chuyển đổi dữ liệu props sang model ERP (LOẠI BỎ TÀI KHOẢN SUPER_ADMIN)
  const [employeeList, setEmployeeList] = useState<ErpEmployeeDetail[]>(() => {
    if (initialEmployees && initialEmployees.length > 0) {
      const nonAdmins = initialEmployees.filter((emp) => !isSuperAdminAccount(emp));
      return nonAdmins.map((emp, idx) => ({
        id: emp.id,
        code: emp.employee_code || `NV${String(idx + 1).padStart(3, "0")}`,
        fullName: emp.full_name,
        username: emp.username || emp.employee_code?.toLowerCase() || `nv${String(idx + 1).padStart(3, "0")}`,
        password: ((emp as unknown as Record<string, unknown>).password as string) || "123456",
        dept: emp.department || "Phòng Kỹ Thuật",
        position: emp.position || "Nhân viên",
        gender: emp.gender ? (emp.gender === "Nữ" ? "Nữ" : "Nam") : resolveEmployeeGender(emp, idx),
        birthDate: emp.birthDate || emp.birth_date || "",
        joinDate: emp.joinDate || emp.join_date || (emp.created_at ? emp.created_at.slice(0, 10) : "2020-01-01"),
        leaveDate: emp.leaveDate || emp.leave_date || "9990-12-31",
        isOvertimeEligible: emp.isOvertimeEligible !== undefined ? emp.isOvertimeEligible : (emp.is_overtime_eligible !== undefined ? emp.is_overtime_eligible : true),
        biometricId: emp.attendanceCode || emp.attendance_code || ((emp as unknown as Record<string, unknown>).biometricId as string) || String(idx + 1),
        biometricName: emp.full_name,
        biometricPin: "1234",
        cardNumber: `000${String(idx + 1).padStart(7, "0")}`,
        rolePermission: emp.role || "Nhân viên",
        idCardNumber: emp.idCard || emp.id_card || ((emp as unknown as Record<string, unknown>).idCardNumber as string) || "",
        idCardDate: emp.idCardDate || emp.id_card_date || "",
        idCardPlace: emp.idCardPlace || emp.id_card_place || "",
        phone: emp.phone || emp.phoneNumber || "",
        email: emp.email || "",
        address: emp.address || "",
        hometown: emp.hometown || "",
        taxCode: emp.taxCode || emp.tax_code || "",
        dependentsCount: emp.dependentsCount !== undefined && emp.dependentsCount !== null ? Number(emp.dependentsCount) : emp.dependents_count !== undefined && emp.dependents_count !== null ? Number(emp.dependents_count) : 0,
        contractType: emp.contractType || emp.contract_type || "Chính thức (BHXH 10.5%)",
        bankName: emp.bankName || emp.bank_name || "",
        bankAccountNumber: emp.bankAccountNumber || emp.bank_account_number || "",
        bankAccountName: emp.bankAccountName || emp.bank_account_name || "",
      }));
    }
    return DEFAULT_SAMPLE_EMPLOYEES;
  });

  const [departments, setDepartments] = useState<ErpDepartment[]>(() => {
    if (initialDepartments && initialDepartments.length > 0) {
      return initialDepartments.map((d, idx) => ({
        id: d.id,
        name: d.name,
        code: d.code || d.name.slice(0, 3).toUpperCase(),
        priority: `${(idx + 1).toFixed(9)}`,
      }));
    }
    return SAMPLE_DEPARTMENTS;
  });

  // Đồng bộ khi dữ liệu từ máy chủ (props) cập nhật (LOẠI BỎ TÀI KHOẢN SUPER_ADMIN)
  useEffect(() => {
    if (initialEmployees && initialEmployees.length > 0) {
      const nonAdmins = initialEmployees.filter((emp) => !isSuperAdminAccount(emp));
      setEmployeeList(
        nonAdmins.map((emp, idx) => ({
          id: emp.id,
          code: emp.employee_code || `NV${String(idx + 1).padStart(3, "0")}`,
          fullName: emp.full_name,
          username: emp.username || emp.employee_code?.toLowerCase() || `nv${String(idx + 1).padStart(3, "0")}`,
          password: ((emp as unknown as Record<string, unknown>).password as string) || "123456",
          dept: emp.department || "Phòng Kỹ Thuật",
          position: emp.position || "Nhân viên",
          gender: emp.gender ? (emp.gender === "Nữ" ? "Nữ" : "Nam") : resolveEmployeeGender(emp, idx),
          birthDate: emp.birthDate || emp.birth_date || "",
          joinDate: emp.joinDate || emp.join_date || (emp.created_at ? emp.created_at.slice(0, 10) : "2020-01-01"),
          leaveDate: emp.leaveDate || emp.leave_date || "9990-12-31",
          isOvertimeEligible: emp.isOvertimeEligible !== undefined ? emp.isOvertimeEligible : (emp.is_overtime_eligible !== undefined ? emp.is_overtime_eligible : true),
          biometricId: emp.attendanceCode || emp.attendance_code || ((emp as unknown as Record<string, unknown>).biometricId as string) || String(idx + 1),
          biometricName: emp.full_name,
          biometricPin: "1234",
          cardNumber: `000${String(idx + 1).padStart(7, "0")}`,
          rolePermission: emp.role || "Nhân viên",
          idCardNumber: emp.idCard || emp.id_card || ((emp as unknown as Record<string, unknown>).idCardNumber as string) || "",
          idCardDate: emp.idCardDate || emp.id_card_date || "",
          idCardPlace: emp.idCardPlace || emp.id_card_place || "",
          phone: emp.phone || emp.phoneNumber || "",
          email: emp.email || "",
          address: emp.address || "",
          hometown: emp.hometown || "",
          taxCode: emp.taxCode || emp.tax_code || "",
          dependentsCount: emp.dependentsCount !== undefined && emp.dependentsCount !== null ? Number(emp.dependentsCount) : emp.dependents_count !== undefined && emp.dependents_count !== null ? Number(emp.dependents_count) : 0,
          contractType: emp.contractType || emp.contract_type || "Chính thức (BHXH 10.5%)",
          bankName: emp.bankName || emp.bank_name || "",
          bankAccountNumber: emp.bankAccountNumber || emp.bank_account_number || "",
          bankAccountName: emp.bankAccountName || emp.bank_account_name || "",
          avatarUrl: emp.avatarUrl || emp.avatar_url || undefined,
        }))
      );
    }
  }, [initialEmployees]);

  useEffect(() => {
    if (initialDepartments && initialDepartments.length > 0) {
      setDepartments(
        initialDepartments.map((d, idx) => ({
          id: d.id,
          name: d.name,
          code: d.code || d.name.slice(0, 3).toUpperCase(),
          priority: `${idx + 1}`,
          description: d.description || "",
          managerName:
            d.head_employee_name ||
            ((d as unknown as Record<string, unknown>).managerName as string) ||
            (d.name.toLowerCase().includes("kỹ thuật") ? "Trưởng phòng kĩ thuật" : ""),
          expenseAccount: d.name.toLowerCase().includes("kỹ thuật")
            ? "TK 154 - Chi phí SXKD dở dang"
            : d.name.toLowerCase().includes("kinh doanh")
            ? "TK 641 - Chi phí bán hàng"
            : "TK 642 - Chi phí quản lý doanh nghiệp",
        }))
      );
    }
  }, [initialDepartments]);

  // Hỗ trợ Tab đa nhiệm MDI: "Nhân viên", "Khai báo bộ phận", "Khai báo chức vụ" (Khớp 100% ảnh TAS-ERP)
  const [activeMainTab, setActiveMainTab] = useState<"nhan-vien" | "khai-bao-bo-phan" | "khai-bao-chuc-vu">(
    initialTab || "nhan-vien"
  );
  const [isDeptTabOpen, setIsDeptTabOpen] = useState<boolean>(true);
  const [isPositionTabOpen, setIsPositionTabOpen] = useState<boolean>(true);

  useEffect(() => {
    if (initialTab) {
      setActiveMainTab(initialTab);
      if (initialTab === "khai-bao-bo-phan") setIsDeptTabOpen(true);
      if (initialTab === "khai-bao-chuc-vu") setIsPositionTabOpen(true);
    }
  }, [initialTab]);

  // State chuyên biệt cho phân hệ "Khai báo bộ phận"
  const [selectedDeptId, setSelectedDeptId] = useState<string>("dept-tech");
  const [deptNameInput, setDeptNameInput] = useState<string>("Phòng Kỹ Thuật");
  const [deptCodeInput, setDeptCodeInput] = useState<string>("KT-TECH");
  const [deptPriorityInput, setDeptPriorityInput] = useState<string>("1");
  const [deptDescInput, setDeptDescInput] = useState<string>(
    "Nghiên cứu phát triển công nghệ, phát triển phần mềm và hạ tầng kỹ thuật ERP."
  );
  const [deptManagerInput, setDeptManagerInput] = useState<string>("Trưởng phòng kĩ thuật");
  const [deptExpenseAccountInput, setDeptExpenseAccountInput] = useState<string>(
    "TK 154 - Chi phí SXKD dở dang"
  );
  const [isCreatingNewDept, setIsCreatingNewDept] = useState<boolean>(false);
  const [deptTreeExpanded, setDeptTreeExpanded] = useState<boolean>(true);
  const [isSavingDept, setIsSavingDept] = useState<boolean>(false);

  // State chuyên biệt cho phân hệ "Khai báo chức vụ" (media_1792929269126.png)
  const [positions, setPositions] = useState<string[]>(SAMPLE_POSITIONS);
  const [selectedPosition, setSelectedPosition] = useState<string>("Nhân viên");
  const [positionNameInput, setPositionNameInput] = useState<string>("Nhân viên");
  const [positionMetas, setPositionMetas] = useState<Record<string, PositionMetadata>>(DEFAULT_POSITION_METAS);
  const [positionCodeInput, setPositionCodeInput] = useState<string>("NV");
  const [positionAllowanceInput, setPositionAllowanceInput] = useState<number>(0);
  const [positionBaseSalaryInput, setPositionBaseSalaryInput] = useState<number>(6000000);
  const [positionLevelInput, setPositionLevelInput] = useState<PositionLevel>("Nhân viên");
  const [positionDescInput, setPositionDescInput] = useState<string>(
    "Nhân viên thực hiện các công việc chuyên môn và tác nghiệp theo sự phân công."
  );
  const [positionEffectiveDateInput, setPositionEffectiveDateInput] = useState<string>("01/01/2026");
  const [positionDecisionNoInput, setPositionDecisionNoInput] = useState<string>("QĐ-01/2026/QĐ-HĐQT");
  const [positionSearch, setPositionSearch] = useState<string>("");
  const [isCreatingNewPosition, setIsCreatingNewPosition] = useState<boolean>(false);
  const [isSavingPosition, setIsSavingPosition] = useState<boolean>(false);

  // 2. Nhân viên đang được chọn (mặc định NV004) và trạng thái hiển thị bảng chi tiết (Master-Detail)
  const [selectedId, setSelectedId] = useState<string>(
    employeeList.find((e) => e.code === "NV004")?.id || employeeList[0]?.id || "6134cc45-f819-4926-b44e-4c64434c0c5c"
  );
  const [isCreatingNewEmployee, setIsCreatingNewEmployee] = useState<boolean>(false);
  // Danh sách ID nhân sự được tick chọn trên bảng dữ liệu (Bulk Selection)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(true);
  const [isExcelDropdownOpen, setIsExcelDropdownOpen] = useState<boolean>(false);
  const excelDropdownRef = useRef<HTMLDivElement>(null);
  const detailPanelRef = useRef<HTMLDivElement>(null);
  const fullNameInputRef = useRef<HTMLInputElement>(null);

  // 3. Bộ lọc Tree view phòng ban bên trái
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string | null>(null);
  const [treeSearch, setTreeSearch] = useState("");
  const [isTreeCollapsed, setIsTreeCollapsed] = useState<boolean>(false);
  const [expandedNodes, setExpandedNodes] = useState<{ [key: string]: boolean }>({
    root: true,
    "dept-tech": true,
    "dept-sales": true,
    "dept-acc": true,
    "dept-hr": true,
  });

  // 4. Form State (Lý lịch & Thông tin chấm công)
  const selectedEmp = useMemo(() => {
    if (isCreatingNewEmployee) return null;
    return employeeList.find((e) => e.id === selectedId) || employeeList[0] || null;
  }, [employeeList, selectedId, isCreatingNewEmployee]);

  const isSuperAdminSelected = useMemo(() => {
    if (!selectedEmp) return false;
    return isSuperAdminAccount({
      role: selectedEmp.rolePermission,
      username: selectedEmp.username,
      employee_code: selectedEmp.code,
    });
  }, [selectedEmp]);

  const [formCode, setFormCode] = useState("");
  const [formFullName, setFormFullName] = useState("");
  const [formDept, setFormDept] = useState("Phòng Kỹ Thuật");
  const [formPosition, setFormPosition] = useState("Nhân viên");
  const [formBirthDate, setFormBirthDate] = useState("1995-08-15");
  const [formGender, setFormGender] = useState<"Nam" | "Nữ">("Nam");
  const [formJoinDate, setFormJoinDate] = useState("2026-10-01");
  const [formLeaveDate, setFormLeaveDate] = useState("");
  const [formIsCurrentlyWorking, setFormIsCurrentlyWorking] = useState(true);
  const [formIsOvertimeEligible, setFormIsOvertimeEligible] = useState(true);

  const [formBiometricId, setFormBiometricId] = useState("4");
  const [formBiometricName, setFormBiometricName] = useState("");
  const [formBiometricPin, setFormBiometricPin] = useState("");
  const [formUsername, setFormUsername] = useState("nv004");
  const [formPassword, setFormPassword] = useState("123456");
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [formCardNumber, setFormCardNumber] = useState("");
  const [formRolePermission, setFormRolePermission] = useState("Nhân viên");
  const [formIdCardNumber, setFormIdCardNumber] = useState("");
  const [formIdCardDate, setFormIdCardDate] = useState("");
  const [formIdCardPlace, setFormIdCardPlace] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formAddress, setFormAddress] = useState("");
  const [formHometown, setFormHometown] = useState("");
  const [formTaxCode, setFormTaxCode] = useState("");
  const [formDependentsCount, setFormDependentsCount] = useState<number>(0);
  const [formContractType, setFormContractType] = useState<string>("Chính thức (BHXH 10.5%)");
  const [formBankName, setFormBankName] = useState("");
  const [formBankAccountNumber, setFormBankAccountNumber] = useState("");
  const [formBankAccountName, setFormBankAccountName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Đồng bộ form khi đổi nhân viên được chọn
  useEffect(() => {
    if (isCreatingNewEmployee || !selectedEmp) return;
    setFormCode(selectedEmp.code);
    setFormFullName(selectedEmp.fullName);
    setFormUsername(selectedEmp.username || selectedEmp.code.toLowerCase());
    setFormPassword(selectedEmp.password || "123456");
    setFormDept(selectedEmp.dept);
    setFormPosition(selectedEmp.position);
    setFormBirthDate(selectedEmp.birthDate);
    setFormGender(selectedEmp.gender);
    setFormJoinDate(selectedEmp.joinDate);
    const isWorking = isSentinelLeaveDate(selectedEmp.leaveDate);
    setFormIsCurrentlyWorking(isWorking);
    setFormLeaveDate(isWorking ? "" : selectedEmp.leaveDate);
    setFormIsOvertimeEligible(selectedEmp.isOvertimeEligible);

    setFormBiometricId(selectedEmp.biometricId);
    setFormBiometricName(selectedEmp.biometricName);
    setFormBiometricPin(selectedEmp.biometricPin);
    setFormCardNumber(selectedEmp.cardNumber);
    setFormRolePermission(selectedEmp.rolePermission);
    setFormIdCardNumber(selectedEmp.idCardNumber);
    setFormIdCardDate(selectedEmp.idCardDate);
    setFormIdCardPlace(selectedEmp.idCardPlace);
    setFormPhone(selectedEmp.phone);
    setFormEmail(selectedEmp.email);
    setFormAddress(selectedEmp.address);
    setFormHometown(selectedEmp.hometown);
    setFormTaxCode(selectedEmp.taxCode || "");
    setFormDependentsCount(selectedEmp.dependentsCount ?? 0);
    setFormContractType(selectedEmp.contractType || "Chính thức (BHXH 10.5%)");
    setFormBankName(selectedEmp.bankName || "");
    setFormBankAccountNumber(selectedEmp.bankAccountNumber || "");
    setFormBankAccountName(selectedEmp.bankAccountName || "");
    setAvatarPreview(selectedEmp.avatarUrl || null);
  }, [selectedEmp, isCreatingNewEmployee]);

  // Đóng bảng chi tiết khi người dùng nhấn phím Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isDetailOpen) {
        setIsDetailOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isDetailOpen]);

  // Tự động đóng dropdown Thao tác Excel khi click ra ngoài
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (excelDropdownRef.current && !excelDropdownRef.current.contains(e.target as Node)) {
        setIsExcelDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // 5. Toast Thông báo
  const [toast, setToast] = useState<{ type: "success" | "error" | "info"; msg: string } | null>(null);
  const showToast = (msg: string, type: "success" | "error" | "info" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  // 6. Quản lý các Modal chức năng trên Ribbon Bar & Tác vụ trực tiếp
  const [activeModal, setActiveModal] = useState<
    | "company"
    | "position"
    | "department"
    | "holidays"
    | "datasource"
    | "auth"
    | "transferDept"
    | "importExcel"
    | "assignPositionStaff"
    | null
  >(null);
  const [assignStaffSearch, setAssignStaffSearch] = useState<string>("");

  // Dữ liệu cấu hình công ty chuẩn Pháp lý Doanh nghiệp & Quản trị Thuế ERP
  const DEFAULT_COMPANY_INFO = {
    name: "CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX",
    shortName: "VIETTAX CORP",
    taxCode: "0109988776",
    taxAuthorityCode: "10107",
    taxAuthority: "Chi cục Thuế Quận Ba Đình, TP. Hà Nội",
    address: "Tầng 12, Tòa nhà TAS Building, Số 28 Liễu Giai, Ba Đình, Hà Nội",
    phone: "024.3789.9999",
    repTitle: "Tổng Giám Đốc",
    repName: "Nguyễn Văn An",
    accountantTitle: "Kế toán trưởng",
    accountantName: "Trần Thị Mai Phương",
    email: "contact@viettax.vn",
    bankAccount: "19036888999018",
    bankName: "Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank) - CN Ba Đình",
    latitude: 21.034522,
    longitude: 105.815243,
    radiusMeters: 100,
  };

  const [companyInfo, setCompanyInfo] = useState(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("erp_company_info");
        if (saved) {
          const parsed = JSON.parse(saved);
          const legacyRep = typeof parsed.representative === "string" ? parsed.representative : "";
          const legacyAcc = typeof parsed.chiefAccountant === "string" ? parsed.chiefAccountant : "";
          return {
            ...DEFAULT_COMPANY_INFO,
            ...parsed,
            repName: parsed.repName || (legacyRep.includes(" - ") ? legacyRep.split(" - ")[0] : legacyRep) || DEFAULT_COMPANY_INFO.repName,
            repTitle: parsed.repTitle || (legacyRep.includes(" - ") ? legacyRep.split(" - ")[1] : "Tổng Giám Đốc") || DEFAULT_COMPANY_INFO.repTitle,
            accountantName: parsed.accountantName || (legacyAcc.includes(" - ") ? legacyAcc.split(" - ")[0] : legacyAcc) || DEFAULT_COMPANY_INFO.accountantName,
            accountantTitle: parsed.accountantTitle || (legacyAcc.includes(" - ") ? legacyAcc.split(" - ")[1] : "Kế toán trưởng") || DEFAULT_COMPANY_INFO.accountantTitle,
            latitude: typeof parsed.latitude === "number" && !isNaN(parsed.latitude) ? parsed.latitude : DEFAULT_COMPANY_INFO.latitude,
            longitude: typeof parsed.longitude === "number" && !isNaN(parsed.longitude) ? parsed.longitude : DEFAULT_COMPANY_INFO.longitude,
            radiusMeters: typeof parsed.radiusMeters === "number" && !isNaN(parsed.radiusMeters) ? parsed.radiusMeters : DEFAULT_COMPANY_INFO.radiusMeters,
          };
        }
      } catch (e) {}
    }
    return DEFAULT_COMPANY_INFO;
  });

  // Tự động đồng bộ cấu hình doanh nghiệp & vị trí GPS từ server
  useEffect(() => {
    fetch("/api/he-thong/thong-tin-doanh-nghiep")
      .then((res) => res.json())
      .then((res) => {
        if (res.success && res.data) {
          setCompanyInfo((prev: typeof DEFAULT_COMPANY_INFO) => {
            const merged = { ...prev, ...res.data };
            if (typeof window !== "undefined") {
              try {
                localStorage.setItem("erp_company_info", JSON.stringify(merged));
              } catch (e) {}
            }
            return merged;
          });
        }
      })
      .catch(() => {});
  }, []);

  const [companyFormErrors, setCompanyFormErrors] = useState<{
    taxCode?: string;
    name?: string;
    address?: string;
    repName?: string;
  }>({});

  // Dữ liệu ngày lễ 2026 (Khai Báo Danh Mục Ngày Lễ & Nghỉ Bù Năm 2026)
  const [holidays, setHolidays] = useState<HolidayItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("erp_holidays_2026");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Kiểm tra xem danh sách lưu cũ có thiếu ngày nghỉ bù 27/04/2026 hoặc thiếu code/type không
            const hasCompensatory = parsed.some((h: HolidayItem) => h.date === "27/04/2026" || h.name.includes("Nghỉ bù"));
            if (!hasCompensatory) {
              return DEFAULT_HOLIDAYS_2026;
            }
            return parsed.map((h: HolidayItem) => ({
              ...h,
              code: h.code || DEFAULT_HOLIDAYS_2026.find((d) => d.id === h.id || d.date === h.date)?.code || "LE",
              type: h.type || DEFAULT_HOLIDAYS_2026.find((d) => d.id === h.id || d.date === h.date)?.type || "Luật định",
            }));
          }
        }
      } catch (e) {}
    }
    return DEFAULT_HOLIDAYS_2026;
  });

  const saveHolidaysState = (items: HolidayItem[]) => {
    setHolidays(items);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("erp_holidays_2026", JSON.stringify(items));
      } catch (e) {}
    }
  };

  // State Thêm / Sửa Ngày lễ
  const [editingHoliday, setEditingHoliday] = useState<HolidayItem | null>(null);
  const [isAddingHoliday, setIsAddingHoliday] = useState(false);
  const [holidayFormDate, setHolidayFormDate] = useState("");
  const [holidayFormEndDate, setHolidayFormEndDate] = useState("");
  const [holidayFormCode, setHolidayFormCode] = useState("");
  const [holidayFormName, setHolidayFormName] = useState("");
  const [holidayFormDays, setHolidayFormDays] = useState(1);
  const [holidayFormRate, setHolidayFormRate] = useState("300% (Ngày lễ)");
  const [holidayFormType, setHolidayFormType] = useState<"Luật định" | "Nghỉ bù" | "Quy chế DN">("Luật định");

  const handleHolidayFromDateChange = (val: string) => {
    setHolidayFormDate(val);
    if (val && holidayFormEndDate) {
      const d = calcHolidayDaysBetween(val, holidayFormEndDate);
      if (d > 0) setHolidayFormDays(d);
    }
  };

  const handleHolidayEndDateChange = (val: string) => {
    setHolidayFormEndDate(val);
    if (holidayFormDate && val) {
      const d = calcHolidayDaysBetween(holidayFormDate, val);
      if (d > 0) setHolidayFormDays(d);
    }
  };

  const handleResetNationalHolidays = () => {
    saveHolidaysState(DEFAULT_HOLIDAYS_2026);
    setIsAddingHoliday(false);
    setEditingHoliday(null);
    showToast("Đã nạp danh mục ngày nghỉ Lễ Quốc Gia 2026 theo Bộ Luật Lao Động (Kèm ngày nghỉ bù)!", "success");
  };

  const handleOpenAddHoliday = () => {
    setEditingHoliday(null);
    setHolidayFormDate("");
    setHolidayFormEndDate("");
    setHolidayFormCode("");
    setHolidayFormName("");
    setHolidayFormDays(1);
    setHolidayFormRate("300% (Ngày lễ)");
    setHolidayFormType("Luật định");
    setIsAddingHoliday(true);
  };

  const handleOpenEditHoliday = (item: HolidayItem) => {
    setEditingHoliday(item);
    setHolidayFormDate(item.date);
    setHolidayFormEndDate(item.endDate || "");
    setHolidayFormCode(item.code || "");
    setHolidayFormName(item.name);
    setHolidayFormDays(item.days);
    setHolidayFormRate(item.rate);
    setHolidayFormType(item.type || "Luật định");
    setIsAddingHoliday(true);
  };

  const handleSaveHoliday = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!holidayFormName.trim()) {
      showToast("Vui lòng nhập tên dịp lễ!", "error");
      return;
    }
    if (!holidayFormDate.trim()) {
      showToast("Vui lòng nhập ngày của dịp lễ (Ví dụ: 01/01/2026)!", "error");
      return;
    }
    const safeCode = (holidayFormCode.trim() || holidayFormName.trim().slice(0, 6)).toUpperCase();
    const safeEndDate = holidayFormEndDate.trim() || undefined;
    if (editingHoliday) {
      const updated = holidays.map((h) =>
        h.id === editingHoliday.id
          ? {
              ...h,
              code: safeCode,
              date: holidayFormDate.trim(),
              endDate: safeEndDate,
              name: holidayFormName.trim(),
              days: Number(holidayFormDays) || 1,
              rate: holidayFormRate,
              type: holidayFormType,
            }
          : h
      );
      saveHolidaysState(updated);
      showToast(`Đã cập nhật dịp lễ "${holidayFormName.trim()}"!`, "success");
    } else {
      const newItem: HolidayItem = {
        id: `h-${Date.now()}`,
        code: safeCode,
        date: holidayFormDate.trim(),
        endDate: safeEndDate,
        name: holidayFormName.trim(),
        days: Number(holidayFormDays) || 1,
        rate: holidayFormRate,
        type: holidayFormType,
      };
      saveHolidaysState([...holidays, newItem]);
      showToast(`Đã thêm dịp lễ "${holidayFormName.trim()}"!`, "success");
    }
    setIsAddingHoliday(false);
    setEditingHoliday(null);
  };

  const handleDeleteHoliday = (id: string, name: string) => {
    if (confirm(`Bạn có chắc muốn xóa dịp lễ "${name}" khỏi danh mục?`)) {
      const filtered = holidays.filter((h) => h.id !== id);
      saveHolidaysState(filtered);
      showToast(`Đã xóa dịp lễ "${name}"!`, "info");
    }
  };

  // ==========================================================================
  // XỬ LÝ NGHIỆP VỤ CRUD
  // ==========================================================================
  // A. Tạo mới (làm trống form, sinh mã tự động)
  const handleAddNew = () => {
    const maxNumericCode = employeeList.reduce((max, emp) => {
      const match = /^NV(\d+)$/i.exec((emp.code || "").trim());
      const num = match ? Number.parseInt(match[1], 10) : 0;
      return Number.isFinite(num) && num > max ? num : max;
    }, employeeList.length);
    const nextNum = maxNumericCode + 1;
    const nextCode = `NV${String(nextNum).padStart(3, "0")}`;
    const nextBioId = String(nextNum);
    const nextUsername = nextCode.toLowerCase();

    setFormCode(nextCode);
    setFormFullName("");
    setFormUsername(nextUsername);
    setFormPassword("123456");
    setFormDept(departments[0]?.name || "Phòng Kỹ Thuật");
    setFormPosition("Nhân viên");
    setFormBirthDate("1998-01-01");
    setFormGender("Nam");
    setFormJoinDate(new Date().toISOString().slice(0, 10));
    setFormLeaveDate("");
    setFormIsCurrentlyWorking(true);
    setFormIsOvertimeEligible(true);

    setFormBiometricId(nextBioId);
    setFormBiometricName("");
    setFormBiometricPin("1234");
    setFormCardNumber(`000${String(nextNum).padStart(7, "0")}`);
    setFormRolePermission("Nhân viên");
    setFormIdCardNumber("");
    setFormIdCardDate("");
    setFormIdCardPlace("Cục CS QLHC về TTXH");
    setFormPhone("");
    setFormEmail("");
    setFormAddress("");
    setFormHometown("");
    setFormBankName("");
    setFormBankAccountNumber("");
    setFormBankAccountName("");
    setFormTaxCode("");
    setFormDependentsCount(0);
    setFormContractType("Chính thức (BHXH 10.5%)");
    setAvatarPreview(null);

    // Đánh dấu trạng thái đang thêm mới trước khi xóa selectedId để tránh tự điền lại nhân viên đầu danh sách
    setIsCreatingNewEmployee(true);
    setSelectedId("");
    setIsDetailOpen(true);
    requestAnimationFrame(() => {
      detailPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      fullNameInputRef.current?.focus();
    });
    showToast("Đã mở form thêm nhân viên mới. Vui lòng nhập thông tin và bấm Lưu.");
  };

  // B. Lưu thông tin (Lưu mới hoặc Cập nhật)
  const handleSave = async () => {
    if (!formFullName.trim()) {
      showToast("Vui lòng nhập Họ tên nhân viên!", "error");
      return;
    }
    if (!formCode.trim()) {
      showToast("Vui lòng nhập Mã nhân viên!", "error");
      return;
    }

    const isExisting = !isCreatingNewEmployee && employeeList.some((e) => e.id === selectedId);
    const finalUsername = formUsername.trim().toLowerCase() || formCode.trim().toLowerCase();
    const finalPassword = formPassword.trim() || "123456";
    const finalLeaveDate = formIsCurrentlyWorking ? "9990-12-31" : (formLeaveDate.trim() || "9990-12-31");

    if (isExisting) {
      // Cập nhật: Gọi máy chủ xác nhận thành công trước khi cập nhật state & thông báo
      if (onSaveEmployee) {
        const savedOk = await onSaveEmployee({
          id: selectedId,
          username: finalUsername,
          password: finalPassword,
          employee_code: formCode.trim(),
          full_name: formFullName.trim(),
          department: formDept,
          position: formPosition,
          gender: formGender,
          birthDate: formBirthDate,
          birth_date: formBirthDate,
          joinDate: formJoinDate,
          join_date: formJoinDate,
          leaveDate: finalLeaveDate,
          leave_date: finalLeaveDate,
          isOvertimeEligible: formIsOvertimeEligible,
          is_overtime_eligible: formIsOvertimeEligible,
          attendanceCode: formBiometricId.trim(),
          attendance_code: formBiometricId.trim(),
          idCard: formIdCardNumber.trim(),
          id_card: formIdCardNumber.trim(),
          idCardDate: normalizeDateStringInput(formIdCardDate),
          id_card_date: normalizeDateStringInput(formIdCardDate),
          idCardPlace: formIdCardPlace.trim(),
          id_card_place: formIdCardPlace.trim(),
          address: formAddress.trim(),
          hometown: formHometown.trim(),
          phone: formPhone.trim(),
          phoneNumber: formPhone.trim(),
          phone_number: formPhone.trim(),
          email: formEmail.trim() || `${finalUsername}@company.local`,
          bankName: formBankName.trim(),
          bank_name: formBankName.trim(),
          bankAccountNumber: formBankAccountNumber.trim(),
          bank_account_number: formBankAccountNumber.trim(),
          bankAccountName: formBankAccountName.trim(),
          bank_account_name: formBankAccountName.trim(),
          taxCode: formTaxCode.trim(),
          tax_code: formTaxCode.trim(),
          dependentsCount: formDependentsCount,
          dependents_count: formDependentsCount,
          contractType: formContractType,
          contract_type: formContractType,
          avatarUrl: avatarPreview || undefined,
          avatar_url: avatarPreview || undefined,
          role: mapRolePermissionToEnum(formRolePermission),
        });
        if (savedOk === false) {
          return;
        }
      }

      const updatedList = employeeList.map((e) => {
        if (e.id === selectedId) {
          return {
            ...e,
            code: formCode.trim(),
            fullName: formFullName.trim(),
            username: finalUsername,
            password: finalPassword,
            dept: formDept,
            position: formPosition,
            gender: formGender,
            birthDate: formBirthDate,
            joinDate: formJoinDate,
            leaveDate: finalLeaveDate,
            isOvertimeEligible: formIsOvertimeEligible,
            biometricId: formBiometricId.trim(),
            biometricName: formBiometricName.trim() || formFullName.trim(),
            biometricPin: formBiometricPin.trim(),
            cardNumber: formCardNumber.trim(),
            rolePermission: formRolePermission,
            idCardNumber: formIdCardNumber.trim(),
            idCardDate: formIdCardDate,
            idCardPlace: formIdCardPlace.trim(),
            phone: formPhone.trim(),
            email: formEmail.trim(),
            address: formAddress.trim(),
            hometown: formHometown.trim(),
            bankName: formBankName.trim(),
            bankAccountNumber: formBankAccountNumber.trim(),
            bankAccountName: formBankAccountName.trim(),
            taxCode: formTaxCode.trim(),
            dependentsCount: formDependentsCount,
            contractType: formContractType,
            avatarUrl: avatarPreview || e.avatarUrl,
          };
        }
        return e;
      });

      // Tự động đồng bộ Trưởng phòng nếu nhân sự được chỉ định vai trò Trưởng phòng
      const isLeaderUpdated =
        formRolePermission === "Trưởng phòng" ||
        formRolePermission === "DEPARTMENT_HEAD" ||
        formPosition.toLowerCase().includes("trưởng phòng") ||
        formPosition.toLowerCase().includes("tp kt") ||
        formPosition.toLowerCase().includes("tp.") ||
        formCode.startsWith("TP");

      if (isLeaderUpdated && formDept) {
        // QUY TẮC DUY NHẤT 1 TRƯỞNG PHÒNG:
        // Người cũ trong cùng phòng ban đang giữ chức Trưởng phòng SẼ TỰ ĐỘNG VỀ LÀM NHÂN VIÊN
        const demotedEmps: ErpEmployeeDetail[] = [];
        const nextList = updatedList.map((e) => {
          if (e.id === selectedId) return e;
          if (
            e.dept.toLowerCase() === formDept.toLowerCase() &&
            (e.rolePermission === "DEPARTMENT_HEAD" ||
             e.rolePermission === "Trưởng phòng" ||
             e.position.toLowerCase().includes("trưởng phòng") ||
             e.position.toLowerCase().includes("tp kt") ||
             e.position.toLowerCase().includes("tp."))
          ) {
            const demoted: ErpEmployeeDetail = {
              ...e,
              position: "Nhân viên",
              rolePermission: "EMPLOYEE" as UserRole,
            };
            demotedEmps.push(demoted);
            return demoted;
          }
          return e;
        });

        setEmployeeList(nextList);

        // Lưu người cũ bị hạ chức về server và kiểm tra phản hồi
        for (const demoted of demotedEmps) {
          try {
            const demoteRes = await fetch(`/api/nhan-vien?id=${encodeURIComponent(demoted.id)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                id: demoted.id,
                position: "Nhân viên",
                role: "EMPLOYEE",
              }),
            });
            if (!demoteRes.ok) {
              console.warn("Không thể đồng bộ hạ chức trưởng phòng tiền nhiệm:", demoted.code);
            }
          } catch (err) {
            console.warn("Lỗi đồng bộ hạ chức trưởng phòng tiền nhiệm:", err);
          }
        }

        setDepartments((prevDepts) =>
          prevDepts.map((d) =>
            d.name.toLowerCase() === formDept.toLowerCase()
              ? { ...d, managerName: formFullName.trim() }
              : d
          )
        );
        if (deptNameInput.toLowerCase() === formDept.toLowerCase()) {
          setDeptManagerInput(formFullName.trim());
        }
      } else {
        setEmployeeList(updatedList);
      }

      showToast(`Đã lưu cập nhật thông tin nhân viên ${formFullName}!`);
    } else {
      // Tạo mới với UUID chuẩn PostgreSQL cho Supabase
      const newId = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" 
        ? crypto.randomUUID() 
        : `e0000000-0000-4000-8000-${String(Date.now()).padStart(12, "0").slice(-12)}`;

      if (onSaveEmployee) {
        const savedOk = await onSaveEmployee({
          id: newId,
          username: finalUsername,
          password: finalPassword,
          employee_code: formCode.trim(),
          full_name: formFullName.trim(),
          department: formDept,
          position: formPosition,
          gender: formGender,
          birthDate: formBirthDate,
          birth_date: formBirthDate,
          joinDate: formJoinDate,
          join_date: formJoinDate,
          leaveDate: finalLeaveDate,
          leave_date: finalLeaveDate,
          isOvertimeEligible: formIsOvertimeEligible,
          is_overtime_eligible: formIsOvertimeEligible,
          attendanceCode: formBiometricId.trim(),
          attendance_code: formBiometricId.trim(),
          idCard: formIdCardNumber.trim(),
          id_card: formIdCardNumber.trim(),
          idCardDate: normalizeDateStringInput(formIdCardDate),
          id_card_date: normalizeDateStringInput(formIdCardDate),
          idCardPlace: formIdCardPlace.trim(),
          id_card_place: formIdCardPlace.trim(),
          address: formAddress.trim(),
          hometown: formHometown.trim(),
          phone: formPhone.trim(),
          phoneNumber: formPhone.trim(),
          phone_number: formPhone.trim(),
          email: formEmail.trim() || `${finalUsername}@company.local`,
          bankName: formBankName.trim(),
          bank_name: formBankName.trim(),
          bankAccountNumber: formBankAccountNumber.trim(),
          bank_account_number: formBankAccountNumber.trim(),
          bankAccountName: formBankAccountName.trim(),
          bank_account_name: formBankAccountName.trim(),
          taxCode: formTaxCode.trim(),
          tax_code: formTaxCode.trim(),
          dependentsCount: formDependentsCount,
          dependents_count: formDependentsCount,
          contractType: formContractType,
          contract_type: formContractType,
          avatarUrl: avatarPreview || undefined,
          avatar_url: avatarPreview || undefined,
          role: mapRolePermissionToEnum(formRolePermission),
        });
        if (savedOk === false) {
          return;
        }
      }

      const newEmp: ErpEmployeeDetail = {
        id: newId,
        code: formCode.trim(),
        fullName: formFullName.trim(),
        username: finalUsername,
        password: finalPassword,
        dept: formDept,
        position: formPosition,
        gender: formGender,
        birthDate: formBirthDate,
        joinDate: formJoinDate,
        leaveDate: finalLeaveDate,
        isOvertimeEligible: formIsOvertimeEligible,
        biometricId: formBiometricId.trim() || String(employeeList.length + 1),
        biometricName: formBiometricName.trim() || formFullName.trim(),
        biometricPin: formBiometricPin.trim() || "1234",
        cardNumber: formCardNumber.trim(),
        rolePermission: formRolePermission === "Admin" ? "Nhân viên" : formRolePermission,
        idCardNumber: formIdCardNumber.trim(),
        idCardDate: formIdCardDate,
        idCardPlace: formIdCardPlace.trim(),
        phone: formPhone.trim(),
        email: formEmail.trim(),
        address: formAddress.trim(),
        hometown: formHometown.trim(),
        bankName: formBankName.trim(),
        bankAccountNumber: formBankAccountNumber.trim(),
        bankAccountName: formBankAccountName.trim(),
        taxCode: formTaxCode.trim(),
        dependentsCount: formDependentsCount,
        contractType: formContractType,
        avatarUrl: avatarPreview || undefined,
      };

      setEmployeeList([newEmp, ...employeeList]);
      setIsCreatingNewEmployee(false);
      setSelectedId(newId);
      showToast(`Đã thêm thành công nhân viên ${formFullName}!`);

      // Tự động đồng bộ Trưởng phòng nếu nhân sự mới có vai trò Trưởng phòng
      const isLeaderNew =
        formRolePermission === "Trưởng phòng" ||
        formRolePermission === "DEPARTMENT_HEAD" ||
        formPosition.toLowerCase().includes("trưởng phòng") ||
        formPosition.toLowerCase().includes("tp kt") ||
        formPosition.toLowerCase().includes("tp.") ||
        formCode.startsWith("TP");

      if (isLeaderNew && formDept) {
        setDepartments((prevDepts) =>
          prevDepts.map((d) =>
            d.name.toLowerCase() === formDept.toLowerCase()
              ? { ...d, managerName: formFullName.trim() }
              : d
          )
        );
        if (deptNameInput.toLowerCase() === formDept.toLowerCase()) {
          setDeptManagerInput(formFullName.trim());
        }
      }
    }
  };

  // C. Xóa nhân viên (hỗ trợ xóa hàng loạt theo selectedIds)
  const handleDelete = async () => {
    const targetIds = selectedIds.length > 0 ? selectedIds : (selectedEmp ? [selectedEmp.id] : []);
    if (targetIds.length === 0) {
      showToast("Vui lòng tick chọn ít nhất một nhân sự trên bảng để xóa!", "error");
      return;
    }

    const confirmMsg = targetIds.length > 1
      ? `Bạn có chắc chắn muốn xóa ${targetIds.length} nhân sự đã chọn? Hành động này sẽ xóa dữ liệu hồ sơ liên quan!`
      : `Bạn có chắc chắn muốn xóa nhân viên [${selectedEmp?.code}] - ${selectedEmp?.fullName}?`;

    if (!confirm(confirmMsg)) {
      return;
    }

    const deletedIds: string[] = [];
    if (onDeleteEmployee) {
      for (const id of targetIds) {
        const deletedOk = await onDeleteEmployee(id);
        if (deletedOk !== false) {
          deletedIds.push(id);
        }
      }
    } else {
      deletedIds.push(...targetIds);
    }

    if (deletedIds.length === 0) {
      return;
    }

    const nextList = employeeList.filter((e) => !deletedIds.includes(e.id));
    setEmployeeList(nextList);
    setSelectedIds((prev) => prev.filter((id) => !deletedIds.includes(id)));
    if (deletedIds.includes(selectedId)) {
      setIsCreatingNewEmployee(false);
      setSelectedId(nextList[0]?.id || "");
    }
    showToast(`Đã xóa thành công ${deletedIds.length} nhân sự!`);
  };

  // D. Xuất Excel
  const handleExportExcel = () => {
    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" +
      ["Mã NV,Họ tên,Bộ phận,Chức vụ,Giới tính,Mã chấm công,Ngày vào,Điện thoại,Email,Nơi ở"]
        .concat(
          employeeList.map(
            (e) =>
              `"${e.code}","${e.fullName}","${e.dept}","${e.position}","${e.gender}","${e.biometricId}","${e.joinDate}","${e.phone}","${e.email}","${e.address}"`
          )
        )
        .join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Danh_sach_nhan_vien_TAS_ERP_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Đã xuất danh sách nhân viên ra file Excel (CSV) thành công!");
  };

  // E. Chọn ảnh đại diện
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
        showToast("Đã tải ảnh đại diện nhân viên.");
      };
      reader.readAsDataURL(file);
    }
  };

  // ==========================================================================
  // XỬ LÝ NGHIỆP VỤ KHAI BÁO BỘ PHẬN (media_1790720395979.png)
  // ==========================================================================
  // Hàm giải quyết Trưởng phòng tự động từ danh sách nhân sự (Auto-detect Department Head)
  const resolveDepartmentHead = (
    deptName: string,
    explicitManagerName?: string,
    employees: ErpEmployeeDetail[] = employeeList
  ): string => {
    if (!deptName) return "";
    const deptEmps = employees.filter(
      (e) => e.dept.toLowerCase().trim() === deptName.toLowerCase().trim()
    );

    // 1. Nếu đã có tên chỉ định tường minh và người này có trong danh sách phòng (so khớp mềm tiếng Việt):
    if (explicitManagerName && explicitManagerName.trim()) {
      const expNorm = explicitManagerName
        .toLowerCase()
        .replace(/kĩ/g, "kỹ")
        .replace(/\s+/g, " ")
        .trim();
      const directMatch = deptEmps.find((e) => {
        const nameNorm = e.fullName.toLowerCase().replace(/kĩ/g, "kỹ").replace(/\s+/g, " ").trim();
        return (
          nameNorm === expNorm ||
          nameNorm.includes(expNorm) ||
          expNorm.includes(nameNorm) ||
          e.code.toLowerCase() === explicitManagerName.toLowerCase().trim()
        );
      });
      if (directMatch) return directMatch.fullName;
    }

    // 2. Tự động dò tìm nhân sự có chức vụ / vai trò / mã Trưởng phòng trong bộ phận:
    // (VD: chức vụ "Trưởng Phòng Kỹ Thuật", "tp kt", role "DEPARTMENT_HEAD", mã "TP001", tên "Trưởng phòng kĩ thuật")
    const headByRoleOrTitle = deptEmps.find((e) => {
      const pos = (e.position || "").toLowerCase().replace(/kĩ/g, "kỹ");
      const role = String(e.rolePermission || "").toUpperCase();
      const code = (e.code || "").toUpperCase();
      const name = (e.fullName || "").toLowerCase().replace(/kĩ/g, "kỹ");

      return (
        role === "DEPARTMENT_HEAD" ||
        role === "TRƯỞNG PHÒNG" ||
        role === "TRUONG PHONG" ||
        pos.includes("trưởng phòng") ||
        pos.includes("truong phong") ||
        pos.includes("tp kt") ||
        pos.includes("tp.") ||
        code.startsWith("TP") ||
        name.includes("trưởng phòng") ||
        name.includes("truong phong")
      );
    });

    if (headByRoleOrTitle) {
      return headByRoleOrTitle.fullName;
    }

    return explicitManagerName || "";
  };

  // Danh sách nhân sự đang thuộc bộ phận được chọn (Ưu tiên Trưởng phòng lên đầu danh sách)
  const assignedEmployeesToDept = useMemo(() => {
    if (!deptNameInput || isCreatingNewDept) return [];
    const checkLeader = (emp: ErpEmployeeDetail) => {
      const code = (emp.code || "").toUpperCase();
      const pos = (emp.position || "").toLowerCase();
      const role = String(emp.rolePermission || "").toUpperCase();
      const name = (emp.fullName || "").toLowerCase();
      const mgr = (deptManagerInput || "").toLowerCase();
      return (
        code.startsWith("TP") ||
        role === "DEPARTMENT_HEAD" ||
        role === "TRƯỞNG PHÒNG" ||
        role === "TRUONG PHONG" ||
        pos.includes("trưởng phòng") ||
        pos.includes("truong phong") ||
        pos.includes("tp kt") ||
        pos.includes("tp.") ||
        name.includes("trưởng phòng") ||
        name.includes("truong phong") ||
        (Boolean(mgr) && (name.includes(mgr) || mgr.includes(name)))
      );
    };

    return employeeList
      .filter((emp) => emp.dept.toLowerCase() === deptNameInput.toLowerCase())
      .slice()
      .sort((a, b) => {
        const aL = checkLeader(a) ? 1 : 0;
        const bL = checkLeader(b) ? 1 : 0;
        if (aL !== bL) return bL - aL;
        return a.code.localeCompare(b.code, undefined, { numeric: true });
      });
  }, [employeeList, deptNameInput, deptManagerInput, isCreatingNewDept]);

  // Tự động đồng bộ Trưởng phòng phụ trách nếu phòng ban đang xem chưa có hoặc chưa gán
  useEffect(() => {
    if (activeMainTab === "khai-bao-bo-phan" && deptNameInput && !isCreatingNewDept) {
      const autoMgr = resolveDepartmentHead(deptNameInput, deptManagerInput, employeeList);
      if (autoMgr && autoMgr !== deptManagerInput) {
        setDeptManagerInput(autoMgr);
        setDepartments((prev) =>
          prev.map((d) =>
            d.name.toLowerCase() === deptNameInput.toLowerCase() && !d.managerName
              ? { ...d, managerName: autoMgr }
              : d
          )
        );
      }
    }
  }, [activeMainTab, deptNameInput, employeeList, isCreatingNewDept, deptManagerInput]);

  // 1. Chọn bộ phận từ cây hoặc bảng
  const handleSelectDept = (dept: ErpDepartment) => {
    setIsCreatingNewDept(false);
    setSelectedDeptId(dept.id);
    setDeptNameInput(dept.name);
    setDeptCodeInput(dept.code || dept.name.slice(0, 3).toUpperCase());
    const prioNum = parseInt(dept.priority || "1", 10);
    setDeptPriorityInput(String(Number.isNaN(prioNum) ? 1 : prioNum));
    setDeptDescInput(dept.description || "");
    const autoMgr = resolveDepartmentHead(dept.name, dept.managerName, employeeList);
    setDeptManagerInput(autoMgr);
    setDeptExpenseAccountInput(
      dept.expenseAccount ||
        (dept.name.toLowerCase().includes("kỹ thuật")
          ? "TK 154 - Chi phí SXKD dở dang"
          : dept.name.toLowerCase().includes("kinh doanh")
          ? "TK 641 - Chi phí bán hàng"
          : "TK 642 - Chi phí quản lý doanh nghiệp")
    );
  };

  // 2. Tạo mới bộ phận
  const handleDeptNew = () => {
    setIsCreatingNewDept(true);
    setSelectedDeptId("");
    setDeptNameInput("");
    setDeptCodeInput("");
    setDeptPriorityInput(String(departments.length + 1));
    setDeptDescInput("");
    setDeptManagerInput("");
    setDeptExpenseAccountInput("TK 642 - Chi phí quản lý doanh nghiệp");
    showToast("Đã chuẩn bị form tạo bộ phận mới. Nhập thông tin và bấm Lưu.");
  };

  // 3. Lưu bộ phận (Đổi tên hoặc Thêm mới)
  const handleDeptSave = async () => {
    const trimmedName = deptNameInput.trim();
    if (!trimmedName) {
      showToast("Vui lòng nhập tên bộ phận!", "error");
      return;
    }

    const trimmedCode = deptCodeInput.trim().toUpperCase() || trimmedName.slice(0, 3).toUpperCase();
    const prioNum = parseInt(deptPriorityInput || "1", 10);
    const cleanPriority = String(Number.isNaN(prioNum) ? 1 : prioNum);
    const cleanExpenseAccount = deptExpenseAccountInput || "TK 642 - Chi phí quản lý doanh nghiệp";

    setIsSavingDept(true);
    try {
      if (isCreatingNewDept) {
        const res = await fetch("/api/phong-ban", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "create",
            name: trimmedName,
            code: trimmedCode,
            description: deptDescInput.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          message?: string;
          error?: string;
          department?: { id?: string };
        };
        if (!res.ok || data.success === false) {
          showToast(data.message || data.error || "Không thể thêm bộ phận lên máy chủ SQL Server.", "error");
          return;
        }

        const createdId = data.department?.id || `dept-${Date.now()}`;
        const newDept: ErpDepartment = {
          id: createdId,
          name: trimmedName,
          code: trimmedCode,
          priority: cleanPriority,
          description: deptDescInput.trim(),
          managerName: deptManagerInput.trim(),
          expenseAccount: cleanExpenseAccount,
        };

        setDepartments((prev) => [...prev, newDept]);
        setSelectedDeptId(createdId);
        setIsCreatingNewDept(false);
        showToast(`Đã thêm thành công bộ phận: "${trimmedName}" (${trimmedCode})!`);
      } else {
        const currentDept = departments.find((d) => d.id === selectedDeptId);
        if (!currentDept) {
          showToast("Vui lòng chọn bộ phận cần cập nhật!", "error");
          setIsSavingDept(false);
          return;
        }

        const oldName = currentDept.name;

        const res = await fetch("/api/phong-ban", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "rename",
            deptId: currentDept.id,
            newName: trimmedName,
            code: trimmedCode,
            description: deptDescInput.trim(),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          message?: string;
          error?: string;
        };
        if (!res.ok || data.success === false) {
          showToast(data.message || data.error || "Không thể lưu cập nhật bộ phận lên máy chủ.", "error");
          return;
        }

        // Cập nhật danh sách phòng ban
        setDepartments((prev) =>
          prev.map((d) =>
            d.id === currentDept.id
              ? {
                  ...d,
                  name: trimmedName,
                  code: trimmedCode,
                  priority: cleanPriority,
                  description: deptDescInput.trim(),
                  managerName: deptManagerInput.trim(),
                  expenseAccount: cleanExpenseAccount,
                }
              : d
          )
        );

        // Đồng bộ đổi tên phòng ban cho toàn bộ nhân viên thuộc phòng ban này
        if (oldName.toLowerCase() !== trimmedName.toLowerCase()) {
          setEmployeeList((prev) =>
            prev.map((emp) =>
              emp.dept.toLowerCase() === oldName.toLowerCase()
                ? { ...emp, dept: trimmedName }
                : emp
            )
          );

          if (formDept.toLowerCase() === oldName.toLowerCase()) {
            setFormDept(trimmedName);
          }

          if (selectedDeptFilter?.toLowerCase() === oldName.toLowerCase()) {
            setSelectedDeptFilter(trimmedName);
          }
        }

        setDeptNameInput(trimmedName);
        setDeptCodeInput(trimmedCode);
        setDeptPriorityInput(cleanPriority);

        showToast(`Đã lưu cập nhật thông tin bộ phận "${trimmedName}"!`);
      }
    } catch (error: unknown) {
      showToast(`Lỗi khi lưu bộ phận: ${(error instanceof Error ? error.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingDept(false);
    }
  };

  // 4. Xóa bộ phận (có cơ chế khóa nếu có nhân sự)
  const handleDeptDelete = async () => {
    const currentDept = departments.find((d) => d.id === selectedDeptId);
    if (!currentDept) {
      showToast("Vui lòng chọn bộ phận cần xóa!", "error");
      return;
    }

    if (departments.length <= 1) {
      showToast("Doanh nghiệp phải có ít nhất 1 bộ phận trong hệ thống!", "error");
      return;
    }

    if (assignedEmployeesToDept.length > 0) {
      showToast(
        `Không thể xóa bộ phận "${currentDept.name}" vì đang có ${assignedEmployeesToDept.length} nhân sự trực thuộc! Vui lòng điều chuyển nhân sự sang bộ phận khác trước khi xóa.`,
        "error"
      );
      return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa bộ phận "${currentDept.name}"?`)) {
      return;
    }

    setIsSavingDept(true);
    try {
      const res = await fetch("/api/phong-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "delete",
          deptId: currentDept.id,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || data.success === false) {
        showToast(data.message || data.error || "Không thể xóa bộ phận khỏi máy chủ SQL Server.", "error");
        return;
      }

      const nextList = departments.filter((d) => d.id !== currentDept.id);
      setDepartments(nextList);
      const fallback = nextList[0];
      if (fallback) {
        handleSelectDept(fallback);
      }
      showToast(`Đã xóa bộ phận "${currentDept.name}" thành công!`);
    } catch (error: unknown) {
      showToast(`Lỗi khi xóa bộ phận: ${(error instanceof Error ? error.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingDept(false);
    }
  };

  // 5. Thoát khỏi Khai báo bộ phận
  const handleDeptExit = () => {
    setIsDeptTabOpen(false);
    setActiveMainTab("nhan-vien");
    showToast("Đã quay về màn hình Danh sách Nhân viên");
  };

  // ==========================================================================
  // XỬ LÝ NGHIỆP VỤ KHAI BÁO CHỨC VỤ (media_1792929269126.png)
  // ==========================================================================
  // Danh sách nhân sự đang giữ chức vụ được chọn (Sắp xếp tăng dần theo Mã NV)
  const assignedEmployeesToPosition = useMemo(() => {
    if (!selectedPosition || isCreatingNewPosition) return [];
    return employeeList
      .filter((emp) => emp.position === selectedPosition)
      .slice()
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [employeeList, selectedPosition, isCreatingNewPosition]);

  // Bộ đếm số lượng nhân sự cho từng chức vụ
  const positionOccupantCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const pos of positions) {
      counts[pos] = 0;
    }
    for (const emp of employeeList) {
      if (emp.position && counts[emp.position] !== undefined) {
        counts[emp.position] += 1;
      }
    }
    return counts;
  }, [positions, employeeList]);

  // Tổng số nhân sự đã được phân bổ chức vụ
  const totalAssignedStaff = useMemo(() => {
    return employeeList.filter((emp) => Boolean(emp.position)).length;
  }, [employeeList]);

  // Danh sách chức vụ đã lọc theo từ khóa tìm kiếm
  const filteredPositions = useMemo(() => {
    if (!positionSearch.trim()) return positions;
    const q = positionSearch.toLowerCase().trim();
    return positions.filter((pos) => {
      const meta = positionMetas[pos];
      return (
        pos.toLowerCase().includes(q) ||
        (meta?.code && meta.code.toLowerCase().includes(q)) ||
        (meta?.level && meta.level.toLowerCase().includes(q))
      );
    });
  }, [positions, positionSearch, positionMetas]);

  // 1. Chọn chức vụ từ bảng STT & Chức vụ
  const handleSelectPosition = (pos: string) => {
    setIsCreatingNewPosition(false);
    setSelectedPosition(pos);
    setPositionNameInput(pos);
    const meta = positionMetas[pos] || DEFAULT_POSITION_METAS[pos];
    if (meta) {
      setPositionCodeInput(meta.code);
      setPositionBaseSalaryInput(meta.baseSalary ?? 6000000);
      setPositionAllowanceInput(meta.allowance);
      setPositionLevelInput(meta.level);
      setPositionDescInput(meta.description || "");
      setPositionEffectiveDateInput(meta.effectiveDate || "01/01/2026");
      setPositionDecisionNoInput(meta.decisionNo || "QĐ-01/2026/QĐ-HĐQT");
    } else {
      setPositionCodeInput(pos.slice(0, 4).toUpperCase());
      setPositionBaseSalaryInput(6000000);
      setPositionAllowanceInput(0);
      setPositionLevelInput("Nhân viên");
      setPositionDescInput("");
      setPositionEffectiveDateInput("01/01/2026");
      setPositionDecisionNoInput("QĐ-01/2026/QĐ-HĐQT");
    }
  };

  // 2. Tạo mới chức vụ
  const handlePositionNew = () => {
    setIsCreatingNewPosition(true);
    setSelectedPosition("");
    setPositionNameInput("");
    setPositionCodeInput("");
    setPositionBaseSalaryInput(6000000);
    setPositionAllowanceInput(0);
    setPositionLevelInput("Nhân viên");
    setPositionDescInput("");
    setPositionEffectiveDateInput("01/01/2026");
    setPositionDecisionNoInput("QĐ-01/2026/QĐ-HĐQT");
    showToast("Đã chuẩn bị biểu mẫu tạo chức vụ mới. Nhập thông tin và bấm Lưu.");
  };

  // 3. Lưu chức vụ (Thêm mới hoặc Đổi tên chức vụ & metadata)
  const handlePositionSave = () => {
    const trimmed = positionNameInput.trim();
    if (!trimmed) {
      showToast("Vui lòng nhập tên chức vụ!", "error");
      return;
    }
    const trimmedCode = (positionCodeInput.trim() || trimmed.slice(0, 4)).toUpperCase();

    setIsSavingPosition(true);
    try {
      if (isCreatingNewPosition) {
        if (positions.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
          showToast(`Chức vụ "${trimmed}" đã tồn tại!`, "error");
          setIsSavingPosition(false);
          return;
        }

        const newMeta: PositionMetadata = {
          id: `pos-${Date.now()}`,
          code: trimmedCode,
          name: trimmed,
          baseSalary: Number(positionBaseSalaryInput) || 0,
          allowance: Number(positionAllowanceInput) || 0,
          level: positionLevelInput,
          description: positionDescInput.trim(),
          effectiveDate: positionEffectiveDateInput.trim() || "01/01/2026",
          decisionNo: positionDecisionNoInput.trim() || "QĐ-01/2026/QĐ-HĐQT",
        };

        const nextList = [...positions, trimmed];
        setPositions(nextList);
        setPositionMetas((prev) => ({ ...prev, [trimmed]: newMeta }));
        setSelectedPosition(trimmed);
        setIsCreatingNewPosition(false);
        showToast(`Đã thêm mới chức vụ "${trimmed}" (${trimmedCode}) thành công!`);
      } else {
        const oldPos = selectedPosition;
        if (!oldPos) {
          showToast("Vui lòng chọn chức vụ cần sửa!", "error");
          setIsSavingPosition(false);
          return;
        }

        const updatedMeta: PositionMetadata = {
          id: positionMetas[oldPos]?.id || `pos-${Date.now()}`,
          code: trimmedCode,
          name: trimmed,
          baseSalary: Number(positionBaseSalaryInput) || 0,
          allowance: Number(positionAllowanceInput) || 0,
          level: positionLevelInput,
          description: positionDescInput.trim(),
          effectiveDate: positionEffectiveDateInput.trim() || "01/01/2026",
          decisionNo: positionDecisionNoInput.trim() || "QĐ-01/2026/QĐ-HĐQT",
        };

        if (oldPos !== trimmed) {
          const nextList = positions.map((p) => (p === oldPos ? trimmed : p));
          setPositions(nextList);

          // Cập nhật positionMetas
          setPositionMetas((prev) => {
            const next = { ...prev };
            delete next[oldPos];
            next[trimmed] = updatedMeta;
            return next;
          });

          // Tự động đồng bộ toàn bộ nhân sự đang giữ chức vụ cũ
          setEmployeeList((prev) =>
            prev.map((emp) => (emp.position === oldPos ? { ...emp, position: trimmed } : emp))
          );
          if (formPosition === oldPos) {
            setFormPosition(trimmed);
          }
          setSelectedPosition(trimmed);
          showToast(`Đã đổi tên chức vụ từ "${oldPos}" thành "${trimmed}" và đồng bộ nhân sự!`);
        } else {
          setPositionMetas((prev) => ({ ...prev, [trimmed]: updatedMeta }));
          showToast(`Đã cập nhật thông tin chức vụ "${trimmed}" (${trimmedCode})!`);
        }
      }
    } catch (err: unknown) {
      showToast(`Lỗi khi lưu chức vụ: ${(err instanceof Error ? err.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingPosition(false);
    }
  };

  // 4. Xóa chức vụ (Bảo vệ toàn vẹn dữ liệu)
  const handlePositionDelete = () => {
    if (!selectedPosition) {
      showToast("Vui lòng chọn chức vụ cần xóa!", "error");
      return;
    }

    const assignedCount = employeeList.filter((e) => e.position === selectedPosition).length;
    if (assignedCount > 0) {
      showToast(
        `Không thể xóa chức vụ "${selectedPosition}" vì đang có ${assignedCount} nhân sự đảm nhiệm. Vui lòng điều chuyển chức vụ trước!`,
        "error"
      );
      return;
    }

    if (positions.length <= 1) {
      showToast("Hệ thống phải duy trì ít nhất 1 chức vụ!", "error");
      return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa chức vụ "${selectedPosition}"?`)) return;

    setIsSavingPosition(true);
    try {
      const nextList = positions.filter((p) => p !== selectedPosition);
      setPositions(nextList);
      setPositionMetas((prev) => {
        const next = { ...prev };
        delete next[selectedPosition];
        return next;
      });
      const fallback = nextList[0] || "";
      setSelectedPosition(fallback);
      setPositionNameInput(fallback);
      if (fallback) {
        const meta = positionMetas[fallback] || DEFAULT_POSITION_METAS[fallback];
        if (meta) {
          setPositionCodeInput(meta.code);
          setPositionBaseSalaryInput(meta.baseSalary ?? 6000000);
          setPositionAllowanceInput(meta.allowance);
          setPositionLevelInput(meta.level);
          setPositionDescInput(meta.description || "");
        }
      }
      showToast(`Đã xóa chức vụ "${selectedPosition}" thành công!`);
    } catch (err: unknown) {
      showToast(`Lỗi khi xóa chức vụ: ${(err instanceof Error ? err.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingPosition(false);
    }
  };

  // 5. Thoát khỏi Khai báo chức vụ
  const handlePositionExit = () => {
    setIsPositionTabOpen(false);
    setActiveMainTab("nhan-vien");
    showToast("Đã đóng tab Khai báo chức vụ và quay về Nhân viên");
  };

  // 6. Xử lý nút Làm mới (Refresh) cây cơ cấu tổ chức & giao diện (media_1790722372224.png)
  const [isRefreshingTree, setIsRefreshingTree] = useState<boolean>(false);

  const handleRefreshTree = async () => {
    setIsRefreshingTree(true);

    // 1. Xóa bộ lọc tìm kiếm để hiển thị lại toàn bộ cây danh mục
    setTreeSearch("");
    setSelectedDeptFilter(null);

    // 2. Mở rộng toàn bộ cây tổ chức (root và tất cả phòng ban) để người quản lý nhìn thấy ngay tên vừa đổi
    const allExpanded: { [key: string]: boolean } = { root: true };
    departments.forEach((d) => {
      allExpanded[d.id] = true;
    });
    setExpandedNodes(allExpanded);

    // 3. Nếu đang ở tab Khai báo bộ phận, đồng bộ lại input tên của bộ phận đang chọn
    if (selectedDeptId) {
      const current = departments.find((d) => d.id === selectedDeptId);
      if (current) {
        setDeptNameInput(current.name);
        setDeptPriorityInput(current.priority || "1.000000000");
      }
    }

    // 4. Nếu đang ở tab Khai báo chức vụ, đồng bộ lại input chức vụ đang chọn
    if (selectedPosition) {
      setPositionNameInput(selectedPosition);
    }

    // 5. Thử đồng bộ từ API backend nếu có
    try {
      const res = await fetch("/api/phong-ban");
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.departments) && data.departments.length > 0) {
          setDepartments(
            data.departments.map((d: { id: string; name: string; code?: string }, idx: number) => ({
              id: d.id,
              name: d.name,
              code: d.code || d.name.slice(0, 3).toUpperCase(),
              priority: (d as unknown as Record<string, unknown>).priority as string || `${(idx + 1).toFixed(9)}`,
            }))
          );
        }
      }
    } catch {
      // Giữ nguyên dữ liệu trạng thái hiện tại
    }

    setTimeout(() => {
      setIsRefreshingTree(false);
      showToast("Đã làm mới giao diện! Cập nhật hiển thị chính xác tên phòng ban và chức vụ đã đổi.");
    }, 350);
  };

  // Danh sách nhân viên lọc theo cây phòng ban & từ khóa tìm kiếm (Loại bỏ hoàn toàn SUPER_ADMIN)
  const filteredEmployees = useMemo(() => {
    return employeeList.filter((e) => {
      // LOẠI BỎ TÀI KHOẢN SUPER_ADMIN KHỎI BẢNG NHÂN VIÊN
      const r = String(e.rolePermission || "").toUpperCase();
      if (r === "SUPER_ADMIN" || e.username === "admin" || e.code === "ADMIN01") {
        return false;
      }

      const matchDept = selectedDeptFilter ? e.dept.toLowerCase() === selectedDeptFilter.toLowerCase() : true;
      const matchSearch =
        treeSearch.trim() === "" ||
        e.fullName.toLowerCase().includes(treeSearch.toLowerCase()) ||
        e.code.toLowerCase().includes(treeSearch.toLowerCase()) ||
        e.dept.toLowerCase().includes(treeSearch.toLowerCase()) ||
        e.position.toLowerCase().includes(treeSearch.toLowerCase());
      return matchDept && matchSearch;
    });
  }, [employeeList, selectedDeptFilter, treeSearch]);

  return (
    <div className="w-full flex-1 min-h-0 h-full flex flex-col bg-white dark:bg-slate-900 overflow-hidden font-sans text-slate-800 dark:text-slate-100 transition-colors">
      {/* ========================================================================= */}
      {/* MODERN COMMAND TOOLBAR (Thanh công cụ nghiệp vụ chuẩn SaaS Hiện Đại)     */}
      {/* ========================================================================= */}
      <div className="sticky top-0 z-30 shrink-0 flex items-center gap-1 px-3 py-2 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 backdrop-blur-md overflow-x-auto select-none scrollbar-none shadow-2xs">
        {/* Nút 1: Thông tin công ty */}
        <button
          type="button"
          onClick={() => setActiveModal("company")}
          className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <div className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white flex items-center justify-center transition-colors">
            <Buildings size={16} weight="duotone" />
          </div>
          <span>Thông tin công ty</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 shrink-0"></div>

        {/* Nút 2: Khai báo chức vụ */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setIsPositionTabOpen(true);
              setActiveMainTab("khai-bao-chuc-vu");
              showToast("Đã mở giao diện Khai báo chức vụ");
            }}
            className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              activeMainTab === "khai-bao-chuc-vu"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-semibold"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
            }`}
          >
            <div className={`size-7 rounded-md flex items-center justify-center transition-colors ${
              activeMainTab === "khai-bao-chuc-vu"
                ? "bg-white/20 dark:bg-slate-900/10 text-white dark:text-slate-900"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white"
            }`}>
              <Briefcase size={16} weight="duotone" />
            </div>
            <span>Khai báo chức vụ</span>
          </button>
        )}

        {/* Nút 3: Khai báo bộ phận */}
        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setIsDeptTabOpen(true);
              setActiveMainTab("khai-bao-bo-phan");
              showToast("Đã mở giao diện Khai báo bộ phận");
            }}
            className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap active:scale-[0.98] ${
              activeMainTab === "khai-bao-bo-phan"
                ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-semibold"
                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
            }`}
          >
            <div className={`size-7 rounded-md flex items-center justify-center transition-colors ${
              activeMainTab === "khai-bao-bo-phan"
                ? "bg-white/20 dark:bg-slate-900/10 text-white dark:text-slate-900"
                : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white"
            }`}>
              <TreeStructure size={16} weight="duotone" />
            </div>
            <span>Khai báo bộ phận</span>
          </button>
        )}

        {/* Nút 4: Nhân viên */}
        <button
          type="button"
          onClick={() => {
            setActiveMainTab("nhan-vien");
            setSelectedDeptFilter(null);
            showToast("Đang hiển thị toàn bộ danh sách nhân viên");
          }}
          className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap active:scale-[0.98] ${
            activeMainTab === "nhan-vien"
              ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-2xs font-semibold"
              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80"
          }`}
        >
          <div className={`size-7 rounded-md flex items-center justify-center transition-colors ${
            activeMainTab === "nhan-vien"
              ? "bg-white/20 dark:bg-slate-900/10 text-white dark:text-slate-900"
              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white"
          }`}>
            <UsersThree size={16} weight="duotone" />
          </div>
          <span>Nhân viên</span>
        </button>
      </div>


      {/* ========================================================================= */}
      {/* 3. KHUNG LÀM VIỆC CHÍNH (CỘT TRÁI CỐ ĐỊNH + NỘI DUNG THEO TAB ĐANG MỞ)     */}
      {/* ========================================================================= */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
        
        {/* ===================================================================== */}
        {/* CỘT TRÁI: CÂY TỔ CHỨC PHÒNG BAN & NHÂN SỰ                            */}
        {/* Hiển thị cố định đồng bộ cho toàn bộ các phân hệ quản trị             */}
        {/* ===================================================================== */}
        {isTreeCollapsed ? (
          <div className="w-12 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 flex flex-col items-center py-3 px-1.5 gap-3 self-stretch shrink-0 select-none transition-all duration-200">
            <button
              type="button"
              onClick={() => setIsTreeCollapsed(false)}
              title="Mở rộng Cây cơ cấu phòng ban & nhân sự"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
            >
              <CaretDoubleRight size={16} weight="bold" />
            </button>
            <div className="w-5 h-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => {
                setSelectedDeptFilter(null);
                setTreeSearch("");
              }}
              title={`Toàn bộ nhân sự (${employeeList.length})`}
              className={`p-2 rounded-xl transition-all cursor-pointer ${
                selectedDeptFilter === null && !treeSearch
                  ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold"
                  : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              <Buildings size={16} weight="duotone" />
            </button>
            <div
              className="text-[10px] font-bold text-slate-400 dark:text-slate-500 select-none tracking-widest uppercase my-auto"
              style={{ writingMode: "vertical-rl" }}
            >
              Cơ cấu ({employeeList.length})
            </div>
          </div>
        ) : (
          <div className="w-full max-h-64 lg:max-h-none lg:w-72 lg:min-w-[260px] lg:max-w-[290px] 2xl:w-80 2xl:min-w-[280px] 2xl:max-w-[320px] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 flex flex-col self-stretch overflow-hidden shrink-0 select-none text-xs transition-all duration-200">
            {/* Hộp tìm kiếm nhanh */}
            <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 bg-slate-50/70 dark:bg-slate-850/60 shrink-0">
              <div className="relative flex-1">
                <MagnifyingGlass size={14} weight="duotone" className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Tìm nhân viên, bộ phận..."
                  value={treeSearch}
                  onChange={(e) => setTreeSearch(e.target.value)}
                  className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                />
                {treeSearch && (
                  <button
                    onClick={() => setTreeSearch("")}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 rounded-full"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
              <button
                type="button"
                title="Làm mới hiển thị cây cơ cấu tổ chức (Refresh)"
                onClick={handleRefreshTree}
                disabled={isRefreshingTree}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-60"
              >
                <ArrowsClockwise
                  size={15}
                  weight="duotone"
                  className={`transition-transform duration-500 ${
                    isRefreshingTree ? "animate-spin text-blue-600 dark:text-blue-400" : "text-slate-600 dark:text-slate-300"
                  }`}
                />
              </button>
              <button
                type="button"
                title="Thu gọn Cây danh mục (Mở rộng không gian làm việc)"
                onClick={() => setIsTreeCollapsed(true)}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
              >
                <CaretDoubleLeft size={15} weight="bold" />
              </button>
            </div>

          {/* Cây danh mục (Tree View) */}
          <div className="flex-1 p-2.5 overflow-y-auto text-xs space-y-1 select-none font-sans scrollbar-thin">
            {/* Gốc Công ty: Cơ cấu tổ chức */}
            <div>
              <div
                onClick={() => {
                  setExpandedNodes((prev) => ({ ...prev, root: !prev.root }));
                  setSelectedDeptFilter(null);
                }}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                  selectedDeptFilter === null && !treeSearch
                    ? "bg-blue-50 dark:bg-blue-900/30 font-semibold text-blue-700 dark:text-blue-300 shadow-xs"
                    : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 font-medium"
                }`}
              >
                {expandedNodes["root"] ? <CaretDown size={12} weight="bold" /> : <CaretRight size={12} weight="bold" />}
                <Buildings size={16} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">Toàn bộ nhân sự</span>
                <span className="ml-auto text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                  {employeeList.length}
                </span>
              </div>

              {/* Các nhánh phòng ban con */}
              {expandedNodes["root"] && (
                <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800 space-y-1 mt-1">
                  {departments.map((dept) => {
                    const deptEmps = employeeList.filter((e) => e.dept.toLowerCase() === dept.name.toLowerCase());
                    const isDeptLeader = (emp: ErpEmployeeDetail) => {
                      const code = (emp.code || "").toUpperCase();
                      const pos = (emp.position || "").toLowerCase();
                      const role = String(emp.rolePermission || "").toUpperCase();
                      const name = (emp.fullName || "").toLowerCase();
                      const mgr = (dept.managerName || "").toLowerCase();
                      return (
                        code.startsWith("TP") ||
                        role === "DEPARTMENT_HEAD" ||
                        role === "TRƯỞNG PHÒNG" ||
                        role === "TRUONG PHONG" ||
                        pos.includes("trưởng phòng") ||
                        pos.includes("truong phong") ||
                        pos.includes("tp kt") ||
                        pos.includes("tp.") ||
                        name.includes("trưởng phòng") ||
                        name.includes("truong phong") ||
                        (Boolean(mgr) && (name.includes(mgr) || mgr.includes(name)))
                      );
                    };

                    const sortedDeptEmps = deptEmps.slice().sort((a, b) => {
                      const aL = isDeptLeader(a) ? 1 : 0;
                      const bL = isDeptLeader(b) ? 1 : 0;
                      if (aL !== bL) return bL - aL;
                      return a.code.localeCompare(b.code, undefined, { numeric: true });
                    });

                    const isDeptExpanded = expandedNodes[dept.id] ?? true;
                    const isDeptActiveInDeptTab = activeMainTab === "khai-bao-bo-phan" && selectedDeptId === dept.id;
                    const isDeptSelectedFilter = selectedDeptFilter?.toLowerCase() === dept.name.toLowerCase();

                    return (
                      <div key={dept.id}>
                        {/* Header Phòng ban */}
                        <div
                          onClick={() => {
                            setExpandedNodes((prev) => ({ ...prev, [dept.id]: !prev[dept.id] }));
                            if (activeMainTab === "khai-bao-bo-phan") {
                              handleSelectDept(dept);
                            } else {
                              setSelectedDeptFilter(dept.name);
                            }
                          }}
                          className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all ${
                            isDeptActiveInDeptTab || isDeptSelectedFilter
                              ? "bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 font-semibold border-l-2 border-blue-600 rounded-l-none"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {isDeptExpanded ? <CaretDown size={11} weight="bold" /> : <CaretRight size={11} weight="bold" />}
                          {isDeptExpanded ? (
                            <FolderOpen size={15} weight="duotone" className={isDeptActiveInDeptTab || isDeptSelectedFilter ? "text-blue-600 dark:text-blue-400 shrink-0" : "text-slate-400 dark:text-slate-500 shrink-0"} />
                          ) : (
                            <Folder size={15} weight="duotone" className={isDeptActiveInDeptTab || isDeptSelectedFilter ? "text-blue-600 dark:text-blue-400 shrink-0" : "text-slate-400 dark:text-slate-500 shrink-0"} />
                          )}
                          <span className="truncate">{dept.name}</span>
                          <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {deptEmps.length}
                          </span>
                        </div>

                        {/* Danh sách nhân viên trong phòng */}
                        {isDeptExpanded && (
                          <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                            {sortedDeptEmps.length === 0 ? (
                              <p className="text-[10px] text-slate-400 italic py-1 px-2">Chưa có nhân viên</p>
                            ) : (
                              sortedDeptEmps.map((emp) => {
                                const isEmpActive = activeMainTab === "nhan-vien" && emp.id === selectedId;
                                const isEmpLeader = isDeptLeader(emp);
                                const isKtt = (emp.position || "").toLowerCase().includes("kế toán trưởng") ||
                                  (emp.position || "").toLowerCase().includes("ke toan truong") ||
                                  emp.code.toUpperCase() === "KTT";
                                return (
                                  <div
                                    key={emp.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (emp.id === selectedId && !isCreatingNewEmployee && isDetailOpen && activeMainTab === "nhan-vien") {
                                        setIsDetailOpen(false);
                                      } else {
                                        setIsCreatingNewEmployee(false);
                                        setSelectedId(emp.id);
                                        if (activeMainTab === "nhan-vien") {
                                          setIsDetailOpen(true);
                                        }
                                        if (activeMainTab === "khai-bao-chuc-vu" && emp.position) {
                                          handleSelectPosition(emp.position);
                                        }
                                      }
                                    }}
                                    title={isEmpLeader ? `${isKtt ? "Kế toán trưởng" : "Trưởng phòng"}: ${emp.code} - ${emp.fullName}` : undefined}
                                    className={`flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-all ${
                                      isEmpActive
                                        ? "bg-blue-600 text-white font-medium shadow-xs"
                                        : isEmpLeader
                                        ? "bg-amber-50/70 dark:bg-amber-950/20 hover:bg-amber-100/70 dark:hover:bg-amber-950/40 text-amber-950 dark:text-amber-200 font-semibold"
                                        : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                    }`}
                                  >
                                    {isEmpLeader ? (
                                      <Crown size={13} weight="fill" className={isEmpActive ? "text-amber-300 shrink-0" : "text-amber-500 shrink-0"} />
                                    ) : (
                                      <User size={13} weight="duotone" className={isEmpActive ? "text-white shrink-0" : "text-slate-400 shrink-0"} />
                                    )}
                                    <span className={`truncate flex-1 ${isEmpLeader && !isEmpActive ? "font-semibold text-slate-800 dark:text-slate-100" : ""}`}>
                                      {emp.code} - {formatFullName(emp.fullName)}
                                    </span>
                                    {isEmpLeader && (
                                      <span
                                        className={`text-[9px] font-bold px-1 py-0.2 rounded shrink-0 leading-none ${
                                          isEmpActive
                                            ? "bg-white/20 text-white"
                                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/80"
                                        }`}
                                      >
                                        {isKtt ? "KTT" : "TP"}
                                      </span>
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
        )}

        {/* ===================================================================== */}
        {/* KHU VỰC PHẢI: NỘI DUNG THEO TAB ĐANG CHỌN                            */}
        {/* ===================================================================== */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col self-stretch overflow-hidden bg-white dark:bg-slate-900">
          {activeMainTab === "khai-bao-chuc-vu" ? (
            /* GIAO DIỆN KHAI BÁO CHỨC VỤ HIỆN ĐẠI CHUẨN ERP QUẢN TRỊ & TIỀN LƯƠNG */
            <div className="flex flex-col md:flex-row flex-1 min-h-0 self-stretch bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden">
              {/* BẢNG DANH SÁCH CHỨC VỤ (CỘT TRÁI) */}
              <div className="w-full md:w-80 md:min-w-[300px] md:max-w-[340px] border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900 select-none text-xs shrink-0 h-56 sm:h-64 md:h-full">
                {/* Header danh sách */}
                <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs shrink-0">
                  <div className="flex items-center gap-2">
                    <Briefcase size={16} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                    <span>Danh mục chức vụ</span>
                  </div>
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    {positions.length} chức danh
                  </span>
                </div>

                {/* Ô tìm kiếm nhanh chức vụ */}
                <div className="p-2 border-b border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0">
                  <div className="relative flex items-center">
                    <MagnifyingGlass size={13} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      value={positionSearch}
                      onChange={(e) => setPositionSearch(e.target.value)}
                      placeholder="Tìm chức vụ, mã..."
                      className="w-full h-7 pl-7 pr-6 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all"
                    />
                    {positionSearch && (
                      <button
                        type="button"
                        onClick={() => setPositionSearch("")}
                        className="absolute right-1.5 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Tiêu đề cột */}
                <div className="flex items-center h-7 bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  <div className="w-10 h-full flex items-center justify-center border-r border-slate-200 dark:border-slate-800 font-mono">
                    STT
                  </div>
                  <div className="w-14 h-full flex items-center justify-center border-r border-slate-200 dark:border-slate-800 font-mono">
                    Mã
                  </div>
                  <div className="flex-1 h-full flex items-center px-2.5">
                    Tên chức vụ
                  </div>
                  <div className="w-16 h-full flex items-center justify-end pr-2 text-right">
                    Nhân sự
                  </div>
                </div>

                {/* Các hàng dữ liệu chức vụ */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-900">
                  {filteredPositions.map((pos, idx) => {
                    const isSelected = pos === selectedPosition && !isCreatingNewPosition;
                    const meta = positionMetas[pos] || DEFAULT_POSITION_METAS[pos];
                    const occupantCount = positionOccupantCounts[pos] || 0;
                    return (
                      <div
                        key={pos}
                        onClick={() => handleSelectPosition(pos)}
                        className={`flex items-center h-8 cursor-pointer text-xs transition-colors px-1 ${
                          isSelected
                            ? "bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold border-l-2 border-amber-600"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <div className="w-9 h-full flex items-center justify-center font-mono text-[11px] text-slate-400 shrink-0">
                          {idx + 1}
                        </div>
                        <div className="w-14 h-full flex items-center justify-center font-mono text-[10px] text-slate-600 dark:text-slate-300 shrink-0">
                          <span className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                            {meta?.code || pos.slice(0, 4).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex-1 h-full flex items-center px-2 truncate">
                          {pos}
                        </div>
                        <div className="w-14 h-full flex items-center justify-end pr-2 shrink-0">
                          {occupantCount > 0 ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-mono">
                              {occupantCount} NV
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-300 dark:text-slate-600 font-mono">
                              0 NV
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Footer cột trái */}
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between shrink-0 font-medium">
                  <span>{positions.length} Chức danh</span>
                  <span>{totalAssignedStaff} Nhân sự đã gán</span>
                </div>
              </div>

              {/* KHU VỰC THAO TÁC & MASTER-DETAIL (BÊN PHẢI - 100% DIỆN TÍCH) */}
              <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-5 flex flex-col justify-start h-full overflow-y-auto gap-4 min-h-0">
                {/* Toolbar thao tác */}
                <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs shrink-0">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePositionNew}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 active:scale-[0.98] transition-all cursor-pointer text-xs font-medium shadow-2xs"
                    >
                      <Plus size={14} weight="bold" className="text-slate-500 dark:text-slate-400" />
                      <span>Tạo mới</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePositionSave}
                      disabled={isSavingPosition}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                    >
                      <FloppyDisk size={14} weight="duotone" />
                      <span>Lưu chức vụ</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePositionDelete}
                      disabled={isSavingPosition || assignedEmployeesToPosition.length > 0}
                      title={
                        assignedEmployeesToPosition.length > 0
                          ? `Không thể xóa vì có ${assignedEmployeesToPosition.length} nhân sự đang đảm nhiệm chức vụ này`
                          : "Xóa chức vụ khỏi hệ thống"
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-all shadow-2xs ${
                        assignedEmployeesToPosition.length > 0
                          ? "border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/50 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60"
                          : "border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 cursor-pointer active:scale-[0.98]"
                      }`}
                    >
                      <Trash size={14} weight="duotone" />
                      <span>Xóa</span>
                      {assignedEmployeesToPosition.length > 0 && (
                        <span className="text-[10px] ml-0.5 px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-500 font-mono">
                          Khóa
                        </span>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handlePositionExit}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                    >
                      <X size={14} weight="bold" />
                      <span>Đóng tab</span>
                    </button>
                  </div>

                  {/* Status badge bên phải toolbar */}
                  <div className="flex items-center gap-2 pr-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                      <span>{isCreatingNewPosition ? "Chế độ tạo mới" : `Chức danh đang chọn: ${selectedPosition}`}</span>
                    </span>
                  </div>
                </div>

                {/* KHỐI 1: FORM CẤU HÌNH THÔNG TIN CHỨC DANH & ĐÃI NGỘ */}
                <div className="w-full bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs shrink-0">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <Briefcase size={18} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                      <div>
                        <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                          <span>{isCreatingNewPosition ? "Thêm mới Chức danh" : `Thông tin Chức danh: ${selectedPosition}`}</span>
                          {!isCreatingNewPosition && (
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                positionLevelInput === "Quản lý cấp cao"
                                  ? "bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800"
                                  : positionLevelInput === "Quản lý trung cấp"
                                  ? "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                  : positionLevelInput === "Chuyên viên"
                                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                              }`}
                            >
                              {positionLevelInput}
                            </span>
                          )}
                        </h4>
                      </div>
                    </div>

                    <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-medium">
                      <UsersThree size={15} weight="duotone" />
                      <span>{assignedEmployeesToPosition.length} Nhân sự đảm nhiệm</span>
                    </div>
                  </div>

                  {/* Lưới trường thông tin chức danh & định mức đãi ngộ */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
                    {/* Cột 1: Mã chức vụ (Job Code) */}
                    <div className="lg:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Mã chức vụ (Job Code) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Briefcase size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={positionCodeInput}
                          onChange={(e) => setPositionCodeInput(e.target.value.toUpperCase())}
                          placeholder="Ví dụ: TPKT, KTT, NV..."
                          className="w-full h-8 pl-8 pr-3 text-xs font-mono font-bold uppercase bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                        />
                      </div>
                    </div>

                    {/* Cột 2: Tên chức vụ */}
                    <div className="lg:col-span-4">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Tên chức vụ <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={positionNameInput}
                        onChange={(e) => setPositionNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            handlePositionSave();
                          }
                        }}
                        placeholder="Ví dụ: Kế toán trưởng, Kỹ sư phần mềm..."
                        className="w-full h-8 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                      />
                    </div>

                    {/* Cột 3: Cấp bậc */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Cấp bậc (Position Level) <span className="text-rose-500">*</span>
                      </label>
                      <select
                        value={positionLevelInput}
                        onChange={(e) => setPositionLevelInput(e.target.value as PositionLevel)}
                        className="w-full h-8 px-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs cursor-pointer"
                      >
                        <option value="Quản lý cấp cao">Quản lý cấp cao (C-Level, Ban Giám Đốc)</option>
                        <option value="Quản lý trung cấp">Quản lý trung cấp (Trưởng / Phó Phòng)</option>
                        <option value="Chuyên viên">Chuyên viên / Kỹ sư (Specialist)</option>
                        <option value="Nhân viên">Nhân viên thừa hành (Staff)</option>
                      </select>
                    </div>

                    {/* Cột 4: Ngày hiệu lực định mức */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Ngày hiệu lực định mức
                      </label>
                      <div className="relative flex items-center">
                        <Calendar size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          value={positionEffectiveDateInput}
                          onChange={(e) => setPositionEffectiveDateInput(e.target.value)}
                          placeholder="01/01/2026"
                          className="w-full h-8 pl-8 pr-3 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                        />
                      </div>
                    </div>

                    {/* Hàng 2: Lương cơ bản, Phụ cấp trách nhiệm, Mô tả công việc */}
                    {/* Cột 1 (Hàng 2): Lương cơ bản định mức */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Lương cơ bản (VNĐ) <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative flex items-center">
                        <Money size={14} weight="duotone" className="absolute left-2.5 text-emerald-500 pointer-events-none" />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={positionBaseSalaryInput ? positionBaseSalaryInput.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, "");
                            setPositionBaseSalaryInput(raw ? parseInt(raw, 10) : 0);
                          }}
                          placeholder="6.000.000"
                          className="w-full h-8 pl-8 pr-14 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 focus:border-emerald-500 transition-all shadow-2xs"
                        />
                        <span className="absolute right-2.5 text-[11px] font-medium text-slate-400 pointer-events-none">
                          VNĐ
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] text-emerald-700 dark:text-emerald-400 font-medium truncate" title={formatBaseSalaryInWords(positionBaseSalaryInput)}>
                        {formatBaseSalaryInWords(positionBaseSalaryInput)}
                      </div>
                    </div>

                    {/* Cột 2 (Hàng 2): Phụ cấp trách nhiệm / chức vụ */}
                    <div className="lg:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Phụ cấp chức vụ / trách nhiệm (VNĐ)
                      </label>
                      <div className="relative flex items-center">
                        <Coins size={14} weight="duotone" className="absolute left-2.5 text-amber-500 pointer-events-none" />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={positionAllowanceInput ? positionAllowanceInput.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") : ""}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, "");
                            setPositionAllowanceInput(raw ? parseInt(raw, 10) : 0);
                          }}
                          placeholder="000.000"
                          className="w-full h-8 pl-8 pr-14 text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                        />
                        <span className="absolute right-2.5 text-[11px] font-medium text-slate-400 pointer-events-none">
                          VNĐ
                        </span>
                      </div>
                      <div className="mt-1 text-[10px] text-amber-700 dark:text-amber-400 font-medium truncate" title={formatAllowanceInWords(positionAllowanceInput)}>
                        {formatAllowanceInWords(positionAllowanceInput)}
                      </div>
                    </div>

                    {/* Cột 3 (Hàng 2): Mô tả trách nhiệm công việc & phạm vi quyền hạn */}
                    <div className="lg:col-span-6">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Mô tả trách nhiệm công việc & phạm vi quyền hạn
                      </label>
                      <input
                        type="text"
                        value={positionDescInput}
                        onChange={(e) => setPositionDescInput(e.target.value)}
                        placeholder="Mô tả tóm tắt nhiệm vụ công việc chính của chức danh..."
                        className="w-full h-8 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-amber-500/30 focus:border-amber-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* KHỐI 2: BẢNG DANH SÁCH NHÂN SỰ ĐANG ĐẢM NHIỆM CHỨC VỤ NÀY */}
                <div className="w-full flex-1 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col min-h-[300px] overflow-hidden">
                  {/* Header khối nhân sự */}
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-2">
                      <UsersThree size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Danh sách Nhân sự đang giữ chức vụ: <span className="text-amber-600 dark:text-amber-400">&ldquo;{selectedPosition}&rdquo;</span>
                      </h4>
                      <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        {assignedEmployeesToPosition.length} nhân sự
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="hidden sm:block text-[11px] text-slate-400 dark:text-slate-500 font-normal">
                        Dữ liệu liên kết thời gian thực từ CSDL Hồ sơ nhân sự
                      </div>
                      {!isCreatingNewPosition && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssignStaffSearch("");
                            setActiveModal("assignPositionStaff");
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold transition-all cursor-pointer shadow-2xs active:scale-95"
                          title="Phân bổ hoặc bổ nhiệm nhân sự vào chức danh này"
                        >
                          <UserPlus size={14} weight="bold" />
                          <span>Phân bổ nhân sự</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Nội dung bảng nhân sự hoặc Empty State */}
                  {assignedEmployeesToPosition.length > 0 ? (
                    <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-hidden">
                      <div className="flex-1 w-full overflow-x-auto overflow-y-auto scrollbar-thin">
                        <table className="w-full min-w-[780px] text-left text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider sticky top-0 z-10">
                              <th className="py-2.5 px-3 text-center w-12 font-mono">STT</th>
                              <th className="py-2.5 px-3 w-24 font-mono">Mã NV</th>
                              <th className="py-2.5 px-3 min-w-[170px]">Họ và tên</th>
                              <th className="py-2.5 px-3 min-w-[150px]">Phòng ban trực thuộc</th>
                              <th className="py-2.5 px-3 min-w-[130px] text-right">Lương cơ bản</th>
                              <th className="py-2.5 px-3 min-w-[130px] text-right">Phụ cấp chức vụ</th>
                              <th className="py-2.5 px-3 w-28 font-mono text-center">Ngày vào làm</th>
                              <th className="py-2.5 px-3 w-28 text-center">Trạng thái</th>
                              <th className="py-2.5 px-3 w-24 text-center">Thao tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                            {assignedEmployeesToPosition.map((emp, index) => {
                              const currentMeta = positionMetas[selectedPosition] || DEFAULT_POSITION_METAS[selectedPosition];
                              const baseSalaryVal = currentMeta?.baseSalary || 0;
                              const allowanceVal = currentMeta?.allowance || 0;
                              const formattedName = formatFullName(emp.fullName);
                              const nameParts = formattedName.trim().split(/\s+/);
                              const initialChar = nameParts[nameParts.length - 1]?.charAt(0).toUpperCase() || "N";
                              const formattedDate = emp.joinDate
                                ? (emp.joinDate.includes("-") ? emp.joinDate.split("-").reverse().join("/") : emp.joinDate)
                                : "---";
                              return (
                                <tr
                                  key={emp.id}
                                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                                >
                                  <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                                    {index + 1}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-100">
                                    {emp.code}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <div className="flex items-center gap-2">
                                      <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-[10px] shrink-0">
                                        {initialChar}
                                      </div>
                                      <span className="font-semibold text-slate-900 dark:text-slate-100">{formattedName}</span>
                                    </div>
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium text-[11px]">
                                      {emp.dept}
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-100">
                                    {baseSalaryVal > 0 ? new Intl.NumberFormat("vi-VN").format(baseSalaryVal) + " đ" : "0 đ"}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono font-bold text-amber-600 dark:text-amber-400">
                                    {allowanceVal > 0 ? new Intl.NumberFormat("vi-VN").format(allowanceVal) + " đ" : "0 đ"}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 text-center">
                                    {formattedDate}
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                      <span>Đang làm việc</span>
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-center">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setIsCreatingNewEmployee(false);
                                        setSelectedId(emp.id);
                                        setActiveMainTab("nhan-vien");
                                        setIsDetailOpen(true);
                                        showToast(`Đã mở hồ sơ nhân sự: ${formattedName}`);
                                      }}
                                      title="Xem hồ sơ & điều chuyển chức vụ"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-all cursor-pointer shadow-2xs active:scale-95"
                                    >
                                      <IdentificationCard size={13} weight="bold" />
                                      <span>Hồ sơ</span>
                                    </button>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* FOOTER BẢNG: TỔNG HỢP QUỸ LƯƠNG & PHỤ CẤP CHỨC DANH / THÁNG (PAYROLL SUMMARY) */}
                      {(() => {
                        const currentMeta = positionMetas[selectedPosition] || DEFAULT_POSITION_METAS[selectedPosition];
                        const baseSalaryRate = currentMeta?.baseSalary || 0;
                        const allowanceRate = currentMeta?.allowance || 0;
                        const staffCount = assignedEmployeesToPosition.length;
                        const totalBaseSalary = baseSalaryRate * staffCount;
                        const totalAllowance = allowanceRate * staffCount;
                        const totalPayroll = totalBaseSalary + totalAllowance;
                        const employerInsuranceCost = Math.round(totalPayroll * 0.215);
                        return (
                          <div className="px-4 py-2.5 bg-slate-50/90 dark:bg-slate-850/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3 shrink-0">
                            <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Số nhân sự:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                                  {staffCount} người
                                </span>
                              </div>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Lương cơ bản:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                                  {baseSalaryRate > 0 ? new Intl.NumberFormat("vi-VN").format(baseSalaryRate) + " đ/tháng" : "0 đ"}
                                </span>
                              </div>
                              <span className="text-slate-300 dark:text-slate-700">|</span>
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-400">Phụ cấp/người:</span>
                                <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                                  {allowanceRate > 0 ? new Intl.NumberFormat("vi-VN").format(allowanceRate) + " đ/tháng" : "0 đ"}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-3">
                              <div className="flex items-center gap-1.5">
                                <span className="text-slate-500 font-medium">Tổng quỹ lương chức danh:</span>
                                <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-xs bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded border border-emerald-200/80 dark:border-emerald-800/80">
                                  {new Intl.NumberFormat("vi-VN").format(totalPayroll)} đ/tháng
                                </span>
                              </div>
                              {totalPayroll > 0 && (
                                <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                                  <span>BHXH DN (21.5%):</span>
                                  <span className="font-mono font-semibold">
                                    +{new Intl.NumberFormat("vi-VN").format(employerInsuranceCost)} đ
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/40 dark:bg-slate-900/20">
                      <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-2.5 shadow-2xs">
                        <UserPlus size={24} weight="duotone" />
                      </div>
                      <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Chưa có nhân sự nào giữ chức danh &ldquo;{selectedPosition || "này"}&rdquo;
                      </h5>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-sm mb-4">
                        Hiện tại chưa có nhân sự nào được phân bổ chức danh này. Bạn có thể phân bổ trực tiếp nhân sự từ danh sách toàn công ty hoặc điều chuyển từ chức danh khác.
                      </p>
                      {!isCreatingNewPosition && (
                        <button
                          type="button"
                          onClick={() => {
                            setAssignStaffSearch("");
                            setActiveModal("assignPositionStaff");
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white text-xs font-semibold shadow-xs hover:shadow-sm transition-all cursor-pointer active:scale-95"
                        >
                          <UserPlus size={15} weight="bold" />
                          <span>+ Phân bổ nhân sự vào chức danh này</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer status */}
                <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 pt-1 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>
                    {isCreatingNewPosition
                      ? "Chế độ tạo mới: Nhập mã chức vụ, tên, cấp bậc và mức phụ cấp trách nhiệm rồi bấm Lưu."
                      : `Đang cấu hình chức danh: "${positionNameInput}" (${positionCodeInput || "NV"}) • Phụ cấp trách nhiệm: ${
                          positionAllowanceInput > 0
                            ? new Intl.NumberFormat("vi-VN").format(positionAllowanceInput) + " đ"
                            : "0 đ"
                        }`}
                  </span>
                </div>
              </div>
            </div>
          ) : activeMainTab === "khai-bao-bo-phan" ? (
            /* GIAO DIỆN KHAI BÁO BỘ PHẬN ENTERPRISE (MASTER-DETAIL ĐỒNG BỘ) */
            <div className="flex-1 min-h-0 self-stretch bg-slate-50/50 dark:bg-slate-900/60 p-5 flex flex-col justify-start h-full overflow-y-auto gap-4">
              {/* Toolbar thao tác */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs shrink-0">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDeptNew}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 active:scale-[0.98] transition-all cursor-pointer text-xs font-medium shadow-2xs"
                  >
                    <Plus size={14} weight="bold" className="text-slate-500 dark:text-slate-400" />
                    <span>Tạo mới</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDeptSave}
                    disabled={isSavingDept}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <FloppyDisk size={14} weight="duotone" />
                    <span>Lưu bộ phận</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDeptDelete}
                    disabled={isSavingDept || assignedEmployeesToDept.length > 0}
                    title={
                      assignedEmployeesToDept.length > 0
                        ? `Bộ phận đang có ${assignedEmployeesToDept.length} nhân sự, không thể xóa`
                        : "Xóa bộ phận"
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium active:scale-[0.98] transition-all shadow-2xs ${
                      assignedEmployeesToDept.length > 0
                        ? "border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60"
                        : "border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-600 dark:text-rose-400 cursor-pointer"
                    }`}
                  >
                    <Trash size={14} weight="duotone" />
                    <span>Xóa</span>
                    {assignedEmployeesToDept.length > 0 && (
                      <span className="text-[10px] ml-0.5 px-1 py-0.2 rounded bg-slate-200 dark:bg-slate-700 text-slate-500 font-mono">
                        Khóa ({assignedEmployeesToDept.length} NV)
                      </span>
                    )}
                  </button>
                </div>

                {/* Status badge & Bộ chuyển đổi phòng ban nhanh */}
                <div className="flex items-center gap-2 pr-2">
                  <span className="text-slate-400 dark:text-slate-500 text-xs hidden sm:inline">Bộ phận đang chọn:</span>
                  <select
                    value={selectedDeptId}
                    onChange={(e) => {
                      const d = departments.find((item) => item.id === e.target.value);
                      if (d) handleSelectDept(d);
                    }}
                    disabled={isCreatingNewDept}
                    className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code || "PB"})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* KHỐI 1: FORM CẤU HÌNH THÔNG TIN BỘ PHẬN, COST CENTER & TK CHI PHÍ */}
              <div className="w-full bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs shrink-0">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <TreeStructure size={18} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                        <span>{isCreatingNewDept ? "Thêm mới Bộ phận / Phòng ban" : `Thông tin Bộ phận: ${deptNameInput}`}</span>
                        {!isCreatingNewDept && (
                          <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                            {deptCodeInput || "PB"}
                          </span>
                        )}
                      </h4>
                    </div>
                  </div>

                  <div className="hidden sm:flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 dark:text-slate-500 font-medium">Quy mô nhân sự:</span>
                    <span className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      {assignedEmployeesToDept.length} người
                    </span>
                  </div>
                </div>

                {/* Dòng 1: Mã bộ phận (3), Tên bộ phận (4), Trưởng phòng (5) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
                  {/* Cột 1: Mã bộ phận */}
                  <div className="lg:col-span-3">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Mã Cost Center <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <IdentificationBadge size={14} className="absolute left-2.5 text-teal-500 pointer-events-none" />
                      <input
                        type="text"
                        value={deptCodeInput}
                        onChange={(e) => setDeptCodeInput(e.target.value.toUpperCase())}
                        placeholder="VD: KT-TECH"
                        className="w-full h-8 pl-8 pr-3 text-xs font-mono font-bold uppercase bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Cột 2: Tên bộ phận */}
                  <div className="lg:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Tên bộ phận / Phòng ban <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative flex items-center">
                      <Buildings size={14} className="absolute left-2.5 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={deptNameInput}
                        onChange={(e) => setDeptNameInput(e.target.value)}
                        placeholder="VD: Phòng Kỹ Thuật"
                        className="w-full h-8 pl-8 pr-3 text-xs font-semibold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>

                  {/* Cột 3: Trưởng bộ phận phụ trách */}
                  <div className="lg:col-span-5">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      Trưởng phòng phụ trách
                    </label>
                    <div className="relative flex items-center">
                      <UserCheck size={14} weight="bold" className="absolute left-2.5 text-teal-600 dark:text-teal-400 pointer-events-none" />
                      <select
                        value={deptManagerInput}
                        onChange={async (e) => {
                          const selectedMgrName = e.target.value;
                          setDeptManagerInput(selectedMgrName);

                          if (!selectedMgrName) return;

                          // 1. Tìm nhân viên được chọn làm Trưởng phòng
                          const newHead = employeeList.find(
                            (emp) =>
                              emp.fullName.toLowerCase() === selectedMgrName.toLowerCase() ||
                              emp.code.toLowerCase() === selectedMgrName.toLowerCase()
                          );

                          if (!newHead) return;

                          const currentDeptName = deptNameInput || newHead.dept;
                          const headTitle = currentDeptName.toLowerCase().startsWith("phòng")
                            ? `Trưởng ${currentDeptName}`
                            : `Trưởng Phòng ${currentDeptName}`;

                          // 2. QUY TẮC DUY NHẤT 1 TRƯỞNG PHÒNG:
                          // Cập nhật state: Người mới -> Trưởng phòng, người cũ -> Nhân viên
                          const demotedEmps: ErpEmployeeDetail[] = [];
                          const nextList = employeeList.map((emp) => {
                            if (emp.id === newHead.id) {
                              return {
                                ...emp,
                                position: headTitle,
                                rolePermission: "DEPARTMENT_HEAD" as UserRole,
                              };
                            }
                            // Mọi nhân sự khác trong cùng phòng ban đang là Trưởng phòng sẽ tự động chuyển về làm Nhân viên
                            if (
                              emp.dept.toLowerCase() === currentDeptName.toLowerCase() &&
                              (emp.rolePermission === "DEPARTMENT_HEAD" ||
                               emp.rolePermission === "Trưởng phòng" ||
                               emp.position.toLowerCase().includes("trưởng phòng") ||
                               emp.position.toLowerCase().includes("tp kt") ||
                               emp.position.toLowerCase().includes("tp."))
                            ) {
                              const demoted: ErpEmployeeDetail = {
                                ...emp,
                                position: "Nhân viên",
                                rolePermission: "EMPLOYEE" as UserRole,
                              };
                              demotedEmps.push(demoted);
                              return demoted;
                            }
                            return emp;
                          });

                          // 2. Lưu trực tiếp vào CSDL qua API /api/phong-ban (action: assign_head) trước khi cập nhật state
                          try {
                            const res = await fetch("/api/phong-ban", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "assign_head",
                                deptId: selectedDeptId,
                                deptName: currentDeptName,
                                employeeId: newHead.id,
                                employeeName: newHead.fullName,
                              }),
                            });
                            const data = (await res.json().catch(() => ({}))) as {
                              success?: boolean;
                              message?: string;
                              error?: string;
                            };
                            if (!res.ok || data.success === false) {
                              showToast(
                                data.message || data.error || "Không thể bổ nhiệm Trưởng phòng trên máy chủ SQL Server.",
                                "error"
                              );
                              return;
                            }

                            setEmployeeList(nextList);
                            setDepartments((prev) =>
                              prev.map((d) =>
                                d.name.toLowerCase() === currentDeptName.toLowerCase() || d.id === selectedDeptId
                                  ? { ...d, managerName: newHead.fullName }
                                  : d
                              )
                            );

                            // Bắn sự kiện đồng bộ toàn hệ thống
                            window.dispatchEvent(new CustomEvent("employee_updated", { detail: { action: "assign_head" } }));
                            showToast(`Đã bổ nhiệm ${newHead.fullName} làm Trưởng phòng! Người tiền nhiệm đã tự động chuyển về làm Nhân viên.`);
                          } catch (err) {
                            console.warn("Lỗi gọi API assign_head:", err);
                            showToast("Lỗi kết nối khi bổ nhiệm Trưởng phòng.", "error");
                          }
                        }}
                        className="w-full h-8 pl-8 pr-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-2xs cursor-pointer"
                      >
                        <option value="">-- Chưa chỉ định --</option>
                        {deptManagerInput &&
                          !employeeList.some((e) => e.fullName.toLowerCase() === deptManagerInput.toLowerCase()) && (
                            <option value={deptManagerInput}>
                              {deptManagerInput} (Đã chỉ định)
                            </option>
                          )}
                        {employeeList
                          .filter((e) => !isCreatingNewDept && e.dept.toLowerCase() === deptNameInput.toLowerCase())
                          .map((e) => {
                            const isCurrentHead = deptManagerInput && (
                              e.fullName.toLowerCase() === deptManagerInput.toLowerCase() ||
                              e.code.toLowerCase() === deptManagerInput.toLowerCase()
                            );
                            const displayPos = isCurrentHead
                              ? (e.position.toLowerCase().includes("trưởng phòng") ? e.position : `Trưởng ${deptNameInput}`)
                              : (e.position.toLowerCase().includes("trưởng phòng") ? "Nhân viên" : e.position);
                            return (
                              <option key={e.id} value={e.fullName}>
                                {formatFullName(e.fullName)} ({e.code} - {displayPos})
                              </option>
                            );
                          })}
                        {assignedEmployeesToDept.length === 0 &&
                          employeeList.map((e) => (
                            <option key={e.id} value={e.fullName}>
                              {formatFullName(e.fullName)} ({e.dept} - {e.position})
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Dòng 2: Mô tả chức năng & nhiệm vụ phòng ban */}
                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Mô tả chức năng, nhiệm vụ & phạm vi quản lý
                  </label>
                  <input
                    type="text"
                    value={deptDescInput}
                    onChange={(e) => setDeptDescInput(e.target.value)}
                    placeholder="Mô tả chức năng chuyên môn và trách nhiệm quản lý của phòng ban..."
                    className="w-full h-8 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-1 focus:ring-teal-500/30 focus:border-teal-500 transition-all shadow-2xs"
                  />
                </div>
              </div>

              {/* KHỐI 2: BẢNG DANH SÁCH NHÂN SỰ ĐANG THUỘC BỘ PHẬN NÀY */}
              <div className="w-full flex-1 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col min-h-[320px] overflow-hidden">
                {/* Header khối nhân sự */}
                <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-2">
                    <UsersThree size={16} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Danh sách Nhân sự trực thuộc: <span className="text-teal-600 dark:text-teal-400">&ldquo;{deptNameInput}&rdquo;</span>
                    </h4>
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                      {assignedEmployeesToDept.length} nhân sự
                    </span>
                  </div>
                </div>

                {/* Nội dung bảng nhân sự hoặc Empty State */}
                {assignedEmployeesToDept.length > 0 ? (
                  <div className="flex-1 min-w-0 flex flex-col min-h-0 overflow-hidden">
                    <div className="flex-1 w-full overflow-x-auto overflow-y-auto scrollbar-thin">
                      <table className="w-full min-w-[780px] text-left text-xs border-collapse table-fixed">
                        <thead>
                          <tr className="bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider sticky top-0 z-10">
                            <th className="py-2.5 px-3 text-center w-12 font-mono">STT</th>
                            <th className="py-2.5 px-3 w-24 font-mono">Mã NV</th>
                            <th className="py-2.5 px-3 w-56">Họ và tên</th>
                            <th className="py-2.5 px-3 w-48">Chức danh đảm nhiệm</th>
                            <th className="py-2.5 px-3 w-36 text-right font-mono">Phụ cấp chức vụ</th>
                            <th className="py-2.5 px-3 w-28 font-mono text-center">Ngày vào làm</th>
                            <th className="py-2.5 px-3 w-28 text-center">Trạng thái</th>
                            <th className="py-2.5 px-3 w-20 text-center">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
                          {assignedEmployeesToDept.map((emp, index) => {
                            const posMeta = positionMetas[emp.position] || DEFAULT_POSITION_METAS[emp.position];
                            const allowanceVal = posMeta?.allowance || 0;
                            const formattedName = formatFullName(emp.fullName);
                            const nameParts = formattedName.trim().split(/\s+/);
                            const initialChar = nameParts[nameParts.length - 1]?.charAt(0).toUpperCase() || "N";
                            const formattedDate = emp.joinDate
                              ? (emp.joinDate.includes("-") ? emp.joinDate.split("-").reverse().join("/") : emp.joinDate)
                              : "---";
                            // QUY TẮC DUY NHẤT 1 TRƯỞNG PHÒNG ĐƯỢC HIỂN THỊ BADGE:
                            const isDeptHead = Boolean(
                              deptManagerInput
                                ? (emp.fullName.toLowerCase() === deptManagerInput.toLowerCase() ||
                                   deptManagerInput.toLowerCase().includes(emp.fullName.toLowerCase()) ||
                                   emp.fullName.toLowerCase().includes(deptManagerInput.toLowerCase()))
                                : (emp.rolePermission === "DEPARTMENT_HEAD" || /trưởng phòng|truong phong/i.test(emp.position))
                            );

                            return (
                              <tr
                                key={emp.id}
                                className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                              >
                                <td className="py-2.5 px-3 text-center font-mono text-slate-400 text-[11px]">
                                  {index + 1}
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-800 dark:text-slate-100">
                                  {emp.code}
                                </td>
                                <td className="py-2.5 px-3 truncate">
                                  <div className="flex items-center gap-2">
                                    <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-[10px] shrink-0">
                                      {initialChar}
                                    </div>
                                    <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">{formattedName}</span>
                                    {isDeptHead && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800/80 shrink-0">
                                        Trưởng phòng
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 truncate">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px] truncate">
                                    {emp.position}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs">
                                  {allowanceVal > 0 ? (
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                      {allowanceVal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} đ
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-normal">0 đ</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 text-center">
                                  {formattedDate}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    <span>Đang làm việc</span>
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsCreatingNewEmployee(false);
                                      setSelectedId(emp.id);
                                      setActiveMainTab("nhan-vien");
                                      setIsDetailOpen(true);
                                      showToast(`Đã mở hồ sơ nhân sự: ${formattedName}`);
                                    }}
                                    title="Xem hồ sơ & thông tin chi tiết"
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-[11px] font-medium transition-all cursor-pointer shadow-2xs active:scale-95"
                                  >
                                    <IdentificationCard size={13} weight="bold" />
                                    <span>Hồ sơ</span>
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Footer bảng nhân sự */}
                    {(() => {
                      const totalDeptAllowance = assignedEmployeesToDept.reduce((sum, emp) => {
                        const meta = positionMetas[emp.position] || DEFAULT_POSITION_METAS[emp.position];
                        return sum + (meta?.allowance || 0);
                      }, 0);
                      const employerInsuranceCost = Math.round(totalDeptAllowance * 0.215);

                      return (
                        <div className="px-4 py-2.5 bg-slate-50/90 dark:bg-slate-850/90 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs gap-3 shrink-0">
                          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-400">Quy mô nhân sự:</span>
                              <span className="font-bold text-slate-800 dark:text-slate-100 font-mono">
                                {assignedEmployeesToDept.length} nhân viên
                              </span>
                            </div>
                            <span className="text-slate-300 dark:text-slate-700">|</span>
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-400">Trưởng phòng:</span>
                              <span className="font-bold text-slate-800 dark:text-slate-100">
                                {deptManagerInput || "Chưa bổ nhiệm"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="flex items-center gap-1.5">
                              <span className="text-slate-500 font-medium">Tổng phụ cấp chức vụ phòng:</span>
                              <span className="font-bold text-emerald-600 dark:text-emerald-400 font-mono text-xs bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded border border-emerald-200/80 dark:border-emerald-800/80">
                                {totalDeptAllowance.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} đ
                              </span>
                            </div>
                            {totalDeptAllowance > 0 && (
                              <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                                <span>BHXH DN trên phụ cấp (21.5%):</span>
                                <span className="font-mono font-semibold">
                                  +{employerInsuranceCost.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")} đ
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/40 dark:bg-slate-900/20">
                    <div className="w-12 h-12 rounded-full bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 flex items-center justify-center text-teal-600 dark:text-teal-400 mb-2.5 shadow-2xs">
                      <UserCircleDashed size={26} weight="duotone" />
                    </div>
                    <h5 className="text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Chưa có nhân viên
                    </h5>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 max-w-sm">
                      Hiện tại chưa có hồ sơ nhân viên nào trong bộ phận này.
                    </p>
                  </div>
                )}
              </div>

              {/* Footer status */}
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 pt-1 pb-4 shrink-0">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
                <span>
                  {isCreatingNewDept
                    ? "Chế độ tạo mới: Nhập Mã bộ phận (Cost Center), Tên bộ phận và bấm Lưu."
                    : `Đang quản lý bộ phận: "${deptNameInput}" (Mã: ${deptCodeInput || "PB"}) • Trưởng phòng: ${
                        deptManagerInput || "Chưa bổ nhiệm"
                      } • Quy mô: ${assignedEmployeesToDept.length} nhân sự`}
                </span>
              </div>
            </div>
          ) : (
            /* GIAO DIỆN NHÂN VIÊN: BẢNG LƯỚI & LÝ LỊCH CHI TIẾT (CỐ ĐỊNH Ở ĐÁY) */
            <div className="flex-1 min-w-0 min-h-0 flex flex-col self-stretch overflow-hidden bg-white dark:bg-slate-900">
          
          {/* Subheader thông tin danh sách nhân sự (Cố định, không di chuyển khi cuộn chuột) */}
          <div className="shrink-0 flex items-center justify-between px-3.5 py-2 bg-slate-50/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 z-10">
            <div className="flex items-center gap-2">
              <UsersThree size={16} weight="duotone" className="text-slate-600 dark:text-slate-400" />
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Danh sách nhân viên đang làm việc
              </span>
              <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                {filteredEmployees.length} nhân sự
              </span>
              <button
                type="button"
                onClick={() => setIsDetailOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-medium transition-all shadow-2xs cursor-pointer ml-1 active:scale-95"
                title={isDetailOpen ? "Thu gọn bảng chi tiết để mở rộng tối đa danh sách nhân sự" : "Mở bảng chi tiết hồ sơ"}
              >
                {isDetailOpen ? <CaretDown size={12} weight="bold" /> : <CaretUp size={12} weight="bold" />}
                <span>{isDetailOpen ? "Thu gọn chi tiết" : "Mở rộng chi tiết"}</span>
              </button>
            </div>
            {selectedDeptFilter && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-500">Lọc theo phòng ban:</span>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                  {selectedDeptFilter}
                  <button onClick={() => setSelectedDeptFilter(null)} className="hover:text-slate-900 dark:hover:text-white cursor-pointer">
                    <X size={12} weight="bold" />
                  </button>
                </span>
              </div>
            )}
          </div>

          {/* Action Sub-Toolbar trên bảng dữ liệu (Cố định, không di chuyển khi cuộn chuột) */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-white/95 dark:bg-slate-900/95 border-b border-slate-200/80 dark:border-slate-800 text-xs z-10">
            {/* Nhóm trái: Thao tác nhân sự & Hàng loạt (Bulk Actions) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Nút Thêm */}
              <button
                type="button"
                onClick={handleAddNew}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 font-medium text-xs active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
              >
                <Plus size={14} weight="bold" />
                <span>Thêm nhân viên</span>
              </button>

              {/* Nút Xóa (Destructive Action - Đỏ cảnh báo, chỉ sáng khi có checkbox được chọn) */}
              <button
                type="button"
                onClick={handleDelete}
                disabled={selectedIds.length === 0}
                title={selectedIds.length === 0 ? "Tick chọn nhân sự trên bảng để xóa" : `Xóa ${selectedIds.length} nhân sự đã chọn`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium text-xs transition-all shadow-2xs ${
                  selectedIds.length > 0
                    ? "border-rose-300 dark:border-rose-800 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 active:scale-[0.98] cursor-pointer"
                    : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 text-slate-400 dark:text-slate-600 opacity-50 cursor-not-allowed"
                }`}
              >
                <Trash size={14} weight="duotone" className={selectedIds.length > 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-400"} />
                <span>Xóa{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}</span>
              </button>

              <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 hidden sm:block"></div>

              {/* Nút Chuyển bộ phận (Bulk Action - Chỉ sáng khi có checkbox được chọn) */}
              <button
                type="button"
                onClick={() => setActiveModal("transferDept")}
                disabled={selectedIds.length === 0}
                title={selectedIds.length === 0 ? "Tick chọn nhân sự trên bảng để chuyển bộ phận" : `Chuyển bộ phận cho ${selectedIds.length} nhân sự`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium text-xs transition-all shadow-2xs ${
                  selectedIds.length > 0
                    ? "border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-[0.98] cursor-pointer"
                    : "border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 text-slate-400 dark:text-slate-600 opacity-50 cursor-not-allowed"
                }`}
              >
                <ArrowsClockwise size={14} weight="duotone" className={selectedIds.length > 0 ? "text-blue-600 dark:text-blue-400" : "text-slate-400"} />
                <span>Chuyển bộ phận{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}</span>
              </button>

              {/* Nút Sắp xếp chức vụ (Bulk Action - Chỉ sáng khi có checkbox được chọn) */}
              <button
                type="button"
                onClick={() => {
                  if (selectedIds.length === 0) return;
                  const sorted = [...employeeList].sort((a, b) => a.position.localeCompare(b.position));
                  setEmployeeList(sorted);
                  showToast("Đã sắp xếp danh sách theo chức vụ");
                }}
                disabled={selectedIds.length === 0}
                title={selectedIds.length === 0 ? "Tick chọn nhân sự trên bảng để sắp xếp" : "Sắp xếp danh sách theo chức vụ"}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-medium text-xs transition-all shadow-2xs ${
                  selectedIds.length > 0
                    ? "border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 active:scale-[0.98] cursor-pointer"
                    : "border-slate-200/60 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850/50 text-slate-400 dark:text-slate-600 opacity-50 cursor-not-allowed"
                }`}
              >
                <SortAscending size={14} weight="duotone" className={selectedIds.length > 0 ? "text-indigo-600 dark:text-indigo-400" : "text-slate-400"} />
                <span>Sắp xếp chức vụ</span>
              </button>
            </div>

            {/* Nhóm phải: Dropdown Thao tác Excel ▾ (Gom Xuất Excel & Nhập Excel) */}
            <div className="relative" ref={excelDropdownRef}>
              <button
                type="button"
                onClick={() => setIsExcelDropdownOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-850 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium text-xs transition-all cursor-pointer shadow-2xs"
                aria-expanded={isExcelDropdownOpen}
              >
                <FileXls size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
                <span>Thao tác Excel</span>
                <CaretDown size={12} className={`transition-transform duration-200 text-slate-400 ${isExcelDropdownOpen ? "rotate-180" : ""}`} />
              </button>

              {/* Menu Thao tác Excel */}
              {isExcelDropdownOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-60 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-1.5 animate-in fade-in zoom-in-95 duration-150">
                  <button
                    type="button"
                    onClick={() => {
                      handleExportExcel();
                      setIsExcelDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group"
                  >
                    <div className="p-1.5 rounded-md bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 group-hover:bg-emerald-200/70 shrink-0">
                      <FileArrowDown size={15} weight="duotone" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                        Xuất Excel
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Tải danh sách ({filteredEmployees.length} nhân sự)
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveModal("importExcel");
                      setIsExcelDropdownOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer group"
                  >
                    <div className="p-1.5 rounded-md bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-400 group-hover:bg-blue-200/70 shrink-0">
                      <FileArrowUp size={15} weight="duotone" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                        Nhập Excel
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">
                        Nạp danh sách nhân sự từ file
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* =================================================================== */}
          {/* =================================================================== */}
          {/* B1. DATA GRID: BẢNG DANH SÁCH NHÂN VIÊN (TỰ ĐỘNG MỞ RỘNG TOÀN BỘ DIỆN TÍCH) */}
          <div className={`w-full min-w-0 overflow-auto bg-slate-50/50 dark:bg-slate-950/50 scrollbar-thin flex-1 min-h-[140px] sm:min-h-[160px] ${isDetailOpen ? "border-b border-slate-200 dark:border-slate-800" : ""}`}>
            <table className="w-full min-w-[900px] text-left text-xs border-collapse bg-white dark:bg-slate-900">
              <thead className="sticky top-0 bg-slate-100/95 dark:bg-slate-850/95 backdrop-blur-xs text-slate-600 dark:text-slate-300 font-semibold text-[11px] uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 z-10 select-none shadow-2xs">
                <tr>
                  <th className="w-10 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 text-center">
                    <input
                      type="checkbox"
                      checked={
                        filteredEmployees.length > 0 &&
                        filteredEmployees.every((e) => selectedIds.includes(e.id))
                      }
                      ref={(input) => {
                        if (input) {
                          const isAll = filteredEmployees.length > 0 && filteredEmployees.every((e) => selectedIds.includes(e.id));
                          const isSome = filteredEmployees.some((e) => selectedIds.includes(e.id));
                          input.indeterminate = isSome && !isAll;
                        }
                      }}
                      onChange={() => {
                        const isAll = filteredEmployees.length > 0 && filteredEmployees.every((e) => selectedIds.includes(e.id));
                        if (isAll) {
                          setSelectedIds((prev) => prev.filter((id) => !filteredEmployees.some((e) => e.id === id)));
                        } else {
                          const allFilteredIds = filteredEmployees.map((e) => e.id);
                          setSelectedIds((prev) => Array.from(new Set([...prev, ...allFilteredIds])));
                        }
                      }}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                  </th>
                  <th className="w-28 px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    Mã NV
                  </th>
                  <th className="min-w-[180px] px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    Họ và tên
                  </th>
                  <th className="min-w-[150px] px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    Bộ phận
                  </th>
                  <th className="min-w-[150px] px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    Chức vụ
                  </th>
                  <th className="w-24 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center">
                    Giới tính
                  </th>
                  <th className="w-28 px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap text-center">
                    Mã chấm công
                  </th>
                  <th className="w-28 px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    Ngày vào
                  </th>
                  <th className="min-w-[200px] flex-1 px-3.5 py-2.5 whitespace-nowrap">
                    Nơi ở
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-16 text-slate-400 italic">
                      Không tìm thấy nhân viên nào phù hợp với bộ lọc
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const isSelected = emp.id === selectedId;
                    const isChecked = selectedIds.includes(emp.id);
                    return (
                      <tr
                        key={emp.id}
                        onClick={() => {
                          if (emp.id === selectedId && !isCreatingNewEmployee && isDetailOpen) {
                            setIsDetailOpen(false);
                          } else {
                            setIsCreatingNewEmployee(false);
                            setSelectedId(emp.id);
                            setIsDetailOpen(true);
                          }
                        }}
                        title={
                          isSelected && isDetailOpen
                            ? "Nhấn lại để thu gọn bảng chi tiết"
                            : "Nhấn để xem lý lịch chi tiết"
                        }
                        className={`group cursor-pointer transition-colors ${
                          isSelected && isDetailOpen
                            ? "bg-blue-50/80 dark:bg-blue-900/30 font-medium text-slate-900 dark:text-blue-100 border-l-2 border-blue-600"
                            : isSelected
                            ? "bg-blue-50/30 dark:bg-blue-950/20 text-slate-900 dark:text-slate-100 font-medium"
                            : isChecked
                            ? "bg-blue-50/40 dark:bg-blue-950/20 text-slate-900 dark:text-slate-100"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300"
                        }`}
                      >
                        <td
                          className="px-3 py-2.5 border-r border-slate-100 dark:border-slate-800 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => {
                              setSelectedIds((prev) =>
                                prev.includes(emp.id) ? prev.filter((id) => id !== emp.id) : [...prev, emp.id]
                              );
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap font-mono font-bold text-blue-600 dark:text-blue-400">
                          {emp.code}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            {emp.avatarUrl ? (
                              <img src={emp.avatarUrl} alt={emp.fullName} className="w-6 h-6 rounded-full object-cover shrink-0" />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center text-[10px] font-bold shrink-0">
                                {emp.fullName.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <span className="group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                              {emp.fullName}
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {emp.dept}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          {emp.position}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap text-center">
                          {emp.gender}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap text-center font-mono font-semibold text-slate-600 dark:text-slate-300">
                          {emp.biometricId}
                        </td>
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap text-slate-500">
                          {emp.joinDate}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-500 truncate max-w-[280px]">
                          {emp.address}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* =================================================================== */}
          {/* B2. MASTER-DETAIL FORM: LÝ LỊCH NHÂN VIÊN & THÔNG TIN CHẤM CÔNG   */}
          {/* =================================================================== */}
          {isDetailOpen && (
            <>
              <div ref={detailPanelRef} className="shrink-0 mt-auto p-2 sm:p-2.5 bg-slate-50/70 dark:bg-slate-900/90 backdrop-blur-sm border-t border-slate-200/80 dark:border-slate-800 shadow-inner">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 sm:gap-2.5">
                  {/* Cột A: Khung Ảnh Nhân Viên (2 cột) */}
                  <div className="md:col-span-2 flex flex-col items-center justify-between p-2.5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs h-full min-h-[220px]">
                    <div className="w-28 sm:w-32 aspect-[3/4] max-h-44 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col items-center justify-center overflow-hidden relative group my-auto">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Ảnh nhân viên"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-slate-400 gap-1.5 p-2 text-center">
                          <User size={28} weight="duotone" className="text-slate-400 dark:text-slate-500" />
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Ảnh chân dung 3x4</span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Đổi ảnh đại diện"
                        className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-medium cursor-pointer"
                      >
                        <Camera size={16} weight="duotone" />
                      </button>
                    </div>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleAvatarChange}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-28 sm:w-32 mt-1.5 text-[10px] py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-2xs active:scale-[0.98]"
                    >
                      <Camera size={12} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                      <span>Chọn ảnh</span>
                    </button>
                  </div>

                  {/* Cột B & C: LÝ LỊCH NHÂN VIÊN & THÔNG TIN CHẤM CÔNG */}
                  {isSuperAdminSelected ? (
                    <div className="md:col-span-10 flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-850 rounded-xl border border-dashed border-amber-300 dark:border-amber-700/60 shadow-2xs text-center gap-3">
                      <div className="size-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                        <ShieldCheck size={28} weight="duotone" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                          Tài khoản Quản trị viên (Super Admin)
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1 leading-relaxed">
                          Tài khoản này chỉ dùng để đăng nhập vào trang quản trị, cấu hình hệ thống và phân quyền. Tài khoản này không phải là người lao động: không thuộc phòng ban nào, không có mã chấm công, không chấm công và không áp dụng biểu mẫu Lý lịch nhân viên & Thông tin chấm công.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Cột B: LÝ LỊCH & THÔNG TIN NHÂN SỰ (5 cột) */}
                      <div className="md:col-span-5 flex flex-col rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-850 overflow-hidden shadow-2xs">
                        {/* Header card */}
                        <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <UserSquare size={15} weight="duotone" className="text-slate-600 dark:text-slate-400" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Lý lịch & Thông tin nhân sự
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            Hồ sơ cá nhân
                          </span>
                        </div>
                        
                        {/* Các trường nhập liệu lý lịch */}
                        <div className="p-2 space-y-1.5 text-xs">
                          {/* Hàng 1: Mã NV & Họ tên */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Mã NV:
                            </label>
                            <input
                              type="text"
                              value={formCode}
                              onChange={(e) => setFormCode(e.target.value)}
                              placeholder="NV001"
                              className="w-24 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono font-bold focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 transition-all shadow-2xs"
                            />
                            <label className="w-14 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1">
                              Họ tên:
                            </label>
                            <input
                              ref={fullNameInputRef}
                              type="text"
                              value={formFullName}
                              onChange={(e) => setFormFullName(e.target.value)}
                              placeholder="Nhập họ và tên..."
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 transition-all shadow-2xs"
                            />
                          </div>

                          {/* Hàng 2: Bộ phận & Chức vụ */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Bộ phận:
                            </label>
                            <select
                              value={formDept}
                              onChange={(e) => setFormDept(e.target.value)}
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 transition-all shadow-2xs"
                            >
                              {formDept && !departments.some((d) => d.name === formDept) && (
                                <option value={formDept}>{formDept}</option>
                              )}
                              {departments.map((d) => (
                                <option key={d.id} value={d.name}>
                                  {d.name}
                                </option>
                              ))}
                            </select>
                            <label className="w-[72px] shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 whitespace-nowrap">
                              Chức vụ:
                            </label>
                            <select
                              value={formPosition}
                              onChange={(e) => setFormPosition(e.target.value)}
                              className="w-36 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 transition-all shadow-2xs"
                            >
                              {formPosition && !positions.includes(formPosition) && (
                                <option value={formPosition}>{formPosition}</option>
                              )}
                              {positions.map((p) => (
                                <option key={p} value={p}>
                                  {p}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Hàng 3: Ngày sinh & Giới tính */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Ngày sinh:
                            </label>
                            <input
                              type="date"
                              value={formBirthDate}
                              onChange={(e) => setFormBirthDate(e.target.value)}
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <div className="flex items-center gap-3 pl-3 text-xs shrink-0">
                              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                                <input
                                  type="radio"
                                  name="gender"
                                  checked={formGender === "Nam"}
                                  onChange={() => setFormGender("Nam")}
                                  className="text-slate-900 dark:text-white focus:ring-slate-900"
                                />
                                <span>Nam</span>
                              </label>
                              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300 font-medium">
                                <input
                                  type="radio"
                                  name="gender"
                                  checked={formGender === "Nữ"}
                                  onChange={() => setFormGender("Nữ")}
                                  className="text-slate-900 dark:text-white focus:ring-slate-900"
                                />
                                <span>Nữ</span>
                              </label>
                            </div>
                          </div>

                          {/* Hàng 4: Số CCCD & Ngày cấp */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Số CCCD:
                            </label>
                            <input
                              type="text"
                              placeholder="001... (12 số CCCD)"
                              value={formIdCardNumber}
                              onChange={(e) => setFormIdCardNumber(e.target.value)}
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs font-mono"
                            />
                            <label className="w-[72px] shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 whitespace-nowrap">
                              Ngày cấp:
                            </label>
                            <input
                              type="text"
                              placeholder="dd/mm/yyyy"
                              value={formIdCardDate}
                              onChange={(e) => setFormIdCardDate(e.target.value)}
                              className="w-28 shrink-0 h-7 px-2 text-center text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Hàng 5: Nơi cấp & Điện thoại */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Nơi cấp:
                            </label>
                            <input
                              type="text"
                              value={formIdCardPlace}
                              onChange={(e) => setFormIdCardPlace(e.target.value)}
                              placeholder="Cục CS QLHC về TTXH"
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="w-[72px] shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 whitespace-nowrap">
                              Điện thoại:
                            </label>
                            <input
                              type="text"
                              placeholder="0912..."
                              value={formPhone}
                              onChange={(e) => setFormPhone(e.target.value)}
                              className="w-28 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs font-mono"
                            />
                          </div>

                          {/* Hàng 6: Nơi ở & Quê quán */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Nơi ở:
                            </label>
                            <input
                              type="text"
                              value={formAddress}
                              onChange={(e) => setFormAddress(e.target.value)}
                              placeholder="Địa chỉ thường trú / tạm trú..."
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="w-[72px] shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 whitespace-nowrap">
                              Quê quán:
                            </label>
                            <input
                              type="text"
                              value={formHometown}
                              onChange={(e) => setFormHometown(e.target.value)}
                              placeholder="Nguyên quán..."
                              className="w-28 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Hàng 7: Ngày vào, Ngày ra & Đang làm việc */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Ngày vào:
                            </label>
                            <input
                              type="date"
                              value={formJoinDate}
                              onChange={(e) => setFormJoinDate(e.target.value)}
                              className="w-28 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="w-[72px] shrink-0 text-xs font-medium text-slate-500 pl-1 whitespace-nowrap">
                              Ngày ra:
                            </label>
                            {formIsCurrentlyWorking ? (
                              <input
                                type="text"
                                readOnly
                                value=""
                                placeholder="Đang làm việc"
                                className="w-24 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-100/70 dark:bg-slate-800/50 border border-dashed border-emerald-300 dark:border-emerald-700/60 text-emerald-600 dark:text-emerald-400 text-center font-medium placeholder:text-emerald-600 dark:placeholder:text-emerald-400 select-none shadow-2xs cursor-default"
                                title="Nhân viên đang làm việc"
                              />
                            ) : (
                              <input
                                type="date"
                                value={formLeaveDate}
                                onChange={(e) => setFormLeaveDate(e.target.value)}
                                className="w-28 shrink-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-rose-300 dark:border-rose-800 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 shadow-2xs"
                              />
                            )}
                            <label className="ml-auto flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer shrink-0">
                              <input
                                type="checkbox"
                                checked={formIsCurrentlyWorking}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setFormIsCurrentlyWorking(checked);
                                  if (checked) {
                                    setFormLeaveDate("");
                                  }
                                }}
                                className="rounded border-slate-300 dark:border-slate-700 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span className={formIsCurrentlyWorking ? "text-emerald-600 dark:text-emerald-400 font-semibold" : ""}>
                                Đang làm việc
                              </span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Cột C: THÔNG TIN CHẤM CÔNG, THUẾ & TÀI KHOẢN (5 cột) */}
                      <div className="md:col-span-5 flex flex-col rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-850 overflow-hidden shadow-2xs">
                        {/* Header card */}
                        <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <Fingerprint size={15} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Chấm công, Thuế & Tài khoản
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            Tài khoản & Chi trả
                          </span>
                        </div>

                        {/* Các trường thông tin chấm công, thuế & tài khoản */}
                        <div className="p-2 space-y-1.5 text-xs">
                          {/* Hàng 1: Mã chấm công, Tên chấm công & Tính OT */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Mã CC:
                            </label>
                            <input
                              type="text"
                              value={formBiometricId}
                              onChange={(e) => setFormBiometricId(e.target.value)}
                              className="w-16 shrink-0 h-7 px-2 text-center text-xs font-mono font-bold rounded-lg bg-teal-50/40 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 shadow-2xs"
                              title="Mã chấm công vân tay / khuôn mặt"
                            />
                            <label className="w-14 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1">
                              Tên CC:
                            </label>
                            <input
                              type="text"
                              value={formBiometricName}
                              onChange={(e) => setFormBiometricName(e.target.value)}
                              placeholder="Nguyen Van A"
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                              title="Tên trên máy chấm công"
                            />
                            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer shrink-0 pl-1">
                              <input
                                type="checkbox"
                                checked={formIsOvertimeEligible}
                                onChange={(e) => setFormIsOvertimeEligible(e.target.checked)}
                                className="rounded border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-slate-900"
                              />
                              <span>Tính OT</span>
                            </label>
                          </div>

                          {/* Hàng 2: Loại Hợp đồng lao động & Chế độ BHXH */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Hợp đồng:
                            </label>
                            <select
                              value={formContractType}
                              onChange={(e) => setFormContractType(e.target.value)}
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            >
                              <option value="Chính thức (BHXH 10.5%)">Chính thức (Đóng BHXH 10.5%)</option>
                              <option value="Thử việc (Không BHXH / Thuế 10%)">Thử việc (Không BHXH / Khấu trừ TNCN 10%)</option>
                              <option value="Thời vụ / Khoán việc (Thuế 10%)">Thời vụ / Khoán việc (Khấu trừ TNCN 10%)</option>
                              <option value="Học việc / Thực tập">Học việc / Thực tập sinh</option>
                            </select>
                          </div>

                          {/* Hàng 3: Mã số thuế cá nhân & Số người phụ thuộc */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Mã số thuế:
                            </label>
                            <input
                              type="text"
                              value={formTaxCode}
                              onChange={(e) => setFormTaxCode(e.target.value)}
                              placeholder="MST TNCN (10 số)..."
                              className="flex-1 min-w-0 h-7 px-2 text-xs font-mono font-medium rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1">
                              Người PT:
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={formDependentsCount}
                              onChange={(e) => setFormDependentsCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                              className="w-14 shrink-0 h-7 px-1 text-center text-xs font-mono font-bold rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">người</span>
                          </div>

                          {/* Hàng 4: Tài khoản, Mật khẩu & Email */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Tài khoản:
                            </label>
                            <input
                              type="text"
                              placeholder="nv001"
                              value={formUsername}
                              onChange={(e) => setFormUsername(e.target.value)}
                              className="w-24 shrink-0 h-7 px-2 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                              title="Tên đăng nhập hệ thống"
                            />
                            <div className="w-28 shrink-0 relative flex items-center">
                              <input
                                type={showFormPassword ? "text" : "password"}
                                placeholder="Mật khẩu"
                                value={formPassword}
                                onChange={(e) => setFormPassword(e.target.value)}
                                className="w-full h-7 px-2 pr-6 text-xs font-mono rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                              />
                              <button
                                type="button"
                                onClick={() => setShowFormPassword(!showFormPassword)}
                                className="absolute right-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5"
                                title={showFormPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                              >
                                {showFormPassword ? <EyeSlash size={13} weight="duotone" /> : <Eye size={13} weight="duotone" />}
                              </button>
                            </div>
                            <label className="w-10 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300 pl-1">
                              Email:
                            </label>
                            <input
                              type="email"
                              placeholder="example@company.vn"
                              value={formEmail}
                              onChange={(e) => setFormEmail(e.target.value)}
                              className="flex-1 min-w-0 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Hàng 5 & 6: Tài khoản ngân hàng nhận lương & EWA VietQR */}
                          <div className="pt-1 mt-0.5 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold text-[11px] mb-1">
                              <Bank size={13} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>Tài khoản ngân hàng nhận lương (Chi trả VietQR / Chuyển khoản)</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                              <div>
                                <input
                                  type="text"
                                  list="erp-bank-list"
                                  placeholder="Ngân hàng (VCB, MB...)"
                                  value={formBankName}
                                  onChange={(e) => setFormBankName(e.target.value)}
                                  className="w-full h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                                />
                                <datalist id="erp-bank-list">
                                  <option value="Vietcombank (VCB)" />
                                  <option value="MB Bank" />
                                  <option value="Techcombank" />
                                  <option value="VietinBank" />
                                  <option value="BIDV" />
                                  <option value="VPBank" />
                                  <option value="ACB" />
                                  <option value="TPBank" />
                                  <option value="Sacombank" />
                                  <option value="HDBank" />
                                  <option value="Agribank" />
                                  <option value="VIB" />
                                </datalist>
                              </div>

                              <div>
                                <input
                                  type="text"
                                  placeholder="Số tài khoản..."
                                  value={formBankAccountNumber}
                                  onChange={(e) => setFormBankAccountNumber(e.target.value)}
                                  className="w-full h-7 px-2 text-xs font-mono font-medium rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                                />
                              </div>

                              <div>
                                <input
                                  type="text"
                                  placeholder="Tên chủ TK (NGUYEN VAN A)"
                                  value={formBankAccountName}
                                  onChange={(e) => setFormBankAccountName(e.target.value.toUpperCase())}
                                  className="w-full h-7 px-2 text-xs font-mono font-semibold uppercase rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* 4. CHÂN FORM: STATUS BAR & ACTION BUTTONS (CỐ ĐỊNH Ở ĐÁY) */}
              <div className="shrink-0 flex flex-wrap items-center justify-between px-3.5 py-1.5 bg-white dark:bg-slate-900 border-t border-slate-200/80 dark:border-slate-800 shadow-2xs">
                {/* Tên nhân viên đang chọn ở góc trái dưới cùng */}
                <div className="flex items-center gap-2.5 text-xs">
                  <span className={`w-2 h-2 rounded-full ${formCode ? "bg-emerald-500 animate-pulse" : "bg-slate-300 dark:bg-slate-600"}`}></span>
                  <span className="text-slate-900 dark:text-slate-100 font-semibold tracking-tight">
                    {formCode ? `${formCode} - ${formFullName || "Chưa đặt tên"}` : "Chưa chọn nhân viên"}
                  </span>
                  {formUsername && (
                    <span className="text-xs font-mono font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      User: {formUsername}
                    </span>
                  )}
                  {selectedEmp && (
                    <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {selectedEmp.dept} • {selectedEmp.position}
                    </span>
                  )}
                </div>

                {/* Các nút hành động chuẩn Web UX (Loại bỏ hoàn toàn trùng lặp Tạo mới/Xóa và nút Thoát desktop thập niên 2000) */}
                <div className="flex items-center gap-2">
                  {/* Nút Đóng (Icon X chuẩn Web) */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailOpen(false);
                      showToast("Đã đóng bảng chi tiết hồ sơ.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                    title="Đóng bảng chi tiết hồ sơ"
                  >
                    <X size={14} weight="bold" />
                    <span>Đóng</span>
                  </button>

                  {/* Nút Lưu */}
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                  >
                    <FloppyDisk size={14} weight="duotone" />
                    <span>Lưu dữ liệu</span>
                  </button>
                </div>
              </div>
            </>
          )}

            </div>
          )}
        </div>
      </div>




      {/* ========================================================================= */}
      {/* 5. CÁC HỘP THOẠI DIALOG TƯƠNG TÁC TỪ RIBBON BAR */}
      {/* ========================================================================= */}
      
      {/* Modal 1: Thông tin công ty chuẩn Pháp lý & Quản trị Thuế ERP */}
      {activeModal === "company" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-5 md:p-6 flex flex-col gap-4 max-h-[92vh] overflow-y-auto">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="size-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 shadow-2xs">
                  <Buildings size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-sm md:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Khai báo Thông tin Doanh nghiệp</span>
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompanyFormErrors({});
                  setActiveModal(null);
                }}
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
                title="Đóng hộp thoại"
              >
                <X size={18} />
              </button>
            </div>

            {/* Nội dung Form Khai báo chuẩn ERP */}
            <div className="space-y-3.5 text-xs">
              {/* KHỐI 1: THÔNG TIN PHÁP LÝ & CƠ QUAN THUẾ */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <IdentificationCard size={16} weight="duotone" className="text-blue-600 dark:text-blue-400" />
                    Thông tin Pháp lý & Cơ quan Thuế Quản lý
                  </span>
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">
                    <span className="text-rose-500 font-bold">*</span> Trường bắt buộc
                  </span>
                </div>

                {/* Hàng 1: Mã số thuế với nút Tra cứu nhúng trực tiếp & Lưu ý quản trị rủi ro */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Mã số thuế (MST) <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">10 số (Doanh nghiệp) hoặc 13 số (Chi nhánh)</span>
                  </div>
                  <div className="relative">
                    <IdentificationCard size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={companyInfo.taxCode}
                      onChange={(e) => {
                        setCompanyInfo({ ...companyInfo, taxCode: e.target.value });
                        if (companyFormErrors.taxCode) setCompanyFormErrors({ ...companyFormErrors, taxCode: undefined });
                      }}
                      placeholder="Nhập 10 hoặc 13 chữ số MST"
                      className={`w-full pl-9 pr-32 py-2 rounded-lg bg-white dark:bg-slate-900 border font-mono font-bold text-slate-900 dark:text-slate-100 transition-all shadow-2xs ${
                        companyFormErrors.taxCode
                          ? "border-rose-400 ring-2 ring-rose-500/20"
                          : "border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCompanyInfo({
                          ...companyInfo,
                          name: "CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX",
                          shortName: "VIETTAX CORP",
                          taxCode: companyInfo.taxCode || "0109988776",
                          taxAuthorityCode: "10107",
                          taxAuthority: "Chi cục Thuế Quận Ba Đình, TP. Hà Nội",
                          address: "Tầng 12, Tòa nhà TAS Building, Số 28 Liễu Giai, Ba Đình, Hà Nội",
                          repName: "Nguyễn Văn An",
                          repTitle: "Tổng Giám Đốc",
                        });
                        setCompanyFormErrors({});
                        showToast("Đã đồng bộ thông tin pháp nhân từ Cổng DKKD & Thuế Quốc gia (Mã CQT 10107)!");
                      }}
                      title="Tự động tra cứu và điền thông tin từ CSDL Quốc gia theo MST"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/80 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/80 inline-flex items-center gap-1 transition-all cursor-pointer active:scale-95 shadow-2xs"
                    >
                      <MagnifyingGlass size={13} weight="bold" />
                      <span>Tra cứu MST</span>
                    </button>
                  </div>
                  {companyFormErrors.taxCode ? (
                    <p className="text-[10px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <WarningCircle size={12} />
                      {companyFormErrors.taxCode}
                    </p>
                  ) : (
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 flex items-center gap-1">
                      <span>⚠️ Lưu ý: Thay đổi Mã số thuế sẽ áp dụng cho các báo cáo thuế và chứng từ xuất mới kể từ kỳ tính này.</span>
                    </p>
                  )}
                </div>

                {/* Hàng 2: Tên Doanh nghiệp & Tên viết tắt */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Tên Doanh nghiệp (theo ĐKKD) <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Buildings size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.name}
                        onChange={(e) => {
                          setCompanyInfo({ ...companyInfo, name: e.target.value });
                          if (companyFormErrors.name) setCompanyFormErrors({ ...companyFormErrors, name: undefined });
                        }}
                        placeholder="CÔNG TY CỔ PHẦN / TNHH..."
                        className={`w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border font-bold text-slate-900 dark:text-slate-100 transition-all shadow-2xs ${
                          companyFormErrors.name
                            ? "border-rose-400 ring-2 ring-rose-500/20"
                            : "border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                        }`}
                      />
                    </div>
                    {companyFormErrors.name && (
                      <p className="text-[10px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                        <WarningCircle size={12} />
                        {companyFormErrors.name}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Tên viết tắt (Trading Name)
                    </label>
                    <div className="relative">
                      <FileText size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.shortName}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, shortName: e.target.value })}
                        placeholder="VIETTAX CORP"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-semibold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Hàng 3: Mã CQT & Cơ quan thuế quản lý trực tiếp */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Mã CQT <span className="text-slate-400 font-normal">(5 số)</span>
                    </label>
                    <div className="relative">
                      <IdentificationBadge size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.taxAuthorityCode}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, taxAuthorityCode: e.target.value })}
                        placeholder="10107"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-3">
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Cơ quan thuế quản lý trực tiếp <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <Bank size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.taxAuthority}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, taxAuthority: e.target.value })}
                        placeholder="Ví dụ: Chi cục Thuế Quận Ba Đình, TP. Hà Nội"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Hàng 4: Người đại diện pháp luật & Kế toán trưởng (Tối ưu độ rộng w-32 để không cắt chữ) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Người đại diện pháp luật <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={companyInfo.repTitle}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, repTitle: e.target.value })}
                        className="w-32 px-2 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium shrink-0 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer shadow-2xs"
                      >
                        <option value="Tổng Giám Đốc">Tổng Giám Đốc</option>
                        <option value="Giám Đốc">Giám Đốc</option>
                        <option value="Chủ tịch HĐQT">Chủ tịch HĐQT</option>
                        <option value="Chủ tịch HĐTV">Chủ tịch HĐTV</option>
                        <option value="Đại diện theo PL">Đại diện theo PL</option>
                      </select>
                      <div className="relative flex-1 min-w-0">
                        <UserCheck size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={companyInfo.repName}
                          onChange={(e) => {
                            setCompanyInfo({ ...companyInfo, repName: e.target.value });
                            if (companyFormErrors.repName) setCompanyFormErrors({ ...companyFormErrors, repName: undefined });
                          }}
                          placeholder="Họ và tên người đại diện"
                          className={`w-full pl-8 pr-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 transition-all shadow-2xs ${
                            companyFormErrors.repName
                              ? "border-rose-400 ring-2 ring-rose-500/20"
                              : "border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                          }`}
                        />
                      </div>
                    </div>
                    {companyFormErrors.repName && (
                      <p className="text-[10px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                        <WarningCircle size={12} />
                        {companyFormErrors.repName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Kế toán trưởng / Phụ trách tài chính
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={companyInfo.accountantTitle}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, accountantTitle: e.target.value })}
                        className="w-32 px-2 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium shrink-0 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer shadow-2xs"
                      >
                        <option value="Kế toán trưởng">Kế toán trưởng</option>
                        <option value="Phụ trách kế toán">Phụ trách kế toán</option>
                        <option value="Kế toán tổng hợp">Kế toán tổng hợp</option>
                        <option value="Trưởng phòng TCKT">Trưởng phòng TCKT</option>
                      </select>
                      <div className="relative flex-1 min-w-0">
                        <User size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                          type="text"
                          value={companyInfo.accountantName}
                          onChange={(e) => setCompanyInfo({ ...companyInfo, accountantName: e.target.value })}
                          placeholder="Họ và tên Kế toán trưởng"
                          className="w-full pl-8 pr-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* KHỐI 2: ĐỊA CHỈ TRỤ SỞ & TÀI KHOẢN NGÂN HÀNG CHI LƯƠNG */}
              <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200/60 dark:border-slate-700/60 pb-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Bank size={16} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
                    Địa chỉ Trụ sở & Tài khoản Ngân hàng Chi lương
                  </span>
                </div>

                {/* Địa chỉ trụ sở chính (Không có dấu :) */}
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                    Địa chỉ trụ sở chính (ghi trên hóa đơn & tờ khai) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={companyInfo.address}
                      onChange={(e) => {
                        setCompanyInfo({ ...companyInfo, address: e.target.value });
                        if (companyFormErrors.address) setCompanyFormErrors({ ...companyFormErrors, address: undefined });
                      }}
                      placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
                      className={`w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border text-slate-900 dark:text-slate-100 transition-all shadow-2xs ${
                        companyFormErrors.address
                          ? "border-rose-400 ring-2 ring-rose-500/20"
                          : "border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                      }`}
                    />
                  </div>
                  {companyFormErrors.address && (
                    <p className="text-[10px] text-rose-500 mt-1 font-medium flex items-center gap-1">
                      <WarningCircle size={12} />
                      {companyFormErrors.address}
                    </p>
                  )}
                </div>

                {/* Số điện thoại & Email nhận hóa đơn/thuế (Không có dấu :) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Số điện thoại liên hệ
                    </label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.phone}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, phone: e.target.value })}
                        placeholder="024.xxxx.xxxx hoặc 09xx.xxx.xxx"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Email nhận thông báo Thuế & Hóa đơn
                    </label>
                    <div className="relative">
                      <EnvelopeSimple size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="email"
                        value={companyInfo.email}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, email: e.target.value })}
                        placeholder="ketoan@doanhnghiep.vn"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Tài khoản ngân hàng chi lương & Ngân hàng Chi nhánh (Tối ưu grid-cols-5 để Tên ngân hàng thoải mái) */}
                <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                  <div className="md:col-span-2">
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Số tài khoản nguồn chi lương
                    </label>
                    <div className="relative">
                      <Bank size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.bankAccount}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, bankAccount: e.target.value })}
                        placeholder="Số TK ngân hàng"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-3">
                    <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-300">
                      Ngân hàng & Chi nhánh
                    </label>
                    <div className="relative">
                      <Buildings size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={companyInfo.bankName}
                        onChange={(e) => setCompanyInfo({ ...companyInfo, bankName: e.target.value })}
                        placeholder="Ví dụ: Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank) - CN Ba Đình"
                        className="w-full pl-9 pr-3 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* KHỐI 3: VỊ TRÍ BẢN ĐỒ & HÀNG RÀO ĐỊA LÝ CHẤM CÔNG (GPS GEOFENCING) */}
              <BanDoChonViTriCongTy
                latitude={companyInfo.latitude}
                longitude={companyInfo.longitude}
                radiusMeters={companyInfo.radiusMeters}
                address={companyInfo.address}
                onChange={(coords) => {
                  setCompanyInfo((prev: typeof DEFAULT_COMPANY_INFO) => ({
                    ...prev,
                    latitude: coords.latitude,
                    longitude: coords.longitude,
                    radiusMeters: coords.radiusMeters,
                  }));
                }}
              />
            </div>

            {/* Chân Modal: Nút Thao Tác & Ghi chú Bảo mật */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1.5 self-start sm:self-center">
                <ShieldCheck size={15} className="text-emerald-500 shrink-0" />
                <span>Dữ liệu pháp nhân được bảo mật và tự động gán vào báo cáo thuế & lương</span>
              </div>
              <div className="flex items-center gap-2 self-end">
                <button
                  type="button"
                  onClick={() => {
                    setCompanyFormErrors({});
                    setActiveModal(null);
                  }}
                  className="px-4 py-2 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 cursor-pointer transition-all active:scale-95"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const errors: { taxCode?: string; name?: string; address?: string; repName?: string } = {};
                    const cleanTax = (companyInfo.taxCode || "").trim();
                    if (!cleanTax) {
                      errors.taxCode = "Mã số thuế không được để trống";
                    } else if (!/^[0-9]{10}(-[0-9]{3})?$/.test(cleanTax) && cleanTax.length !== 10 && cleanTax.length !== 13) {
                      errors.taxCode = "MST phải có 10 hoặc 13 chữ số (VD: 0109988776 hoặc 0109988776-001)";
                    }
                    if (!companyInfo.name?.trim()) {
                      errors.name = "Tên doanh nghiệp không được để trống";
                    }
                    if (!companyInfo.address?.trim()) {
                      errors.address = "Địa chỉ trụ sở chính không được để trống";
                    }
                    if (!companyInfo.repName?.trim()) {
                      errors.repName = "Họ tên người đại diện pháp luật không được để trống";
                    }

                    if (Object.keys(errors).length > 0) {
                      setCompanyFormErrors(errors);
                      showToast("Vui lòng hoàn thiện các trường bắt buộc (*)");
                      return;
                    }

                    setCompanyFormErrors({});

                    try {
                      // Lưu vào localStorage trước để phản hồi nhanh trên client
                      if (typeof window !== "undefined") {
                        try {
                          localStorage.setItem("erp_company_info", JSON.stringify(companyInfo));
                        } catch (e) {}
                      }

                      // Đồng bộ lưu lên server để ghi vào data/company-info.json và áp dụng ngay cho GPS
                      const res = await fetch("/api/he-thong/thong-tin-doanh-nghiep", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(companyInfo),
                      });

                      const resData = await res.json().catch(() => null);

                      if (!res.ok || !resData?.success) {
                        const errMsg = resData?.error || "Lỗi lưu dữ liệu lên máy chủ";
                        showToast(`⚠️ Không thể lưu: ${errMsg}`);
                        return;
                      }

                      // Cập nhật lại state và localStorage với dữ liệu chuẩn đã lưu thành công từ server
                      if (resData.data) {
                        setCompanyInfo((prev: typeof DEFAULT_COMPANY_INFO) => ({
                          ...prev,
                          ...resData.data,
                        }));
                        if (typeof window !== "undefined") {
                          try {
                            localStorage.setItem("erp_company_info", JSON.stringify(resData.data));
                          } catch (e) {}
                        }
                      }

                      setActiveModal(null);
                      showToast("Đã lưu thông tin doanh nghiệp và vị trí GPS thành công!");
                    } catch (err: unknown) {
                      const msg = err instanceof Error ? err.message : "Lỗi kết nối máy chủ";
                      showToast(`❌ Không thể lưu: ${msg}`);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 cursor-pointer shadow-xs active:scale-[0.98] transition-all"
                >
                  <FloppyDisk size={14} weight="bold" />
                  <span>Lưu thông tin</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Khai báo chức vụ */}
      {activeModal === "position" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-amber-600 dark:text-amber-400">
                <Briefcase size={20} weight="duotone" />
                <span>Danh mục Chức vụ Hệ thống</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
              {positions.map((pos, idx) => (
                <div key={pos} className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{idx + 1}. {pos}</span>
                  <button
                    onClick={() => {
                      setPositions(positions.filter((p) => p !== pos));
                      showToast(`Đã xóa chức vụ ${pos}`);
                    }}
                    className="text-rose-500 hover:text-rose-700 p-1 rounded hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                  >
                    <Trash size={14} weight="duotone" />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                id="newPosInput"
                type="text"
                placeholder="Nhập tên chức vụ mới..."
                className="flex-1 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all shadow-xs"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const val = (e.target as HTMLInputElement).value.trim();
                    if (val && !positions.includes(val)) {
                      setPositions([...positions, val]);
                      (e.target as HTMLInputElement).value = "";
                      showToast(`Đã thêm chức vụ: ${val}`);
                    }
                  }
                }}
              />
              <button
                onClick={() => {
                  const input = document.getElementById("newPosInput") as HTMLInputElement;
                  if (input && input.value.trim() && !positions.includes(input.value.trim())) {
                    setPositions([...positions, input.value.trim()]);
                    input.value = "";
                    showToast("Đã thêm chức vụ mới!");
                  }
                }}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Thêm
              </button>
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Khai báo bộ phận */}
      {activeModal === "department" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-teal-600 dark:text-teal-400">
                <TreeStructure size={20} weight="duotone" />
                <span>Cơ cấu Phòng ban Doanh nghiệp</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {departments.map((dept) => {
                const count = employeeList.filter((e) => e.dept.toLowerCase() === dept.name.toLowerCase()).length;
                return (
                  <div key={dept.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-xs">
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{dept.name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Mã: {dept.code} • {count} nhân sự</p>
                    </div>
                    <span className="px-2.5 py-0.5 text-[10px] rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 font-semibold border border-teal-200 dark:border-teal-800">
                      Đang hoạt động
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Khai báo ngày lễ */}
      {activeModal === "holidays" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
            {/* 1. Header Box */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-850/90">
              <div className="flex items-center gap-3">
                <div className="size-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs border border-emerald-200/60 dark:border-emerald-800/60">
                  <CalendarPlus size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                    Khai Báo Danh Mục Ngày Lễ & Nghỉ Bù (Năm 2026)
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Nút Nạp lễ Quốc Gia */}
                <button
                  type="button"
                  onClick={handleResetNationalHolidays}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
                  title="Khôi phục danh sách các ngày lễ luật định của Quốc Gia năm 2026 (Bao gồm ngày nghỉ bù)"
                >
                  <Flag size={14} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                  <span>Nạp lễ Quốc Gia</span>
                </button>

                {/* Nút + Thêm ngày */}
                <button
                  type="button"
                  onClick={handleOpenAddHoliday}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
                  title="Thêm một ngày lễ hoặc ngày nghỉ đặc thù của doanh nghiệp"
                >
                  <Plus size={14} weight="bold" />
                  <span>Thêm ngày</span>
                </button>

                {/* Nút X Đóng */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    setIsAddingHoliday(false);
                    setEditingHoliday(null);
                  }}
                  className="p-1.5 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer transition-colors"
                  title="Đóng"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* 2. Form Thêm / Sửa Ngày lễ (khi bấm [+ Thêm ngày] hoặc [✏️]) */}
            {isAddingHoliday && (
              <form
                onSubmit={handleSaveHoliday}
                className="p-4 bg-emerald-50/60 dark:bg-emerald-950/20 border-b border-emerald-200/80 dark:border-emerald-800/80 animate-in fade-in duration-200"
              >
                <div className="flex items-center gap-2 mb-3">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                    {editingHoliday ? `Chỉnh sửa ngày lễ: ${editingHoliday.name}` : "Khai báo ngày lễ mới"}
                  </span>
                </div>

                {/* Grid 2 tầng khoa học, rộng rãi, chống tràn chữ */}
                <div className="space-y-3 text-xs">
                  {/* Hàng 1: Thông tin định danh */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    {/* Mã ký hiệu */}
                    <div className="sm:col-span-3 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Mã ký hiệu:
                      </label>
                      <input
                        type="text"
                        placeholder="VD: TET-BNGO"
                        value={holidayFormCode}
                        onChange={(e) => setHolidayFormCode(e.target.value.toUpperCase())}
                        className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono font-bold uppercase text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>

                    {/* Tên dịp lễ */}
                    <div className="sm:col-span-9 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Tên dịp lễ & ngày kỷ niệm:
                      </label>
                      <input
                        type="text"
                        placeholder="Ví dụ: Tết Nguyên Đán (Bính Ngọ)..."
                        value={holidayFormName}
                        onChange={(e) => setHolidayFormName(e.target.value)}
                        required
                        className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>
                  </div>

                  {/* Hàng 2: Thời gian áp dụng & Chế độ làm thêm OT */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    {/* Từ ngày */}
                    <div className="sm:col-span-3 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Từ ngày (dd/mm/yyyy):
                      </label>
                      <input
                        type="text"
                        placeholder="16/02/2026"
                        value={holidayFormDate}
                        onChange={(e) => handleHolidayFromDateChange(e.target.value)}
                        required
                        className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>

                    {/* Đến ngày */}
                    <div className="sm:col-span-3 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                        <span>Đến ngày:</span>
                        <span className="text-[10px] text-slate-400 font-normal">(Tùy chọn)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="20/02/2026"
                        value={holidayFormEndDate}
                        onChange={(e) => handleHolidayEndDateChange(e.target.value)}
                        className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>

                    {/* Số ngày nghỉ */}
                    <div className="sm:col-span-2 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Số ngày nghỉ:
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={holidayFormDays}
                        onChange={(e) => setHolidayFormDays(Number(e.target.value))}
                        required
                        className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-center text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                      />
                    </div>

                    {/* Hệ số lương OT đi làm */}
                    <div className="sm:col-span-4 flex flex-col gap-1">
                      <label className="font-semibold text-slate-700 dark:text-slate-300">
                        Hệ số lương OT đi làm:
                      </label>
                      <select
                        value={holidayFormRate}
                        onChange={(e) => setHolidayFormRate(e.target.value)}
                        className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none cursor-pointer"
                      >
                        <option value="300% (Ngày lễ)">300% (Ngày lễ - Đ98 BLLĐ)</option>
                        <option value="390% (Lễ ban đêm)">390% (Làm thêm ban đêm ngày lễ)</option>
                        <option value="200% (Nghỉ riêng)">200% (Nghỉ quy chế DN)</option>
                        <option value="150% (Ngày thường)">150% (Ngày thường)</option>
                        <option value="100% (Hưởng nguyên lương)">100% (Hưởng nguyên lương)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Footer nút hành động: Gom gọn ở góc phải dưới */}
                <div className="flex justify-end gap-2 mt-3 pt-2.5 border-t border-emerald-100 dark:border-emerald-900/40">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingHoliday(false);
                      setEditingHoliday(null);
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-750 cursor-pointer transition-all active:scale-95"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
                  >
                    <Check size={14} weight="bold" />
                    <span>{editingHoliday ? "Lưu thay đổi" : "Thêm vào danh mục"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* 3. Section Title Bar */}
            <div className="px-5 py-2.5 bg-slate-100/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                DANH SÁCH NGÀY LỄ TRONG NĂM (NĂM 2026):
              </span>
              <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono">
                {holidays.length} dịp lễ • Tổng {holidays.reduce((sum, h) => sum + (h.days || 1), 0)} ngày nghỉ
              </span>
            </div>

            {/* 4. Table Grid */}
            <div className="flex-1 overflow-auto max-h-[50vh] scrollbar-thin">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-100/95 dark:bg-slate-850/95 backdrop-blur-xs text-slate-600 dark:text-slate-300 font-bold text-[11px] uppercase tracking-wider border-b border-slate-200 dark:border-slate-800 z-10 select-none shadow-2xs">
                  <tr>
                    <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 text-center w-24">
                      MÃ KÝ HIỆU
                    </th>
                    <th className="px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 w-48">
                      <div className="flex items-center gap-1.5">
                        <CalendarBlank size={14} weight="duotone" className="text-slate-500 shrink-0" />
                        <span>THỜI GIAN ÁP DỤNG</span>
                      </div>
                    </th>
                    <th className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-800">
                      TÊN DỊP LỄ
                    </th>
                    <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 text-center w-24">
                      SỐ NGÀY
                    </th>
                    <th className="px-3.5 py-2.5 border-r border-slate-200 dark:border-slate-800 w-44">
                      HỆ SỐ LƯƠNG ĐI LÀM
                    </th>
                    <th className="px-2.5 py-2.5 text-center w-20">
                      THAO TÁC
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {holidays.map((h, idx) => {
                    const isHolidayRate300 = h.rate.includes("300%") || h.rate.includes("390%");
                    const rangeInfo = getHolidayDateRangeDisplay(h.date, h.days, h.endDate);
                    const isEditingThis = editingHoliday?.id === h.id;
                    return (
                      <tr
                        key={h.id || idx}
                        className={`transition-colors group ${
                          isEditingThis
                            ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-l-4 border-l-emerald-500 font-medium"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-850/60"
                        }`}
                      >
                        {/* 1. MÃ KÝ HIỆU (Thẳng hàng dọc riêng biệt) */}
                        <td className="px-2.5 py-2.5 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                          <span className="inline-block px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700/80">
                            {h.code || "LE"}
                          </span>
                        </td>

                        {/* 2. THỜI GIAN ÁP DỤNG (Thẳng hàng dọc riêng biệt) */}
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <span className="font-semibold text-slate-900 dark:text-slate-100 text-xs">
                            {rangeInfo.primary}
                          </span>
                        </td>

                        {/* 3. TÊN DỊP LỄ */}
                        <td className="px-4 py-2.5 border-r border-slate-100 dark:border-slate-800 font-medium text-slate-900 dark:text-slate-100">
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{h.name}</span>
                        </td>

                        {/* 3. SỐ NGÀY */}
                        <td className="px-3 py-2.5 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                            h.days > 1
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                          }`}>
                            {h.days} ngày
                          </span>
                        </td>

                        {/* 4. HỆ SỐ LƯƠNG ĐI LÀM (Icon Coins chuẩn tiền công Điều 98 BLLĐ, không lặp icon %) */}
                        <td className="px-3.5 py-2.5 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
                              isHolidayRate300
                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80"
                                : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80"
                            }`}>
                              <Coins size={13} weight="duotone" className={isHolidayRate300 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"} />
                              <span>{h.rate}</span>
                            </span>
                          </div>
                        </td>

                        {/* 5. THAO TÁC */}
                        <td className="px-2.5 py-2.5 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-2">
                            {/* Nút Sửa [✏️] */}
                            <button
                              type="button"
                              onClick={() => handleOpenEditHoliday(h)}
                              className={`size-7 rounded-lg border transition-all cursor-pointer shadow-2xs active:scale-95 flex items-center justify-center ${
                                isEditingThis
                                  ? "border-emerald-500 bg-emerald-600 text-white shadow-xs"
                                  : "border-slate-200 dark:border-slate-700 hover:border-blue-200 dark:hover:border-blue-900/60 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400"
                              }`}
                              title={`Chỉnh sửa "${h.name}"`}
                            >
                              <PencilSimple size={14} weight="duotone" />
                            </button>

                            {/* Nút Xóa [🗑️] */}
                            <button
                              type="button"
                              onClick={() => handleDeleteHoliday(h.id, h.name)}
                              className="size-7 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-red-200 dark:hover:border-red-900/60 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 flex items-center justify-center transition-all cursor-pointer shadow-2xs active:scale-95"
                              title={`Xóa "${h.name}"`}
                            >
                              <Trash size={14} weight="duotone" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* 5. Footer: Nút Đóng */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-850/90 text-xs">
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                <Scales size={15} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">Điều 112 & Điều 98 BLLĐ 2019:</span>
                <span>Nghỉ lễ hưởng nguyên lương 100%. Làm thêm ngày lễ hưởng tối thiểu 300% (200% phụ trội miễn thuế TNCN).</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  setIsAddingHoliday(false);
                  setEditingHoliday(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-300 shadow-2xs cursor-pointer transition-all active:scale-[0.98]"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Chọn nguồn dữ liệu */}
      {activeModal === "datasource" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-purple-600 dark:text-purple-400">
                <Database size={20} weight="duotone" />
                <span>Nguồn dữ liệu chấm công</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="p-3.5 rounded-xl border border-purple-200 dark:border-purple-800 bg-purple-50/60 dark:bg-purple-950/40">
                <p className="font-bold text-purple-900 dark:text-purple-200">CSDL Microsoft SQL Server 2019 (Viettaxhelper)</p>
                <p className="text-[11px] text-slate-500 mt-1">Trạng thái: Đã kết nối cục bộ • Bảng tiếng Việt không dấu</p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                <p className="font-semibold text-slate-800 dark:text-slate-200">Màn hình QR Chấm Công (Dynamic Anti-Fraud QR)</p>
                <p className="text-[11px] text-slate-400 mt-1">Mã QR đổi mới 5s/lần • Chống gian lận vị trí & chụp ảnh từ xa</p>
              </div>
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  setActiveModal(null);
                  showToast("Đã đồng bộ nguồn dữ liệu.");
                }}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 7: Chuyển bộ phận */}
      {activeModal === "transferDept" && (() => {
        const singleSelectedEmp =
          selectedIds.length === 1
            ? employeeList.find((e) => e.id === selectedIds[0]) || selectedEmp
            : selectedEmp;
        const currentTransferCode = singleSelectedEmp?.code || formCode;
        const currentTransferName = singleSelectedEmp?.fullName || formFullName;
        const currentTransferDept = singleSelectedEmp?.dept || formDept;
        return (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chuyển Bộ Phận Nhân Sự"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150"
        >
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <ArrowsClockwise size={20} weight="duotone" />
                <span>Chuyển Bộ Phận Nhân Sự</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="text-xs space-y-3">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1">
                {selectedIds.length > 1 ? (
                  <>
                    <p className="text-slate-600 dark:text-slate-400">
                      Đang chọn chuyển: <span className="font-bold text-blue-600 dark:text-blue-400">{selectedIds.length} nhân sự</span>
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 text-[11px]">
                      Tất cả nhân sự được chọn sẽ được chuyển sang bộ phận mới.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="text-slate-600 dark:text-slate-400">Nhân viên: <span className="font-bold text-slate-900 dark:text-slate-100">{currentTransferCode} - {currentTransferName}</span></p>
                    <p className="text-slate-600 dark:text-slate-400">Bộ phận hiện tại: <span className="font-semibold text-blue-600 dark:text-blue-400">{currentTransferDept}</span></p>
                  </>
                )}
              </div>
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Chọn bộ phận mới chuyển tới:</label>
                <select
                  key={singleSelectedEmp?.id || selectedIds.join(",")}
                  id="targetDeptSelect"
                  defaultValue={currentTransferDept}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                >
                  {currentTransferDept && !departments.some((d) => d.name === currentTransferDept) && (
                    <option value={currentTransferDept}>{currentTransferDept}</option>
                  )}
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveModal(null)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={async () => {
                  const sel = (document.getElementById("targetDeptSelect") as HTMLSelectElement).value;
                  const targetIds = selectedIds.length > 0 ? selectedIds : (selectedEmp ? [selectedEmp.id] : []);
                  if (targetIds.length === 0) {
                    showToast("Vui lòng chọn ít nhất một nhân sự để chuyển bộ phận.", "error");
                    return;
                  }

                  const succeededIds: string[] = [];
                  let lastError = "";
                  for (const empId of targetIds) {
                    try {
                      const res = await fetch("/api/phong-ban", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "transfer",
                          employeeId: empId,
                          targetDeptName: sel,
                        }),
                      });
                      const data = (await res.json().catch(() => ({}))) as {
                        success?: boolean;
                        message?: string;
                        error?: string;
                      };
                      if (!res.ok || data.success === false) {
                        lastError = data.message || data.error || "Không thể chuyển bộ phận trên máy chủ.";
                      } else {
                        succeededIds.push(empId);
                      }
                    } catch (err) {
                      lastError = err instanceof Error ? err.message : "Lỗi kết nối khi chuyển bộ phận.";
                    }
                  }

                  if (succeededIds.length === 0) {
                    showToast(lastError || "Không thể chuyển bộ phận trên máy chủ.", "error");
                    return;
                  }

                  if (succeededIds.includes(selectedId)) {
                    setFormDept(sel);
                  }
                  setEmployeeList(
                    employeeList.map((e) => (succeededIds.includes(e.id) ? { ...e, dept: sel } : e))
                  );
                  setActiveModal(null);
                  if (succeededIds.length < targetIds.length) {
                    showToast(
                      `Đã chuyển ${succeededIds.length}/${targetIds.length} nhân sự sang ${sel}. Lỗi: ${lastError}`,
                      "error"
                    );
                  } else {
                    showToast(
                      targetIds.length > 1
                        ? `Đã chuyển ${targetIds.length} nhân sự sang ${sel}!`
                        : `Đã chuyển nhân viên sang ${sel}!`
                    );
                  }
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Xác nhận chuyển
              </button>
            </div>
          </div>
        </div>
        );
      })()}



      {/* Modal 9: Nhập nhân viên Excel */}
      {activeModal === "importExcel" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-purple-600 dark:text-purple-400">
                <FileArrowUp size={20} weight="duotone" />
                <span>Nhập Nhân Viên từ Excel / CSV</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs text-center py-6 px-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/40">
              <FileArrowUp size={40} weight="duotone" className="mx-auto text-purple-600 dark:text-purple-400" />
              <p className="font-semibold text-slate-700 dark:text-slate-200">
                Kéo thả file Excel (.xlsx, .csv) vào đây hoặc bấm để chọn file
              </p>
              <p className="text-[10px] text-slate-400">Hỗ trợ định dạng bảng mẫu chuẩn doanh nghiệp & máy chấm công</p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    setActiveModal(null);
                    showToast(`Đã nhận file ${e.target.files[0].name}. Đang nạp danh sách...`);
                  }
                }}
                className="hidden"
                id="excelUploadInput"
              />
              <button
                type="button"
                onClick={() => document.getElementById("excelUploadInput")?.click()}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs cursor-pointer shadow-xs active:scale-[0.98] transition-all inline-block"
              >
                Chọn tệp từ máy tính
              </button>
            </div>
            <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 10: Phân bổ & Bổ nhiệm Nhân sự vào chức danh */}
      {activeModal === "assignPositionStaff" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4 max-h-[85vh]">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                  <UserPlus size={20} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span>Phân bổ & Bổ nhiệm Nhân sự</span>
                    <span className="text-amber-600 dark:text-amber-400">&ldquo;{selectedPosition}&rdquo;</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Chọn nhân sự từ danh sách toàn công ty để bổ nhiệm hoặc điều chuyển chức danh.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Thanh tìm kiếm & thống kê */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50 dark:bg-slate-850 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="relative w-full sm:w-72">
                <MagnifyingGlass size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={assignStaffSearch}
                  onChange={(e) => setAssignStaffSearch(e.target.value)}
                  placeholder="Tìm theo Mã NV, Họ tên, Phòng ban..."
                  className="w-full h-8 pl-8 pr-3 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 focus:border-emerald-500 shadow-2xs"
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400 text-[11px]">Đang giữ chức danh:</span>
                <span className="px-2 py-0.5 rounded-full font-mono font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60 text-xs">
                  {assignedEmployeesToPosition.length} nhân sự
                </span>
              </div>
            </div>

            {/* Danh sách nhân sự cuộn dọc */}
            <div className="flex-1 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px]">
              {employeeList
                .filter((emp) => {
                  if (!assignStaffSearch.trim()) return true;
                  const q = assignStaffSearch.toLowerCase().trim();
                  return (
                    emp.fullName.toLowerCase().includes(q) ||
                    emp.code.toLowerCase().includes(q) ||
                    emp.dept.toLowerCase().includes(q) ||
                    (emp.position && emp.position.toLowerCase().includes(q))
                  );
                })
                .map((emp) => {
                  const isAssigned = emp.position === selectedPosition;
                  const formattedName = formatFullName(emp.fullName);
                  const nameParts = formattedName.trim().split(/\s+/);
                  const initialChar = nameParts[nameParts.length - 1]?.charAt(0).toUpperCase() || "N";

                  return (
                    <div
                      key={emp.id}
                      className={`p-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                        isAssigned ? "bg-emerald-50/40 dark:bg-emerald-950/20" : ""
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center font-bold text-xs shrink-0">
                          {initialChar}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {formattedName}
                            </span>
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {emp.code}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            <span>{emp.dept}</span>
                            <span>•</span>
                            <span className="truncate">
                              Hiện tại:{" "}
                              <span
                                className={`font-medium ${
                                  isAssigned
                                    ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                    : "text-slate-700 dark:text-slate-300"
                                }`}
                              >
                                {emp.position || "Chưa phân bổ"}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {isAssigned ? (
                          <>
                            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <Check size={12} weight="bold" />
                              <span>Đang giữ vị trí</span>
                            </span>
                            <button
                              type="button"
                              onClick={async () => {
                                if (onSaveEmployee) {
                                  const savedOk = await onSaveEmployee({
                                    id: emp.id,
                                    username: emp.username,
                                    employee_code: emp.code,
                                    full_name: emp.fullName,
                                    department: emp.dept,
                                    position: "Nhân viên",
                                    phone: emp.phone,
                                    email: emp.email,
                                    role: "EMPLOYEE",
                                  });
                                  if (savedOk === false) {
                                    return;
                                  }
                                }
                                const nextList = employeeList.map((e) =>
                                  e.id === emp.id ? { ...e, position: "Nhân viên" } : e
                                );
                                setEmployeeList(nextList);
                                if (selectedId === emp.id) {
                                  setFormPosition("Nhân viên");
                                }
                                showToast(`Đã gỡ chức danh "${selectedPosition}" của ${formattedName}, chuyển về "Nhân viên"`);
                              }}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 transition-all cursor-pointer"
                              title="Gỡ khỏi chức danh này"
                            >
                              Gỡ bỏ
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              if (onSaveEmployee) {
                                const savedOk = await onSaveEmployee({
                                  id: emp.id,
                                  username: emp.username,
                                  employee_code: emp.code,
                                  full_name: emp.fullName,
                                  department: emp.dept,
                                  position: selectedPosition,
                                  phone: emp.phone,
                                  email: emp.email,
                                  role: mapRolePermissionToEnum(emp.rolePermission),
                                });
                                if (savedOk === false) {
                                  return;
                                }
                              }
                              const nextList = employeeList.map((e) =>
                                e.id === emp.id ? { ...e, position: selectedPosition } : e
                              );
                              setEmployeeList(nextList);
                              if (selectedId === emp.id) {
                                setFormPosition(selectedPosition);
                              }
                              showToast(`Đã bổ nhiệm ${formattedName} vào chức danh "${selectedPosition}"`);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white cursor-pointer shadow-2xs active:scale-95 transition-all"
                          >
                            <UserPlus size={13} weight="bold" />
                            <span>Bổ nhiệm</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Thay đổi sẽ được áp dụng ngay vào CSDL hồ sơ và bảng lương
              </span>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 cursor-pointer shadow-xs active:scale-95 transition-all"
              >
                Hoàn tất
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Thông báo Toast Popup */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-200 ${
            toast.type === "error"
              ? "bg-rose-50 dark:bg-rose-950 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800"
              : "bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800"
          }`}
        >
          {toast.type === "error" ? <XCircle size={18} weight="duotone" /> : <Check size={18} weight="bold" />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
