"use client";

import { useState, useEffect, useCallback, useMemo, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { UserRole } from "@/types/cham-cong";
import {
  IconContext,
  Buildings as Building2,
  Folder,
  FolderOpen,
  FolderPlus,
  UsersThree as Users,
  UserPlus,
  MagnifyingGlass as Search,
  Funnel as Filter,
  CheckCircle as CheckCircle2,
  WarningCircle as AlertCircle,
  X,
  CircleNotch as Loader2,
  ArrowsClockwise as RefreshCw,
  EnvelopeSimple as Mail,
  PhoneCall as Phone,
  CaretRight as ChevronRight,
  Key as KeyRound,
  Check,
  DotsThreeVertical as MoreVertical,
  PencilSimple as Edit3,
  Trash as Trash2,
  Crown,
  ArrowsLeftRight as ArrowRightLeft,
  Lock,
  LockOpen as Unlock,
  DotsSixVertical as GripVertical,
  Shield,
  Briefcase,
  Stack as Layers,
  Sparkle as Sparkles,
  Info,
} from "@phosphor-icons/react";

interface AdminUser {
  id: string;
  name: string;
  full_name: string;
  username?: string | null;
  employee_code?: string;
  email: string;
  phone?: string;
  role: UserRole;
  department: string;
  position?: string;
  status: string;
  created_at: string;
}

interface DepartmentItem {
  id: string;
  code: string;
  name: string;
  description?: string;
  head_employee_id?: string;
  head_employee_name?: string;
  member_count?: number;
}

interface ToastMessage {
  id: string;
  type: "success" | "error" | "info";
  title: string;
  message: string;
}

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  desc: string;
  badgeBg: string;
  textCol: string;
  borderCol: string;
}[] = [
  {
    role: "SUPER_ADMIN",
    label: "SUPER_ADMIN",
    desc: "Toàn quyền quản trị hệ thống, cấp quyền tài khoản",
    badgeBg: "bg-purple-50 dark:bg-purple-950/60",
    textCol: "text-purple-700 dark:text-purple-300",
    borderCol: "border-purple-300 dark:border-purple-800",
  },
  {
    role: "ACCOUNTANT",
    label: "ACCOUNTANT",
    desc: "Kế toán: chấm công, tính lương, duyệt chi lương",
    badgeBg: "bg-blue-50 dark:bg-blue-950/60",
    textCol: "text-blue-700 dark:text-blue-300",
    borderCol: "border-blue-300 dark:border-blue-800",
  },
  {
    role: "DEPARTMENT_HEAD",
    label: "DEPARTMENT_HEAD",
    desc: "Trưởng phòng: quản trị thành viên & duyệt giải trình",
    badgeBg: "bg-amber-50 dark:bg-amber-950/60",
    textCol: "text-amber-700 dark:text-amber-300",
    borderCol: "border-amber-300 dark:border-amber-800",
  },
  {
    role: "EMPLOYEE",
    label: "EMPLOYEE",
    desc: "Nhân viên tiêu chuẩn: chấm công, xem lương",
    badgeBg: "bg-emerald-50 dark:bg-emerald-950/60",
    textCol: "text-emerald-700 dark:text-emerald-300",
    borderCol: "border-emerald-300 dark:border-emerald-800",
  },
];

function AdminOrganizationContent() {
  const { user, isSuperAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Dữ liệu
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Lựa chọn hiện tại (Master-Detail selection): null hoặc "ALL" đại diện cho "Toàn bộ công ty"
  const [selectedDeptId, setSelectedDeptId] = useState<string>("ALL");

  // Bộ lọc bên phải
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // State cập nhật role / action loading cho từng dòng
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Kéo thả (Drag and drop)
  const [draggedUserId, setDraggedUserId] = useState<string | null>(null);
  const [dragOverDeptId, setDragOverDeptId] = useState<string | null>(null);

  // Dropdown context menu cho từng phòng ban (3 chấm)
  const [activeMenuDeptId, setActiveMenuDeptId] = useState<string | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  // Modals
  const [isAddDeptModalOpen, setIsAddDeptModalOpen] = useState(false);
  const [isRenameDeptModalOpen, setIsRenameDeptModalOpen] = useState(false);
  const [isAssignHeadModalOpen, setIsAssignHeadModalOpen] = useState(false);
  const [isDeleteDeptModalOpen, setIsDeleteDeptModalOpen] = useState(false);
  const [targetDeptForAction, setTargetDeptForAction] = useState<DepartmentItem | null>(null);

  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [targetUserForTransfer, setTargetUserForTransfer] = useState<AdminUser | null>(null);

  // Form states cho Modal Phòng ban
  const [deptFormName, setDeptFormName] = useState("");
  const [deptFormCode, setDeptFormCode] = useState("");
  const [deptFormDesc, setDeptFormDesc] = useState("");
  const [deptSubmitting, setDeptSubmitting] = useState(false);

  // Form state cho Modal Tạo nhân sự
  const [createUserSubmitting, setCreateUserSubmitting] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    username: "",
    fullName: "",
    email: "",
    password: "123456",
    role: "EMPLOYEE" as UserRole,
    department: "",
    position: "Nhân viên",
    phone: "",
  });

  // State chuyển phòng
  const [transferTargetDept, setTransferTargetDept] = useState("");
  const [transferSubmitting, setTransferSubmitting] = useState(false);

  // Head assign state
  const [selectedHeadEmpId, setSelectedHeadEmpId] = useState("");
  const [headSubmitting, setHeadSubmitting] = useState(false);

  // Toast
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: "success" | "error" | "info", title: string, message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Đóng 3-dots menu khi click ngoài
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setActiveMenuDeptId(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // 1. Kiểm tra quyền SUPER_ADMIN
  useEffect(() => {
    if (!authLoading) {
      if (!user || !isSuperAdmin) {
        router.replace("/");
      }
    }
  }, [user, isSuperAdmin, authLoading, router]);

  // 2. Fetch dữ liệu
  const loadData = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      else setRefreshing(true);

      const [deptRes, userRes] = await Promise.all([
        fetch("/api/phong-ban"),
        fetch("/api/quan-tri/nguoi-dung"),
      ]);

      if (userRes.status === 401 || userRes.status === 403) {
        router.replace("/");
        return;
      }

      const deptData = await deptRes.json().catch(() => ({}));
      const userData = await userRes.json().catch(() => ({}));

      if (deptRes.ok && deptData.success) {
        setDepartments(deptData.departments || []);
      }

      if (userRes.ok && userData.success) {
        setUsers(userData.users || []);
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể đồng bộ dữ liệu tổ chức và nhân sự.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [router, addToast]);

  useEffect(() => {
    if (!authLoading && isSuperAdmin) {
      loadData();
    }
  }, [authLoading, isSuperAdmin, loadData]);

  // Đồng bộ param ?dept từ URL nếu có
  useEffect(() => {
    const deptParam = searchParams.get("dept");
    if (deptParam) {
      setSelectedDeptId(deptParam);
    }
  }, [searchParams]);

  // Thông tin phòng ban đang chọn
  const currentDepartment = useMemo(() => {
    if (selectedDeptId === "ALL") return null;
    return departments.find((d) => d.id === selectedDeptId || d.name === selectedDeptId) || null;
  }, [selectedDeptId, departments]);

  // Tính số lượng nhân sự thực tế theo từng phòng ban
  const deptUserCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of users) {
      const deptName = u.department || "Chưa phân bổ";
      counts[deptName] = (counts[deptName] || 0) + 1;
    }
    return counts;
  }, [users]);

  // Danh sách nhân sự được lọc theo Master-Detail
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // 1. Lọc theo Phòng ban đang chọn ở Tree bên trái
      if (selectedDeptId !== "ALL" && currentDepartment) {
        if (u.department?.trim().toLowerCase() !== currentDepartment.name.trim().toLowerCase()) {
          return false;
        }
      }

      // 2. Lọc theo Vai trò (Role)
      if (roleFilter !== "ALL" && u.role !== roleFilter) {
        return false;
      }

      // 3. Lọc theo Trạng thái (Status)
      if (statusFilter !== "ALL" && u.status !== statusFilter) {
        return false;
      }

      // 4. Tìm kiếm từ khóa (Họ tên, Email, Mã NV, SĐT, Vị trí)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = (u.full_name || u.name || "").toLowerCase().includes(q);
        const matchesEmail = (u.email || "").toLowerCase().includes(q);
        const matchesCode = (u.employee_code || "").toLowerCase().includes(q);
        const matchesPhone = (u.phone || "").toLowerCase().includes(q);
        const matchesPos = (u.position || "").toLowerCase().includes(q);
        const matchesUser = (u.username || "").toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesCode || matchesPhone || matchesPos || matchesUser;
      }

      return true;
    });
  }, [users, selectedDeptId, currentDepartment, roleFilter, statusFilter, searchQuery]);

  // Đổi quyền tức thời (Optimistic UI)
  const handleRoleChange = async (userId: string, newRole: UserRole, currentName: string, oldRole: UserRole) => {
    if (newRole === oldRole) return;

    const targetUser = users.find((u) => u.id === userId);
    if ((userId === "admin-system" || targetUser?.username === "admin") && newRole !== "SUPER_ADMIN") {
      addToast("error", "Thao tác bị chặn", "Không thể hạ quyền tài khoản Quản trị viên tối cao (admin)!");
      return;
    }

    try {
      setUpdatingUserId(userId);
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));

      const res = await fetch(`/api/quan-tri/nguoi-dung/${userId}/vai-tro`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: newRole }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Cập nhật vai trò", `Đã chuyển quyền của "${currentName}" sang ${newRole}`);
      } else {
        setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: oldRole } : u)));
        addToast("error", "Thất bại", data.message || "Không thể cập nhật quyền");
      }
    } catch {
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: oldRole } : u)));
      addToast("error", "Lỗi kết nối", "Không thể gửi yêu cầu thay đổi quyền");
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Khóa / Mở khóa tài khoản nhân sự
  const handleToggleLockUser = async (u: AdminUser) => {
    if (u.id === "admin-system" || u.username === "admin") {
      addToast("error", "Thao tác bị chặn", "Không thể khóa tài khoản Quản trị viên hệ thống!");
      return;
    }

    const nextStatus = u.status === "locked" ? "active" : "locked";
    const statusText = nextStatus === "locked" ? "khóa" : "kích hoạt";

    try {
      setUpdatingUserId(u.id);
      setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, status: nextStatus } : item)));

      const res = await fetch(`/api/quan-tri/nguoi-dung/${u.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Cập nhật trạng thái", `Đã ${statusText} tài khoản của ${u.full_name || u.name}.`);
      } else {
        setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, status: u.status } : item)));
        addToast("error", "Thất bại", data.message || "Không thể đổi trạng thái tài khoản");
      }
    } catch {
      setUsers((prev) => prev.map((item) => (item.id === u.id ? { ...item, status: u.status } : item)));
      addToast("error", "Lỗi mạng", "Không thể kết nối đến máy chủ");
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Xóa tài khoản nhân sự
  const handleDeleteUser = async (u: AdminUser) => {
    if (u.id === "admin-system" || u.username === "admin") {
      addToast("error", "Thao tác bị chặn", "Không thể xóa tài khoản Quản trị viên hệ thống!");
      return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa vĩnh viễn tài khoản của "${u.full_name || u.name}"?`)) {
      return;
    }

    try {
      setUpdatingUserId(u.id);
      const res = await fetch(`/api/quan-tri/nguoi-dung/${u.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUsers((prev) => prev.filter((item) => item.id !== u.id));
        addToast("success", "Xóa tài khoản", `Đã xóa tài khoản "${u.full_name || u.name}".`);
      } else {
        addToast("error", "Lỗi xóa", data.message || "Không thể xóa tài khoản.");
      }
    } catch {
      addToast("error", "Lỗi mạng", "Không thể gửi yêu cầu xóa tài khoản");
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Chuyển phòng ban cho nhân sự qua API
  const handleExecuteTransfer = async (employeeId: string, targetDeptName: string) => {
    if (!employeeId || !targetDeptName) return;

    try {
      setTransferSubmitting(true);
      const res = await fetch("/api/phong-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transfer",
          employeeId,
          targetDeptName,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setUsers((prev) =>
          prev.map((u) => (u.id === employeeId ? { ...u, department: targetDeptName } : u))
        );
        addToast("success", "Chuyển phòng ban", `Đã chuyển nhân sự sang "${targetDeptName}" thành công!`);
        setIsTransferModalOpen(false);
        setTargetUserForTransfer(null);
        loadData(true); // Cập nhật lại số đếm
      } else {
        addToast("error", "Chuyển thất bại", data.message || "Không thể chuyển phòng ban.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể kết nối đến máy chủ.");
    } finally {
      setTransferSubmitting(false);
    }
  };

  // Drag & Drop handlers
  const handleDragStart = (e: React.DragEvent, userId: string) => {
    setDraggedUserId(userId);
    e.dataTransfer.setData("text/plain", userId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, deptId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverDeptId !== deptId) {
      setDragOverDeptId(deptId);
    }
  };

  const handleDragLeave = (_e: React.DragEvent, deptId: string) => {
    if (dragOverDeptId === deptId) {
      setDragOverDeptId(null);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetDept: DepartmentItem) => {
    e.preventDefault();
    setDragOverDeptId(null);
    const userId = e.dataTransfer.getData("text/plain") || draggedUserId;
    if (!userId) return;

    const movingUser = users.find((u) => u.id === userId);
    if (!movingUser) return;

    if (movingUser.department === targetDept.name) {
      addToast("info", "Thông báo", `${movingUser.full_name || movingUser.name} đã thuộc phòng này.`);
      return;
    }

    await handleExecuteTransfer(userId, targetDept.name);
    setDraggedUserId(null);
  };

  // Thêm phòng ban mới
  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptFormName.trim()) {
      addToast("error", "Thiếu dữ liệu", "Vui lòng nhập tên phòng ban.");
      return;
    }

    try {
      setDeptSubmitting(true);
      const res = await fetch("/api/phong-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: deptFormName.trim(),
          code: deptFormCode.trim() || undefined,
          description: deptFormDesc.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Thêm phòng ban", `Đã tạo phòng ban "${data.department?.name}" thành công!`);
        setIsAddDeptModalOpen(false);
        setDeptFormName("");
        setDeptFormCode("");
        setDeptFormDesc("");
        loadData(true);
      } else {
        addToast("error", "Lỗi tạo phòng", data.message || "Không thể tạo phòng ban.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu đến máy chủ.");
    } finally {
      setDeptSubmitting(false);
    }
  };

  // Đổi tên phòng ban
  const handleRenameDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDeptForAction || !deptFormName.trim()) {
      addToast("error", "Thiếu dữ liệu", "Vui lòng nhập tên mới cho phòng ban.");
      return;
    }

    try {
      setDeptSubmitting(true);
      const res = await fetch("/api/phong-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename",
          deptId: targetDeptForAction.id,
          newName: deptFormName.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Đổi tên thành công", `Phòng ban đã được cập nhật thành "${deptFormName.trim()}".`);
        setIsRenameDeptModalOpen(false);
        setTargetDeptForAction(null);
        setDeptFormName("");
        loadData(true);
      } else {
        addToast("error", "Đổi tên thất bại", data.message || "Không thể đổi tên phòng ban.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi yêu cầu đổi tên.");
    } finally {
      setDeptSubmitting(false);
    }
  };

  // Xóa phòng ban
  const handleDeleteDepartment = async () => {
    if (!targetDeptForAction) return;

    try {
      setDeptSubmitting(true);
      const res = await fetch(`/api/phong-ban?id=${targetDeptForAction.id}`, {
        method: "DELETE",
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Xóa phòng ban", data.message || "Đã xóa phòng ban thành công.");
        setIsDeleteDeptModalOpen(false);
        if (selectedDeptId === targetDeptForAction.id || selectedDeptId === targetDeptForAction.name) {
          setSelectedDeptId("ALL");
        }
        setTargetDeptForAction(null);
        loadData(true);
      } else {
        addToast("error", "Xóa thất bại", data.message || "Không thể xóa phòng ban.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi yêu cầu xóa.");
    } finally {
      setDeptSubmitting(false);
    }
  };

  // Chỉ định trưởng phòng
  const handleAssignHead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetDeptForAction || !selectedHeadEmpId) {
      addToast("error", "Thiếu dữ liệu", "Vui lòng chọn nhân viên làm Trưởng phòng.");
      return;
    }

    try {
      setHeadSubmitting(true);
      const res = await fetch("/api/phong-ban", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "assign_head",
          deptId: targetDeptForAction.id,
          employeeId: selectedHeadEmpId,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Chỉ định Trưởng phòng", "Đã cập nhật Trưởng phòng ban thành công!");
        setIsAssignHeadModalOpen(false);
        setTargetDeptForAction(null);
        setSelectedHeadEmpId("");
        loadData(true);
      } else {
        addToast("error", "Thất bại", data.message || "Không thể chỉ định trưởng phòng.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi dữ liệu chỉ định.");
    } finally {
      setHeadSubmitting(false);
    }
  };

  // Mở modal tạo nhân sự với phòng ban tương ứng
  const handleOpenCreateUser = (deptName?: string) => {
    const targetDept = deptName || (currentDepartment ? currentDepartment.name : departments[0]?.name || "Phòng Kỹ Thuật");
    setNewUserForm({
      username: "",
      fullName: "",
      email: "",
      password: "123456",
      role: "EMPLOYEE",
      department: targetDept,
      position: "Nhân viên",
      phone: "",
    });
    setIsCreateUserModalOpen(true);
  };

  // Submit tạo nhân sự
  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserForm.fullName.trim() || !newUserForm.username.trim()) {
      addToast("error", "Thiếu thông tin", "Vui lòng điền Họ tên và Tên đăng nhập.");
      return;
    }

    try {
      setCreateUserSubmitting(true);
      const res = await fetch("/api/quan-tri/nguoi-dung", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUserForm.username.trim().toLowerCase(),
          full_name: newUserForm.fullName.trim(),
          email: newUserForm.email.trim() || `${newUserForm.username.trim().toLowerCase()}@company.local`,
          password: newUserForm.password || "123456",
          role: newUserForm.role,
          department: newUserForm.department,
          position: newUserForm.position,
          phone: newUserForm.phone,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        addToast("success", "Tạo tài khoản thành công", `Đã thêm ${newUserForm.fullName} vào ${newUserForm.department}.`);
        setIsCreateUserModalOpen(false);
        loadData(true);
      } else {
        addToast("error", "Tạo tài khoản thất bại", data.message || "Không thể tạo tài khoản.");
      }
    } catch {
      addToast("error", "Lỗi kết nối", "Không thể gửi thông tin tạo tài khoản.");
    } finally {
      setCreateUserSubmitting(false);
    }
  };

  // Mở modal chuyển phòng cho nhân sự
  const handleOpenTransferModal = (u: AdminUser) => {
    setTargetUserForTransfer(u);
    setTransferTargetDept(u.department || departments[0]?.name || "");
    setIsTransferModalOpen(true);
  };

  if (authLoading || (loading && users.length === 0 && departments.length === 0)) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-9 h-9 animate-spin text-emerald-600" />
        <p className="text-sm font-medium text-slate-500">Đang tải trung tâm Cơ cấu Tổ chức & Nhân sự...</p>
      </div>
    );
  }

  return (
    <IconContext.Provider value={{ weight: "duotone" }}>
      <div className="min-h-screen bg-slate-50/70 dark:bg-slate-950 pb-16">
      {/* Toast Notifications */}
      <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl shadow-lg border backdrop-blur-md transition-all duration-200 animate-in slide-in-from-top-2 ${
              t.type === "success"
                ? "bg-emerald-50/95 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                : t.type === "error"
                ? "bg-rose-50/95 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100"
                : "bg-blue-50/95 dark:bg-blue-950/90 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100"
            }`}
          >
            {t.type === "success" && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
            {t.type === "error" && <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />}
            {t.type === "info" && <Info className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold leading-tight">{t.title}</p>
              <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{t.message}</p>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      <div className="w-full mx-auto px-2 sm:px-4 lg:px-6 pt-4">
        {/* Top Header & Breadcrumb Style */}
        <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-medium">
              <Link href="/cham-cong" className="hover:text-emerald-600 transition-colors">Chấm công</Link>
              <ChevronRight className="w-3.5 h-3.5" />
              <span>Quản trị hệ thống</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-800 dark:text-slate-200 font-semibold">Cơ cấu Tổ chức & Nhân sự</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
              <span className="p-2 bg-purple-100 dark:bg-purple-950/70 text-purple-700 dark:text-purple-300 rounded-xl shadow-sm">
                <Building2 className="w-6 h-6" />
              </span>
              <span>Cơ Cấu Tổ Chức & Quản Lý Nhân Sự</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Bố cục Master-Detail phong cách Windows Explorer: Lọc phòng ban theo cây thư mục, kéo thả chuyển phòng & phân quyền tức thì.
            </p>
          </div>

          {/* Action buttons on top */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={() => loadData(true)}
              disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-all shadow-sm"
              title="Đồng bộ lại dữ liệu"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-emerald-600" : ""}`} />
              <span>Làm mới</span>
            </button>

            <button
              onClick={() => handleOpenCreateUser()}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white transition-all shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Thêm nhân sự mới</span>
            </button>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* MASTER-DETAIL 2-COLUMN CONTAINER */}
        {/* ========================================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* --------------------------------------------------------------------- */}
          {/* CỘT BÊN TRÁI (DIRECTORY TREE SIDEBAR - Chiếm ~28% / 3-4 cột) */}
          {/* --------------------------------------------------------------------- */}
          <div className="lg:col-span-4 xl:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 shadow-sm p-4 sticky top-20">
            
            {/* Header cây thư mục */}
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Cây Thư Mục Tổ Chức
                </span>
              </div>
              <button
                onClick={() => {
                  setDeptFormName("");
                  setDeptFormCode("");
                  setDeptFormDesc("");
                  setIsAddDeptModalOpen(true);
                }}
                className="flex items-center gap-1 text-[11px] font-bold px-2 py-1 bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 rounded-lg transition-colors border border-purple-200 dark:border-purple-800/60"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>+ Thêm phòng</span>
              </button>
            </div>

            {/* Hint drag & drop */}
            <div className="p-2 mb-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Kéo dòng nhân sự ở bảng và thả vào tên phòng để chuyển.</span>
            </div>

            {/* Tree Navigation List */}
            <nav className="space-y-1" aria-label="Cơ cấu tổ chức">
              {/* Mục gốc: TOÀN BỘ CÔNG TY */}
              <button
                type="button"
                onClick={() => setSelectedDeptId("ALL")}
                className={`w-full group flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-bold transition-all ${
                  selectedDeptId === "ALL"
                    ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      selectedDeptId === "ALL"
                        ? "bg-white/20 text-white"
                        : "bg-purple-100 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400"
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold truncate">Toàn bộ công ty</p>
                    <p
                      className={`text-[10px] truncate ${
                        selectedDeptId === "ALL" ? "text-purple-100" : "text-slate-400"
                      }`}
                    >
                      Tất cả phòng ban & bộ phận
                    </p>
                  </div>
                </div>
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-extrabold shrink-0 ${
                    selectedDeptId === "ALL"
                      ? "bg-white text-purple-700"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {users.length}
                </span>
              </button>

              {/* Phân tách danh sách các phòng ban */}
              <div className="pt-2 pb-1 px-1">
                <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 tracking-wider">
                  Danh sách Phòng ban ({departments.length})
                </span>
              </div>

              {/* Danh sách từng phòng ban */}
              <div className="space-y-1 relative" ref={menuContainerRef}>
                {departments.map((dept) => {
                  const isSelected = selectedDeptId === dept.id || selectedDeptId === dept.name;
                  const count = deptUserCounts[dept.name] ?? dept.member_count ?? 0;
                  const isDragTarget = dragOverDeptId === dept.id;

                  return (
                    <div
                      key={dept.id}
                      onDragOver={(e) => handleDragOver(e, dept.id)}
                      onDragLeave={(e) => handleDragLeave(e, dept.id)}
                      onDrop={(e) => handleDrop(e, dept)}
                      className={`relative flex items-center justify-between rounded-xl transition-all group ${
                        isDragTarget
                          ? "ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 border-dashed border-emerald-400"
                          : isSelected
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border-l-4 border-l-purple-600"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedDeptId(dept.id)}
                        className="flex-1 flex items-center gap-2.5 px-3 py-2.5 text-left text-xs min-w-0"
                      >
                        <div
                          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "text-purple-600 dark:text-purple-400"
                              : "text-amber-500 dark:text-amber-400"
                          }`}
                        >
                          {isSelected ? (
                            <FolderOpen className="w-4 h-4 fill-amber-400/20" />
                          ) : (
                            <Folder className="w-4 h-4 fill-amber-400/20" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className={`font-bold truncate text-xs ${isSelected ? "text-purple-700 dark:text-purple-300" : ""}`}>
                            {dept.name}
                          </p>
                          {dept.head_employee_name && dept.head_employee_name !== "Chưa chỉ định" && (
                            <p className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                              <Crown className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                              <span>{dept.head_employee_name}</span>
                            </p>
                          )}
                        </div>
                      </button>

                      {/* Số lượng nhân sự & 3-dots Menu */}
                      <div className="flex items-center gap-1 pr-2 shrink-0">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                            isSelected
                              ? "bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          ({count})
                        </span>

                        {/* Button 3 chấm thao tác phòng */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuDeptId(activeMenuDeptId === dept.id ? null : dept.id);
                            }}
                            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700/60 opacity-60 group-hover:opacity-100 transition-opacity"
                            title="Tùy chọn phòng ban"
                          >
                            <MoreVertical className="w-3.5 h-3.5" />
                          </button>

                          {/* Dropdown Menu 3 chấm */}
                          {activeMenuDeptId === dept.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuDeptId(null);
                                  setTargetDeptForAction(dept);
                                  setDeptFormName(dept.name);
                                  setIsRenameDeptModalOpen(true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 font-medium"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-blue-500" />
                                <span>Đổi tên phòng</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuDeptId(null);
                                  setTargetDeptForAction(dept);
                                  setSelectedHeadEmpId(dept.head_employee_id || "");
                                  setIsAssignHeadModalOpen(true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 font-medium"
                              >
                                <Crown className="w-3.5 h-3.5 text-amber-500" />
                                <span>Chỉ định Trưởng phòng</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuDeptId(null);
                                  handleOpenCreateUser(dept.name);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700/70 font-medium"
                              >
                                <UserPlus className="w-3.5 h-3.5 text-emerald-500" />
                                <span>+ Thêm nhân sự vào phòng</span>
                              </button>

                              <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveMenuDeptId(null);
                                  setTargetDeptForAction(dept);
                                  setIsDeleteDeptModalOpen(true);
                                }}
                                className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 font-medium"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa phòng ban</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </nav>
          </div>

          {/* --------------------------------------------------------------------- */}
          {/* CỘT BÊN PHẢI (DANH SÁCH TÀI KHOẢN & NHÂN SỰ - Chiếm ~72% / 8-9 cột) */}
          {/* --------------------------------------------------------------------- */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-4">
            
            {/* TIÊU ĐỀ ĐỘNG THEO PHÒNG BAN ĐANG CHỌN */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 p-5 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/60 border border-purple-200/60 dark:border-purple-800/60 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                    {currentDepartment ? <FolderOpen className="w-5 h-5 text-amber-500" /> : <Building2 className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-slate-900 dark:text-white">
                        {currentDepartment ? currentDepartment.name : "Toàn bộ công ty"}
                      </h2>
                      <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {filteredUsers.length} nhân sự
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                      {currentDepartment ? (
                        <>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            Mã: <code className="text-purple-600 dark:text-purple-400">{currentDepartment.code}</code>
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1 font-medium text-amber-600 dark:text-amber-400">
                            <Crown className="w-3.5 h-3.5" />
                            <span>Trưởng phòng: <strong>{currentDepartment.head_employee_name || "Chưa chỉ định"}</strong></span>
                          </span>
                        </>
                      ) : (
                        <span>Hiển thị danh sách tổng hợp tất cả nhân viên thuộc các phòng ban</span>
                      )}
                    </p>
                  </div>
                </div>

                {/* Nút thêm nhân viên vào phòng này */}
                <button
                  type="button"
                  onClick={() => handleOpenCreateUser(currentDepartment?.name)}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-purple-600 hover:bg-purple-700 active:scale-95 text-white transition-all shadow-sm shrink-0"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {currentDepartment ? `+ Thêm vào ${currentDepartment.name}` : "+ Thêm nhân viên"}
                  </span>
                </button>
              </div>

              {/* THANH CÔNG CỤ (TOOLBAR): TÌM KIẾM, LỌC VAI TRÒ, TRẠNG THÁI */}
              <div className="pt-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
                {/* Search Bar */}
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo Tên, Email, Mã NV, Số điện thoại..."
                    className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Filter theo Role */}
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 shrink-0">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value)}
                    className="text-xs bg-transparent text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="dark:bg-slate-800">Tất cả vai trò</option>
                    <option value="SUPER_ADMIN" className="dark:bg-slate-800">SUPER_ADMIN</option>
                    <option value="ACCOUNTANT" className="dark:bg-slate-800">ACCOUNTANT (Kế toán)</option>
                    <option value="DEPARTMENT_HEAD" className="dark:bg-slate-800">DEPARTMENT_HEAD (Trưởng phòng)</option>
                    <option value="EMPLOYEE" className="dark:bg-slate-800">EMPLOYEE (Nhân viên)</option>
                  </select>
                </div>

                {/* Filter theo Trạng thái */}
                <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 shrink-0">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="text-xs bg-transparent text-slate-700 dark:text-slate-200 font-semibold focus:outline-none cursor-pointer"
                  >
                    <option value="ALL" className="dark:bg-slate-800">Tất cả trạng thái</option>
                    <option value="active" className="dark:bg-slate-800">🟢 Hoạt động</option>
                    <option value="locked" className="dark:bg-slate-800">🔴 Đã khóa</option>
                  </select>
                </div>
              </div>
            </div>

            {/* BẢNG NHÂN SỰ (TABLE) */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800/90 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider">
                      <th className="py-3 px-3 w-10 text-center">Kéo</th>
                      <th className="py-3 px-4">Nhân sự</th>
                      <th className="py-3 px-3">Mã NV</th>
                      <th className="py-3 px-4">Phòng ban</th>
                      <th className="py-3 px-3">Liên hệ</th>
                      <th className="py-3 px-4">Vai trò (Role RBAC)</th>
                      <th className="py-3 px-3">Trạng thái</th>
                      <th className="py-3 px-4 text-right">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400 dark:text-slate-500">
                          <Users className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                          <p className="font-semibold text-slate-600 dark:text-slate-300">Không tìm thấy nhân sự phù hợp</p>
                          <p className="text-xs text-slate-400 mt-1">
                            Thử đổi bộ lọc hoặc thêm nhân sự mới vào phòng ban này.
                          </p>
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const isSystemAdmin = u.id === "admin-system" || u.username === "admin";
                        const isUpdating = updatingUserId === u.id;
                        const roleMeta = ROLE_OPTIONS.find((r) => r.role === u.role) || ROLE_OPTIONS[3];

                        return (
                          <tr
                            key={u.id}
                            draggable={!isSystemAdmin}
                            onDragStart={(e) => handleDragStart(e, u.id)}
                            className={`group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                              draggedUserId === u.id ? "opacity-40" : ""
                            }`}
                          >
                            {/* Grip drag handle */}
                            <td className="py-3 px-2 text-center">
                              {!isSystemAdmin ? (
                                <div
                                  className="cursor-grab active:cursor-grabbing text-slate-300 group-hover:text-slate-500 transition-colors"
                                  title="Kéo thả vào cây phòng ban bên trái để chuyển phòng"
                                >
                                  <GripVertical className="w-4 h-4 mx-auto" />
                                </div>
                              ) : (
                                <div title="Tài khoản hệ thống">
                                  <Shield className="w-4 h-4 text-purple-500 mx-auto" />
                                </div>
                              )}
                            </td>

                            {/* Tên & Avatar & Vị trí */}
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div
                                  className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-white text-xs shrink-0 ${
                                    u.role === "SUPER_ADMIN"
                                      ? "bg-purple-600"
                                      : u.role === "ACCOUNTANT"
                                      ? "bg-blue-600"
                                      : u.role === "DEPARTMENT_HEAD"
                                      ? "bg-amber-500"
                                      : "bg-emerald-600"
                                  }`}
                                >
                                  {(u.full_name || u.name || "NV").slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-bold text-slate-900 dark:text-white truncate">
                                      {u.full_name || u.name}
                                    </span>
                                    {isSystemAdmin && (
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-black bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                                        ROOT
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                    @{u.username || "user"} • {u.position || "Nhân viên"}
                                  </div>
                                </div>
                              </div>
                            </td>

                            {/* Mã nhân viên */}
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-md font-mono text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {u.employee_code || "NV---"}
                              </span>
                            </td>

                            {/* Phòng ban */}
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() => setSelectedDeptId(u.department)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-200 transition-colors"
                                title="Bấm để lọc theo phòng ban này"
                              >
                                <Folder className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                <span className="truncate max-w-[140px]">{u.department || "Chưa phân bổ"}</span>
                              </button>
                            </td>

                            {/* Thông tin liên hệ */}
                            <td className="py-3 px-3">
                              <div className="space-y-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                <div className="flex items-center gap-1 truncate" title={u.email}>
                                  <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                                  <span className="truncate max-w-[150px]">{u.email}</span>
                                </div>
                                {u.phone && (
                                  <div className="flex items-center gap-1 text-slate-400 truncate">
                                    <Phone className="w-3 h-3 shrink-0" />
                                    <span>{u.phone}</span>
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Vai trò RBAC (Dropdown đổi quyền tức thời) */}
                            <td className="py-3 px-4">
                              <div className="relative inline-block w-44">
                                <select
                                  disabled={isSystemAdmin || isUpdating}
                                  value={u.role}
                                  onChange={(e) =>
                                    handleRoleChange(
                                      u.id,
                                      e.target.value as UserRole,
                                      u.full_name || u.name,
                                      u.role
                                    )
                                  }
                                  className={`w-full py-1.5 px-2.5 pr-7 text-xs font-bold rounded-xl border transition-all cursor-pointer disabled:cursor-not-allowed ${
                                    roleMeta.badgeBg
                                  } ${roleMeta.textCol} ${roleMeta.borderCol} focus:outline-none focus:ring-2 focus:ring-purple-500`}
                                >
                                  {ROLE_OPTIONS.map((opt) => (
                                    <option
                                      key={opt.role}
                                      value={opt.role}
                                      className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-medium py-1"
                                    >
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                                {isUpdating && (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                )}
                              </div>
                            </td>

                            {/* Trạng thái */}
                            <td className="py-3 px-3">
                              {u.status === "locked" ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  <Lock className="w-3 h-3" />
                                  <span>Đã khóa</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <Check className="w-3 h-3" />
                                  <span>Hoạt động</span>
                                </span>
                              )}
                            </td>

                            {/* Cột Hành động */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {/* Chuyển phòng ban */}
                                <button
                                  type="button"
                                  onClick={() => handleOpenTransferModal(u)}
                                  className="p-1.5 text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/50 rounded-lg transition-colors"
                                  title="Chuyển phòng ban"
                                >
                                  <ArrowRightLeft className="w-3.5 h-3.5" />
                                </button>

                                {/* Khóa / Mở khóa */}
                                {!isSystemAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleLockUser(u)}
                                    className={`p-1.5 rounded-lg transition-colors ${
                                      u.status === "locked"
                                        ? "text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                                        : "text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                                    }`}
                                    title={u.status === "locked" ? "Mở khóa tài khoản" : "Khóa tài khoản"}
                                  >
                                    {u.status === "locked" ? (
                                      <Unlock className="w-3.5 h-3.5" />
                                    ) : (
                                      <Lock className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}

                                {/* Xóa tài khoản */}
                                {!isSystemAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteUser(u)}
                                    className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                                    title="Xóa tài khoản"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}

      {/* 1. Modal Thêm phòng ban mới */}
      {isAddDeptModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <FolderPlus className="w-5 h-5 text-purple-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Thêm Phòng Ban Mới</h3>
              </div>
              <button
                onClick={() => setIsAddDeptModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên phòng ban <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={deptFormName}
                  onChange={(e) => setDeptFormName(e.target.value)}
                  placeholder="Ví dụ: Phòng Marketing & Truyền Thông"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mã phòng ban (Tùy chọn)
                </label>
                <input
                  type="text"
                  value={deptFormCode}
                  onChange={(e) => setDeptFormCode(e.target.value)}
                  placeholder="Ví dụ: PB-MKT (để trống sẽ tự sinh)"
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Mô tả chức năng nhiệm vụ
                </label>
                <textarea
                  rows={3}
                  value={deptFormDesc}
                  onChange={(e) => setDeptFormDesc(e.target.value)}
                  placeholder="Mô tả chức năng, nhiệm vụ của phòng ban..."
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddDeptModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={deptSubmitting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-md disabled:opacity-50"
                >
                  {deptSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Tạo phòng ban</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal Đổi tên phòng ban */}
      {isRenameDeptModalOpen && targetDeptForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Đổi Tên Phòng Ban</h3>
              </div>
              <button
                onClick={() => setIsRenameDeptModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRenameDepartment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Tên phòng ban mới <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={deptFormName}
                  onChange={(e) => setDeptFormName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Hệ thống sẽ tự động cập nhật phòng ban cho toàn bộ nhân sự đang thuộc phòng này.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsRenameDeptModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={deptSubmitting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md disabled:opacity-50"
                >
                  {deptSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Lưu thay đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal Chỉ định Trưởng phòng */}
      {isAssignHeadModalOpen && targetDeptForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Chỉ Định Trưởng {targetDeptForAction.name}
                </h3>
              </div>
              <button
                onClick={() => setIsAssignHeadModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignHead} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chọn nhân sự làm Trưởng phòng
                </label>
                <select
                  required
                  value={selectedHeadEmpId}
                  onChange={(e) => setSelectedHeadEmpId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">-- Chọn nhân sự --</option>
                  {users.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name || emp.name} ({emp.employee_code || "NV"}) - {emp.department}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Nhân sự này sẽ phụ trách duyệt giải trình công và giám sát thành viên của phòng.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAssignHeadModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={headSubmitting || !selectedHeadEmpId}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white rounded-xl shadow-md disabled:opacity-50"
                >
                  {headSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Xác nhận chỉ định</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal Xóa phòng ban */}
      {isDeleteDeptModalOpen && targetDeptForAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3 text-red-600 mb-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/60 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">Xác Nhận Xóa Phòng Ban</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Hành động này không thể hoàn tác</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Bạn có chắc chắn muốn xóa phòng ban <strong>&quot;{targetDeptForAction.name}&quot;</strong>?
              Toàn bộ nhân sự đang thuộc phòng ban này sẽ được tự động chuyển về trạng thái <em>&quot;Chưa phân bổ&quot;</em>.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsDeleteDeptModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleDeleteDepartment}
                disabled={deptSubmitting}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md disabled:opacity-50"
              >
                {deptSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Xóa phòng ban</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal Chuyển phòng ban cho nhân viên */}
      {isTransferModalOpen && targetUserForTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-purple-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">
                  Chuyển Phòng Ban
                </h3>
              </div>
              <button
                onClick={() => setIsTransferModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  {targetUserForTransfer.full_name || targetUserForTransfer.name}
                </p>
                <p className="text-[11px] text-slate-400">
                  Phòng ban hiện tại: <strong className="text-purple-600 dark:text-purple-400">{targetUserForTransfer.department || "Chưa phân bổ"}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Chọn phòng ban đích mới
                </label>
                <select
                  value={transferTargetDept}
                  onChange={(e) => setTransferTargetDept(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} ({deptUserCounts[d.name] || 0} nhân sự)
                    </option>
                  ))}
                  <option value="Chưa phân bổ">Chưa phân bổ</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTransferModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => handleExecuteTransfer(targetUserForTransfer.id, transferTargetDept)}
                  disabled={transferSubmitting || transferTargetDept === targetUserForTransfer.department}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white rounded-xl shadow-md disabled:opacity-50"
                >
                  {transferSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Xác nhận chuyển</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Modal Tạo tài khoản & Nhân sự mới */}
      {isCreateUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Thêm Nhân Sự & Cấp Quyền</h3>
              </div>
              <button
                onClick={() => setIsCreateUserModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserForm.fullName}
                    onChange={(e) => setNewUserForm({ ...newUserForm, fullName: e.target.value })}
                    placeholder="Nhập họ và tên..."
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tên đăng nhập <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserForm.username}
                    onChange={(e) => setNewUserForm({ ...newUserForm, username: e.target.value })}
                    placeholder="ten_dang_nhap"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={newUserForm.email}
                    onChange={(e) => setNewUserForm({ ...newUserForm, email: e.target.value })}
                    placeholder="vana@company.com"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={newUserForm.phone}
                    onChange={(e) => setNewUserForm({ ...newUserForm, phone: e.target.value })}
                    placeholder="0912345678"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Phòng ban trực thuộc
                  </label>
                  <select
                    value={newUserForm.department}
                    onChange={(e) => setNewUserForm({ ...newUserForm, department: e.target.value })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                    <option value="Ban Giám Đốc">Ban Giám Đốc</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Chức danh / Vị trí
                  </label>
                  <input
                    type="text"
                    value={newUserForm.position}
                    onChange={(e) => setNewUserForm({ ...newUserForm, position: e.target.value })}
                    placeholder="Nhân viên kỹ thuật"
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Vai trò RBAC ban đầu
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {ROLE_OPTIONS.map((opt) => (
                    <label
                      key={opt.role}
                      className={`flex items-start gap-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                        newUserForm.role === opt.role
                          ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 ring-1 ring-emerald-500"
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      }`}
                    >
                      <input
                        type="radio"
                        name="newRole"
                        value={opt.role}
                        checked={newUserForm.role === opt.role}
                        onChange={() => setNewUserForm({ ...newUserForm, role: opt.role })}
                        className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{opt.label}</p>
                        <p className="text-[10px] text-slate-400 leading-tight mt-0.5">{opt.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateUserModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={createUserSubmitting}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-md disabled:opacity-50"
                >
                  {createUserSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Xác nhận thêm mới</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </IconContext.Provider>
  );
}

export default function AdminOrganizationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-9 h-9 animate-spin text-purple-600" />
          <p className="text-sm font-medium text-slate-500">Đang tải trung tâm Cơ cấu Tổ chức & Nhân sự...</p>
        </div>
      }
    >
      <AdminOrganizationContent />
    </Suspense>
  );
}

