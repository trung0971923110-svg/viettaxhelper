"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  House,
  IdentificationBadge,
  UsersThree,
  User,
  CalendarPlus,
  CalendarCheck,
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
  DoorOpen,
  MagnifyingGlass,
  Folder,
  FolderOpen,
  Buildings,
  Check,
  CaretRight,
  CaretDown,
  CaretUp,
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
} from "@phosphor-icons/react";
import { CompanyEmployee, Department } from "@/types/attendance";

export interface ErpDepartment {
  id: string;
  name: string;
  code: string;
  priority?: string;
}

export interface HolidayItem {
  id: string;
  date: string;
  name: string;
  days: number;
  rate: string;
}

export const DEFAULT_HOLIDAYS_2026: HolidayItem[] = [
  { id: "h-01", date: "01/01/2026", name: "Tết Dương Lịch 2026", days: 1, rate: "300% (Ngày lễ)" },
  { id: "h-02", date: "16/02/2026", name: "Tết Nguyên Đán (Ất Tỵ)", days: 5, rate: "300% (Ngày lễ)" },
  { id: "h-03", date: "26/04/2026", name: "Giỗ Tổ Hùng Vương", days: 1, rate: "300% (Ngày lễ)" },
  { id: "h-04", date: "30/04/2026", name: "Giải phóng Miền Nam", days: 1, rate: "300% (Ngày lễ)" },
  { id: "h-05", date: "01/05/2026", name: "Quốc tế Lao động", days: 1, rate: "300% (Ngày lễ)" },
  { id: "h-06", date: "02/09/2026", name: "Quốc Khánh", days: 2, rate: "300% (Ngày lễ)" },
  { id: "h-07", date: "21/11/2026", name: "Ngày thành lập công ty", days: 1, rate: "200% (Nghỉ riêng)" },
];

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
  { id: "dept-tech", name: "Phòng Kỹ Thuật", code: "KT-TECH", priority: "1.000000000" },
  { id: "dept-sales", name: "Phòng Kinh Doanh", code: "KD-SALES", priority: "2.000000000" },
  { id: "dept-acc", name: "Phòng Kế Toán - Tài Chính", code: "KT-FINANCE", priority: "3.000000000" },
  { id: "dept-hr", name: "Phòng Hành Chính - Nhân Sự", code: "HC-HR", priority: "4.000000000" },
];

const SAMPLE_POSITIONS = [
  "Nhân viên",
  "Kỹ sư phần mềm",
  "Trưởng Phòng Kỹ Thuật",
  "Kế toán trưởng",
  "Kế toán viên",
  "Trưởng phòng Hành chính",
  "Tổng Giám Đốc",
  "Phó Giám Đốc",
  "Chuyên viên nhân sự",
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
    birthDate: "1995-08-15",
    joinDate: "2026-10-01",
    leaveDate: "9990-12-31",
    isOvertimeEligible: true,
    biometricId: "4",
    biometricName: "Nguyen Thanh Trung",
    biometricPin: "1234",
    cardNumber: "0004928192",
    rolePermission: "EMPLOYEE",
    idCardNumber: "001295018294",
    idCardDate: "2021-05-10",
    idCardPlace: "Cục CS QLHC về TTXH",
    phone: "0971923110",
    email: "nv004@company.local",
    address: "Hà Nội, Việt Nam",
    hometown: "Hà Nội",
    bankName: "Vietcombank (VCB)",
    bankAccountNumber: "0011001234567",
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
        gender: resolveEmployeeGender(emp, idx),
        birthDate: "1995-01-01",
        joinDate: emp.created_at ? emp.created_at.slice(0, 10) : "2020-01-01",
        leaveDate: "9990-12-31",
        isOvertimeEligible: true,
        biometricId: String(idx + 1),
        biometricName: emp.full_name,
        biometricPin: "1234",
        cardNumber: `000${String(idx + 1).padStart(7, "0")}`,
        rolePermission: emp.role || "Nhân viên",
        idCardNumber: `001195${String(idx + 1).padStart(6, "0")}`,
        idCardDate: "2021-01-01",
        idCardPlace: "Cục CS QLHC về TTXH",
        phone: emp.phone || emp.phoneNumber || "",
        email: emp.email || "",
        address: "Hà Nội, Việt Nam",
        hometown: "Hà Nội",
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
          gender: resolveEmployeeGender(emp, idx),
          birthDate: "1995-01-01",
          joinDate: emp.created_at ? emp.created_at.slice(0, 10) : "2020-01-01",
          leaveDate: "9990-12-31",
          isOvertimeEligible: true,
          biometricId: String(idx + 1),
          biometricName: emp.full_name,
          biometricPin: "1234",
          cardNumber: `000${String(idx + 1).padStart(7, "0")}`,
          rolePermission: emp.role || "Nhân viên",
          idCardNumber: `001195${String(idx + 1).padStart(6, "0")}`,
          idCardDate: "2021-01-01",
          idCardPlace: "Cục CS QLHC về TTXH",
          phone: emp.phone || emp.phoneNumber || "",
          email: emp.email || "",
          address: "Hà Nội, Việt Nam",
          hometown: "Hà Nội",
          bankName: emp.bankName || emp.bank_name || "",
          bankAccountNumber: emp.bankAccountNumber || emp.bank_account_number || "",
          bankAccountName: emp.bankAccountName || emp.bank_account_name || "",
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
          priority: `${(idx + 1).toFixed(9)}`,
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
  const [deptPriorityInput, setDeptPriorityInput] = useState<string>("1.000000000");
  const [isCreatingNewDept, setIsCreatingNewDept] = useState<boolean>(false);
  const [deptTreeExpanded, setDeptTreeExpanded] = useState<boolean>(true);
  const [isSavingDept, setIsSavingDept] = useState<boolean>(false);

  // State chuyên biệt cho phân hệ "Khai báo chức vụ" (media_1790721523729.png)
  const [positions, setPositions] = useState<string[]>(SAMPLE_POSITIONS);
  const [selectedPosition, setSelectedPosition] = useState<string>("Nhân viên");
  const [positionNameInput, setPositionNameInput] = useState<string>("Nhân viên");
  const [isCreatingNewPosition, setIsCreatingNewPosition] = useState<boolean>(false);
  const [isSavingPosition, setIsSavingPosition] = useState<boolean>(false);

  // 2. Nhân viên đang được chọn (mặc định NV004) và trạng thái hiển thị bảng chi tiết (Master-Detail)
  const [selectedId, setSelectedId] = useState<string>(
    employeeList.find((e) => e.code === "NV004")?.id || employeeList[0]?.id || "6134cc45-f819-4926-b44e-4c64434c0c5c"
  );
  // Danh sách ID nhân sự được tick chọn trên bảng dữ liệu (Bulk Selection)
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDetailOpen, setIsDetailOpen] = useState<boolean>(true);
  const [isExcelDropdownOpen, setIsExcelDropdownOpen] = useState<boolean>(false);
  const excelDropdownRef = useRef<HTMLDivElement>(null);

  // 3. Bộ lọc Tree view phòng ban bên trái
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string | null>(null);
  const [treeSearch, setTreeSearch] = useState("");
  const [expandedNodes, setExpandedNodes] = useState<{ [key: string]: boolean }>({
    root: true,
    "dept-tech": true,
    "dept-sales": true,
    "dept-acc": true,
    "dept-hr": true,
  });

  // 4. Form State (Lý lịch & Thông tin chấm công)
  const selectedEmp = useMemo(() => {
    return employeeList.find((e) => e.id === selectedId) || employeeList[0];
  }, [employeeList, selectedId]);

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
  const [formBankName, setFormBankName] = useState("");
  const [formBankAccountNumber, setFormBankAccountNumber] = useState("");
  const [formBankAccountName, setFormBankAccountName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Đồng bộ form khi đổi nhân viên được chọn
  useEffect(() => {
    if (selectedEmp) {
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
      setFormBankName(selectedEmp.bankName || "");
      setFormBankAccountNumber(selectedEmp.bankAccountNumber || "");
      setFormBankAccountName(selectedEmp.bankAccountName || "");
      setAvatarPreview(selectedEmp.avatarUrl || null);
    }
  }, [selectedEmp]);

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

  // 6. Quản lý các Modal chức năng trên Ribbon Bar
  const [activeModal, setActiveModal] = useState<
    | "company"
    | "position"
    | "department"
    | "holidays"
    | "weekends"
    | "datasource"
    | "auth"
    | "transferDept"
    | "importExcel"
    | null
  >(null);

  // Dữ liệu cấu hình công ty
  const [companyInfo, setCompanyInfo] = useState({
    name: "CÔNG TY CỔ PHẦN CÔNG NGHỆ VÀ THUẾ VIETTAX",
    taxCode: "0109988776",
    address: "Tầng 12, Tòa nhà TAS Building, Số 28 Liễu Giai, Ba Đình, Hà Nội",
    phone: "024.3789.9999",
    representative: "Ban Giám Đốc",
    email: "contact@viettax.vn",
  });

  // Dữ liệu ngày lễ 2026 (Khai Báo Danh Mục Ngày Lễ & Nghỉ Bù Năm 2026)
  const [holidays, setHolidays] = useState<HolidayItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("erp_holidays_2026");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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
  const [holidayFormName, setHolidayFormName] = useState("");
  const [holidayFormDays, setHolidayFormDays] = useState(1);
  const [holidayFormRate, setHolidayFormRate] = useState("300% (Ngày lễ)");

  const handleResetNationalHolidays = () => {
    saveHolidaysState(DEFAULT_HOLIDAYS_2026);
    setIsAddingHoliday(false);
    setEditingHoliday(null);
    showToast("Đã nạp danh mục ngày nghỉ Lễ Quốc Gia 2026 theo Bộ Luật Lao Động!", "success");
  };

  const handleOpenAddHoliday = () => {
    setEditingHoliday(null);
    setHolidayFormDate("");
    setHolidayFormName("");
    setHolidayFormDays(1);
    setHolidayFormRate("300% (Ngày lễ)");
    setIsAddingHoliday(true);
  };

  const handleOpenEditHoliday = (item: HolidayItem) => {
    setEditingHoliday(item);
    setHolidayFormDate(item.date);
    setHolidayFormName(item.name);
    setHolidayFormDays(item.days);
    setHolidayFormRate(item.rate);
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
    if (editingHoliday) {
      const updated = holidays.map((h) =>
        h.id === editingHoliday.id
          ? {
              ...h,
              date: holidayFormDate.trim(),
              name: holidayFormName.trim(),
              days: Number(holidayFormDays) || 1,
              rate: holidayFormRate,
            }
          : h
      );
      saveHolidaysState(updated);
      showToast(`Đã cập nhật dịp lễ "${holidayFormName.trim()}"!`, "success");
    } else {
      const newItem: HolidayItem = {
        id: `h-${Date.now()}`,
        date: holidayFormDate.trim(),
        name: holidayFormName.trim(),
        days: Number(holidayFormDays) || 1,
        rate: holidayFormRate,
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

  // Dữ liệu ngày cuối tuần
  const [weekendConfig, setWeekendConfig] = useState({
    saturdayMorningWork: true,
    saturdayAfternoonWork: false,
    sundayOff: true,
  });

  // ==========================================================================
  // XỬ LÝ NGHIỆP VỤ CRUD
  // ==========================================================================
  // A. Tạo mới (làm trống form, sinh mã tự động)
  const handleAddNew = () => {
    const nextNum = employeeList.length + 1;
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
    setAvatarPreview(null);

    // Bỏ chọn dòng để biểu thị trạng thái đang thêm mới và mở form chi tiết
    setSelectedId("");
    setIsDetailOpen(true);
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

    const isExisting = employeeList.some((e) => e.id === selectedId);
    const finalUsername = formUsername.trim().toLowerCase() || formCode.trim().toLowerCase();
    const finalPassword = formPassword.trim() || "123456";
    const finalLeaveDate = formIsCurrentlyWorking ? "9990-12-31" : (formLeaveDate.trim() || "9990-12-31");

    if (isExisting) {
      // Cập nhật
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
            avatarUrl: avatarPreview || e.avatarUrl,
          };
        }
        return e;
      });

      setEmployeeList(updatedList);
      showToast(`Đã lưu cập nhật thông tin nhân viên ${formFullName}!`);

      if (onSaveEmployee) {
        onSaveEmployee({
          id: selectedId,
          username: finalUsername,
          password: finalPassword,
          employee_code: formCode.trim(),
          full_name: formFullName.trim(),
          department: formDept,
          position: formPosition,
          phone: formPhone.trim(),
          email: formEmail.trim() || `${finalUsername}@company.local`,
          bankName: formBankName.trim(),
          bank_name: formBankName.trim(),
          bankAccountNumber: formBankAccountNumber.trim(),
          bank_account_number: formBankAccountNumber.trim(),
          bankAccountName: formBankAccountName.trim(),
          bank_account_name: formBankAccountName.trim(),
          role: formRolePermission === "Kế toán" || formRolePermission === "ACCOUNTANT" ? "ACCOUNTANT" : formRolePermission === "Trưởng phòng" ? "DEPARTMENT_HEAD" : "EMPLOYEE",
        });
      }
    } else {
      // Tạo mới với UUID chuẩn PostgreSQL cho Supabase
      const newId = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function" 
        ? crypto.randomUUID() 
        : `e0000000-0000-4000-8000-${String(Date.now()).padStart(12, "0").slice(-12)}`;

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
        avatarUrl: avatarPreview || undefined,
      };

      setEmployeeList([newEmp, ...employeeList]);
      setSelectedId(newId);
      showToast(`Đã thêm thành công nhân viên ${formFullName}!`);

      if (onSaveEmployee) {
        onSaveEmployee({
          id: newId,
          username: finalUsername,
          password: finalPassword,
          employee_code: formCode.trim(),
          full_name: formFullName.trim(),
          department: formDept,
          position: formPosition,
          phone: formPhone.trim(),
          email: formEmail.trim() || `${finalUsername}@company.local`,
          bankName: formBankName.trim(),
          bank_name: formBankName.trim(),
          bankAccountNumber: formBankAccountNumber.trim(),
          bank_account_number: formBankAccountNumber.trim(),
          bankAccountName: formBankAccountName.trim(),
          bank_account_name: formBankAccountName.trim(),
          role: formRolePermission === "Kế toán" || formRolePermission === "ACCOUNTANT" ? "ACCOUNTANT" : formRolePermission === "Trưởng phòng" ? "DEPARTMENT_HEAD" : "EMPLOYEE",
        });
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

    const nextList = employeeList.filter((e) => !targetIds.includes(e.id));
    setEmployeeList(nextList);
    setSelectedIds([]);
    if (targetIds.includes(selectedId)) {
      setSelectedId(nextList[0]?.id || "");
    }
    showToast(`Đã xóa thành công ${targetIds.length} nhân sự!`);

    if (onDeleteEmployee) {
      for (const id of targetIds) {
        onDeleteEmployee(id);
      }
    }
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
  // 1. Chọn bộ phận từ cây
  const handleSelectDept = (dept: ErpDepartment) => {
    setIsCreatingNewDept(false);
    setSelectedDeptId(dept.id);
    setDeptNameInput(dept.name);
    setDeptPriorityInput(dept.priority || "1.000000000");
  };

  // 2. Tạo mới bộ phận
  const handleDeptNew = () => {
    setIsCreatingNewDept(true);
    setSelectedDeptId("");
    setDeptNameInput("");
    const nextPriority = `${(departments.length + 1).toFixed(9)}`;
    setDeptPriorityInput(nextPriority);
    showToast("Đã chuẩn bị form tạo bộ phận mới. Nhập Tên và bấm Lưu.");
  };

  // 3. Lưu bộ phận (Đổi tên hoặc Thêm mới)
  const handleDeptSave = async () => {
    const trimmedName = deptNameInput.trim();
    if (!trimmedName) {
      showToast("Vui lòng nhập tên bộ phận!", "error");
      return;
    }

    setIsSavingDept(true);
    try {
      if (isCreatingNewDept) {
        const newId = `dept-${Date.now()}`;
        const code = trimmedName.slice(0, 3).toUpperCase();
        const newDept: ErpDepartment = {
          id: newId,
          name: trimmedName,
          code,
          priority: deptPriorityInput || `${(departments.length + 1).toFixed(9)}`,
        };

        // Gửi API tạo mới
        try {
          await fetch("/api/departments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "create",
              name: trimmedName,
              code,
            }),
          });
        } catch (err) {
          console.warn("API create dept warning:", err);
        }

        setDepartments((prev) => [...prev, newDept]);
        setSelectedDeptId(newId);
        setIsCreatingNewDept(false);
        showToast(`Đã thêm thành công bộ phận: "${trimmedName}"!`);
      } else {
        const currentDept = departments.find((d) => d.id === selectedDeptId);
        if (!currentDept) {
          showToast("Vui lòng chọn bộ phận cần đổi tên!", "error");
          setIsSavingDept(false);
          return;
        }

        const oldName = currentDept.name;

        // Gửi API đổi tên bộ phận
        try {
          await fetch("/api/departments", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "rename",
              deptId: currentDept.id,
              newName: trimmedName,
            }),
          });
        } catch (err) {
          console.warn("API rename dept warning:", err);
        }

        // Cập nhật danh sách phòng ban
        setDepartments((prev) =>
          prev.map((d) =>
            d.id === currentDept.id
              ? { ...d, name: trimmedName, priority: deptPriorityInput }
              : d
          )
        );

        // Đồng bộ đổi tên phòng ban cho toàn bộ nhân viên thuộc phòng ban này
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

        setDeptNameInput(trimmedName);

        showToast(`Đã lưu thay đổi tên bộ phận: "${oldName}" ➔ "${trimmedName}"!`);
      }
    } catch (error: unknown) {
      showToast(`Lỗi khi lưu bộ phận: ${(error instanceof Error ? error.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingDept(false);
    }
  };

  // 4. Xóa bộ phận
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

    if (!confirm(`Bạn có chắc chắn muốn xóa bộ phận "${currentDept.name}"?`)) {
      return;
    }

    setIsSavingDept(true);
    try {
      try {
        await fetch("/api/departments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "delete",
            deptId: currentDept.id,
          }),
        });
      } catch (err) {
        console.warn("API delete dept warning:", err);
      }

      const nextList = departments.filter((d) => d.id !== currentDept.id);
      setDepartments(nextList);
      const fallback = nextList[0];
      if (fallback) {
        setSelectedDeptId(fallback.id);
        setDeptNameInput(fallback.name);
        setDeptPriorityInput(fallback.priority || "1.000000000");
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
    showToast("Đã đóng tab Khai báo bộ phận và quay về Nhân viên");
  };

  // ==========================================================================
  // XỬ LÝ NGHIỆP VỤ KHAI BÁO CHỨC VỤ (media_1790721523729.png)
  // ==========================================================================
  // 1. Chọn chức vụ từ bảng STT & Chức vụ
  const handleSelectPosition = (pos: string) => {
    setIsCreatingNewPosition(false);
    setSelectedPosition(pos);
    setPositionNameInput(pos);
  };

  // 2. Tạo mới chức vụ
  const handlePositionNew = () => {
    setIsCreatingNewPosition(true);
    setSelectedPosition("");
    setPositionNameInput("");
    showToast("Đã chuẩn bị form tạo chức vụ mới. Nhập Tên và bấm Lưu.");
  };

  // 3. Lưu chức vụ (Thêm mới hoặc Đổi tên chức vụ)
  const handlePositionSave = () => {
    const trimmed = positionNameInput.trim();
    if (!trimmed) {
      showToast("Vui lòng nhập tên chức vụ!", "error");
      return;
    }

    setIsSavingPosition(true);
    try {
      if (isCreatingNewPosition) {
        if (positions.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
          showToast(`Chức vụ "${trimmed}" đã tồn tại!`, "error");
          setIsSavingPosition(false);
          return;
        }
        const nextList = [...positions, trimmed];
        setPositions(nextList);
        setSelectedPosition(trimmed);
        setIsCreatingNewPosition(false);
        showToast(`Đã thêm mới chức vụ "${trimmed}" thành công!`);
      } else {
        // Cập nhật tên chức vụ cũ sang tên mới
        const oldPos = selectedPosition;
        if (!oldPos) {
          showToast("Vui lòng chọn chức vụ cần sửa!", "error");
          setIsSavingPosition(false);
          return;
        }
        if (oldPos !== trimmed) {
          const nextList = positions.map((p) => (p === oldPos ? trimmed : p));
          setPositions(nextList);

          // Tự động đồng bộ toàn bộ nhân sự đang giữ chức vụ cũ
          setEmployeeList((prev) =>
            prev.map((emp) => (emp.position === oldPos ? { ...emp, position: trimmed } : emp))
          );
          if (formPosition === oldPos) {
            setFormPosition(trimmed);
          }
          setSelectedPosition(trimmed);
          showToast(`Đã đổi tên chức vụ từ "${oldPos}" thành "${trimmed}" thành công!`);
        } else {
          showToast(`Chức vụ "${trimmed}" đã được cập nhật.`);
        }
      }
    } catch (err: unknown) {
      showToast(`Lỗi khi lưu chức vụ: ${(err instanceof Error ? err.message : undefined) || "Không xác định"}`, "error");
    } finally {
      setIsSavingPosition(false);
    }
  };

  // 4. Xóa chức vụ
  const handlePositionDelete = () => {
    if (!selectedPosition) {
      showToast("Vui lòng chọn chức vụ cần xóa!", "error");
      return;
    }

    const assignedCount = employeeList.filter((e) => e.position === selectedPosition).length;
    const confirmMsg =
      assignedCount > 0
        ? `Có ${assignedCount} nhân viên đang giữ chức vụ "${selectedPosition}". Bạn có chắc chắn muốn xóa chức vụ này?`
        : `Bạn có chắc chắn muốn xóa chức vụ "${selectedPosition}"?`;

    if (!confirm(confirmMsg)) return;

    setIsSavingPosition(true);
    try {
      const nextList = positions.filter((p) => p !== selectedPosition);
      setPositions(nextList);
      const fallback = nextList[0] || "";
      setSelectedPosition(fallback);
      setPositionNameInput(fallback);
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
      const res = await fetch("/api/departments");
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
    <div className="w-full flex-1 min-h-0 h-full flex flex-col rounded-t-2xl rounded-b-none border border-b-0 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden font-sans text-slate-800 dark:text-slate-100 transition-colors">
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
            <House size={16} weight="duotone" />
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
              <IdentificationBadge size={16} weight="duotone" />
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
              <UsersThree size={16} weight="duotone" />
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
            <User size={16} weight="duotone" />
          </div>
          <span>Nhân viên</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 shrink-0"></div>

        {/* Nút 5: Khai báo ngày lễ */}
        <button
          type="button"
          onClick={() => setActiveModal("holidays")}
          className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <div className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white flex items-center justify-center transition-colors">
            <CalendarPlus size={16} weight="duotone" />
          </div>
          <span>Khai báo ngày lễ</span>
        </button>

        {/* Nút 6: Chọn ngày cuối tuần */}
        <button
          type="button"
          onClick={() => setActiveModal("weekends")}
          className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <div className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white flex items-center justify-center transition-colors">
            <CalendarCheck size={16} weight="duotone" />
          </div>
          <span>Ngày cuối tuần</span>
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1 shrink-0"></div>

        {/* Nút 7: Chọn dữ liệu */}
        <button
          type="button"
          onClick={() => setActiveModal("datasource")}
          className="group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800/80 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <div className="size-7 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 group-hover:bg-slate-200/70 dark:group-hover:bg-slate-700 group-hover:text-slate-900 dark:group-hover:text-white flex items-center justify-center transition-colors">
            <Database size={16} weight="duotone" />
          </div>
          <span>Nguồn dữ liệu</span>
        </button>
      </div>


      {/* ========================================================================= */}
      {/* 3. KHUNG LÀM VIỆC CHÍNH (CỘT TRÁI CỐ ĐỊNH + NỘI DUNG THEO TAB ĐANG MỞ)     */}
      {/* ========================================================================= */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-900/60 overflow-hidden">
        
        {/* ===================================================================== */}
        {/* CỘT TRÁI CỐ ĐỊNH: CÂY TỔ CHỨC PHÒNG BAN & NHÂN SỰ (media_1790721652306.png) */}
        {/* Luôn luôn hiển thị cố định ở TẤT CẢ các mục để nhà quản lý dễ dàng     */}
        {/* thấy và nắm bắt cấu trúc toàn bộ công ty                                */}
        {/* ===================================================================== */}
        <div className="w-full lg:w-72 lg:min-w-[260px] lg:max-w-[290px] 2xl:w-80 2xl:min-w-[280px] 2xl:max-w-[320px] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 flex flex-col h-full overflow-hidden shrink-0 select-none text-xs">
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
                            isDeptActiveInDeptTab
                              ? "bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-200 font-semibold border-l-2 border-blue-600 rounded-l-none"
                              : isDeptSelectedFilter
                              ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold border-l-2 border-amber-500 rounded-l-none"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          {isDeptExpanded ? <CaretDown size={11} weight="bold" /> : <CaretRight size={11} weight="bold" />}
                          {isDeptExpanded ? (
                            <FolderOpen size={15} weight="duotone" className="text-amber-500 shrink-0" />
                          ) : (
                            <Folder size={15} weight="duotone" className="text-amber-500 shrink-0" />
                          )}
                          <span className="truncate">{dept.name}</span>
                          <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                            {deptEmps.length}
                          </span>
                        </div>

                        {/* Danh sách nhân viên trong phòng */}
                        {isDeptExpanded && (
                          <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                            {deptEmps.length === 0 ? (
                              <p className="text-[10px] text-slate-400 italic py-1 px-2">Chưa có nhân viên</p>
                            ) : (
                              deptEmps.map((emp) => {
                                const isEmpActive = emp.id === selectedId;
                                return (
                                  <div
                                    key={emp.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (emp.id === selectedId && isDetailOpen && activeMainTab === "nhan-vien") {
                                        setIsDetailOpen(false);
                                      } else {
                                        setSelectedId(emp.id);
                                        if (activeMainTab === "nhan-vien") {
                                          setIsDetailOpen(true);
                                        }
                                      }
                                      if (activeMainTab === "khai-bao-chuc-vu" && emp.position) {
                                        handleSelectPosition(emp.position);
                                      }
                                    }}
                                    className={`flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-all ${
                                      isEmpActive
                                        ? "bg-blue-600 text-white font-medium shadow-xs"
                                        : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                    }`}
                                  >
                                    <User size={13} weight="duotone" className={isEmpActive ? "text-white shrink-0" : "text-slate-400 shrink-0"} />
                                    <span className="truncate">
                                      {emp.code} - {emp.fullName}
                                    </span>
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

        {/* ===================================================================== */}
        {/* KHU VỰC PHẢI: NỘI DUNG THEO TAB ĐANG CHỌN                            */}
        {/* ===================================================================== */}
        <div className="flex-1 min-h-0 flex flex-col h-full overflow-hidden bg-white dark:bg-slate-900">
          {activeMainTab === "khai-bao-chuc-vu" ? (
            /* GIAO DIỆN KHAI BÁO CHỨC VỤ HIỆN ĐẠI (CHUẨN SAAS MASTER-DETAIL) */
            <div className="flex flex-col md:flex-row h-full bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden">
              {/* BẢNG DANH SÁCH CHỨC VỤ (CỘT TRÁI) */}
              <div className="w-full md:w-80 md:min-w-[300px] md:max-w-[360px] border-r border-slate-200 dark:border-slate-800 flex flex-col bg-white dark:bg-slate-900 select-none text-xs shrink-0 h-full">
                {/* Header danh sách */}
                <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs shrink-0">
                  <div className="flex items-center gap-2">
                    <IdentificationBadge size={16} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                    <span>Danh sách chức vụ</span>
                  </div>
                  <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    {positions.length} chức vụ
                  </span>
                </div>

                {/* Tiêu đề cột */}
                <div className="flex items-center h-7 bg-slate-100/70 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase tracking-wider shrink-0">
                  <div className="w-12 h-full flex items-center justify-center border-r border-slate-200 dark:border-slate-800 font-mono">
                    STT
                  </div>
                  <div className="flex-1 h-full flex items-center px-3">
                    Tên chức vụ
                  </div>
                </div>

                {/* Các hàng dữ liệu chức vụ */}
                <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-900">
                  {positions.map((pos, idx) => {
                    const isSelected = pos === selectedPosition && !isCreatingNewPosition;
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
                        <div className="w-11 h-full flex items-center justify-center font-mono text-[11px] text-slate-400">
                          {idx + 1}
                        </div>
                        <div className="flex-1 h-full flex items-center px-2 truncate">
                          {pos}
                        </div>
                        {isSelected && (
                          <span className="mr-2 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* KHU VỰC THAO TÁC & BIỂU MẪU (BÊN PHẢI) */}
              <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-6 flex flex-col justify-start h-full overflow-y-auto">
                {/* Toolbar thao tác */}
                <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs self-start">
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
                    disabled={isSavingPosition}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                  >
                    <Trash size={14} weight="duotone" />
                    <span>Xóa</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePositionExit}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <DoorOpen size={14} weight="duotone" />
                    <span>Đóng tab</span>
                  </button>
                </div>

                {/* Form Card nhập liệu chức vụ */}
                <div className="mt-6 max-w-lg bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                  <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                    <IdentificationBadge size={20} weight="duotone" className="text-amber-600 dark:text-amber-400" />
                    <div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                        {isCreatingNewPosition ? "Thêm mới chức vụ" : "Chỉnh sửa chức vụ"}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Chức vụ sẽ được đồng bộ và cập nhật danh sách chọn cho toàn bộ nhân sự.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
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
                        placeholder="Ví dụ: Kế toán viên, Trưởng phòng..."
                        className="w-full h-9 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 transition-all shadow-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Footer status */}
                <div className="mt-auto pt-6 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>
                    {isCreatingNewPosition
                      ? "Chế độ tạo mới: Nhập tên chức vụ và bấm Lưu để thêm vào hệ thống."
                      : `Đang chọn chức vụ: "${positionNameInput}". Sửa tên trực tiếp và bấm Lưu để cập nhật toàn bộ nhân sự liên quan.`}
                  </span>
                </div>
              </div>
            </div>
          ) : activeMainTab === "khai-bao-bo-phan" ? (
            /* GIAO DIỆN KHAI BÁO BỘ PHẬN HIỆN ĐẠI */
            <div className="flex-1 bg-slate-50/50 dark:bg-slate-900/60 p-6 flex flex-col justify-start h-full overflow-y-auto">
              {/* Toolbar thao tác */}
              <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs self-start">
                <button
                  type="button"
                  onClick={handleDeptNew}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-850 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 active:scale-[0.98] transition-all cursor-pointer text-xs font-medium shadow-2xs"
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
                  disabled={isSavingDept}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/60 bg-white dark:bg-slate-850 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs disabled:opacity-50"
                >
                  <Trash size={14} weight="duotone" />
                  <span>Xóa</span>
                </button>

                <button
                  type="button"
                  onClick={handleDeptExit}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer"
                >
                  <DoorOpen size={14} weight="duotone" />
                  <span>Đóng tab</span>
                </button>
              </div>

              {/* Form Card nhập liệu bộ phận */}
              <div className="mt-6 max-w-lg bg-white dark:bg-slate-850 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
                <div className="flex items-center gap-2 pb-3 mb-4 border-b border-slate-100 dark:border-slate-800">
                  <UsersThree size={20} weight="duotone" className="text-teal-600 dark:text-teal-400" />
                  <div>
                    <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      {isCreatingNewDept ? "Thêm mới Bộ phận / Phòng ban" : "Chỉnh sửa Bộ phận / Phòng ban"}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Quản lý tên phòng ban và thứ tự hiển thị trên cây cơ cấu tổ chức.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Tên bộ phận <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={deptNameInput}
                      onChange={(e) => setDeptNameInput(e.target.value)}
                      placeholder="Ví dụ: Phòng Kế toán, Phòng Kỹ thuật..."
                      className="w-full h-9 px-3 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all shadow-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Mức ưu tiên sắp xếp
                    </label>
                    <div className="relative flex items-center max-w-[200px]">
                      <input
                        type="text"
                        value={deptPriorityInput}
                        onChange={(e) => setDeptPriorityInput(e.target.value)}
                        className="w-full h-9 px-3 pr-10 text-xs font-mono bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-all shadow-xs"
                      />
                      <div className="absolute right-1 top-1 bottom-1 flex flex-col justify-center">
                        <button
                          type="button"
                          onClick={() => {
                            const num = parseFloat(deptPriorityInput) || 0;
                            setDeptPriorityInput((num + 1).toFixed(9));
                          }}
                          className="h-3.5 px-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                        >
                          <CaretUp size={10} weight="bold" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const num = parseFloat(deptPriorityInput) || 0;
                            setDeptPriorityInput(Math.max(0, num - 1).toFixed(9));
                          }}
                          className="h-3.5 px-1 hover:bg-slate-200 dark:hover:bg-slate-700 rounded flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
                        >
                          <CaretDown size={10} weight="bold" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer status */}
              <div className="mt-auto pt-6 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>
                  {isCreatingNewDept
                    ? "Chế độ tạo mới: Nhập Tên bộ phận và bấm Lưu để thêm vào cơ cấu tổ chức."
                    : `Đang chọn bộ phận: "${deptNameInput}". Sửa tên trực tiếp và bấm Lưu để cập nhật toàn công ty.`}
                </span>
              </div>
            </div>
          ) : (
            /* GIAO DIỆN NHÂN VIÊN: BẢNG LƯỚI & LÝ LỊCH CHI TIẾT (CỐ ĐỊNH Ở ĐÁY) */
            <div className="flex-1 min-h-0 flex flex-col h-full overflow-hidden bg-white dark:bg-slate-900">
          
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
                <FileSpreadsheet size={14} weight="duotone" className="text-emerald-600 dark:text-emerald-400" />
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
          <div className={`overflow-auto bg-slate-50/50 dark:bg-slate-950/50 scrollbar-thin flex-1 min-h-[220px] ${isDetailOpen ? "border-b border-slate-200 dark:border-slate-800" : ""}`}>
            <table className="w-full text-left text-xs border-collapse bg-white dark:bg-slate-900">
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
                          if (emp.id === selectedId && isDetailOpen) {
                            setIsDetailOpen(false);
                          } else {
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
              <div className="shrink-0 max-h-[195px] sm:max-h-[210px] xl:max-h-[225px] p-2 bg-slate-50/70 dark:bg-slate-900/90 backdrop-blur-sm border-t border-slate-200/80 dark:border-slate-800 overflow-y-auto shadow-inner scrollbar-thin">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2 sm:gap-2.5">
                  {/* Cột A: Khung Ảnh Nhân Viên (2 cột) */}
                  <div className="md:col-span-2 flex flex-col items-center justify-between p-2 bg-white dark:bg-slate-850 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs h-fit">
                    <div className="w-full h-20 rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 flex flex-col items-center justify-center overflow-hidden relative group">
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Ảnh nhân viên"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-slate-400 gap-1 p-1 text-center">
                          <User size={24} weight="duotone" className="text-slate-400 dark:text-slate-500" />
                          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">Ảnh nhân viên</span>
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
                      className="w-full mt-1 text-[10px] py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 font-medium transition-colors flex items-center justify-center gap-1 cursor-pointer shadow-2xs active:scale-[0.98]"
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
                      {/* Cột B: LÝ LỊCH NHÂN VIÊN (5 cột) */}
                      <div className="md:col-span-5 flex flex-col rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-850 overflow-hidden shadow-2xs">
                        {/* Header card */}
                        <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5">
                          <IdentificationBadge size={15} weight="duotone" className="text-slate-600 dark:text-slate-400" />
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            Lý lịch nhân viên
                          </span>
                        </div>
                        
                        {/* Các trường nhập liệu lý lịch */}
                        <div className="p-2 space-y-1.5 text-xs">
                          {/* Mã NV */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Mã NV:
                            </label>
                            <input
                              type="text"
                              value={formCode}
                              onChange={(e) => setFormCode(e.target.value)}
                              placeholder="NV001"
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-mono font-bold focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 transition-all shadow-2xs"
                            />
                          </div>

                          {/* Họ tên */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Họ tên:
                            </label>
                            <input
                              type="text"
                              value={formFullName}
                              onChange={(e) => setFormFullName(e.target.value)}
                              placeholder="Nhập họ và tên..."
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-medium focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 dark:focus:border-slate-500 transition-all shadow-2xs"
                            />
                          </div>

                          {/* Bộ phận */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Bộ phận:
                            </label>
                            <select
                              value={formDept}
                              onChange={(e) => setFormDept(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 transition-all shadow-2xs"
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
                          </div>

                          {/* Chức vụ */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Chức vụ:
                            </label>
                            <select
                              value={formPosition}
                              onChange={(e) => setFormPosition(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 dark:focus:ring-white/10 focus:border-slate-400 transition-all shadow-2xs"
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

                          {/* Ngày sinh & Giới tính */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Ngày sinh:
                            </label>
                            <input
                              type="date"
                              value={formBirthDate}
                              onChange={(e) => setFormBirthDate(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <div className="flex items-center gap-3 pl-2 text-xs">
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

                          {/* Ngày vào & Ngày ra */}
                          <div className="flex items-center gap-2">
                            <label className="w-16 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Ngày vào:
                            </label>
                            <input
                              type="date"
                              value={formJoinDate}
                              onChange={(e) => setFormJoinDate(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="text-xs font-medium text-slate-500 pl-1 shrink-0">
                              Ngày ra:
                            </label>
                            {formIsCurrentlyWorking ? (
                              <input
                                type="text"
                                readOnly
                                value=""
                                placeholder="Đang làm việc"
                                className="w-24 h-7 px-2 text-xs rounded-lg bg-slate-100/70 dark:bg-slate-800/50 border border-dashed border-emerald-300 dark:border-emerald-700/60 text-emerald-600 dark:text-emerald-400 text-center font-medium placeholder:text-emerald-600 dark:placeholder:text-emerald-400 select-none shadow-2xs cursor-default"
                                title="Nhân viên đang làm việc (bỏ chọn 'Đang làm việc' bên dưới để nhập ngày nghỉ việc)"
                              />
                            ) : (
                              <input
                                type="date"
                                value={formLeaveDate}
                                onChange={(e) => setFormLeaveDate(e.target.value)}
                                className="w-28 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-rose-300 dark:border-rose-800 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/20 shadow-2xs"
                              />
                            )}
                          </div>

                          {/* Checkbox Đang làm việc & Làm thêm giờ */}
                          <div className="pt-0.5 flex flex-wrap items-center gap-4">
                            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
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

                            <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={formIsOvertimeEligible}
                                onChange={(e) => setFormIsOvertimeEligible(e.target.checked)}
                                className="rounded border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:ring-slate-900"
                              />
                              <span>Nhân viên được tính làm thêm giờ (Overtime)</span>
                            </label>
                          </div>
                        </div>
                      </div>

                      {/* Cột C: THÔNG TIN CHẤM CÔNG & TÀI KHOẢN (5 cột) */}
                      <div className="md:col-span-5 flex flex-col rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-850 overflow-hidden shadow-2xs">
                        {/* Header card */}
                        <div className="px-3 py-1.5 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <CalendarCheck size={15} weight="duotone" className="text-slate-600 dark:text-slate-400" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              Thông tin chấm công & Tài khoản
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                            Tài khoản đăng nhập
                          </span>
                        </div>

                        {/* Các trường thông tin chấm công */}
                        <div className="p-2 space-y-1.5 text-xs">
                          {/* Mã chấm công & CCCD */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Mã chấm công:
                            </label>
                            <input
                              type="text"
                              value={formBiometricId}
                              onChange={(e) => setFormBiometricId(e.target.value)}
                              className="w-18 h-7 px-2 text-center text-xs font-mono font-bold rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 shrink-0">
                              Số CCCD:
                            </label>
                            <input
                              type="text"
                              placeholder="001... (12 số CCCD)"
                              value={formIdCardNumber}
                              onChange={(e) => setFormIdCardNumber(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Tên chấm công & Ngày cấp */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Tên chấm công:
                            </label>
                            <input
                              type="text"
                              value={formBiometricName}
                              onChange={(e) => setFormBiometricName(e.target.value)}
                              placeholder="Nguyen Van B"
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 shrink-0">
                              Ngày cấp:
                            </label>
                            <input
                              type="text"
                              placeholder="dd/mm/yyyy"
                              value={formIdCardDate}
                              onChange={(e) => setFormIdCardDate(e.target.value)}
                              className="w-24 h-7 px-2 text-center text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Nơi cấp CCCD */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Nơi cấp:
                            </label>
                            <input
                              type="text"
                              value={formIdCardPlace}
                              onChange={(e) => setFormIdCardPlace(e.target.value)}
                              placeholder="Cục CSQLHC về TTXH"
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Tên đăng nhập & Mật khẩu */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Tên đăng nhập:
                            </label>
                            <input
                              type="text"
                              placeholder="nv001"
                              value={formUsername}
                              onChange={(e) => setFormUsername(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 shrink-0">
                              Mật khẩu:
                            </label>
                            <div className="w-30 relative flex items-center">
                              <input
                                type={showFormPassword ? "text" : "password"}
                                placeholder="123456"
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
                          </div>

                          {/* Điện thoại & Email */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Điện thoại:
                            </label>
                            <input
                              type="text"
                              placeholder="0912..."
                              value={formPhone}
                              onChange={(e) => setFormPhone(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                            <label className="text-xs font-medium text-slate-600 dark:text-slate-300 pl-1 shrink-0">
                              Email:
                            </label>
                            <input
                              type="email"
                              placeholder="example@gmail.com"
                              value={formEmail}
                              onChange={(e) => setFormEmail(e.target.value)}
                              className="w-36 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Nơi ở */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Nơi ở:
                            </label>
                            <input
                              type="text"
                              value={formAddress}
                              onChange={(e) => setFormAddress(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Nguyên quán */}
                          <div className="flex items-center gap-2">
                            <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                              Nguyên quán:
                            </label>
                            <input
                              type="text"
                              value={formHometown}
                              onChange={(e) => setFormHometown(e.target.value)}
                              className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                            />
                          </div>

                          {/* Tài khoản ngân hàng nhận lương & Tạm ứng EWA (Đồng bộ VietQR) */}
                          <div className="pt-1.5 mt-0.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 font-semibold text-[11px]">
                              <Bank size={14} weight="duotone" className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>Tài khoản ngân hàng (Nhận lương & VietQR 3 giây)</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                                Ngân hàng:
                              </label>
                              <input
                                type="text"
                                list="erp-bank-list"
                                placeholder="Vietcombank (VCB), MB Bank..."
                                value={formBankName}
                                onChange={(e) => setFormBankName(e.target.value)}
                                className="flex-1 h-7 px-2 text-xs rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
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

                            <div className="flex items-center gap-2">
                              <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                                Số tài khoản:
                              </label>
                              <input
                                type="text"
                                placeholder="0011001234567..."
                                value={formBankAccountNumber}
                                onChange={(e) => setFormBankAccountNumber(e.target.value)}
                                className="flex-1 h-7 px-2 text-xs font-mono font-medium rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                              />
                            </div>

                            <div className="flex items-center gap-2">
                              <label className="w-22 shrink-0 text-xs font-medium text-slate-600 dark:text-slate-300">
                                Tên chủ TK:
                              </label>
                              <input
                                type="text"
                                placeholder="NGUYEN VAN A"
                                value={formBankAccountName}
                                onChange={(e) => setFormBankAccountName(e.target.value.toUpperCase())}
                                className="flex-1 h-7 px-2 text-xs font-mono font-semibold uppercase rounded-lg bg-slate-50/50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 shadow-2xs"
                              />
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

                {/* Các nút hành động chính ở góc phải */}
                <div className="flex items-center gap-2">
                  {/* Nút Tạo mới */}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleAddNew}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                    >
                      <FilePlus size={14} weight="duotone" className="text-slate-500 dark:text-slate-400" />
                      <span>Tạo mới</span>
                    </button>
                  )}

                  {/* Nút Lưu */}
                  <button
                    type="button"
                    onClick={handleSave}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 text-xs font-semibold active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                  >
                    <FloppyDisk size={14} weight="duotone" />
                    <span>Lưu dữ liệu</span>
                  </button>

                  {/* Nút Xóa */}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-200 dark:hover:border-rose-900/60 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer shadow-2xs"
                    >
                      <Trash size={14} weight="duotone" />
                      <span>Xóa</span>
                    </button>
                  )}

                  {/* Nút Thoát */}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailOpen(false);
                      showToast("Đã đóng bảng chi tiết hồ sơ.");
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs font-medium active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <DoorOpen size={14} weight="duotone" />
                    <span>Thoát</span>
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
      
      {/* Modal 1: Thông tin công ty */}
      {activeModal === "company" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-blue-600 dark:text-blue-400">
                <House size={20} weight="duotone" />
                <span>Khai báo Thông tin Doanh nghiệp</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Tên công ty / Doanh nghiệp:</label>
                <input
                  type="text"
                  value={companyInfo.name}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Mã số thuế (MST):</label>
                  <input
                    type="text"
                    value={companyInfo.taxCode}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, taxCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                  />
                </div>
                <div>
                  <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Số điện thoại:</label>
                  <input
                    type="text"
                    value={companyInfo.phone}
                    onChange={(e) => setCompanyInfo({ ...companyInfo, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Địa chỉ trụ sở chính:</label>
                <input
                  type="text"
                  value={companyInfo.address}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Người đại diện pháp luật:</label>
                <input
                  type="text"
                  value={companyInfo.representative}
                  onChange={(e) => setCompanyInfo({ ...companyInfo, representative: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setActiveModal(null)}
                className="px-4 py-2 rounded-lg text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Đóng
              </button>
              <button
                onClick={() => {
                  setActiveModal(null);
                  showToast("Đã lưu thông tin công ty thành công!");
                }}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Lưu thông tin
              </button>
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
                <IdentificationBadge size={20} weight="duotone" />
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
                <UsersThree size={20} weight="duotone" />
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
              <div className="flex items-start gap-3">
                <div className="size-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs border border-emerald-200/60 dark:border-emerald-800/60 mt-0.5">
                  <CalendarPlus size={22} weight="duotone" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 leading-tight">
                    Khai Báo Danh Mục Ngày Lễ & Nghỉ Bù (Năm 2026)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Thiết lập các ngày nghỉ lễ hưởng nguyên lương và hệ số làm thêm giờ theo Luật LĐ
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Nút ⚡ Nạp lễ Quốc Gia */}
                <button
                  type="button"
                  onClick={handleResetNationalHolidays}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 transition-all cursor-pointer shadow-2xs active:scale-[0.98]"
                  title="Khôi phục danh sách các ngày lễ luật định của Quốc Gia năm 2026"
                >
                  <Lightning size={14} weight="fill" className="text-amber-500" />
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
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 uppercase tracking-wider">
                      {editingHoliday ? "Chỉnh sửa ngày lễ" : "Khai báo ngày lễ mới"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingHoliday(false);
                      setEditingHoliday(null);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700 dark:text-slate-400 cursor-pointer"
                  >
                    Hủy bỏ
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
                  {/* Ngày dịp lễ */}
                  <div className="sm:col-span-3 flex flex-col gap-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Mã / Ngày (dd/mm/yyyy):
                    </label>
                    <input
                      type="text"
                      placeholder="Ví dụ: 01/01/2026"
                      value={holidayFormDate}
                      onChange={(e) => setHolidayFormDate(e.target.value)}
                      required
                      className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  {/* Tên dịp lễ */}
                  <div className="sm:col-span-4 flex flex-col gap-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Tên dịp lễ:
                    </label>
                    <input
                      type="text"
                      placeholder="Ví dụ: Tết Trung Thu, Ngày thành lập..."
                      value={holidayFormName}
                      onChange={(e) => setHolidayFormName(e.target.value)}
                      required
                      className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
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
                      className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 font-mono text-center text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  {/* Hệ số lương đi làm */}
                  <div className="sm:col-span-3 flex flex-col gap-1">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Hệ số lương đi làm:
                    </label>
                    <select
                      value={holidayFormRate}
                      onChange={(e) => setHolidayFormRate(e.target.value)}
                      className="h-8 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                    >
                      <option value="300% (Ngày lễ)">300% (Ngày lễ)</option>
                      <option value="200% (Nghỉ riêng)">200% (Nghỉ riêng)</option>
                      <option value="150% (Ngày thường)">150% (Ngày thường)</option>
                      <option value="100% (Hưởng nguyên lương)">100% (Hưởng nguyên lương)</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingHoliday(false);
                      setEditingHoliday(null);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs cursor-pointer transition-all"
                  >
                    {editingHoliday ? "Lưu thay đổi" : "Thêm vào danh mục"}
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
                    <th className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-800 w-36">
                      MÃ / NGÀY
                    </th>
                    <th className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-800">
                      TÊN DỊP LỄ
                    </th>
                    <th className="px-3 py-2.5 border-r border-slate-200 dark:border-slate-800 text-center w-28">
                      SỐ NGÀY
                    </th>
                    <th className="px-4 py-2.5 border-r border-slate-200 dark:border-slate-800 w-52">
                      HỆ SỐ LƯƠNG ĐI LÀM
                    </th>
                    <th className="px-3 py-2.5 text-center w-28">
                      THAO TÁC
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  {holidays.map((h, idx) => {
                    const isHolidayRate300 = h.rate.includes("300%");
                    return (
                      <tr
                        key={h.id || idx}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-850/60 transition-colors group"
                      >
                        {/* 1. MÃ / NGÀY */}
                        <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-800 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="text-base leading-none">📅</span>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">{h.date}</span>
                          </div>
                        </td>

                        {/* 2. TÊN DỊP LỄ */}
                        <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-800 font-medium text-slate-900 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <span>{h.name}</span>
                          </div>
                        </td>

                        {/* 3. SỐ NGÀY */}
                        <td className="px-3 py-3 border-r border-slate-100 dark:border-slate-800 text-center whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {h.days} ngày
                          </span>
                        </td>

                        {/* 4. HỆ SỐ LƯƠNG ĐI LÀM */}
                        <td className="px-4 py-3 border-r border-slate-100 dark:border-slate-800 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border ${
                              isHolidayRate300
                                ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/80"
                                : "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800/80"
                            }`}>
                              <CheckSquare size={14} weight="fill" className={isHolidayRate300 ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"} />
                              <span>{h.rate}</span>
                            </span>
                          </div>
                        </td>

                        {/* 5. THAO TÁC */}
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Nút Sửa [✏️] */}
                            <button
                              type="button"
                              onClick={() => handleOpenEditHoliday(h)}
                              className="size-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-slate-600 hover:text-blue-600 dark:text-slate-300 dark:hover:text-blue-400 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
                              title={`Chỉnh sửa "${h.name}"`}
                            >
                              <PencilSimple size={14} weight="duotone" />
                            </button>

                            {/* Nút Xóa [🗑️] */}
                            <button
                              type="button"
                              onClick={() => handleDeleteHoliday(h.id, h.name)}
                              className="size-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 flex items-center justify-center transition-all cursor-pointer shadow-2xs"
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

            {/* 5. Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-850/90 text-xs">
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 text-[11px]">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">⚖️ Điều 112 & Điều 98 BLLĐ 2019:</span>
                <span>Nghỉ lễ hưởng nguyên lương 100%. Làm thêm ngày lễ hưởng tối thiểu 300% (200% phụ trội miễn thuế TNCN).</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveModal(null);
                  setIsAddingHoliday(false);
                  setEditingHoliday(null);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 shadow-2xs cursor-pointer transition-all"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 5: Chọn ngày cuối tuần */}
      {activeModal === "weekends" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold flex items-center gap-2 text-indigo-600 dark:text-indigo-400">
                <CalendarCheck size={20} weight="duotone" />
                <span>Cấu hình Ca nghỉ Cuối tuần</span>
              </h3>
              <button onClick={() => setActiveModal(null)} className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <div className="space-y-2.5 text-xs">
              <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={weekendConfig.saturdayMorningWork}
                  onChange={(e) => setWeekendConfig({ ...weekendConfig, saturdayMorningWork: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-semibold text-slate-700 dark:text-slate-200">Thứ Bảy: Làm việc buổi sáng (0.5 ngày công)</span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={weekendConfig.saturdayAfternoonWork}
                  onChange={(e) => setWeekendConfig({ ...weekendConfig, saturdayAfternoonWork: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-semibold text-slate-700 dark:text-slate-200">Thứ Bảy: Làm việc buổi chiều (0.5 ngày công)</span>
              </label>

              <label className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={weekendConfig.sundayOff}
                  onChange={(e) => setWeekendConfig({ ...weekendConfig, sundayOff: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span className="font-semibold text-slate-700 dark:text-slate-200">Chủ Nhật: Nghỉ toàn bộ ca làm việc (Chuẩn Luật LĐ)</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => {
                  setActiveModal(null);
                  showToast("Đã lưu cấu hình lịch nghỉ cuối tuần!");
                }}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Chọn nguồn dữ liệu */}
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
                <p className="font-bold text-purple-900 dark:text-purple-200">CSDL Đám Mây VietTax Supabase (Khuyến nghị)</p>
                <p className="text-[11px] text-slate-500 mt-1">Trạng thái: Đã kết nối thời gian thực • Sao lưu tự động 2 chiều</p>
              </div>
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors">
                <p className="font-semibold text-slate-800 dark:text-slate-200">Màn hình QR Chấm Công (Dynamic Anti-Fraud QR)</p>
                <p className="text-[11px] text-slate-400 mt-1">Mã QR đổi mới 8s/lần • Chống gian lận vị trí & chụp ảnh từ xa</p>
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
      {activeModal === "transferDept" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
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
                    <p className="text-slate-600 dark:text-slate-400">Nhân viên: <span className="font-bold text-slate-900 dark:text-slate-100">{formCode} - {formFullName}</span></p>
                    <p className="text-slate-600 dark:text-slate-400">Bộ phận hiện tại: <span className="font-semibold text-blue-600 dark:text-blue-400">{formDept}</span></p>
                  </>
                )}
              </div>
              <div>
                <label className="font-semibold block mb-1 text-slate-700 dark:text-slate-200">Chọn bộ phận mới chuyển tới:</label>
                <select
                  id="targetDeptSelect"
                  defaultValue={formDept}
                  className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500/20"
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
                onClick={() => {
                  const sel = (document.getElementById("targetDeptSelect") as HTMLSelectElement).value;
                  const targetIds = selectedIds.length > 0 ? selectedIds : (selectedEmp ? [selectedEmp.id] : []);
                  if (targetIds.includes(selectedId)) {
                    setFormDept(sel);
                  }
                  setEmployeeList(employeeList.map((e) => (targetIds.includes(e.id) ? { ...e, dept: sel } : e)));
                  setActiveModal(null);
                  showToast(targetIds.length > 1 ? `Đã chuyển ${targetIds.length} nhân sự sang ${sel}!` : `Đã chuyển nhân viên sang ${sel}!`);
                }}
                className="px-4 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer shadow-xs active:scale-[0.98] transition-all"
              >
                Xác nhận chuyển
              </button>
            </div>
          </div>
        </div>
      )}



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
